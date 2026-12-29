import * as T from 'three'
import {reflections} from './v61/materials'
import {skyline,dock} from './city.js'
import {Walker,span} from './walk.js'
import {toys} from './toys.js'
import {airflow} from './airflow.js'
import {Telemetry} from './telemetry.js'
import {Arena,part} from './arena.js'
import {sourceViewer} from './source.js'
import {Balance} from './physics.js'
import loadMujoco from '@mujoco/mujoco'
import xml from './balance.xml'
import config from './feedback.json'
import wasmBinary from '@mujoco/mujoco/mujoco.wasm'
const $=id=>document.getElementById(id),{sin,cos,PI,min,max,abs,exp}=Math, V=T.Vector3
async function start(){
const engine=await loadMujoco({wasmBinary})
const sim=new Balance(engine,xml,config)
const renderer=new T.WebGLRenderer({canvas:$('screen'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
renderer.autoClear=false
const camera=new T.PerspectiveCamera(32,1,.033,800)
const scene=new T.Scene()
reflections(scene);scene.environmentIntensity=1.23
scene.add(new T.HemisphereLight(0xc8ecff,0x5877a2,1.4))
function light(col,k,x,y,z){
 const l=new T.DirectionalLight(col,k);l.position.set(x,y,z);scene.add(l)
}
light(0xffddba,3.1,3,6,4)
light(0x49cbff,5.2,-2,2,-3)
light(0xff802f,4.7,2.6,.9,-3)
light(0x82baff,1.7,-2,-2,2)
const walker=Walker(scene)
for(const z of [-span,span])dock(scene,z)
const town=skyline()
const rt=new T.WebGLRenderTarget(960,640)
rt.texture.colorSpace=T.SRGBColorSpace
const pass=new T.Scene()
const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 depthTest:false,depthWrite:false,
 uniforms:{t:{value:rt.texture},px:{value:new T.Vector2()}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D t;uniform vec2 px;
 void main(){
  float r=length(v-.5);vec2 d=px*(.69+.7*r);
  vec3 a=texture2D(t,v).rgb*.28;
  a+=.18*(texture2D(t,v+vec2(d.x,d.y)).rgb+texture2D(t,v+vec2(-d.x,d.y)).rgb+texture2D(t,v+vec2(d.x,-d.y)).rgb+texture2D(t,v-d).rgb);
  vec3 b=vec3(0.);
  for(int i=0;i<10;i++){float f=float(i)*2.4;vec2 uv=v+vec2(cos(f)*1.6,sin(f))*px*(float(i)+3.);
    vec3 s=texture2D(t,uv).rgb;b+=max(s-.075,0.);}
  a=a*vec3(.77,.87,1.07)+b*.1;
  a=pow(a,vec3(1.12,1.13,1.085));
  a+=vec3(.023,.105,.172)*exp(-length((v-.5)*vec2(3.,1.8))*3.);
  a*=1.-.77*r;
  gl_FragColor=vec4(a,1.);
  #include <colorspace_fragment>
 }`}))
plane.frustumCulled=false;pass.add(plane)
const guide=new T.Group();scene.add(guide)
const marker=new T.Mesh(new T.SphereGeometry(.028,18,12),new T.MeshBasicMaterial({color:0x45ffcc,depthTest:false,depthWrite:false,transparent:true}))
marker.renderOrder=91;guide.add(marker)
const trace=new T.Line(new T.BufferGeometry().setFromPoints([new V(),new V(0,-1,0)]),new T.LineDashedMaterial({color:0x5fffe3,dashSize:.032,gapSize:.02,depthTest:false,transparent:true}))
trace.computeLineDistances();trace.renderOrder=90;guide.add(trace)
const splash=new T.Mesh(new T.RingGeometry(.064,.073,48),marker.material)
splash.renderOrder=91;splash.rotation.x=-PI/2;guide.add(splash)
guide.visible=false
const drops=1300, pt=new Float32Array(drops*6),seeds=Array.from({length:drops},(_,i)=>[(i*13.33217%17)-8.5,(i*13.1663%10)-4,(i*4.97541%18)-9,.5+.5*(i*2.9143%1)])
const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(pt,3))
const rain=new T.LineSegments(rg,new T.LineBasicMaterial({transparent:true,color:0xb0ddff,opacity:.21,depthWrite:false,blending:T.AdditiveBlending}))
rain.frustumCulled=false;scene.add(rain)

const presets=[{name:'主视角',a:.774,e:.205,d:5.13,h:.88},{name:'全景',a:1.27,e:.33,d:21.6,h:-.26},{name:'特写',a:.41,e:.045,d:2.33,h:1.47}]
let vindex=0,view={...presets[0]},aim={...view},manual=false,drag=null,msgTimer=0,last=0,playState=null
const look=new V(),body=new V(),center=new V(),target=new V()
const animateToys=toys(scene,sim)
const flow=airflow(scene)
const game=Arena(sim,message)
const displayLoads=Telemetry(sim,walker,part)
const cvs=$('screen')
const modeText={standing:'定点平衡',paused:'已暂停',pushed:'受力中',balancing:'调整姿势',recovered:'已站稳',tipping:'失去平衡',falling:'跌落中',fallen:'已跌落'}
function status(){
 game.status()
 const m=sim.mode,angle=-sim.angle*180/PI
 $('angle').textContent=(abs(angle)<.05?0:angle).toFixed(1)+'°'
 $('pointer').setAttribute('transform','rotate('+angle+')')
 $('mode').textContent=sim.motion.step&&m==='standing'?'主动迈步':modeText[m]
 $('mode').dataset.state=['tipping','falling','fallen'].includes(m)?'danger':sim.defending?'active':''
 $('assist').setAttribute('aria-pressed',String(sim.assist))
 $('wind').classList.toggle('on',sim.breeze)
 $('speed').classList.toggle('on',sim.speed<1)
 $('speed').textContent=sim.speed<1?'¼×':'1×'
 $('left').classList.toggle('active',sim.force<0)
 $('right').classList.toggle('active',sim.force>0)
 $('left').disabled=$('right').disabled=sim.fallTime!==null||sim.done
 $('pause').disabled=sim.done
 if(playState!==sim.pause){
  playState=sim.pause
  $('pause').classList.toggle('on',playState)
  $('pause').querySelector('svg').innerHTML=playState?'<path d="M6 4L20 12 6 20Z" fill="currentColor"/>':'<path d="M8 5v14M16 5v14" stroke-width="3"/>'
 }
 for(let i=0;i<2;i++){
  const x=i?sim.motion.poleTorque:sim.d.actuator_force[config.joints.waist.u]
  const len=min(50,50*abs(x)/(i?105:205))
  $('torque'+i).textContent=Math.round(x)+' N·m'
  $('bar'+i).style.cssText='left:'+(x>0?50:50-len)+'%;width:'+len+'%'
 }
 $('loadN').textContent=Math.round(sim.loads[0]+sim.loads[1])+' N'
 const motion=sim.motion,trip=motion.step
 $('footSteps').textContent='迈步 '+motion.count+' 次'
 $('backStep').disabled=$('nextStep').disabled=!!trip||!sim.assist||sim.fallTime!==null||motion.cool>0
 const event=$('event')
 const recent=sim.time-sim.lastPush<.47
 const reacting=sim.assist&&sim.fallTime===null&&(trip||motion.drive>.25)
 event.hidden=sim.done||!(recent||reacting||m==='recovered'||m==='tipping'||m==='falling')
 event.classList.toggle('good',m==='recovered')
 if(!event.hidden){
   const item={basketball:'篮球',baseball:'棒球',banana:'香蕉',bowling:'保龄球'}
   const degree=key=>Math.round(sim.d.qpos[config.joints[key].q]*180/PI)
   const stepName=trip?(trip.side==='L'?'左脚':'右脚')+(trip.landed?'落索':trip.air?'迈步':'移重'):'双手调杆'
   const knee=degree('knee.'+(trip?.side||'R'))
   const reflex=stepName+' · 屈膝 '+knee+'° · 弯腰 '+degree('bend')+'°'
   event.textContent=recent?(sim.lastStrength?part(sim.lastPart)+(sim.lastStrength>0?'  →  ':'  ←  ')+abs(sim.lastStrength)+' N':item[sim.impact.kind]+'击中'+part(sim.lastPart)+' · 外力峰值 '+Math.round(sim.impact.peak)+' N'):
     reacting&&m!=='tipping'?reflex:m==='recovered'?'已恢复平衡　·　最大侧倾 '+sim.peak.toFixed(1)+'°':modeText[m]
 }
}
function message(v){
 $('hint').textContent=v;$('hint').style.opacity=1
 clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('hint').style.opacity=0,3400)
}
function render(dt=0){
 walker.sync(sim)
 const tau=1-exp(-dt*7)
 for(const k of ['a','e','d','h'])view[k]+=(aim[k]-view[k])*tau
 // Follow the free body's actual dive, pulling back to keep the wire visible.
 body.copy(walker.root.position)
 const drop=max(0,config.height-body.y)
 const widen=min(1,drop*1.2)
 const aspect=vindex===1?1.71:vindex===2?.71:1.23
 const distance=(view.d+drop*(vindex===1?1.4:.52)+widen*(vindex===2?3:1.1))*max(1,aspect/camera.aspect)
 const z=vindex===1?0:body.z
 target.set(body.x*(vindex===1?.22:.92),view.h,z)
 look.lerp(target,tau)
 look.y=view.h-drop*(vindex===1?.43:.96)
 camera.position.set(sin(view.a)*cos(view.e),sin(view.e),cos(view.a)*cos(view.e)).multiplyScalar(distance).add(look)
 const pan=innerWidth>825&&!$('sourcePanel').hidden?Math.round($('sourcePanel').offsetWidth*.36):0
 if(pan)camera.setViewOffset(innerWidth,innerHeight,pan,0,innerWidth,innerHeight)
 else if(camera.view?.enabled)camera.clearViewOffset()
 camera.lookAt(look);camera.updateMatrixWorld()
 if(guide.visible){
  center.fromArray(sim.center)
  marker.position.copy(center);trace.position.copy(center)
  trace.scale.y=center.y;splash.position.set(center.x,0,center.z)
  trace.visible=splash.visible=sim.fallTime===null
  const v=center.project(camera)
  $('com').style.transform='translate('+min(innerWidth-165,max(0,(1+v.x)*innerWidth/2+16))+'px,'+Math.round((1-v.y)*innerHeight/2-13)+'px)'
 }
 flow(sim)
 displayLoads(camera)
 animateToys(camera)
 if(rain.visible){
  const gust=-sim.wind/32,gustZ=-sim.windZ/32
  for(let i=0;i<drops;i++){
   const [x,y,z,l]=seeds[i],j=i*6,yy=6-((y+4+sim.time*(4+6*l))%10)
   pt[j]=x+(yy-1)*(.077+gust);pt[j+1]=yy-drop;pt[j+2]=z+body.z+(yy-1)*gustZ
   pt[j+3]=pt[j]-(.012+.143*gust)*l;pt[j+4]=yy-drop-.147*l;pt[j+5]=pt[j+2]-.143*gustZ*l
  }
  rg.attributes.position.needsUpdate=true
 }
 status()
 renderer.setRenderTarget(rt);renderer.clear();renderer.render(town.city,camera)
 renderer.setRenderTarget(null);renderer.clear()
 renderer.render(pass,camera);renderer.clearDepth();renderer.render(scene,camera)
}
function resize(){
 const w=innerWidth,h=innerHeight
 renderer.setPixelRatio(min(1.7,devicePixelRatio,Math.sqrt(3650000/(w*h))))
 renderer.setSize(w,h,false)
 camera.aspect=w/h;camera.updateProjectionMatrix()
 const k=min(1,Math.sqrt(1550000/(w*h)))
 rt.setSize(Math.round(w*k),Math.round(h*k))
 plane.material.uniforms.px.value.set(1/rt.width,1/rt.height)
}

function setCamera(i){
 vindex=i;aim={...presets[i]}
 aim.a+=2*PI*Math.round((view.a-aim.a)/(2*PI))
 $('cam').textContent=aim.name
}
function action(k){
 switch(k){
  case 'left':case 'right':game.use(k==='left'?-1:1);break
  case 'nextStep':case 'backStep':
    if(sim.motion.walk(k==='nextStep'?1:-1)){
      sim.pause=false;$('hint').style.opacity=0
    }else if(!sim.assist)message('开启主动平衡后可迈步')
    break
  case 'assist':sim.assist=!sim.assist;message(sim.assist?'主动平衡开启':'主动平衡关闭，仅保持关节姿势');break
  case 'speed':sim.speed=sim.speed===1?.25:1;break
  case 'camera':setCamera((vindex+1)%3); break
  case 'mass':guide.visible=!guide.visible;$('com').hidden=!guide.visible
    $('com').textContent='组合重心 · '+config.mass+' kg (估算)'
    $('mass').classList.toggle('on',guide.visible);break
  case 'rain':rain.visible=!rain.visible;$('rain').classList.toggle('on',rain.visible);break
  case 'reset':case 'again':
    game.reset();displayLoads.clear();look.set(0,view.h,vindex===1?0:-1.5);break
  case 'pause':if(!sim.done)sim.pause=!sim.pause;break
  case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>message('浏览器未允许全屏'));break
  default:game.action(k);break
 }
 sim.update()
 render()
}
for(const b of document.querySelectorAll('button'))b.onclick=()=>{b.blur();action(b.id)}
$('rain').classList.add('on')
sourceViewer()
const keys={ArrowUp:'nextStep',ArrowDown:'backStep',Digit1:'hand',Digit2:'banana',Digit3:'baseball',Digit4:'basketball',Digit5:'bowling',Digit6:'oil',KeyG:'random',KeyD:'data',KeyK:'source',KeyC:'mass',KeyV:'camera',Space:'pause',KeyR:'rain',KeyF:'full',KeyS:'speed',KeyA:'assist',KeyW:'wind',Home:'reset',KeyJ:'left',KeyL:'right',ArrowRight:'right',ArrowLeft:'left'}
addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='Escape'){
   if(!$('sourcePanel').hidden)action('closeCode')
 }
 if(e.target.tagName==='INPUT'&&e.code.startsWith('Arrow'))return
 if(e.code==='Enter'&&sim.done){action('reset');return}
 if(keys[e.code]){e.preventDefault();action(keys[e.code])}
})
const picker=new T.Raycaster(),tag=$('aimTag')
function pick(e){
 picker.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
 const hit=picker.intersectObject(walker.root,true).find(i=>i.object.isMesh)
 if(hit){
   let bone=hit.object
   while(bone&&!config.bodies[bone.name])bone=bone.parent
   return {name:bone?.name||'Spine',point:hit.point.toArray()}
 }
 const pole=picker.intersectObject(walker.rod,true).find(i=>i.object.isMesh)
 if(pole)return {name:'Pole',point:pole.point.toArray()}
}
cvs.onpointerdown=e=>{
 tag.hidden=true;drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY};cvs.setPointerCapture(e.pointerId)
}
cvs.onpointerleave=()=>{tag.hidden=true}
cvs.onpointercancel=cvs.onlostpointercapture=()=>drag=null
cvs.onpointerup=e=>{
 if(drag&&Math.hypot(drag.sx-e.clientX,drag.sy-e.clientY)<6){
   let hit=pick(e)
   if(!hit&&game.tool!=='hand'){
     const p=new V(),normal=camera.getWorldDirection(new V())
     if(picker.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(normal,body),p))hit={point:p.toArray()}
   }
   if(hit){
     const x=body.clone().project(camera).x
     const fromLeft=e.clientX<innerWidth*(1+x)/2
     game.use((cos(view.a)>0)===fromLeft?1:-1,hit)
     sim.update();render()
   }else message('点中机器人的头、手脚、躯干或平衡杆施力')
 }
 drag=null
}
let lastHover=0
cvs.onpointermove=e=>{
 if(!drag){
   if(performance.now()-lastHover<38)return
   lastHover=performance.now()
   const hit=sim.fallTime===null&&!sim.done&&pick(e)
   tag.hidden=!hit
   cvs.style.cursor=hit||game.tool!=='hand'?'crosshair':'grab'
   if(hit){
     tag.textContent=part(hit.name)
     tag.style.transform='translate('+min(innerWidth-75,e.clientX+15)+'px,'+max(0,e.clientY-24)+'px)'
   }
   return
 }
 aim.a-=(e.clientX-drag.x)*.0065
 aim.e=T.MathUtils.clamp(aim.e+(e.clientY-drag.y)*.005,-.35,1.35)
 drag.x=e.clientX;drag.y=e.clientY
}
cvs.onwheel=e=>{e.preventDefault();aim.d=T.MathUtils.clamp(aim.d*exp(e.deltaY*.001),1.38,36)}
function advance(dt){
 if(!sim.pause){sim.advance(dt);town.animate(dt*sim.speed)}
 if(!tag.hidden&&(sim.done||sim.fallTime!==null))tag.hidden=true
 render(dt)
}
window.render_game_to_text=()=>JSON.stringify({...sim.read(),tool:game.tool,telemetry:!$('telemetry').hidden,character:walker.root.name,coords:'m, Y up, X lateral, cable along Z',camera:[presets[vindex].name,view.a,view.e,view.d],rain:rain.visible,windLineVertices:flow.count(),com:guide.visible})
window.advanceTime=ms=>{manual=true;advance(ms*.001)}
function loop(t){
 const dt=min(.12,(t-last)*.001);last=t
 if(!manual&&!document.hidden)advance(max(0,dt))
 requestAnimationFrame(loop)
}
resize();addEventListener('resize',()=>{resize();render()})
look.set(0,view.h,-1.5)
sim.advance(.06);render();$('load').textContent=''
message('← → 施力　·　↑ ↓ 迈步　·　拖动环绕')
last=performance.now();requestAnimationFrame(loop)
}
start().catch(err=>{console.error(err);$('load').textContent='无法载入平衡实验：'+err.message})
