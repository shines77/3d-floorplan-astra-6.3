// Camera keys: local seconds, floor x/z, heading in degrees (north = 0),
// downward tilt, eye height and vertical field of view. Headings stay unwrapped.
const room=(name,zone,seconds,keys,options={})=>({name,zone,seconds,keys,...options})
const wide=(name,seconds,kind,night=false)=>({name,seconds,wide:kind,night})
const evening=(name,zone,keys)=>room(name,zone,4.5,keys,{night:true})
export const fps=30
export const lightOrder=[0,1,4,5,6,2,3,7,8,9,10,11]
const lampTime=k=>(40+25*k)/fps
const orbitDuration=lampTime(11)+3
export const sequence=[
 wide('尊崇大三居',8,'intro'),
 room('玄关',3,6,[
   [0,4.76,-1.39,177,6,1.51,58],[1.6,4.78,-1.19,179,7,1.51,59],
   [3.4,4.81,.84,183,8,1.5,59],[6,4.85,4.02,151,9,1.49,59]
 ],{doors:[[0,.42,1.02]]}),
 room('客厅',0,7,[
   [0,4.85,4.02,151,9,1.49,59],[2.4,6.11,4.42,163,9,1.51,59],
   [4.8,7.77,4.51,194,10,1.52,58],[7,8.91,4.88,229,9,1.55,58]
 ],{continuous:true,doors:[[0,-2,1]]}),
 room('餐厅',1,5.5,[
   [0,6.23,4.66,27,8,1.51,57],[2.65,7.5,4.4,0,9,1.49,58],
   [4.4,8.36,3.79,-13,10,1.5,59],[5.5,8.55,3.23,13,9,1.51,59]
 ]),
 room('厨房',2,6.5,[
   [0,8.55,3.23,13,9,1.51,59],[1.6,8.554,2.47,28,8,1.53,60],
   [3.1,8.74,1.77,80,11,1.5,61],[4.8,9.21,1.85,67,11,1.48,61],
   [6.5,9.43,2.17,34,12,1.5,60]
 ],{continuous:true,doors:[[7,.56,1.12]]}),
 room('厨房 · 水龙头',2,4.5,[
   [0,9.69,1.96,21,18,1.58,52],[4.5,10.36,1.79,-6,21,1.54,49]
 ],{actions:[[0,.84,3.62]]}),
 room('厨房 · 双燃气灶',2,5.5,[
   [0,9.64,1.32,106,20,1.61,48],[5.5,9.9,2.13,70,24,1.67,45]
 ],{actions:[[1,.86,3.87],[2,1.55,4.66]]}),
 room('厨房 · 冰箱',2,5,[
   [0,10.12,1.01,203,11,1.31,60],[5,9.52,.99,180,10,1.27,61]
 ],{actions:[[3,.83,3.7]]}),
 room('厨房 · 地柜',2,5,[
   [0,9.48,2.27,7,21,1.04,51],[5,9.87,2.24,-15,17,.93,49]
 ],{actions:[[4,.75,3.88],[5,1.16,3.49]]}),
 room('厨房 · 吊柜',2,4.5,[
   [0,9.34,1.68,67,-12,1.55,51],[4.5,9.85,1.56,78,-13,1.62,49]
 ],{actions:[[17,.82,3.31]]}),
 room('生活阳台',11,7,[
   [0,9.46,1.59,-82,8,1.49,59],[1.25,8.594,1.58,-43,8,1.48,59],
   [2,8.553,.98,-16,7,1.48,59],[2.9,8.18,.55,0,7,1.49,59],
   [4.25,8.16,-.48,28,10,1.48,60],[5.65,8.49,-.64,74,12,1.46,60],
   [7,9.15,-.42,94,13,1.45,60]
 ],{doors:[[1,1.21,1.59]]}),
 room('次卧 · 书房',6,6.5,[
   [0,2.87,4.49,0,7,1.5,58],[1.7,2.86,4.02,-4,7,1.5,59],
   [3.7,2.8,2.80,-36,11,1.48,60],[6.5,2.6,2.27,-82,13,1.45,60]
 ],{doors:[[2,.46,.98]]}),
 room('公卫',9,5.5,[
   [0,3.53,4.29,-88,8,1.49,59],[1.5,2.82,4.29,-90,10,1.48,60],
   [2.9,2.12,4.29,-95,17,1.44,61],[4.15,1.91,4.3,-77,18,1.4,61],
   [5.5,1.81,4.36,-52,15,1.39,61]
 ],{doors:[[6,.49,.96]]}),
 room('次卧',5,6.5,[
   [0,2.89,3.68,180,7,1.53,58],[1.65,2.87,4.21,182,7,1.5,59],
   [3.54,2.87,5.75,192,10,1.48,60],[5,2.85,6.36,216,11,1.48,60],
   [6.5,2.85,6.96,248,12,1.48,59]
 ],{doors:[[3,.5,1.03]]}),
 room('主卧',4,8,[
   [0,8.73,4.17,90,6,1.52,58],[2,9.85,4.16,90,6,1.52,59],
   [3.55,11.14,4.16,117,7,1.51,60],[5.14,11.49,5.06,154,10,1.49,60],
   [6.28,11.42,5.69,149,10,1.49,60],[8,11.37,6.18,119,11,1.47,59]
 ],{doors:[[4,.62,.99]]}),
 room('衣帽间',7,4.5,[
   [0,11.12,4.41,68,9,1.46,60],[1.96,11.35,4.12,111,7,1.46,60],
   [3.5,11.67,4.06,101,7,1.46,60],[4.5,11.97,4,76,7,1.46,60]
 ],{doors:[[4,-2,1]]}),
 room('主卫',8,6,[
   [0,11.97,4,76,7,1.46,60],[1.4,12.67,3.99,36,7,1.46,60],
   [2.6,13.08,3.82,0,8,1.46,60],[4.1,13.06,2.88,-9,11,1.45,61],
   [6,13.02,2.53,41,12,1.45,60]
 ],{continuous:true,doors:[[4,-2,1],[5,.92,1.03]]}),
 room('景观阳台',10,7,[
   [0,8.45,6.42,183,7,1.54,57],[1.87,8.41,7.84,186,8,1.54,58],
   [3.6,8.25,9.49,207,8,1.49,59],[5,8.15,10.09,253,10,1.45,59],
   [7,7.52,10.5,288,11,1.42,59]
 ],{doors:[[9,.83,1.21]]}),
 evening('客厅',0,[[0,9.19,4.63,237,9,1.54,59],[4.5,8.46,4.44,209,9,1.49,59]]),
 evening('餐厅',1,[[0,8.18,4.63,-23,8,1.53,58],[4.5,6.81,4.72,17,8,1.5,58]]),
 evening('主卧',4,[[0,11.06,8.85,42,10,1.46,60],[4.5,11.62,8.79,66,10,1.43,58]]),
 wide('全屋 · 逐区亮灯',orbitDuration,'lights',true),
 wide('日景 · 自然采光',5,'dawn'),
 wide('尊崇大三居',1.5,'end'),
 wide('原始户型平面图',5,'plan')
]
export let duration=0
for(const stage of sequence){
 stage.start=duration
 duration+=stage.seconds
}
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>t*t*(3-2*t)

// Shape-preserving Hermite splines avoid overshooting jambs at tight corners.
function camera(keys,t){
 let i=Math.max(0,keys.findLastIndex(row=>row[0]<=t))
 i=Math.min(i,keys.length-2)
 const a=keys[i],b=keys[i+1],dt=b[0]-a[0],u=clamp((t-a[0])/dt)
 function slope(index,column){
   const p=keys[index-1],q=keys[index],r=keys[index+1]
   if(!p||!r)return 0
   const left=(q[column]-p[column])/(q[0]-p[0]),right=(r[column]-q[column])/(r[0]-q[0])
   return left*right>0?2*left*right/(left+right):0
 }
 const [x,z,heading,tilt,y,fov]=a.slice(1).map((v,k)=>{
   const j=k+1
   return v+(b[j]-v)*smooth(u)+dt*u*(1-u)*((1-u)*slope(i,j)-u*slope(i+1,j))
 })
 return {x,y,z,yaw:heading*Math.PI/180,pitch:tilt*Math.PI/180,r:0,fov}
}

export function sample(time,aspect=16/9){
 const index=Math.max(0,sequence.findLastIndex(s=>time>=s.start))
 const stage=sequence[index],{zone,wide,night,seconds,keys,actions,doors}=stage
 const t=time-stage.start,u=clamp(t/seconds)
 const levels=new Map(),lights=[],openings=new Map([[7,zone===1?0:1]])
 let pose,detail=''
 if(wide){
   const intro=wide==='intro',orbit=wide==='lights'?t:orbitDuration
   const tail=wide==='dawn'?u:wide==='lights'?0:1
   const turn=2*u-1
   const yaw=intro?.57*turn:(orbit-orbitDuration)*.209-.62*(1-tail)**2
   const tilt=intro?.55*turn*turn:(Math.PI/2-.93-.055*Math.sin(orbit*.3))*(1-smooth(tail))
   const size=intro?14.9+3.7*Math.sin(Math.PI*turn*.55)**2:18.35-3.45*smooth(tail)
   const fov=22,r=Math.max(size,(intro?19:21-4*tail)/aspect)/(2*Math.tan(fov*Math.PI/360))
   pose={x:7.2,y:.32,z:4.65,yaw,pitch:Math.PI/2-tilt,r,fov}
   if(night){
     lightOrder.forEach((id,k)=>{if(t>=lampTime(k))lights.push(id)})
     detail=lights.length===0?'全屋熄灯':lights.length===12?'全屋亮灯':''
   }
 }else{
   pose=camera(keys,t)
   if(night){
     if(t>=1.54)lights.push(zone)
     detail=lights.length?'灯光开启':'灯光关闭'
   }else lights.push(...lightOrder)
   for(const [id,on,off] of actions||[]){
     const speed=id<3?.22:.73
     levels.set(id,{on:t>=on&&t<off,v:Math.min(clamp((t-on)/speed),clamp(1-(t-off)/speed))})
   }
   for(const [id,on,length] of doors||[])openings.set(id,clamp((t-on)/length))
 }
 return {stage,index,time,t,zone,night:!!night,pose,lights,levels,openings,detail}
}

export function cues(){
 const events=[]
 for(const s of sequence){
   for(const [id,on,off] of s.actions||[]){
     events.push({time:s.start+on,id,on:true},{time:s.start+off,id,on:false})
   }
   for(const [door,on] of s.doors||[])if(on>=0)events.push({time:s.start+on,door,id:-2,on:true})
   if(s.night&&!s.wide)events.push({time:s.start+1.54,id:-1,on:true})
   if(s.wide==='lights')lightOrder.forEach((_,k)=>events.push({time:s.start+lampTime(k),id:-1,on:true}))
 }
 return events.sort((a,b)=>a.time-b.time)
}
