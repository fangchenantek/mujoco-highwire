const {sin,cos,sqrt,atan2,acos,abs,min,max}=Math
const clip=(n,a,b)=>min(b,max(a,n))
const thigh=sqrt(.432**2-.045**2),shin=sqrt(.445**2-.045**2)
const sides=['R','L']

// Wrist position and Jacobian columns relative to the shoulder girdle.
// The pole has no motor. A couple at the wrists turns it via the two grips.
function armState(p,v,j,side,sign){
  const joints=['shoulder','swing','elbow'].map(name=>j[name+'.'+side])
  const [a,b,c]=joints.map(k=>p[k.q])
  const h2=.287*cos(b+c),z2=-.287*sin(b+c)
  const h=.319*cos(b)+h2,z=-.319*sin(b)+z2
  const x=sin(a)*h,y=-cos(a)*h
  const J=[[-y,x,0],[sin(a)*z,-cos(a)*z,-h],[sin(a)*z2,-cos(a)*z2,-h2]]
  const rate=[0,1,2].map(i=>J.reduce((sum,col,k)=>sum+col[i]*v[joints[k].v],0))
  return {joints,J,x:x+sign*.26,y,z,vx:rate[0],vy:rate[1],vz:rate[2]}
}

// Sagittal two-link IK supplies references only. Contact and tracking errors
// are left to MuJoCo; no qpos, qvel, foot weld or external stabilizing force.
function legIK(y,z){
  const knee=acos(clip((y*y+z*z-thigh*thigh-shin*shin)/(2*thigh*shin),-.7,.995))
  const hip=-atan2(z,y)-atan2(shin*sin(knee),thigh+shin*cos(knee))
  return [hip,knee,-hip-knee]
}
export class Recovery {
  constructor(sim){
    this.sim=sim
    this.j=sim.config.joints
    this.reset()
  }
  reset(){
    this.drive=this.bias=this.cool=0
    this.step=null
    this.lastStep=null
    this.squat=0
    this.poleTorque=0
    this.lean=0
    this.travel=[.226,-.226]
    this.lifts=[0,0]
    this.armed=true
    this.count=0
  }
  walk(direction){
    const narrow=this.travel[0]-this.travel[1]<.42
    const foot=(direction>0)===narrow?'R':'L'
    return this.request(foot)
  }
  request(side){
    const s=this.sim
    if(this.step||!s.assist||s.fallTime!==null||s.done||this.cool>0)return false
    const foot=side==='R'?0:1
    const z=s.d.xpos[3*s.config.bodies['Boot.'+side]+2]
    const gap=this.travel[0]-this.travel[1]
    const dz=(foot?1:-1)*(gap>.42?.086:-.086)
    this.armed=false
    this.step={foot,side,start:s.time,z,dz,initial:this.travel.slice(),air:false,landed:false}
    return true
  }
  targets(){
    const sim=this.sim,d=sim.d,p=d.qpos,dt=sim.dt
    const roll=2*atan2(p[6],p[3]),tilt=roll+p[7],rate=.7*d.qvel[5]-.3*d.qvel[0]/sim.config.height+d.qvel[6]
    const active=sim.assist&&sim.fallTime===null
    // Amplitude is a function of measured tilt and angular velocity, including
    // motion caused by wind or a collision that did not start as a hand push.
    const risk=active?clip((abs(tilt)+.18*abs(rate)-.038)*5.5,0,1):0
    const side=active?clip(-(tilt+.18*rate)*5,-1,1):0
    this.drive+=(risk-this.drive)*dt/(risk>this.drive?.12:.24)
    this.bias+=(side-this.bias)*dt/.16
    this.cool=max(0,this.cool-dt)
    if(this.drive<.18&&!this.step)this.armed=true
    if(!active&&this.step){
      this.step=null;this.cool=.85
    }
    if(active&&this.armed&&!this.step&&this.cool<=0&&this.drive>.45&&p[1]>.775&&d.sensordata[0]+d.sensordata[1]>660){
      this.request(this.bias>0?'L':'R')
    }
    this.squat=.107*this.drive
    this.lean=.28*this.drive
    this.lifts.fill(0)
    this.transfer=0
    if(!this.step)return
    const m=this.step,t=(sim.time-m.start)/1.32
    const ease=v=>{v=clip(v,0,1);return v*v*(3-2*v)}
    const weight=ease(t/.51)-ease((t-.97)/.58)
    const stride=ease((t-.49)/.47)
    const shift=(m.foot?.077:-.104)*weight + m.dz*.5*ease((t-.97)/.58)
    this.squat=max(this.squat,.081*weight)
    this.lean=this.lean*(1-weight)+(m.foot?.185:-.084)*weight
    this.transfer=ease((t-.41)/.2)-ease((t-.85)/.18)
    this.lifts[m.foot]=.086*sin(Math.PI*stride)**2
    for(let i=0;i<2;i++)this.travel[i]=m.initial[i]-shift+(m.foot===i?m.dz*stride:0)
    const id=sim.config.bodies['Boot.'+m.side]
    if(d.sensordata[m.foot]<5&&d.xpos[3*id+1]>.142)m.air=true
    if(m.air&&!m.landed&&t>.78&&d.sensordata[m.foot]>100&&abs(d.xpos[3*id+2]-m.z)>.04){
      m.landed=true
      this.count++
      this.lastStep=m.side
    }
    if(t>=1.55){this.step=null;this.cool=.85}
  }
  measurePole(){
    const {qpos:p,qvel:v}=this.sim.d
    const r=armState(p,v,this.j,'R',-1),l=armState(p,v,this.j,'L',1)
    this.arms=[r,l]
    const x=l.x-r.x,y=l.y-r.y
    const rr=max(.01,x*x+y*y)
    this.tilt=atan2(y,x)
    this.rate=(x*(l.vy-r.vy)-y*(l.vx-r.vx))/rr
    this.armX=x/rr
    this.armY=y/rr
  }
  carry(command){
    const {d,config:{pole}}=this.sim
    const [r,l]=this.arms
    // Translation, depth and yaw are controlled independently of the roll
    // command. Lift both hands when crouching to leave room for the low arm.
    const lift=.058*this.drive+.033*this.transfer
    const fx=-3800*(r.x+l.x)-200*(r.vx+l.vx)
    const fy=3800*(2*(lift-pole.drop)-r.y-l.y)-200*(r.vy+l.vy)+pole.mass*9.81/2
    const stop=this.tilt-clip(this.tilt,-.49,.49)
    this.poleTorque=clip(command,-105,105)
    const torque=this.poleTorque-4*this.rate-2100*stop-(stop?75*this.rate:0)
    for(let i=0;i<2;i++){
      const arm=this.arms[i],sign=i?1:-1
      const x=fx-sign*torque*this.armY,y=fy+sign*torque*this.armX
      const z=6800*(pole.reach-arm.z)-370*arm.vz
      for(let k=0;k<3;k++){
        const j=arm.joints[k],[jx,jy,jz]=arm.J[k]
        d.ctrl[j.u]=d.qfrc_bias[j.v]-d.qfrc_passive[j.v]+jx*x+jy*y+jz*z
      }
    }
  }
  control(){
    const {sim,j}=this,{d,config:c}=sim
    const p=d.qpos,v=d.qvel,bias=d.qfrc_bias,ctrl=d.ctrl
    this.targets()
    const servo=(joint,target,k,b,tau=0)=>{
      ctrl[joint.u]=bias[joint.v]+tau+k*(target-p[joint.q])-b*v[joint.v]
    }
    servo(j.bend,this.lean,4900,245)
    const pos=d.xpos
    const support=sides.map(side=>pos[3*c.bodies['Boot.'+side]+2]+.043)
    const cz=sim.systemCOM(2)
    const load=clip((cz-support[1])/max(.18,support[0]-support[1]),0,1)
    for(let i=0;i<2;i++){
      const side='.'+sides[i]
      const lift=this.lifts[i]
      const [hip,knee,ankle]=legIK(c.height-.129-this.squat-lift,this.travel[i])
      const share=(i?1-load:load)
      const airborne=this.step?.foot===i
      // As the swing foot unloads, move its share onto the stance foot at
      // the projected COM. Torques are bounded by the actual ankle motor.
      const moment=bone=>{
        const z=pos[3*c.bodies[bone+side]+2]
        return c.mass*9.81*((1-this.transfer)*share*(support[i]-z)+this.transfer*(airborne?0:cz-z))
      }
      const rollLoad=(1-this.transfer)*share+this.transfer*(airborne?0:1)
      const lateral=.6*rollLoad*c.mass*9.81
      servo(j['abduct'+side],0,35000,200,lateral*pos[3*c.bodies['Thigh'+side]])
      servo(j['twist'+side],0,21350,112,0)
      servo(j['bank'+side],0,18550,76,lateral*pos[3*c.bodies['Boot'+side]])
      servo(j['hip'+side],hip,13200,280,moment('Thigh'))
      servo(j['knee'+side],knee,11500,180,moment('Shin'))
      const pitch=2*atan2(p[4],p[3])
      const pitchCorrection=clip(2400*pitch+435*v[3],-140,140)
      servo(j['ankle'+side],ankle,8600,94,moment('Boot')+pitchCorrection*clip(d.sensordata[i]/500,0,1))
    }
  }
}
