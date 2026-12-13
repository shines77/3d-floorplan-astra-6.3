import {Propagation,RoomResponse,roomAt} from './acoustics.mjs'
import {doorClip} from './door-audio.mjs'

// Web Audio uses the same right-handed, metre-based coordinates as the scene.
export class ApartmentAudio {
  constructor(devices,rooms,doors,walls){
    this.ctx=new AudioContext()
    const c=this.ctx
    this.volume=1
    this.master=c.createGain()
    this.master.gain.value=.56
    this.master.connect(c.destination)
    this.field=new Propagation(doors,walls)
    this.reverb=new RoomResponse(c,rooms,this.master)
    this.noise=c.createBuffer(1,c.sampleRate*4,c.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    this.sources=new Map()
    this.doorBuffers=new Map()
    this.playingDoors=new Map()
    const specs=[[2060,.71,.177],[441,.69,.094],[502,.67,.094],[114,4,.74]]
    this.loops=devices.map((it,i)=>{
      const [hz,q,level]=specs[i]
      const out=this.source(it)
      const {src,g}=this.noiseVoice(hz,q,out)
      g.gain.value=0
      src.loop=true
      src.start(0,Math.random()*3)
      this.sources.get(it).continuous=true
      return {gain:g.gain,level,it}
    })
  }

  resume(){
    if(this.ctx.state==='suspended')this.ctx.resume()
  }

  source(it){
    if(!it?.o)return this.master
    let voice=this.sources.get(it)
    if(!voice){
      const p=this.ctx.createPanner(),filter=this.ctx.createBiquadFilter(),input=this.ctx.createGain()
      p.panningModel='HRTF'
      p.distanceModel='inverse'
      p.refDistance=1
      p.rolloffFactor=1
      filter.type='lowpass'
      filter.Q.value=-3
      filter.frequency.value=Math.min(19500,this.ctx.sampleRate*.48)
      input.connect(filter).connect(p)
      p.connect(this.master)
      p.connect(this.reverb.input)
      voice={input,p,filter}
      this.sources.set(it,voice)
    }
    const fresh=!(voice.until>this.ctx.currentTime)
    voice.until=this.ctx.currentTime+1.6
    if(it.kind!=='foot')this.place(it,voice,fresh)
    return voice.input
  }

  place(it,voice,fresh=false){
    const {input,filter,p}=voice
    const origin=it.o.position
    const leaf=it.leaves?.[0].solid
    const point={x:leaf?.x??origin.x,z:leaf?.z??origin.z}
    const y=it.sourceY??(it.kind==='door'?origin.y+.39:it.kind==='tap'?1.05:it.kind==='gas'?1.02:1.1)
    const {x,z,gain,cutoff}=this.walk?this.field.path(point,this.pose,it):{x:0,z:-1,gain:1,cutoff:19500}
    // A short attack must start at the leaf, not travel there from the world origin.
    this.xyz(p,'position',x,this.walk?y:0,z,fresh)
    if(voice.gain!==gain){
      if(fresh)input.gain.cancelScheduledValues(this.ctx.currentTime).setValueAtTime(gain,this.ctx.currentTime)
      else input.gain.setTargetAtTime(gain,this.ctx.currentTime,.038)
      voice.gain=gain
    }
    if(voice.cutoff!==cutoff){
      const hz=Math.min(cutoff,this.ctx.sampleRate*.48)
      if(fresh)filter.frequency.cancelScheduledValues(this.ctx.currentTime).setValueAtTime(hz,this.ctx.currentTime)
      else filter.frequency.setTargetAtTime(hz,this.ctx.currentTime,.039)
      voice.cutoff=cutoff
    }
  }

  xyz(target,key,x,y,z,immediate=false){
    const t=this.ctx.currentTime
    for(const [suffix,value] of [['X',x],['Y',y],['Z',z]]){
      const p=target[key+suffix]
      if(immediate)p.cancelScheduledValues(t).setValueAtTime(value,t)
      else if(Math.abs(p.value-value)>.0001)p.setTargetAtTime(value,t,.016)
    }
  }

  listen(walk,pose){
    const l=this.ctx.listener
    const {x,y,z,yaw,pitch}=pose
    const jump=walk!==this.walk||walk&&Math.hypot(x-l.positionX.value,z-l.positionZ.value)>1
    const s=Math.sin(yaw),c=Math.cos(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
    this.walk=walk
    this.pose=pose
    this.reverb.enter(walk?roomAt(x,z):-1)
    this.xyz(l,'position',...(walk?[x,y,z]:[0,0,0]),jump)
    this.xyz(l,'forward',...(walk?[s*cp,-sp,-c*cp]:[0,0,-1]),jump)
    this.xyz(l,'up',...(walk?[s*sp,cp,-c*sp]:[0,1,0]),jump)
    for(const [item,voice] of this.sources){
      if(item.kind!=='foot'&&(item.on&&voice.continuous||voice.until>this.ctx.currentTime))this.place(item,voice,jump)
    }
  }

  mix(muted){
    if(muted)this.stopDoors()
    this.muted=muted
    const t=this.ctx.currentTime
    this.master.gain.setTargetAtTime(muted?0:.56*this.volume,t,.018)
    for(const {it,gain,level} of this.loops)gain.setTargetAtTime(it.on?level:0,t,.052)
  }

  noiseVoice(hz,q,out){
    const c=this.ctx,src=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain()
    src.buffer=this.noise
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q
    src.connect(filter).connect(g).connect(out)
    return {src,g}
  }

  burst(hz,len,vol,out,delay=0){
    const t=this.ctx.currentTime+delay
    const {src,g}=this.noiseVoice(hz,.81,out)
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(vol,t+.012)
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    src.start(t,Math.random()*2)
    src.stop(t+len+.02)
  }

  tone(from,to,len,vol,type='sine',delay=0,out=this.master){
    if(this.muted)return
    const c=this.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+delay
    o.type=type
    o.frequency.setValueAtTime(from,t)
    o.frequency.exponentialRampToValueAtTime(to,t+len)
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(vol,t+.004)
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    o.connect(g).connect(out)
    o.start(t);o.stop(t+len+.01)
  }

  stopDoors(){
    for(const src of this.playingDoors.values())src.stop()
    this.playingDoors.clear()
  }

  mechanical(it,stop,seconds){
    const kind=it.sliding?'slider':it.kind==='fridge'?'fridge':'cabinet'
    const opening=it.sliding?it.opening:it.on
    const key=[kind,opening,stop].join('/')
    const c=this.ctx
    let buffer=this.doorBuffers.get(key)
    if(!buffer){
      const wave=doorClip(kind,opening,stop,c.sampleRate)
      buffer=c.createBuffer(1,wave.length,c.sampleRate)
      buffer.copyToChannel(wave,0)
      this.doorBuffers.set(key,buffer)
    }
    this.playingDoors.get(it)?.stop()
    const src=c.createBufferSource()
    src.buffer=buffer
    if(seconds)src.playbackRate.value=Math.min(1.8,buffer.duration/seconds)
    src.connect(this.source(it))
    this.playingDoors.set(it,src)
    src.onended=()=>{
      if(this.playingDoors.get(it)===src)this.playingDoors.delete(it)
    }
    src.start()
  }

  hinge(it,stop){
    const out=this.source(it)
    if(!stop){
      const opening=it.kind==='passage'?it.opening:it.on
      // Keep the shorter cabinet attack audible under the score without boosting the latch.
      const level=it.hingeSound?1.58:1
      this.burst(1800,.076,.21*level,out)
      this.tone(412,164,.103,.12*level,'triangle',0,out)
      this.burst(286,.58,.121*level,out,.047)
      this.tone(opening?201:301,opening?316:177,.432,.049*level,'triangle',.068,out)
    }else{
      this.burst(550,.115,it.on?.079:.196,out)
      this.tone(148,52,.239,it.on?.061:.204,'sine',0,out)
      if(!it.on)this.tone(612,197,.054,.082,'triangle',.028,out)
    }
  }

  door(it,stop,seconds){
    if(it.hingeSound||it.kind==='passage'&&!it.sliding)this.hinge(it,stop)
    else this.mechanical(it,stop,seconds)
  }

  effect(it,seconds){
    if(this.muted)return
    if(it.leaves)return this.door(it,false,seconds)
    const out=this.source(it)
    if(it.kind==='gas'&&it.on){
      for(let i=0;i<3;i++)this.tone(1412,86,.065,.13,'triangle',i*.088,out)
    }else{
      this.tone(881,144,.038,.13,'triangle',0,out)
      this.tone(it.on?1200:583,214,.034,.067,'triangle',.042,out)
    }
  }

  latch(it){
    if(!this.muted)this.door(it,true)
  }

  foot(x,z,yaw,wood,left){
    if(this.muted)return
    const side=left?-.111:.111
    const key=left?'left':'right'
    this[key]??={o:{position:{x,z}},kind:'foot'}
    const foot=this.source(this[key])
    const offset=1+Math.random()*.139
    this.xyz(this.sources.get(this[key]).p,'position',x+side*Math.cos(yaw),.065,z+side*Math.sin(yaw))
    this.tone((wood?123:159)*offset,51,.168,.132,'sine',0,foot)
    this.burst(wood?481:1012,.13,.245,foot)
    this.burst(wood?970:1700,.104,.098,foot,.074)
  }
}
