import load from '@mujoco/mujoco'
import {Balance} from './physics.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const s=new Balance(await load(),fs.readFileSync('balance.xml','utf8'),JSON.parse(fs.readFileSync('feedback.json')))
const {pole,rod,bodies}=s.config
const start=()=>{s.breeze=false;s.reset();s.advance(.6)}
const loads=()=>['R','L'].map(side=>s.parts.find(p=>p.name==='Wrist.'+side).ext)
start()
assert.equal(s.model.body_parentid[rod],0)
assert.equal(s.model.neq,2)
assert(loads().every(n=>Math.abs(n-pole.mass*9.81/2)<.4))
console.log('Static palm loads (N)',loads())

// Removing only the hand constraints must release the pole in free fall.
const height=s.d.xpos[3*rod+1]
s.d.eq_active.fill(0)
s.advance(.2)
const drop=height-s.d.xpos[3*rod+1]
assert(Math.abs(drop-.5*9.81*.2**2)<.003)
console.log('Drop after 200 ms with both grips disabled (m)',drop)

for(const [target,force] of [['Spine',55],['Spine',-55],['Pole',55],['Wrist.L',55],['Wrist.R',-55],['Spine',165]]){
  start()
  const k=3*bodies[target],point=Array.from(s.d.xipos.subarray(k,k+3))
  if(target==='Pole')point[0]+=1.65
  s.push(Math.sign(force),Math.abs(force),{name:target,point})
  let error=0,rise=0,loadDifference=0
  for(let i=0;i<500&&!s.done;i++){
    s.advance(.01)
    const pos=s.d.xpos
    rise=Math.max(rise,Math.abs(pos[3*bodies['Wrist.R']+1]-pos[3*bodies['Wrist.L']+1]))
    error=Math.max(error,...s.graspErrors)
    const [r,l]=loads()
    loadDifference=Math.max(loadDifference,Math.abs(r-l))
  }
  assert(error<.001)
  assert(rise>.2&&loadDifference>20)
  if(force===165)assert(s.done&&s.fallTime!==null)
  else assert(s.saved===1&&s.fallTime===null)
  console.log(target,force,'N, max site error (mm)',(1000*error).toFixed(3),'wrist height difference (m)',rise.toFixed(3))
}
console.log('Two-hand grip PASS')
