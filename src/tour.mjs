import {cabinetTravel} from './door-audio.mjs'
import {panShots} from './pan-tour.mjs'

// Local seconds, x, z, compass heading, downward tilt, eye height, vertical FOV.
// A numeric heading adds a stationary pan. A null heading joins immediately,
// while options.joins can also connect the next shot after a pan and hold.
function room(name,zone,travel,path,arrival,heading,options={}){
 const keys=[...path,[travel,...arrival]]
 const joins=heading===null||options.joins===true,hold=options.hold??.8
 const movingPan=heading==='moving',pan=typeof heading==='number'
 if(pan){
   const [x,z,,tilt,y,fov]=arrival
   keys.push([travel+2,x,z,heading,tilt,y,fov])
 }
 const seconds=keys.at(-1)[0]+hold
 return {name,zone,seconds,keys,joins,movingPan,pan,hold,...options}
}
const wide=(name,seconds,kind,night=false)=>({name,seconds,wide:kind,night})
export const lightOrder=[0,1,4,5,6,2,3,7,8,9,10,11]
const lampTime=k=>(8+5*k)/6
const orbitDuration=lampTime(11)+3
const sinkApproach=2.2
const tracking=[
 room('玄关',3,6.55,[
   [0,4.76,-1.4,177,6,1.51,58],[1.15,4.78,-1.16,179,7,1.51,59],
   [2.95,4.81,.55,181,8,1.5,59],[4.85,4.86,2.64,175,8,1.5,59]
 ],[5.09,3.72,162,9,1.49,59],null,{hold:0,doors:[[0,.12,1.14]]}),
 room('客厅',0,5,[
   [1.65,6.11,4.42,176,9,1.51,59],[3.3,7.77,4.51,205,10,1.52,58]
 ],[8.91,4.88,231,9,1.55,58],'moving',{doors:[[0,-2,1]]}),
 room('餐厅',1,3.5,[
   [0,6.23,4.66,27,8,1.51,57],[1.85,7.42,4.48,1,9,1.49,58]
 ],[8.07,3.99,-17,10,1.51,59],null),
 room('厨房',2,5.25,[
   [.95,8.44,3.32,5,9,1.51,59],[2.15,8.49,2.34,27,8,1.53,60],
   [3.79,8.95,1.76,74,11,1.5,61]
 ],[9.43,2.17,58,12,1.5,60],36,{joins:true,doors:[[7,1.05,1.12]]}),
 room('厨房 · 水龙头',2,sinkApproach+2.5,[
   [sinkApproach,9.74,1.96,20,18,1.58,52]
 ],[10.12,1.85,6,21,1.54,50],-5,{actions:[[0,sinkApproach+.84,sinkApproach+3.62]]}),
 room('厨房 · 双燃气灶',2,3.5,[
   [0,9.64,1.32,106,20,1.61,48]
 ],[9.82,1.85,86,23,1.64,47],78,{actions:[[1,.86,3.87],[2,1.55,4.66]]}),
 room('厨房 · 冰箱',2,3,[
   [0,10.12,1.01,203,11,1.31,60]
 ],[9.69,.99,189,10,1.27,61],181,{actions:[[3,.83,3.7]]}),
 room('厨房 · 地柜',2,3,[
   [0,9.48,2.27,7,21,1.04,51]
 ],[9.78,2.24,-5,17,.96,50],-12,{actions:[[4,.75,3.88],[5,1.16,3.49]]}),
 room('厨房 · 吊柜',2,2.5,[
   [0,9.34,1.68,65,-12,1.55,51]
 ],[9.65,1.61,69,-13,1.6,50],77,{actions:[[17,.82,3.31]]}),
 room('生活阳台',11,5,[
   [0,9.13,1.59,-68,8,1.49,59],[1.02,8.51,1.56,-40,8,1.48,59],
   [1.77,8.48,1.02,-17,7,1.48,59],[2.52,8.18,.54,0,7,1.49,59],
   [3.62,8.16,-.48,34,10,1.48,60]
 ],[8.88,-.52,56,13,1.45,60],67,{doors:[[1,.85,1.55]]}),
 room('次卧 · 书房',6,4.5,[
   [0,2.87,4.49,0,7,1.5,58],[1.35,2.86,4.02,-4,7,1.5,59],
   [2.95,2.8,2.8,-35,11,1.48,60]
 ],[2.63,2.39,-52,13,1.45,60],-69,{doors:[[2,.32,.98]]}),
 room('公卫',9,3.5,[
   [0,3.53,4.29,-88,8,1.49,59],[1.35,2.82,4.29,-90,10,1.48,60],
   [2.37,2.12,4.29,-95,17,1.44,61]
 ],[2.02,4.4,-86,18,1.42,61],-60,{doors:[[6,.29,.96]]}),
 room('次卧',5,4.5,[
   [0,2.89,3.68,180,7,1.53,58],[1.26,2.87,4.21,182,7,1.5,59],
   [2.89,2.87,5.75,195,10,1.48,60]
 ],[2.85,6.69,223,11,1.48,59],241,{doors:[[3,.23,1.03]]}),
 room('主卧',4,5.25,[
   [0,9.47,4.17,90,6,1.52,58],[1.27,9.98,4.16,94,7,1.52,59],
   [2.71,11.04,4.16,135,7,1.51,60],[3.94,11.15,5.06,157,10,1.49,60]
 ],[11.39,5.99,144,11,1.47,59],123,{doors:[[4,.19,.99]]}),
 room('衣帽间',7,2.5,[
   [0,10.86,4.18,83,9,1.5,59],[1.29,11.15,4.06,92,8,1.49,60]
 ],[11.37,4.015,98,8,1.48,60],null,{doors:[[4,-2,1]]}),
 room('主卫',8,4.75,[
   [1.63,12.56,3.97,49,7,1.46,60],
   [2.98,13.08,3.82,3,8,1.46,60],[3.78,13.06,3.18,-6,10,1.45,61]
 ],[13.02,2.63,13,12,1.45,60],36,{doors:[[4,-2,1],[5,.98,1.03]]}),
 room('景观阳台',10,5,[
   [0,8.45,6.42,183,7,1.54,57],[1.59,8.41,7.84,186,8,1.54,58],
   [3.15,8.25,9.49,211,8,1.49,59],[4,8.15,10.09,231,9,1.45,59]
 ],[7.87,10.43,240,9,1.42,59],245,{doors:[[9,.69,1.21]]}),
 room('客厅',0,2.5,[[0,9.19,4.63,241,9,1.54,59]],[8.64,4.48,227,9,1.49,59],212,{night:true}),
 room('餐厅',1,2.5,[[0,8.18,4.63,-23,8,1.53,58]],[7.14,4.72,-5,8,1.5,58],9,{night:true}),
 room('主卧',4,2.5,[[0,11.06,8.85,42,10,1.46,60]],[11.56,8.79,51,10,1.43,58],62,{night:true})
]
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>t*t*(3-2*t)
for(const [i,stage] of tracking.entries()){
 const previous=tracking[i-1]
 if(previous?.joins){
   stage.continuous=true
   stage.keys.unshift([0,...previous.keys.at(-1).slice(1)])
   // Use the same tangent on both sides of a moving join. A held shot
   // keeps the usual zero endpoint velocity.
   if(!previous.hold){
     const left=previous.keys.at(-2),right=stage.keys[1]
     stage.beforeKey=[left[0]-previous.seconds,...left.slice(1)]
     previous.afterKey=[previous.seconds+right[0],...right.slice(1)]
     const [,open,travel]=previous.doors[0]
     planWalk(previous,open+travel)
     planWalk(stage)
   }
 }
}
// Each cut owns its timestamps, including the shared intro and finale.
function timeline(shots,beat){
 const sequence=[
   wide('尊崇大三居',8,'intro'),...shots,
   wide('全屋 · 逐区亮灯',orbitDuration,'lights',true),
   wide('日景 · 自然采光',5,'dawn'),
   wide('尊崇大三居',1.5,'end'),
   wide('原始户型平面图',6.5,'plan')
 ]
 let duration=0
 for(const stage of sequence){
   stage.start=duration
   duration=Math.round((duration+stage.seconds)*1000)/1000
 }
 const score=beat?{
   beat,bars:Math.round(duration/(4*beat)),
   kitchen:sequence.find(s=>s.actions).start,balcony:sequence.find(s=>s.zone===11).start,
   night:sequence.find(s=>s.night).start,lights:sequence.at(-4).start,dawn:sequence.at(-3).start
 }:null
 return {sequence,duration,score,sample:(time,aspect)=>sampleAt(sequence,time,aspect),cues:()=>eventsFor(sequence)}
}
export const tours={
 'v5.1':timeline(tracking),
 'v3.1':timeline(panShots,147/160)
}
export const {sequence,duration,sample,cues}=tours['v5.1']

// Shape-preserving Hermite splines avoid overshooting jambs at tight corners.
function camera({keys,beforeKey,afterKey},t){
 let i=Math.max(0,keys.findLastIndex(row=>row[0]<=t))
 i=Math.min(i,keys.length-2)
 const a=keys[i],b=keys[i+1],dt=b[0]-a[0],u=clamp((t-a[0])/dt)
 function slope(index,column){
   const p=keys[index-1]??beforeKey,q=keys[index],r=keys[index+1]??afterKey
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

// Integrate a smooth speed ramp. Its distance and velocity are continuous
// both when starting and when settling into the new pace.
function ramp(t,seconds){
 if(t<=0)return 0
 if(t>=seconds)return t-seconds/2
 const u=t/seconds
 return seconds*u*u*u*(1-u/2)
}

// Measure the authored path once. Only the camera clock changes: doors,
// captions and the TV still run in real seconds.
function planWalk(stage,wait=0){
 const end=stage.keys.at(-1)[0],count=Math.ceil(end*120),path=[]
 let length=0,threshold=0
 for(let i=0;i<=count;i++){
   const {x,y,z}=camera(stage,end*i/count),p=path.at(-1)
   if(p){
     const step=Math.hypot(x-p.x,y-p.y,z-p.z)
     if(p.z<0&&z>=0)threshold=length-step*p.z/(z-p.z)
     length+=step
   }
   path.push({x,y,z,length})
 }
 // Walk gently to the threshold, then build up to the shared cruising speed.
 const slow=.5,cruise=.75,startup=1,accel=1.8
 const crossing=startup/2+threshold/slow
 const lead=wait?wait+crossing+(accel/2)*(1-slow/cruise)-threshold/cruise:0
 const travel=lead+length/cruise
 stage.travel=Math.round(travel*1000)/1000
 stage.seconds=stage.travel+stage.hold
 stage.motion=t=>{
   if(t>=stage.travel)return camera(stage,end)
   const elapsed=(t-wait)*(travel-wait)/(stage.travel-wait)
   if(elapsed<=0)return camera(stage,0)
   const distance=wait?slow*ramp(elapsed,startup)+(cruise-slow)*ramp(elapsed-crossing,accel):cruise*elapsed
   let lo=0,hi=count
   while(hi-lo>1){
     const m=(lo+hi)>>1
     if(path[m].length<distance)lo=m
     else hi=m
   }
   const a=path[lo],b=path[hi],u=(distance-a.length)/(b.length-a.length)
   // Pan on a distance clock, avoiding a whip at the original spline's slow endpoints.
   const pose=camera(stage,end*distance/length)
   for(const k of ['x','y','z'])pose[k]=a[k]+(b[k]-a[k])*u
   return pose
 }
}

function sampleAt(sequence,time,aspect=16/9){
 const index=Math.max(0,sequence.findLastIndex(s=>time>=s.start))
 const stage=sequence[index],{zone,wide,night,seconds,keys,actions,doors}=stage
 const t=time-stage.start,u=clamp(t/seconds)
 // Hold only the camera. Animation and device cues follow the playback clock.
 const cameraTime=wide?t:Math.min(t,stage.travel??keys.at(-1)[0])
 const levels=new Map(),lights=[],openings=new Map([[7,zone===1?0:1]])
 let pose,detail=''
 if(wide){
   const intro=wide==='intro',orbit=wide==='lights'?t:orbitDuration
   const tail=wide==='dawn'?u:wide==='lights'?0:1
   const turn=2*u-1
   const yaw=intro?.57*turn:(orbit-orbitDuration)*.15-.48*(1-tail)**2
   const tilt=intro?.55*turn*turn:(Math.PI/2-.93-.055*Math.sin(orbit*.3))*(1-smooth(tail))
   const size=intro?14.9+3.7*Math.sin(Math.PI*turn*.55)**2:18.35-3.45*smooth(tail)
   const fov=22,r=Math.max(size,(intro?19:21-4*tail)/aspect)/(2*Math.tan(fov*Math.PI/360))
   pose={x:7.2,y:.32,z:4.65,yaw,pitch:Math.PI/2-tilt,r,fov}
   if(night){
     lightOrder.forEach((id,k)=>{if(t>=lampTime(k))lights.push(id)})
     detail=lights.length===0?'全屋熄灯':lights.length===12?'全屋亮灯':''
   }
 }else{
   pose=stage.motion?stage.motion(cameraTime):camera(stage,cameraTime)
   if(night){
     if(t>=1.54)lights.push(zone)
     detail=lights.length?'灯光开启':'灯光关闭'
   }else lights.push(...lightOrder)
   for(const [id,on,off] of actions||[]){
     const speed=id<3?.22:cabinetTravel
     levels.set(id,{on:t>=on&&t<off,v:Math.min(clamp((t-on)/speed),clamp(1-(t-off)/speed))})
   }
   for(const [id,on,length] of doors||[])openings.set(id,clamp((t-on)/length))
 }
 // Show the first TV image on approach, then start its clock in the living room.
 const tvTime=zone===0?t:stage.joins&&sequence[index+1].zone===0?0:null
 return {stage,index,time,t,cameraTime,tvTime,zone,night:!!night,pose,lights,levels,openings,detail}
}

function eventsFor(sequence){
 const events=[]
 for(const s of sequence){
   for(const [id,on,off] of s.actions||[]){
     events.push({time:s.start+on,id,on:true},{time:s.start+off,id,on:false})
   }
   for(const [door,on,length] of s.doors||[])if(on>=0)events.push({time:s.start+on,door,length,id:-2,on:true})
   if(s.night&&!s.wide)events.push({time:s.start+1.54,id:-1,on:true})
   if(s.wide==='lights')lightOrder.forEach((_,k)=>events.push({time:s.start+lampTime(k),id:-1,on:true}))
 }
 return events.sort((a,b)=>a.time-b.time)
}
