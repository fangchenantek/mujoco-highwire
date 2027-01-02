import * as T from 'three'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import load from '@mujoco/mujoco'
import {start} from '../lab.js'
import {Balance} from '../physics.js'
import {en} from '../locale.js'
import {mount,G1Controller} from './controller.js'
const loading=document.getElementById('loading')
const text=(a,b)=>en?b:a

function robot(scene,rod,wire,meta,pack){
 const root=new T.Group(),loader=new STLLoader()
 scene.add(root)
 const byId=[],materials=[0xe4ebf0,0x182535].map((color,i)=>new T.MeshStandardMaterial({
   color,metalness:i?.45:.21,roughness:.41
 }))
 for(const [name,id] of Object.entries(meta.bodies)){
   const o=name==='Pole'?rod:new T.Group()
   if(o!==rod)root.add(o)
   byId[id]=o;o.name=name
 }
 for(const item of meta.mesh){
   const geom=loader.parse(pack.buffer.slice(item.offset,item.offset+item.length))
   const o=new T.Mesh(geom,materials[+item.dark])
   const [w,x,y,z]=item.quat
   o.quaternion.set(x,y,z,w);o.position.fromArray(item.pos)
   o.castShadow=o.receiveShadow=true
   byId[item.body].add(o)
 }
 wire(()=>({x:0,y:-.023}))
 return {root,rod,sync({d}){
   byId.forEach((o,i)=>{
     o.position.fromArray(d.xpos,3*i)
     const j=4*i,q=d.xquat
     o.quaternion.set(q[j+1],q[j+2],q[j+3],q[j])
   })
 }}
}

async function download(){
 const groups=PARTS,items=groups.flat(),total=items.reduce((s,v)=>s+v[1],0)
 let cursor=0,done=0
 async function next(){
   while(cursor<items.length){
     const part=items[cursor++]
     for(let i=0;i<4;i++){
       try{
         const r=await fetch('./'+part[0],{signal:AbortSignal.timeout(45000),cache:i?'reload':'default'})
         if(!r.ok)throw Error('HTTP '+r.status)
         const bytes=await r.arrayBuffer()
         if(bytes.byteLength!==part[1])throw Error('Incomplete download')
         part.push(bytes);done+=bytes.byteLength
         loading.textContent='Unitree G1  /  MuJoCo   '+Math.floor(done/total*100)+'%'
         break
       }catch(err){
         if(i===3)throw err
         await new Promise(resolve=>setTimeout(resolve,(i+1)*600))
       }
     }
   }
 }
 await Promise.all(Array.from({length:5},next))
 return Promise.all(groups.map(async list=>{
   const bytes=new Blob(list.map(v=>v[2])).stream().pipeThrough(new DecompressionStream('gzip'))
   return new Uint8Array(await new Response(bytes).arrayBuffer())
 }))
}

async function setup(){
 const [pack,wasmBinary,info]=await download()
 loading.textContent=text('正在初始化动力学模型…','Initializing dynamics…')
 const config=JSON.parse(new TextDecoder().decode(info))
 const mj=await load({wasmBinary})
 mount(mj,config,pack)
 const s=new Balance(mj,config.xml,config,G1Controller)
 await start(s,(scene,rod,wire)=>robot(scene,rod,wire,config,pack))
}
setup().catch(e=>{console.error(e);loading.textContent=text('加载失败，请刷新 · ','Reload to retry · ')+e.message})
