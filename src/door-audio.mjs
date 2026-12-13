// Mono mechanical sounds shared by the spatial player and the offline mix.
// The end stop is a separate clip: a door can reverse or be blocked in flight.
export const cabinetTravel=.73
export function doorClip(kind,opening,stop,rate){
 const slider=kind==='slider',fridge=kind==='fridge'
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
   knock(0,slider?165:fridge?103:204,level,fridge?.064:.043)
   knock(.016,slider?627:fridge?308:511,level*.54,.026)
   knock(fridge?.068:.043,slider?921:fridge?691:1165,level*.31,.022)
 }else{
   if(slider){
     knock(.003,365,.29,.04)
     knock(.052,811,.15,.023)
   }else if(fridge){
     knock(.003,opening?186:257,opening?.31:.15,.056)
     if(opening)knock(.063,475,.24,.033)
   }else{
     knock(.003,442,.31,.034)
     knock(.039,997,.22,.021)
     knock(.123,255,.12,.038)
   }
   // Rollers moving over a rail, a pressure seal releasing, or a small damped hinge.
   const alpha=hz=>1-Math.exp(-tau*hz/rate)
   const lo=alpha(slider?145:fridge?265:510),hi=alpha(slider?1550:fridge?2600:2850)
   let low=0,high=0
   for(let i=0;i<samples.length;i++){
     const t=i/rate,u=t/duration,n=noise()
     low+=(n-low)*lo;high+=(n-high)*hi
     const speed=Math.sin(Math.PI*u)
     const rolling=.79+.14*Math.cos(tau*(8*u+2*u*u))+.07*Math.sin(tau*42*t)
     const seal=opening?Math.min(1,t/.055)*Math.exp(-t*7):0
     const envelope=slider?1.28*rolling*Math.sqrt(speed):fridge?.13*speed+.53*seal:.16*speed*rolling
     samples[i]+=(high-low)*envelope
   }
 }
 // Trim movement and end stops together in both the player and the offline mix.
 const gain=slider?.56:fridge?.63:1
 for(let i=0;i<samples.length;i++){
   samples[i]=gain*Math.tanh(samples[i])*Math.min(1,(samples.length-1-i)/(rate*.012))
 }
 return samples
}
