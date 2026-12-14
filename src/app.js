import {initLanguage,t as tr,control,itemName,locale} from './i18n.mjs'
import {tours} from './tour.mjs'
import {prepareMusic,Transport} from './music.mjs'
import {PointerMotion} from './motion.mjs'
import {graphics} from './graphics.mjs'
import {panorama} from './gallery.mjs'
import {projector} from './film.mjs'
import {createRoomLabels} from './room-labels.mjs'
import {ApartmentAudio} from './audio.mjs'
import {Occluders} from './picking.mjs'
import {WalkSpace} from './navigation.mjs'
import * as T from "three"
import {Reflector} from 'three/addons/objects/Reflector.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
const $=id=>document.getElementById(id),V=T.Vector3, pi=Math.PI, tau=2*pi, sin=Math.sin,cos=Math.cos,clamp=T.MathUtils.clamp
let seed=458
const rand=()=>((seed=seed*16807%2147483647)/2147483647), pick=a=>a[Math.floor(rand()*a.length)]
const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.025,150)
let tour=null
initLanguage(refreshLanguage)
// Let each stage paint before starting the next synchronous batch.
async function loading(done,task){
 const rail=$('loadRail'),total=Number(rail.getAttribute('aria-valuemax'))
 $('loadTask').textContent=tr(task)
 $('loadStep').textContent=Math.min(done+1,total)+' / '+total
 rail.setAttribute('aria-valuenow',done)
 $('loadFill').style.transform='scaleX('+done/total+')'
 await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
}
let trackMessage
function musicStatus(message,ready=false,values){
 trackMessage={message,ready,values}
 $('loadTrack').textContent=$('mixStatus').textContent=tr(message,values)
 $('mixStatus').hidden=ready
}
// Cache each arrangement separately and ignore late worker
// notifications for a cut the viewer has already left.
const scores=new Map()
const tourVersion=$('tourVersion'),tourKey='apartment.tourVersion'
// Restore the selection before starting the first music worker.
try{
 const saved=localStorage.getItem(tourKey)
 if(Object.hasOwn(tours,saved))tourVersion.value=saved
}catch{}
function selectedTour(){return tour?.timeline??tours[tourVersion.value]}
function showScore(track){
 if(track!==scores.get(selectedTour()))return
 if(track.error)musicStatus('演示配乐不可用，可继续浏览')
 else if(track.buffer)musicStatus('演示配乐已就绪',true)
 else musicStatus(track.bar<track.bars?'后台合成配乐 · {bar} / {bars} 小节':'正在混合立体声与混响',false,{bar:track.bar,bars:track.bars})
}
function loadScore(timeline){
 if(!window.AudioContext){musicStatus('浏览器不支持音频，可继续浏览');return}
 if(scores.has(timeline)){showScore(scores.get(timeline));return}
 const track={bar:0,bars:timeline.score?.bars??40}
 scores.set(timeline,track)
 showScore(track)
 return prepareMusic(timeline,bar=>{track.bar=bar;showScore(track)}).then(buffer=>{
   track.buffer=buffer
   showScore(track)
   if(tour?.timeline!==timeline)return
   tour.transport.buffer=buffer
   $('musicSwitch').disabled=$('musicLevel').disabled=false
   if(!tour.paused)tour.transport.play(tour.time)
 }).catch(err=>{
   track.error=true;showScore(track)
   console.warn('Music unavailable',err)
 })
}
tourVersion.onchange=()=>{
 try{localStorage.setItem(tourKey,tourVersion.value)}catch{}
 loadScore(selectedTour())
}
loadScore(selectedTour())?.then(()=>{
 for(const timeline of Object.values(tours))if(!scores.has(timeline))loadScore(timeline)
})
await loading(0,'正在初始化三维引擎与光照')
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',canvas:$('view')})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=.902
const pm=new T.PMREMGenerator(renderer),env=new RoomEnvironment()
scene.environment=pm.fromScene(env,.04).texture
pm.dispose();env.dispose()
const sun=new T.DirectionalLight(0xfff0da,1.7), sky=new T.HemisphereLight(0xfffcf5,0xceaea0,1.04)
sun.position.set(1,15,14);sun.target.position.set(7,0,4)
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-10,right:10,bottom:-10,top:10,near:1,far:38})
sun.shadow.normalBias=.009;sun.shadow.bias=-.000091
scene.add(sun,sky,sun.target)
function canvas(n=512){const c=document.createElement('canvas');c.width=c.height=n;return c.getContext('2d')}
const surfaces=new Set()
function tex(c,repeat=1,color=true){
 let t=new T.CanvasTexture(c.canvas)
 if(repeat)surfaces.add(t)
 if(color)t.colorSpace=T.SRGBColorSpace
 if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=4}
 return t
}
function grain(c,v){
 let n=c.canvas.width,a=c.getImageData(0,0,n,n)
 for(let i=0;i<a.data.length;i+=4){let x=(rand()-.5)*v;for(let j=0;j<3;j++)a.data[i+j]+=x}
 c.putImageData(a,0,0)
}
await loading(1,'正在制作木纹、石材与织物')
// The bundle contains every map, including the two panoramic backgrounds.
const maps=__RESIDENCE_MAPS__,pending=[],loader=new T.TextureLoader()
function photo(name,scale=1,color=true,turn=0){
 let t
 pending.push(new Promise((ok,fail)=>{t=loader.load(maps[name],ok,undefined,fail)}))
 t.wrapS=t.wrapT=T.RepeatWrapping
 surfaces.add(t)
 t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 if(color)t.colorSpace=T.SRGBColorSpace
 t.repeat.set(scale,scale);t.rotation=turn
 return t
}
const linen=photo('cotton_nor',2.25,false),check=photo('weave_diff',1.45)
function stoneMap(tiled){
 const c=canvas(1024)
 c.fillStyle='#fdfcfb';c.fillRect(0,0,1024,1024)
 for(let n=4;n<=256;n*=2){
 let a=canvas(n);a.fillStyle='#e6e1db';a.fillRect(0,0,n,n);grain(a,110)
 c.globalAlpha=.122;c.drawImage(a.canvas,0,0,1024,1024)
 }
 c.globalAlpha=1
 for(let i=0;i<36;i++){
 let x=rand()*1024,y=rand()*1024,dr=rand()*1.2-.97,dx=rand()>.5?1:-1
 c.beginPath();c.moveTo(x,y)
 for(let j=0;j<120;j++){
 x+=dx*(1+rand()*5);y+=dr*3+(rand()-.5)*8;dr=dr*.978+(rand()-.5)*.34
 c.lineTo(x,y)
 }
 for(let w of [12,4,1.5,.8]){
 c.lineWidth=w;c.strokeStyle=i%3?'rgba(101,91,85,'+((tiled?.059:.18)/Math.sqrt(w))+')':'#ffffff47';c.stroke()
 }
 }
 if(tiled){
 for(let x=0;x<1024;x+=512)for(let y=0;y<1024;y+=512){
 c.strokeStyle='#ada69b';c.lineWidth=1.34;c.strokeRect(x,y,512,512)
 }}
 grain(c,9)
 return tex(c,tiled?.49:.52)
}
const tileTex=stoneMap(true),marble=stoneMap(false)
const ao=canvas(1024),zones=canvas(512),occlusion={value:tex(ao,0,false)},lighting={value:tex(zones,0,false)},lampPower={value:.72}
ao.fillStyle='white';ao.fillRect(0,0,1024,1024)
function paint(c,x,z,w,d,blur,color,rot=0){
 const k=c.canvas.width/16;c.save();c.translate((x+.8)*k,(z+3)*k);c.rotate(-rot)
 c.filter='blur('+blur*k+'px)';c.fillStyle=color;c.fillRect(-w*k/2,-d*k/2,w*k,d*k);c.restore()
}
function shadow(x,z,w,d,rot=0){
 paint(ao,x,z,w,d,.185,'#27170653',rot);paint(ao,x,z,w*.97,d*.97,.06,'#180d008a',rot)
}
const rooms=[
// Label, icon, light footprint, walk camera, target
 ['客厅','sofa',7.03,7.02,6.92,4.61,9.6,5.09,5.61,7.19],
 ['餐厅','dining',7.37,1.89,2.86,3.78,7.84,4.68,7.3,1.52],
 ['厨房','kitchen',10.26,1.68,2.86,3.36,9.12,2.38,10.8,.98],
 ['玄关','entry',4.80,1.86,2.37,3.73,4.75,3.93,4.8,.1],
 ['主卧','bed',12.43,7.21,3.99,4.25,10.85,8.87,13.19,7.04],
 ['次卧','bed',1.81,7.05,3.62,4.52,3.17,8.87,1.33,7.27],
 ['次卧 / 书房','book',1.8,1.66,3.6,3.32,2.67,2.91,1.15,1.08],
 ['衣帽间','shirt',12.45,4.23,3.94,1.73,10.85,4.07,13.9,4.22],
 ['主卫','bath',13.04,1.67,2.66,3.34,12.665,2.387,13.837,1.414],
 ['公卫','bath',1.14,4.48,2.28,2.29,1.049,4.445,1.645,3.53],
 ['景观阳台','plant',7.03,10.2,6.91,1.8,8.8,10.02,5.19,10.1],
 ['生活阳台','wash',9.58,-.9,4.18,1.8,8.05,-.56,11.1,-.98]
].map(([name,icon,x,z,w,d,cx,cz,tx,tz],i)=>({name,icon,x,z,w,d,cx,cz,tx,tz,on:![7,9,11].includes(i),lamps:[]}))
function updateMap(){
 zones.fillStyle='#000';zones.fillRect(0,0,512,512)
 zones.globalCompositeOperation='lighter'
 rooms.forEach((r,i)=>{
 for(let m of r.lamps)m.emissiveIntensity=r.on?2.7:0
 if(!r.on)return
 paint(zones,r.x,r.z,r.w,r.d,.24,'#860000')
 for(const s of i===0?[-1.58,1.58]:[0])paint(zones,r.x+s,r.z,Math.min(r.w*.65,2.4),r.d*.63,.56,'#760000')
 for(let lx of [-.285,.285])for(let lz of [-.24,.24])paint(zones,r.x+lx*r.w,r.z+lz*r.d,.412,.412,.25,'#ce0000')
 if(i===3)paint(zones,6.55,4.205,7.58,1.125,.269,'#aa0000')
 if(i===2){
 paint(zones,11.42,1.7,.59,2.989,.183,'#00ff00')
 paint(zones,10.24,.364,2.454,.548,.207,'#00ff00')
 }
 if(i===0)paint(zones,3.873,7.03,.469,2.89,.176,'#00ff00')
 if(i===4||i===5||i===0)for(let dir of [-1,1]){
 let [x,z]=i===4?[13.903,7.18+dir*1.23]:i===5?[.487,7.59+dir*1.079]:[6.998,7.046+dir*1.598]
 paint(zones,x,z,.541,.541,.256,'#0000ff')
 }
 })
 zones.globalCompositeOperation='source-over';lighting.value.needsUpdate=true
}
// Approximate diffuse sky irradiance from each facade, in floor-plan coordinates.
const daylight=canvas(512),skyMap={value:tex(daylight,0,false)}
daylight.fillStyle='#000';daylight.fillRect(0,0,512,512)
daylight.globalCompositeOperation='lighter'
for(const [x,z,w,side] of [[1.71,9.45,2.21,1],[5.56,9.29,2.48,1],[8.75,9.29,2.12,1],[12.7,9.45,2.18,1],[1.79,0,1.7,-1],[10.16,0,1.6,-1],[13.2,0,1.22,-1],[9.58,-1.78,3.26,-1]]){
 for(const [reach,blur,power] of [[5.5,1.12,63],[2.6,.73,110],[1.02,.42,126]]){
 paint(daylight,x,z-side*reach*.44,w+blur,reach,blur,side>0?'rgb('+power+',0,0)':'rgb(0,'+power+',0)')
 }
}
const daylightPower={value:0},indoor={value:0}
const cache=new Map()
function mat(color,map=null,roughness=.72,metalness=0){
 let m=new T.MeshStandardMaterial({color,map,roughness,metalness})
 m.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{occlusion,lighting,lampPower,skyMap,daylightPower,indoor})
 s.vertexShader='varying vec3 homePos;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n homePos=(modelMatrix*vec4(transformed,1.)).xyz;')
 s.fragmentShader='varying vec3 homePos; uniform sampler2D occlusion,lighting;uniform sampler2D skyMap;uniform float lampPower,daylightPower,indoor;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 vec2 coord=(homePos.xz+vec2(.8,3.))/16.;coord.y=1.-coord.y;
 float contact=mix(texture2D(occlusion,coord).r,1.,smoothstep(.01,.48,homePos.y));
 vec3 lightField=texture2D(lighting,coord).rgb;
 float lit=lightField.r;
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 vec3 P=homePos;
 vec2 skyField=texture2D(skyMap,coord).rg;
 float skylit=dot(skyField,vec2(.544+.422*wn.z,.544-.422*wn.z))+.19*max(0.,wn.y)*(skyField.r+skyField.g);
 vec3 baseColor=diffuseColor.rgb*(1.-metalnessFactor*.86);
 outgoingLight+=baseColor*skylit*daylightPower*vec3(.8,.917,1.);
 // Concentrate warm direct light on upward-facing surfaces. Fade near the ceiling.
 float k=.32+.62*max(wn.y,0.)+.08*wn.z;
 float ceiling=smoothstep(2.23,2.84,P.y);
 float edge=1.-smoothstep(.01,.43,min(abs(P.z-9.23),abs(P.z-.09)));
 float pool=lightField.g;
 float wash=pool*exp(-3.2*abs(P.y-1.41));
 float lamp=lightField.b*exp(-2.65*abs(P.y-.848));
 float underCab=pool*smoothstep(.72,1.03,P.y)*(1.-smoothstep(1.45,1.63,P.y));
 float dining=max(0.,1.-length((P.xz-vec2(7.36,2.018))*vec2(1.28,.72)));
 float accent=lit*dining*max(wn.y,0.)*.84;
 float rim=ceiling*lit*(.35+.58*edge);
 vec3 warm=vec3(1.,.698,.415);
 outgoingLight+=baseColor*lampPower*(warm*(lit*k*(1.-ceiling*.38)+accent+rim)+vec3(1.,.523,.215)*(wash*.69+underCab*.43+lamp*2.47));
 float horizon=1.-indoor*.21*(1.-smoothstep(.0,.39,P.y))*(1.-abs(wn.y));
 outgoingLight*=contact*horizon;
 #include <opaque_fragment>`)
 }
 return m
}
function material(m){if(m.isMaterial)return m;if(!cache.has(m))cache.set(m,mat(m));return cache.get(m)}
function bulb(i,col=0xffe6ac){
 let m=mat(0xfff2d1);m.emissive.set(col);rooms[i].lamps.push(m);return m
}
function finish(c,id,scale,rough,bump,turn=0){
 const m=mat(c,photo(id+'_diff',scale,true,turn),rough)
 m.normalMap=photo(id+'_nor',scale,false,turn)
 m.normalScale.setScalar(bump)
 return m
}
const oak=finish(0xffffff,'oak',.592,.48,.42)
const walnut=finish(0xc99975,'walnut',.74,.444,.32,pi/2)
const espresso=finish(0x8d715f,'walnut',.715,.513,.27)
const ash=finish(0xffffff,'oak',.5,.46,.24)
ash.color.multiplyScalar(1.35)
const plank=finish(0xfffdf7,'planks',.53,.835,.64)
plank.color.multiplyScalar(1.61);plank.roughnessMap=photo('planks_rough',.53,false)
const tile=mat(0xe3dcd0,tileTex,.36),slate=finish(0xcdddec,'bath',.6,.45,.42)
const stone=mat(0xf5f3ee,marble,.285),trav=mat(0xd8cbb9,marble,.48)
const wall=mat(0xefece5,null,.92),black=0x222526,graphite=0x393e40
const brass=mat(0xc49768,null,.31,.84),steel=mat(0xe1e5e4,null,.206,.94)
const porcelain=mat(0xfffcf7,null,.215),glass=mat(0xb6d8e0,null,.122,.34)
glass.transparent=true;glass.opacity=.165;glass.depthWrite=false;glass.side=T.DoubleSide
function cloth(c,map=null){
 let m=mat(c,map,.94)
 m.normalMap=linen;m.normalScale.setScalar(.54)
 return m
}
const cream=cloth(0xf6efe1),sand=cloth(0xcfbda6),cognac=cloth(0xa96742),sage=cloth(0x829084),navy=cloth(0x3f5356),charcoal=cloth(0x595755),white=0xfffcf8
const checks=cloth(0xf5ead8,check)
function group(x=0,y=0,z=0,a=0,p=scene){
 let o=new T.Group();p.add(o);o.position.set(x,y,z);o.rotation.y=a;return o
}
const base=group(), high=group(),inside=group(),cut=group(),kTop=group(),targets=[],moving=[]
function mesh(g,m,x,y,z,p){
 let o=new T.Mesh(g,material(m));o.position.set(x,y,z);p.add(o)
 o.castShadow=!o.material.transparent;o.receiveShadow=true;return o
}
const geos=new Map()
function geo(key,fn){if(!geos.has(key))geos.set(key,fn());return geos.get(key)}
function box(x,y,z,w,h,d,m,r=0,p=base){
 let g=geo([w,h,d,r].join(','),()=>{
 let g=r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2,h/2,d/2)):new T.BoxGeometry(w,h,d)
 let {position:b,uv,normal:n}=g.attributes
 for(let i=0;i<b.count;i++){
 let top=Math.abs(n.getY(i))>.6,side=Math.abs(n.getX(i))>.6
 uv.setXY(i,side?b.getZ(i):b.getX(i),top?b.getZ(i):b.getY(i))
 }
 return g
 })
 return mesh(g,m,x,y,z,p)
}
function ball(x,y,z,w,h,d,m,p=base){
 let o=mesh(geo('s',()=>new T.SphereGeometry(1,16,12)),m,x,y,z,p);o.scale.set(w,h,d);return o
}
function cyl(x,y,z,r,h,m,p=base,bt=r,n=28){
 return mesh(geo('c'+[r,h,bt,n],()=>new T.CylinderGeometry(r,bt,h,n)),m,x,y,z,p)
}
function ring(x,y,z,r,t,m,p=base){
 let o=mesh(geo('r'+[r,t],()=>new T.TorusGeometry(r,t,8,36)),m,x,y,z,p);o.rotation.x=pi/2;return o
}
function tube(pts,r,m,p=base){
 return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),pts.length*5,r,8),m,0,0,0,p)
}
function leg(p,x,y,z,X,Y,Z,r,m){
 let a=new V(X-x,Y-y,Z-z),o=cyl((x+X)/2,(y+Y)/2,(z+Z)/2,r,a.length(),m,p,r*.78,10)
 o.quaternion.setFromUnitVectors(new V(0,1,0),a.normalize());return o
}
function feet(p,w,d,h,m=espresso,r=.026,s=.04){for(let i of [-1,1])for(let j of [-1,1])leg(p,i*(w+s),0,j*(d+s),i*w,h,j*d,r,m)}
const blockers=new Occluders()
function merge(root){
 root.updateWorldMatrix(true,true)
 let inv=root.matrixWorld.clone().invert(),groups=new Map()
 root.traverse(o=>{if(o.isMesh){
 let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
 g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
 if(o.material===oak||o.material===walnut||o.material===ash||o.material===espresso){
 const uv=g.attributes.uv,q=o.matrixWorld.elements
 const du=q[12]*.537+q[13]*.131+q[14]*.347
 for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+du)
 }
 if(!groups.has(o.material))groups.set(o.material,[])
 groups.get(o.material).push(g)
 }})
 root.clear()
 groups.forEach((arr,m)=>{
 const batch=mesh(mergeGeometries(arr),m,0,0,0,root)
 if(root===base||root===high||root===kTop||root===inside)blockers.add(batch,arr)
 arr.forEach(a=>a.dispose())
 })
}
function action(label,o,kind,anim){
 let item={label,o,kind,anim,on:false,v:0};moving.push(item);targets.push(o);o.userData.action=item;return item
}

await loading(2,'正在搭建墙体、门窗与隔断')
// Envelope and openings
function floor(x,z,w,d,m){
 // Stack the finish above the slab. A recessed edge keeps their fascias distinct.
 box(x,-.135,z,w,.206,d,0x82796f,.009)
 box(x,-.016,z,w-.012,.032,d-.012,m)
}
floor(7.2,4.65,14.4,9.3,tile)
for(let [x,z,w,d,m] of [[1.8,1.65,3.6,3.3,plank],[1.8,7.46,3.6,3.68,plank],[2.94,5.225,1.32,.79,plank],[12.43,6.31,3.98,5.98,plank],[13.05,1.66,2.7,3.32,slate],[1.14,4.46,2.28,2.32,slate],[10.26,1.66,2.85,3.32,tile]]){
 box(x,.005,z,w-.004,.01,d-.004,m)
}
floor(9.6,-.91,4.22,1.818,slate);floor(7.01,10.2,6.83,1.798,slate)
const H=2.83,space=new WalkSpace(),soundWalls=[]
const block=(...dimensions)=>space.add(...dimensions)
// Door leaves stay independent of the batched static meshes.
function bindLeaf(item,object,w,d){
 const solid=block(0,0,w,d)
 solid.movable=true
 function sync(){
 object.updateWorldMatrix(true,false)
 const m=object.matrixWorld.elements
 solid.x=m[12];solid.z=m[14];solid.c=m[0];solid.s=m[8]
 }
 sync()
 ;(item.leaves??=[]).push({solid,sync})
}
function animateTo(it,v){
 it.boundsDirty=true
 const segments=it.max||1,offset=segments===2&&v>=.5?.5:0
 const t=(v-offset)*segments,eased=offset+t*t*(3-2*t)/segments
 it.anim(eased)
 if(it.kind==='passage')it.aperture=eased
 it.leaves?.forEach(l=>l.sync())
}
function moveLeaf(it,next){
 // Test the swept arc as well as the end pose before accepting any movement.
 const start=it.v,n=it.leaves?Math.max(1,Math.ceil(Math.abs(next-start)*(it.max||1)*32)):1
 for(let i=1;i<=n;i++){
 const v=start+(next-start)*i/n
 animateTo(it,v)
 if(mode==='walk'&&it.leaves?.some(l=>space.intersects(l.solid,pose.x,pose.z))){
 animateTo(it,it.v)
 if(!it.blocked)toast('请让开门扇，离开后会继续开合')
 it.blocked=true;return
 }
 it.v=v;it.blocked=false
 }
 it.v=next
}
function partition(x1,z1,x2,z2,h=.95,t=.135){
 soundWalls.push([x1,z1,x2,z2])
 const l=Math.hypot(x2-x1,z2-z1)+.012,a=z1===z2?0:pi/2,x=(x1+x2)/2,z=(z1+z2)/2
 block(x,z,l,t+.018,a)
 shadow(x,z,l,t+.04,a)
 // No coincident end caps at door openings or wall returns.
 const plinth=.092
 box(x,plinth/2-.003,z,l+.006,plinth+.006,t+.018,0x968779,.003).rotation.y=a
 box(x,(h+plinth)/2,z,l,h-plinth,t,wall).rotation.y=a
 box(x,(H+h)/2,z,l,H-h,t,wall,0,high).rotation.y=a
 box(x,h+.016,z,l+.003,.032,t+.008,0x665e55,0,cut).rotation.y=a
}
const hz=(z,x,X,h,t)=>partition(x,z,X,z,h,t),vt=(x,z,Z,h,t)=>partition(x,z,x,Z,h,t)
hz(0,-.08,.94,1.48,.18);hz(0,2.64,4.31,1.48,.18);hz(0,5.39,7.72,1.48,.18);hz(0,8.59,9.49,1.48,.18);hz(0,10.84,12.68,1.48,.18);hz(0,13.71,14.48,1.48,.18)
vt(0,0,3.8,1.02,.18);vt(0,4.57,9.3,1.02,.18);vt(14.4,0,9.3,1.08,.18)
vt(3.6,0,3.37,1.16);vt(3.6,4.79,9.3,1.04)
hz(3.34,0,2.44,.75);hz(3.34,3.39,4.12,.75);hz(3.34,5.59,6.02,.75);vt(5.97,0,3.34,1.08)
vt(2.28,3.34,3.92,.77);vt(2.28,4.72,5.62,.77);hz(5.62,0,2.28,.76)
hz(4.83,2.28,2.46,.76);hz(4.83,3.38,3.6,.76)
vt(8.82,0,.86,1.04);vt(8.82,2.5,3.35,1.04);vt(11.69,0,3.35,1.23)
hz(3.35,8.75,12.72,.68);hz(3.35,13.55,14.4,.68)
vt(10.44,3.35,3.67);vt(10.44,4.62,9.3,1.05);hz(4.83,9.94,10.44)
hz(5.04,11.75,14.4,.9);vt(11.75,4.41,5.04)
for(let [l,r] of [[-.08,.66],[2.77,4.36],[6.76,7.76],[9.73,11.66],[13.74,14.48]])hz(9.3,l,r,.57,.18)
vt(7.5,-1.86,0,1.03);vt(11.7,-1.86,0,1.03)
hz(-1.8,7.5,8.2,1.22);hz(-1.8,10.92,11.7,1.22)
function windowAt(x,z,w,b=.72,a=0,n=3,bal=false){
 block(x,z,w,bal?.065:.143,a)
 if(!bal)soundWalls.push(a?[x,z-w/2,x,z+w/2]:[x-w/2,z,x+w/2,z])
 let g=group(x,0,z,a,base),u=group(x,0,z,a,high)
 if(b)box(0,b/2,0,w,b,.143,wall,0,g)
 let top=bal?1.04:2.45,mid=Math.max(b+.25,1.02)
 for(let [y,h,p] of [[b,mid-b,g],[mid,top-mid,u]]){
 if(h<=0)continue
 box(0,y+h/2,0,w,h,.018,glass,0,p)
 for(let i=0;i<=n;i++)box(i*w/n-w/2,y+h/2,0,.032,h,.055,graphite,0,p)
 }
 for(let [y,p] of [[b,g],[mid,g],[top,u]])box(0,y,0,w,.036,.062,graphite,0,p)
 if(!bal)box(0,(H+top)/2,0,w,H-top,.135,wall,0,u)
}
windowAt(1.79,0,1.7);windowAt(10.165,0,1.35,1.02,0,2);windowAt(13.195,0,1.03,1.05,0,2);windowAt(0,4.185,.77,1,pi/2,2);windowAt(9.56,-1.8,2.72,.34)

windowAt(7.01,11.05,6.83,.13,0,7,true)
for(let x of [3.64,10.38])windowAt(x,10.18,1.74,.13,pi/2,2,true)
for(let x of [1.715,12.7]){
 floor(x,9.635,2.11,.668,plank)
 block(x,9.62,2.1,.65)
 box(x,.175,9.62,2.1,.35,.65,ash)
 box(x,.385,9.62,2.1,.083,.64,sand,.03)
 for(let i of [-1,1])vt(x+i*1.06,9.29,9.97,.61)
 windowAt(x,9.96,2.12,.45)
 box(x-.62,.54,9.64,.53,.18,.45,sage,.08).rotation.z=-.32
}
const passages=[]
const jambInset=.021,jambWidth=.049,jambFace=.094
function jamb(x,z,w,a,head,hinged=false,pocket=false){
 const frame=group(x,0,z,a,high),trim=pocket?group(x,0,z,a,cut):null
 const depth=hinged?2*jambFace:.166
 box(0,(H+head)/2,0,w,H-head,.155,wall,0,frame)
 for(const s of [-1,1]){
 const dx=s*(w/2-jambInset),X=x+dx*cos(a),Z=z-dx*sin(a)
 // The pocket has two cheeks separated by a 60 mm opening for the sash.
 const height=head-.0315
 if(pocket){
   for(const side of [-1,1]){
     box(dx,height/2,side*.0565,jambWidth,height,.053,walnut,.003,frame)
     box(dx,.52,side*.0565,jambWidth,1.04,.053,walnut,.003,trim)
   }
 }else box(dx,height/2,0,jambWidth,height,depth,walnut,.003,frame)
 // The full-height trim disappears in cutaway mode. Keep its lower section visible.
 if(hinged)box(X,.36,Z,jambWidth,.72,depth,walnut,.003,cut).rotation.y=a
 block(X,Z,jambWidth,depth,a)
 }
 box(0,head,0,w,.063,hinged?depth:.17,walnut,.004,frame)
 box(x,.018,z,w,.014,.141,walnut).rotation.y=a
}
function doorway(name,x,z,width,a=0,direction=-1,{main=false,flushPull=false}={}){
 jamb(x,z,width,a,2.25,true)
 // Centre the pin over the reveal. Its fixed and rotating halves share one origin.
 const gap=.004,thickness=.049,radius=.006
 const reveal=width/2-jambInset-jambWidth/2,w=2*(reveal-gap)
 // A narrow stop overlaps the closed leaf from the non-swing side.
 const stopZ=direction*(jambFace-thickness-.012)
 for(const parent of [high,cut]){
 const trim=group(x,0,z,a,parent),height=parent===high?2.216:.716
 for(const sign of [-1,1])box(sign*(reveal-.006),height/2,stopZ,.014,height,.019,walnut,.001,trim)
 if(parent===high)box(0,height-.006,stopZ,w-.02,.014,.019,walnut,.001,trim)
 }
 const p=group(x,0,z,a)
 const pin=group(reveal-gap/2,0,direction*(jambFace+radius),0,p)
 const fixed=group(0,0,0,0,pin),axis=group(0,0,0,0,pin)
 const leaf=group(-gap/2,0,-direction*(thickness/2+radius+.0005),0,axis)
 const slab=box(-w/2,1.122,0,w,2.19,thickness,main?espresso:ash,.003,leaf)
 fixed.name='hingeMount'
 slab.name='doorLeaf'
 const hardware=group(0,0,0,0,leaf)
 for(const h of [.234,1.085,1.983]){
 cyl(0,h,0,radius,.121,brass,fixed)
 box(.022,h,-direction*(radius-.001),.039,.105,.003,brass,.001,fixed)
 box(-.018,h,direction*(thickness/2+.001),.036,.101,.003,brass,.001,hardware)
 for(const sign of [-1,1])cyl(0,h+sign*.029,0,radius+.0006,.002,graphite,fixed)
 }
 merge(fixed)
 for(const s of [-1,1]){
 if(flushPull&&s===direction){
 // The return side of the balcony door folds against the wall.
 box(-w+.14,1.072,s*.025,.061,.19,.002,brass,.001,hardware)
 box(-w+.14,1.072,s*.026,.046,.164,.002,graphite,.001,hardware)
 box(-w+.155,1.072,s*.027,.009,.164,.002,brass,.001,hardware)
 }else{
 box(-w+.14,1.072,s*.033,.059,.219,.021,graphite,.009,hardware)
 box(-w+.14,1.108,s*.055,.027,.027,.059,brass,.005,hardware)
 box(-w+.201,1.108,s*.087,.152,.022,.022,brass,.006,hardware)
 }
 box(-.124,1.12,s*.025,.012,2.176,.004,main?brass:walnut,0,hardware)
 if(main)for(let j=1;j<9;j++)box(-.161-j*.082,1.124,s*.027,.006,2.16,.006,walnut,0,hardware)
 }
 merge(hardware)
 const it=action(name,p,'passage',v=>axis.rotation.y=direction*it.sweep*v)
 it.sweep=pi
 it.handleOffset=flushPull?-direction*.035:0
 it.take=passages.length%2
 bindLeaf(it,slab,w,thickness+.002)
 passages.push(it)
}
function sliding(name,x,z,w,a,stack=0){
 const h=2.338,half=(w-.096)/2
 jamb(x,z,w,a,2.404,false,!stack)
 const g=group(x,0,z,a),panes=[]
 const it=action(name,g,'passage',v=>{
 for(const {leaf,s} of panes){
 // The kitchen panels slide into wall pockets. Balcony panels stack on the fixed half.
 leaf.position.x=stack?s*half/2+(stack-s)*half*.5*v:s*(half*.5+(half-.055)*v)
 }
 })
 it.sliding=true;it.max=2
 for(let s of [-1,1]){
 const leaf=group(s*half/2,0,0,0,g)
 leaf.position.z=stack?s*.033:0
 // Separate the panel, stiles and rails. No overlapping end faces at an open edge.
 const panel=box(0,h/2+.028,0,half-.072,h-.08,.012,glass,0,leaf)
 for(const j of [-1,1]){
 box(j*(half-.036)/2,h/2+.028,0,.036,h,.049,graphite,0,leaf)
 box(0,h/2+.028+j*(h-.04)/2,0,half-.072,.04,.049,graphite,0,leaf)
 if(!stack)box(-s*(half/2-.018),1.086,j*.026,.019,.262,.003,steel,.001,leaf)
 else if(stack!==s)box(-s*(half/2-.068),1.086,j*.048,.024,.302,.036,steel,.009,leaf)
 }
 box(0,1.065,0,half-.072,.016,.031,graphite,0,leaf)
 panes.push({leaf,s})
 bindLeaf(it,panel,half,.05)
 }
 passages.push(it)
 if(!stack){it.on=true;it.v=1;animateTo(it,1)}
}
doorway('入户门',4.85,0,1.08,0,-1,{main:true})
doorway('生活阳台门',8.155,0,.87,0,-1,{flushPull:true})
doorway('书房门',2.915,3.34,.95)
doorway('次卧门',2.92,4.83,.92,0,1)
doorway('主卧套房门',10.44,4.145,.95,pi/2,1)
doorway('主卫门',13.135,3.35,.83)
doorway('公卫门',2.28,4.32,.8,-pi/2,1)
sliding('厨房推拉门',8.82,1.68,1.64,-pi/2)
sliding('景观阳台西门',5.56,9.3,2.4,0,-1)
sliding('景观阳台东门',8.745,9.3,1.97,0,1)
// A small exterior landing prevents stepping into empty space through the front door.
box(4.85,-.055,-.861,2.5,.108,1.724,tile,0,inside)
box(4.85,H+.058,-.861,2.5,.116,1.724,wall,0,inside)
for(const [x,z,w,d] of [[3.653,-.86,.105,1.72],[6.046,-.86,.105,1.72],[4.85,-1.68,2.5,.108]]){
 block(x,z,w,d);box(x,H/2,z,w,H,d,trav,0,inside)
}
cyl(4.85,H-.015,-.85,.105,.025,bulb(3),inside)
const drape=cloth(0xb4a493),sheer=cloth(0xfffff6)
drape.side=sheer.side=T.DoubleSide
sheer.transparent=true;sheer.opacity=.43;sheer.depthWrite=false
for(let [cx,w] of [[1.715,2.35],[7.025,5.82],[12.695,2.34]]){
 box(cx,2.764,9.05,w+.32,.078,.21,wall,.014,high)
 for(let s of [-1,1]){
 let x=cx+s*w*.5
 for(let l=0;l<2;l++){
 let width=l?.47:.74
 sheet(high,72,20,width,2.7,(u,v)=>{
 let f=u*tau*(l?5.5:9)+.31*cos(13*u)+.24*sin(v*3+u*12)
 return [x+s*(.21-u*width*(1.094-v*.154)),.028+2.721*v+.011*sin(f)*Math.pow(1-v,6),
 (l?9.006:9.142)+(.043+v*.01)*sin(f)+.006*sin(3*f)+.014*cos(v*6+u*4)]
 },l?drape:sheer)
 }
 }
}
box(7.2,H+.06,4.65,14.4,.12,9.3,wall,0,inside)
box(9.6,H+.06,-.9,4.2,.12,1.8,wall,0,inside)
box(7.01,H+.06,10.17,6.84,.12,1.82,wall,0,inside)
for(let x of [1.715,12.7])box(x,H+.06,9.61,2.18,.12,.77,wall,0,inside)
for(let [i,r] of rooms.entries()){
 let m=bulb(i)
 for(let x of [-.285,.285])for(let z of [-.24,.24]){
 let X=r.x+r.w*x,Z=r.z+r.d*z
 cyl(X,H-.014,Z,.069,.023,brass,inside)
 cyl(X,H-.029,Z,.056,.012,m,inside)
 }
}
const leafM=[0x24452e,0x486e44,0x75964a,0x1e4936,0x7c9953]
function plant(x,y,z,h=.8,p=base,color=porcelain){
 let g=group(x,y,z,0,p);g.scale.setScalar(h)
 cyl(0,.148,0,.178,.296,color,g,.135);ring(0,.287,0,.171,.013,color,g);cyl(0,.295,0,.164,.012,espresso,g)
 for(let i=0;i<16;i++){
 let a=i*2.399,q=group(0,.296,0,a,g),l=.19+rand()*.31,r=.11+rand()*.19
 leg(q,0,0,0,r,l,0,.008,0x405434)
 let leaf=geo('leaf',()=>{
 let g=new T.SphereGeometry(1,12,10),attr=g.attributes.position
 for(let i=0;i<attr.count;i++){
 let a=attr.getY(i),b=attr.getX(i)
 attr.setXYZ(i,b*(1-.36*a)*.079,a*.224,attr.getZ(i)*.005+.045*a*a-.036*Math.abs(b))
 }
 g.computeVertexNormals();return g})
 let b=mesh(leaf,pick(leafM),r,l,0,q);b.rotation.order='ZXY';b.rotation.z=-.45-rand()*1.03;b.rotation.y=-pi/2+rand()-.5
 }
 if(!y){shadow(x,z,h*.47,h*.47);if(p===base)block(x,z,h*.38,h*.38)}
}
function lathe(profile,m,p,x,y,z,n=32){
 const key='lathe:'+n+profile.join(';')
 const g=geo(key,()=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n))
 return mesh(g,m,x,y,z,p)
}
function vase(x,y,z,h=.28,p=base,m=porcelain){
 const g=group(x,y,z,0,p);g.scale.setScalar(h)
 lathe([[0,0],[.218,0],[.241,.02],[.296,.11],[.312,.37],[.302,.54],[.246,.683],[.128,.808],[.114,.966],[.129,.988],[.127,1],[.098,1],[.091,.85]],m,g,0,0,0)
 cyl(0,.915,0,.096,.012,espresso,g)
 for(let i=0;i<7;i++){
 let branch=group(0,.921,0,i*2.399,g)
 let X=.29+rand()*.691,Y=.771+rand()*.986
 tube([[0,0,0],[X*.136,Y*.26,.02],[X*.58,Y*.731,-.03],[X,Y,0]],.009,0x56472c,branch)
 for(let j=0;j<7;j++){
 let t=j*.094+.36,u=t**1.47,side=j%2?1:-1
 let xx=X*u,yy=Y*t
 let b=ball(xx+.032,yy+.074,.103*side,.076,.16,.009,pick([0x49553b,0x809071,0x647759]),branch)
 b.rotation.set(side*.967,.34,-.34)
 }
 if(i%3===0)for(let j=0;j<7;j++){
 let a=j*tau/7
 const petal=ball(X+.067*sin(a),Y+.032,.067*cos(a),.071,.104,.039,cream,branch)
 petal.rotation.order='YXZ';petal.rotation.y=a;petal.rotation.x=.59
 }
 }
}
function books(x,y,z,p=base){
 for(let i=0;i<3;i++){
 let g=group(x,y+i*.032,z,i*.137,p)
 let w=.297-i*.014,d=.206-i*.008,m=[espresso,cream,sage][i]
 box(0,.016,0,w-.007,.027,d-.005,sand,.001,g)
 for(let y of [.002,.03])box(0,y,0,w,.004,d,m,.001,g)
 box(0,.016,-d/2,w,.031,.008,m,.003,g)
 for(let s of [-1,1])for(let k of [0,1])box(s*(w/2-.019-.004*k),.016,-d/2-.004,.0017,.026,.001,brass,0,g)
 if(i===2){
 box(-.014,.0326,-.026,.105,.001,.087,cream,0,g)
 ball(-.014,.034,-.024,.032,.001,.032,cognac,g)
 for(let k=0;k<3;k++)box(-.028,.033,.046+k*.008,.078-k*.012,.001,.002,cream,0,g)
 }
 }
}
function rug(x,z,w,d,m,rot=0){
 let p=group(x,.015,z,rot,base)
 box(0,0,0,w,.026,d,m,.012,p)
 for(let s of [-1,1])for(let i of [.061,.092]){
 box(s*(w/2-i),.014,0,.011,.003,d-2*i,cream,0,p);box(0,.014,s*(d/2-i),w-2*i,.003,.011,cream,0,p)
 }
}
function chair(x,z,a=0,m=sand,scale=1,lounge=false){
 let p=group(x,0,z,a,base);p.scale.setScalar(scale);shadow(x,z,.51*scale,.49*scale,a)
 block(x,z,(lounge?.55:.49)*scale,.515*scale,a)
 feet(p,.184,.162,.4,walnut,.024)
 for(let i of [-1,1]){
 leg(p,i*.191,.268,-.176,i*.191,.268,.176,.012,walnut)
 for(let j of [-1,1])cyl(i*.222,.031,j*.201,.021,.033,brass,p,.018,12)
 }
 box(0,.385,0,.497,.056,.47,walnut,.023,p);box(0,.444,0,.47,.111,.461,m,.055,p)
 for(let s of [-1,1]){
 leg(p,s*.215,.36,-.167,s*.221,.784,-.213,.024,walnut)
 if(lounge){box(s*.239,.539,0,.08,.26,.47,m,.039,p);box(s*.239,.673,0,.079,.027,.43,walnut,.013,p)}
 }
 box(0,.68,-.218,.48,.29,.1,m,.049,p).rotation.x=-.13
 if(lounge)cushion(p,0,.633,-.098,.416,.31,.147,m===cognac?checks:sand,-.278,.035,-.104)
 tube([[-.238,.767,-.16],[-.17,.787,-.273],[0,.793,-.289],[.17,.787,-.273],[.238,.767,-.16]],.022,walnut,p)
}
function lamp(x,y,z,i,p=base){
 cyl(x,y+.012,z,.108,.021,espresso,p)
 cyl(x,y+.028,z,.101,.017,brass,p,.11)
 cyl(x,y+.162,z,.008,.28,brass,p)
 ball(x,y+.109,z,.072,.091,.072,trav,p)
 const m=bulb(i,0xffc47e);m.side=T.DoubleSide
 sheet(p,108,3,1,.21,(u,v)=>{
 let a=u*tau,r=.159-.046*v+.004*cos(a*54)
 return [x+r*sin(a),y+.231+.214*v,z+r*cos(a)]
 },m)
 for(let [dy,r] of [[.231,.159],[.445,.113]])ring(x,y+dy,z,r,.0038,brass,p)
}
function closet(x,z,w,a=0,h=2.48,depth=.54){
 shadow(x,z,w,depth,a)
 block(x,z,w,depth+.035,a)
 const n=Math.round(w/.46)
 for(let [par,y,hh] of [[base,0,Math.min(1.04,h)],[high,1.04,h-1.04]]){
 if(hh<=0)continue
 let p=group(x,y,z,a,par)
 box(0,hh/2,0,w,hh,depth-.045,walnut,.008,p)
 for(let i=0;i<n;i++){
 let xx=-w/2+(i+.5)*w/n
 box(xx,hh/2,depth/2-.015,w/n-.012,hh,.052,i%3===0?oak:ash,.005,p)
 box(xx+(i%2?-1:1)*(w/n/2-.05),par===base?hh-.16:.145,depth/2+.028,.014,.29,.034,brass,.004,p)
 }
 }
}
function art(x,y,z,w,h,a=0,p=high){
 let g=group(x,y,z,a,p)
 box(0,0,0,w,h,.041,espresso,0,g);box(0,0,.022,w-.048,h-.048,.009,cream,0,g)
 // Layered ink washes on warm paper, with a separate drawing for each room.
 let page=canvas(512),sunX=126+rand()*257
 page.fillStyle='#ece5d6';page.fillRect(0,0,512,512)
 page.fillStyle='#bc734b';page.beginPath();page.ellipse(sunX,123,53*h/w,53,0,0,tau);page.fill()
 let palettes=[['#cdc5ad','#abb1a2','#848f7c','#465c52','#213c35'],['#dfc6a6','#c59872','#996f50','#665650','#302f33'],['#cfcdc2','#97a2a3','#667780','#465667','#2c363f']]
 const tones=palettes[Math.floor(rand()*3)]
 for(let j=0;j<5;j++){
 let ph=rand()*tau
 page.fillStyle=tones[j];page.beginPath();page.moveTo(0,514)
 for(let u=0;u<=512;u+=2){
 const yy=218+j*49+47*sin(u*.011+ph)+17*sin(u*.032+ph*2)+1.8*sin(u*.174)+rand()*6
 page.lineTo(u,yy)
 }
 page.lineTo(512,514);page.fill()
 }
 grain(page,23)
 const artMat=mat(0xffffff,tex(page,0),.9)
 mesh(new T.PlaneGeometry(w-.121,h-.121),artMat,0,0,.029,g)
}
// Reflectors use their own camera layer to prevent mirror recursion.
// Use the same edge filter for the main image and reflections, in each target's UV space.
const edgeFilter=`
 uniform bool smoothEdges;
 vec3 resolveEdge(sampler2D image,vec2 coord,vec3 mid,vec2 px){
   vec3 a=texture2D(image,coord-vec2(px.x,0.)).rgb;
   vec3 b=texture2D(image,coord+vec2(px.x,0.)).rgb;
   vec3 c=texture2D(image,coord-vec2(0.,px.y)).rgb;
   vec3 d=texture2D(image,coord+vec2(0.,px.y)).rgb;
   vec3 lum=vec3(.2126,.7152,.0722);
   float x=abs(dot(a-b,lum)),y=abs(dot(c-d,lum));
   float curvature=abs(dot(.25*(a+b+c+d)-mid,lum));
   float k=.53*smoothstep(.015,.13,curvature/(.14+dot(mid,lum)));
   return mix(mid,.5*mix(c+d,a+b,(.001+y)/(.002+x+y)),k);
 }`
const mirrors=[]
function reflector(x,y,z,a,geometry,isTV=false){
 const m=new Reflector(geometry,{
 textureWidth:1,textureHeight:1,clipBias:.001,
 shader:{...Reflector.ReflectorShader,fragmentShader:`
 uniform sampler2D tDiffuse;
 varying vec4 vUv;
 ${edgeFilter}
 void main(){
 vec2 coord=vUv.xy/vUv.w;
 vec3 col=texture2D(tDiffuse,coord).rgb;
 if(smoothEdges)col=resolveEdge(tDiffuse,coord,col,1./vec2(textureSize(tDiffuse,0)));
 gl_FragColor=vec4(${isTV?'min(col,vec3(2.1))*.057+vec3(.004,.006,.009)':'col*vec3(.84,.89,.92)'},1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}})
 m.position.set(x,y,z);m.rotation.y=a;m.layers.set(1);scene.add(m)
 m.material.uniforms.smoothEdges={value:false}
 mirrors.push({m,isTV,target:m.getRenderTarget()})
}
camera.layers.enable(1)
let livingTV
const slides=[0,1,2].map(i=>{
 const texture=new T.CanvasTexture(panorama(i))
 texture.colorSpace=T.SRGBColorSpace
 return texture
})
function television(x,z,a,w,living=false){
 let p=group(x,0,z,a,base)
 shadow(x,z,w,.34,a);block(x,z,w,.415,a)
 box(0,.254,0,w,.36,.373,walnut,.029,p)
 for(let i of [-1,0,1])box(i*w/3,.26,.191,w/3-.016,.29,.03,ash,.007,p)
 box(0,1.095,-.112,w*.889,w*.493,.061,black,.024,p)
 box(0,1.095,-.079,w*.869,w*.472,.011,mat(0x141d24,null,.137,.38),.005,p)
 reflector(x-.069*sin(a),1.095,z-.069*cos(a),a,new T.PlaneGeometry(w*.866,w*.47),true)
 if(living){
   const screen=new T.ShaderMaterial({
     uniforms:{previous:{value:slides[0]},current:{value:slides[0]},fade:{value:1},brightness:{value:1}},
     vertexShader:`varying vec2 st;
       void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`varying vec2 st;
       uniform sampler2D previous,current;
       uniform float fade,brightness;
       void main(){
         vec3 rgb=mix(texture2D(previous,st).rgb,texture2D(current,st).rgb,fade);
         gl_FragColor=vec4(rgb*brightness,1.);
         #include <tonemapping_fragment>
         #include <colorspace_fragment>
       }`
   })
   livingTV=new T.Mesh(new T.PlaneGeometry(w*.866,w*.47),screen)
   livingTV.position.set(x-.066*sin(a),1.095,z-.066*cos(a))
   livingTV.rotation.y=a;livingTV.visible=false;scene.add(livingTV)
 }
 box(0,.477,.06,w*.54,.081,.1,black,.023,p);plant(w*.403,.45,.05,.29,p)
}
await loading(3,'正在布置家具与厨房设备')
// Parametric upholstery: the stuffed centre narrows to a sewn edge.
function sheet(parent,nu,nv,w,h,point,material){
 const g=new T.PlaneGeometry(1,1,nu,nv),{position,uv}=g.attributes
 for(let i=0;i<position.count;i++){
 const u=uv.getX(i),v=uv.getY(i)
 position.setXYZ(i,...point(u,v));uv.setXY(i,u*w,v*h)
 }
 g.computeVertexNormals()
 return mesh(g,material,0,0,0,parent)
}
function cord(parent,points,r,m,closed=true){
 const line=new T.CatmullRomCurve3(points.map(x=>new V(...x)),closed)
 mesh(new T.TubeGeometry(line,points.length*2,r,5,closed),m,0,0,0,parent)
}
function cushion(p,x,y,z,w,h,d,m,tilt=0,turn=0,lean=0){
 const b=group(x,y,z,0,p);b.rotation.set(tilt,turn,lean,'YXZ')
 const phase=rand()*tau
 function point(u,v,front){
 const a=2*u-1,f=2*v-1
 const fullness=Math.max(0,(1-a*a)*(1-f*f))**.48
 const fold=(sin(31*a+4*f+phase)*f**6+sin(28*f+phase)*a**6)*.008
 return [a*w*.5*(.946+.054*f*f),f*h*.5*(.933+.067*a*a),
 .019*sin(3*a+phase)*f*f+.01*cos(6*f)*a*a+front*fullness*(d*.5+fold*2.6)]
 }
 sheet(b,20,18,w,h,(u,v)=>point(u,v,1),m)
 sheet(b,20,18,w,h,(u,v)=>point(1-u,v,-1),m)
 let path=[]
 for(let j=0;j<4;j++)for(let i=0;i<10;i++){
 const t=i/10;path.push(point([t,1,1-t,0][j],[0,t,1,1-t][j],0))
 }
 cord(b,path,.0035,m)
 return b
}
// Roll the duvet over both mattress edges, then gather a separate throw across the foot.
function bedding(p,w,accent){
 const s=w/2,phase=rand()*tau
 const sweep=(u,v,throwLayer)=>{
 let t=(2*u-1)*(s+(throwLayer?.49:.34)),r=Math.abs(t)
 const z=throwLayer?.989-v*.57+.046*sin(t*3+.68)+.018*sin(t*9):1.218-v*1.69+.021*cos(t*6)
 let a=Math.max(0,r-s+.053),fall=Math.max(0,z-.94)
 let edge=clamp(a/.13,0,1),bend=clamp(fall/.14,0,1)
 let fold=.012*sin(11*t+z*4+phase)+.007*sin(23*t+z*8)+.004*sin(56*t-6*z+phase)
 let xx=Math.sign(t)*(r-a+(.12+(throwLayer?.035:0))*Math.tanh(10*a)+edge*(.018*sin(z*21)+.012*sin(z*44+phase)))
 let yy=.663-Math.max(0,a-.04)**1.25-Math.max(0,fall-.065)**1.22
 yy+=fold*(1-.68*edge)+.009*cos(15*z+3*t)+.005*sin(34*z-4*t)
 if(throwLayer)yy+=.037+.005*cos(v*43+t*2)
 else yy+=.038*Math.exp(-(((v-.901)*25)**2))
 return [xx,yy,z-fall+.14*Math.tanh(fall*8)+bend*fold]
 }
 for(let top of [false,true]){
 let m=(top?accent:cream).clone()
 m.onBeforeCompile=cream.onBeforeCompile;m.side=T.DoubleSide
 sheet(p,80,top?24:40,w+.75,top?.56:1.69,(u,v)=>sweep(u,v,top),m)
 const row=v=>Array.from({length:61},(_,i)=>sweep(i/60,v,top))
 cord(p,row(1),top?.005:.009,m,false)
 if(top){
 for(let v of [.08,.115,.879,.914])cord(p,row(v),.0028,sand,false)
 for(let side of [0,1])for(let i=0;i<38;i++){
 let [x,y,z]=sweep(side,(i+.5)/38,true)
 leg(p,x,y-.046-rand()*.034,z+rand()*.012,x,y,z,.0028,accent)
 }
 }
 }
}
function bed(x,z,angle,width,i,accent){
 let p=group(x,.015,z,angle,base),s=width/2
 shadow(x,z,width+.09,2.16,angle);block(x,z,width+.151,2.21,angle)
 rug(x+sin(angle)*.49,z+cos(angle)*.49,width+.88,1.84,i===4?sage:sand,angle)
 box(0,.108,0,width-.18,.131,1.845,espresso,.016,p)
 box(0,.235,0,width+.096,.222,2.065,walnut,.028,p)
 box(0,.611,-1.037,width+.21,1.09,.122,walnut,.035,p)
 for(let k=0;k<6;k++){
 let xx=(k-2.5)*(width+.158)/6
 box(xx,.753,-.943,(width+.158)/6-.009,.727,.118,sand,.041,p)
 }
 box(0,.445,0,width,.201,2.04,cream,.074,p)
 box(0,.551,.109,width+.039,.148,1.855,cream,.065,p)
 bedding(p,width,accent)
 for(let k of width>1.4?[-1,1]:[0]){
 cushion(p,k*s*.481,.854,-.696,s*.97,.516,.256,cream,-.418,k*-.045,k*.051)
 cushion(p,k*s*.39,.785,-.472,.447,.392,.239,k===1?checks:accent,-.426,k*-.139,k*.114)
 }
 if(width>1.4)cushion(p,.033,.749,-.289,.536,.269,.183,i===4?cognac:sand,-.435,.03,-.055)
 for(let k of [-1,1]){
 if(i===6&&k===-1)continue
 let xx=k*(s+.314)
 block(x+xx*cos(angle)-.742*sin(angle),z-xx*sin(angle)-.742*cos(angle),.49,.49,angle)
 box(xx,.268,-.742,.483,.482,.475,walnut,.024,p)
 for(let j of [0,1]){
 box(xx,.17+j*.181,-.494,.45,.172,.024,oak,.006,p)
 box(xx,.211+j*.181,-.472,.117,.009,.023,brass,.003,p)
 }
 box(xx,.525,-.742,.49,.032,.485,trav,.008,p)
 lamp(xx,.551,-.742,i,p)
 }
}
bed(13.16,7.18,-pi/2,1.83,4,navy);bed(1.23,7.59,pi/2,1.53,5,sage);bed(1.23,.99,pi/2,1.24,6,cognac)
closet(3.196,1.032,1.801,-pi/2);closet(1.144,5.989,2.1);closet(13.99,4.22,1.49,-pi/2);closet(12.77,4.69,1.891,pi)
television(3.317,7.522,-pi/2,1.499);television(10.74,7.33,pi/2,1.536)
for(let [x,z,a,w,id] of [[14.305,7.18,-pi/2,1.83,4],[.093,7.59,pi/2,1.53,5]]){
 const p=group(x,0,z,a,high),s=w/2
 box(0,1.407,.016,w+.292,2.797,.032,mat(0xb7aa99,marble),.005,p)
 for(let side of [-1,1]){
 box(side*(s+.478),1.403,.018,.65,2.79,.036,espresso,0,p)
 for(let j=0;j<14;j++)box(side*(s+.185+j*.045),1.406,.049,.034,2.783,.028,walnut,.004,p)
 box(side*(s+.15),1.399,.042,.013,2.762,.02,bulb(id),0,p)
 }
 art(0,1.814,.067,1.54,.791,0,p)
}
box(.428,.77,2.58,.688,.078,1.243,oak,.032);box(.387,.39,3.019,.585,.739,.331,walnut)
chair(1.064,2.513,-pi/2,sage)
books(.416,.813,2.16)
box(.525,.831,2.599,.324,.031,.435,steel,.014);box(.379,.963,2.599,.03,.286,.435,graphite,.014).rotation.z=.18
plant(.317,.82,3,.351);art(.119,1.68,2.498,.78,.62,pi/2)
const entryDoors=[]
function entryUnit(x,z,a,w,depth,n,shoe=false){
 block(x,z,w,depth+.04,a);shadow(x,z,w,depth,a)
 const width=w/n,ww=width-.009
 for(const [y,h,count,title] of shoe?[[0,1.1,4,'鞋柜']]:[[0,1.04,3,'杂物柜下层'],[1.04,1.51,4,'杂物柜上层']]){
 const body=group(x,y,z,a,y?high:base)
 box(0,h/2,-depth/2+.01,w,h,.02,walnut,0,body)
 for(let i=0;i<=n;i++)box((i-n/2)*width,h/2,-.02,.02,h,depth-.04,ash,0,body)
 for(let j=0;j<=count;j++)box(0,.014+(h-.028)*j/count,-.019,w,.024,depth-.038,oak,.003,body)
 for(let i=0;i<n;i++){
 const xx=(i-(n-1)/2)*width,s=i%2?-1:1
 for(let j=0;j<count;j++){
 const floor=.027+j*(h-.028)/count
 if(shoe){
 if(i+j===3)continue
 const leather=[espresso,cognac,cream,charcoal][(i+j)%4]
 for(const side of [-1,1]){
 const shoeX=xx+side*.081
 box(shoeX,floor+.014,0,.108,.025,.263,j%2?espresso:cream,.012,body)
 ball(shoeX,floor+.049,.011,.054,.044,.132,leather,body)
 ball(shoeX,floor+.076,-.062,.053,.057,.074,leather,body)
 ball(shoeX,floor+.118,-.068,.037,.016,.046,espresso,body)
 for(let k=0;k<3;k++)box(shoeX,floor+.10-k*.006,k*.016,.066,.005,.005,cream,0,body)
 }
 }else if((i+j)%3!==1){
 const fabric=[sage,cream,sand,charcoal][(i+j+Number(!!y))%4]
 box(xx,floor+.108,0,width-.073,.216,.289,fabric,.016,body)
 box(xx,floor+.224,0,width-.061,.031,.303,fabric,.006,body)
 box(xx,floor+.135,.146,.092,.034,.006,brass,.003,body)
 box(xx,floor+.135,.15,.075,.022,.003,cream,0,body)
 }else if(j%2===0){
 for(let k=0;k<3;k++)box(xx,floor+.027+k*.055,0,.29,.053,.276,k===1?sand:cream,.022,body)
 }
 }
 const p=group(x,y,z,a),pivot=group(xx-s*ww/2,0,depth/2-.002,0,p)
 const leaf=box(s*ww/2,h/2,0,ww,h-.012,.032,i%3===0?oak:ash,.005,pivot)
 const pull=y?.181:h-.181
 box(s*(ww-.05),pull,.045,.014,.268,.021,brass,.004,pivot)
 for(const sign of [-1,1]){
 box(s*(ww-.05),pull+sign*.105,.027,.014,.013,.035,brass,.002,pivot)
 box(s*.038,h/2+sign*(h/2-.10),-.025,.063,.047,.018,steel,.004,pivot)
 }
 const item=action(title+' '+String(i+1).padStart(2,'0'),p,'door',v=>pivot.rotation.y=-s*1.51*v)
 bindLeaf(item,leaf,ww,.043)
 item.section=title;item.upper=!!y;item.sourceY=y+pull
 item.take=entryDoors.length%2
 entryDoors.push(item)
 }
 }
}
entryUnit(3.896,.936,pi/2,1.573,.386,3,true)
entryUnit(5.696,1.68,-pi/2,3.12,.398,7)
rug(4.838,.598,1.247,.762,charcoal);vase(3.942,1.1,.64,.301)
box(3.94,.227,2.59,.459,.443,1.11,sand,.091)
art(3.685,1.66,2.59,.772,.858,pi/2)
closet(6.764,.303,1.409,0,.9,.407);vase(6.431,.902,.312);books(7.017,.902,.323)
const diningClock=group(6.772,1.729,.144,0,high)
ring(0,0,0,.297,.011,brass,diningClock).rotation.x=0
cyl(0,0,0,.288,.022,trav,diningClock,undefined,64).rotation.x=pi/2
for(let j=0;j<12;j++)box(.246*sin(j*pi/6),.246*cos(j*pi/6),.017,.008,.037,.008,espresso,0,diningClock).rotation.z=-j*pi/6
for(let [a,r] of [[1.05,.197],[-1.03,.146]])leg(diningClock,0,0,.028,r*sin(a),r*cos(a),.028,.008,black)
ball(0,0,.033,.018,.018,.012,brass,diningClock)

// Living and dining
// Timber feature wall
for(let i=0;i<32;i++)box(3.705,1.377,5.51+i*.097,.046,2.75,.075,walnut,.006,high)
box(3.743,1.362,7,.052,2.311,2.356,trav,.021,high)
for(let i of [-1,1])box(3.77,1.367,7+i*1.185,.026,2.29,.019,bulb(0),.006,high)
television(3.898,7.066,pi/2,2.609,true);closet(10.14,6.933,3.84,-pi/2,1.01,.41)
art(10.35,1.749,6.96,1.98,.954,-pi/2);plant(10.129,1.028,5.47,.68);books(10.119,1.02,8.22)
rug(6.004,7.042,2.938,3.461,sand)
const sofa=group(6.917,0,7.046,-pi/2,base)
shadow(6.917,7.046,1.017,2.574)
box(0,.212,0,2.539,.24,.964,walnut,.07,sofa)
box(0,.531,-.391,2.6,.716,.264,sand,.119,sofa)
for(let i=-1;i<=1;i++){
 box(i*.751,.414,.097,.743,.249,.771,cream,.094,sofa)
 cushion(sofa,i*.757,.748,-.198,.798,.613,.312,cream,-.224,.014*i,.026*i)
 const seam=[]
 for(let j=0;j<52;j++){
 const a=tau*j/52,round=v=>Math.sign(v)*Math.abs(v)**.23
 seam.push([i*.751+.355*round(cos(a)),.495,.097+.368*round(sin(a))])
 }
 cord(sofa,seam,.0042,sand)
}
for(let s of [-1,1]){
 box(s*1.226,.485,.064,.225,.499,.865,cream,.106,sofa)
 for(let j=0;j<2;j++){
 cushion(sofa,s*(.881-j*.365),.731,.043+j*.138,.456,.456,.215,j?(s<0?checks:cognac):navy,-.292,-s*.382,s*(.24-j*.58))
 }
 cyl(6.998,.25,7.046+s*1.598,.104,.487,brass,base,.164)
 cyl(6.998,.507,7.046+s*1.598,.278,.048,walnut)
 lamp(6.998,.531,7.046+s*1.598,0)
}
box(7.745,.417,7.041,.384,.819,1.97,espresso,.034)
for(let i=0;i<29;i++)box(7.943,.435,6.116+i*.066,.033,.765,.048,walnut,.008)
box(7.745,.836,7.041,.398,.055,2.001,oak,.018)
books(7.742,.863,7.595);vase(7.747,.863,6.438,.269)
chair(5.722,5.38,-.174,cream,1.338,true);chair(5.493,8.477,pi-.246,cognac,1.32,true);chair(9.37,8.41,-2.181,sage,1.359,true)
shadow(5.666,7.001,.759,1.37)
shadow(7.745,7.041,.382,1.968)
for(let z of [5.448,8.644])shadow(6.998,z,.326,.326)
box(5.666,.196,7.001,.534,.354,1.172,espresso,.069)
box(5.666,.406,7.001,.809,.103,1.446,stone,.045)
books(5.623,.462,6.679);plant(5.737,.46,7.312,.427)
plant(4.133,0,8.722,1.271);plant(9.572,0,5.326,1.014)
shadow(7.36,2.018,.992,2.01)
box(7.36,.737,2.018,.956,.076,1.93,walnut,.032)
box(7.36,.789,2.018,1.012,.056,1.989,trav,.024)
box(7.36,.819,2.018,.281,.004,1.96,sand)
box(6.056,1.387,1.704,.02,2.76,3.084,espresso,0,high)
for(let j=0;j<7;j++)box(6.075,1.388,.391+j*.436,.024,2.749,.432,walnut,.003,high)
art(6.117,1.63,1.681,1.634,.927,pi/2)
for(let s of [-1,1]){
 box(7.36,.37,2.018+s*.61,.649,.741,.135,espresso,.037)
 for(let j=-1;j<=1;j++){
 let z=2.018+j*.648,x=7.36+s*.298
 // Tuck the kitchen-side seats under the tabletop. Move their colliders and
 // shadows with them, leaving 18 cm of steering room for the walking disc.
 const seatOffset=s>0?.589:.754
 chair(7.36+s*seatOffset,z,-s*pi/2,j===0?sage:sand)
 cyl(x,.823,z,.191,.009,espresso)
 ring(x,.828,z,.178,.002,brass)
 lathe([[0,0],[.093,0],[.105,.006],[.128,.027],[.14,.032],[.14,.036],[.123,.033],[.09,.012],[0,.012]],porcelain,base,x,.83,z)
 ring(x,.866,z,.136,.0016,brass)
 lathe([[0,0],[.036,0],[.039,.007],[.061,.036],[.065,.056],[.061,.056],[.052,.034],[.031,.012],[0,.012]],porcelain,base,x,.845,z)
 for(let k=0;k<2;k++)box(x,.84,z+.157+k*.014,.215,.008,.007,brass,.003)
 const gx=x-s*.17
 lathe([[0,0],[.034,0],[.034,.005],[.005,.009],[.004,.076],[.037,.097],[.043,.126],[.035,.18],[.033,.18],[.041,.126],[.033,.098],[0,.084]],glass,base,gx,.818,z-.169)
 ring(gx,.998,z-.169,.034,.0012,steel)
 cyl(gx,.861,z-.169,.002,.078,steel)
 }
}
vase(7.36,.826,2.018,.315,base,graphite)
for(let i=-1;i<=1;i++){
 let z=2.018+i*.49
 cyl(7.36,2.365,z,.009,.925,black,inside)
 cyl(7.36,2.052,z,.038,.166,brass,inside)
 ring(7.36,1.955,z,.155,.009,brass,inside)
 ball(7.36,1.966,z,.149,.136,.149,bulb(1),inside)
 cyl(7.36,2.114,z,.047,.039,espresso,inside)
}
for(let s of [-1,1])chair(5.346+s*.693,10.019,-s*.64,sage,1.18,true)
cyl(5.346,.242,10.437,.076,.484,brass,base,.173);cyl(5.346,.488,10.437,.32,.044,oak);plant(5.346,.513,10.437,.278)
for(let [x,z,h] of [[9.839,10.485,1.361],[9.992,9.718,.73],[9.185,10.639,.849],[8.766,10.611,.462],[3.97,10.61,.83]])plant(x,0,z,h,base,trav)
function toilet(x,z,a){
 let p=group(x,.018,z,a,base);shadow(x,z,.411,.66,a);block(x,z,.422,.722,a)
 box(0,.456,-.234,.425,.829,.165,porcelain,.062,p)
 box(0,.209,.042,.353,.411,.496,porcelain,.131,p)
 ball(0,.419,.065,.204,.096,.294,porcelain,p)
 box(0,.486,.069,.394,.058,.562,porcelain,.029,p)
 cyl(0,.874,-.237,.039,.01,steel,p)
}
function vanity(x,z,a,w,n,depthScale=1){
 let p=group(x,0,z,a,base);shadow(x,z,w,.541*depthScale,a);block(x,z,w,.553*depthScale,a)
 p.scale.z=depthScale
 box(0,.465,0,w,.621,.511,walnut,.018,p)
 for(let j=0;j<n*2;j++){
 let sx=(j-(n*2-1)*.5)*w/(n*2)
 box(sx,.468,.259,w/(n*2)-.009,.594,.028,oak,.008,p)
 box(sx,.726,.286,w/(n*2)-.029,.013,.023,brass,.004,p)
 }
 box(0,.794,0,w+.015,.072,.548,stone,.019,p)
 for(let i=0;i<n;i++){
 let xx=(i-(n-1)/2)*w/n
 const basin=lathe([[0,0],[.156,0],[.181,.012],[.209,.041],[.242,.103],[.246,.123],[.244,.13],[.229,.13],[.224,.117],[.207,.082],[.177,.05],[.12,.033],[0,.026]],porcelain,p,xx,.833,.043,56)
 basin.scale.z=.704
 cyl(xx,.864,.043,.026,.008,steel,p)
 cyl(xx,.855,-.174,.026,.05,steel,p)
 tube([[xx,.83,-.174],[xx,1.072,-.174],[xx,1.076,-.052],[xx,1.042,-.042]],.016,steel,p)
 for(let j=0;j<2;j++){
 let sx=xx+.326+j*.084
 cyl(sx,.9,-.051,.032,.14,j?espresso:walnut,p);cyl(sx,.9,-.051,.033,.06,cream,p)
 cyl(sx,.991,-.051,.012,.049,brass,p)
 box(sx,1.018,-.038,.017,.013,.047,brass,.004,p)
 }
 for(let j=0;j<3;j++)box(xx-.341,.854+j*.057,.04,.146,.057,.266,j===1?sand:cream,.025,p)
 let g=group(x,1.662,z,a,high)
 g.scale.z=depthScale
 ring(xx,0,-.237,.351,.009,bulb(x>10?8:x>7?11:9),g).rotation.x=0
 let b=ring(xx,0,-.228,.323,.018,brass,g);b.rotation.x=0
 cyl(xx,0,-.231,.318,.02,mat(0xc9d8da,null,.058,.96),g).rotation.x=pi/2
 reflector(x+xx*cos(a)-.216*sin(a)*depthScale,1.662,z-xx*sin(a)-.216*cos(a)*depthScale,a,new T.CircleGeometry(.314,64))
 }
}
function shower(x,z,a){
 let p=group(x,0,z,a,base)
 block(x,z,.957,1.11,a)
 box(0,.045,0,.949,.077,1.11,stone,.016,p)
 box(.47,.98,0,.019,1.88,1.1,glass,0,p)
 box(.205,.98,.536,.55,1.88,.015,glass,0,p)
 for(let x of [-.071,.472])box(x,.986,.536,.023,1.9,.027,steel,0,p)
 cyl(-.121,1.55,-.47,.016,1.31,steel,p)
 box(-.121,2.188,-.29,.03,.032,.39,steel,.012,p);cyl(-.121,2.154,-.105,.137,.046,steel,p)
 box(-.121,1.021,-.442,.252,.066,.096,steel,.026,p)
 box(.47,1.917,0,.022,.022,1.096,graphite,0,p)
 box(.201,1.917,.536,.542,.022,.022,graphite,0,p)
 box(.015,1.034,.576,.019,.268,.028,steel,.008,p)
 for(let k of [-1,1])box(.015,1.034+k*.11,.556,.019,.019,.057,steel,.005,p)
 box(-.051,.09,-.29,.5,.013,.063,steel,.005,p)
 box(-.051,.097,-.29,.463,.004,.012,black,0,p)
}
toilet(.597,3.773,0);toilet(12.132,2.79,pi/2)
vanity(1.567,3.696,0,.947,1,.93);vanity(1.68,5.24,pi,1.023,1);vanity(14.029,2.174,-pi/2,2.038,2)
shower(.581,4.976,0);shower(12.289,1.656,0)
const tub=lathe([[0,0],[.79,0],[.85,.04],[.974,.42],[.996,.56],[.991,.592],[.974,.603],[.919,.603],[.903,.58],[.875,.422],[.768,.194],[.664,.132],[0,.123]],porcelain,base,13.227,.018,.571,72)
tub.scale.z=.439
cyl(12.809,.148,.571,.037,.009,steel)
tube([[14.166,0,.93],[14.166,.731,.93],[14.133,.816,.899],[13.939,.824,.787],[13.921,.776,.772]],.021,steel)
box(13.998,1.338,.105,.466,.046,.152,walnut,.009)
for(let i of [-1,0,1]){
 cyl(13.998+i*.115,1.442,.144,.039,.159,i?sage:espresso)
 cyl(13.998+i*.115,1.541,.144,.023,.033,brass)
}
vanity(7.815,-1.265,pi/2,.90,1,.79);plant(10.336,0,-1.331,.738)
const washer=group(11.169,0,-1.26,-pi/2,base)
box(0,.467,0,.793,.914,.779,porcelain,.05,washer)
for(const [r,z,m] of [[.292,.398,graphite],[.239,.421,steel],[.211,.445,0x263841]])cyl(0,.441,z,r,.042,m,washer).rotation.x=pi/2
box(.002,.792,.392,.633,.094,.02,black,.01,washer)
// Include the projecting drum door on the aisle side.
block(washer.position.x-.038,washer.position.z,.798,.86,washer.rotation.y)
box(11.289,.498,-.383,.643,.979,.609,ash,.013);box(11.289,1.002,-.383,.662,.061,.639,stone,.018)
plant(11.289,1.038,-.383,.417)

// Kitchen joinery
const fronts=mat(0x4c5c55,null,.438),enamel=mat(0xf5f1e7,null,.3),hob=mat(0x171e21,null,.16,.27)
const cabinets=[]
function cupboard(x,z,a,w,n,upper=false,sink=false,signs=[]){
 const h=upper?.822:.765,d=upper?.355:.607,y=upper?1.589:.085
 let par=upper?kTop:base,g=group(x,y,z,a,par)
 if(!upper){shadow(x,z,w,d,a);box(0,-.037,-.035,w,.09,d-.09,black,0,g)}
 box(0,h/2,-d/2,w,h,.028,espresso,0,g)
 for(let i=0;i<=n;i++){let ht=sink&&i>0&&i<n?h-.165:h;box((i-n/2)*w/n,ht/2,0,.026,ht,d,ash,0,g)}
 for(let yy of [0,h*.481,h])if(!sink||yy===0)box(0,yy,0,w,.024,d,ash,0,g)
 for(let i=0;i<n;i++){
 let xx=(i-(n-1)/2)*w/n,s=signs[i]||(i%2?-1:1),ww=w/n-.009
 for(let j of (sink?[0]:[0,1])){
 let yy=j*h*.481+.018
 if((i+j)%2===0){
 for(let k=0;k<5;k++)cyl(xx,yy+.017+k*.032,.033,.125,.032,porcelain,g,.083)
 }else for(let k=-1;k<=1;k++){
 cyl(xx+.106*k,yy+.082,.029,.043,.164,k?sage:cream,g)
 cyl(xx+.106*k,yy+.171,.029,.045,.019,walnut,g)
 }
 }
 let p=group(x,y,z,a,scene),hinge=group(xx-s*ww/2,0,d/2+.022,0,p)
 const leaf=box(s*ww/2,h/2,0,ww,h-.014,.039,upper?ash:fronts,.007,hinge)
 let pull=upper?.128:h-.143
 cyl(s*(ww-.057),pull,.058,.009,.191,brass,hinge)
 for(let k of [-1,1]){
 box(s*(ww-.057),pull+k*.071,.036,.014,.015,.041,brass,.005,hinge)
 box(s*.032,h/2+k*.246,-.032,.056,.041,.028,steel,.005,hinge)
 }
 const id=cabinets.filter(c=>c.upper===upper).length+1
 let it=action((upper?'吊柜 ':'地柜 ')+String(id).padStart(2,'0'),p,'door',v=>hinge.rotation.y=-s*1.49*v)
 bindLeaf(it,leaf,ww,.048)
 it.upper=upper;it.take=cabinets.length%2;cabinets.push(it)
 }
 if(upper)box(0,-.031,.105,w-.026,.026,.044,bulb(2),.006,g)
}
cupboard(9.978,.412,0,2.102,4,false,true)
cupboard(11.286,1.69,-pi/2,1.892,4)
cupboard(10.411,2.925,pi,1.109,2)
cupboard(9.171,.295,0,.487,1,true)
cupboard(11.187,.295,0,.672,2,true)
cupboard(11.442,.886,-pi/2,.768,2,true)
cupboard(11.442,2.568,-pi/2,.831,2,true)
box(11.311,.443,.404,.602,.874,.638,fronts)
box(11.311,.443,2.939,.602,.874,.654,fronts)
box(11.291,.884,1.995,.723,.076,2.533,stone,.012)
box(10.393,.884,2.93,1.112,.076,.663,stone,.01)
box(9.264,.884,.412,.732,.076,.69,stone,.008)
box(11.106,.884,.412,1.073,.076,.69,stone,.008)
for(let z of [.161,.664])box(10.1,.884,z,.94,.076,.191,stone,.005)
box(10.1,.72,.417,.946,.036,.402,mat(0x757f82,null,.36,.63))
for(let x of [9.65,10.1,10.55])box(x,.925,.417,.034,.018,.379,steel,.005)
for(let z of [.238,.591])box(10.1,.925,z,.944,.018,.029,steel,.005)
for(let x of [9.65,10.1,10.55])box(x,.813,.417,.033,.206,.404,steel,.012)
for(let z of [.238,.591])box(10.1,.813,z,.947,.206,.024,steel)
for(let x of [9.871,10.32]){cyl(x,.741,.427,.046,.012,graphite);ring(x,.747,.427,.039,.005,steel);cyl(x,.748,.427,.018,.006,steel)}
box(11.594,1.225,1.654,.044,.654,3.145,stone,.006)
box(11.32,1.705,1.718,.532,.159,.871,hob,.022,kTop)
box(11.388,2.096,1.718,.401,.686,.533,steel,.014,kTop)
box(11.051,1.64,1.718,.012,.009,.841,steel,0,kTop)
for(let i=-2;i<=2;i++){
 const z=1.718+i*.053
 cyl(11.052,1.701,z,.012,.006,graphite,kTop).rotation.z=pi/2
 cyl(11.047,1.701,z,.006,.006,i===0?bulb(2):steel,kTop).rotation.z=pi/2
}
for(let i=0;i<21;i++)box(11.442,1.624,1.398+i*.031,.191,.009,.015,steel,.002,kTop)
box(11.198,1.615,1.718,.161,.026,.683,bulb(2),.009,kTop)
for(let i=0;i<3;i++){
 cyl(11.383,.996,2.683+i*.181,.071,.161,enamel)
 cyl(11.383,1.087,2.683+i*.181,.073,.021,walnut)
}
box(10.466,.951,2.947,.566,.041,.351,oak,.018)
for(let i=0;i<5;i++){
 let x=10.308+i*.079,z=2.884+.127*(i%2)
 ball(x,1.023,z,.059,.056,.056,pick([0xef9637,0xad3422,0x95a342]))
 ball(x+.01,1.078,z,.023,.006,.021,0x496428)
}
plant(9.187,.926,.362,.424)
for(let [x,z,h,m] of [[9.434,.239,.16,espresso],[9.544,.236,.118,sage],[11.239,.917,.24,0x41402b],[11.433,.959,.22,espresso]]){
 cyl(x,.923+h*.5,z,.042,h,m)
 cyl(x,.922+h,z,.021,.041,m,base,.042)
 cyl(x,.96+h,z,.015,.05,brass)
 cyl(x,.917+h*.52,z,.0425,h*.48,cream)
 for(let i=0;i<3;i++)box(x,.914+h*.515+i*.009,z+.043,.035,.002,.002,graphite)
}
box(9.434,1.139,.26,.014,.015,.059,brass,.004)
box(11.45,.943,.401,.191,.042,.501,walnut,.014)
box(11.411,1.124,.541,.048,.426,.325,oak,.024).rotation.z=-.176
cyl(11.187,1.018,.47,.089,.198,porcelain)
for(let i=0;i<6;i++)leg(base,11.187,.957,.47,11.187+rand()*.178-.089,1.291+rand()*.085,.47+rand()*.126-.063,.012,walnut)
// Tap, falling stream and splash
const tap=group(10.276,.922,.172),water=group(10.276,0,.415)
cyl(0,.036,0,.046,.072,steel,tap)
tube([[0,.016,0],[0,.299,0],[0,.387,.061],[0,.398,.181],[0,.323,.243]],.022,steel,tap)
cyl(0,.313,.243,.026,.066,steel,tap)
const handle=group(.063,.109,0,0,tap)
cyl(0,.016,0,.016,.161,steel,handle)
leg(tap,0,.102,0,.064,.102,0,.026,steel)
const fluid=mat(0x89d5ea,null,.108,.42);fluid.transparent=true;fluid.opacity=.77
cyl(0,.978,0,.013,.46,fluid,water,.019)
ball(0,.755,0,.062,.009,.062,fluid,water)
cyl(0,.75,0,.118,.004,fluid,water)
cyl(.006,.978,.009,.005,.46,porcelain,water,.003)
const drops=Array.from({length:24},()=>ball(0,0,0,.006,.009,.006,fluid,water))
const ripples=[0,1,2].map(()=>ring(0,.751,0,.033,.002,fluid,water))
const tapZone=box(0,.212,.103,.134,.434,.291,graphite,0,tap)
tapZone.visible=false
const faucet=action('水龙头',tap,'tap',v=>{handle.rotation.x=-v*.93;water.visible=v>.2})
water.visible=false
box(11.222,.947,1.718,.537,.047,.947,hob,.018)
const burners=[1.493,1.943].map((z,i)=>{
 let p=group(11.261,.982,z),fire=group(11.261,1.023,z),knob=group(-.222,.018,0,0,p)
 cyl(0,0,0,.163,.027,graphite,p);cyl(0,.026,0,.086,.038,black,p)
 ring(0,.039,0,.146,.009,black,p);ring(0,.048,0,.084,.006,steel,p)
 for(let j=0;j<4;j++){
 let a=group(0,0,0,j*pi/2,p)
 box(0,.052,.13,.016,.084,.101,black,.005,a)
 }
 cyl(0,0,0,.031,.042,steel,knob);box(0,.024,.015,.005,.004,.024,black,0,knob)
 const blue=new T.MeshBasicMaterial({color:0x0084ff,toneMapped:false}),tip=new T.MeshBasicMaterial({color:0x87faff,toneMapped:false})
 for(let j=0;j<30;j++){
 let a=tau*j/30,g=group(.096*cos(a),0,.096*sin(a),-a,fire)
 cyl(0,.038,0,.001,.064+rand()*.027,blue,g,.012,7).rotation.z=-.19
 cyl(.006,.023,0,.001,.046,tip,g,.008,7)
 }
 merge(fire);fire.visible=false
 let glow=new T.PointLight(0x1c8fff,0,.54,1.6);// Keep light counts stable so ignition cannot recompile every lit material.
 glow.position.copy(fire.position);glow.position.y+=.123;scene.add(glow)
 let b=action(i?'右灶':'左灶',p,'gas',v=>{knob.rotation.y=v*1.6;fire.visible=v>.24;glow.intensity=.051*v})
 b.fire=fire;return b
})
// Refrigerator
const fridgeBody=group(9.385,0,2.914,pi),cold=mat(0xc9d2d0,null,.324,.574)
shadow(9.385,2.914,.849,.617)
box(0,1,-.281,.852,2,.068,cold,.016,fridgeBody)
for(let s of [-1,1])box(s*.403,1,0,.045,2,.633,cold,.012,fridgeBody)
for(let y of [.062,.542,.876,1.18,1.527,1.97])box(0,y,0,.797,.043,.601,enamel,.01,fridgeBody)
for(let j=0;j<3;j++)for(let i=-1;i<=1;i++){
 let y=.596+j*.321,x=i*.212
 if(j===0)for(let k=0;k<2;k++){
 let X=x+.093*k-.046,Z=.153-.113*k
 ball(X,y+.031,Z,.064,.062,.064,pick([0xec6f2a,0x9fbe48,0xe8a631,0xb83222]),fridgeBody)
 leg(fridgeBody,X,y+.088,Z,X+.014,y+.118,Z,.005,walnut)
 ball(X+.023,y+.106,Z,.024,.006,.012,0x455932,fridgeBody)
 }else {
 let m=[0x76522d,0xe7e4db,0x43584e][i+1]
 cyl(x,y+.068,.096,.053,.168,m,fridgeBody)
 cyl(x,y+.174,.096,.025,.047,m,fridgeBody,.053)
 cyl(x,y+.211,.096,.023,.037,m,fridgeBody)
 cyl(x,y+.232,.096,.026,.016,brass,fridgeBody)
 cyl(x,y+.066,.096,.054,.089,i?cream:sage,fridgeBody)
 for(let l=0;l<3;l++)box(x,y+.042+l*.018,.151,.036+l*.009,.005,.003,i?espresso:cream,0,fridgeBody)
 }
}
box(0,.295,.038,.729,.397,.446,enamel,.026,fridgeBody)
box(0,.421,.268,.526,.043,.019,steel,.009,fridgeBody)
for(let i=-2;i<=2;i++){
 let x=i*.128
 cyl(x,1.677,.115,.05,.242,i%2?0x996839:0x7e9283,fridgeBody)
 for(let y of [1.561,1.796])ring(x,y,.115,.046,.004,steel,fridgeBody)
 ring(x,1.694,.115,.05,.004,cream,fridgeBody)
 cyl(x,1.799,.115,.044,.003,steel,fridgeBody)
}
let fridgeDoor=group(.424,0,.349,0,fridgeBody)
const coldLeaf=box(-.426,1,0,.849,1.995,.088,cold,.034,fridgeDoor)
box(-.782,1.165,.08,.032,.736,.047,graphite,.014,fridgeDoor)
box(-.426,.55,.044,.821,.015,.008,black,0,fridgeDoor)
box(-.593,1.54,.044,.115,.225,.009,black,.004,fridgeDoor)
for(let i=0;i<3;i++)box(-.591,1.598-i*.034,.052,.056,.007,.004,0xb4e2ea,0,fridgeDoor)
for(let y of [.331,.76,1.366])box(-.412,y,-.092,.681,.123,.111,enamel,.019,fridgeDoor)
const coolLight=new T.PointLight(0xe0f6ff,0,1.47)
coolLight.position.set(0,1.78,.134);fridgeBody.add(coolLight)
const fridge=action('冰箱门',fridgeBody,'fridge',v=>{fridgeDoor.rotation.y=1.712*v;coolLight.intensity=v*.587})
bindLeaf(fridge,coldLeaf,.849,.126)
const devices=[faucet,...burners,fridge]
await loading(4,'正在合并模型与建立碰撞区域')
for(let root of [base,high,inside,cut,kTop])merge(root)
const ground=new T.Mesh(new T.PlaneGeometry(160,160),new T.ShadowMaterial({opacity:.117}))
ground.rotation.x=-pi/2;ground.position.y=-.28
ground.material.depthWrite=false;ground.renderOrder=-2;scene.add(ground)
const under=canvas(1024);under.clearRect(0,0,1024,1024)
for(let [x,z,w,d] of [[7.2,4.65,14.4,9.3],[9.6,-.93,4.2,1.8],[7.01,10.2,6.83,1.8],[1.715,9.5,2.11,.8],[12.7,9.5,2.11,.8]]){
 paint(under,x,z,w,d,.256,'#39200769');paint(under,x,z,w,d,.065,'#281d1270')
}
let shade=new T.Mesh(new T.PlaneGeometry(16,16),new T.MeshBasicMaterial({map:tex(under,0),transparent:true,depthWrite:false}))
shade.renderOrder=-1;shade.position.set(7.2,-.25,5);shade.rotation.x=-pi/2;scene.add(shade)

const paths={
tag:'M3 3h9l9 9-9 9-9-9zM8 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3',
music:'M9 18V6l11-2v12M9 9l11-2M9 18a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0M20 16a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0',
graphics:'M3 4h18v13H3ZM8 21h8m-4-4v4M6 13l4-5 3 3 2-2 3 4',
play:'M6 4l13 8-13 8z',pause:'M8 5v14M16 5v14',
sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
moon:'M21 14A9.4 9.4 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z',
volume:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
full:'M3 9V4q0-1 1-1h5m6 0h5q1 0 1 1v5m0 6v5q0 1-1 1h-5m-6 0H4q-1 0-1-1v-5',close:'M6 6l12 12M6 18 18 6',
sliders:'M4 7h4m4 0h8M4 17h9m4 0h3M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m5 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
side:'M3 5q0-1 1-1h16q1 0 1 1v14q0 1-1 1H4q-1 0-1-1ZM15 4v16M8 9l3 3-3 3',
cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10',
plan:'M3 3h18v18H3zM3 13h6m4 0h8M12 3v6m-2 12v-4',
walk:'M15 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 13l2-4 5-1 4 5 4 1m-8-6-2 6 5 3 1 5m-6-8-2 5-4 2',
image:'M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 6M11 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
minus:'M5 12h14',plus:'M5 12h14M12 5v14',reset:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
sofa:'M5 11V8q0-3 3-3h8q3 0 3 3v3M2 13a2.5 2.5 0 0 1 5 0v1h10v-1a2.5 2.5 0 0 1 5 0v3q0 2-2 2H4q-2 0-2-2zM5 18v2m14-2v2',
dining:'M4 3v6q0 3 3 3t3-3V3M7 3v18m12 0V3q-5 2-4 11h4',
kitchen:'M5 12a4 4 0 1 1 2-8q5-5 10 0a4 4 0 1 1 2 8v8H5zM5 16h14',
entry:'M3 21h18M6 21V4h12v17M14 12v1',
bed:'M3 19V7a2 2 0 0 1 2-2h14q2 0 2 2v12M3 16h18M3 12h18M6 12V9h5v3m2 0V9h5v3',
book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
shirt:'M9 3 3 6l-2 6 5 1v8h12v-8l5-1-2-6-6-3q-3 5-6 0z',
bath:'M2 12h20l-1 4q-1 3-4 3H7q-3 0-4-3zM5 12V6q1-5 5-2l1 1M6 19l-1 2m13-2 1 2',
plant:'M12 15q-1-11 9-12 1 9-9 10 0-7-9-7 0 8 9 8M6 15h12l-2 6H8z',
wash:'M4 3h16v18H4zM4 7h16M8 5h1m8 9a5 5 0 1 1-10 0 5 5 0 1 1 10 0M7 14q3-2 5 0t5 0',
tap:'M3 11h8V8h6v3q5 0 5 5v1h-5v-2H3m0-6v8m11-9V5m-4 0h8m1 15v1',
gas:'M12 2q1 6-3 9L7 7Q0 16 9 21q-2-4 3-7 4 3 3 7Q26 14 12 2z',
fridge:'M5 4q0-2 2-2h10q2 0 2 2v17H5ZM5 10h14M8 6v2m0 5v3',
arr:'M9 6l6 6-6 6',mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6M7 10h6m-3-3v6',
move:'M2 12h20M12 2v20M5 9l-3 3 3 3m14-6 3 3-3 3M9 5l3-3 3 3M9 19l3 3 3-3'}
const icon=id=>'<svg aria-hidden="true" class="'+id+'" viewBox="0 0 24 24"><path d="'+paths[id]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)))
let sound,mute=false,travel=0,leftFoot=false
function initAudio(){
 if(!window.AudioContext)return
 if(!sound){
 sound=new ApartmentAudio(devices,rooms,passages,soundWalls)
 sound.listen(mode==='walk',pose)
 sound.mix(mute)
 }
 sound.resume()
}
window.addEventListener('pointerdown',initAudio,{passive:true})
window.addEventListener('keydown',initAudio)
function motionRate(it){return it.leaves?(it.kind==='passage'?1.53/it.max:2.09):5.88}
function fx(it){
 if(it.leaves)sound?.listen(mode==='walk',pose)
 sound?.effect(it,it.leaves?Math.abs(destination(it)-it.v)/motionRate(it):undefined,it.v===0)
 sound?.mix(mute)
}
function footsteps(distance,x,z,yaw){
 travel+=distance
 if(travel<.635)return
 travel%=.635
 const wood=(x<3.6&&(z<3.34||z>5.62||z>4.83&&x>2.28))||x>10.44&&z>3.35
 sound?.foot(x,z,yaw,wood,leftFoot=!leftFoot)
}
$('sound').onclick=()=>{
 mute=!mute;sound?.mix(mute||tour?.paused)
 $('sound').innerHTML=icon(mute?'mute':'volume')
 $('sound').title=tr(mute?'开启音效':'关闭音效')
 if(!mute&&!tour)sound?.tone(578,868,.165,.063)
}
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('此浏览器暂不支持全屏')}}
let timer
function toast(text){
 $('toast').textContent=tr(text);$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,1750)
}

// View and input
const compact=matchMedia('(max-width:820px),(max-height:570px)')
let doorTab=false,night=false,kitchen=false,mode='home',room=0,angle=0,collapsed=compact.matches,dirty=true
const roomLabels=createRoomLabels(rooms,icon,()=>{dirty=true})
const exterior=[photo('day'),photo('night')]
// Use the skyline band on both facades.
const skyline=new T.Mesh(new T.CylinderGeometry(45,45,104,128,1,true),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{viewMap:{value:exterior[0]},dusk:{value:0}},
 vertexShader:`varying vec2 st;
 void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 st;uniform sampler2D viewMap;uniform float dusk;
 void main(){
 float az=abs(fract(st.x+.25)-.5);
 vec2 dayUV=vec2(.69+(az-.25)*.72,.495+.105*tanh((st.y-.48)*4.2));
 vec2 nightUV=vec2(.546+(az-.25)*1.1,.553+.151*tanh((st.y-.5)*3.5));
 vec3 outdoor=texture2D(viewMap,mix(dayUV,nightUV,dusk)).rgb;
 vec3 col=mix(outdoor*1.38+vec3(.096,.13,.154),outdoor*.68+vec3(.003,.008,.023),dusk);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`
}))
skyline.position.set(7,1.5,4);scene.add(skyline)
function environment(dark){
 night=dark
 skyline.material.uniforms.viewMap.value=exterior[+dark];skyline.material.uniforms.dusk.value=+dark
 document.body.classList.toggle('night',dark);$('night').classList.toggle('active',dark);$('day').classList.toggle('active',!dark)
  configureLight()
}
function configureLight(){
 const walk=mode==='walk'
 sun.position.set(walk?11.1:1,walk?5.25:15,walk?18.8:14)
 sun.color.set(night?0x9bb6ec:0xffebcd)
 sun.intensity=night?(walk?.18:.3):(walk?6.27:1.934)
 sky.color.set(night?0x859dcc:0xe8eefc)
 sky.intensity=night?.185:(walk?.483:.75)
 scene.environmentIntensity=night?.077:(walk?.25:.366)
 lampPower.value=night?1.42:walk?.65:.46
 daylightPower.value=night?.062:walk?1.29:.28
 indoor.value=+walk
 renderer.shadowMap.needsUpdate=dirty=true
}
$('day').onclick=()=>environment(false);$('night').onclick=()=>environment(true)
let W,Ht,vw,split=0,pose={},goal={},smooth=false,last=performance.now()
function locked(){return document.pointerLockElement===view}
let normalFov=53
function walkFov(base){
 // Fit the unzoomed lens to the viewport, then apply the user's focal-length change.
 const aspect=vw/Ht,rad=pi/360
 const vertical=(normalFov+10*Math.max(0,1-aspect))*rad
 const fitted=Math.min(Math.tan(vertical),Math.tan((tour?94:84)*rad)/aspect)
 const zoomed=fitted*Math.tan(base*rad)/Math.tan(normalFov*rad)
 return Math.atan(Math.min(zoomed,Math.tan(96*rad)/aspect))/rad
}
function layout(refit=true){
 W=innerWidth;Ht=innerHeight
 roomLabels.resize()
 // A tall phone would crop both ends of a kitchen close-up. Compose a wide shot within the player.
 const upright=tour&&W<Ht
 if(upright)Ht=Math.round(W*.71)
 renderer.setPixelRatio(Math.min(devicePixelRatio,upright?2.5:1.75,Math.sqrt(3200000/(W*Ht))));renderer.setSize(W,Ht,false)
 split=(collapsed||compact.matches)?0:$('panel').getBoundingClientRect().width+parseFloat(getComputedStyle(document.body).getPropertyValue('--pad'))||0
 if(!collapsed&&!compact.matches)split=W-$('panel').getBoundingClientRect().left
 if(locked()||tour)split=0
 vw=W-split;camera.aspect=W/Ht
 if(refit&&mode!=='walk')overview(mode)
 dirty=true
}
function displayMode(){
 const walk=mode==='walk'
 $('tip').hidden=true
 high.visible=inside.visible=skyline.visible=walk;cut.visible=!walk
 for(let it of passages){it.o.scale.y=walk?1:it.sliding?.424:.324;it.o.position.y=!walk&&it.sliding?.017:0;it.boundsDirty=true}
 configureLight()
 kTop.visible=walk||kitchen&&mode!=='plan'
 for(let c of cabinets)if(c.upper)c.o.visible=kTop.visible
 for(let c of entryDoors)if(c.upper)c.o.visible=walk
 ground.visible=shade.visible=!walk
 document.body.classList.toggle('walk',walk)
 for(let id of ['home','walk','plan'])$(id).classList.toggle('active',mode===id)
 renderHints()
 renderer.shadowMap.needsUpdate=true;dirty=true
}
function renderHints(){
 const walk=mode==='walk'
 $('hints').innerHTML=(compact.matches?(walk?[['mouse','拖动环视'],['move','轻点前进']]:[['mouse',mode==='plan'?'拖动平移':'拖动旋转'],['zoom','双指缩放']]):walk?[['mouse','拖动环视'],['move','WASD 移动'],['zoom','滚轮变焦']]:[['mouse',mode==='plan'?'拖动平移':'拖动旋转'],['zoom','滚轮缩放'],['move',mode==='plan'?'点击进入房间':'右键平移']]).map(([id,t])=>'<span>'+icon(id)+tr(t)+'</span>').join('')
}
const motion=new PointerMotion()
function steer(event,key,value){
 motion.move(key,event.timeStamp,value,goal,pose)
}
function setPose(v,instant=false){
 motion.reset()
 if(instant||pose.x===undefined){pose={...v};smooth=false}else smooth=true
 goal={...v};dirty=true
}
function overview(id='home'){
 if(locked())document.exitPointerLock()
 const plan=id==='plan',prev=mode
 mode=id
 let fov=plan?4.5:23,pitch=plan?pi/2-.0001:1.033,yaw=plan?0:-.225
 const radius=Math.max((plan?13.85:13.22)*Ht/Math.max(220,Ht-(compact.matches?142:134)),(plan?15.8:17.85)*Ht/vw)/(2*Math.tan(fov*pi/360))
 setPose({x:7.24,y:.28,z:4.94,pitch,yaw,fov,r:radius},prev==='walk'||prev!==id)
 displayMode();panel()
}
function enter(i,side=0){
 room=i;angle=side;travel=.419
 const r=rooms[i]
 let {cx:x,cz:z,tx,tz}=r,y=1.58,pitch=.164,fov=53
 if(i===2){
 ;[x,z,tx,tz,y,pitch,fov]=[
 [9.08,2.323,10.506,.819,1.57,.239,60],
 [9.937,1.74,10.186,.268,1.661,.544,54],
 [9.425,1.723,11.388,1.7,1.544,.32,53],
 [10.036,.988,9.74,2.912,1.392,.174,60]][side]
 }
 if([7,8,9,10,11].includes(i))fov=57
 const safe=space.spawn(x,z,(X,Z)=>Math.abs(X-r.x)<r.w/2&&Math.abs(Z-r.z)<r.d/2)
 if(!safe){toast('当前位置没有足够空间');return}
 x=safe.x;z=safe.z
 const yaw=Math.atan2(tx-x,z-tz)
 normalFov=fov
 setPose({x,y,z,yaw,pitch,fov,r:0},true);mode='walk'
 if(compact.matches&&!collapsed)collapse(true)
 displayMode();panel()
}
function reset(){mode==='walk'?enter(room,angle):overview(mode)}
function collapse(v){
 collapsed=v;$('panel').hidden=v;$('expand').hidden=!v;document.body.classList.toggle('collapsed',v);layout(false)
 if(mode!=='walk'&&goal.r>14)overview(mode)
}
const stopName=i=>control(['closed','half','open'][i])
const isDoor=it=>it.kind==='door'||it.kind==='fridge'
function nextStop(it){
 if(it.level===0)return 1
 if(it.level===it.max)return it.max-1
 return it.opening?2:0
}
function instruction(it){
 if(it.kind==='passage'){
   const next=nextStop(it)
   if(next===1&&it.level===2)return control('halfClose')
   return control(['closeDoor','halfDoor','openDoor'][next])
 }
 if(isDoor(it))return control(it.on?'closeItem':'openItem')
 return it.on?control('turnOff'):tr('开启')
}
function statusName(it){
 if(it.kind==='passage')return stopName(it.level)
 if(isDoor(it))return control(it.on?'opened':'shut')
 return tr(it.on?'已开启':'已关闭')
}
function destination(it){return it.kind==='passage'?it.level/it.max:+it.on}
function toggle(it,value=!it.on,quiet=false){
 if(it.kind==='passage'){
 const next=nextStop(it)
 it.opening=next>it.level
 it.level=next;value=next>0
 }
 it.on=value;it.blocked=false;dirty=true
 if(it.leaves)it.quiet=quiet
 if(!quiet){fx(it);panel();toast(itemName(it.label)+' · '+statusName(it))}
}
const sw=(it,i)=>'<button role="switch" aria-label="'+itemName(it.name||it.label)+'" aria-checked="'+it.on+'" data-toggle="'+i+'" class="switch '+(it.on?'on':'')+'"></button>'
function panel(){
 let c=$('content'),sy=c.scrollTop
 $('lights').classList.toggle('active',!kitchen&&!doorTab);$('kitchen').classList.toggle('active',kitchen&&!doorTab)
 $('passages').classList.toggle('active',doorTab)
 if(doorTab){
 c.innerHTML='<div class="sub"><span>'+tr('点击门扇或下方按钮逐档开合')+'</span></div>'+passages.map((d,i)=>{
   const name=tr(d.label),state=stopName(d.level),action=instruction(d)
   return '<div class="row"><button class="rname" data-passage="'+i+'">'+icon('entry')+name+'</button><button class="doorState '+(d.on?'on':'')+'" data-toggle="'+i+'" data-level="'+d.level+'" aria-checked="'+d.on+'" role="switch" title="'+tr('点击{action}',{action})+'" aria-label="'+tr('{name}，当前{state}，点击{action}',{name,state,action})+'">'+state+(nextStop(d)>d.level?' ›':' ‹')+'</button></div>'
 }).join('')
 c.innerHTML+='<div class="sub" style="border-top:1px solid var(--line);padding-top:12px;margin-top:8px"><span>'+tr('玄关柜门')+'</span><button data-foyer>'+tr('前往玄关 ›')+'</button></div>'+
 ['鞋柜','杂物柜下层','杂物柜上层'].map(section=>'<div class="label">'+tr(section)+'</div><div class="grid">'+entryDoors.map((it,i)=>it.section===section?'<button data-entry="'+i+'" class="'+(it.on?'on':'')+'" aria-pressed="'+it.on+'" aria-label="'+itemName(it.label)+'">'+it.label.slice(-2)+'</button>':'').join('')+'</div>').join('')
 c.scrollTop=sy;return
 }
 if(!kitchen){
 let n=rooms.filter(r=>r.on).length
 c.innerHTML='<div class="sub"><span>'+tr('已开启')+' &nbsp;<b>'+n+'</b> / 12</span><div><button data-all="1">'+control('lightsOn')+'</button><button data-all="0">'+control('lightsOff')+'</button></div></div>'+rooms.map((r,i)=>'<div class="row"><button class="rname '+(mode==='walk'&&room===i?'selected':'')+'" title="'+tr('进入{room}',{room:tr(r.name)})+'" data-room="'+i+'">'+icon(r.icon)+tr(r.name)+icon('arr')+'</button>'+sw(r,i)+'</div>').join('')
 }else{
 let n=cabinets.filter(b=>b.on).length
 c.innerHTML='<div class="label">'+tr('厨房视角')+'</div><div class="kviews">'+['全景','水槽','灶台','冰箱'].map((t,i)=>'<button data-view="'+i+'" class="item '+(mode==='walk'&&room===2&&angle===i?'active':'')+'">'+tr(t)+'</button>').join('')+'</div>'+
 devices.map((d,i)=>'<div class="row"><button class="rname" data-device="'+i+'">'+icon(d.kind)+tr(d.label)+'</button>'+sw(d,i)+'</div>').join('')+
 '<div class="sub" style="border-top:1px solid var(--line);margin-top:12px;padding:11px 0"><span>'+tr('橱柜')+' &nbsp;<b>'+n+'</b> / '+cabinets.length+'</span><div><button data-all="1">'+control('openAll')+'</button><button data-all="0">'+control('closeAll')+'</button></div></div>'+
 [false,true].map(up=>'<div class="label">'+tr(up?'吊柜':'地柜')+'</div><div class="grid">'+cabinets.map((it,i)=>it.upper===up?'<button aria-label="'+itemName(it.label)+'" aria-pressed="'+it.on+'" data-door="'+i+'" class="'+(it.on?'on':'')+'">'+it.label.slice(-2)+'</button>':'').join('')+'</div>').join('')
 }
 c.scrollTop=sy
}
$('content').onclick=e=>{
 let b=e.target.closest('button');if(!b)return
 let d=b.dataset
 if(doorTab){
 if('foyer' in d){enter(3);return}
 if('entry' in d){toggle(entryDoors[+d.entry]);return}
 toggle(passages[+(d.passage??d.toggle)]);return
 }
 if('room' in d){kitchen=+d.room===2;enter(+d.room);return}
 if('view' in d){enter(2,+d.view);return}
 if('device' in d){let i=+d.device;enter(2,[1,2,2,3][i]);toggle(devices[i]);return}
 if('door' in d){
 let i=+d.door,side=i<4||i>=10&&i<13?1:i===8||i===9?3:2
 enter(2,side)
 let center=i<4?9.19+i*.525:i<8?.98+(i-4)*.473:i<10?10.69-(i-8)*.55:[9.17,11.02,11.36,.694,1.078,2.36,2.78][i-10]
 motion.reset()
 if(side===1)goal.yaw=Math.atan2(center-goal.x,goal.z-.73)
 else if(side===2)goal.yaw=Math.atan2(10.95-goal.x,goal.z-center)
 else goal.yaw=Math.atan2(center-goal.x,goal.z-2.59)
 goal.pitch=i>=10?-.281:.529;goal.fov=54;smooth=true
 toggle(cabinets[i]);return
 }
 if('all' in d){
 let on=d.all==='1'
 if(kitchen){
   // One moving leaf represents the batch, including the final impact.
   const first=cabinets.find(it=>it.on!==on)
   cabinets.forEach(it=>toggle(it,on,true))
   if(first){first.quiet=false;fx(first)}
 }
 else {rooms.forEach(r=>r.on=on);fx(rooms[0]);updateMap()}
 }else if('toggle' in d){
 if(kitchen){let i=+d.toggle,side=[1,2,2,3][i];if(room!==2||mode!=='walk'||angle!==side&&(angle!==0||i===3))enter(2,side);toggle(devices[i]);return}
 let r=rooms[+d.toggle];r.on=!r.on;fx(r);updateMap()
 }
 panel();dirty=true
}
$('passages').onclick=()=>{doorTab=true;panel()}
$('kitchen').onclick=()=>{doorTab=false;kitchen=true;enter(2)}
$('lights').onclick=()=>{doorTab=false;kitchen=false;displayMode();panel()}
$('hide').onclick=()=>collapse(true);$('expand').onclick=()=>collapse(false)
$('home').onclick=()=>{doorTab=false;kitchen=false;overview()}
$('plan').onclick=()=>{doorTab=false;kitchen=false;overview('plan')}
$('walk').onclick=()=>{
 if(mode!=='walk')enter(kitchen?2:0)
}
$('resume').onclick=()=>captureMouse()
$('reset').onclick=reset
$('ref').onclick=()=>{$('overlay').hidden=false;$('overlay').classList.remove('zoom')}
$('overlay').onclick=e=>{if(e.target===$('blueprint'))$('overlay').classList.toggle('zoom');else $('overlay').hidden=true}
const view=$('view'),keys={},pointers=new Map(),ray=new T.Raycaster()
let drag=null,pinch=0
function clearInput(){
 drag=null;pointers.clear()
 for(const k in keys)keys[k]=false
}
function captureMouse(){
 if(mode!=='walk'||locked()||!matchMedia('(pointer:fine)').matches)return
 const fallback=()=>toast('鼠标未锁定，可拖动环视，点击「锁定鼠标」重试')
 if(!view.requestPointerLock){fallback();return}
 try{
 view.focus({preventScroll:true})
 view.requestPointerLock()?.catch(fallback)
 }catch{fallback()}
}
document.addEventListener('pointerlockchange',()=>{
 clearInput()
 if(locked()&&mode!=='walk'){document.exitPointerLock();return}
 document.body.classList.toggle('locked',locked())
 $('aimText').textContent=''
 $('tip').hidden=true
 layout(false)
})
document.addEventListener('pointerlockerror',()=>toast('未能锁定鼠标，可继续拖动环视'))
document.addEventListener('mousemove',e=>{
 if(!locked()||mode!=='walk')return
 const scale=.00248*walkFov(goal.fov)/53
 steer(e,'yaw',goal.yaw+e.movementX*scale)
 steer(e,'pitch',clamp(goal.pitch+e.movementY*scale,-1.45,1.45))
 smooth=dirty=true
})
function useCenter(){
 const it=hit(W/2,Ht/2)
 if(it)toggle(it)
}
document.addEventListener('mousedown',e=>{
 if(locked()&&e.button===0)useCenter()
})
function zoom(s){
 if(mode==='walk')goal.fov=clamp(goal.fov*s,27,68)
 else goal.r=clamp(goal.r*s,3.4/Math.tan(goal.fov*pi/360)*.5,155/Math.tan(goal.fov*pi/360)*.62)
 smooth=dirty=true
}
$('plus').onclick=()=>zoom(.816);$('minus').onclick=()=>zoom(1.226)
view.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-160,160)*.00123))}
view.oncontextmenu=e=>e.preventDefault()
function hit(x,y){
 ray.setFromCamera(new T.Vector2(x/W*2-1,1-y/Ht*2),camera)
 const hits=ray.intersectObjects(targets.filter(q=>{
 if(!q.visible)return false
 const it=q.userData.action
 if(!it.bounds||it.boundsDirty){
 ;(it.bounds??=new T.Box3()).setFromObject(q)
 it.boundsDirty=false
 }
 return ray.ray.intersectsBox(it.bounds)
 }),true)
 if(!hits.length)return
 let o=hits[0].object;while(o&&!o.userData.action)o=o.parent
 if(!o)return
 if(mode==='walk'){
 // A closed door or a wall must hide the switch or handle behind it.
 const dist=hits[0].distance
 if(dist>(o.userData.action.kind==='passage'?5.2:3.55))return
 ray.far=dist-.018
 const occluded=blockers.blocks(ray)
 ray.far=Infinity
 if(occluded)return
 }
 return o.userData.action
}
const plane=new T.Plane(new V(0,1,0),0)
function locate(x,y){
 ray.setFromCamera(new T.Vector2(x/W*2-1,1-y/Ht*2),camera)
 let q=ray.ray.intersectPlane(plane,new V())
 if(!q)return -1
 return rooms.findIndex(r=>Math.abs(q.x-r.x)<=r.w*.5&&Math.abs(q.z-r.z)<=r.d*.5)
}
function hover(e){
 if(e.pointerType==='touch')return
 let it=hit(e.clientX,e.clientY),i=mode==='walk'?-1:locate(e.clientX,e.clientY)
 let title=it?itemName(it.label)+' · '+instruction(it):i>=0?tr('进入{room}',{room:tr(rooms[i].name)}):''
 let tip=$('tip');tip.hidden=!title;view.style.cursor=title?'pointer':'grab'
 tip.style.left=clamp(e.clientX,68,W-68)+'px';tip.style.top=e.clientY-44+'px';if(tip.textContent!==title)tip.textContent=title
}
function distance(){let [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
view.onpointerdown=e=>{
 if(locked())return
 view.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 drag={x:e.clientX,y:e.clientY,pan:e.button!==0||e.shiftKey,dist:0}
 if(pointers.size>1){pinch=distance();drag.dist=20}
 $('tip').hidden=true
}
let pendingHover=null
function trackHover(e){
 if(!pendingHover)requestAnimationFrame(()=>{
 const pointer=pendingHover;pendingHover=null
 if(!drag&&!locked()&&view.matches(':hover'))hover(pointer)
 })
 pendingHover=e
}
view.onpointermove=e=>{
 if(locked())return
 if(!drag||!pointers.has(e.pointerId)){trackHover(e);return}
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(pointers.size>1){let d=distance();if(d>4&&pinch>4)zoom(pinch/d);pinch=d;return}
 const samples=e.getCoalescedEvents?.()
 if(samples?.length)for(const sample of samples)dragTo(sample)
 else dragTo(e)
}
function dragTo(e){
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y
 drag.dist+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY
 if(mode==='walk'){
 steer(e,'yaw',goal.yaw+dx*(e.pointerType==='mouse'?.0036:-.0036))
 steer(e,'pitch',clamp(goal.pitch+dy*.0043,-1.34,1.45))
 }else if(drag.pan||mode==='plan'){
 let f=goal.r*2*Math.tan(goal.fov*pi/360)/Ht
 steer(e,'x',goal.x-f*(dx*cos(goal.yaw)-dy*sin(goal.yaw)))
 steer(e,'z',goal.z-f*(dy*cos(goal.yaw)+dx*sin(goal.yaw)))
 }else{
 steer(e,'yaw',goal.yaw-dx*.006)
 steer(e,'pitch',clamp(goal.pitch+dy*.005,.265,1.569))
 }
 smooth=dirty=true
}
view.onpointerup=e=>{
 if(locked())return
 pointers.delete(e.pointerId)
 if(drag&&drag.dist<5&&!drag.pan){
 let it=hit(e.clientX,e.clientY)
 if(it)toggle(it)
 else if(mode!=='walk'){let i=locate(e.clientX,e.clientY);if(i>=0){doorTab=false;kitchen=i===2;enter(i)}}
 else if(e.pointerType==='touch')step(.32,0)
 else if(e.pointerType==='mouse')captureMouse()
 }
 drag=null;pointers.clear()
}
view.onpointercancel=()=>{drag=null;pointers.clear()};view.onpointerleave=()=>$('tip').hidden=true
window.onkeydown=e=>{
 if(!$('loading').hidden||$('displaySettings').open)return
 if(tour){
   if(e.code==='Escape'&&!e.repeat){
     if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
     else exitDemo()
   }
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)pauseDemo()}
   return
 }
 if(e.code==='Escape'){
 if(locked())document.exitPointerLock()
 else if(!$('overlay').hidden)$('overlay').hidden=true
 clearInput();return
 }
 if(!$('overlay').hidden)return
 if(locked()&&e.code==='KeyE'&&!e.repeat)useCenter()
 keys[e.code]=true
}
window.onkeyup=e=>keys[e.code]=false
window.onblur=clearInput
document.addEventListener('visibilitychange',clearInput)
// Fixed furniture not created by the reusable furniture builders.
for(const bounds of [
 [.428,2.58,.688,1.243],[3.94,2.59,.46,1.11],
 [6.917,7.046,1.05,2.66],[7.745,7.041,.414,2],[5.666,7.001,.81,1.446],
 [6.998,5.448,.55,.55],[6.998,8.644,.55,.55],[7.36,2.018,1.012,1.989],
 [5.346,10.437,.64,.64],[11.289,-.383,.66,.651],
 [13.227,.571,2.01,.88],[9.385,2.914,.86,.79],[11.291,1.695,.738,3.15],
 [9.952,.411,2.12,.704],[10.401,2.93,1.124,.704]
])block(...bounds)
// Check the whole swing, including a clearance envelope at the handle, once
// after all walls, sanitary fittings and furniture have been registered.
for(const door of passages){
 if(!door.sliding){
 const leaf=door.leaves[0].solid
 // The flush pull only projects 30 mm on the wall side, versus 100 mm for a lever.
 const offset=door.handleOffset,handle={hx:.09,hz:.1-Math.abs(offset)}
 let degrees=0
 for(let deg=1;deg<=180;deg++){
 door.anim(deg/180);door.leaves[0].sync()
 const d=leaf.hx-.20
 Object.assign(handle,{c:leaf.c,s:leaf.s,x:leaf.x-d*leaf.c+offset*leaf.s,z:leaf.z+d*leaf.s+offset*leaf.c})
 if(space.obstructed(leaf)||space.obstructed(handle))break
 degrees=deg
 }
 door.max=degrees===180?2:1
 door.sweep=(door.max===2?180:Math.min(90,degrees))*pi/180
 animateTo(door,0)
 }
 door.level=door.on?door.max:0
 door.opening=door.on
}
function step(f,s){
 const a=goal.yaw,n=Math.hypot(f,s)
 if(!n)return
 const {x,z,distance}=space.move(pose.x,pose.z,sin(a)*f+cos(a)*s,-cos(a)*f+sin(a)*s)
 if(distance<1e-7)return
 // Never interpolate a straight chord through a corner after a validated move.
 pose.x=goal.x=x;pose.z=goal.z=z
 const zone=rooms.findIndex(r=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2)
 if(zone>=0&&zone!==room){room=zone;angle=0;panel()}
 footsteps(distance,x,z,a)
 dirty=true
}
// Depth-aware contact shadows, computed on the rendered geometry
const postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1),postScene=new T.Scene()
const usePost=!!renderer.extensions.get('EXT_color_buffer_float')
function makeBuffer(samples){
 return new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
}
let buffer=makeBuffer(0),quality
const vpSize=new T.Vector2()
const pass=new T.ShaderMaterial({
 uniforms:{smoothEdges:{value:false},colorMap:{value:buffer.texture},depthMap:{value:buffer.depthTexture},invP:{value:camera.projectionMatrixInverse},size:{value:vpSize}},
 vertexShader:`
 varying vec2 tc;
 void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 varying vec2 tc;
 uniform sampler2D colorMap,depthMap;
 ${edgeFilter}
 uniform mat4 invP;
 uniform vec2 size;
 vec3 pos(vec2 uv){
 float d=textureLod(depthMap,uv,0.).x;
 vec4 p=invP*vec4(uv*2.-1.,d*2.-1.,1.);
 return p.xyz/p.w;
 }
 void main(){
 vec4 c=texture2D(colorMap,tc);
 if(c.a<.003){gl_FragColor=vec4(0.);return;}
 vec2 pix=1./size;
 if(smoothEdges&&c.a>.995)c.rgb=resolveEdge(colorMap,tc,c.rgb,pix);
 vec3 p=pos(tc);
 vec3 l=p-pos(tc-vec2(pix.x,0.)),r=pos(tc+vec2(pix.x,0.))-p;
 vec3 u=pos(tc+vec2(0.,pix.y))-p,d=p-pos(tc-vec2(0.,pix.y));
 vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
 float rad=clamp(.32*size.y/(-2.*invP[1][1]*p.z),6.,94.);
 float a=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 dir=vec2(cos(a),sin(a));
 float shadow=0.;
 for(int i=0;i<20;i++){
 float dist=(float(i)+.5)/20.;
 vec2 q=tc+floor(dir*(1.55+dist*dist*rad)+.5)*pix;
 vec3 delta=pos(q)-p;
 float len=length(delta);
 shadow+=max(0.,dot(n,delta)/max(.0001,len)-.062)*(1.-smoothstep(.045,.55,len));
 dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 float ao=exp(-shadow*.155);
 gl_FragColor=vec4(c.rgb*ao/c.a,c.a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 vec2 lens=tc-vec2(.49,.53);
 gl_FragColor.rgb*=gl_FragColor.a*(1.-.17*dot(lens,lens));
 }`})
postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),pass))
function updateTelevision(t){
 livingTV.visible=mode==='walk'&&(tour?tour.tvTime!=null:room===0)
 if(!livingTV.visible)return
 // In the player, derive both textures and opacity from the exact shot time, including seeks.
 const seconds=tour?tour.tvTime:t*.001
 const period=tour?2:2.5
 const slide=Math.floor(seconds/period)
 const index=(slide+Number(night))%slides.length
 const fade=slide?T.MathUtils.smoothstep(seconds-slide*period,0,.55):1
 const u=livingTV.material.uniforms
 if(u.current.value!==slides[index]||u.fade.value!==fade)dirty=true
 u.previous.value=slides[(index+slides.length-1)%slides.length]
 u.current.value=slides[index]
 u.fade.value=fade
 u.brightness.value=night?.48:.86
}
function renderFrame(){
 for(const {m,isTV,target} of mirrors){
   const q=m.position
   const nearby=isTV?q.x<3.6?pose.x<3.6:q.x>10.44?pose.x>10.44:pose.x>3.6&&pose.x<10.44:camera.position.distanceToSquared(q)<4.6
   const visible=usePost&&mode==='walk'&&nearby&&!(isTV&&livingTV.visible)
   if(m.visible&&!visible)target.dispose()
   m.visible=visible
   if(!visible)continue
   // A projected reflection uses the camera's aspect, not the dimensions of the glass.
   const pixels=quality.limit*1e6*(isTV?.12:.28)
   const scale=Math.min(renderer.getPixelRatio()*quality.scale,Math.sqrt(pixels/(W*Ht)))
   target.setSize(Math.max(1,Math.round(W*scale)),Math.max(1,Math.round(Ht*scale)))
 }
 if(!usePost){renderer.render(scene,camera);return}
 renderer.getDrawingBufferSize(vpSize)
 const scale=Math.min(quality.scale,Math.sqrt(quality.limit*1e6/(vpSize.x*vpSize.y)))
 vpSize.multiplyScalar(scale).round().max(minSize)
 buffer.setSize(vpSize.x,vpSize.y)
 renderer.setRenderTarget(buffer);renderer.render(scene,camera)
 renderer.setRenderTarget(null);renderer.render(postScene,postCamera)
}
const minSize=new T.Vector2(1,1)
const display=graphics(renderer,usePost,(options,refresh)=>{
 quality=options
 for(const map of surfaces){
   const filter=options.trilinear?T.LinearMipmapLinearFilter:T.LinearMipmapNearestFilter
   if(map.minFilter===filter&&map.anisotropy===options.anisotropy)continue
   map.minFilter=filter;map.anisotropy=options.anisotropy;map.needsUpdate=true
 }
 if(options.msaa!==buffer.samples){
   buffer.dispose();buffer=makeBuffer(options.msaa)
   pass.uniforms.colorMap.value=buffer.texture
   pass.uniforms.depthMap.value=buffer.depthTexture
 }
 for(const {m,target} of mirrors){
   if(target.samples!==options.msaa){
     target.dispose()
     target.samples=options.msaa
   }
   m.material.uniforms.smoothEdges.value=options.edge
 }
 pass.uniforms.smoothEdges.value=options.edge
 dirty=true
 if(refresh&&tour?.paused)present(tour.time,true)
})
$('displaySettings').addEventListener('close',clearInput)
const sequenceItems=[...devices,...cabinets]
const clockText=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const labels=rooms.map(r=>r.name)
let musicOn=true
function mixPanel(open){
 $('mixPanel').hidden=!open
 $('mixToggle').setAttribute('aria-expanded',String(open))
}
function mixAudio(){
 const bg=+$('musicLevel').value,fx=+$('fxLevel').value
 $('musicValue').textContent=bg+'%'
 $('fxValue').textContent=fx+'%'
 tour.transport.volume(musicOn?bg/100:0)
 if(sound){
   sound.volume=fx/100
   sound.mix(mute||tour.paused)
 }
 for(const [id,name,on] of [['musicSwitch','背景音乐',musicOn],['fxSwitch','场景音效',!mute]]){
   const b=$(id)
   b.innerHTML=icon(on?'volume':'mute')+tr(name)
   b.setAttribute('aria-pressed',String(on))
   b.title=control(id==='musicSwitch'?(on?'muteMusic':'playMusic'):(on?'muteFX':'playFX'))
 }
}
$('mixToggle').onclick=()=>mixPanel($('mixPanel').hidden)
$('musicSwitch').onclick=()=>{musicOn=!musicOn;mixAudio()}
$('musicLevel').oninput=$('fxLevel').oninput=mixAudio
$('player').addEventListener('pointerdown',e=>{
 if(!e.target.closest('#mixPanel,#mixToggle'))mixPanel(false)
})
function demoControls(){
 const ended=tour.time>=tour.timeline.duration
 $('pauseDemo').innerHTML=icon(tour.paused?'play':'pause')+tr(ended?'重播':tour.paused?'继续':'暂停')
 $('tourAudio').innerHTML=icon(mute?'mute':'volume')
 $('tourAudio').title=tr(mute?'开启音效':'关闭音效')
 $('tourAudio').ariaLabel=$('tourAudio').title
}
function fullControl(){
 const active=!!document.fullscreenElement
 $('tourFull').title=tr(active?'退出全屏':'全屏')
 $('tourFull').innerHTML=icon('full')+'<span>'+$('tourFull').title+'</span>'
 $('tourFull').setAttribute('aria-label',$('tourFull').title)
 $('tourFull').setAttribute('aria-pressed',String(active))
}
$('tourFull').onclick=async()=>{
 try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await $('player').requestFullscreen()
 }catch{
   $('tourFull').title=tr('当前浏览器无法切换全屏')
   $('tourFull').querySelector('span').textContent=tr('暂不支持')
 }
}
document.addEventListener('fullscreenchange',fullControl)
function refreshLanguage(){
 roomLabels.translate();dirty=true
 $('sound').title=tr(mute?'开启音效':'关闭音效')
 $('tip').hidden=$('toast').hidden=true
 if(trackMessage)musicStatus(trackMessage.message,trackMessage.ready,trackMessage.values)
 display.describe()
 renderHints()
 panel()
 if(tour){
   tour.index=-1
   demoControls()
   fullControl()
   mixAudio()
   present(tour.time,true)
 }
}
function startDemo(){
 fullControl()
 if(tour)return
 initAudio();clearInput()
 const saved={mode,pose:{...pose},goal:{...goal},smooth,night,kitchen,angle,room,normalFov,
  lights:rooms.map(r=>r.on),states:moving.map(({v,on,level,opening,blocked})=>({v,on,level,opening,blocked}))}
 const timeline=selectedTour(),soundtrack=scores.get(timeline)?.buffer
 tour={saved,timeline,time:0,paused:false,transport:new Transport(sound?.ctx,soundtrack),draw:projector($('film'),timeline)}
 $('musicSwitch').disabled=$('musicLevel').disabled=!soundtrack
 mixPanel(false);mixAudio()
 display.mount($('player'))
 $('player').hidden=false;document.body.classList.add('showing')
 $('seek').max=timeline.duration
 $('toast').hidden=true;$('tip').hidden=true
 for(const it of moving){
   const v=it===passages[7]?1:0
   it.on=!!v;it.v=v;it.blocked=false
   if(it.kind==='passage')it.level=it.max*v
   animateTo(it,v)
 }
 kitchen=false;mode='home';displayMode();layout(false)
 demoControls();present(0,true);tour.transport.play(0)
 $('pauseDemo').focus({preventScroll:true})
}
function exitDemo(){
 if(!tour)return
 if(document.fullscreenElement===$('player'))document.exitFullscreen().catch(()=>{})
 tour.transport.dispose()
 sound?.stopDoors()
 if(sound)sound.volume=1
 display.mount($('workspace'))
 const s=tour.saved;tour=null;clearInput()
 document.body.classList.remove('showing');$('player').hidden=true
 ;({mode,pose,goal,smooth,kitchen,angle,room,normalFov}=s)
 moving.forEach((it,i)=>{Object.assign(it,s.states[i]);animateTo(it,it.v)})
 rooms.forEach((r,i)=>r.on=s.lights[i])
 environment(s.night);updateMap();layout(false);displayMode();panel()
 sound?.mix(mute)
 $('demo').focus({preventScroll:true})
}
function pauseDemo(){
 if(!tour)return
 if(tour.time>=tour.timeline.duration){tour.paused=false;present(0,true)}
 else tour.paused=!tour.paused
 if(tour.paused)tour.transport.stop()
 else tour.transport.play(tour.time)
 sound?.mix(mute||tour.paused)
 demoControls()
}
function present(time,seeking=false){
 if(seeking)sound?.stopDoors()
 const {sample,sequence,duration}=tour.timeline
 const s=sample(time,W/Ht),prior=tour.time
 tour.time=time;tour.tvTime=s.tvTime
 const nextMode=s.stage.wide?'home':'walk'
 if(night!==s.night)environment(s.night)
 if(mode!==nextMode){mode=nextMode;displayMode()}
 if(mode==='walk')room=s.zone
 normalFov=s.pose.fov
 setPose(s.pose,true)
 let changed=false
 rooms.forEach((r,i)=>{
   const lit=s.lights.includes(i)
   if(lit!==r.on){
     if(!seeking&&lit&&s.night&&time-prior<.4)sound?.effect(r)
     r.on=lit;changed=true
   }
 })
 if(changed)updateMap()
 passages.forEach((it,i)=>{
   const v=s.openings.get(i)||0
   if(it.v===v)return
   const previous=it.v
   it.opening=v>previous
   it.on=v>0;it.v=v;it.level=Math.round(it.max*v)
   animateTo(it,v)
   // Only a moving door makes sound. Cuts can snap a door straight to 0 or 1.
   if(!seeking&&previous===0&&v>0&&v<1)sound?.effect(it,s.stage.doors?.find(([id])=>id===i)?.[2])
   if(!seeking&&previous>0&&v===1)sound?.latch(it)
   renderer.shadowMap.needsUpdate=true
 })
 sequenceItems.forEach((it,i)=>{
   const state=s.levels.get(i),on=!!state?.on,v=state?.v||0
   if(it.on!==on){
     it.on=on
     if(!seeking)sound?.effect(it)
     changed=true
   }
   if(it.v!==v){
     it.v=v;animateTo(it,v)
     if(!seeking&&it.leaves&&(v===0||v===1))sound?.latch(it)
     if(it.leaves)renderer.shadowMap.needsUpdate=true
   }
 })
 if(time>=duration){tour.paused=true;tour.transport.stop();demoControls()}
 if(changed||seeking||tour.paused)sound?.mix(mute||tour.paused)
 drawScene(time*1000)
 tour.draw(view,s,labels,innerWidth<innerHeight?innerHeight/innerWidth:0,$('blueprint'))
 $('seek').value=time
 const stamp=clockText(time)+' / '+clockText(duration)
 if($('tourClock').textContent!==stamp)$('tourClock').textContent=stamp
 if(tour.index!==s.index){
   tour.index=s.index
   $('film').ariaLabel=(s.index+1)+'/'+sequence.length+' '+tr(s.night?'夜景':'日景')+' '+tr(s.stage.name)
 }
}
$('demo').onclick=startDemo
$('pauseDemo').onclick=pauseDemo
$('film').onclick=pauseDemo
$('exitDemo').onclick=exitDemo
$('fxSwitch').onclick=$('tourAudio').onclick=()=>{$('sound').click();mixAudio();demoControls()}
$('seek').oninput=e=>{
 present(+e.target.value,true);demoControls()
 if(!tour.paused)tour.transport.play(tour.time)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&tour&&!tour.paused)pauseDemo()})
function frame(t){
 requestAnimationFrame(frame)
 display.report(t,tour?.paused)
 t=display.tick(t)
 if(t===null)return
 let dt=Math.max(0,Math.min(.09,(t-last)/1000));last=t
 if(tour){
   if(!tour.paused)present(clamp(tour.transport.position(t),0,tour.timeline.duration))
   return
 }
 if(mode==='walk'&&$('overlay').hidden){
 let f=+(keys.KeyW||keys.ArrowUp||0)-(keys.KeyS||keys.ArrowDown||0),s=+(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0)
 if(f||s){const stride=1.59*dt/Math.hypot(f,s);step(f*stride,s*stride)}
 }
 if(smooth){
 smooth=false;dirty=true
 for(const key in goal){
   if(Math.abs(goal[key]-pose[key])<.0003)pose[key]=goal[key]
   else{pose[key]=motion.sample(key,t,goal[key],pose[key],dt);smooth=true}
 }
 }
 for(let it of moving){
 const target=destination(it)
 if(it.v===target)continue
 const oldV=it.v
 const rate=motionRate(it)
 moveLeaf(it,it.v<target?Math.min(target,it.v+dt*rate):Math.max(target,it.v-dt*rate))
 if(oldV===it.v)continue
 if(it.leaves&&!it.quiet&&it.v===target)sound?.latch(it)
 if(it.leaves)renderer.shadowMap.needsUpdate=true
 dirty=true
 }
 drawScene(t)
}
function drawScene(t){
 if(water.visible){
 drops.forEach((d,i)=>{let v=(t*.0033+i/24)%1;d.position.set(.109*v*sin(i*2.4),.763+.367*v*(1-v),.104*v*cos(i*2.4))})
 ripples.forEach((q,i)=>{let v=(t*.002+i*.333)%1;q.scale.setScalar(v*3.29)});dirty=true
 }
 for(let b of burners)if(b.fire.visible){b.fire.scale.y=.961+.162*sin(t*.033)+.046*sin(t*.071);dirty=true}
 updateTelevision(t)
 if(!dirty)return
 dirty=false
 sound?.listen(mode==='walk',pose)
 let {x,y,z,pitch,yaw,r,fov}=pose
 camera.position.set(x+r*sin(yaw)*cos(pitch),y+r*sin(pitch),z+r*cos(yaw)*cos(pitch))
 camera.rotation.set(-pitch,mode==='walk'?-yaw:yaw,0,'YXZ')
 camera.near=mode==="walk"?.055:Math.max(.16,r-14);camera.far=mode==="walk"?80:r+30
 if(mode==='walk'){
 // In panel mode use the visible viewport as the centre of projection.
 camera.fov=walkFov(fov)
 camera.setViewOffset(vw,Ht,0,0,W,Ht)
 }else{
 camera.fov=fov;camera.setViewOffset(W,Ht,split/2,tour?0:compact.matches?3:27,W,Ht)
 }
 camera.updateProjectionMatrix()
 $('compass').style.transform='rotate('+((mode==='walk'?-yaw:yaw)*180/pi)+'deg)'
 renderFrame();display.rendered()
 if(!tour&&mode!=='walk')roomLabels.draw(camera,W,Ht)
 if(locked()){
 const item=hit(W/2,Ht/2)
 $('aim').classList.toggle('hot',!!item)
 const title=item?instruction(item)+(locale==='en'?' ':'')+itemName(item.label):''
 if($('aimText').textContent!==title)$('aimText').textContent=title
 }
}
window.onresize=()=>{
 if(tour){layout(false);present(tour.time,true);return}
 if(compact.matches&&!collapsed)collapse(true);layout()}
layout(false);environment(false);updateMap();collapse(collapsed);overview()
try{
 await loading(5,'正在解码室内材质与窗景')
 let loaded=0
 await Promise.all(pending.map(job=>job.then(()=>{
   $('loadTask').textContent=tr('材质与窗景已解码')+' · '+(++loaded)+' / '+pending.length
 })))
 await loading(6,'正在编译着色器与上传贴图')
 for(const texture of slides)renderer.initTexture(texture)
 // Upload the merged flames and link their shader behind the loading screen.
 for(const b of burners)b.fire.visible=true
 if(renderer.extensions.has('KHR_parallel_shader_compile')){
   renderer.setRenderTarget(usePost?buffer:null)
   const shaders=renderer.compileAsync(scene,camera)
   renderer.setRenderTarget(null)
   await shaders
 }
 await loading(7,'正在预热灶火并绘制首帧')
 drawScene(performance.now())
 for(const b of burners)b.fire.visible=false
 renderer.shadowMap.needsUpdate=dirty=true
 drawScene(performance.now())
 await loading(8,'场景已就绪')
 $('workspace').inert=false
 $('loading').hidden=true
 requestAnimationFrame(frame)
}catch(error){
 console.error(error)
 $('loadTask').textContent=tr('场景载入失败，请刷新或检查 WebGL 2 支持。')
}
