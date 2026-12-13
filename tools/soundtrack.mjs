// Original instrumental bed and synchronised foley for the MP4.
import {duration,cues} from '../src/tour.mjs'
import {writeFileSync} from 'node:fs'
const rate=48000,n=rate*duration,pcm=new Float32Array(n*2)
const tau=Math.PI*2,beat=duration/160
let seed=1551
function noise(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/2147483648-1}
function voice(time,length,pan,volume,tone){
 const left=volume*Math.sqrt(1-pan),right=volume*Math.sqrt(1+pan)
 const start=Math.round(time*rate),end=Math.min(n,start+Math.floor(length*rate))
 for(let i=start;i<end;i++){
   const t=(i-start)/rate,value=tone(t)*Math.min(1,(end-i)/800)
   pcm[i*2]+=value*left;pcm[i*2+1]+=value*right
 }
}
function key(at,midi,vol,pan,decay=1){
 const w=tau*440*2**((midi-69)/12)
 voice(at,4.8*decay,pan,vol,t=>{
   const a=w*t,d=Math.exp(-t/decay)
   return Math.min(1,t/.012)*d*(.72*Math.sin(a)+.28*Math.sin(a*1.0018)+
    .27*d*Math.sin(2.001*a)+.13*d*d*Math.sin(3.003*a)+.028*d**5*Math.sin(5.018*a))
 })
}
const chords=[
 [38,54,57,61,64],[33,52,57,59,61],[35,50,54,57,61],[31,50,55,59,62],
 [40,55,59,62,66],[37,52,57,61,64],[31,50,54,59,62],[33,52,55,59,64]
]
const motifs=[[69,73,76,74],[71,69,64],[66,69,73,71],[69,66,62],[67,71,74,76],[73,69,64],[66,71,69,66],[64,62,61]]
for(let bar=0;bar<40;bar++){
 const k=bar===39?0:bar%8,start=bar*beat*4,c=chords[k]
 const vol=bar>=8&&bar<=15?.69:bar>=28&&bar<32?.83:1
 key(start,c[0],.067*vol,-.09,1.34)
 for(let j=1;j<5;j++){
   const midi=c[j],pan=(j-2.5)*.27,w=tau*440*2**((midi-69)/12)
   voice(start,4.9,pan,.012*vol,t=>Math.min(1,t/.79)*Math.min(1,(4.9-t)/1.85)*
     (Math.sin(w*t)+.5*Math.sin(w*t*.998)+.18*Math.sin(w*t*2.001)))
   key(start+.034*j,midi,.024*vol,pan,.91)
 }
 if(bar===39){key(start+.32,74,.063,0,1.65);break}
 const melody=motifs[k]
 const pattern=bar%3===0?[0,1.5,2.5,3.5]:[.5,1.5,2,3]
 for(let j=0;j<melody.length;j++){
   if(bar<2&&j>0||bar>=8&&bar<16&&j%2||bar%8===7&&j>1)continue
   const note=melody[j]+(bar>=16&&bar<24?-12:0)
   key(start+beat*pattern[j]+.02*noise(),note,(.043+.006*noise())*vol,.22*noise(),1.06)
 }
 if(bar>2&&bar<38){
   key(start+beat*2.5,c[2],.024*vol,-.33,.7)
   key(start+beat*3.5,c[3],.022*vol,.34,.75)
 }
}
// Short stereo reflections with distinct delays for each ear.
for(const [seconds,g] of [[.037,.17],[.071,.14],[.143,.13],[.263,.135],[.399,.11]]){
 const lag=Math.round(seconds*rate)*2
 for(let i=lag;i<pcm.length;i++)pcm[i]+=g*pcm[(i-lag)^1]
}
const tap=cues()
for(const {time,id,on,door} of tap){
 const pan=[-.08,-.22,.22,.18,-.26,.22,-.23][id]||0
 const end=tap.find(e=>e.id===id&&e.time>time&&!e.on)
 if(id===-2){
   let low=0
   const length=door>=7?1.06:.88
   voice(time+.04,length,pan,door>=7?.067:.039,t=>{
     low+=.095*(noise()-low)
     return low*Math.sin(Math.PI*t/length)*(.85+.15*Math.sin(t*47))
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
 }else if(id>=3){
   if(id===3&&on)voice(time,end.time-time,pan,.014,t=>Math.sin(tau*111*t)*Math.min(1,t*6))
   const at=on?time+.025:time+.624
   voice(at,.31,pan,id===3?.106:.081,t=>(Math.sin(tau*t*(185-263*t))+.67*noise()*Math.exp(-48*t))*Math.exp(-t*19))
   voice(at+.052,.21,pan,.037,t=>Math.sin(tau*t*90)*Math.exp(-t*24))
 }
 if(id<1)voice(time,.09,pan,id<0?.044:.078,t=>Math.exp(-t*60)*(.74*noise()+Math.sin(tau*769*t)))
}
for(let i=0;i<n;i++){
 const g=Math.max(0,Math.min(1,i/(rate*.31),(n-i)/(rate*2.18)))
 pcm[2*i]*=g;pcm[2*i+1]*=g
}
writeFileSync('.cache/tour-v2.f32',new Uint8Array(pcm.buffer))
