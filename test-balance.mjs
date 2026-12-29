import load from '@mujoco/mujoco'
import {Balance} from './physics.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const sim=new Balance(await load(),fs.readFileSync('balance.xml','utf8'),JSON.parse(fs.readFileSync('feedback.json','utf8')))
const test=(force=0,dir=1,assist=true,breeze=false,n=1,pre=.5,post=6)=>{
  sim.reset();sim.assist=assist;sim.breeze=breeze
  sim.advance(pre)
  if(force)for(let i=0;i<n;i++){
    sim.push(dir,force)
    if(i<n-1)sim.advance(.23)
  }
  sim.advance(post)
  const s=sim.read()
  console.log(force*dir+' N x'+n,'lqr',assist,'wind',breeze,s.mode,s.angle.toFixed(3),'peak',s.peak.toFixed(1),'saved',s.recoveries,'height',s.position[1].toFixed(3),s.soleForces.map(Math.round),'fall',s.fall)
  return s
}
const still=test(0,1,true,false,1,1,60)
assert(Math.abs(still.soleForces[0]+still.soleForces[1]-118*9.81)<1)
assert.equal(test(0,1,true,true,1,1,120).mode,'standing')
for(const dir of [1,-1]){
 for(const wind of [false,true]){
   for(const force of [20,45,55,75]){
     // Allow the stance transfer to finish and the two-foot hold to settle.
     const result=test(force,dir,true,wind,1,.5,7)
     assert.equal(result.recoveries,1)
     assert(Math.abs(result.angle)<2)
   }
   assert.equal(test(165,dir,true,wind).mode,'fallen')
 }
 assert.equal(test(45,dir,false).mode,'fallen')
 assert.equal(test(55,dir,true,false,3).mode,'fallen')
}
sim.reset();sim.assist=true;sim.breeze=false
sim.advance(.4)
sim.push(1,55)
sim.advance(.10)
assert.equal(sim.force,55)
sim.pause=true
const pose=sim.d.qpos.slice()
sim.advance(6)
assert.deepEqual(sim.d.qpos.slice(),pose)
sim.pause=false
sim.advance(.042)
assert.equal(sim.force,0)
sim.push(-1,55)
sim.advance(6)
assert.equal(sim.saved,1)
// Two-hand grip can arrest a fall even after a 1 s delay.
for(const delay of [.5,1,1.25]){
  sim.reset();sim.advance(.6)
  sim.push(1,120);sim.advance(delay);sim.push(-1,120);sim.advance(7)
  assert.equal(sim.mode,delay<=1?'standing':'fallen')
  console.log('120 N counter-push after',delay,'s',sim.mode)
}
console.log('PASS')
