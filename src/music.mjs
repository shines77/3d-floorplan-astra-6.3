import {compose} from './score.mjs'

// Synthesize once off the main thread. 24 kHz is sufficient for the piano and pad harmonics.
export function prepareMusic({duration,score},onBar){
 const rate=24000
 const code=`const score=(${compose.toString()})(${rate},${duration},bar=>postMessage(bar),${JSON.stringify(score)})
 score.finish()
 postMessage(score.pcm,[score.pcm.buffer])`
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 return new Promise((resolve,reject)=>{
   const worker=new Worker(url)
   function release(){worker.terminate();URL.revokeObjectURL(url)}
   worker.onerror=e=>{release();reject(Error(e.message))}
   worker.onmessage=({data})=>{
     if(typeof data==='number'){onBar?.(data);return}
     release()
     const buffer=new AudioBuffer({numberOfChannels:2,sampleRate:rate,length:data.length/2})
     for(let ch=0;ch<2;ch++){
       const samples=buffer.getChannelData(ch)
       for(let i=0;i<samples.length;i++)samples[i]=data[i*2+ch]
     }
     resolve(buffer)
   }
 })
}

// Sample the camera on the display timeline. AudioContext advances in blocks,
// so use it to correct clock drift, never as a per-frame animation step.
export class Transport {
 constructor(ctx,buffer){
   this.ctx=ctx
   this.buffer=buffer
   if(ctx){
     this.out=ctx.createGain()
     this.out.connect(ctx.destination)
   }
 }
 volume(level){
   if(this.out)this.out.gain.setTargetAtTime(level,this.ctx.currentTime,.012)
 }
 play(offset){
   this.stop()
   this.clock=this.ctx?.state==='running'?this.ctx:null
   this.offset=offset
   this.visualStart=performance.now()*.001-offset
   if(this.clock)this.start=this.clock.currentTime-offset
   if(!this.buffer||!this.ctx||offset>=this.buffer.duration)return
   const c=this.ctx,src=c.createBufferSource(),fade=c.createGain()
   src.buffer=this.buffer
   fade.gain.setValueAtTime(0,c.currentTime)
   fade.gain.linearRampToValueAtTime(1,c.currentTime+.01)
   src.connect(fade).connect(this.out)
   src.start(c.currentTime,offset)
   this.voice={src,fade}
 }
 position(stamp){
   const now=performance.now()*.001
   if(!this.clock&&this.ctx?.state==='running')this.play(Math.max(this.offset,now-this.visualStart))
   if(this.clock){
     const drift=(this.clock.currentTime-this.start)-(now-this.visualStart)
     // Ignore normal audio block jitter and ease out sustained drift.
     if(Math.abs(drift)>.12)this.visualStart-=drift
     else if(Math.abs(drift)>.010)this.visualStart-=Math.min(.00025,Math.max(-.00025,drift*.01))
   }
   return Math.max(this.offset,stamp*.001-this.visualStart)
 }
 stop(){
   if(!this.voice)return
   const {src,fade}=this.voice,t=this.ctx.currentTime
   fade.gain.cancelScheduledValues(t)
   fade.gain.setTargetAtTime(0,t,.002)
   src.stop(t+.012)
   this.voice=null
 }
 dispose(){this.stop();this.out?.disconnect()}
}
