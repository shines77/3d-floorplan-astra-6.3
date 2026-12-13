const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path')
;(async()=>{
let browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']})
try{
let p=await browser.newPage({viewport:{width:1440,height:950},offline:true})
p.on("pageerror", e=>console.error(e))
p.on("console", m=>{if(m.type()!=='warning'||!m.text().includes('ReadPixels'))console.log(m.type(),m.text().slice(-1600))})
await p.goto(pathToFileURL(path.resolve('dist/index.html')).href)
await p.waitForSelector('#loading',{state:'hidden'})
console.log(await p.locator('body').innerText())
const snap=async(name)=>{await p.waitForTimeout(550);await p.screenshot({path:__dirname+'/'+name+'.jpg',quality:92,timeout:18000});console.log(name)}
for(let cmd of process.argv.slice(2)){
 if(cmd.startsWith('@')){let [width,height]=cmd.slice(1).split('x').map(Number);await p.setViewportSize({width,height})}
 else if(cmd.startsWith('!'))await p.mouse.click(...cmd.slice(1).split(',').map(Number))
 else if(cmd.startsWith('~'))await p.waitForTimeout(+cmd.slice(1))
 else if(cmd.startsWith('#')||cmd.startsWith('[')){await p.locator(cmd).click({timeout:5000})}
 else await snap(cmd)
}
}finally{await browser.close()}
})()
