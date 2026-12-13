import {t,control} from './i18n.mjs'

const $=id=>document.getElementById(id)
const tiers=[
 {msaa:0,filter:1,scale:.85,limit:1.7},
 {msaa:2,filter:4,scale:1,limit:2.5},
 {msaa:4,filter:8,scale:1,limit:3.2},
 {msaa:8,filter:16,scale:1.25,limit:4.2}
]
const storageKey='apartment.display.v1'
// Use a stable presentation grid. After a stall start a new grid instead of
// squeezing a catch-up frame into the very next screen refresh.
export function frameTime(t,next,limit,refresh=0){
 if(!limit||!next)return t
 const step=1000/limit
 // Pick the nearest refresh. A fixed 4 ms window skips valid slots at 90 Hz / 75 FPS.
 const early=refresh>0?refresh*.5:4
 if(t<next-Math.min(early,step*.48))return null
 const error=t-next
 if(error>=step*.48)return t
 // Lock gently to near-integer refresh ratios (e.g. 59.94 Hz / 30 FPS).
 // Keep a fractional deadline for displays such as 144 Hz.
 const ticks=refresh>0?Math.round(step/refresh):0
 if(ticks>0&&ticks<=8&&Math.abs(step-ticks*refresh)<Math.min(.5,step*.03)&&Math.abs(error)<2)
   return next+Math.max(-.1,Math.min(.1,error*.08))
 return next
}

export function graphics(renderer,post,apply){
 const gl=renderer.getContext()
 const samples=format=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)||[])
 const depths=samples(gl.DEPTH_COMPONENT24)
 const available=post?samples(gl.RGBA16F).filter(n=>n>1&&depths.includes(n)):[]
 const maxFilter=renderer.capabilities.getMaxAnisotropy()
 const panel=$('displaySettings'),fps=$('fps'),rate=$('rate'),aa=$('aa'),filter=$('filter')
 const presets=[...panel.querySelectorAll('[data-tier]')]
 const settings={tier:2,limit:0,visible:true,aa:'auto',filter:'auto'}
 let next=0,previous=0,stamp=0,first=0,last=0,intervals=0,reportAt=0,wasPaused=false
 for(const n of [2,4,8])if(available.includes(n))aa.add(new Option('MSAA '+n+'×',n))
 if(!post){
   aa.replaceChildren(new Option('','auto'))
   aa.disabled=true
 }
 for(const n of [4,8,16])if(n<=maxFilter)filter.add(new Option('',n))
 function valid(el,value){return [...el.options].some(o=>o.value===String(value))}
 try{
   const saved=JSON.parse(localStorage.getItem(storageKey))
   if(saved&&tiers[saved.tier]&&valid(rate,saved.limit)&&valid(aa,saved.aa)&&valid(filter,saved.filter))
     Object.assign(settings,saved)
 }catch{}
 function save(){try{localStorage.setItem(storageKey,JSON.stringify(settings))}catch{}}
 function show(value){
   settings.visible=value
   $('showFPS').checked=value;fps.hidden=!value
   save()
 }
 function describe(){
   const anisotropyText=n=>t('{n}× 各向异性',{n})
   if(!post)aa.options[0].text=t(gl.getContextAttributes().antialias?'浏览器抗锯齿':'设备不支持')
   for(const option of filter.options)if(+option.value>1)
     option.text=t('三线性')+' + '+anisotropyText(option.value)
   const {msaa,edge,trilinear,anisotropy}=applied
   const strategy=[msaa?'MSAA '+msaa+'×':'',edge?t('边缘平滑'):''].filter(Boolean).join(' + ')
   $('appliedAA').textContent=post?strategy||t('关闭'):aa.selectedOptions[0].text
   $('appliedFilter').textContent=t(trilinear?'三线性':'双线性')+(anisotropy>1?' · '+anisotropyText(anisotropy):'')
   reportAt=0
 }
 let applied
 function sync(refresh=true){
   const tier=tiers[settings.tier]
   const msaa=settings.aa==='auto'?Math.max(0,...available.filter(n=>n<=tier.msaa)):settings.aa==='edge'?0:Number(settings.aa)
   const quality=settings.filter==='auto'?tier.filter:+settings.filter
   const anisotropy=Math.min(maxFilter,Math.max(1,quality))
   const trilinear=quality>0
   const edge=post&&(settings.aa==='edge'||settings.aa==='auto'&&(!msaa||settings.tier>=2))
   aa.value=settings.aa;filter.value=settings.filter;rate.value=settings.limit
   presets.forEach((button,i)=>button.setAttribute('aria-pressed',i===settings.tier))
   applied={...tier,msaa,trilinear,anisotropy,edge}
   describe()
   apply(applied,refresh)
   next=0;save()
 }
 presets.forEach((button,i)=>button.onclick=()=>{
   Object.assign(settings,{tier:i,aa:'auto',filter:'auto'});sync()
 })
 aa.onchange=()=>{settings.aa=aa.value;sync()}
 filter.onchange=()=>{settings.filter=filter.value;sync()}
 rate.onchange=()=>{settings.limit=+rate.value;next=0;save()}
 $('showFPS').onchange=e=>show(e.target.checked)
 window.addEventListener('keydown',e=>{
   if(e.ctrlKey&&(e.code==='KeyF'||e.key.toLowerCase()==='f')){
     e.preventDefault();e.stopImmediatePropagation()
     if(!e.repeat)show(!settings.visible)
   }
 },true)
 $('graphics').onclick=$('tourGraphics').onclick=()=>panel.showModal()
 $('closeSettings').onclick=()=>panel.close()
 panel.onclick=e=>{if(e.target===panel)panel.close()}
 show(!!settings.visible);sync(false)
 return {
   describe,
   mount(parent){panel.close();parent.append(fps,panel)},
   tick(t){
     const stamp=frameTime(t,next,settings.limit,t-previous)
     previous=t
     if(stamp!==null&&settings.limit)next=stamp+1000/settings.limit
     return stamp
   },
   // Measure real refresh timestamps, not the target times returned by tick().
   rendered(){
     if(wasPaused||stamp<=last)return
     if(!last||stamp-last>500){first=stamp;intervals=0}
     else intervals++
     last=stamp
   },
   report(now,paused){
     stamp=now
     if(now<reportAt&&wasPaused===!!paused)return
     wasPaused=!!paused
     const active=!paused&&intervals>0
     if(settings.visible){
       const value=active?1000*intervals/(last-first):0
       fps.textContent=value.toFixed(1)+' FPS'+(paused?' · '+control('paused'):active?'':' · '+t('静止'))
       fps.dataset.idle=String(!active)
     }
     reportAt=now+500
     if(paused)last=0
     first=last
     intervals=0
   }
 }
}
