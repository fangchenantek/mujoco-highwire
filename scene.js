import * as T from 'three'
import {texture,group,box,batch} from './v61/art'
import {finish} from './v61/materials'
export function labScene(scene,renderer,y,g1=false){
  scene.background=new T.Color(0xe4ebf1)
  scene.fog=new T.FogExp2(0xe4ebf1,.033)
  const env=texture(1024,512,c=>{
    const grad=c.createLinearGradient(0,0,0,512)
    for(const [n,color] of [[0,'#dceaff'],[.36,'#768294'],[.48,'#192333'],[.54,'#202837'],[.77,'#92a2b1'],[1,'#dee1e5']])grad.addColorStop(n,color)
    c.fillStyle=grad;c.fillRect(0,0,1024,512)
    for(const [x,w] of [[50,65],[212,110],[430,38],[520,48],[770,85],[967,18]]){
      c.fillStyle='#f6fcff';c.fillRect(x,88,w,145)
      c.fillStyle='#cad8ea';c.fillRect(x,237,w,6)
      c.fillStyle='#161f2f';c.fillRect(x-13,120,10,215)
    }
    c.fillStyle='#fff1e1';c.fillRect(640,55,72,109)
  })
  env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.94
  scene.add(new T.HemisphereLight(0xf5fbff,0xcbd2e0,1.23))
  function light(x,h,z,color,intensity){
    const l=new T.DirectionalLight(color,intensity);l.position.set(x,h,z);scene.add(l);return l
  }
  const key=light(4,8,2,0xfff5e6,2.05)
  light(-3,3,-5,0xc7e3ff,2.5);light(-3,2,5,0xffffff,1.1)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  key.castShadow=true;key.shadow.mapSize.set(1536,1536)
  scene.add(key.target)
  Object.assign(key.shadow.camera,{near:.2,far:42,left:-8,right:8,top:8,bottom:-8})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.006;key.shadow.bias=-.0002;key.shadow.radius=2
  const floor=texture(1024,1024,c=>{
    c.fillStyle='#bccad4';c.fillRect(0,0,1024,1024)
    for(let i=0;i<16;i++){
      c.fillStyle=i%4?'#adbfc9':'#91a7b6'
      const k=i%4?1:3;c.fillRect(i*64,0,k,1024);c.fillRect(0,i*64,1024,k)
    }
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.fillStyle='#637f94';c.fillRect(i*256-10,j*256,23,3);c.fillRect(i*256,j*256-10,3,23)
    }
  })
  floor.wrapS=floor.wrapT=T.RepeatWrapping;floor.repeat.set(60,60);floor.anisotropy=8
  const plane=new T.Mesh(new T.PlaneGeometry(240,240),new T.MeshStandardMaterial({map:floor,roughness:.92,color:0x9fa6a9}))
  plane.receiveShadow=true;plane.rotation.x=-Math.PI/2;plane.position.y=y;scene.add(plane)
  function marking(x,z,w,h,draw){
    const tex=texture(1024,Math.round(1024*h/w),draw)
    const tag=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
    tag.rotation.x=-Math.PI/2;tag.position.set(x,y+.004,z);scene.add(tag)
  }
  marking(0,-1.5,10,10,c=>{
    c.translate(512,512);c.strokeStyle='#52798bae';c.lineWidth=1.6
    for(const r of [1,2,4]){c.beginPath();c.arc(0,0,r*102.4,0,Math.PI*2);c.stroke()}
    for(let i=0;i<120;i++){c.rotate(Math.PI/60);c.fillStyle='#52798b';c.fillRect(409,0,i%5?5:13,1.8)}
    c.fillStyle='#18877d';c.fillRect(-1,-510,2,1020)
    c.fillStyle='#b46d41';c.fillRect(-510,-1,1020,2)
    c.fillStyle='#4f687b';c.font='bold 16px monospace'
    c.fillText('X+',441,-10);c.fillText('Z+',10,457)
  })
  marking(-3.6,-1.6,2.6,.5,c=>{c.fillStyle='#607b8f';c.font='bold 84px Arial';c.fillText(g1?'UNITREE   /   G1':'ENDO    /    01',34,100);c.font='40px monospace';c.fillText('DYNAMICS     TEST     AREA',38,160)})
  const dark=finish(0x34495c),alloy=finish(0xa8bcc7),accent=finish(0xe09034,'paint')
  for(const sign of [-1,1]){
    const z=sign*7.6,stand=group(scene)
    const part=(m,x,h,d,w,l,b)=>box(stand,m,x,h,z+d*sign,w,l,b)
    part(dark,0,y+.06,.15,1.15,.12,1.16)
    part(alloy,0,y+.14,.15,.76,.06,.8)
    for(let i of [-1,1])for(let j of [-1,1]){
      const bolt=new T.Mesh(new T.CylinderGeometry(.048,.048,.055,6),alloy)
      bolt.position.set(i*.46,y+.14,z+.15*sign+j*.46);stand.add(bolt)
    }
    const height=-y
    part(dark,0,y/2+.16,.16,.32,height+.02,.38)
    for(const i of [-1,1])part(alloy,i*.173,y/2+.16,.16,.038,height+.02,.42)
    for(let i=0;i<=height*10;i++)part(i%5?alloy:accent,0,y+i*.1,-.037,i%5?.07:.2,.012,.014)
    // Backstay and diagonal bracing behind the cable anchor.
    part(dark,0,y/2,.61,.14,height,.14)
    for(let i=0;i<height;i++){
      part(alloy,0,y+i,.40,.13,.05,.5)
      part(alloy,0,y+i+.5,.43,.086,1.07,.075).rotation.x=sign*(i%2?1:-1)*.35
      if(i%5===0)part(accent,0,y+i+.24,.16,.415,.095,.46)
    }
    part(accent,0,-.023,.11,.49,.32,.39)
    for(let i=0;i<5;i++){
      const clamp=new T.Mesh(new T.CylinderGeometry(i%2?.063:.082,i%2?.063:.082,.066,20),i%2?alloy:dark)
      clamp.position.set(0,-.023,z-sign*(.11+i*.066));clamp.rotation.x=Math.PI/2;stand.add(clamp)
    }
    batch(stand);stand.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
  }
  const soft=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#10253bea');g.addColorStop(.45,'#18314680');g.addColorStop(1,'#213b5000')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const shadows=Array.from({length:g1?30:15},(_,i)=>{
    const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:soft,depthWrite:false,transparent:true}))
    m.rotation.x=-Math.PI/2;scene.add(m);return m
  })
  return sim=>{
    const x=sim.d.xipos
    const [a,b,c]=sim.center
    key.target.position.set(a,b,c)
    key.position.set(a+4,b+8,c+2)
    shadows.forEach((m,i)=>{
      const j=3*(i+1),h=Math.max(0,x[j+1]-y-.08)
      m.position.set(x[j],y+.003,x[j+2]);m.scale.setScalar((i===1?.88:.54)+h*.5)
      m.material.opacity=.57*Math.exp(-6*h);m.visible=h<.94
    })
  }
}
