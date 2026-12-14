import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {tours,sequence,lightOrder} from '../../src/tour.mjs'

const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const url=pathToFileURL(resolve('dist/index.html')).href
 for(const [locale,expected] of [['zh-CN','zh-CN'],['en-US','en'],['fr-FR','en']]){
   const fresh=await browser.newPage({locale,offline:true})
   await fresh.goto(url)
   await fresh.locator('#loading').waitFor({state:'hidden'})
   assert.equal(await fresh.locator('html').getAttribute('lang'),expected,locale)
   assert.equal(await fresh.inputValue('#tourVersion'),'v5.1')
   assert.equal(await fresh.evaluate(()=>localStorage.getItem('apartment.language')),null)
   if(locale==='fr-FR'){
     await fresh.locator('#language').click()
     await fresh.reload()
     await fresh.locator('#loading').waitFor({state:'hidden'})
     assert.equal(await fresh.locator('html').getAttribute('lang'),'zh-CN')
   }
   await fresh.close()
 }
 const page=await browser.newPage({locale:'zh-TW',viewport:{width:1366,height:768},offline:true})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 const click=s=>page.locator(s).click()
 const text=s=>page.locator(s).textContent()
 const attr=(s,k)=>page.locator(s).getAttribute(k)
 const ready=()=>page.locator('#loading').waitFor({state:'hidden'})
 const english=async selector=>{
   const labels=await page.locator(selector).evaluate(root=>[root.innerText,
     ...Array.from(root.querySelectorAll('[title],[aria-label]'),el=>[el.title,el.ariaLabel].join(' '))].join('\n'))
   assert.doesNotMatch(labels.replaceAll('简体中文',''),/\p{Script=Han}/u)
 }
 await page.goto(url)
 await ready()
 assert.equal(await attr('html','lang'),'zh-CN')
 assert.equal(await text('#labelToggle'),'房间标签')
 assert.equal(await text('.roomName:first-child'),'客厅')
 await click('#language')
 assert.equal(await attr('html','lang'),'en')
 assert.equal(await text('#labelToggle'),'Room labels')
 assert.equal(await text('.roomName:first-child'),'Living room')
 await english('#roomLabels')
 await click('#labelToggle')
 assert.equal(await page.locator('.roomName:visible').count(),0)
 assert.match(await page.title(),/3DFloorPlan Astra/)
 assert.equal(await text('#home'),'Overview')
 assert.deepEqual(await page.locator('#tourVersion option').allTextContents(),['Walkthrough','Panning'])
 await page.selectOption('#tourVersion','v3.1')
 await english('#panel')
 await click('#passages')
 await english('#panel')
 const first='[data-toggle="0"]'
 await click(first)
 assert.match(await text(first),/Half open/)
 await click('#kitchen')
 await english('#panel')
 await click(first)
 await click('#language')
 assert.equal(await text('[data-device="0"]'),'水龙头')
 assert.equal(await page.inputValue('#tourVersion'),'v3.1')
 assert.equal(await text('#tourVersion option:checked'),'横摇版')
 assert.equal(await attr(first,'aria-checked'),'true')
 await click('#language')
 assert.equal(await attr(first,'aria-label'),'Faucet')
 await page.reload()
 await ready()
 assert.equal(await attr('html','lang'),'en')
 assert.equal(await text('#loadTask'),'Ready to explore')
 assert.equal(await attr('#labelToggle','aria-checked'),'false')
 assert.equal(await page.locator('.roomName:visible').count(),0)
 await click('#labelToggle')
 assert.equal(await attr('#labelToggle','aria-checked'),'true')
 assert.equal(await page.locator('.roomName:visible').count(),12)
 assert.equal(await page.inputValue('#tourVersion'),'v3.1')
 await click('#demo')
 assert.equal(await page.locator('#labelToggle:visible,.roomName:visible').count(),0)
 assert.equal(+await attr('#seek','max'),tours['v3.1'].duration)
 await click('#exitDemo')
 assert.equal(await page.locator('.roomName:visible').count(),12)
 await page.selectOption('#tourVersion','v5.1')
 await page.goto('about:blank')
 await page.goto(url)
 await ready()
 assert.equal(await page.inputValue('#tourVersion'),'v5.1')
 await click('#graphics')
 await english('#displaySettings')
 assert.equal(await page.inputValue('#locale'),'en')
 await click('#closeSettings')
 await click('#demo')
 assert.equal(+await attr('#seek','max'),tours['v5.1'].duration)
 const switchTour=async lang=>{
   await click('#tourGraphics')
   await page.selectOption('#locale',lang)
   await click('#closeSettings')
 }
 const time=async()=>Number(await page.inputValue('#seek'))
 const before=await time()
 await switchTour('zh-CN')
 assert.equal(await text('#pauseDemo'),'暂停')
 assert.ok(await time()>before)
 await click('#film')
 const paused=await time()
 await switchTour('en')
 assert.equal(await time(),paused)
 assert.equal(await text('#pauseDemo'),'Resume')
 await click('#mixToggle')
 await english('#player')
 await click('#mixToggle')
 // Inspect the actual canvas text, including the room-by-room lighting sequence.
 const lights=sequence.find(s=>s.wide==='lights')
 const times=sequence.map(s=>s.start+s.seconds/2).concat(lightOrder.map((_,i)=>lights.start+1.5+i*25/30))
 const captions=await page.evaluate(times=>{
   const film=document.querySelector('#film'),slider=document.querySelector('#seek')
   const ctx=film.getContext('2d'),draw=ctx.fillText,labels=[]
   ctx.fillText=function(label,...args){labels.push(label);draw.call(this,label,...args)}
   for(const t of times){
     slider.value=t
     slider.dispatchEvent(new Event('input'))
     labels.push(film.ariaLabel)
   }
   delete ctx.fillText
   return labels.join('\n')
 },times)
 assert.doesNotMatch(captions,/\p{Script=Han}/u)
 for(const caption of ['Kitchen · Gas cooktop','Living room lights on','Original floor plan'])assert.ok(captions.includes(caption),caption)
 await page.setViewportSize({width:390,height:844})
 assert.ok(await page.locator('#tourKeys').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 await click('#exitDemo')
 assert.equal(await text('#demo'),'Tour')
 assert.deepEqual(errors,[])
 console.log('Browser language detection, offline switching, device state, saved preference and '+sequence.length+' tour stages passed')
}finally{await browser.close()}
