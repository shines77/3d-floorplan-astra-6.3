import {t,locale} from './i18n.mjs'
import {duration,sequence} from './tour.mjs'

// Composite the live WebGL image and its chapter captions on the same animation frame.
// Controls live outside this surface so an exported film never includes player chrome.
export function projector(canvas){
 const c=canvas.getContext('2d',{alpha:false})
 const prev=document.createElement('canvas')
 const back=prev.getContext('2d',{alpha:false})
 let lastStage=-1,previousTime=-1,transition=false
 const wash=document.createElement('canvas')
 wash.width=24;wash.height=32
 const blur=wash.getContext('2d')
 return (source,s,names,ratio,plan,reuse=false)=>{
   const w=source.width,h=ratio?Math.round(w*ratio):source.height,wide=s.stage.wide
   const resized=canvas.width!==w||canvas.height!==h
   if(resized){
     canvas.width=prev.width=w;canvas.height=prev.height=h
   }
   if(s.index!==lastStage||resized||Math.abs(s.time-previousTime)>.45){
     transition=!s.stage.continuous&&!resized&&s.index===lastStage+1&&s.t<.35&&s.time-previousTime<.45&&
       (wide==='plan'||wide==='dawn'||wide==='lights'||lastStage===0||s.night!==sequence[lastStage]?.night)
   }
   lastStage=s.index;previousTime=s.time
   if(wide){
     const paper=c.createRadialGradient(w/2,h*.43,h*.1,w/2,h*.43,Math.max(w,h)*.63)
     paper.addColorStop(0,s.night?'#34465a':'#fffcf6')
     paper.addColorStop(1,s.night?'#101620':'#dedad0')
     c.fillStyle=paper;c.fillRect(0,0,w,h)
   }
   if(ratio&&!wide&&!reuse){
     blur.drawImage(source,0,0,24,32)
     c.save();c.filter='blur('+w*.055+'px)'
     c.drawImage(wash,-w*.2,-h*.2,w*1.4,h*1.4);c.restore()
     c.fillStyle='#12171899';c.fillRect(0,0,w,h)
   }
   // Reuse the clean image, keeping time-dependent overlays independent of the hold.
   if(reuse)c.drawImage(prev,0,0)
   else if(wide==='plan'){
     // Register the photo's floor-plan centre to the north-up model, then reveal the sheet.
     const t=Math.max(0,Math.min(1,(s.t-1.08)/2.8)),k=t*t*(3-2*t)
     const fit=Math.min(w/plan.naturalWidth,h/plan.naturalHeight)*.965
     const start=Math.min(w/1280,h/1120)
     const zoom=start+(fit-start)*k
     const y=h*(ratio?.46:.5)-zoom*(1169-145*k)
     c.fillStyle='#faf9f7';c.fillRect(0,0,w,h)
     c.drawImage(plan,w/2-zoom*768,y,plan.naturalWidth*zoom,plan.naturalHeight*zoom)
   }else c.drawImage(source,0,ratio?Math.round((h-source.height)*.46):0)
   const portrait=w<h,scale=portrait?w/700:Math.min(w/1536,h/936)
   // Dissolve the imagery alone. Never blend two sets of captions or counters.
   const dissolve=wide==='plan'?1.16:wide==='dawn'?.42:.66
   const remaining=s.stage.seconds-s.t
   if(transition&&s.t<dissolve){
     const x=s.t/dissolve
     c.globalAlpha=1-x*x*(3-2*x);c.drawImage(prev,0,0);c.globalAlpha=1
   }else if(!reuse&&(s.held||remaining<.5))back.drawImage(canvas,0,0)
   const title=wide==='intro'||wide==='end'
   const ink=wide&&!s.night?'#272c2b':'#ffffff'
   const gold=wide&&!s.night?'#a66227':'#ffce94'
   let detail=t(s.detail)
   if(wide==='lights'&&!detail)detail=t('{room}亮灯',{room:t(names[s.lights.at(-1)])})
   const caption=detail||t(s.stage.name)
   const phase=t(s.night?'夜景':'日景')+'   /   '+(wide==='lights'?t('分区照明')+'   '+s.lights.length+' / 12':
     s.night?t(s.stage.name):wide?t('全屋'):t('室内漫游'))
   const shade=c.createLinearGradient(0,h-248*scale,0,h)
   const tint=ink==='#ffffff'?'18,19,20':'249,246,239'
   shade.addColorStop(0,'rgba('+tint+',0)')
   shade.addColorStop(1,'rgba('+tint+','+(wide?.56:.8)+')')
   c.fillStyle=shade;c.fillRect(0,0,w,h)
   c.save()
   // Hold room titles steady with the image. A continuous take changes text in place.
   const fadeIn=s.index===0||s.stage.continuous?1:s.t/.32
   const fadeOut=s.stage.hold||wide==='plan'?1:remaining/.25
   c.globalAlpha=Math.min(1,fadeIn,fadeOut)
   c.translate(w*.045,h-(portrait?Math.max(h*.15,210*scale):67*scale))
   c.scale(scale,scale)
   function write(text,x,y,size,color,weight=500,maxWidth=Infinity){
     c.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei UI","PingFang SC",sans-serif'
     c.fillStyle=color
     if(Number.isFinite(maxWidth)&&c.measureText(text).width>maxWidth)c.fillText(text,x,y,maxWidth)
     else c.fillText(text,x,y)
   }
   c.fillStyle=gold
   c.fillRect(0,-78,4,83)
   const available=locale==='en'?w*(portrait?.87:.49)/scale-22:Infinity
   write(title?t('154.8 m²    /    3 室 2 厅 2 卫'):phase,22,-57,19,gold,600,available)
   write(caption,20,-2,title?44:39,ink,600,available)
   c.restore()
   c.save()
   c.translate(w*.045,h*.064);c.scale(scale,scale)
   c.fillStyle='rgba(28,33,34,.70)'
   c.beginPath();c.roundRect(0,0,109,39,19);c.fill()
   write(String(s.index+1).padStart(2,'0')+' / '+sequence.length,21,27,20,'white',600)
   c.restore()
   // The export shows the fixed presentation rate and progress line. Tests may request a frame index.
   // The web player has its own live FPS counter and interactive seek bar.
   const fps=Number(canvas.dataset.exportFps)
   if(fps>0){
     const total=Math.round(duration*fps),frame=Math.min(total,Math.round(s.time*fps)+1)
     const debug=canvas.dataset.debugFrame==='1'
     const width=debug?204:132
     c.save()
     c.translate(w*.955,h*.064);c.scale(scale,scale)
     c.fillStyle='rgba(28,33,34,.78)'
     c.beginPath();c.roundRect(-width,0,width,39,19);c.fill()
     c.fillStyle='#83e5ac'
     c.beginPath();c.arc(19-width,19.5,4,0,Math.PI*2);c.fill()
     write(fps.toFixed(1)+' FPS',32-width,27,20,'white',600)
     if(debug){
       c.textAlign='right'
       write('#'+String(frame).padStart(4,'0'),-18,26,18,'#ffd296',600)
     }
     c.restore()
     c.fillStyle='#eaaa63';c.fillRect(0,h-4*scale,w*frame/total,4*scale)
   }
 }
}
