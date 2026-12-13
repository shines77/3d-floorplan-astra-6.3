import {Box3,Vector3} from 'three'

// Retain the original object bounds within each material batch. Only the small
// triangle ranges on the segment between the eye and the target need a ray test.
export class Occluders {
  parts=[]
  hits=[]
  add(mesh,geometries){
    if(mesh.material.transparent)return
    let start=0
    for(const part of geometries){
      part.computeBoundingBox()
      const bounds=part.boundingBox,count=part.attributes.position.count
      this.parts.push({mesh,bounds,start,count,center:bounds.getCenter(new Vector3())})
      start+=count
    }
  }
  build(parts=this.parts){
    const bounds=new Box3()
    for(const p of parts)bounds.union(p.bounds)
    if(parts.length<=5)return {bounds,parts}
    const size=bounds.getSize(new Vector3())
    const axis=size.x>size.z&&size.x>size.y?'x':size.z>size.y?'z':'y'
    parts.sort((a,b)=>a.center[axis]-b.center[axis])
    const mid=parts.length>>1
    return {bounds,left:this.build(parts.slice(0,mid)),right:this.build(parts.slice(mid))}
  }
  blocks(caster,node=this.root??=this.build()){
    const {ray,far}=caster
    if(node.bounds.distanceToPoint(ray.origin)>far||!ray.intersectsBox(node.bounds))return false
    if(!node.parts)return this.blocks(caster,node.left)||this.blocks(caster,node.right)
    for(const {bounds,mesh,start,count} of node.parts){
      if(bounds.distanceToPoint(ray.origin)>far||!ray.intersectsBox(bounds))continue
      const g=mesh.geometry,previous=g.drawRange
      g.drawRange={start,count}
      this.hits.length=0
      try{mesh.raycast(caster,this.hits)}finally{g.drawRange=previous}
      if(this.hits.length)return true
    }
    return false
  }
}
