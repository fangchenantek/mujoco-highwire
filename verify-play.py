"""Compare the compact Python policy to MuJoCo WASM's actual pre-limit JS lateral commands."""
import json
import subprocess
from pathlib import Path
from play import play

base = Path(__file__).resolve().parent
sample = """
import load from '@mujoco/mujoco'
import fs from 'node:fs'
import {Balance} from './physics.js'
const s=new Balance(await load(),fs.readFileSync('balance.xml','utf8'),JSON.parse(fs.readFileSync('feedback.json')))
for (let trial=0;trial<4;trial++){
  s.reset()
  s.breeze=trial<2
  s.windPower=trial===1?4:1
  s.direction=trial===1?176:0
  for(let t=0;t<1250;t++){
    if(t===220){
      if(trial===0)s.push(1,55)
      if(trial===1)s.oil()
      if(trial===2)s.launch('basketball',-1)
      if(trial===3)s.push(-1,165,{name:'Head',point:[0,1.78,-1.43]})
    }
    const p=Array.from(s.d.qpos.subarray(0,10)),v=Array.from(s.d.qvel.subarray(0,9))
    s.step()
    console.log(JSON.stringify([p,v,s.motion.tilt,s.motion.rate,[s.d.ctrl[0],s.armCommand]]))
  }
}
"""
rows=subprocess.check_output(['node','--input-type=module','-e',sample],cwd=base).splitlines()
errors=[]
for row in rows:
    p,v,t,w,u=json.loads(row)
    predicted=play(p,v,t,w)
    assert len(predicted)==len(u)==2
    errors.extend(abs(x-y) for x,y in zip(predicted,u))
print(len(rows),'states,',len(errors),'torques. Max error:',max(errors),'N m')
assert len(rows)==5000 and max(errors)<1e-8
