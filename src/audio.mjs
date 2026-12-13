// Web Audio uses the same right-handed, metre-based coordinates as the scene.
export class ApartmentAudio {
  constructor(devices){
    this.ctx=new AudioContext()
    const c=this.ctx
    this.master=c.createGain()
    this.master.gain.value=.56
    this.master.connect(c.destination)
    this.noise=c.createBuffer(1,c.sampleRate*4,c.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    this.sources=new Map()
    const specs=[[2060,.71,.177],[441,.69,.094],[502,.67,.094],[114,4,.74]]
    this.loops=devices.map((it,i)=>{
      const [hz,q,level]=specs[i]
      const out=this.source(it)
      const {src,g}=this.noiseVoice(hz,q,out)
      g.gain.value=0
      src.loop=true
      src.start(0,Math.random()*3)
      return {gain:g.gain,level,it}
    })
  }

  resume(){
    if(this.ctx.state==='suspended')this.ctx.resume()
  }

  source(it){
    if(!it?.o)return this.master
    if(this.sources.has(it))return this.sources.get(it)
    const p=this.ctx.createPanner()
    p.panningModel='HRTF'
    p.distanceModel='inverse'
    p.refDistance=1
    p.rolloffFactor=1
    p.connect(this.master)
    this.sources.set(it,p)
    this.place(it,p)
    return p
  }

  place(it,node){
    const origin=it.o.position
    const leaf=it.leaves?.[0].solid
    const x=leaf?.x??origin.x,z=leaf?.z??origin.z
    const y=it.kind==='door'?origin.y+.39:it.kind==='tap'?1.05:it.kind==='gas'?1.02:1.1
    this.xyz(node,'position',...(this.walk?[x,y,z]:[0,0,-1]))
  }

  xyz(target,key,x,y,z){
    const t=this.ctx.currentTime
    for(const [suffix,value] of [['X',x],['Y',y],['Z',z]]){
      const p=target[key+suffix]
      if(Math.abs(p.value-value)>.0001)p.setTargetAtTime(value,t,.016)
    }
  }

  listen(walk,pose){
    const l=this.ctx.listener
    const {x,y,z,yaw,pitch}=pose
    const s=Math.sin(yaw),c=Math.cos(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
    this.walk=walk
    this.xyz(l,'position',...(walk?[x,y,z]:[0,0,0]))
    this.xyz(l,'forward',...(walk?[s*cp,-sp,-c*cp]:[0,0,-1]))
    this.xyz(l,'up',...(walk?[s*sp,cp,-c*sp]:[0,1,0]))
    for(const [item,node] of this.sources)if(item.kind!=='foot')this.place(item,node)
  }

  mix(muted){
    this.muted=muted
    const t=this.ctx.currentTime
    this.master.gain.setTargetAtTime(muted?0:.56,t,.018)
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

  effect(it){
    if(this.muted)return
    const out=this.source(it)
    if(it.kind==='passage'){
      this.burst(1800,.076,.21,out)
      this.tone(412,164,.103,.12,'triangle',0,out)
      this.burst(it.sliding?720:286,.58,it.sliding?.234:.121,out,.047)
      if(!it.sliding)this.tone(it.on?201:301,it.on?316:177,.432,.049,'triangle',.068,out)
    }else if(it.kind==='gas'&&it.on){
      for(let i=0;i<3;i++)this.tone(1412,86,.065,.13,'triangle',i*.088,out)
    }else if(it.kind==='fridge'||it.kind==='door'){
      this.tone(it.on?147:223,it.on?347:59,.24,.081,'triangle',0,out)
      this.tone(164,47,.17,.143,'sine',it.on?.05:.345,out)
    }else{
      this.tone(881,144,.038,.13,'triangle',0,out)
      this.tone(it.on?1200:583,214,.034,.067,'triangle',.042,out)
    }
  }

  latch(it){
    if(this.muted)return
    const out=this.source(it)
    this.burst(it.sliding?940:550,.115,it.on?.079:.196,out)
    this.tone(it.sliding?251:148,52,.239,it.on?.061:.204,'sine',0,out)
    if(!it.on)this.tone(612,197,.054,.082,'triangle',.028,out)
  }

  foot(x,z,yaw,wood,left){
    if(this.muted)return
    const side=left?-.111:.111
    const key=left?'left':'right'
    this[key]??={o:{position:{x,z}},kind:'foot'}
    const foot=this.source(this[key])
    const offset=1+Math.random()*.139
    this.xyz(foot,'position',x+side*Math.cos(yaw),.065,z+side*Math.sin(yaw))
    this.tone((wood?123:159)*offset,51,.168,.132,'sine',0,foot)
    this.burst(wood?481:1012,.13,.245,foot)
    this.burst(wood?970:1700,.104,.098,foot,.074)
  }
}
