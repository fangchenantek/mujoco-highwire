import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import load from '@mujoco/mujoco'
import {Balance} from '../physics.js'
import {mount,G1Controller} from './controller.js'
const c=JSON.parse(fs.readFileSync('output/g1/config.json'))
const mj=await load()
mount(mj,c,gunzipSync(fs.readFileSync('output/g1/meshes.gz')))
const s=new Balance(mj,c.xml,c,G1Controller)
import assert from 'node:assert/strict'
function reset(){
  s.breeze=false
  s.reset()
  s.advance(.4)
  assert.equal(s.model.nu,29)
  assert(Math.abs(s.loads[0]+s.loads[1]-9.81*c.mass)<1)
  assert(Math.max(...s.graspErrors)<.001)
}
for(const sign of [-1,1]){
  reset()
  s.push(sign,20)
  s.advance(6)
  assert.equal(s.saved,1)
  assert.equal(s.fallTime,null)
  reset()
  for(let j=0;j<3;j++){
    const z=s.d.qpos[2]
    assert(s.motion.walk(sign))
    const airborne=[false,false]
    for(let i=0;i<100;i++){
      s.advance(.05)
      s.feet.forEach((f,k)=>{if(f.load<1&&f.y>.042)airborne[k]=true})
      assert(s.d.ctrl.every((u,k)=>Math.abs(u)<=c.limits[k]))
    }
    assert(airborne.every(Boolean))
    assert(s.loads.every(f=>f>30))
    assert((s.d.qpos[2]-z)*sign>.015)
    assert.equal(s.motion.count,2*(j+1))
    assert.equal(s.fallTime,null)
  }
}
reset()
s.breeze=true
s.advance(6)
assert.equal(s.fallTime,null)
reset()
s.launch('basketball',1)
s.advance(2)
assert.equal(s.hits,1)
for(const release of [true,false]){
  reset()
  s.dropPole=release
  s.push(1,165)
  s.advance(15)
  assert(s.done&&s.touchTime>s.fallTime&&s.groundPeak>0)
  assert.equal(s.release,release)
  console.log({release,impact:s.impactSpeed,pose:s.restPose})
}
reset()
s.dropPole=false
s.oil()
assert.equal(s.mu,.012)
s.push(1,30)
s.advance(15)
assert(s.done)
console.log('G1 checks passed')
