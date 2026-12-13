// Enclosed spaces use the same indices as the lighting zones. The connecting hall
// is part of the living room. Index 12 is the landing outside the entrance.
export function roomAt(x,z){
  if(z<0)return x<7.5?12:11
  if(z>9.3)return 10
  if(x<3.6){
    if(z<3.34)return 6
    if(x<2.28&&z<5.62)return 9
    if(z>4.83)return 5
  }
  if(x>10.44&&z>3.35)return z<5.04?7:4
  if(x>11.69&&z<=3.35)return 8
  if(x>8.82&&z<=3.35)return 2
  if(z<3.34)return x<5.97?3:1
  return 0
}

// Every enclosed room has a path back to the open living / dining space.
// The ensuite shares the suite entrance, and the south balcony has two exits.
const routes=[[],[],[7],[],[4],[3],[2],[4],[5,4],[6],[-1],[1],[0]]
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function cuts(a,b,[x,z,X,Z]){
  const vertical=x===X,delta=vertical?b.x-a.x:b.z-a.z
  if(Math.abs(delta)<1e-6)return false
  const t=(vertical?x-a.x:z-a.z)/delta
  if(t<=0||t>=1)return false
  const v=vertical?a.z+t*(b.z-a.z):a.x+t*(b.x-a.x)
  return vertical?v>=z&&v<=Z:v>=x&&v<=X
}

export class Propagation {
  constructor(doors,walls){this.doors=doors;this.walls=walls}

  path(from,to,emitter){
    const source=routes[roomAt(from.x,from.z)],listener=routes[roomAt(to.x,to.z)]
    let i=source.length,j=listener.length
    while(i&&j&&source[i-1]===listener[j-1]){i--;j--}
    let gain=1,cutoff=19500,via=0,last=from
    const openness=d=>d.aperture??0
    for(let k=0;k<i+j;k++){
      const id=k<i?source[k]:listener[j-1-(k-i)]
      let door=this.doors[id]
      if(id===-1){
        const cost=d=>length(from,d.o.position)+length(d.o.position,to)+12*(1-openness(d))
        door=cost(this.doors[8])<cost(this.doors[9])?this.doors[8]:this.doors[9]
      }
      if(door===emitter)continue
      const gap=openness(door)
      // Small gaps transmit lower frequencies first. Keep a little leakage through closed doors.
      gain*=(door.sliding?.21:.15)+gap*(door.sliding?.76:.82)
      cutoff=Math.min(cutoff,(door.sliding?920:670)+gap*14500)
      via+=length(last,door.o.position)
      last=door.o.position
    }
    const direct=length(from,to)
    let walls=0
    for(const wall of this.walls)if(cuts(from,to,wall))walls++
    if(walls){
      // A doorway can deliver a diffracted signal around a corner. Compare it to
      // transmission through the partitions instead of charging both losses in series.
      const detour=via+length(last,to)
      const through=.087**walls
      const around=gain*(via?.72:.54)**walls*Math.max(1,direct)/Math.max(1,detour)
      if(through>around){gain=through;cutoff=540}
      else{
        gain=around;cutoff=Math.min(cutoff,4900/(1+.6*(walls-1)))
        if(via&&direct>.5){
          const d=length(last,to)
          if(d>.1){
            // Keep the true distance for the inverse-distance panner but steer
            // the apparent source towards the last opening on the listener's side.
            const mix=.72*Math.min(1,d)
            const dx=(from.x-to.x)*(1-mix)+(last.x-to.x)*mix*direct/d
            const dz=(from.z-to.z)*(1-mix)+(last.z-to.z)*mix*direct/d
            const scale=direct/Math.max(.001,Math.hypot(dx,dz))
            return {gain,cutoff,x:to.x+dx*scale,z:to.z+dz*scale}
          }
        }
      }
    }
    return {gain,cutoff,x:from.x,z:from.z}
  }
}

// Estimated RT60 (seconds), reflected level and high-frequency absorption.
// Upholstery and clothing shorten the tail, while the tiled baths retain it.
const profiles=[
  [.53,.21,.46],[.49,.23,.38],[.63,.30,.27],[.41,.19,.44],
  [.34,.15,.62],[.32,.15,.65],[.31,.14,.61],[.22,.11,.76],
  [.91,.38,.20],[.79,.36,.24],[.16,.055,.48],[.39,.18,.34],[.72,.32,.29]
]

export class RoomResponse {
  constructor(ctx,rooms,output){
    this.ctx=ctx
    this.rooms=rooms
    this.input=ctx.createGain()
    this.buffers=new Map()
    this.slots=[0,1].map(()=>{
      const send=ctx.createGain(),filter=ctx.createConvolver()
      send.gain.value=0
      filter.normalize=false
      this.input.connect(send).connect(filter).connect(output)
      return {send,filter}
    })
    this.active=0
  }
  impulse(id){
    if(this.buffers.has(id))return this.buffers.get(id)
    const [rt,,absorption]=profiles[id],sr=this.ctx.sampleRate
    const {w,d}=this.rooms[id]??{w:2.5,d:1.72}
    const ir=this.ctx.createBuffer(2,Math.ceil(sr*rt),sr)
    let seed=1357+id
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
    for(let ear=0;ear<2;ear++){
      const a=ir.getChannelData(ear)
      let prev=0,energy=0
      // Reflections off the ceiling and paired walls, followed by a diffuse stereo tail.
      for(const distance of [2.83,w,d,w*1.62,d*1.8,Math.hypot(w,d)*1.6]){
        const index=Math.round(sr*(distance+.16*random())/343)
        a[index]+=(.87+.13*random())/Math.sqrt(distance)
      }
      for(let i=Math.round(sr*.013);i<a.length;i++){
        prev=random()*(1-absorption)+prev*absorption
        a[i]+=prev*.10*Math.exp(-6.91*i/(sr*rt))
      }
      for(const sample of a)energy+=sample*sample
      const scale=1/Math.sqrt(energy)
      for(let i=0;i<a.length;i++)a[i]*=scale
    }
    this.buffers.set(id,ir)
    return ir
  }
  enter(id){
    if(this.id===id)return
    const t=this.ctx.currentTime
    this.slots[this.active].send.gain.setTargetAtTime(0,t,.042)
    this.id=id
    if(id<0)return
    this.active=1-this.active
    const {send,filter}=this.slots[this.active]
    if(filter.buffer!==this.buffers.get(id)||!filter.buffer)filter.buffer=this.impulse(id)
    send.gain.setTargetAtTime(profiles[id][1],t,.042)
  }
}
