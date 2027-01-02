// Position error in MuJoCo's tangent space. A free joint uses world translation
// and local angular coordinates (log of conjugate(reference) * measured).
function free(x,offset,ref,q,i){
  for(let j=0;j<3;j++)x[offset+j]=q[i+j]-ref[i+j]
  const [a,b,c,d]=ref.slice(i+3,i+7)
  const w=q[i+3],u=q[i+4],v=q[i+5],z=q[i+6]
  const r=a*w+b*u+c*v+d*z
  const rx=a*u-b*w-c*z+d*v,ry=a*v-c*w-d*u+b*z,rz=a*z-d*w-b*v+c*u
  const h=Math.hypot(rx,ry,rz)
  const scale=(r<0?-1:1)*(h<1e-9?2:2*Math.atan2(h,Math.abs(r))/h)
  x[offset+3]=rx*scale;x[offset+4]=ry*scale;x[offset+5]=rz*scale
}

export class G1Controller{
  constructor(sim){
    this.s=sim
    this.x=new Float64Array(82)
  }
  reset(){
    const {config:c,d}=this.s
    d.qpos.set(c.q)
    d.ctrl.set(c.bias)
    this.travel=0;this.count=0;this.step=null;this.cool=0
  }
  walk(direction){
    const s=this.s
    if(!s.assist||s.fallTime!==null||this.step||this.cool>0||s.done)return false
    if(Math.abs(s.d.qpos[2]+direction*s.config.stride)>7.15)return false
    // Re-anchor the next short translation to the measured pelvis position.
    this.travel=s.d.qpos[2]-s.config.q[2]
    this.step={direction,start:s.ticks,air:false}
    return true
  }
  reference(){
    const {config:c,d,ticks}=this.s,step=this.step
    this.cool=Math.max(0,this.cool-1)
    if(!step)return null
    const t=(ticks-step.start)*c.step/c.span
    const left=(t<1)===(step.direction>0)
    step.side=left?'L':'R'
    const b=left?7:13,load=d.sensordata[left?1:0]
    if(!step.air&&load<1&&d.xpos[3*b+1]>.042)step.air=true
    if(step.air&&load>20&&d.xpos[3*b+1]<.036){step.air=false;this.count++}
    if(t>=2){
      this.travel+=step.direction*c.stride
      this.step=null;this.cool=250
      return null
    }
    const path=c.paths[step.direction],a=t*.5*(path.length-1),i=Math.floor(a)
    return path[i].map((x,j)=>x+(path[i+1][j]-x)*(a-i))
  }
  control(){
    const {config:c,d,assist}=this.s
    const q=d.qpos,v=d.qvel,x=this.x
    const ref=this.reference(),target=ref||c.q
    free(x,0,target,q,0)
    for(let i=0;i<29;i++)x[6+i]=q[7+i]-target[7+i]
    free(x,35,target,q,36)
    x[2]-=this.travel;x[37]-=this.travel
    x.set(v.subarray(0,41),41)
    if(ref)for(let i=0;i<41;i++)x[41+i]-=ref[43+i]
    for(let i=0;i<29;i++){
      let u=ref?ref[84+i]:c.bias[i]
      const g=c.gain[i]
      if(assist){
        for(let j=0;j<82;j++)u-=g[j]*x[j]
        if(ref&&i<12)u-=300*x[6+i]+11.4*x[47+i]
      }else{
        // Local joint stiffness without feedback from the base or pole.
        u-=(i<15?270:55)*x[6+i]+(i<15?10:3)*v[6+i]
      }
      const speed=c.speed[i],vel=v[6+i]
      const cap=c.limits[i]*(u*vel<=0?1:Math.max(0,Math.min(1,(speed-Math.abs(vel))/(.35*speed))))
      d.ctrl[i]=Math.max(-cap,Math.min(cap,u))
    }
  }
}

export function mount(mj,c,pack){
  for(const item of c.mesh)if(c.files.includes(item.file))
    mj.FS.writeFile('/'+item.file,pack.subarray(item.offset,item.offset+item.length))
}
