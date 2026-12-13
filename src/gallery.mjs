// A series of original landscape prints for the living-room display.
export function panorama(index){
 const canvas=document.createElement('canvas')
 canvas.width=960;canvas.height=540
 const ctx=canvas.getContext('2d')
 const [sky,haze,sun,hills,ink]=[
   ['#67a8b6','#ffeacd','#fff6db','#597e83','#0c3440'],
   ['#697799','#fba76a','#fff4ad','#9c6266','#332a48'],
   ['#173358','#bcdae1','#f6ffff','#466893','#111c3a']
 ][index]
 let seed=39+index*179
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const grad=ctx.createLinearGradient(0,0,0,540)
 grad.addColorStop(0,sky);grad.addColorStop(.61,haze);grad.addColorStop(1,sky)
 ctx.fillStyle=grad;ctx.fillRect(0,0,960,540)
 const x=[668,306,558][index],y=[153,202,116][index]
 ctx.fillStyle=sun;ctx.shadowColor=sun;ctx.shadowBlur=55
 ctx.beginPath();ctx.arc(x,y,index===2?32:55,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0
 for(let k=0;k<5;k++){
   ctx.fillStyle=k<3?hills:ink;ctx.globalAlpha=.28+.15*k
   ctx.beginPath();ctx.moveTo(0,323+k*9)
   let noise=0
   for(let i=0;i<=960;i++){
     noise=.965*noise+(random()-.5)*3.2
     const wave=37*Math.sin(i*.009+k*1.9+index)+17*Math.cos(i*.024+k*6.3)
     ctx.lineTo(i,234+k*36+wave+noise-Math.abs(i-480)*.21)
   }
   ctx.lineTo(960,323+k*9);ctx.fill()
 }
 for(let j=0;j<870;j++){
   const d=random(),w=4+random()*60
   ctx.globalAlpha=.1+random()*.33;ctx.fillStyle=j%3?sun:hills
   ctx.fillRect(j%4?random()*960:x+(random()-.5)*(45+d*235)-w/2,360+d*180,w,1+d*2)
 }
 ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.globalAlpha=.85
 for(let j=0;j<7;j++){
   const u=320+28*j+index*62,v=142-j*10+random()*38
   ctx.beginPath();ctx.moveTo(u-11,v-6);ctx.quadraticCurveTo(u-3,v-6,u,v)
   ctx.quadraticCurveTo(u+5,v-7,u+11,v-5);ctx.stroke()
 }
 return canvas
}
