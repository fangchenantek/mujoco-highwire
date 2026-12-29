import load from '@mujoco/mujoco'
import {Balance} from './physics.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const s=new Balance(await load(),fs.readFileSync('balance.xml','utf8'),JSON.parse(fs.readFileSync('feedback.json')))
const joints=s.config.joints
assert.equal(new Set(Object.values(joints).map(j=>j.u)).size,14)
const start=()=>{
  s.reset();s.breeze=false;s.assist=true;s.advance(.5)
}
for(const dir of [-1,1]){
  start()
  const selected=dir>0?1:0,foot=selected?'L':'R'
  s.push(dir,55)
  const initial=s.feet[selected].z
  let peakLift=0,low=1,maxBend=0,airTime=0
  const ranges={}
  for(let i=0;i<600;i++){
    s.advance(.01)
    const f=s.feet[selected]
    if(f.load<5&&s.feet[1-selected].load>700&&f.y>.14)airTime+=.01
    low=Math.min(low,s.height)
    peakLift=Math.max(peakLift,f.y-.116)
    maxBend=Math.max(maxBend,Math.abs(s.d.qpos[joints.bend.q]))
    for(const [name,j] of Object.entries(joints)){
      ranges[name]=Math.max(ranges[name]||0,Math.abs(s.d.qpos[j.q]-j.rest))
      assert(Number.isFinite(s.d.actuator_force[j.u]))
      assert(Math.abs(s.d.actuator_force[j.u])<=s.model.actuator_ctrlrange[2*j.u+1]+.001)
    }
  }
  assert(airTime>.1&&peakLift>.05&&low<.86&&maxBend>.10)
  assert(s.feet.every(f=>f.load>250))
  assert.equal(s.motion.count,1)
  assert.equal(s.motion.lastStep,foot)
  assert(Math.abs(s.feet[selected].z-initial)>.05)
  assert.equal(s.saved,1)
  assert.equal(s.fallTime,null)
  assert(Math.abs(s.angle)<.04)
  for(const side of ['R','L']){
    for(const kind of ['hip','knee','ankle','swing','elbow','shoulder']){
      const name=kind+'.'+side
      assert(ranges[name]>.03,name)
    }
  }
  console.log(foot,'one-foot support',airTime.toFixed(2),'s, lift',peakLift.toFixed(3),'m, hip minimum',low.toFixed(3),'m, final loads',s.loads.map(Math.round))
}
for(const dir of [1,-1]){
  start()
  const origin=s.d.qpos[2]
  for(let i=0;i<6;i++){
    assert(s.motion.walk(dir))
    s.advance(3.25)
    assert.equal(s.motion.count,i+1)
    assert.equal(s.fallTime,null)
  }
  const dz=s.d.qpos[2]-origin
  console.log('Six steps',dz.toFixed(3),'m')
  assert(dir*dz>.17)
}
start()
s.push(1,165);s.advance(5)
assert(s.done&&s.fallTime!==null)
console.log('Whole body PASS')
