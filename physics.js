import {Recovery} from './recovery.js'
// MuJoCo owns the full trajectory. Only motor torques and external forces are set here.
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
const deg=180/Math.PI
export class Balance {
  constructor(mj,xml,config,Controller=Recovery){
    this.mj=mj
    this.model=mj.MjModel.from_xml_string(xml)
    this.d=new mj.MjData(this.model)
    this.config=config
    this.dt=config.step
    this.assist=true
    this.breeze=false
    this.dropPole=true
    this.strength=config.g1?20:55
    this.throwSpeed=10
    this.windPower=6
    this.direction=0
    this.randomWind=false
    const b=config.bodies
    this.windShares=config.g1?[[b.Spine,.84],[b.Hips,.16]]:[[b.Spine,.7],[b.Head,.14],[b.Hips,.16]]
    this.names=Object.fromEntries(Object.entries(b).map(([name,id])=>[id,name]))
    this.slots=config.slots.map(s=>({...s}))
    this.byId=Object.fromEntries(this.slots.map(s=>[s.id,s]))
    this.motion=new Controller(this)
    this.speed=1
    this.reset()
  }
  reset(){
    this.mj.mj_resetData(this.model,this.d)
    this.motion.reset()
    this.windTape=null
    this.hand=this.impact=this.gust=null
    this.parts=Object.entries(this.config.bodies).map(([name,id])=>({name,id,ext:0,inner:0,peak:0}))
    this.pulses=[]
    this.oiledAt=-10
    this.grip(1.14)
    this.inFlight=this.hits=this.throws=0
    for(const s of this.slots){
      s.active=false
      this.model.body_gravcomp[s.id]=1
    }
    this.lastPart=null
    this.windN=this.windZ=this.heading=0
    this.ticks=0
    this.remainder=0
    this.pause=false
    this.done=false
    this.pushCount=0
    this.saved=0
    this.defending=false
    this.peak=0
    this.settled=0
    this.lastPush=-10
    this.lastStrength=0
    this.fallTime=this.touchTime=null
    this.restTicks=this.groundForce=this.groundPeak=0
    this.groundParts=[]
    this.firstContact=''
    this.restPose=''
    this.impactSpeed=null
    this.lastSupport=0
    this.release=false
    this.lastRescue=-10
    this.wind=0
    this.force=0
    this.applyWind()
    this.update()
  }
  // 把击中位置存到刚体质心坐标系，推的过程中手会跟着这个点走。
  push(sign,force=this.strength,hit=null){
    if(this.fallTime!==null||this.done)return
    const value=clamp(+force,5,220)*Math.sign(sign)
    if(!Number.isFinite(value)||!value)return
    const name=hit?.name||'Spine',id=this.config.bodies[name]
    if(!id)return
    const d=this.d, R=d.xmat, k=9*id
    const r=[0,1,2].map(i=>hit?hit.point[i]-d.xipos[3*id+i]:0)
    const local=[0,1,2].map(j=>R[k+j]*r[0]+R[k+3+j]*r[1]+R[k+6+j]*r[2])
    this.hand={id,name,local,value,start:this.time,defaultPoint:!hit,ticks:Math.round(.14/this.dt)}
    this.pulses.push(this.hand)
    this.pause=false
    this.pushCount++
    this.disturb(name,value)
  }
  offset(pulse){
    const R=this.d.xmat,k=9*pulse.id,[x,y,z]=pulse.local
    return [k,k+3,k+6].map(i=>R[i]*x+R[i+1]*y+R[i+2]*z)
  }
  disturb(name,value=0){
    if(!this.defending)this.peak=0
    this.settled=0
    this.defending=true
    this.lastPush=this.time
    this.lastStrength=value
    this.lastPart=name
  }
  // 在命中点施力。把力平移到质心时还需要附加力矩 r × F。
  applyPushes(){
    this.force=0
    const f=this.d.xfrc_applied
    for(let i=this.pulses.length-1;i>=0;i--){
      const pulse=this.pulses[i],k=pulse.id*6
      const [,ry,rz]=this.offset(pulse),fx=pulse.value
      f[k]+=fx
      f[k+4]+=rz*fx
      f[k+5]-=ry*fx
      this.force+=fx
      if(--pulse.ticks===0)this.pulses.splice(i,1)
    }
  }
  // 阵风由两个随机目标和光滑插值生成，沿最短角度过渡，停表时风也暂停。
  applyWind(){
    const t=this.time
    let magnitude=this.windPower,heading=this.direction
    if(this.randomWind){
      if(!this.gust||t>=this.gust.end){
        const prev=this.gust
        const a=prev?prev.to:this.direction
        this.gust={start:t,end:t+.8+Math.random()*2.4,
          a,to:a+(Math.random()-.5)*360,
          from:prev?prev.next:.45,next:.06+.94*Math.random()}
      }
      const g=this.gust,u=(t-g.start)/(g.end-g.start),w=u*u*(3-2*u)
      heading=g.a+(g.to-g.a)*w
      magnitude*=g.from+(g.next-g.from)*w
    }else this.gust=null
    this.heading=((heading%360)+360)%360
    this.windN=this.breeze?magnitude:0
    this.wind=this.windN*Math.cos(heading/deg)
    this.windZ=this.windN*Math.sin(heading/deg)
    const f=this.d.xfrc_applied
    for(const [id,share] of this.windShares){
      f[6*id]+=this.wind*share
      f[6*id+2]+=this.windZ*share
    }
  }
  // 两个接触几何体都改，避免较高的摩擦系数在混合时覆盖油膜。
  grip(mu){
    for(const index of this.config.grips)this.model.geom_friction[3*index]=mu
    this.mu=mu
  }
  oil(){
    if(this.fallTime!==null||this.done)return
    this.oiledAt=this.time
    this.grip(.012)
    this.pause=false
  }
  // 指定飞行时间，反求抵达目标的初速。离手后只由 MuJoCo 积分。
  launch(kind,sign,hit=null,speed=this.throwSpeed){
    if(this.fallTime!==null||this.done)return
    const choices=this.slots.filter(s=>s.kind===kind)
    const s=choices.find(s=>!s.active)
    if(!s||choices.some(p=>p.active&&this.time-p.start<.1))return false
    const {d,model}=this,q=d.qpos,v=d.qvel
    const aim=hit?hit.point.slice():Array.from(d.xipos.subarray(3*this.config.chest,3*this.config.chest+3))
    const dx=sign*3.65,dz=-.92,T=Math.hypot(dx,dz)/clamp(speed,5,22)
    const y0=Math.max(.48,aim[1]-.36)
    q.set([aim[0]-dx,y0,aim[2]-dz,1,0,0,0],s.q)
    v.set([dx/T,(aim[1]-y0)/T+4.905*T,dz/T,2.5,4,sign*(kind==='banana'?15:7)],s.v)
    model.body_gravcomp[s.id]=0
    Object.assign(s,{active:true,start:this.time,hit:null})
    this.inFlight++
    this.throws++
    this.pause=false
    return true
  }
  park(s){
    this.model.body_gravcomp[s.id]=1
    this.d.qpos.set(this.model.qpos0.subarray(s.q,s.q+7),s.q)
    this.d.qvel.fill(0,s.v,s.v+6)
    this.inFlight--
    s.active=false
  }
  // 只把求解器产生的角色接触计为命中。打空、擦过钢索、物体互撞均不计。
  impacts(){
    const {model,d}=this,contacts=d.contact
    let touched=false
    for(let i=0;i<d.ncon;i++){
      const c=contacts.get(i)
      const a=model.geom_bodyid[c.geom1],b=model.geom_bodyid[c.geom2]
      const s=this.byId[a]||this.byId[b],name=this.names[this.byId[a]?b:a]
      const solid=c.efc_address>=0
      c.delete()
      if(!s||!name||!solid)continue
      touched=true
      if(s.hit||this.fallTime!==null)continue
      this.hits++
      s.hit=name
      this.impact={name,kind:s.kind,time:this.time,peak:0}
      this.disturb(name)
    }
    contacts.delete()
    for(const s of this.slots)if(s.active&&(d.qpos[s.q+1]<-14||this.time-s.start>4))this.park(s)
    return touched
  }
  // cfrc 使用 [力矩, 力] 布局。外力含接触，内力是与父刚体间的传力。
  sampleLoads(){
    const {mj,model,d}=this
    mj.mj_rnePostConstraint(model,d)
    for(const row of this.parts){
      const i=row.id*6+3,e=d.cfrc_ext,f=d.cfrc_int
      row.ext=Math.hypot(e[i],e[i+1],e[i+2])
      row.inner=Math.hypot(f[i],f[i+1],f[i+2])
      row.peak=Math.max(row.peak,row.ext)
      if(this.impact?.name===row.name&&this.time-this.impact.time<.08){
        this.impact.peak=Math.max(this.impact.peak,row.ext)
      }
    }
  }
  get time(){return this.ticks*this.dt}
  // The pole is a separate free body. Include its mass, exclude projectiles.
  systemCOM(axis){
    const {d,config:c}=this
    if(this.release)return d.subtree_com[3*c.bodies.Hips+axis]
    return ((c.mass-c.pole.mass)*d.subtree_com[3*c.bodies.Hips+axis]+c.pole.mass*d.xipos[3*c.rod+axis])/c.mass
  }
  solve(){
    const {model,d,mj}=this
    // A retained pole can strike first and transfer its impulse through both
    // wrists. Resolve the approach and impact without changing the 500 Hz clock.
    if(this.config.g1&&this.fallTime!==null&&
       (d.qpos[1]<-18.5||d.qpos[37]<-17.9)&&
       (this.touchTime===null||this.time-this.touchTime<.32)){
      const opt=model.opt
      try{
        opt.timestep=this.dt/6
        for(let k=0;k<6;k++){
          const vy=d.qvel[1]
          mj.mj_step(model,d)
          this.ground(1/6,this.time+(k+1)*this.dt/6)
          if(this.touchTime!==null&&this.impactSpeed===null)this.impactSpeed=-vy
        }
      }finally{opt.timestep=this.dt;opt.delete()}
      return true
    }
    mj.mj_step(model,d)
    return false
  }
  // Includes the free pole, wrists, warm start, welds, time and projectiles.
  posture(){
    const i=this.config.chest*9,r=this.d.xmat
    if(this.config.g1){
      const x=r[i+3],y=r[i+4],z=r[i+5]
      if(Math.abs(z)>=Math.max(Math.abs(x),Math.abs(y)))return z>0?'躯干直立':'躯干倒置'
      return Math.abs(y)>Math.abs(x)?'侧卧':x>0?'仰卧':'俯卧'
    }
    const x=r[i+3],y=r[i+4],z=r[i+5]
    if(Math.abs(z)>=Math.max(Math.abs(x),Math.abs(y)))return z>0?'仰卧':'俯卧'
    if(Math.abs(x)>Math.abs(y))return '侧卧'
    return y>0?'躯干直立':'躯干倒置'
  }
  ground(fraction=1,at=this.time){
    const {model,d,config:c}=this
    const contacts=d.contact
    let load=0
    const parts=new Set()
    for(let i=0;i<d.ncon;i++){
      const hit=contacts.get(i),a=hit.geom1,b=hit.geom2,k=hit.efc_address
      hit.delete()
      if((a!==c.floor&&b!==c.floor)||k<0)continue
      const name=this.names[model.geom_bodyid[a===c.floor?b:a]]
      if(!name||name==='Pole')continue
      const force=d.efc_force[k] // elliptic cone, first row is the contact normal
      if(force>.01){parts.add(name);load+=force}
    }
    contacts.delete()
    this.groundParts=[...parts]
    this.groundForce=load
    this.groundPeak=Math.max(this.groundPeak,load)
    if(load>0&&this.touchTime===null){
      this.touchTime=at
      this.firstContact=this.groundParts[0]
    }
    if(this.touchTime===null)return
    let quiet=load>200&&Math.hypot(...d.qvel.subarray(0,3))<.045
    for(let i=3;i<6+model.nu;i++)if(Math.abs(d.qvel[i])>.28)quiet=false
    this.restTicks=quiet?this.restTicks+fraction:0
    if(this.restTicks*this.dt>.55){
      this.done=this.pause=true
    }
  }
  // 侧向反馈与各关节的姿势伺服并行，只向电机写入力矩。
  tiltAngle(){
    const r=this.d.xmat,i=this.config.chest*9+(this.config.g1?2:1)
    return Math.atan2(-r[i],r[i+3])
  }
  control(){
    const {d,config:c}=this
    if(c.g1){
      if(this.fallTime===null)this.motion.control()
      else d.ctrl.fill(0)
      return {tilt:Math.asin(clamp(d.xmat[9*c.rod+3],-1,1)),rate:d.qvel[40]}
    }
    const p=d.qpos,v=d.qvel
    // 从自由基座的四元数中取横滚角，估算支撑点侧偏。
    const roll=2*Math.atan2(p[6],p[3])
    const offset=clamp(p[0]+c.height*Math.sin(roll),-.1,.1)
    const ctrl=d.ctrl
    let tilt=0,rate=0
    if(this.fallTime!==null){
      // Passive joint damping and limits remain active after loss of support.
      ctrl.fill(0)
    }else{
      this.motion.control()
      this.motion.measurePole()
      tilt=this.motion.tilt;rate=this.motion.rate
      let torque
      if(this.assist){
        // 每 2 ms 计算腰部力矩和双手的目标力偶。杆上没有电机。
        const feedback=k=>{
          const position=k[0]*(roll-offset)+k[1]*p[7]+k[2]*tilt
          // Blend measured roll rate with lateral translation as the hips can now swing.
          const velocity=k[3]*(.7*v[5]-.3*v[0]/c.height)+k[4]*v[6]+k[5]*rate
          return -(position+velocity)
        }
        ctrl[c.joints.waist.u]=feedback(c.gain[0])
        torque=feedback(c.gain[1])
      } else {
        ctrl[0]=-1000*p[7]-100*v[6]
        torque=-500*tilt-100*rate
      }
      this.armCommand=torque
      this.motion.carry(torque)
    }
    return {tilt,rate}
  }
  step(){
    const {d}=this,p=d.qpos,v=d.qvel
    const {tilt,rate}=this.control()
    if(this.mu<1&&this.time-this.oiledAt>=7)this.grip(1.14)
    d.xfrc_applied.fill(0)
    this.applyWind()
    this.applyPushes()
    const vy=v[1]
    const sampledGround=this.solve()
    this.ticks++
    const hit=this.inFlight&&this.impacts()
    if(hit||this.ticks%10===0)this.sampleLoads()
    if(!Number.isFinite(p[1]) || Math.abs(this.time-d.time)>.01)throw Error('物理求解异常，请重新加载实验')
    const angle=this.config.g1?this.tiltAngle()*deg:(2*Math.atan2(p[6],p[3])+p[7])*deg
    const soles=d.sensordata
    const support=soles[0]+soles[1]

    if(this.fallTime===null&&support>=10)this.lastSupport=this.time
    if(this.fallTime===null && (this.config.g1?(p[1]<.50&&support<10||p[1]<.28):p[1]<-.18&&support<10)){
      this.fallTime=this.time
      this.motion.step=null
      this.motion.poleTorque=0
      if(this.dropPole){d.eq_active.fill(0);this.release=true}
      this.defending=false
    }
    if(this.defending){
      this.peak=Math.max(this.peak,Math.abs(angle))
      const stable=!this.motion.step&&this.time-this.lastPush>.46 && Math.abs(angle)<2+Math.min(7,Math.abs(this.wind)*1.42) && Math.abs(tilt)<.094+Math.min(.36,Math.abs(this.wind)*.085) &&
        Math.abs(v[this.config.g1?3:5])<.065 && Math.abs(v[this.config.g1?19:6])<.14 && Math.abs(rate)<.23 && support>(this.config.g1?215:700) && p[1]>(this.config.g1?.67:.87)
      this.settled=stable?this.settled+1:0
      if(this.settled*this.dt>=.40){
        this.defending=false
        this.saved++
        this.lastRescue=this.time
      }
    }
    if(this.fallTime!==null){
      if(!sampledGround)this.ground()
      if(this.touchTime!==null&&this.impactSpeed===null)this.impactSpeed=-vy
      if(this.done){this.restPose=this.posture();this.sampleLoads()}
    }
    if(this.ticks%4===0)this.onRecord?.()
    if(this.ticks%10===0||this.done)this.onSample?.(this)
  }
  advance(dt){
    if(this.pause||this.done)return
    this.remainder+=dt*this.speed
    let steps=Math.floor((this.remainder+1e-12)/this.dt)
    this.remainder-=steps*this.dt
    while(steps-->0&&!this.done)this.step()
    this.update()
  }
  update(){
    const {mj,model,d,config:c}=this
    mj.mj_forward(model,d)
    const b=d.xmat
    this.angle=this.tiltAngle()
    this.bar=Math.asin(clamp(b[c.rod*9+3],-1,1))
    this.height=d.qpos[1]
    this.loads=Array.from(d.sensordata)
    this.center=[0,1,2].map(axis=>this.systemCOM(axis))
    this.graspErrors=c.pole.sites.map(([a,b])=>{
      const x=d.site_xpos
      return Math.hypot(...[0,1,2].map(i=>x[3*a+i]-x[3*b+i]))
    })
    this.feet=['R','L'].map((side,i)=>{
      const k=3*c.bodies['Boot.'+side]
      return {x:d.xpos[k],y:d.xpos[k+1],z:d.xpos[k+2],load:this.loads[i]}
    })
    this.mode=this.done?'fallen':this.touchTime!==null?'impact':this.fallTime!==null?'falling':
      this.pause?'paused':(Math.abs(this.angle)>.53||this.height<(c.g1?.59:.782))?'tipping':
      this.force?'pushed':this.defending?'balancing':this.time-this.lastRescue<1.8?'recovered':'standing'
  }
  read(){
    return {engine:this.mj.mj_versionString(),mass:this.config.mass,step:this.dt,time:this.time,
      mode:this.mode,assist:this.assist,breeze:this.breeze,paused:this.pause,speed:this.speed,
      feet:this.feet,steps:this.motion.count,stepping:this.motion.step?.side??null,
      jointState:Object.fromEntries(Object.entries(this.config.joints).map(([name,j])=>
        [name,{degrees:this.d.qpos[j.q]*deg,torque:this.d.actuator_force[j.u]}])),
      position:Array.from(this.d.qpos.subarray(0,3)),center:this.center,angle:-this.angle*deg,
      pole:this.bar*deg,gripErrorM:this.graspErrors,handTorque:this.motion.poleTorque,
      waist:this.d.qpos[this.config.g1?20:7]*deg,soleForces:this.loads,
      torque:Array.from(this.d.actuator_force),strength:this.strength,push:this.force,
      target:this.lastPart,impact:this.impact,windVector:[this.wind,this.windZ],windN:this.windN,heading:this.heading,
      randomWind:this.randomWind,windPower:this.windPower,parts:this.parts,mu:this.mu,
      oilLeft:Math.max(0,this.oiledAt+7-this.time),hits:this.hits,throws:this.throws,
      flying:this.slots.filter(s=>s.active).map(s=>({kind:s.kind,hit:s.hit,at:Array.from(this.d.qpos.subarray(s.q,s.q+3))})),
      activeWind:this.wind,peak:this.peak,pushes:this.pushCount,recoveries:this.saved,fall:this.fallTime,lastSupport:this.lastSupport,restPose:this.restPose,impactSpeed:this.impactSpeed,firstContact:this.firstContact,groundForce:this.groundForce,groundPeak:this.groundPeak,touch:this.touchTime,groundParts:this.groundParts}
  }
}
