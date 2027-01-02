import * as T from 'three'

import {group,texture,box,batch} from './v61/art'


const {PI}=Math
const V=T.Vector3
export const span=7.6
// Plain satin aluminium tube, matte rubber grips and flush end plugs.
export function buildPole(p,grip=.455){
 const rod=group(p)
 rod.name='Pole'
 const geo=new T.CylinderGeometry(.5,.5,1,40)
 const cyl=(m,x,l,d)=>box(rod,m,x,0,0,d,l,d,geo).rotation.z=PI/2
 const tube=new T.MeshStandardMaterial({color:0xbec7cf,metalness:.84,roughness:.39})
 const rubber=new T.MeshStandardMaterial({color:0x20252a,roughness:.81})
 cyl(tube,0,3.884,.044)
 for(const sign of [-1,1]){
   cyl(rubber,sign*grip,.193,.053)
   cyl(rubber,sign*1.946,.008,.044)
 }
 batch(rod)
 return rod
}
export function wire(p){
 const map=texture(128,256,c=>{
  c.fillStyle='#8291a4';c.fillRect(0,0,128,256)
  for(let i=-5;i<17;i++){
    const grad=c.createLinearGradient(0,i*16,8,i*16+8)
    ;['#202630','#515c62','#e4eeff','#94afbe','#39414a'].forEach((v,i)=>grad.addColorStop(i*.25,v))
    c.fillStyle=grad;c.beginPath();c.moveTo(0,i*16);c.lineTo(128,i*16-128);c.lineTo(128,i*16-112);c.lineTo(0,i*16+16);c.closePath();c.fill()
  }
 })
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1,span*2/.45)
 const geo=new T.CylinderGeometry(.023,.023,2*span,16,152,true)
 const m=new T.Mesh(geo,new T.MeshStandardMaterial({map,metalness:.52,roughness:.36,bumpMap:map,bumpScale:.011}))
 m.rotation.x=PI*.5;m.frustumCulled=false;p.add(m)
 const a=geo.attributes.position,rest=a.array.slice()
 return function shape(path){
   for(let j=0;j<=152;j++){
    const k=17*j, z=rest[3*k+1],q=path(z)
    for(let i=k;i<k+17;i++)a.setXYZ(i,rest[3*i]+q.x,z,rest[3*i+2]-q.y)
   }
   a.needsUpdate=true
 }
}
