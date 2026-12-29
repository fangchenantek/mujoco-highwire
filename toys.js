import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const V=T.Vector3, {PI,sin,cos}=Math
const mat=(color,metalness=.08,roughness=.43)=>new T.MeshStandardMaterial({color,metalness,roughness})
function mesh(group,geo,material,x=0,y=0,z=0){
 const m=new T.Mesh(geo,material)
 m.position.set(x,y,z);group.add(m);return m
}
function capsule(g,a,b,r,m,ratio=1){
 const run=b.clone().sub(a)
 const n=mesh(g,new T.CylinderGeometry(r*ratio,r,run.length(),12),m)
 n.position.lerpVectors(a,b,.5);n.quaternion.setFromUnitVectors(new V(0,1,0),run.normalize())
 return n
}
function glove(){
 const g=new T.Group()
 const trim=mat(0x182434,.46),shell=mat(0xefa544,.43),silk=mat(0xf1d6aa,.14)
 const glow=new T.MeshBasicMaterial({color:0xb5ffff})
 function box(x,y,z,w,h,d,m){return mesh(g,new RoundedBoxGeometry(w,h,d,3,Math.min(h,d,w)*.25),m,x,y,z)}
 box(0,-.008,0,.152,.155,.076,trim)
 box(0,-.002,.029,.144,.119,.042,shell)
 box(.005,-.007,.052,.096,.072,.011,trim)
 for(let i=-1;i<=1;i++)box(.005+i*.023,-.006,.059,.01,.042,.004,glow).rotation.z=-.26
 box(0,-.11,.005,.134,.084,.084,trim)
 for(const [y,h,m] of [[-.093,.026,shell],[-.119,.008,glow],[-.14,.021,trim]])box(0,y,.005,.16,h,.106,m)
 function finger(pts,r){
   let a
   for(let i=0;i<pts.length;i++){
    const b=new V(...pts[i])
    mesh(g,new T.SphereGeometry(r*.96,12,10),trim,...pts[i])
    if(i){
     capsule(g,a,b,r,trim,.97)
     const t=capsule(g,a.clone().lerp(b,.12),b.clone().lerp(a,.12),r*1.05,i===1?shell:silk)
     t.position.z+=r*.16
    }
    a=b
   }
 }
 for(let i=0;i<4;i++){
   const x=(i-1.5)*.037,l=[.13,.143,.129,.102][i],y=i===3?.045:.059
   finger([[x,y,0],[x*1.26,y+l*.43,.001],[x*1.42,y+l*.76,-.01],[x*1.51,y+l,-.023]],i===3?.015:.017)
 }
 finger([[-.05,-.034,0],[-.088,-.012,-.008],[-.112,.018,-.019],[-.137,.045,-.032]],.022)
 return g
}
function banana(g){
 const skin=mat(0xffcf0b,.04,.52),end=mat(0x61331a),lime=mat(0x91ac18)
 const pts=[],indices=[]
 for(let i=0;i<=30;i++){
   const t=i/30,x=(t-.5)*.296,r=.031*Math.pow(Math.max(0,sin(t*PI)),.34)
   for(let j=0;j<10;j++){
     const a=j*PI/5
     pts.push(x,3.8*x*x-.022+r*cos(a),r*sin(a))
     const k=i*10+j,l=i*10+(j+1)%10
     if(i)indices.push(k-10,l-10,k,l-10,l,k)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 mesh(g,geo,skin)
 capsule(g,new V(.13,.041,0),new V(.16,.083,0),.014,lime,.68)
 capsule(g,new V(.16,.083,0),new V(.165,.089,0),.01,end)
 capsule(g,new V(-.14,.046,0),new V(-.151,.062,0),.011,end,.6)
 for(let j=0;j<10;j++){
   const x=.105*sin(41*j),y=3.8*x*x-.022
   mesh(g,new T.SphereGeometry(.0026,6,4),end,x,y,.03*Math.pow(cos(x*PI/.296),.34))
 }
}
function ball(kind,r){
 const g=new T.Group()
 if(kind==='banana'){banana(g);return g}
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const p=c.getContext('2d'),orange=kind==='basketball',base=kind==='baseball'
 p.fillStyle=orange?'#e96812':base?'#fffbec':'#34238e'
 p.fillRect(0,0,1024,512)
 if(orange)for(let y=0;y<512;y+=5)for(let x=0;x<1024;x+=5){
   p.fillStyle='#56230545';p.fillRect(x+y%2*2,y,3,3)
 }
 if(!orange&&!base)for(let y=0;y<512;y+=2){
   p.fillStyle='rgba(123,96,255,'+(.42+.31*cos(y*.066))+')'
   p.beginPath()
   for(let x=0;x<=1024;x+=8)p.lineTo(x,y+sin(x*.0184+y*.01)*32)
   p.strokeStyle=p.fillStyle;p.stroke()
 }
 const m=mat(0xffffff,base?.04:orange?.09:.46,orange?.61:base?.46:.22)
 m.map=new T.CanvasTexture(c);m.map.colorSpace=T.SRGBColorSpace
 mesh(g,new T.SphereGeometry(r,48,32),m)
 const dark=mat(0x130f19),stitch=mat(0xcd1627)
 const curve=fn=>new T.CatmullRomCurve3(Array.from({length:96},(_,i)=>fn(i*PI/48).normalize().multiplyScalar(r)),true)
 const channel=(fn,w,color)=>mesh(g,new T.TubeGeometry(curve(fn),128,w,6,true),color)
 if(orange){
   channel(t=>new V(cos(t),sin(t),0),.0037,dark)
   channel(t=>new V(0,cos(t),sin(t)),.0037,dark)
   channel(t=>new V(cos(t),0,sin(t)),.0037,dark)
   for(const sign of [-1,1])channel(t=>new V(cos(t),sign*(.68+.46*cos(t*2)),sin(t)),.0037,dark)
 }else if(base){
   const seam=t=>new V(cos(t)-.32*cos(3*t),sin(t)+.32*sin(3*t),.72*cos(2*t))
   channel(seam,.0007,stitch)
   const path=curve(seam)
   for(let i=0;i<88;i++){
     const a=path.getPointAt(i/88),d=path.getTangentAt(i/88)
     const b=d.clone().cross(a).normalize().multiplyScalar(.0033).addScaledVector(d,.0013)
     capsule(g,a.clone().add(b),a.clone().sub(b),.00054,stitch)
   }
 }else for(const [x,y] of [[0,-.024],[-.022,.025],[.022,.025]]){
    const n=new V(x,y,.103).normalize()
    mesh(g,new T.SphereGeometry(.013,16,12),dark,...n.multiplyScalar(.102).toArray())
 }
 return g
}

export function toys(scene,sim){
 const hand=glove(),pool={},ring=new T.Mesh(new T.RingGeometry(.92,1,48),new T.MeshBasicMaterial({color:0xffbc50,side:T.DoubleSide,transparent:true,depthWrite:false}))
 scene.add(hand,ring)
 const models=sim.slots.map(s=>{
   const proto=pool[s.kind]??=ball(s.kind,s.radius)
   const obj=proto.clone()
   scene.add(obj)
   const trail=mesh(scene,new T.CylinderGeometry(1,0,1,12),new T.MeshBasicMaterial({
     color:{banana:0xffcf2c,baseball:0xfffaf0,basketball:0xff6f13,bowling:0x946cff}[s.kind],
     blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.28}))
   return {obj,trail,s}
 })
 const oil=new T.Group(),film=new T.MeshPhysicalMaterial({color:0x392557,metalness:.62,roughness:.16,iridescence:1,iridescenceIOR:1.9,emissive:0x351055})
 scene.add(oil)
 const slick=mesh(oil,new T.CylinderGeometry(.025,.025,1.56,18),film)
 slick.rotation.x=PI/2
 const drops=Array.from({length:30},()=>mesh(oil,new T.SphereGeometry(.016,10,6),film))
 function animate(camera){
  for(const {s,obj,trail} of models){
    obj.visible=s.active;trail.visible=s.active&&!s.hit
    if(!s.active)continue
    const p=sim.d.qpos,i=s.q
    obj.position.fromArray(p,i);obj.quaternion.set(p[i+4],p[i+5],p[i+6],p[i+3])
    if(trail.visible){
      const v=new V().fromArray(sim.d.qvel,s.v)
      const len=Math.min(.82,v.length()*.068),r=s.radius*.79
      v.normalize();trail.scale.set(r,len,r);trail.position.copy(obj.position).addScaledVector(v,-len/2)
      trail.quaternion.setFromUnitVectors(new V(0,1,0),v)
    }
  }
  const h=sim.hand,t=h?sim.time-h.start:10
  hand.visible=ring.visible=t<.46&&sim.fallTime===null
  if(hand.visible){
    const dir=Math.sign(h.value),reach=t<.066?(.066-t)*4:Math.max(0,t-.16)*1.38
    const aim=new V().fromArray(sim.d.xipos,h.id*3).add(new V(...sim.offset(h)))
    if(h.defaultPoint)aim.x-=dir*.226
    const towards=camera.position.clone().sub(aim).normalize()
    hand.position.copy(aim).addScaledVector(towards,(h.defaultPoint?.34:.105)+reach*.32)
    hand.position.x-=dir*(.042+reach)
    hand.quaternion.copy(camera.quaternion)
    const side=dir*Math.sign(new V(1,0,0).applyQuaternion(camera.quaternion).x||1)
    hand.rotateY(-side*.48);hand.rotateZ(-side*(.63+reach*.45))
    const f=Math.min(1,(.46-t)*6)*1.16
    hand.scale.set(side*f,f,f)
    ring.position.copy(aim).addScaledVector(towards,.085)
    ring.quaternion.copy(camera.quaternion)
    ring.scale.setScalar(.066+t*.64);ring.material.opacity=Math.max(0,.97-2.8*t)
  }
  oil.visible=sim.mu<1
  if(oil.visible){
    oil.position.set(0,-.023,-1.5)
    const t=sim.time-sim.oiledAt
    slick.scale.y=Math.min(1,t*4,(7-t)*3)
    drops.forEach((d,i)=>{
      const a=t-(i%9)*.024,x=sin(i*19),z=cos(i*37)
      d.visible=a>0&&a<1.3
      d.position.set(a*x*.61,.04+a*(.85+z*.82)-4.905*a*a,z*(.59+a*.42))
      d.scale.set(.75,1.42+a,.75)
    })
  }
 }
 return animate
}
