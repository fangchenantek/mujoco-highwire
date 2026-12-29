const $=id=>document.getElementById(id)
export const kinds=['hand','banana','baseball','basketball','bowling']
const labels=['手推','香蕉','棒球','篮球','保龄球']
const parts={Hips:'骨盆',Spine:'躯干',Head:'头部',Arm:'上臂',Forearm:'前臂',Wrist:'手掌',Thigh:'大腿',Shin:'小腿',Boot:'脚',Pole:'平衡杆'}
export const part=name=>{
 const [what,side]=name.split('.')
 return (side==='R'?'右':side==='L'?'左':'')+parts[what]
}
export function Arena(sim,message){
 let tool='hand'
 const txt=(id,str)=>{const el=$(id);if(el.textContent!==str)el.textContent=str}
 function choose(k){
   tool=k
   for(const t of kinds)$(t).classList.toggle('selected',k===t)
   const hand=k==='hand',e=$('power')
   const [min,max,step,value]=hand?[10,200,5,sim.strength]:[5,22,1,sim.throwSpeed]
   e.min=min;e.max=max;e.step=step;e.value=value
   e.setAttribute('aria-label',hand?'推力（牛顿）':'投掷水平速度（米每秒）')
   e.title=hand?'施力持续 0.14 秒':'依照目标高度自动补偿重力'
   txt('powerName',hand?'推力':'投速')
   txt('number',value+(hand?' N':' m/s'))
   for(const id of ['left','right']){
     const title=(id==='left'?'左':'右')+(hand?'推':'投')
     $(id).querySelector('span').textContent=title
     $(id).title='向'+title+(id==='left'?' (←)':' (→)')
   }
 }
 $('power').oninput=()=>{
   const n=+$('power').value
   if(tool==='hand')sim.strength=n
   else sim.throwSpeed=n
   txt('number',n+(tool==='hand'?' N':' m/s'))
 }
 function use(sign,hit=null,oil=false){
   if(sim.done||sim.fallTime!==null)return
   if(oil){
     sim.oil()
     message('油膜持续 7 秒　·　摩擦系数 μ = 0.012')
   }else{
     if(tool==='hand')sim.push(sign,sim.strength,hit)
     else if(!sim.launch(tool,sign,hit))return message('等上一件道具飞远一点')
     $('hint').style.opacity=0
   }
 }
 function reset(){
   sim.reset()
   $('result').hidden=true
 }
 function finish(){
   if(!sim.done||!$('result').hidden)return
   txt('report','坚持 '+sim.fallTime.toFixed(1)+' 秒　·　稳住 '+sim.saved+' 次　·　命中 '+sim.hits+'/'+sim.throws)
   $('result').hidden=false
 }
 function wind(){
    const manual=!sim.randomWind
    $('random').setAttribute('aria-pressed',String(!manual))
    $('windPower').value=sim.windPower
    $('direction').disabled=!manual
    $('direction').value=sim.direction
    txt('dirNumber',manual?Math.round(sim.direction)+'°':'自动')
    txt('windTitle',!sim.breeze?'无风':manual?'风场':'随机风')
    txt('forceLabel',manual?'风力':'风力上限')
    txt('forceNumber',sim.windPower+' N')
    txt('windLive',sim.windN.toFixed(1)+' N')
    txt('deg',Math.round(sim.heading)%360+'°')
    $('needle').setAttribute('transform','rotate('+sim.heading+')')
 }
 function changeWind(key,val){
    sim[key]=val
    if(key!=='breeze')sim.breeze=true
    if(key==='direction')sim.randomWind=false
    const prior=sim.d.xfrc_applied.slice()
    sim.applyWind()
    sim.d.xfrc_applied.set(prior)
    wind()
 }
 for(const id of ['windPower','direction'])$(id).oninput=e=>changeWind(id,+e.target.value)
 const dial=$('dial')
 function turn(e){
    const r=dial.getBoundingClientRect()
    changeWind('direction',(360+Math.round(Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)*180/Math.PI))%360)
 }
 dial.onpointerdown=e=>{dial.setPointerCapture(e.pointerId);turn(e)}
 dial.onpointermove=e=>{if(dial.hasPointerCapture(e.pointerId))turn(e)}
 for(const input of document.querySelectorAll('input'))input.onchange=()=>input.blur()
 function action(k){
    if(kinds.includes(k)){
      choose(k)
      message(k==='hand'?'点击想推的部位':'点击目标投出'+labels[kinds.indexOf(k)]+'　·　方向键瞄准躯干')
    }
    else if(k==='oil')use(0,null,true)
    else if(k==='wind')changeWind('breeze',!sim.breeze)
    else if(k==='random')changeWind('randomWind',!sim.randomWind)
    else if(k==='weather')document.querySelector('.weather').classList.toggle('expand')
    else if(k==='data'){
      $('telemetry').hidden=!$('telemetry').hidden
      $('data').setAttribute('aria-pressed',String(!$('telemetry').hidden))
      $('sourcePanel').hidden=true
    }else if(k==='source'||k==='closeCode'){
      $('sourcePanel').hidden=!$('sourcePanel').hidden
    }
    $('source').classList.toggle('on',!$('sourcePanel').hidden)
 }
 function status(){
    wind()
    if(!$('sourcePanel').hidden)txt('watch','t '+sim.time.toFixed(2)+' s   ·   推 '+sim.force+' N   ·   风 '+sim.windN.toFixed(1)+' N   ·   腰 '+Math.round(sim.d.actuator_force[0])+' N·m   ·   双手目标 '+Math.round(sim.motion.poleTorque)+' N·m')
    txt('oilText',sim.mu<1?(7-sim.time+sim.oiledAt).toFixed(1)+' s':'泼油')
    $('oil').classList.toggle('on',sim.mu<1)
    $('oil').disabled=sim.done||sim.fallTime!==null
    finish()
 }
 choose('hand')
 return {status,use,reset,action,get tool(){return tool}}
}
