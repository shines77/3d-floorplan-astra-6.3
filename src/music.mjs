import {compose} from './score.mjs'

// Synthesize once off the main thread. 24 kHz is sufficient for the piano and pad harmonics.
export function prepareMusic(seconds){
 const rate=24000
 const code=`const score=(${compose.toString()})(${rate},${seconds})
 score.finish()
 postMessage(score.pcm,[score.pcm.buffer])`
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 return new Promise((resolve,reject)=>{
   const worker=new Worker(url)
   function release(){worker.terminate();URL.revokeObjectURL(url)}
   worker.onerror=e=>{release();reject(Error(e.message))}
   worker.onmessage=({data})=>{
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

// The same absolute clock drives the audio cursor and the camera, regardless of the render cap.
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
   this.start=(this.clock?this.clock.currentTime:performance.now()*.001)-offset
   if(!this.buffer||!this.ctx||offset>=this.buffer.duration)return
   const c=this.ctx,src=c.createBufferSource(),fade=c.createGain()
   src.buffer=this.buffer
   fade.gain.setValueAtTime(0,c.currentTime)
   fade.gain.linearRampToValueAtTime(1,c.currentTime+.01)
   src.connect(fade).connect(this.out)
   src.start(c.currentTime,offset)
   this.voice={src,fade}
 }
 position(){
   const time=(this.clock?this.clock.currentTime:performance.now()*.001)-this.start
   if(!this.clock&&this.ctx?.state==='running')this.play(time)
   return time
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
