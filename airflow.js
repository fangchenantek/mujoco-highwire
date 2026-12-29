import * as T from 'three'

// Streamlines lie in the scene, so the rig and buildings can occlude them.
// The weather control sets a force in N. Drift speed is a display scale in m/s.
export function airflow(scene){
 const count=158,steps=11,total=count*4*(steps+2)
 const xyz=new Float32Array(total*3),colors=new Float32Array(total*4)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage))
 geometry.setAttribute('color',new T.BufferAttribute(colors,4).setUsage(T.DynamicDrawUsage))
 const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({
   transparent:true,depthWrite:false,vertexColors:true,blending:T.NormalBlending
 }))
 lines.frustumCulled=false
 scene.add(lines)
 const seeds=Array.from({length:count},(_,i)=>({
   t:(.44+i*.61803399)%1,y:((.28+i*.412847)%1)*3.45-.78,
   z:((.78+i*.732058)%1)*5.3-2.65,k:.68+.55*((i*.85773)%1),wave:i*3.91
 }))
 let previous=0,phase=0
 function update(sim){
   const strength=sim.windN
   lines.visible=strength>.001
   if(sim.time<previous)phase=0
   const dt=Math.max(0,sim.time-previous)
   previous=sim.time
   if(!lines.visible){geometry.setDrawRange(0,0);return}
   const f=Math.sqrt(strength/30)
   const dx=sim.wind/strength,dz=sim.windZ/strength
   phase+=dt*(.56+f*4.7)
   const n=Math.min(count,Math.round(38+f*120))
   const tip=Math.min(1.65,Math.max(1,980/innerWidth))
   let head=0
   const origin=sim.d.qpos[2]
   function vertex(x,y,z,a){
     const i=head++
     xyz[3*i]=x;xyz[3*i+1]=y;xyz[3*i+2]=z
     colors[4*i]=.085;colors[4*i+1]=1;colors[4*i+2]=.53;colors[4*i+3]=a
   }
   for(let i=0;i<n;i++){
     const s=seeds[i],u=(s.t+phase*s.k/7)%1
     const along=u*7-3.5,side=s.z
     const length=(.65+f*.92)*s.k
     const fade=Math.min(1,u*12,(1-u)*12)*(.87+.13*f)*(i%3?.66:1)
     let x=0,y=0,z=0,alpha=0
     for(let j=0;j<=steps;j++){
       const w=j/steps,a=along-length*(1-w)
       const bend=.06*Math.sin(2.65*a+s.wave+phase*.21)
       const ox=x,oy=y,oz=z,oa=alpha
       if(j)vertex(x,y,z,alpha)
       x=dx*a-dz*side
       y=s.y+bend
       z=origin+dz*a+dx*side
       alpha=fade*w**1.5
       if(j){
         vertex(x,y,z,alpha)
         if(!(i%3)){
           vertex(ox,oy-.004*tip,oz,oa*.65)
           vertex(x,y-.004*tip,z,alpha*.65)
         }
       }
     }
     if(i%3===0){
       for(const sign of [-1,1]){
         vertex(x,y,z,alpha)
         vertex(x-dx*.057*tip,y+.023*tip*sign,z-dz*.057*tip,alpha*.92)
       }
     }
   }
   geometry.setDrawRange(0,head)
   geometry.attributes.position.needsUpdate=geometry.attributes.color.needsUpdate=true
 }
 update.count=()=>geometry.drawRange.count
 return update
}
