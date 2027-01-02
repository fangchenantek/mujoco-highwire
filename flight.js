// Keep 1.25 s of lead-in, every 8 ms of descent and 0.8 s after contact.
// Recorded views reference no mutable MuJoCo arrays. Seeking never advances
// the solver or rewrites the final resting state.
export function flightRecorder(sim){
  const $=id=>document.getElementById(id)
  const interval=4*sim.dt,buffer=[]
  const seek=$('seekFall')
  let cursor=null,playing=false
  sim.onRecord=()=>{
    if(sim.touchTime!==null&&sim.time-sim.touchTime>.8)return
    if(sim.fallTime===null&&sim.height>.64&&!sim.defending){
      if(buffer.length)buffer.length=0
      return
    }
    const f=Object.create(sim)
    f.d={}
    for(const k of ['qpos','qvel','xpos','xmat','xipos','xquat'])f.d[k]=sim.d[k].slice()
    for(const k of ['ticks','release','wind','windZ','windN','heading','fallTime','touchTime',
      'groundForce','groundPeak','firstContact','impactSpeed','groundParts'])f[k]=sim[k]
    f.center=[0,1,2].map(i=>sim.systemCOM(i))
    f.loads=Array.from(sim.d.sensordata)
    f.graspErrors=sim.config.pole.sites.map(([a,b])=>{
      const x=sim.d.site_xpos
      return Math.hypot(...[0,1,2].map(i=>x[3*a+i]-x[3*b+i]))
    })
    f.parts=sim.parts.map(row=>({...row}))
    const R=f.d.xmat,i=sim.config.chest*9
    f.angle=f.tiltAngle()
    f.bar=Math.asin(Math.max(-1,Math.min(1,R[9*sim.config.rod+3])))
    f.mode=f.touchTime!==null?'impact':f.fallTime!==null?'falling':'tipping'
    f.restPose=''
    buffer.push(f)
    if(sim.fallTime===null&&buffer.length>1.25/interval)buffer.shift()
  }
  function show(t){
    cursor=Math.min(+seek.max,Math.max(0,t))
    seek.value=cursor
    $('watchClock').textContent=frame().time.toFixed(2)+' s'
    if(cursor>=+seek.max)play(false)
  }
  function play(active){
    playing=active
    $('playFall').textContent=active?'暂停':'播放'
  }
  function frame(){return cursor===null?null:buffer[Math.round(cursor)]}
  function close(){
    cursor=null;playing=false
    $('flightControls').hidden=true
    $('view').classList.remove('watching')
  }
  function open(){
    if(!buffer.length||!sim.done)return
    $('flightControls').hidden=false
    $('view').classList.add('watching')
    seek.max=buffer.length-1
    show(0);play(true)
  }
  return {frame,open,close,reset(){close();buffer.length=0},
    seek(){play(false);show(+seek.value)},
    toggle(){if(cursor>=+seek.max)show(0);play(!playing)},
    tick(dt){if(!playing)return false;show(cursor+dt*.25/interval);return true}}
}
