// Original instrumental bed and synchronised foley for the MP4.
import {audioPath} from './export-paths.mjs'
import {duration,cues} from '../src/tour.mjs'
import {doorClip,cabinetTravel} from '../src/door-audio.mjs'
import {writeFileSync} from 'node:fs'
import {compose} from '../src/score.mjs'
const rate=48000
const {pcm,tau,voice,noise,finish}=compose(rate,duration)
function mechanism(time,pan,kind,opening,travel){
 for(const stop of [false,true]){
   const wave=doorClip(kind,opening,stop,rate)
   const length=stop?wave.length/rate:travel
   voice(stop?time+travel:time,length,pan,.32,t=>wave[Math.floor(t*wave.length/length)])
 }
}
const tap=cues()
for(const {time,id,on,door,length} of tap){
 const pan=[-.08,-.22,.22,.18,-.26,.22,-.23][id]||0
 const end=tap.find(e=>e.id===id&&e.time>time&&!e.on)
 if(id===-2&&door>=7){
   mechanism(time,pan,'slider',on,length)
   continue
 }
 const hinge=id===-2||id>=4
 if(hinge){
   let low=0
   voice(time+.04,.88,pan,.039,t=>{
     low+=.095*(noise()-low)
     return low*Math.sin(Math.PI*t/.88)*(.85+.15*Math.sin(t*47))
   })
   voice(time+.09,.27,pan,.038,t=>Math.sin(tau*t*(235-160*t))*Math.exp(-t*20))
 }else if(id===0&&on){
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
 if(hinge||id<1)voice(time,.09,pan,id===0?.078:.044,t=>Math.exp(-t*60)*(.74*noise()+Math.sin(tau*769*t)))
}
finish()
writeFileSync(audioPath,new Uint8Array(pcm.buffer))
