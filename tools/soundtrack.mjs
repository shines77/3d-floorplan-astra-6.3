// Original instrumental bed and synchronised foley for the MP4.
import {exportJob} from './export-paths.mjs'
import clips from './hinge-clips.cjs'
import {doorClip,cabinetTravel,hingeKey,hingePCM,hingeRate} from '../src/door-audio.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {compose} from '../src/score.mjs'
const {audioPath,duration,cues,score}=exportJob(process.argv[2])
mkdirSync('.cache',{recursive:true})
const rate=48000
const {pcm,tau,voice,noise,finish}=compose(rate,duration,null,score)
function mechanism(time,pan,kind,opening,travel){
 for(const stop of [false,true]){
   const wave=doorClip(kind,opening,stop,rate)
   const length=stop?wave.length/rate:travel
   voice(stop?time+travel:time,length,pan,.32,t=>wave[Math.floor(t*wave.length/length)])
 }
}
function hinge(time,pan,cabinet,take,action){
 const wave=hingePCM(clips,hingeKey(cabinet,action,take))
 voice(time,wave.length/hingeRate,pan,.32,t=>{
   const pos=t*hingeRate,i=Math.floor(pos)
   return wave[i]+((wave[i+1]??0)-wave[i])*(pos-i)
 })
}
const tap=cues()
for(const {time,id,on,door,length} of tap){
 const pan=[-.08,-.22,.22,.18,-.26,.22,-.23][id]||0
 const end=tap.find(e=>e.id===id&&e.time>time&&!e.on)
 if(id===-2&&door>=7){
   mechanism(time,pan,'slider',on,length)
   continue
 }
 if(id===-2||id>=4){
   const cabinet=id>=4,take=cabinet?id-4:door
   hinge(time,pan,cabinet,take,on?'open':'swing')
   if(!cabinet)hinge(time+length,pan,false,take,'stop')
   else if(!on)hinge(time+cabinetTravel,pan,true,take,'close')
   continue
 }
 if(id===0&&on){
   let low=0,mid=0
   const len=end.time-time+.24
   voice(time+.06,len,pan,.112,t=>{
     const v=noise();low+=.088*(v-low);mid+=.49*(v-mid)
     return (mid-low)*Math.min(1,t*7,(len-t)*6)*(.90+.06*Math.sin(t*21)+.03*Math.sin(t*47))
   })
 }else if((id===1||id===2)&&on){
   let h=0
   voice(time+.12,end.time-time,pan,.083,t=>{
     h+=.14*(noise()-h);return h*(.64+Math.exp(-6*t))
   })
   for(let i=0;i<3;i++)voice(time+.085*i,.07,pan,.084,t=>Math.exp(-t*80)*(.6*noise()+Math.sin(tau*1390*t)))
 }else if(id===3){
   if(on)voice(time,end.time-time,pan,.014,t=>Math.sin(tau*111*t)*Math.min(1,t*6))
   mechanism(time,pan,'fridge',on,cabinetTravel)
 }
 if(id<1)voice(time,.09,pan,id===0?.078:.044,t=>Math.exp(-t*60)*(.74*noise()+Math.sin(tau*769*t)))
}
finish()
writeFileSync(audioPath,new Uint8Array(pcm.buffer))
