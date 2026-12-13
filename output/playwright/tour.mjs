import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {sequence,duration,sample,lightOrder,fps} from '../../src/tour.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

assert(duration>=90&&duration<=150)
assert.equal(new Set(sequence.filter(s=>!s.wide&&!s.night).map(s=>s.zone)).size,12)
const [orbit,sun,finish,plan]=sequence.slice(-4)
assert.equal(fps,30)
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
for(const s of sequence.filter(s=>s.continuous)){
 const a=sample(s.start-.001),b=sample(s.start)
 for(const k of Object.keys(a.pose))assert(Math.abs(a.pose[k]-b.pose[k])<.0001,s.name+' '+k)
 for(let i=0;i<10;i++)assert.equal(a.openings.get(i)||0,b.openings.get(i)||0)
}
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
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({offline:true,viewport:{width:1366,height:768}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const click=selector=>p.locator(selector).click()
 const seek=t=>p.locator('#seek').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},t)
 const now=()=>p.locator('#seek').evaluate(el=>+el.value)
 await p.goto(pathToFileURL(resolve('index.html')).href)
 await p.waitForSelector('#loading',{state:'hidden'})
 await click('#night');await click('#kitchen');await click('[data-toggle="0"]')
 await click('#demo');await p.waitForTimeout(500)
 assert(await now()>0)
 await click('#pauseDemo')
 const frozen=await now()
 await p.waitForTimeout(360)
 assert.equal(await now(),frozen)
 const waitFull=active=>p.waitForFunction(want=>!!document.fullscreenElement===want,active,{timeout:5000})
 await click('#tourFull');await waitFull(true)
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
 const stove=sequence.find(s=>s.actions?.some(([id])=>id===1)).start+2.8
 await seek(stove)
 await p.screenshot({path:'output/playwright/demo.jpg',quality:93})
 await p.keyboard.press('Space');await p.waitForTimeout(430)
 assert(await now()>stove)
 await p.keyboard.press('Escape')
 assert(await p.locator('#player').isHidden())
 assert(await p.locator('#night.active').count())
 assert.equal(await p.locator('[data-toggle="0"]').getAttribute('aria-checked'),'true')
 await click('#demo');await seek(duration)
 assert.match(await p.locator('#pauseDemo').innerText(),/重播/)
 await click('#pauseDemo');assert(await now()<2)
 await click('#exitDemo')
 assert(await p.locator('#player').isHidden())
 await p.setViewportSize({width:390,height:844})
 await click('#demo');await click('#pauseDemo');await seek(stove)
 await p.screenshot({path:'.cache/phone-film.jpg',quality:93})
 await seek(sun.start-4)
 await p.screenshot({path:'output/playwright/demo-mobile.jpg',quality:93})
 await click('#exitDemo')
 assert.deepEqual(errors,[])
 console.log(sequence.length+' stages, fullscreen, room coverage, kitchen actions, final lighting, playback and restoration OK')
}finally{await b.close()}
