// Render fixed timestamps through the actual offline player. No real-time capture or dropped frames.
import {chromium} from 'playwright'
import {mkdirSync,openSync,writeSync,closeSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {exportJob,fps} from './export-paths.mjs'
const {version,videoPath,duration}=exportJob(process.argv[2])
mkdirSync('.cache',{recursive:true})
const frames=Math.round(duration*fps)
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
const fd=openSync(videoPath,'w')
try{
 const page=await browser.newPage({locale:'zh-CN',offline:true,viewport:{width:1920,height:1080}})
 page.on('pageerror',e=>console.error(e))
 page.on('console',msg=>{if(msg.type()==='log')console.log(msg.text())})
 await page.exposeFunction('savePacket',base64=>writeSync(fd,Buffer.from(base64,'base64')))
 await page.goto(pathToFileURL(resolve('dist/index.html')).href)
 await page.waitForSelector('#loading',{state:'hidden'})
 // Select the quality preset in this isolated context only. Never change #rate.
 await page.click('#graphics')
 await page.locator('[data-tier]').filter({hasText:'极致'}).click()
 const preset=await page.innerText('[data-tier][aria-pressed=true]')
 if(preset!=='极致'||await page.getAttribute('html','lang')!=='zh-CN')throw Error('Expected Chinese Ultra preset')
 console.log(preset,await page.innerText('#appliedAA'),await page.innerText('#appliedFilter'),fps+' FPS')
 await page.click('#closeSettings')
 await page.selectOption('#tourVersion',version)
 await page.click('#demo')
 await page.click('#pauseDemo')
 if(+await page.getAttribute('#seek','max')!==duration)throw Error('Unexpected tour duration')
 await page.evaluate(async({fps,frames})=>{
   const film=document.querySelector('#film'),seek=document.querySelector('#seek')
   delete film.dataset.debugFrame
   film.dataset.exportFps=String(fps)
   const config={codec:'avc1.64002a',width:1920,height:1080,bitrate:54000000,
     framerate:fps,avc:{format:'annexb'},latencyMode:'realtime'}
   if(film.width!==1920||film.height!==1080||!(await VideoEncoder.isConfigSupported(config)).supported)
     throw Error('1080p AVC encoder unavailable')
   const chunks=[]
   let count=0,failure=null
   const encoder=new VideoEncoder({output:chunk=>{
     if(chunk.timestamp!==Math.round(count*1e6/fps))failure=Error('Missing frame '+count)
     const bytes=new Uint8Array(chunk.byteLength)
     chunk.copyTo(bytes);chunks.push(bytes);count++
   },error:e=>{failure=e}})
   encoder.configure(config)
   const start=performance.now()
   for(let i=0;i<frames;i++){
     if(failure)throw failure
     seek.value=i/fps
     seek.dispatchEvent(new Event('input'))
     const frame=new VideoFrame(film,{timestamp:Math.round(i*1e6/fps)})
     encoder.encode(frame,{keyFrame:i%(2*fps)===0});frame.close()
     if(encoder.encodeQueueSize>=3)await new Promise(r=>encoder.addEventListener('dequeue',r,{once:true}))
     if((i+1)%fps===0||i===frames-1){
       await encoder.flush()
       if(failure||count!==i+1)throw failure||Error('Unexpected video frame count '+count)
       const data=new Uint8Array(await new Blob(chunks).arrayBuffer())
       let binary=''
       for(let k=0;k<data.length;k+=16384)binary+=String.fromCharCode(...data.subarray(k,k+16384))
       await window.savePacket(btoa(binary))
       chunks.length=0
       if(count%240===0||count===frames||count===fps)console.log(count+'/'+frames+' '+Math.round((performance.now()-start)/1000)+' s')
     }
   }
   encoder.close()
 },{fps,frames})
}finally{closeSync(fd);await browser.close()}
