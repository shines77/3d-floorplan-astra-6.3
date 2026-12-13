// Integrate a first-order camera response between timestamped pointer samples.
// A constant-speed drag is a ramp, even if several events arrive before one draw.
const damping=.017
export class PointerMotion {
 axes=new Map()
 reset(){this.axes.clear()}
 move(key,time,value,goal,pose){
   const prev=this.axes.get(key)
   const dt=prev&&prev.value===goal[key]?time-prev.time:Infinity
   let lag=value-pose[key],speed=0
   if(dt>=0&&dt<=75){
     if(dt>0)speed=(value-prev.value)/dt
     const x=damping*dt,decay=Math.exp(-x)
     lag=prev.lag*decay+(value-prev.value)*(x?-Math.expm1(-x)/x:1)
   }
   this.axes.set(key,{time,value,lag,speed})
   goal[key]=value
 }
 sample(key,stamp,goal,current,dt){
   const prev=this.axes.get(key)
   if(prev&&prev.value===goal){
     // Bridge at most one short input gap. Never extrapolate past the target.
     const age=Math.max(0,stamp-prev.time),h=Math.min(age,14)
     const advance=prev.speed*(h+Math.expm1(-damping*h)/damping)
     const lag=prev.lag*Math.exp(-damping*h)
     const remaining=lag*advance>0?Math.sign(lag)*Math.max(0,Math.abs(lag)-Math.abs(advance)):lag
     return goal-remaining*Math.exp(-damping*(age-h))
   }
   return current+(goal-current)*(1-Math.exp(-damping*1000*dt))
 }
}
