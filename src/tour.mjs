// Fixed tripods. Heading increases clockwise from north. Only two shots use a short dolly.
const pan=(name,zone,seconds,x,z,from,to,tilt,y,fov,options={})=>
 ({name,zone,seconds,x,z,from,to,tilt,y,fov,...options})
const wide=(name,seconds,kind,night=false)=>({name,seconds,wide:kind,night})
export const lightOrder=[0,1,4,5,6,2,3,7,8,9,10,11]
// Cue times in seconds, independent of display refresh and video sampling.
const lampTime=k=>(8+5*k)/6
const orbitDuration=lampTime(11)+3
export const sequence=[
 wide('尊崇大三居',8,'intro'),
 pan('玄关',3,6,4.83,4.33,-15,15,8,1.46,58),
 pan('客厅',0,7,9.18,4.64,211,248,10,1.5,58,{drift:[-.23,.16]}),
 pan('餐厅',1,5.5,7.96,4.76,-24,5,9,1.48,57),
 pan('厨房',2,6.5,9.16,2.28,32,66,12,1.52,60),
 pan('厨房 · 水龙头',2,4.5,10.03,1.88,14,-1,20,1.58,50,{actions:[[0,.84,3.62]]}),
 pan('厨房 · 双燃气灶',2,5.5,9.79,1.73,99,81,23,1.64,47,{actions:[[1,.86,3.87],[2,1.55,4.66]]}),
 pan('厨房 · 冰箱',2,5,9.89,1,201,186,11,1.31,60,{actions:[[3,.83,3.7]]}),
 pan('厨房 · 地柜',2,5,9.69,2.32,4,-10,20,1,50,{actions:[[4,.75,3.88],[5,1.16,3.49]]}),
 pan('厨房 · 吊柜',2,4.5,9.46,1.68,64,79,-12,1.54,51,{actions:[[17,.82,3.31]]}),
 pan('生活阳台',11,7,8.93,-.52,63,102,13,1.46,60),
 pan('次卧 · 书房',6,6.5,2.84,2.93,-29,-64,12,1.46,59),
 pan('公卫',9,5.5,1.93,4.3,-89,-57,17,1.4,61,{open:6}),
 pan('次卧',5,6.5,2.88,6.69,219,250,11,1.48,59),
 pan('主卧',4,6.5,11.25,5.72,146,113,10,1.49,59,{drift:[.06,.2]}),
 pan('衣帽间',7,4.5,11.47,4.06,81,111,9,1.42,60,{open:4}),
 pan('主卫',8,6,13.04,2.87,-17,18,12,1.45,61),
 pan('景观阳台',10,7,8.07,10.45,252,285,10,1.36,57),
 pan('客厅',0,4.5,9.16,4.54,243,220,9,1.51,58,{night:true}),
 pan('餐厅',1,4.5,7.63,4.69,-16,8,9,1.49,57,{night:true}),
 pan('主卧',4,4.5,11.16,8.78,38,60,10,1.46,59,{night:true}),
 wide('全屋 · 逐区亮灯',orbitDuration,'lights',true),
 wide('日景 · 自然采光',5,'dawn'),
 wide('尊崇大三居',1.5,'end'),
 wide('原始户型平面图',6.5,'plan')
]
export let duration=0
for(const stage of sequence){
 stage.start=duration
 duration+=stage.seconds
}
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>t*t*(3-2*t)

function camera(s,u){
 const {x,z,from,to,y,fov,tilt,drift=[0,0]}=s
 // A largely linear pan avoids racing through the centre of each shot.
 const t=.82*u+.18*smooth(u)
 return {x:x+drift[0]*t,y,z:z+drift[1]*t,yaw:(from+(to-from)*t)*Math.PI/180,pitch:tilt*Math.PI/180,r:0,fov}
}

export function sample(time,aspect=16/9){
 const index=Math.max(0,sequence.findLastIndex(s=>time>=s.start))
 const stage=sequence[index],{zone,wide,night,seconds,actions,open}=stage
 const t=time-stage.start,u=clamp(t/seconds)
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
   pose=camera(stage,u)
   if(night){
     if(t>=1.54)lights.push(zone)
     detail=lights.length?'灯光开启':'灯光关闭'
   }else lights.push(...lightOrder)
   for(const [id,on,off] of actions||[]){
     const speed=id<3?.22:.73
     levels.set(id,{on:t>=on&&t<off,v:Math.min(clamp((t-on)/speed),clamp(1-(t-off)/speed))})
   }
   if(open!=null)openings.set(open,1)
 }
 return {stage,index,time,t,zone,night:!!night,pose,lights,levels,openings,detail}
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
