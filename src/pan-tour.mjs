// Keep the original sweep and run it a third faster, including the final 5°.
// Round the total travel to 50 ms so cuts land on 60 FPS frame boundaries.
function pan(name,zone,originalSeconds,x,z,to,speed,tilt,y,fov,options={}){
 const sweep=(originalSeconds-.5)*speed,rate=speed*4/3,extra=5*Math.sign(speed)
 const pass=sweep/rate,travel=Math.round((sweep+extra)/rate*20)/20
 const extension=travel-pass,hold=.8,[dx,dz]=options.drift??[0,0]
 function motion(time){
   const u=Math.min(time/pass,1),t=.82*u+.18*u*u*(3-2*u)
   let heading=to-sweep*(1-t)
   if(time>pass){
     // Hermite interpolation matches the incoming angular velocity and
     // reaches zero velocity at the new hold without pausing at the old one.
     const v=Math.min(1,(time-pass)/extension)
     heading+=extra*v*v*(3-2*v)+.82*rate*extension*v*(1-v)**2
   }
   return {x:x+dx*t,y,z:z+dz*t,yaw:heading*Math.PI/180,pitch:tilt*Math.PI/180,r:0,fov}
 }
 return {name,zone,seconds:travel+hold,pass,travel,hold,motion,night:false,...options}
}

// Headings are clockwise from north. Each heading is now a through point.
export const panShots=[
 pan('玄关',3,5.25,4.83,4.33,4,5,8,1.46,58),
 pan('客厅',0,7.25,9.18,4.64,231,5,10,1.5,58,{drift:[-.23,.16]}),
 pan('餐厅',1,5.5,7.96,4.76,-17,-3.8,9,1.48,57),
 pan('厨房',2,6.5,9.16,2.28,36,-5,12,1.52,60),
 pan('厨房 · 水龙头',2,4.5,10.03,1.88,-5,-3.5,20,1.58,50,{actions:[[0,.84,3.62]]}),
 pan('厨房 · 双燃气灶',2,5.5,9.79,1.73,81,-3.3,23,1.64,47,{actions:[[1,.86,3.87],[2,1.55,4.66]]}),
 pan('厨房 · 冰箱',2,5.25,9.89,1,186,-3,11,1.31,60,{actions:[[3,.83,3.7]]}),
 pan('厨房 · 地柜',2,5.25,9.69,2.32,-10,-3,20,1,50,{actions:[[4,.75,3.88],[5,1.16,3.49]]}),
 pan('厨房 · 吊柜',2,4.5,9.46,1.68,77,3.3,-12,1.54,51,{actions:[[17,.82,3.31]]}),
 pan('生活阳台',11,7,8.88,-.52,67,5.5,13,1.45,60),
 pan('次卧 · 书房',6,6.5,2.84,2.93,-65,-5.3,12,1.46,59),
 pan('公卫',9,5.5,2.02,4.4,-60,5.1,18,1.42,61,{doors:[[6,-1,1]]}),
 pan('次卧',5,6.5,2.88,6.69,241,4.8,11,1.48,59),
 pan('主卧',4,6.5,11.25,5.72,123,-5,10,1.49,59,{drift:[.06,.2]}),
 pan('衣帽间',7,4,11.47,4.06,92,4.6,9,1.42,60,{doors:[[4,-1,1]]}),
 pan('主卫',8,6,13.04,2.87,36,5.6,12,1.45,61),
 pan('景观阳台',10,7,7.87,10.43,245,4.7,9,1.42,59),
 pan('客厅',0,5,9.16,4.54,218,-5,9,1.51,58,{night:true}),
 pan('餐厅',1,4.5,7.63,4.69,6,5.5,9,1.49,57,{night:true}),
 pan('主卧',4,4.5,11.16,8.78,62,5.1,10,1.46,59,{night:true})
]
