// All room doors share the bedroom handle recording. Cabinet and closing
// sounds retain their alternate takes.
// Keep the original pitch regardless of how quickly the player moves a leaf.
export const hingeRate=24000
export function hingeKey(cabinet,action,take){
 if(!cabinet&&action==='open')return 'room-open-alt'
 if(action==='stop')return 'room-stop'
 return (cabinet?'cabinet-':'room-')+action+(action!=='swing'&&take%2?'-alt':'')
}
export function hingePCM(bank,key){
 // The wall stop is a softer wood impact, without the closing latch.
 const source=key==='room-stop'?'cabinet-close':key.endsWith('-swing')?'swing':key
 const gain=key==='room-stop'?.48:key==='cabinet-swing'?.38:key.startsWith('cabinet-')?.75:1
 const pcm=atob(bank[source]),out=new Float32Array(pcm.length/2)
 for(let i=0;i<out.length;i++){
   const word=pcm.charCodeAt(i*2)|(pcm.charCodeAt(i*2+1)<<8)
   out[i]=gain*(word<<16>>16)/32768
 }
 return out
}

// Mono mechanical sounds shared by the spatial player and the offline mix.
// The end stop is a separate clip: a door can reverse or be blocked in flight.
export const cabinetTravel=.73
export function doorClip(kind,opening,stop,rate){
 const slider=kind==='slider'
 const duration=stop?.32:slider?1.12:cabinetTravel
 const samples=new Float32Array(Math.round(rate*duration))
 const tau=2*Math.PI
 let seed=opening?2671:4117
 function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
 // Each contact excites the panel, its hardware and a short broadband attack.
 function knock(at,hz,level,decay){
   for(let i=Math.round(at*rate),j=0;i<samples.length&&j<rate*decay*7;i++,j++){
     const t=j/rate,phase=t*tau*hz
     const a=Math.min(1,t/.0015)*level*Math.exp(-t/decay)
     samples[i]+=a*(Math.sin(phase)+.52*Math.sin(phase*2.43)+.28*Math.sin(phase*5.24)
       +noise()*1.6*Math.exp(-t/.011))
   }
 }
 if(stop){
   const level=slider?.29:opening?.21:.34
   knock(0,slider?165:103,level,slider?.043:.064)
   knock(.016,slider?627:308,level*.54,.026)
   knock(slider?.043:.068,slider?921:691,level*.31,.022)
 }else{
   if(slider){
     knock(.003,365,.29,.04)
     knock(.052,811,.15,.023)
   }else{
     knock(.003,opening?186:257,opening?.31:.15,.056)
     if(opening)knock(.063,475,.24,.033)
   }
   // Rollers moving over a rail or a pressure seal releasing.
   const alpha=hz=>1-Math.exp(-tau*hz/rate)
   const lo=alpha(slider?145:265),hi=alpha(slider?1550:2600)
   let low=0,high=0
   for(let i=0;i<samples.length;i++){
     const t=i/rate,u=t/duration,n=noise()
     low+=(n-low)*lo;high+=(n-high)*hi
     const speed=Math.sin(Math.PI*u)
     const rolling=.79+.14*Math.cos(tau*(8*u+2*u*u))+.07*Math.sin(tau*42*t)
     const seal=opening?Math.min(1,t/.055)*Math.exp(-t*7):0
     const envelope=slider?1.28*rolling*Math.sqrt(speed):.13*speed+.53*seal
     samples[i]+=(high-low)*envelope
   }
 }
 // Trim movement and end stops together in both the player and the offline mix.
 const gain=slider?.56:.63
 for(let i=0;i<samples.length;i++){
   samples[i]=gain*Math.tanh(samples[i])*Math.min(1,(samples.length-1-i)/(rate*.012))
 }
 return samples
}
