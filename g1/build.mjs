import {build} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
const dest='output/site/g1/'
const read=f=>fs.readFileSync(f,'utf8')
fs.mkdirSync(dest,{recursive:true})
const hash=b=>createHash('sha256').update(b).digest('hex').slice(0,16)
function split(bytes){
 const parts=[],size=512*1024
 for(let i=0;i<bytes.length;i+=size){
   const part=bytes.subarray(i,i+size)
   const name='part-'+hash(part)+'.bin'
   fs.writeFileSync(dest+name,part)
   parts.push([name,part.length])
 }
 return parts
}
const parts=[split(fs.readFileSync('output/g1/meshes.gz')),
 split(gzipSync(fs.readFileSync('node_modules/@mujoco/mujoco/mujoco.wasm'))),
 split(gzipSync(fs.readFileSync('output/g1/config.json')))]
const app=(await build({entryPoints:['g1/viewer.js'],write:false,bundle:true,minify:true,
 external:['module'],define:{'import.meta.url':'location.href',PARTS:JSON.stringify(parts)}})).outputFiles[0].text
fs.writeFileSync(dest+'app.js',app)
const html=read('lab.html').replace('/*CSS*/',()=>read('lab.css'))
 .replace('/*MODEL*/','').replace('<script>/*APP*/</script>','<script src="./app.js?v='+hash(app)+'"></script>')
 .replace('<title>Highwire','<title>Unitree G1 · Highwire').replace('<strong>人形','<strong>Unitree G1 · 人形')
 .replace('ENDO-01','Unitree G1').replace('118.0 kg','36.34 kg').replace('20 路驱动','29 路驱动')
 .replace('步长 2 ms','步长 2 ms / 0.33 ms')
 .replace('TEST  /  01','G1  /  29 DOF').replace('钢索平衡与跌落</span>','钢索平衡与跌落 · LQR</span>')
 .replace('value=55','value=20').replace('<div class="pair"><button id="back">','<div class="kv">握持偏差<b id="gripError"></b></div><div class="kv">沿索位移<b id="travel"></b></div><div class="pair"><button id="back">')
 .replace('>G1 ↗',' data-g1="1">ENDO ↗')
 .replace('，物理步长保持 2 ms','').replace('Y ↑　SI','<a style="color:inherit" href="./notices.txt" target="_blank" rel="noopener">Licenses</a>')
 .replace('</head>','<link rel="icon" href="data:,"></head>')
fs.writeFileSync(dest+'index.html',html)
const licenses=['LICENSE','g1/UNITREE-LICENSE.txt','licenses/V61-MIT.txt','licenses/THREE.txt','licenses/LICENSE','licenses/LICENSES_THIRD_PARTY.md']
fs.writeFileSync(dest+'notices.txt',licenses.map(f=>f+'\n\n'+read(f)).join('\n\n'))
