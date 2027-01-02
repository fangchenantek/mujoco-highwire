import './locale.js'
import {flightRecorder} from './flight.js'
import * as T from 'three'
import {buildPole,wire} from './rig.js'
import {toys} from './toys.js'
import {airflow} from './airflow.js'
import {labScene} from './scene.js'
import {instruments,annotations,part} from './instruments.js'
const $=id=>document.getElementById(id)
const V=T.Vector3,{sin,cos,max,min}=Math,clamp=(n,a,b)=>max(a,min(b,n))
export async function start(s,create){
 const config=s.config
 if(config.g1)$('power').value=s.strength
 const flight=flightRecorder(s)
 const cvs=$('screen'),renderer=new T.WebGLRenderer({canvas:cvs,antialias:true,alpha:true,powerPreference:'high-performance'})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(33,1,.035,190)
 const walker=await create(scene,buildPole(scene,config.g1?.245:.455),wire(scene))
 walker.rod.traverse(o=>{if(o.isMesh)o.castShadow=true})
 const shadow=labScene(scene,renderer,config.groundY,config.g1),flow=airflow(scene),objects=toys(scene,s)
 const meters=instruments(s),tags=annotations(s,cam)
 const params=config.g1?[[.67,.25,3.42],[0,.03,3.52],[Math.PI/2,.12,3.6],[1.27,.14,49]]:[[.72,.31,4.65],[0,.05,4.55],[Math.PI/2,.12,4.9],[1.27,.14,49]]
 let view=0,[a,e,d]=params[0],w,h,drag,manual=false
 const look=new V(),target=new V(),ray=new T.Raycaster()
 const size=()=>{
   w=$('view').clientWidth;h=$('view').clientHeight
   if(!w||!h)return
   renderer.setPixelRatio(min(1.6,devicePixelRatio,Math.sqrt(2200000/(w*h))))
   renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 size()
 function playbackSpeed(sim){
   const slow=$('slowFall').checked&&(sim.fallTime!==null||sim.height<.48)&&
     (sim.touchTime===null||sim.time-sim.touchTime<.38)
   return slow?min(.25,sim.speed):sim.speed
 }
 function render(){
   paint(flight.frame()||s)
 }
 function paint(s){
   walker.sync(s);shadow(s);objects(cam);flow(s)
   const falling=s.fallTime!==null,down=s.touchTime!==null
   const q=s.d.qpos
   const altitude=s.center[1]-config.groundY
   const progress=falling?clamp(-q[1]/(-config.groundY-1),0,1):0
   const flightZoom=falling?Math.sin(Math.PI*progress):0
   const factor=clamp((.8-q[1])*.92,0,1)
   if(view===3)look.set(0,config.groundY/2+.75,0)
   else{
     target.set(q[0],q[1]+.02,q[2])
     if(falling)target.lerp(new V(s.center[0],max(config.groundY+.34,s.center[1]),s.center[2]),clamp(progress*9,0,1))
     if(down){
       const blend=clamp((s.time-s.touchTime)*4,0,1)
       target.lerp(new V(s.center[0],max(config.groundY+.34,s.center[1]),s.center[2]),blend)
     }
     look.copy(target)
   }
   const angle=view===3?e:clamp(e+progress*.31+flightZoom*.13,-.1,1.49)
   const dist=d*max(1,(view===3?.78:view===1?1.65:view===0?1.39:.94)/cam.aspect)*(view===3?1:1+.22*factor-.16*progress+.35*flightZoom)
   cam.position.set(sin(a)*cos(angle),sin(angle),cos(a)*cos(angle)).multiplyScalar(dist).add(look)
   cam.position.y=max(config.groundY+.11,cam.position.y)
   scene.fog.density=view===3?Math.min(.009,.25/dist):.022+.011*progress
   cam.lookAt(look);cam.updateMatrixWorld()
   renderer.render(scene,cam)
   tags(w,h,view===3,s)
   const watching=!!flight.frame()
   meters.draw(watching?s:null)
   if(config.g1){
     $('travel').textContent=((s.d.qpos[2]-config.q[2])*100).toFixed(1)+' cm'
     $('gripError').textContent=s.release?'—':(1000*Math.max(...s.graspErrors)).toFixed(2)+' mm'
   }
   const tracking=watching||falling&&(!down||s.time-s.touchTime<.8)
   $('fallMeter').hidden=!tracking
   if(tracking){
     const slow=watching ? .25 : playbackSpeed(s)
     $('fallLabel').textContent=(watching?'跌落回看':down?'触地缓冲':'跌落跟踪')+'　'+slow+'×'
     $('fallAltitude').textContent=altitude.toFixed(2)+' m'
     $('fallVelocity').textContent='垂直速度 '+s.d.qvel[1].toFixed(2)+' m/s'
     $('fallMark').style.width=100*clamp(1-altitude/(-config.groundY),0,1)+'%'
   }
 }
 const act=(id,fn)=>$(id).onclick=()=>{$(id).blur();fn();render()}
 const reset=()=>{flight.reset();s.reset();meters.reset()}
 const pause=()=>{if(!s.done)s.pause=!s.pause}
 act('again',reset)
 act('watchFall',()=>{flight.open()})
 act('playFall',()=>flight.toggle())
 act('closeFall',()=>flight.close())
 $('seekFall').oninput=()=>{flight.seek();render()}
 act('pause',pause);act('reset',reset)
 act('step',()=>{if(!s.done){s.pause=true;s.step();s.update()}})
 $('speed').onchange=()=>s.speed=parseFloat($('speed').value)
 $('tool').onchange=()=>{
    const push=$('tool').value==='hand'
    $('powerName').textContent=push?'推力 · 140 ms':'投掷初速'
    Object.assign($('power'),{min:5,max:push?220:22,step:push?5:1,value:push?s.strength:s.throwSpeed})
    $('power').oninput()
 }
 $('power').oninput=()=>{
   const push=$('tool').value==='hand',power=+$('power').value
   s[push?'strength':'throwSpeed']=power
   $('forceVal').textContent=power+(push?' N':' m/s')
 }
 $('power').oninput()
 function apply(sign,hit=null,test=false){
   if(s.fallTime!==null)return
   const tool=test?'hand':$('tool').value,force=test?165:s.strength
   if(tool==='hand')s.push(sign,force,hit)
   else if(!s.launch(tool,sign,hit))return
   meters.log(part(hit?.name||'Spine')+' · '+(tool==='hand'?sign*force+' N':$('tool').selectedOptions[0].text.split(' ')[0]))
 }
 act('left',()=>apply(-1));act('right',()=>apply(1));act('drop',()=>apply(1,null,true))
 act('oil',()=>{s.oil();meters.log('施加油膜')})
 for(const [id,sign] of [['back',-1],['forward',1]])act(id,()=>{if(s.motion.walk(sign)){s.pause=false;meters.log(sign>0?'向前补步':'向后补步')}})
 function wind(){
   s.windPower=+$('wind').value;s.direction=+$('dir').value
   $('windVal').textContent=s.windPower+' N'
   $('dirVal').textContent=s.randomWind?'自动':s.direction+'°'
   $('dir').disabled=s.randomWind
   $('breeze').checked=s.breeze
 }
 for(const id of ['breeze','assist','randomWind','dropPole'])$(id).onchange=()=>{
   s[id]=$(id).checked
   if(id==='randomWind'&&s.randomWind)s.breeze=true
   wind()
 }
 for(const id of ['wind','dir'])$(id).oninput=()=>{s.breeze=true;wind()}
 wind()
 for(const id of ['com','forces','more'])act(id,()=>{
   $(id).classList.toggle('active')
   if(id==='more'&&$('more').classList.contains('active'))$('forces').classList.add('active')
   if(id==='forces'&&!$('forces').classList.contains('active'))$('more').classList.remove('active')
 })
 act('expand',()=>{document.querySelector('main').classList.toggle('wide');size()})
 for(const id of ['openL','openR'])act(id,()=>{
    const left=id==='openL';$(left?'data':'params').classList.remove('show');$(left?'params':'data').classList.toggle('show')
 })
 function preset(i){
   view=i;[a,e,d]=params[i]
   for(const b of $('cams').children)b.classList.toggle('active',+b.dataset.view===i)
   render()
 }
 for(const b of $('cams').children)b.onclick=()=>preset(+b.dataset.view)
 new ResizeObserver(()=>{size();render()}).observe($('view'))
 function pick(evt){
   const rect=cvs.getBoundingClientRect()
   ray.setFromCamera({x:2*(evt.clientX-rect.x)/w-1,y:1-2*(evt.clientY-rect.y)/h},cam)
   const hit=ray.intersectObjects([walker.root,walker.rod],true).find(r=>r.object.isMesh)
   if(!hit)return
   let bone=hit.object
   while(bone&&!config.bodies[bone.name])bone=bone.parent
   return bone?{name:bone.name,point:hit.point.toArray()}:null
 }
 cvs.onpointerdown=evt=>{
   if($('data').classList.contains('show')||$('params').classList.contains('show')){
     $('data').classList.remove('show');$('params').classList.remove('show');return
   }
   cvs.setPointerCapture(evt.pointerId)
   drag={x:evt.clientX,y:evt.clientY,a,e,moved:false}
 }
 cvs.onpointermove=evt=>{
   if(!drag){
     if(s.fallTime!==null){cvs.style.cursor='grab';return}
     const hit=pick(evt)
     cvs.style.cursor=hit?'crosshair':'grab'
     $('hint').textContent=hit?part(hit.name)+'　·　点击加载':'点选部件施力　·　拖动旋转　·　滚轮缩放'
     return
   }
   const dx=evt.clientX-drag.x,dy=evt.clientY-drag.y
   if(Math.hypot(dx,dy)>5)drag.moved=true
   if(drag.moved){a=drag.a-dx*.007;e=clamp(drag.e+dy*.006,-.32,1.35);if(s.pause||manual)render()}
 }
 cvs.onpointerup=evt=>{
   if(drag&&!drag.moved){
     const hit=pick(evt)
     if(hit)apply((evt.clientX-cvs.getBoundingClientRect().left<w/2)===(cos(a)>0)?1:-1,hit)
   }
   drag=null
 }
 cvs.onpointercancel=cvs.onlostpointercapture=()=>drag=null
 cvs.onwheel=evt=>{evt.preventDefault();d=clamp(d*Math.exp(evt.deltaY*.001),1.45,85);render()}
 const keys={Space:'pause',Home:'reset',KeyR:'reset',ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back',KeyD:'forces',KeyC:'com',KeyW:'breeze',KeyG:'randomWind',KeyA:'assist',Digit6:'oil',Period:'step'}
 addEventListener('keydown',evt=>{
    if(flight.frame()&&evt.code==='Escape'){$('closeFall').click();return}
    if(evt.repeat||evt.altKey||evt.ctrlKey||evt.metaKey||evt.target.matches('select,input[type=range]'))return
    if(evt.code==='KeyV')preset((view+1)%4)
    else if(evt.code==='KeyS'){$('speed').value=s.speed===1?'0.25×':'1×';$('speed').onchange()}
    else if(keys[evt.code]){evt.preventDefault();$(keys[evt.code]).click()}
 })
 window.render_game_to_text=()=>JSON.stringify({...s.read(),camera:view,watchingFall:!!flight.frame(),watchTime:flight.frame()?.time,groundY:config.groundY,rodReleased:s.release})
 window.advanceTime=ms=>{manual=true;s.advance(ms/1000);render()}
 let last=performance.now(),mark=last,count=0
 function tick(now){
   const elapsed=min(.1,max(0,(now-last)*.001))
   if(flight.tick(elapsed))render()
   if(!manual&&!s.pause){
     s.advance(elapsed*playbackSpeed(s)/s.speed)
     render();count++
   }
   if(now-mark>900){$('fps').textContent=s.pause?'HOLD':manual?'STEP':Math.round(1000*count/(now-mark))+' fps';count=0;mark=now}
   last=now;requestAnimationFrame(tick)
 }
 render();$('loading').remove();requestAnimationFrame(tick)
}
