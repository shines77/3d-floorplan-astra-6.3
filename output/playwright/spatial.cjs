// Test the production scene graph without exposing debug controls in the shipped HTML.
const {chromium}=require('playwright'),fs=require('fs'),esbuild=require('esbuild')
const maps=Object.fromEntries(fs.readdirSync('src/maps').map(n=>{
  const [key,ext]=n.split('.')
  return [key,'data:image/'+(ext==='jpg'?'jpeg':'webp')+';base64,'+fs.readFileSync('src/maps/'+n).toString('base64')]
}))
const code=esbuild.buildSync({
  stdin:{contents:fs.readFileSync('src/app.js','utf8')+
    '\nObject.assign(window,{renderer,mirrors,livingTV,getBuffer:()=>buffer,pass,burners,drawScene,invalidate:()=>dirty=true,space,rooms,passages,animateTo,sequenceItems,tours,present,moveLeaf,enter,devices,hit,toggle,instruction,entryDoors,getPose:()=>pose,getSound:()=>sound})',
    resolveDir:require('path').resolve('src')},
  bundle:true,format:'esm',target:'es2022',define:{__HINGES__:JSON.stringify(require('../../tools/hinge-clips.cjs')),__RESIDENCE_MAPS__:JSON.stringify(maps)},write:false
}).outputFiles[0].text

;(async()=>{
  const br=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await br.newPage({locale:'zh-CN',viewport:{width:1366,height:768},offline:true})
    await p.setContent(fs.readFileSync('src/view.html','utf8')
      .replace('@plan',fs.readFileSync('floorplans/三室两厅两卫-尊崇大三居-户型平面图.jpg').toString('base64'))
      .replace('@script',()=>code.replace(/<\/script/gi,'<\\/script')))
    await p.waitForSelector('#loading',{state:'hidden'})
    // Test both frames and half frames against the same geometry used by free walking.
    console.log(await p.evaluate(()=>{
      const last=new Map()
      function sync(item,v){
        if(last.get(item)!==v){animateTo(item,v);last.set(item,v)}
      }
      let tested=0
      for(const {duration,sample} of Object.values(tours))for(let i=0;i<duration*60;i++){
        const {stage,pose,openings,levels}=sample(i/60)
        if(stage.wide)continue
        passages.forEach((item,j)=>sync(item,openings.get(j)||0))
        sequenceItems.forEach((item,j)=>sync(item,levels.get(j)?.v||0))
        if(!space.free(pose.x,pose.z))throw Error('Blocked tour at '+i/60+' s in '+stage.name)
        tested++
      }
      for(const item of last.keys())animateTo(item,item.v)
      return {tourPositions:tested}
    }))
    await p.mouse.click(40,32)
    console.log(await p.evaluate(async()=>{
      const check=(ok,info)=>{if(!ok)throw Error(info)}
      enter(9)
      const aa=document.getElementById('aa')
      const gl=renderer.getContext()
      if(!aa.disabled){
        for(const value of ['0','edge','auto']){
          aa.value=value
          aa.dispatchEvent(new Event('change'))
          drawScene(performance.now())
          const active=mirrors.filter(({m,isTV})=>m.visible&&!isTV)
          check(active.length>0,'No bathroom reflection')
          for(const {m,target} of active){
            check(Number.isInteger(target.samples)&&target.samples===getBuffer().samples,'Incorrect reflection MSAA')
            check(m.material.uniforms.smoothEdges.value===pass.uniforms.smoothEdges.value,'Incorrect edge filter')
            check(target.width>1&&target.height>1,'Missing reflection texture')
          }
          check(gl.getError()===gl.NO_ERROR,'Invalid reflection target')
        }
      }
      const pickMs={}
      for(const [id,x,y,label] of [[3,535,351,'入户门'],[2,367,345,'水龙头']]){
        enter(id)
        await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
        check(hit(x,y)?.label===label,'Missed '+label)
        const start=performance.now()
        for(let j=0;j<80;j++)check(hit(x+Math.sin(j),y+Math.cos(j))?.label===label,'Unstable '+label)
        pickMs[label]=(performance.now()-start)/80
        check(pickMs[label]<8,'Excessive picking time for '+label)
      }
      // Igniting either or both burners must not trigger another lighting program variant.
      enter(2,2)
      drawScene(performance.now())
      const programs=renderer.info.programs.length
      for(const count of [1,2,0]){
        burners.forEach((b,i)=>animateTo(b,Number(i<count)))
        invalidate();drawScene(performance.now())
        check(renderer.info.programs.length===programs,'Shader compilation during ignition')
        check(burners.filter(b=>b.fire.visible).length===count,'Flame visibility')
      }
      enter(3)
      for(const door of passages){
        const {x,z}=door.o.position
        door.level=0;door.on=false;moveLeaf(door,0)
        check(!space.free(x,z),door.label+' must block passage')
        const full=door===passages[1]||door.sliding
        check(door.max===(full?2:1),door.label+' wrong swing limit')
        if(!door.sliding){
          const mount=door.o.getObjectByName('hingeMount'),slab=door.o.getObjectByName('doorLeaf')
          const pin=mount.getWorldPosition(mount.position.clone())
          const localPin=slab.worldToLocal(pin.clone())
          slab.geometry.computeBoundingBox()
          const edge=slab.geometry.boundingBox.max
          check(Math.hypot(localPin.x-edge.x,Math.abs(localPin.z)-edge.z)<.009,door.label+' excessive hinge gap')
          check(Math.abs(door.sweep-door.max*Math.PI/2)<1e-6,door.label+' reduced opening')
          // A point on the rotation axis must stay fixed in both frame and slab coordinates.
          for(let i=1;i<=90*door.max;i++){
            door.anim(i/(90*door.max))
            door.leaves[0].sync()
            check(mount.getWorldPosition(pin.clone()).distanceTo(pin)<1e-6,door.label+' moving hinge pin')
            check(slab.localToWorld(localPin.clone()).distanceTo(pin)<1e-6,door.label+' off-axis rotation')
            check(!space.obstructed(door.leaves[0].solid),door.label+' clipped at '+i+' degrees')
          }
          door.anim(0)
          door.leaves[0].sync()
        }
        for(const level of full?[1,2,1,0,1,2]:[1,0,1]){
          check(instruction(door)===['关闭','半开','全开'][level],door.label+' wrong hint')
          toggle(door,true,true)
          check(door.level===level,door.label+' wrong stop')
          moveLeaf(door,level/door.max)
          if(!door.sliding)check(!space.obstructed(door.leaves[0].solid),'Obstructed '+door.label)
        }
      }
      // Walk the narrow aisle beside the dining chairs, then turn through the slider.
      const kitchen=passages[7]
      for(const level of [0,1,2]){
        kitchen.level=level;kitchen.on=level>0
        moveLeaf(kitchen,level/2)
        for(const x of [8.39,8.47,8.55]){
          const aisle=space.move(x,3.9,0,-2.22)
          check(Math.abs(aisle.z-1.68)<1e-6,'Dining chair blocked the aisle at '+x)
          const inside=space.move(aisle.x,aisle.z,9.62-x,0)
          if(!level){
            check(inside.x<8.82,'Crossed the closed kitchen door')
            continue
          }
          check(Math.abs(inside.x-9.62)<1e-6,'Kitchen entrance blocked at level '+level)
          const outside=space.move(inside.x,inside.z,x-inside.x,0)
          const back=space.move(outside.x,outside.z,0,2.22)
          check(Math.abs(back.x-x)<1e-6&&Math.abs(back.z-3.9)<1e-6,'Kitchen exit blocked at '+x)
        }
      }
      check(space.move(8.47,2.666,-1,0).x>8.3,'Crossed dining chair')
      check(space.move(8.47,2.666,1,0).x<8.74,'Crossed kitchen partition')
      for(const door of entryDoors){
        toggle(door,true,true);moveLeaf(door,1)
        check(door.v===1&&door.on,'Unable to open '+door.label)
        toggle(door,false,true);moveLeaf(door,0)
      }
      for(const level of [1,2]){
        const service=passages[1]
        service.level=level;moveLeaf(service,level/2)
        // A 5 cm flood fill from the foyer must reach every actual camera preset.
        const step=.05,q=[[95,79]],visited=new Set([95+79*512])
        for(let i=0;i<q.length;i++){
          const [x,z]=q[i]
          for(const [u,v] of [[x+1,z],[x,z+1],[x-1,z],[x,z-1]]){
            if(!visited.has(u+v*512)&&space.free(u*step,v*step-2)){
              visited.add(u+v*512);q.push([u,v])
            }
          }
        }
        for(const [i,r] of rooms.entries()){
          enter(i)
          const {x,z}=getPose()
          check(space.free(x,z)&&q.some(([a,b])=>Math.hypot(x-a*step,z-b*step+2)<.06),'Unreachable '+r.name)
        }
        check(q.some(([u,v])=>u===190&&v===20),'Service balcony blocked at level '+level)
      }
      check(space.move(4.6,7,4,0).x<5.2,'Crossed coffee table')
      check(space.move(4.6,7,-4,0).x>3.6,'Crossed living room wall')
      const entry=passages[0]
      Object.assign(getPose(),{x:4.85,z:0})
      entry.level=0;entry.on=false;moveLeaf(entry,0)
      check(entry.blocked&&entry.v>0&&space.free(4.85,0),'Closing door crossed the player')
      enter(2);moveLeaf(entry,0)
      check(!entry.blocked&&entry.v===0,'Could not finish closing door')

      // Compare post-HRTF signal levels at equal elevation in a controlled listener pose.
      const audio=getSound(),c=audio.ctx,splitter=c.createChannelSplitter(2)
      audio.master.connect(splitter)
      const channels=[0,1].map(i=>{
        const a=c.createAnalyser();splitter.connect(a,i);a.fftSize=8192;return a
      })
      const rms=a=>{
        const signal=new Float32Array(a.fftSize)
        a.getFloatTimeDomainData(signal)
        return Math.sqrt(signal.reduce((s,x)=>s+x*x,0)/signal.length)
      }
      const tap=devices[0]
      tap.on=true;audio.mix(false)
      const {x,z}=tap.o.position
      async function sample(distance,yaw){
        Object.assign(getPose(),{x,z:z+distance,y:1.05,pitch:0,yaw})
        audio.listen(true,getPose())
        await new Promise(ok=>setTimeout(ok,780))
        return channels.map(rms)
      }
      const near=await sample(1,0),far=await sample(2,0),behindWall=await sample(4,0)
      const left=await sample(1,Math.PI/2),right=await sample(1,-Math.PI/2)
      const ratio=(far[0]+far[1])/(near[0]+near[1])
      check(ratio>.40&&ratio<.6,'Unexpected distance attenuation '+ratio)
      check(left[0]>left[1]*1.6&&right[1]>right[0]*1.6,'Incorrect stereo direction')
      check(behindWall[0]+behindWall[1]<(near[0]+near[1])*.18,'Missing partition loss')
      const levels=[],cutoffs=[]
      for(const level of [0,1,2]){
        kitchen.level=level;kitchen.on=level>0;moveLeaf(kitchen,level/2)
        Object.assign(getPose(),{x:8.42,z:1.68,y:1.45,pitch:0,yaw:Math.PI/2})
        audio.listen(true,getPose())
        await new Promise(ok=>setTimeout(ok,920))
        levels.push(channels.map(rms).reduce((a,b)=>a+b))
        cutoffs.push(audio.sources.get(tap).filter.frequency.value)
      }
      check(levels[1]>levels[0]*1.8&&levels[2]>levels[1]*1.22,'Door transmission '+levels)
      check(cutoffs[0]<1100&&cutoffs[2]>12000,'Door filtering '+cutoffs)
      const tails=rooms.map((_,i)=>audio.reverb.impulse(i).duration)
      check(tails[8]>tails[4]*2&&tails[4]>tails[10],'Incorrect room tails')
      // Check the effects bus after spatialisation, independently of the score.
      tap.on=false;audio.mix(false)
      const click=selector=>document.querySelector(selector).click()
      click('#kitchen')
      enter(2,1)
      const events=[],clips=[],playDoor=audio.playDoor.bind(audio)
      audio.playDoor=(item,key,...args)=>{
        clips.push(key)
        playDoor(item,key,...args)
      }
      for(const type of ['mechanical','hinge']){
        const play=audio[type].bind(audio)
        audio[type]=(item,stop,...args)=>{
          if(item.kind==='door'&&type!=='hinge')throw Error(item.label+' must use recorded cabinet audio')
          events.push({item,stop,v:item.v})
          play(item,stop,...args)
        }
      }
      const wait=ms=>new Promise(done=>setTimeout(done,ms))
      await wait(520)
      const levelsDB=[]
      async function operate(selector,item,target){
        events.length=clips.length=0
        click(selector)
        let peak=0
        for(let i=0;i<120;i++){
          await wait(25)
          peak=Math.max(peak,...channels.map(rms))
          if(events.some(e=>e.stop))break
        }
        // A closed latch sounds at the physical end stop, not at the start of the swing.
        await wait(135)
        peak=Math.max(peak,...channels.map(rms))
        const [start,end]=events
        check(events.length===2&&start.item===item&&!start.stop&&end.item===item&&end.stop&&end.v===target,
          selector+' missing or duplicate movement/stop at '+target)
        if(item.kind==='door'||item.kind==='passage'&&!item.sliding){
          const kind=item.kind==='door'?'cabinet':'room'
          const swing=kind+'-swing'
          const expected=target===0?[swing,kind+'-close']:start.v===0?[kind+'-open']:[swing]
          if(kind==='room'&&target===1)expected.push('room-stop')
          check(clips.length===expected.length&&clips.every((key,i)=>key.startsWith(expected[i])),
            item.label+' unexpected recordings '+clips)
        }
        const db=Math.round(20*Math.log10(peak))
        check(db>-42,selector+' too quiet at '+db+' dB')
        levelsDB.push(db)
      }
      click('#passages')
      for(const v of [.5,0,.5,1])await operate('[data-toggle="7"]',kitchen,v)
      // The service door has three positions. Only leaving and reaching
      // closed should sound the handle or strike plate.
      const serviceDoor=passages[1]
      serviceDoor.level=0;serviceDoor.on=false;moveLeaf(serviceDoor,0)
      clips.length=0
      for(const v of [.5,1,.5,0]){
        toggle(serviceDoor)
        moveLeaf(serviceDoor,v)
        audio.latch(serviceDoor)
      }
      check(clips.join(',')==='room-open-alt,room-swing,room-stop,room-swing,room-swing,room-close-alt',
        'False latch at an intermediate stop: '+clips)
      audio.stopDoors()
      enter(3)
      Object.assign(getPose(),{x:4.85,z:1.12,y:1.5,yaw:0,pitch:0})
      for(const v of [1,0])await operate('[data-toggle="0"]',entry,v)
      for(const v of [1,0])await operate('[data-entry="0"]',entryDoors[0],v)
      click('#kitchen')
      for(const [selector,id] of [['[data-toggle="3"]',3],['[data-door="0"]',4],['[data-door="13"]',17],['[data-all]',4]]){
        for(const v of [1,0])await operate(selector==='[data-all]'?'[data-all="'+v+'"]':selector,sequenceItems[id],v)
      }
      // Sample across each cue synchronously so low GPU frame rates cannot skip a boundary.
      click('#demo')
      let checks=0
      function cue(item,time,length,target){
        events.length=clips.length=0
        present(time-.03,true)
        check(!events.length&&!audio.playingDoors.size,'Unexpected sound while seeking')
        present(time+.03)
        present(time+length+.03)
        if(item.kind==='passage'&&!item.sliding){
          check(clips.join(',')==='room-open-alt,room-stop',item.label+' wrong opening or stop: '+clips)
        }
        const hits=events.filter(e=>e.item===item)
        check(hits.length===2&&!hits[0].stop&&hits[1].stop&&hits[1].v===target,item.label+' missing demo cue at '+time)
        checks++
      }
      const {sequence}=tours['v5.1']
      for(const s of sequence){
        for(const [id,on,length] of s.doors||[])if(on>=0)cue(passages[id],s.start+on,length,1)
        for(const [id,on,off] of s.actions||[])if(id>=3){
          cue(sequenceItems[id],s.start+on,.73,1)
          cue(sequenceItems[id],s.start+off,.73,0)
        }
      }
      check(checks>=17,'Missing door or kitchen cues')
      // Sample the real TV shader while the camera is fixed. Day starts
      // a new slide at 6 s. The night fade finishes during the hold.
      const tv=livingTV.material.uniforms
      for(const stage of sequence.filter(s=>s.zone===0)){
        const at=stage.start+stage.seconds-stage.hold
        present(at+.01,true)
        const first=tv.current.value,fade=tv.fade.value
        present(at+.75,true)
        check(livingTV.visible,'TV hidden during hold')
        if(stage.night)check(tv.fade.value===1&&fade<1,'Night TV fade froze')
        else check(tv.previous.value===first&&tv.current.value!==first&&tv.fade.value>0&&tv.fade.value<1,
          'Day TV did not change while camera held')
        present(at+.01,true)
        check(tv.current.value===first&&tv.fade.value===fade,'TV out of sync after seeking')
      }
      click('#exitDemo')
      check(!audio.playingDoors.size,'Leftover sounds after exit')
      return {levelsDB,checks,programs,pickMs,reachable:rooms.length,obstacles:space.solids.length,ratio,left,right,levels,cutoffs,tails}
    }))
  }finally{await br.close()}
})()
