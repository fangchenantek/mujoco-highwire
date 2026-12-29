import {build} from 'esbuild'
import fs from 'node:fs'
const text=path=>fs.readFileSync(path,'utf8')
const code=(await build({
  entryPoints:['main.js'],bundle:true,minify:true,write:false,
  loader:{'.svg':'text','.xml':'text','.wasm':'binary'},external:['module'],
  define:{'import.meta.url':'location.href',__PLAY__:JSON.stringify(text('play.py')),__PHYSICS__:JSON.stringify(text('physics.js')),__DESIGN__:JSON.stringify(text('design.py')),__RECOVERY__:JSON.stringify(text('recovery.js')),__GAME__:JSON.stringify(text('arena.js'))},
  target:'chrome110',legalComments:'inline'
})).outputFiles[0].text
const notice=['LICENSE','NOTICE.md','licenses/V61-MIT.txt','licenses/THREE.txt','licenses/LICENSE','licenses/LICENSES_THIRD_PARTY.md']
  .map(path=>path+'\n\n'+text(path)).join('\n\n').replaceAll('-->','-- >')
const html=text('index.template')
  .replace('/*BALANCE*/',()=>text('balance.css')+'\n'+text('telemetry.css'))
  .replace('/*APP*/',()=>code.replace(/<\/script/gi,'<\\/script'))
  .replace('</html>',()=>'<!-- Three.js MIT and MuJoCo Apache-2.0 notices\n'+notice+'-->\n</html>')
fs.writeFileSync('老方走钢丝.html',html)
console.log('Offline MuJoCo and Three.js bundle',html.length)
