import {start} from './lab.js'
import load from '@mujoco/mujoco'
import wasmBinary from '@mujoco/mujoco/mujoco.wasm'
import xml from './balance.xml'
import config from './feedback.json'
import {Balance} from './physics.js'
import {endo} from './endo.js'
load({wasmBinary}).then(mj=>start(new Balance(mj,xml,config),endo)).catch(error=>{
  console.error(error)
  document.getElementById('loading').textContent='载入失败 · '+error.message
})
