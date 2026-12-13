import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {fps} from '../../tools/export-paths.mjs'
import {tours,sequence,duration,sample,lightOrder} from '../../src/tour.mjs'
import {PointerMotion} from '../../src/motion.mjs'
import {frameTime} from '../../src/graphics.mjs'
import {Transport} from '../../src/music.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

// Verify fractional deadlines across common panel refresh rates and a missed frame.
const caps=[30,60,75,90,120,144,165,180,240]
for(const hz of caps)for(const limit of [0,...caps]){
 let next=0,frames=0,last=0
 for(let i=0;i<hz*30;i++){
   const t=Math.round(i*10000/hz)/10
   const stamp=frameTime(t,next,limit,t-last)
   last=t
   if(stamp===null)continue
   if(limit)next=stamp+1000/limit
   frames++
 }
 assert.equal(frames,Math.min(hz,limit||hz)*30,`${hz} Hz at ${limit} FPS`)
}
for(const hz of [59.94,60.06,119.88,120.12]){
 let next=0,last=0
 const ticks=Math.round(hz/30)
 for(let i=0;i<hz*90;i++){
   const t=Math.round(i*10000/hz)/10
   const stamp=frameTime(t,next,30,t-last)
   assert.equal(stamp!==null,i%ticks===0)
   if(stamp!==null)next=stamp+1000/30
   last=t
 }
}
// Move 1.6 rad/s, with a variable number of input events per frame.
const motion=new PointerMotion(),goal={yaw:0},pose={yaw:0}
let input=0,event=0
for(let frame=0;frame<120;frame++){
 const t=frame*1000/30
 while(input<=t){
   motion.move('yaw',input,.0016*input,goal,pose)
   input+=[7,11,8,13][event++%4]
 }
 const yaw=motion.sample('yaw',t,goal.yaw,pose.yaw,1/30)
 if(frame>15)assert(Math.abs(yaw-pose.yaw-1.6/30)<.0001)
 pose.yaw=yaw
}
assert(Math.abs(motion.sample('yaw',5000,goal.yaw,pose.yaw,1/30)-goal.yaw)<1e-6)
assert.equal(frameTime(1050,1000+1000/30,30),1050)
assert.equal(frameTime(1067,1050+1000/30,30),null)
assert.equal(frameTime(1067,1080,0),1067)
// The audio clock can stand still across samples within one Web Audio block.
const clock=new Transport({state:'running',currentTime:0,createGain:()=>({connect(){}})})
clock.play(42)
const base=performance.now()
assert(Math.abs(clock.position(base+1000/30)-clock.position(base)-1/30)<.00001)
assert.equal(duration,sequence.at(-1).start+sequence.at(-1).seconds)
const [,entry,living]=sequence
const [,open,doorTravel]=entry.doors[0],wait=open+doorTravel
const initial=sample(entry.start).pose
assert.deepEqual([initial.x,initial.y,initial.z],[4.76,1.51,-1.4])
assert(living.movingPan)
const walkEnd=living.start+living.travel
for(const hz of [30,60,120,240]){
 let before=initial,prevSpeed=0,crossed=false
 for(let i=1;i<=Math.floor((walkEnd-entry.start)*hz);i++){
   const t=i/hz,p=sample(entry.start+t).pose
   const speed=Math.hypot(p.x-before.x,p.y-before.y,p.z-before.z)*hz
   if(t<=wait)assert.deepEqual(p,initial)
   else{
     assert(speed>0&&speed<.751)
     assert(speed>=prevSpeed-.001,'Abrupt speed loss at '+t)
     if(!crossed&&p.z>=0){
       crossed=true
       assert(Math.abs(speed-.5)<.002)
     }
     if(p.z>1.2)assert(Math.abs(speed-.75)<.001,'Uneven walk at '+t)
     if(t>entry.seconds+1/hz)assert(p.yaw>before.yaw,'TV pan stopped at '+t)
   }
   prevSpeed=speed
   before=p
 }
 assert(crossed)
}
const finalTV=sample(walkEnd+.01).pose
assert(Math.abs(finalTV.yaw*180/Math.PI-231)<1e-8)
assert.deepEqual(finalTV,sample(walkEnd+.79).pose)
assert.equal(new Set(sequence.filter(s=>!s.wide&&!s.night).map(s=>s.zone)).size,12)
const [orbit,sun,finish,plan]=sequence.slice(-4)
assert.equal(fps,60)
assert.equal(plan.wide,'plan')
assert.equal(orbit.seconds-3,10.5)
const middle=sequence[0].seconds/2
assert.equal(sample(middle).pose.yaw,0)
assert.equal(sample(middle).pose.pitch,Math.PI/2)
for(let k=1;k<middle*fps;k++){
 const a=sample(middle-k/fps).pose,b=sample(middle+k/fps).pose
 assert(Math.abs(a.yaw+b.yaw)<1e-9&&Math.abs(a.pitch-b.pitch)<1e-9&&Math.abs(a.r-b.r)<1e-9)
}
for(const [k,value] of Object.entries(sample(middle).pose))assert(Math.abs(value-sample(finish.start).pose[k])<1e-9,k)
const shots=sequence.filter(s=>!s.wide)
assert.equal(shots.length,20)
assert.equal(shots.filter(s=>s.continuous).length,4)
const sink=shots.find(s=>s.actions?.some(([id])=>id===0))
assert(sink.continuous)
const approach=sink.keys[1][0]
assert(approach>=2&&sink.actions[0][1]>approach)
let lastSink=sample(sink.start).pose
for(let i=1;i<=Math.round(approach*fps);i++){
 const {pose:p,levels}=sample(sink.start+i/fps)
 assert(p.x>lastSink.x&&p.z<lastSink.z&&p.yaw<lastSink.yaw&&p.fov<lastSink.fov)
 assert(Math.hypot(p.x-lastSink.x,p.y-lastSink.y,p.z-lastSink.z)*fps<.4)
 assert((lastSink.yaw-p.yaw)*fps<.3)
 assert.equal(levels.get(0).v,0)
 lastSink=p
}
assert.equal(sample(sink.start+sink.actions[0][1]+.3).levels.get(0).v,1)
for(const s of shots){
 const start=sample(s.start)
 if(s.continuous){
   const before=sample(s.start-1e-6)
   assert(before.stage.joins)
   if(before.stage.hold)assert.deepEqual(before.pose,start.pose,s.name+' join')
   else{
     // A continuous walk needs a shared velocity, not just matching endpoints.
     const left=sample(s.start-1/fps).pose,right=sample(s.start+1/fps).pose
     const vx=(start.pose.x-left.x)*fps,vz=(start.pose.z-left.z)*fps
     assert(Math.hypot(vx,vz)>.4)
     assert(Math.hypot(vx-(right.x-start.pose.x)*fps,vz-(right.z-start.pose.z)*fps)<.05)
   }
   assert.equal(before.tvTime,start.tvTime)
   for(let id=0;id<10;id++)assert.equal(before.openings.get(id)||0,start.openings.get(id)||0)
 }
 const stop=s.start+(s.travel??s.keys.at(-1)[0])
 const still=sample(stop+1e-7)
 assert.equal(s.hold,s.zone===3?0:.8)
 for(let frame=1;frame<s.hold*fps;frame++){
   const p=sample(stop+frame/fps)
   assert.deepEqual(p.pose,still.pose,s.name+' camera moved during hold')
   assert.equal(p.cameraTime,still.cameraTime)
   if(s.zone===0)assert.equal(p.tvTime,p.t,'TV clock stalled during hold')
 }
 const arrival=s.pan?stop-2:stop
 if(s.pan){
   const tripod=sample(arrival).pose
   const sign=Math.sign(still.pose.yaw-tripod.yaw)
   let yaw=tripod.yaw
   for(let frame=1;frame<=2*fps;frame++){
     const p=sample(arrival+frame/fps).pose
     for(const k of ['x','y','z','pitch','fov','r'])assert.equal(p[k],tripod[k],s.name+' '+k)
     assert((p.yaw-yaw)*sign>0,s.name+' pan stalled or reversed')
     yaw=p.yaw
   }
 }
 let previous=start.pose
 for(let frame=1;frame<=(arrival-s.start)*fps;frame++){
   const p=sample(s.start+frame/fps).pose
   const speed=Math.hypot(p.x-previous.x,p.z-previous.z)*fps
   assert(speed<1.4,s.name+' moves too fast')
   if(s.joins&&frame>(s===entry?wait*fps:0)&&frame<(arrival-s.start)*fps)assert(speed>0,s.name+' unexpected stationary pan')
   previous=p
 }
 for(const [id,on,length] of s.doors||[]){
   if(on<0)continue
   assert.equal(start.openings.get(id),0)
   assert.equal(sample(arrival).openings.get(id),1)
   assert(on+length<=arrival-s.start)
 }
}
assert(plan.seconds-3.88>=2&&plan.seconds-3.88<=3)
assert.equal(finish.start-sun.start,5)
assert.equal(sample(orbit.start).lights.length,0)
assert.equal(sample(sun.start-3.01).lights.length,11)
assert.deepEqual(sample(sun.start-3).lights,lightOrder)
assert.equal(sample(sun.start).lights.length,0)
assert.equal(sample(sun.start).night,false)
assert.equal(sample(finish.start).pose.yaw,0)
let maxDoors=0,devices=new Set()
for(let t=0;t<duration;t+=.1){
 const frame=sample(t)
 const active=[...frame.levels].filter(([,state])=>state.v>0).map(([id])=>id)
 maxDoors=Math.max(maxDoors,active.filter(i=>i>=4).length)
 active.forEach(id=>devices.add(id))
}
assert.equal(maxDoors,2)
assert.deepEqual([...devices],[0,1,2,3,4,5,17])
const pan=tours['v3.1']
assert.equal(pan.duration,144.6)
assert.equal(pan.score.beat,147/160)
assert.equal(pan.score.bars,39)
// The original entry sweep covered 23.75° in 4.75 seconds.
const foyer=pan.sequence[1]
assert.equal(foyer.pass,4.75*3/4)
assert(Math.abs(foyer.motion(0).yaw*180/Math.PI+19.75)<1e-8)
assert.deepEqual(pan.sequence.map(s=>s.name),sequence.map(s=>s.name))
assert(!pan.cues().some(e=>e.id===-2),'Already open doors must not trigger sound')
assert.deepEqual(pan.cues().filter(e=>e.id>=0).map(e=>[e.id,e.on]),
 tours['v5.1'].cues().filter(e=>e.id>=0).map(e=>[e.id,e.on]))
for(const shot of pan.sequence.filter(s=>!s.wide)){
 const stop=shot.start+shot.travel,end=pan.sample(stop+1e-7)
 const before=shot.motion(shot.pass-.001),via=shot.motion(shot.pass),after=shot.motion(shot.pass+.001)
 const direction=Math.sign(via.yaw-before.yaw)
 assert(Math.abs((end.pose.yaw-via.yaw)*180/Math.PI-5*direction)<1e-8)
 for(const state of end.levels.values())assert.deepEqual(state,{on:false,v:0})
 assert(Math.abs((after.yaw-via.yaw)/(via.yaw-before.yaw)-1)<.005)
 for(const axis of ['x','y','z','pitch','fov'])assert.equal(end.pose[axis],via[axis])
 assert(Math.abs(shot.seconds-shot.travel-.8)<1e-8)
 assert.notEqual(pan.sample(stop-.1).pose.yaw,end.pose.yaw)
 for(let i=1;i<fps*.8;i++){
   const held=pan.sample(stop+i/fps)
   assert.deepEqual(held.pose,end.pose)
   assert(held.t>end.t)
   if(shot.zone===0)assert(held.tvTime>end.tvTime)
 }
}
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({locale:'zh-CN',offline:true,viewport:{width:1366,height:768}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const click=selector=>p.locator(selector).click()
 const seek=t=>p.locator('#seek').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},t)
 const now=()=>p.locator('#seek').evaluate(el=>+el.value)
 await p.addInitScript(()=>{
   window.steps=[]
   document.addEventListener('DOMContentLoaded',()=>{
     const rail=document.getElementById('loadRail')
     const record=()=>steps.push(Number(rail.getAttribute('aria-valuenow')))
     record()
     new MutationObserver(record).observe(rail,{attributeFilter:['aria-valuenow']})
   })
   const start=AudioBufferSourceNode.prototype.start
   window.tracks=[]
   AudioBufferSourceNode.prototype.start=function(at,offset,...rest){
     if(this.buffer?.duration>90){
       const track={at,offset,ended:false,ctx:this.context,duration:this.buffer.duration}
       window.tracks.push(track)
       this.addEventListener('ended',()=>track.ended=true)
     }
     return start.call(this,at,offset,...rest)
   }
 })
 await p.goto(pathToFileURL(resolve('dist/index.html')).href)
 await p.waitForSelector('#loading',{state:'hidden'})
 assert.deepEqual(await p.evaluate(()=>[...new Set(steps)]),[0,1,2,3,4,5,6,7,8])
 assert.equal(await p.evaluate(()=>document.getElementById('workspace').inert),false)
 const read=selector=>p.locator(selector).boundingBox()
 const toggleFPS=async()=>{
   await p.keyboard.press('Control+f')
   assert(await p.locator('#fps').isHidden())
   await p.keyboard.press('Control+f')
   assert(await p.locator('#fps').isVisible())
 }
 for(const mode of ['home','plan']){
   await click('#'+mode)
   const box=await read('#fps')
   assert(box.x<80&&box.y>460)
   assert(box.y+box.height+10<(await read('#compass b')).y)
 }
 await toggleFPS()
 await click('#graphics')
 assert.equal(await p.inputValue('#rate'),'0')
 assert.equal(await p.innerText('#rate option:checked'),'跟随屏幕')
 assert.deepEqual(await p.locator('#rate option').allTextContents(),['跟随屏幕',...caps.map(n=>n+' FPS')])
 for(const cap of caps){
   await p.selectOption('#rate',String(cap))
   assert.equal(await p.inputValue('#rate'),String(cap))
 }
 await p.reload()
 await p.waitForSelector('#loading',{state:'hidden'})
 await click('#graphics')
 assert.equal(await p.inputValue('#rate'),'240')
 await p.selectOption('#rate','0')
 assert.equal(await p.innerText('[data-tier][aria-pressed=true]'),'高级')
 for(const i of [0,1,3,2]){
   await p.locator('[data-tier]').nth(i).click()
   assert.equal(await p.locator('[data-tier]').nth(i).getAttribute('aria-pressed'),'true')
 }
 await p.selectOption('#rate','30')
 await click('#closeSettings')
 await click('#walk')
 assert(await p.locator('#resume').isVisible())
 assert(await p.evaluate(()=>!document.pointerLockElement))
 await click('#resume')
 await p.waitForFunction(()=>!!document.pointerLockElement)
 for(const locked of [true,false]){
   if(!locked)await p.keyboard.press('Escape')
   const box=await read('#fps')
   assert(Math.abs(box.x+box.width/2-683)<2&&box.y<70)
   await toggleFPS()
 }
 await click('#night');await click('#kitchen');await click('[data-toggle="0"]')
 assert.equal(await p.inputValue('#tourVersion'),'v5.1')
 await click('#demo');await p.waitForTimeout(500)
 assert(await now()>0)
 await p.waitForFunction(()=>/^\d+\.\d FPS$/.test(document.getElementById('fps').textContent))
 assert.equal(await p.evaluate(()=>tracks[0].offset),0)
 const screen=await read('#fps')
 assert(screen.x>1100&&screen.y<75)
 await click('#mixToggle')
 for(const id of ['music','fx']){
   await click('#'+id+'Switch')
   assert.equal(await p.getAttribute('#'+id+'Switch','aria-pressed'),'false')
   await click('#'+id+'Switch')
   await p.locator('#'+id+'Level').evaluate(el=>{el.value=42;el.dispatchEvent(new Event('input'))})
   assert.equal(await p.textContent('#'+id+'Value'),'42%')
 }
 await click('#mixToggle')
 await click('#film')
 assert.match(await p.innerText('#pauseDemo'),/继续/)
 const frozen=await now()
 await p.waitForTimeout(360)
 assert.equal(await now(),frozen)
 await p.waitForFunction(()=>document.getElementById('fps').textContent==='0.0 FPS · 暂停')
 const waitFull=active=>p.waitForFunction(want=>!!document.fullscreenElement===want,active,{timeout:5000})
 assert(await p.evaluate(()=>tracks.at(-1).ended))
 await click('#tourFull');await waitFull(true)
 await toggleFPS()
 await click('#tourGraphics')
 assert.equal(await p.inputValue('#rate'),'30')
 await p.selectOption('#rate','165')
 await p.selectOption('#rate','60')
 await click('#closeSettings')
 await click('#tourFull');await waitFull(false)
 assert(await p.locator('#player').isVisible())
 assert.equal(await now(),frozen)
 await click('#tourFull');await waitFull(true)
 await p.keyboard.press('Escape');await waitFull(false)
 assert(await p.locator('#player').isVisible())
 assert.equal(await now(),frozen)
 for(const [i,s] of sequence.entries()){
   await seek(s.start+s.seconds*.5)
   const name=await p.locator('#film').getAttribute('aria-label')
   assert(name.startsWith((i+1)+'/'+sequence.length+' ')&&name.endsWith(s.name),name)
 }
 // Observe the two independent layers. The scene is drawn live while titles fade.
 const transitions=await p.evaluate(stages=>{
   const ctx=document.getElementById('film').getContext('2d'),seek=document.getElementById('seek')
   const image=ctx.drawImage,text=ctx.fillText
   let layers,opacity
   ctx.drawImage=function(source,...args){
     layers.push([source.id,this.globalAlpha])
     image.call(this,source,...args)
   }
   ctx.fillText=function(value,...args){
     if(opacity===undefined)opacity=this.globalAlpha
     text.call(this,value,...args)
   }
   function read(t){
     layers=[];opacity=undefined
     seek.value=t
     seek.dispatchEvent(new Event('input'))
     return {layers,opacity}
   }
   try{
     return stages.map(t=>[-.4,-.125,0,.16,.4].map(offset=>read(t+offset)))
   }finally{delete ctx.drawImage;delete ctx.fillText}
 },shots.filter(s=>s.continuous).map(s=>s.start))
 for(const frames of transitions){
   for(const frame of frames)assert.deepEqual(frame.layers,[['view',1]])
   assert.deepEqual(frames.map(f=>Math.round(f.opacity*100)),[100,50,0,50,100])
 }
 // Compare individual frames through the exporter path without encoding a video.
 assert(await p.locator('#seek').isVisible())
 function inspectOverlays(fps){
   const film=document.getElementById('film'),seek=document.getElementById('seek')
   const c=film.getContext('2d'),draw=c.fillText,labels=[]
   c.fillText=function(text,...args){labels.push(text);draw.call(this,text,...args)}
   function inspect(frame){
     labels.length=0
     seek.value=frame/fps;seek.dispatchEvent(new Event('input'))
     const pixel=c.getImageData(10,film.height-1,1,1).data
     return {labels:labels.filter(text=>/FPS|^#/.test(text)),line:pixel[0]===234&&pixel[1]===170&&pixel[2]===99}
   }
   try{
     const web=inspect(fps*4)
     film.dataset.exportFps=String(fps)
     const release=inspect(fps*4)
     film.dataset.debugFrame='1'
     return [web,release,inspect(fps*4),inspect(fps*4+1)]
   }finally{delete film.dataset.exportFps;delete film.dataset.debugFrame;delete c.fillText}
 }
 for(const outputRate of [30,fps]){
   const overlays=await p.evaluate(inspectOverlays,outputRate)
   assert.equal(await p.inputValue('#rate'),'60')
   const badge=outputRate.toFixed(1)+' FPS'
   assert.deepEqual(overlays[0],{labels:[],line:false})
   assert.deepEqual(overlays[1],{labels:[badge],line:true})
   for(const i of [1,2])assert.deepEqual(overlays[i+1],{labels:[badge,'#'+String(outputRate*4+i).padStart(4,'0')],line:true})
 }
 await click('#tourGraphics')
 await p.selectOption('#rate','0')
 await click('#closeSettings')
 const stove=sequence.find(s=>s.actions?.some(([id])=>id===1)).start+2.8
 await seek(stove)
 await p.screenshot({path:'output/playwright/demo.jpg',quality:93})
 await click('#film');await p.waitForTimeout(430)
 assert(await now()>stove)
 assert(Math.abs(await p.evaluate(()=>tracks.at(-1).offset)-stove)<.001)
 await seek(68.5);await p.waitForTimeout(350)
 assert(await p.evaluate(()=>{
   const {ctx,at,offset}=tracks.at(-1)
   return offset===68.5&&Math.abs(ctx.currentTime-at+offset-document.querySelector('#seek').value)<.18
 }))
 await p.keyboard.press('Escape')
 assert(await p.locator('#player').isHidden())
 await p.waitForFunction(()=>tracks.at(-1).ended)
 assert(await p.locator('#night.active').count())
 assert.equal(await p.locator('[data-toggle="0"]').getAttribute('aria-checked'),'true')
 await click('#demo');await seek(duration)
 assert.match(await p.locator('#pauseDemo').innerText(),/重播/)
 await click('#film');assert(await now()<2)
 await p.keyboard.press('Space');assert.match(await p.innerText('#pauseDemo'),/继续/)
 await click('#exitDemo')
 assert(await p.locator('#player').isHidden())
 await p.setViewportSize({width:390,height:844})
 await click('#demo');await click('#pauseDemo');await seek(stove)
 await p.screenshot({path:'.cache/phone-film.jpg',quality:93})
 await seek(sun.start-4)
 await p.waitForFunction(()=>document.getElementById('fps').textContent==='0.0 FPS · 暂停')
 await p.screenshot({path:'output/playwright/demo-mobile.jpg',quality:93})
 await click('#exitDemo')
 await p.selectOption('#tourVersion','v3.1')
 assert(await p.locator('#player').isHidden())
 await click('#demo')
 assert.equal(+await p.getAttribute('#seek','max'),pan.duration)
 await p.waitForFunction(d=>tracks.at(-1)?.duration===d,pan.duration)
 await click('#pauseDemo')
 for(const s of pan.sequence){
   await seek(s.start+s.seconds-.25)
   assert((await p.getAttribute('#film','aria-label')).endsWith(s.name))
 }
 await seek(37)
 await click('#film')
 assert.deepEqual(await p.evaluate(()=>[tracks.at(-1).duration,tracks.at(-1).offset]),[pan.duration,37])
 await seek(pan.duration)
 assert.match(await p.innerText('#pauseDemo'),/重播/)
 await click('#exitDemo')
 await p.selectOption('#tourVersion','v5.1')
 await click('#demo')
 assert.equal(+await p.getAttribute('#seek','max'),duration)
 assert.equal(await p.evaluate(()=>tracks.at(-1).duration),duration)
 await click('#exitDemo')
 assert.deepEqual(errors,[])
 console.log(sequence.length+' stages, fullscreen, room coverage, kitchen actions, final lighting, playback and restoration OK')
}finally{await b.close()}
