import * as T from 'three'
import {PI,random,clamp} from './roads.js'
export {T}
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const color=x=>new T.Color(x)
export function surface(w,h=w){
  const el=document.createElement('canvas');el.width=w;el.height=h
  return el.getContext('2d')
}
export function texture(ctx,repeat=true){
  let t=new T.CanvasTexture(ctx.canvas)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
  return t
}
export function noiseTexture(){
  let ctx=surface(512),image=ctx.createImageData(512,512),r=random(478)
  for(let i=0;i<image.data.length;i+=4){
    image.data[i]=255*r();image.data[i+1]=255*r();image.data[i+2]=255*r();image.data[i+3]=255
  }
  ctx.putImageData(image,0,0)
  let t=texture(ctx);t.colorSpace=T.NoColorSpace;t.anisotropy=1;return t
}
export function grit(seed,min=102,max=186){
  const r=random(seed),ctx=surface(512),pic=ctx.createImageData(512,512)
  for(let i=0;i<pic.data.length;i+=4){
    let c=min+r()*(max-min)
    pic.data[i]=pic.data[i+1]=pic.data[i+2]=c;pic.data[i+3]=255
  }
  ctx.putImageData(pic,0,0)
  return ctx
}
export const lit=(c,props={})=>new T.MeshLambertMaterial({color:c,...props})
export const solid=(c,props={})=>new T.MeshBasicMaterial({color:c,...props})
export const shine=(c,n=35,s=0x363b40,props={})=>new T.MeshPhongMaterial({color:c,shininess:n,specular:s,...props})
export function mesh(parent,geo,mat,x=0,y=0,z=0,shadows=false){
  const a=new T.Mesh(geo,mat)
  a.position.set(x,y,z);a.castShadow=shadows;a.receiveShadow=true;parent.add(a);return a
}
export function group(parent,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
export function box(parent,mat,x,y,z,w,h,d){
  return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z)
}
export function panel(parent,mat,x,y,z,w,h){
  return mesh(parent,new T.PlaneGeometry(w,h),mat,x,y,z)
}
export function geometry(pos,idx,uv,col){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  if(idx)g.setIndex(idx)
  g.computeVertexNormals();g.computeBoundingSphere();return g
}
export function grid(nx,ny,fn){
  let pos=[],idx=[],uv=[],col=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const q=fn(i,j);pos.push(q.x,q.y,q.z);uv.push(q.u??i/nx,q.v??j/ny)
    if(q.col)col.push(q.col.r,q.col.g,q.col.b)
    if(i<nx&&j<ny){const k=j*(nx+1)+i;idx.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1)}
  }
  return geometry(pos,idx,uv,col.length?col:null)
}
export class Batch{
  constructor(scene){
    this.scene=scene;this.data=new Map()
    this.material=lit(0xffffff,{side:T.DoubleSide})
    this.geos={box:new T.BoxGeometry(),stone:new T.DodecahedronGeometry(.5,0),ball:new T.IcosahedronGeometry(.5,1),
      cylinder:new T.CylinderGeometry(.5,.5,1,9),cone:new T.ConeGeometry(.5,1,9),plane:new T.PlaneGeometry(1,1)}
    this.tmp=new T.Object3D()
  }
  put(shape,c,x,y,z,w,h,d,yaw=0,rx=0,rz=0,mat=this.material,cast=true){
    const geo=typeof shape==='string'?this.geos[shape]:shape
    const key=geo.id+'-'+mat.id+'-'+Math.floor(x/230)+'-'+Math.floor(z/230)+'-'+cast
    if(!this.data.has(key))this.data.set(key,{geo,mat,cast,items:[]})
    this.data.get(key).items.push([c,x,y,z,w,h,d,yaw,rx,rz])
  }
  cube(...args){this.put('box',...args)}
  flush(){
    for(const {geo,mat,cast,items} of this.data.values()){
      let a=new T.InstancedMesh(geo,mat,items.length),o=this.tmp
      for(let i=0;i<items.length;i++){
        let [c,x,y,z,w,h,d,yaw,rx,rz]=items[i]
        o.position.set(x,y,z);o.rotation.set(rx,-yaw,rz,'YXZ');o.scale.set(w,h,d);o.updateMatrix()
        a.setMatrixAt(i,o.matrix);a.setColorAt(i,color(c))
      }
      a.castShadow=cast;a.receiveShadow=true
      a.computeBoundingSphere()
      this.scene.add(a)
    }
    this.data.clear()
  }
}
export function disposeTree(root){
  const geometries=new Set(),materials=new Set(),textures=new Set()
  root.traverse(m=>{
    if(m.geometry)geometries.add(m.geometry)
    if(m.isInstancedMesh)m.dispose()
    if(m.material)for(const a of [].concat(m.material))materials.add(a)
  })
  for(let m of materials){
    for(let t of Object.values(m))if(t?.isTexture&&!t.userData.persist)textures.add(t)
    m.dispose()
  }
  for(let g of geometries)g.dispose()
  for(let t of textures)t.dispose()
  root.clear()
}
export function hash2(x,y){
  let k=Math.imul(x,1597334677)^Math.imul(y,3812015801)
  k=Math.imul(k^(k>>>16),0x7feb352d)
  k=Math.imul(k^(k>>>15),0x846ca68b)
  return ((k^(k>>>16))>>>0)/4294967296
}
export function noise(x,y){
  let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
  a=a*a*(3-2*a);b=b*b*(3-2*b)
  return (hash2(i,j)*(1-a)+hash2(i+1,j)*a)*(1-b)+(hash2(i,j+1)*(1-a)+hash2(i+1,j+1)*a)*b
}
