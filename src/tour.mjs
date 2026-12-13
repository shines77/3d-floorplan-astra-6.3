// Eye X/Y/Z, aim X/Y/Z and vertical field of view, in metres and degrees.
const room=(name,zone,seconds,from,to,actions=[])=>({name,zone,seconds,from,to,actions})
const living=room('客厅',0,6.5,[8.78,1.54,4.55,5.9,1.06,7.55,53],[9.44,1.41,5.22,5.34,1.12,7.04,50])
const dining=room('餐厅',1,5,[7.04,1.48,4.79,7.49,1.11,1.73,51],[8.24,1.45,4.23,7.16,1.08,1.66,49])
const suite=room('主卧',4,6,[10.93,1.46,8.89,12.91,1.06,6.99,53],[11.74,1.34,8.88,13.56,1.07,7.04,53])
const evening=shot=>({...shot,seconds:4.75,night:true,from:shot.to,to:shot.from})
export const lightOrder=[0,1,4,5,6,2,3,7,8,9,10,11]
export const sequence=[
 {name:'尊崇大三居',seconds:5.5,wide:'intro'},
 room('玄关',3,4.5,[4.44,1.49,4.35,4.93,1.24,.68,51],[4.85,1.43,3.66,4.69,1.16,.83,49]),
 living,dining,
 room('厨房',2,4,[8.65,1.54,2.12,10.45,1.19,1.15,53],[9.37,1.53,2.36,10.65,1.12,1.03,53]),
 room('厨房 · 水龙头',2,5,[9.83,1.57,1.57,10.25,1.04,.38,46],[10.34,1.53,1.44,10.26,1.01,.37,43],[[0,1,3.95]]),
 room('厨房 · 双燃气灶',2,6,[9.93,1.62,1.42,11.22,.99,1.72,42],[10.19,1.65,1.99,11.24,.97,1.73,39],[[1,.92,4.46],[2,1.72,5.02]]),
 room('厨房 · 冰箱',2,5.5,[10.13,1.35,.92,9.51,1.13,2.64,56],[9.61,1.26,.96,9.41,1.12,2.73,56],[[3,.92,4.05]]),
 room('厨房 · 地柜',2,5.5,[9.58,1.04,2.32,9.59,.46,.73,48],[9.86,.92,2.31,9.54,.46,.71,44],[[4,.82,4.12],[5,1.23,3.65]]),
 room('厨房 · 吊柜',2,5,[9.39,1.54,1.64,11.4,1.91,.99,48],[9.88,1.64,1.64,11.47,1.98,1.05,46],[[17,.94,3.7]]),
 room('生活阳台',11,4.5,[8.24,1.45,-.37,10.78,1.04,-1.08,52],[9.28,1.38,-.37,10.95,.94,-.92,52]),
 room('次卧 · 书房',6,5,[2.71,1.47,3.03,1.18,1.02,1.12,54],[2.71,1.40,2.59,1.0,1.02,1.56,53]),
 room('公卫',9,4,[.57,1.44,4.42,1.7,1.22,3.96,54],[1,1.48,4.56,1.48,1.22,3.71,55]),
 room('次卧',5,5,[3.10,1.48,8.61,1.27,1,7.2,54],[2.85,1.42,8.38,1.11,1.07,7.49,52]),
 suite,
 room('衣帽间',7,4,[10.72,1.48,4.27,13.43,1.23,4.34,53],[11.42,1.39,3.85,13.23,1.08,4.44,51]),
 room('主卫',8,5,[12.84,1.49,2.99,13.44,.99,1.15,54],[12.87,1.42,2.4,13.62,1.15,1.39,54]),
 room('景观阳台',10,6,[9.29,1.38,10.04,5.62,1.05,10.22,50],[7.8,1.23,10.69,5.18,.92,9.81,51]),
 evening(living),evening(dining),evening(suite),
 {name:'全屋 · 逐区亮灯',seconds:18.75,wide:'lights',night:true},
 {name:'日景 · 自然采光',seconds:5,wide:'dawn'},
 {name:'尊崇大三居',seconds:2.5,wide:'end'}
]
export let duration=0
for(const stage of sequence){
 stage.start=duration
 duration+=stage.seconds
}
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>t*t*(3-2*t)
const lampTime=k=>2+k*1.25
export function sample(time,aspect=16/9){
 const index=Math.max(0,sequence.findLastIndex(s=>time>=s.start))
 const stage=sequence[index],{zone,wide,night,seconds,from,to,actions}=stage
 const t=time-stage.start,u=clamp(t/seconds),f=.28*u+.72*smooth(u)
 const levels=new Map(),lights=[]
 let pose,detail=''
 if(wide){
   const intro=wide==='intro',end=wide==='end'
   const orbit=wide==='lights'?t:18.75
   const tail=end?1:wide==='dawn'?u:0
   const yaw=intro?-.68+.64*f:(orbit-18.75)*.219-.67+.67*(1-(1-tail)**2)
   const pitch=intro?.84+.24*f:.93+.055*Math.sin(orbit*.3)+(.64-.055*Math.sin(orbit*.3))*smooth(tail)
   const fov=22
   const size=intro?17.85-3*f:18.35-3.45*smooth(tail)
   const r=Math.max(size,(intro?19:21-4*tail)/aspect)/(2*Math.tan(fov*Math.PI/360))
   pose={x:7.2,y:.32,z:4.68,yaw,pitch,r,fov}
   if(night){
     lightOrder.forEach((id,k)=>{if(t>=lampTime(k))lights.push(id)})
     detail=lights.length===0?'全屋熄灯':lights.length===12?'全屋亮灯':''
   }
 }else{
   const [x,y,z,tx,ty,tz,fov]=from.map((a,i)=>a+(to[i]-a)*f)
   pose={x,y,z,yaw:Math.atan2(tx-x,z-tz),pitch:Math.atan2(y-ty,Math.hypot(tx-x,z-tz)),fov,r:0}
   if(night){
     if(t>=1.54)lights.push(zone)
     detail=lights.length?'灯光开启':'灯光关闭'
   }else lights.push(...lightOrder)
   for(const [id,on,off] of actions){
     const speed=id<3?.22:.73
     levels.set(id,{on:t>=on&&t<off,v:Math.min(clamp((t-on)/speed),clamp(1-(t-off)/speed))})
   }
 }
 return {stage,index,time,t,zone,night:!!night,pose,lights,levels,detail}
}

export function cues(){
 const events=[]
 for(const s of sequence){
   for(const [id,on,off] of s.actions||[]){
     events.push({time:s.start+on,id,on:true},{time:s.start+off,id,on:false})
   }
   if(s.night&&!s.wide)events.push({time:s.start+1.54,id:-1,on:true})
   if(s.wide==='lights')lightOrder.forEach((_,k)=>events.push({time:s.start+lampTime(k),id:-1,on:true}))
 }
 return events.sort((a,b)=>a.time-b.time)
}
