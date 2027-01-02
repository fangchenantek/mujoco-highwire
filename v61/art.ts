


import * as T from 'three'
import {mergedFixtures} from './geometry60'
export const V=T.Vector3, group=(p)=>{let g=new T.Group;p.add(g);return g}
let seed=903
export function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const cache=new Map, cube=new T.BoxGeometry, ball=new T.SphereGeometry(.5,18,12), cyl=new T.CylinderGeometry(.5,.5,1,28)
export function mat(c){
 if(c?.isMaterial)return c
 if(!cache.has(c))cache.set(c,typeof c==='string'?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.45,metalness:.34}))
 return cache.get(c)
}
export function box(p,c,x,y,z,w,h,d,geo=cube){
 let o=new T.Mesh(geo,mat(c));o.position.set(x,y,z);o.scale.set(w,h,d);p.add(o);return o
}
export const orb=(p,...a)=>box(p,...a,ball),tube=(p,...a)=>box(p,...a,cyl)
export function batch(p){
 let groups=new Map
 for(let o of [...p.children])if(o.isMesh&&!o.isSprite){
 o.updateMatrix()
 if(!groups.has(o.material))groups.set(o.material,[])
 groups.get(o.material).push(o);o.removeFromParent()}
 for(let [m,geos] of groups)p.add(new T.Mesh(mergedFixtures(geos),m))
}
export function texture(w,h,draw){
 let a=document.createElement('canvas');a.width=w;a.height=h;draw(a.getContext('2d'),w,h)
 let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const halo=texture(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64)
 ;[1,.55,.23,.09,.035,0].forEach((v,i)=>g.addColorStop([0,.07,.2,.4,.65,1][i],'rgba(255,255,255,'+v+')'))
 c.fillStyle=g;c.fillRect(0,0,128,128)})
export function glow(p,c,x,y,z,w,h=w,a=1){
 let g=new T.Sprite(new T.SpriteMaterial({map:halo,color:c,opacity:a,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 g.position.set(x,y,z);g.scale.set(w,h,1);p.add(g);return g
}

