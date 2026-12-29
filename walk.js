import * as T from 'three'
import {fang} from './v61/fang26'
import {group,glow,texture,box,batch} from './v61/art'
import {finish} from './v61/materials'

const {PI}=Math
const V=T.Vector3
export const span=7.6
const mat=new T.MeshStandardMaterial({color:0x344554,metalness:.7,roughness:.36})
function buildPole(p){
 const rod=group(p)
 rod.name='Pole'
 const geo=new T.CylinderGeometry(.5,.5,1,32)
 const cyl=(m,x,l,d)=>box(rod,m,x,0,0,d,l,d,geo).rotation.z=PI/2
 const dark=finish(0x19232d),blue=finish(0x355064),rust=finish(0xf0721a,'paint'),silver=finish(0xb4cbd8)
 cyl(mat,0,3.9,.044)
 cyl(blue,0,.55,.048)
 for(let s of [-1,1]){
   cyl(dark,s*.45,.21,.056)
   for(let i=0;i<7;i++)cyl(blue,s*(.38+i*.023),.008,.060)
   for(let end of [.335,.566,1.49,1.71,1.83]){
     cyl(silver,s*end,.032,.061)
     cyl(dark,s*(end-.024),.016,.059)
   }
   cyl(rust,s*1.62,.154,.056);cyl(dark,s*1.79,.14,.072)
   for(let j=0;j<3;j++)cyl('#68ecff',s*(1.75+j*.024),.008,.075)
   cyl(silver,s*1.866,.075,.086);cyl(dark,s*1.909,.035,.084)
   cyl('#ffad37',s*1.935,.035,.077)
   cyl('#fffddd',s*1.953,.004,.058)
   glow(rod,'#ff952a',s*1.956,0,0,.40,.40,.75)
   glow(rod,'#5ae6ff',s*1.78,0,0,.23,.23,.4)
   cyl(rust,s*.29,.066,.053);cyl('#b6fcff',s*.614,.016,.052)
 }
 batch(rod)
 return rod
}
function wire(p){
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
export function Walker(scene){
 const {root,pelvis,torso,head,limbs}=fang(scene)
 const rod=buildPole(scene)
 const cable=wire(scene)
 // The central support is a straight 46 mm round wire. Match its collision surface.
 cable(z=>new V(0,-.023,z))
 const qParent=new T.Quaternion(),qWorld=new T.Quaternion()
 function rot(q,data,i){return q.set(data[i*4+1],data[i*4+2],data[i*4+3],data[i*4])}
 const zAxis=new V(0,0,1)
 const joints=[]
 for(const {s,upper,fore,glove,thigh,shin,boot,fingers,thumb} of limbs){
   // Wrap around the palm site, including when the arm rises or the robot falls.
   fingers.forEach(([a,b])=>{a.rotation.z=-s*1.18;b.rotation.z=-s*1.35})
   thumb.rotation.set(.18,-.44*s,-1.15*s)
   for(const bone of [upper,fore,glove,thigh,shin,boot]){
     const correction=new T.Quaternion()
     if(bone===thigh||bone===shin)correction.setFromAxisAngle(zAxis,Math.asin(-s*45/(bone===thigh?432:445)))
     joints.push({bone,correction})
   }
 }
 const frames=Object.fromEntries(joints.map(j=>[j.bone.name,j.correction]))
 root.position.set(0,0,0)
 pelvis.position.set(0,0,0)
 torso.position.set(0,95,0)
 head.rotation.set(.115,0,0)
 function sync(sim){
   const d=sim.d,p=d.qpos
   root.position.fromArray(p)
   root.quaternion.set(p[4],p[5],p[6],p[3])
   const {bodies}=sim.config,rotations=d.xquat
   torso.quaternion.copy(root.quaternion).invert().multiply(rot(qWorld,rotations,bodies.Spine))
   const j=sim.config.rod
   rod.position.fromArray(d.xpos,j*3)
   rot(rod.quaternion,rotations,j)
   // Keep every visible bone in the physical frame. The leg correction accounts
   // for the inward slope of the thigh/shin in the original vertical-bone rig.
   for(const {bone,correction} of joints){
     const parent=bone.parent.name
     rot(qParent,rotations,bodies[parent])
     if(frames[parent])qParent.multiply(frames[parent])
     rot(qWorld,rotations,bodies[bone.name]).multiply(correction)
     bone.quaternion.copy(qParent).invert().multiply(qWorld)
   }
   root.updateMatrixWorld(true)
 }
 return {root,rod,torso,sync}
}
