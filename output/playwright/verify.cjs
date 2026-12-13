const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
let browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
let p=await browser.newPage({viewport:{width:1366,height:768},offline:true}),errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.addInitScript(()=>{
 const connect=AudioNode.prototype.connect
 AudioNode.prototype.connect=function(to,...args){
 if(to===this.context.destination){
 let analyser=window.analyser=this.context.createAnalyser()
 connect.call(this,analyser)
 }
 return connect.call(this,to,...args)
 }
})
const wait=ms=>p.waitForTimeout(ms),shot=async n=>{await p.mouse.move(15,18);await wait(900);await p.screenshot({path:__dirname+'/'+n+'.jpg',quality:94})}
const click=s=>p.locator(s).click({timeout:6000}),audio=()=>p.evaluate(()=>{let x=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))})
await p.goto(pathToFileURL(path.resolve('index.html')).href)
await p.locator('#loading').waitFor({state:'hidden',timeout:30000})
await shot('overview')
// Exercise shallow orbits past the low wall returns, then compare the settled image.
await p.mouse.move(460,430);await p.mouse.down()
await p.mouse.move(570,310,{steps:5});await p.mouse.up();await p.mouse.move(30,460)
await wait(1250)
const area={x:165,y:410,width:735,height:212}
const lowAngle=await p.screenshot({clip:area})
await p.mouse.move(570,310);await p.mouse.down()
await p.mouse.move(575,310);await p.mouse.move(570,310);await p.mouse.up()
await p.mouse.move(30,460);await wait(1250)
assert(lowAngle.equals(await p.screenshot({clip:area})),'Wall base differs after an orbit returning to the same pose')
console.log('Low-angle orbit settled consistently')
await click('#home');await wait(1200)
for(let [id,name] of [[0,'living'],[1,'dining'],[4,'bedroom'],[8,'bathroom']]){
 await click('[data-room="'+id+'"]');await shot(name)
}
await click('#home')
await click('#night')
await shot('evening')
await click('[data-all="0"]')
assert.equal(await p.locator('.switch.on').count(),0)
await p.evaluate(()=>{for(let i=0;i<12;i++){
 document.querySelector('[data-toggle="'+i+'"]').click()
 if(document.querySelectorAll('.switch.on').length!==i+1)throw Error('Zone '+i)
}})
console.log('12 individual lights OK')
await click('#day');await click('#kitchen');await wait(450)
for(let [i,x,y] of [[0,422,328],[1,759,381],[2,871,392]]){
 await p.mouse.click(x,y)
 const state=await p.locator('[data-toggle="'+i+'"]').getAttribute('aria-checked')
 console.log('Model click',i,state,await p.locator('#toast').textContent())
 assert.equal(state,'true')
}
await wait(1200);let peak=await audio();console.log('audio signal',peak);assert(peak>.0001)
await shot('kitchen')
await click('#sound');await wait(450);let muted=await audio();console.log('muted',muted);assert(muted<.0001)
await click('#sound');await p.mouse.click(366,531);assert.equal(await p.locator('[data-door].on').count(),1)
console.log('Cupboard pick OK')
await click('[data-view="1"]');await shot('tap')
await click('[data-toggle="0"]');await click('[data-toggle="1"]');await click('[data-toggle="2"]')
await click('[data-view="3"]');await wait(400);await p.mouse.click(559,387);await wait(1150)
assert.equal(await p.locator('[data-toggle="3"]').getAttribute('aria-checked'),'true')
console.log('Fridge pick OK')
await shot('cool')
await click('[data-toggle="3"]')
await click('[data-all="0"]')
await p.evaluate(()=>{for(let i=0;i<17;i++){
 document.querySelector('[data-door="'+i+'"]').click()
 if(document.querySelectorAll('[data-door].on').length!==i+1)throw Error('Door '+i)
}})
await wait(1000)
await shot('upper')
console.log('17 cabinet doors OK')
await click('[data-all="0"]');assert.equal(await p.locator('[data-door].on').count(),0)
await click('[data-all="1"]');assert.equal(await p.locator('[data-door].on').count(),17)
await click('#home');await click('#ref');assert(await p.locator('#blueprint').evaluate(el=>el.naturalWidth>0));await click('#close')
await click('#plan');await click('#walk')
const heading=()=>p.locator('#compass').evaluate(el=>parseFloat(el.style.transform.slice(7)))
// The click updates the mode immediately. The compass changes on the next rendered frame.
await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
const before=await heading()
await p.mouse.move(500,380);await p.mouse.down()
await p.mouse.move(612,380,{steps:4});await wait(650)
assert(await heading()<before-10,'Dragging right should turn the walk camera right')
await p.mouse.move(417,380,{steps:4});await p.mouse.up();await wait(650)
assert(await heading()>before+10,'Dragging left should turn the walk camera left')
console.log('Walk mouse yaw OK')
await p.keyboard.down('w');await wait(350);await p.keyboard.up('w')
await p.keyboard.press('Escape');await wait(300);assert(await p.locator('#home.active').count())
await p.setViewportSize({width:390,height:844});await wait(900);await shot('mobile')
await click('#expand');await click('#kitchen');await click('#expand');await shot('mobilepanel')
console.log('Errors',errors);assert.equal(errors.length,0)
}finally{await browser.close()}
})()
