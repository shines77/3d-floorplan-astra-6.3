import {Vector3} from 'three'
import {t} from './i18n.mjs'

export function createRoomLabels(rooms,icon,invalidate){
 const layer=document.getElementById('roomLabels'),toggle=document.getElementById('labelToggle')
 const key='apartment.roomLabels',point=new Vector3()
 const items=rooms.map(room=>{
   const el=document.createElement('div')
   el.className='roomName'
   el.innerHTML=icon(room.icon)
   const name=document.createElement('span')
   el.append(name)
   layer.append(el)
   return {room,el,name}
 })
 let measure=true
 function translate(){
   for(const item of items)item.name.textContent=t(item.room.name)
   measure=true
 }
 translate()
 try{layer.hidden=localStorage.getItem(key)==='off'}catch{}
 toggle.setAttribute('aria-checked',String(!layer.hidden))
 toggle.onclick=()=>{
   layer.hidden=!layer.hidden
   toggle.setAttribute('aria-checked',String(!layer.hidden))
   try{localStorage.setItem(key,layer.hidden?'off':'on')}catch{}
   if(!layer.hidden)invalidate()
 }

 // Try the nearest free vertical position at shallow angles. If no position
 // is close to the anchor, omit the label instead of pointing at another room.
 function place(item,placed,camera,width,height){
   const {room,w,h}=item
   point.set(room.x,.5,room.z).project(camera)
   if(Math.abs(point.z)>1||Math.abs(point.x)>1||Math.abs(point.y)>1)return false
   item.x=Math.round((point.x+1)*width/2-w/2)
   const top=Math.round((1-point.y)*height/2-h/2)
   const neighbors=placed.filter(p=>item.x<p.x+p.w+3&&item.x+w+3>p.x)
   const free=y=>neighbors.every(p=>y+h+3<=p.y||y>=p.y+p.h+3)
   let y=top
   if(!free(top)){
     const candidates=neighbors.flatMap(p=>[p.y-h-3,p.y+p.h+3])
     y=candidates.filter(free).sort((a,b)=>Math.abs(a-top)-Math.abs(b-top))[0]
     if(y===undefined||Math.abs(y-top)>h)return false
   }
   item.y=y
   return true
 }
 function draw(camera,width,height){
   if(layer.hidden)return
   if(measure){
     for(const item of items){item.w=item.el.offsetWidth;item.h=item.el.offsetHeight}
     measure=false
   }
   const placed=[]
   for(const item of items){
     const visible=place(item,placed,camera,width,height)
     item.el.style.visibility=visible?'':'hidden'
     if(visible){
       placed.push(item)
       item.el.style.transform='translate('+item.x+'px,'+item.y+'px)'
     }
   }
 }
 return {draw,translate,resize(){measure=true}}
}
