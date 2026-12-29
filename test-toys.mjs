import load from '@mujoco/mujoco'
import {Balance} from './physics.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const sim=new Balance(await load(),fs.readFileSync('balance.xml','utf8'),JSON.parse(fs.readFileSync('feedback.json','utf8')))
const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' vs '+b)
sim.breeze=false
function ready(){sim.reset();sim.advance(.4)}
const reaction=(name,point)=>{
 ready()
 sim.push(1,55,{name,point});sim.advance(.002)
 const i=sim.config.bodies[name]*6
 const f=sim.d.xfrc_applied
 near(f[i],55)
 near(f[i+4],(point[2]-sim.d.xipos[3*i/6+2])*55,.01)
 near(f[i+5],-(point[1]-sim.d.xipos[3*i/6+1])*55,.01)
 sim.advance(.08)
 const load=sim.parts.find(r=>r.name===name).ext
 if(name.startsWith('Boot'))assert(load>500)
 else near(load,55)
 sim.advance(.44)
 return sim.read().angle
}
const head=reaction('Head',[0,1.8,-1.47]),boot=reaction('Boot.R',[0,.07,-1.22])
console.log('55 N, head vs foot',head,boot)
assert(Math.abs(head)>Math.abs(boot)*2)
for(const sign of [-1,1])for(const kind of ['banana','baseball','basketball','bowling']){
 ready()
 const center=sim.center.slice()
 assert(sim.launch(kind,sign))
 sim.update()
 near(center[0],sim.center[0])
 assert.equal(sim.hits,0)
 sim.advance(.6)
 assert.equal(sim.hits,1)
 const row=sim.parts.find(r=>r.name===sim.impact.name)
 console.log(kind,sign,row.name,Math.round(row.peak)+' N')
 assert(row.peak>50)
 sim.advance(5)
 if(kind==='bowling')assert.equal(sim.mode,'fallen')
 else assert.equal(sim.inFlight,0)
}
ready()
sim.launch('baseball',-1,{point:[0,2.7,-1.5]})
sim.advance(5)
assert.equal(sim.hits,0)
assert.equal(sim.inFlight,0)
ready()
sim.oil()
for(const id of sim.config.grips)near(sim.model.geom_friction[id*3],.012)
sim.advance(7.1)
near(sim.mu,1.14)
sim.breeze=true
sim.windPower=6
ready();sim.advance(6)
assert.equal(sim.mode,'standing')
ready();sim.oil();sim.advance(6)
assert.equal(sim.mode,'fallen')
for(const a of [0,90,180,270,360]){
 sim.direction=a;ready()
 near(sim.wind,sim.windPower*Math.cos(a*Math.PI/180))
 near(sim.windZ,sim.windPower*Math.sin(a*Math.PI/180))
}
sim.randomWind=true
ready()
const w=sim.windN,h=sim.heading
sim.pause=true;sim.advance(1)
near(w,sim.windN);near(h,sim.heading)
sim.pause=false;sim.advance(1)
assert(w!==sim.windN&&h!==sim.heading)
assert(sim.windN<=sim.windPower&&sim.windN>=0)
console.log('Game dynamics PASS')
