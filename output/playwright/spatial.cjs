// Test the production scene graph without exposing debug controls in the shipped HTML.
const {chromium}=require('playwright'),fs=require('fs'),esbuild=require('esbuild')
const maps=Object.fromEntries(fs.readdirSync('src/maps').map(n=>{
  const [key,ext]=n.split('.')
  return [key,'data:image/'+(ext==='jpg'?'jpeg':'webp')+';base64,'+fs.readFileSync('src/maps/'+n).toString('base64')]
}))
const code=esbuild.buildSync({
  stdin:{contents:fs.readFileSync('src/app.js','utf8')+
    '\nObject.assign(window,{space,rooms,passages,moveLeaf,enter,devices,getPose:()=>pose,getSound:()=>sound})',
    resolveDir:require('path').resolve('src')},
  bundle:true,define:{__RESIDENCE_MAPS__:JSON.stringify(maps)},write:false
}).outputFiles[0].text

;(async()=>{
  const br=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await br.newPage({viewport:{width:960,height:620},offline:true})
    await p.setContent(fs.readFileSync('src/view.html','utf8')
      .replace('@plan',fs.readFileSync('src/plan.jpg').toString('base64'))
      .replace('@script',()=>code.replace(/<\/script/gi,'<\\/script')))
    await p.waitForSelector('#loading',{state:'hidden'})
    await p.mouse.click(40,32)
    console.log(await p.evaluate(async()=>{
      const check=(ok,info)=>{if(!ok)throw Error(info)}
      for(const door of passages){
        const {x,z}=door.o.position
        door.on=false;moveLeaf(door,0)
        check(!space.free(x,z),door.label+' must block passage')
        door.on=true;moveLeaf(door,1)
      }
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
      check(space.move(4.6,7,4,0).x<5.2,'Crossed coffee table')
      check(space.move(4.6,7,-4,0).x>3.6,'Crossed living room wall')
      const entry=passages[0]
      Object.assign(getPose(),{x:4.85,z:0})
      entry.on=false;moveLeaf(entry,0)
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
      const near=await sample(1,0),far=await sample(4,0)
      const left=await sample(1,Math.PI/2),right=await sample(1,-Math.PI/2)
      const ratio=(far[0]+far[1])/(near[0]+near[1])
      check(ratio>.19&&ratio<.31,'Unexpected distance attenuation '+ratio)
      check(left[0]>left[1]*1.6&&right[1]>right[0]*1.6,'Incorrect stereo direction')
      return {reachable:rooms.length,obstacles:space.solids.length,ratio,left,right}
    }))
  }finally{await br.close()}
})()
