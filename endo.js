import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {glow} from './v61/art'
import {metal} from './endo-metal.js'

const V=T.Vector3, Q=T.Quaternion
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1)
const spin=(axis,r)=>new Q().setFromAxisAngle(axis,r)
const at=(v)=>new V(...v)

// Keep the original inverse bind matrices. Only driven bones need to be reparented.
// Wrist, ankle and shoulder frames come from MuJoCo, never from a second animation.
export async function endo(scene,rod,cable){
 const embed=document.getElementById('endo-glb')
 const gz=Uint8Array.from(atob(embed.textContent),c=>c.charCodeAt(0))
 embed.remove()
 const data=await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const {scene:skin}=await new GLTFLoader().parseAsync(data,'')
 const joints={},meshes=[],rest={}
 skin.updateMatrixWorld(true)
 skin.traverse(obj=>{
   if(obj.isBone){
     joints[obj.name]=obj
     rest[obj.name]=obj.getWorldPosition(new V())
   }
   if(obj.isSkinnedMesh)meshes.push(obj)
 })
 if(!meshes.length||Object.keys(joints).length!==50)throw Error('需要已绑定的 Endo.glb')
 metal(meshes)
 for(const mesh of meshes){mesh.castShadow=true;mesh.receiveShadow=true}
 for(const mesh of meshes){
   // The source's next metacarpal shares a group with the preceding distal
   // phalanx. Split at the empty interval between their rest-space Y ranges.
   const {skinIndex,position}=mesh.geometry.attributes
   const bones=mesh.skeleton.bones
   const palm=bones.map(b=>/^(Index|Middle|Ring)3_/.test(b.name)
     ?bones.indexOf(joints['Hand_'+b.name.slice(-1)]):-1)
   for(let i=0;i<skinIndex.count;i++){
     const j=palm[skinIndex.getX(i)]
     if(j>=0 && position.getY(i)>.845)skinIndex.setX(i,j)
   }
   const m=mesh.material
   m.envMapIntensity=1.6
   if(m.name==='Ruby'||m.name==='Emitter'||m.name==='Aperture'){
     m.emissive.setHex({Ruby:0xca0600,Emitter:0xff1901,Aperture:0xffb780}[m.name])
     m.emissiveIntensity=1.5
   }
 }
 const root=new T.Group(),frames=new Map()
 root.name='T-800'
 scene.add(root,skin)
 cable(z=>new V(0,-.023,z))

 // Separate low-cost hit shapes preserve the per-body picking and meter endpoints.
 // The visual GLB has over 900k triangles, so don't raycast its skin on mousemove.
 const proxy=new T.MeshBasicMaterial({visible:false})
 function frame(name,center,size){
   const anchor=new T.Group()
   anchor.name=name
   anchor.scale.setScalar(.001)
   root.add(anchor)
   frames.set(name,anchor)
   const hit=new T.Mesh(new T.BoxGeometry(...size),proxy)
   hit.position.fromArray(center);anchor.add(hit)
   return anchor
 }
 function attach(anchor,key,pos,orient=new Q(),scale=[1,1,1]){
   const b=joints[key]
   anchor.add(b)
   b.position.fromArray(pos)
   b.quaternion.copy(orient)
   b.scale.fromArray(scale).multiplyScalar(1000)
   return b
 }
 function align(anchor,key,child,v,radius){
   const axis=rest[child].clone().sub(rest[key]),to=at(v)
   const k=to.length()/axis.length()
   const q=new Q().setFromUnitVectors(axis.normalize(),to.normalize())
   // Stretch along the actual rest axis so both endpoints remain coincident.
   const b=attach(anchor,key,[0,0,0],q)
   const basis=new T.Matrix4().makeRotationFromQuaternion(new Q().setFromUnitVectors(Y,axis))
   b.matrixAutoUpdate=false
   b.matrix.makeRotationFromQuaternion(q).multiply(basis).multiply(new T.Matrix4().makeScale(radius,k,radius))
     .multiply(basis.clone().transpose()).scale(new V(1000,1000,1000))
 }
 const hips=frame('Hips',[0,6,0],[340,155,180])
 attach(hips,'Pelvis',[0,0,0],new Q(),[1.08,1.08,1])
 const torso=frame('Spine',[0,274,0],[390,493,244])
 attach(torso,'Spine',[0,0,0],new Q(),[1.15,.985,1])
 const skull=frame('Head',[0,14,9],[164,248,216])
 attach(skull,'Cranium',[0,-69,3],spin(X,.09),[1.055,1.055,1.055])
 for(const s of [-1,1]){
   const side=s<0?'R':'L',suffix='_'+side
   glow(joints.Cranium,0xff1606,s*.0304,.0818,.094,.062,.062,.93)
   // Bridge the rear neck fitting and the occipital recess after the head offset.
   const collar=new T.MeshStandardMaterial({color:0x80888d,metalness:.9,roughness:.26})
   for(const [x,y,z,len] of [[39,246,-29,.049],[46,251,-5,.032]]){
     const post=new T.Mesh(new T.CylinderGeometry(.0065,.005,len,16),collar)
     post.position.set(x*s*.00119,(1684-y)*.00119-rest.Neck.y+len*.48,z*.00119)
     joints.Neck.add(post)
   }
   const limb=(name,center,size)=>frame(name+'.'+side,center,size)
   const arm=limb('Arm',[0,-144,0],[119,345,132])
   const fore=limb('Forearm',[0,-135,0],[96,295,100])
   const hand=limb('Wrist',[-s*30,-58,0],[126,155,110])
   const thigh=limb('Thigh',[-s*23,-212,0],[146,447,143])
   const shin=limb('Shin',[-s*22,-215,0],[114,450,136])
   const shoe=limb('Boot',[0,-59,54],[129,118,295])
   align(arm,'UpperArm'+suffix,'Forearm'+suffix,[0,-.319,0],1.12)
   align(fore,'Forearm'+suffix,'Hand'+suffix,[0,-.287,0],1.13)
   align(thigh,'Thigh'+suffix,'Shin'+suffix,[-s*.045,-.4296498574,0],1.07)
   align(shin,'Shin'+suffix,'Foot'+suffix,[-s*.045,-.4427188724,0],1.04)
   // Heel and toe contact plane at -116 mm. Toe-in keeps the instep over the cable.
   attach(shoe,'Foot'+suffix,[0,0,0],spin(Y,-s*.19),[1.16,.875,1.04])
   // Align each palm to its welded 60/-80 mm grip site. Index through little
   // finger wind around the 30 mm sleeve with the thumb on the opposite side.
   attach(hand,'Hand'+suffix,[0,0,0],spin(Z,s*(.37-Math.atan2(.06,.08))),[1,1,1.2])
   for(const finger of ['Index','Middle','Ring','Little']){
     const turns=[-.53,-.36,-.61]
     turns.forEach((a,i)=>joints[finger+(i+1)+suffix].rotation.z=s*a)
   }
   joints['Thumb1'+suffix].rotation.set(-.12,-s*.25,-s*.64)
   joints['Thumb2'+suffix].rotation.z=.77*s
   joints['Thumb3'+suffix].rotation.z=.94*s
 }
 function sync(sim){
   const {xpos,xquat}=sim.d,{bodies,rod:id}=sim.config
   root.position.fromArray(xpos,bodies.Hips*3)
   for(const [name,frame] of frames){
     const j=bodies[name],i=4*j
     frame.position.fromArray(xpos,3*j).sub(root.position)
     frame.quaternion.set(xquat[i+1],xquat[i+2],xquat[i+3],xquat[i])
   }
   rod.position.fromArray(xpos,3*id)
   rod.quaternion.set(xquat[4*id+1],xquat[4*id+2],xquat[4*id+3],xquat[4*id])
   const opening=sim.release?Math.min(1,(sim.time-sim.fallTime)*6):0
   for(const s of [-1,1])for(const finger of ['Index','Middle','Ring','Little']){
     ;[-.53,-.36,-.61].forEach((a,i)=>joints[finger+(i+1)+(s<0?'_R':'_L')].rotation.z=s*a*(1-.75*opening))
   }
   root.updateMatrixWorld(true)
 }
 return {root,torso,rod,sync}
}
