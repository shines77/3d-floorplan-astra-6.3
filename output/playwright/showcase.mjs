import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {sequence} from '../../src/tour.mjs'

const out='screenshots'
mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']})
async function showcase(language){
 const suffix=language==='en'?'.en':''
 const p=await b.newPage({viewport:{width:1284,height:720},deviceScaleFactor:2,offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e))
 const click=s=>p.locator(s).click()
 async function capture(name){
   await p.mouse.move(12,12)
   await p.locator('#toast').waitFor({state:'hidden'})
   await p.waitForTimeout(700)
   const image=await p.screenshot()
   execFileSync('ffmpeg',['-loglevel','error','-y','-i','pipe:0','-vf','scale=856:480:flags=lanczos','-frames:v','1','-q:v','2','-pix_fmt','yuvj444p',out+'/'+name+suffix+'.jpg'],{input:image})
   console.log(name+suffix)
 }
 await p.goto(pathToFileURL(resolve('dist/index.html')).href)
 await p.waitForSelector('#loading',{state:'hidden'})
 if(await p.locator('#fps').isVisible())await p.keyboard.press('Control+f')
 if(language==='en')await click('#language')
 if(await p.locator('html').getAttribute('lang')!==language)throw Error('Unexpected UI language')
 await capture('astra-overview')
 await click('#kitchen')
 for(const id of [0,1,2])await click('[data-toggle="'+id+'"]')
 // Shift the view slightly to keep both burners clear of the controls.
 await p.mouse.move(440,360)
 await p.mouse.down()
 await p.mouse.move(470,360,{steps:6})
 await p.mouse.up()
 await capture('astra-kitchen')
 await click('#demo')
 await click('#pauseDemo')
 const living=sequence.find(stage=>stage.night&&stage.zone===0)
 await p.locator('#seek').evaluate((s,t)=>{
   s.value=t
   s.dispatchEvent(new Event('input'))
 },living.start+2.75)
 await capture('astra-night')
 await p.close()
 if(errors.length)throw errors[0]
}
try{
 for(const language of ['zh-CN','en'])await showcase(language)
}finally{await b.close()}
