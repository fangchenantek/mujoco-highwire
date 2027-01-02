import fs from 'node:fs'
import {build} from 'esbuild'
import {gzipSync} from 'node:zlib'
fs.mkdirSync('output',{recursive:true})
const read=f=>fs.readFileSync(f,'utf8')
const code=(await build({entryPoints:['endo-entry.js'],write:false,bundle:true,minify:true,legalComments:'inline',external:['module'],loader:{'.wasm':'binary','.xml':'text'},define:{'import.meta.url':'location.href'},target:'chrome110'})).outputFiles[0].text
const payload=gzipSync(fs.readFileSync('Endo.glb'),{level:4}).toString('base64')
const notices=['LICENSE','licenses/V61-MIT.txt','licenses/THREE.txt','licenses/LICENSE','licenses/LICENSES_THIRD_PARTY.md'].map(read).join('\n').replaceAll('-->','-- >')
fs.writeFileSync('output/Highwire.html',read('lab.html').replace('/*CSS*/',()=>read('lab.css')).replace('/*MODEL*/',()=>payload).replace('/*APP*/',()=>code.replace(/<\/script/gi,'<\\/script')).replace('</html>',()=>'<!-- Endo.glb is a separate user-provided asset. Code notices:\n'+notices+'-->\n</html>'))
