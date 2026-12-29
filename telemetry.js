import {Vector3} from 'three'

const $=id=>document.getElementById(id)
const set=(node,value)=>{if(node.textContent!==value)node.textContent=value}
const format=x=>x<10?x.toFixed(1):String(Math.round(x))
const local={Head:[0,30,45],Spine:[0,373,96],Hips:[0,-24,45],Arm:[0,-118,0],Forearm:[0,-137,0],
  Wrist:[0,-64,0],Thigh:[0,-217,0],Shin:[0,-220,0],Boot:[0,-62,70]}

// Anchor on the animated display bones, including the moving shoulders. Values come from
// the corresponding MuJoCo body. The hand grips and the pole are separate bodies.
export function Telemetry(sim,walker,part){
 const layer=$('telemetry'),wires=$('wires')
 const subjects={},plot=[],probe=new Vector3()
 let last=-1,focus='',left='R',metric=0
 const fields=['ext','inner','peak'],titles=['外力','传力','峰值']
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
 $('metric').addEventListener('click',e=>{
   e.stopImmediatePropagation()
   metric=(metric+1)%3
   layer.dataset.metric=fields[metric]
   $('metric').textContent=titles[metric]+' N ›'
   $('metric').blur()
   showValues()
 })
 for(const name of [...Object.keys(sim.config.bodies),'center','wire']){
   const row=document.createElement('div'),special=name==='center'||name==='wire'
   row.className='sensor'+(special?' extra':'')
   row.dataset.body=name
   if(special)row.innerHTML=name==='center'
     ?'<span>重心<span>偏移</span></span><b id="offset"></b>'
     :'<span>钢索<span>摩擦</span> μ</span><b id="grip"></b>'
   else row.innerHTML='<span>'+part(name)+'</span><b></b><div class="detail"><span></span><span></span></div>'
   layer.append(row)
   const g=document.createElementNS('http://www.w3.org/2000/svg','g')
   g.dataset.target=name
   if(special)g.classList.add('extra')
   g.innerHTML='<path/><circle class="halo" r="5"/><circle class="pin" r="2.35"/>'
   wires.append(g)
   const bone=walker.root.getObjectByName(name)
   subjects[name]={name,row,line:g,path:g.firstChild,bone,pos:new Vector3(),offset:local[name.split('.')[0]],special}
   row.onpointerenter=()=>focus=name
   row.onpointerleave=()=>focus=''
 }
 const all=Object.values(subjects)
 function showValues(){
   for(const body of sim.parts){
     const row=subjects[body.name].row
     const a=(metric+1)%3,b=(metric+2)%3
     set(row.children[1],format(body[fields[metric]])+' N')
     set(row.lastChild.firstChild,titles[a]+' '+format(body[fields[a]]))
     set(row.lastChild.lastChild,titles[b]+' '+format(body[fields[b]]))
   }
 }
 // Offsets refer to the projected bone, not the window edge. Forearms and
 // hands fan out while the labels on the boots stay close to the cable.
 const spacing={
   Head:[92,-20],Spine:[165,-62],Arm:[112,-42],Forearm:[121,-15],Wrist:[77,23],
   Hips:[106,49],Thigh:[96,17],Shin:[76,5],Boot:[64,-5],center:[120,18],
   Pole:[60,36],wire:[50,-4]
 }
 function project(camera){
   walker.rod.updateMatrixWorld(true)
   for(const s of all){
     if(s.bone)s.pos.fromArray(s.offset).applyMatrix4(s.bone.matrixWorld)
     else if(s.name==='wire')s.pos.set(0,0,clamp(sim.d.qpos[2]+.50,-7.5,7.5))
     else if(s.name==='center')s.pos.fromArray(sim.center)
     else continue
     s.pos.project(camera)
   }
   const dx=subjects['Arm.L'].pos.x-subjects['Arm.R'].pos.x
   if(Math.abs(dx)>.025)left=dx>0?'R':'L'
   const pole=subjects.Pole.pos
   pole.set(1.25,0,0).applyMatrix4(walker.rod.matrixWorld).project(camera)
   probe.set(-1.25,0,0).applyMatrix4(walker.rod.matrixWorld).project(camera)
   if(probe.x>pole.x)pole.copy(probe)
 }
 // Nearest separated vertical coordinates (isotonic regression). Each tag
 // retains its own horizontal offset and follows its individual 3D anchor.
 function spread(items,top,bottom,h){
   if(!items.length)return
   items.sort((a,b)=>a.pref-b.pref)
   const step=Math.min(h+9,(bottom-top-h)/Math.max(1,items.length-1))
   const blocks=[]
   for(let i=0;i<items.length;i++){
     let n=1,y=items[i].pref-i*step
     while(blocks.length&&blocks.at(-1).y>y){
       const b=blocks.pop()
       y=(y*n+b.n*b.y)/(n+b.n)
       n+=b.n
     }
     blocks.push({n,y})
   }
   let i=0
   for(const b of blocks){
     const y=clamp(b.y,top+h/2,bottom-h/2-step*(items.length-1))
     for(let j=0;j<b.n;j++){
       items[i].y=y+i*step
       i++
     }
   }
 }
 function draw(){
   const w=innerWidth,h=innerHeight
   const tiny=w<=760||h<=596,short=h<531
   const scale=clamp(h/925,.47,1.35)
   const width=tiny?Math.min(92,Math.floor(w*.237)):w<1100?114:132
   const height=tiny?20:w<1100?37:43
   const top=short?60:w<=735?Math.min(207,h*.34):Math.min(h*.18,126)
   const bottom=short?h-60:w<=735?h-204:h-Math.max(75,h*.126)
   const space=[[],[]]
   const bounds=[$('footChart'),document.querySelector('.instruments'),document.querySelector('.weather')].map(n=>n.getBoundingClientRect())
   for(const s of all){
     const [key,limb]=s.name.split('.')
     const sign=limb?(limb===left?-1:1):['Head','center','wire'].includes(key)?-1:1
     const [dist,rise]=spacing[key]
     const tx=(1+s.pos.x)*w/2,ty=(1-s.pos.y)*h/2
     const on=Math.abs(s.pos.z)<1&&tx>0&&tx<w&&ty>0&&ty<h
     s.line.style.display=on?'':'none'
     s.row.hidden=!on
     if(!on)continue
     s.tx=tx;s.ty=ty;s.sign=sign
     s.pref=ty+rise*scale
     const distPx=dist*scale*(tiny?.54:1)
     let edge=tx+sign*distPx
     // Keep labels outside the silhouette, including an outstretched arm.
     for(const other of all){
       if(other===s||other.special||other.name==='Pole')continue
       const ax=(1+other.pos.x)*w/2,ay=(1-other.pos.y)*h/2
       if(Math.abs(ay-s.pref)<64*scale&&sign*(edge-ax)<42*scale)edge=ax+sign*42*scale
     }
     const margin=tiny?4:14
     if(sign<0)edge=clamp(edge,width+margin,w/2-15)
     else edge=clamp(edge,w/2+15,w-width-margin)
     s.x=edge
     space[sign===1?1:0].push(s)
   }
   for(const items of space){
     spread(items,top,bottom,height)
     for(const s of items){
       const {tx,ty,sign,row}=s
       let x=s.x,y=s.y
       const wide=sign===1
       for(const r of bounds){
         if(!r.width||y+height/2<r.top-5||y-height/2>r.bottom+5)continue
         if(wide&&r.left>w/2)x=Math.min(x,r.left-width-10)
         if(!wide&&r.right<w/2)x=Math.max(x,r.right+width+10)
       }
       const hot=focus?focus===s.name:s.name===sim.lastPart&&sim.time-sim.lastPush<1.3
       row.classList.toggle('hot',hot)
       s.line.classList.toggle('hot',hot)
       row.classList.toggle('west',!wide)
       row.style.width=width+'px'
       row.style.height=(s.special?Math.min(28,height):height)+'px'
       row.style.transform='translate('+Math.round(x-(wide?0:width))+'px,'+Math.round(y)+'px) translateY(-50%)'
       const bend=clamp((x-tx)*sign*.24,0,17)*sign
       s.path.setAttribute('d','M'+x+' '+y+'h'+(-bend)+'L'+tx+' '+ty)
       for(const dot of [s.line.children[1],s.line.children[2]]){
         dot.setAttribute('cx',tx);dot.setAttribute('cy',ty)
       }
     }
   }
 }
 function sample(){
   if(last>=0&&sim.time-last<.044)return
   plot.push([sim.time,...sim.loads]);last=sim.time
   while(plot.length&&sim.time-plot[0][0]>6)plot.shift()
   const scale=53/Math.max(1160,...plot.map(p=>Math.max(p[1],p[2])))
   for(let i=0;i<2;i++)$('plot'+(i?'L':'R')).setAttribute('d',plot.map(([t,r,l],j)=>
     (j?'L':'M')+(300-(sim.time-t)*50).toFixed(1)+' '+(58-(i?l:r)*scale).toFixed(1)).join(' '))
 }
 function update(camera){
   sample()
   if(layer.hidden||!$('sourcePanel').hidden)return
   project(camera)
   draw()
   layer.classList.toggle('inspect',!!focus)
   showValues()
   set($('offset'),(Math.round(sim.center[0]*10000)/10).toFixed(1)+' mm')
   set($('grip'),sim.mu.toFixed(3))
   subjects.wire.row.classList.toggle('oiled',sim.mu<1)
   set($('loadL'),'左脚 '+Math.round(sim.loads[1])+' N')
   set($('loadR'),'右脚 '+Math.round(sim.loads[0])+' N')
   set($('totalFeet'),Math.round(sim.loads[0]+sim.loads[1])+' N')
   set($('hitRate'),'命中 '+sim.hits+' / '+sim.throws)
   set($('saved'),'稳住 '+sim.saved+' 次')
 }
 update.clear=()=>{last=-1;plot.length=0;focus=''}
 return update
}
