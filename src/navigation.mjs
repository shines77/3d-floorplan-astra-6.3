// Distances in metres. Project the walking disc into the local axes of each solid.
export class WalkSpace {
  solids = []
  constructor(radius=.174) { this.radius=radius }

  add(x,z,width,depth,angle=0) {
    const b={x,z,hx:width/2,hz:depth/2,c:Math.cos(angle),s:Math.sin(angle)}
    this.solids.push(b)
    return b
  }

  // Separating axis test for a rotating rectangular leaf against fixed obstacles.
  obstructed(leaf) {
    return this.solids.some(b=>{
      if(b.movable)return false
      const dx=b.x-leaf.x,dz=b.z-leaf.z
      const c=Math.abs(b.c*leaf.c+b.s*leaf.s),s=Math.abs(b.c*leaf.s-b.s*leaf.c)
      return Math.abs(dx*b.c-dz*b.s)<b.hx+leaf.hx*c+leaf.hz*s
        &&Math.abs(dx*b.s+dz*b.c)<b.hz+leaf.hz*c+leaf.hx*s
        &&Math.abs(dx*leaf.c-dz*leaf.s)<leaf.hx+b.hx*c+b.hz*s
        &&Math.abs(dx*leaf.s+dz*leaf.c)<leaf.hz+b.hz*c+b.hx*s
    })
  }

  intersects(b,x,z) {
    const dx=x-b.x,dz=z-b.z
    const u=Math.max(0,Math.abs(dx*b.c-dz*b.s)-b.hx)
    const v=Math.max(0,Math.abs(dx*b.s+dz*b.c)-b.hz)
    return u*u+v*v<this.radius*this.radius
  }

  free(x,z) {
    const inside=(x>0&&x<14.4&&z>=0&&z<=9.3)
      || (x>3.64&&x<10.38&&z>9.3&&z<11.05)
      || (x>7.5&&x<11.7&&z<0&&z> -1.8)
      || (x>3.6&&x<6.1&&z<0&&z> -1.73)
    return inside&&!this.solids.some(b=>this.intersects(b,x,z))
  }

  // Room shortcuts can land on an open leaf. Pick a free nearby point in the same room.
  spawn(x,z,belongs) {
    if(this.free(x,z))return {x,z}
    for(let r=.04;r<2.5;r+=.04){
      for(let j=0;j<48;j++){
        const a=j*Math.PI/24,X=x+r*Math.cos(a),Z=z+r*Math.sin(a)
        if(belongs(X,Z)&&this.free(X,Z))return {x:X,z:Z}
      }
    }
    return null
  }

  move(x,z,dx,dz) {
    // Bound each substep for low frame rates and touch strides. Slide at corners.
    const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.032))
    const u=dx/count,v=dz/count
    let distance=0
    for(let i=0;i<count;i++){
      const prevX=x,prevZ=z
      if(this.free(x+u,z+v)){x+=u;z+=v}
      else if(Math.abs(u)>=Math.abs(v)){
        if(this.free(x+u,z))x+=u
        if(this.free(x,z+v))z+=v
      }else{
        if(this.free(x,z+v))z+=v
        if(this.free(x+u,z))x+=u
      }
      distance+=Math.hypot(x-prevX,z-prevZ)
    }
    return {x,z,distance}
  }
}
