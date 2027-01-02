import * as T from 'three'
const $=id=>document.getElementById(id),deg=180/Math.PI
export const part=n=>{if(!n)return '—'
 const [a,s]=n.split('.')
 return (s==='R'?'右':s==='L'?'左':'')+({Hip:'髋部',HipRoll:'髋侧摆',Ankle:'脚踝',WaistYaw:'腰旋转',WaistRoll:'腰侧摆',Shoulder:'肩部',ShoulderRoll:'肩侧摆',WristRoll:'腕旋转',WristPitch:'腕俯仰',Arm:'上臂',Forearm:'前臂',Wrist:'手',Head:'头部',Spine:'躯干',Hips:'骨盆',Thigh:'大腿',Shin:'小腿',Boot:'脚',Pole:'平衡杆'}[a]||a)
}
const val=(id,x)=>{if($(id).textContent!==x)$(id).textContent=x}
function chart(id,rows,col,range){
 const c=$(id),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return
 if(c.width!==2*w||c.height!==2*h){c.width=w*2;c.height=h*2}
 const ctx=c.getContext('2d');ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h)
 const [lo,hi]=range,py=v=>6+(h-12)*(hi-v)/(hi-lo)
 ctx.strokeStyle='#dae2e9';ctx.lineWidth=.8;ctx.beginPath()
 for(let i=0;i<=6;i++){const x=33+i*(w-34)/6;ctx.moveTo(x,5);ctx.lineTo(x,h-5)}
 ctx.font='10px Consolas,monospace';ctx.fillStyle='#7e91a1';ctx.textAlign='right'
 for(let i=0;i<=4;i++){const v=lo+i*(hi-lo)/4,y=py(v);ctx.moveTo(33,y);ctx.lineTo(w,y);if(i%2===0)ctx.fillText(Math.round(v),28,y+3)}
 ctx.stroke();ctx.lineWidth=1.7
 for(let j=0;j<2;j++){
   ctx.strokeStyle=j?'#2566c1':'#00837b';ctx.beginPath()
   for(let i=0;i<rows.length;i++)ctx[i&&Math.abs(rows[i-1][col+j]-rows[i][col+j])>180&&col===1?'moveTo':'lineTo'](w-1-(rows.length-1-i)*(w-34)/300,py(rows[i][col+j]))
   ctx.stroke()
 }
}
export function instruments(sim){
 let rows=[],events=[],mode='',last=-1,step=0,loss=false,impact=false
 const log=(text,t=sim.time)=>{
   events.unshift([t.toFixed(3),text]);events.length=Math.min(6,events.length)
   $('events').innerHTML=events.map(([t,m])=>'<div><span>'+t+'</span>'+m+'</div>').join('')
 }
 const reset=()=>{rows=[];events=[];mode='';step=0;last=-1;loss=impact=false;log('试验初始化')}
 reset()
 sim.onSample=s=>{
   if(s.motion.count!==step){log('补步落索');step=s.motion.count}
   if(!loss&&s.fallTime!==null){log(s.release?'跌落 · 松杆':'跌落 · 持杆',s.fallTime);loss=true}
   if(!impact&&s.touchTime!==null){log('触地 · '+part(s.firstContact),s.touchTime);impact=true}
   const d=s.d,m=d.xmat,i=9*s.config.chest,r=9*s.config.rod
   if(rows.length>=90000)rows.splice(0,3000)
   rows.push([s.time,-s.tiltAngle()*deg,Math.asin(Math.max(-1,Math.min(1,m[r+3])))*deg,d.sensordata[1],d.sensordata[0],s.systemCOM(1)-s.config.groundY,d.qvel[1],s.wind,s.windZ,s.force,s.mu,s.groundForce,s.groundPeak,...d.actuator_force])
 }
 $('save').onclick=()=>{
   const cols=['t_s','tilt_deg','rod_deg','left_N','right_N','com_m','pelvis_m_s','wind_x_N','wind_z_N','push_N','mu','floor_N','peak_floor_N',...Object.keys(sim.config.joints).map(k=>k+'_Nm')]
   const csv=cols.join(',')+'\n'+rows.map(row=>row.map(x=>x.toFixed(6)).join(',')).join('\n')
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='Highwire-'+Date.now()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
   log('已导出 '+rows.length+' 帧')
 }
 function draw(record=null){
   const s=record||sim
   const name={standing:'稳态跟踪',pushed:'外力加载',tipping:'失稳',falling:'自由跌落',impact:'地面碰撞',fallen:'落地静止',balancing:'姿态调整',recovered:'恢复平衡',paused:'暂停'}[s.mode]
   if(!record&&s.mode!==mode){
     if(['fallen','recovered'].includes(s.mode))log(name)
     mode=s.mode
   }
   val('mode',record?'跌落回看':s.done?name:s.pause?'已暂停':s.motion.step?'移重补步':name)
   $('state').firstChild.style.background=s.fallTime===null||s.mode==='upright'?'#009987':'#d45a24'
   $('pause').disabled=$('step').disabled=s.done
   val('pause',s.done?'已停稳':s.pause?'▶　运行':'Ⅱ　暂停')
   val('clock',s.time.toFixed(3)+' s')
   val('tilt',(+(-s.angle*deg).toFixed(2)||0).toFixed(2)+'°');val('pole',(+(s.bar*deg).toFixed(2)||0).toFixed(2)+'°')
   val('alt',(s.center[1]-s.config.groundY).toFixed(3)+' m')
   val('vy',(+s.d.qvel[1].toFixed(2)||0).toFixed(2)+' m/s')
   val('fl',Math.round(s.loads[1])+' N');val('fr',Math.round(s.loads[0])+' N')
   val('friction',s.mu.toFixed(3));val('windNow',s.windN.toFixed(1)+' N  /  '+Math.round(s.heading)+'°')
   val('oil',s.mu<1?'油膜剩余 '+(7+s.oiledAt-s.time).toFixed(1)+' s':'施加油膜 · 7 s')
   val('contact',s.done&&!record?'已静止':s.groundForce>0?'接触中':s.touchTime===null?'未触地':'已分离')
   val('impact',part(s.firstContact));val('tHit',s.touchTime===null?'—':s.touchTime.toFixed(3)+' s')
   val('normal',Math.round(s.groundForce)+' N');val('peak',s.touchTime===null?'—':(s.groundPeak/1000).toFixed(2)+' kN')
   val('hitSpeed',s.impactSpeed==null?'—':s.impactSpeed.toFixed(2)+' m/s')
   val('restPose',s.restPose||'—')
   val('groundParts',s.groundParts.map(part).join(' · '))
   for(const k of ['left','right','oil','forward','back','drop'])$(k).disabled=s.fallTime!==null||(['forward','back'].includes(k)&&(!s.assist||s.motion.step||s.motion.cool>0))
   $('landing').hidden=!s.done
   if(s.fallTime!==null)val('hint','拖动旋转　·　滚轮缩放')
   else if($('hint').textContent==='拖动旋转　·　滚轮缩放')val('hint','点选部件施力　·　拖动旋转　·　滚轮缩放')
   $('dropPole').disabled=s.fallTime!==null
   if(last!==s.ticks||$('data').clientWidth!==draw.width){
     draw.width=$('data').clientWidth;last=s.ticks
     const slice=(record?rows.filter(r=>r[0]<=s.time):rows).slice(-301),tilt=Math.ceil(slice.reduce((m,r)=>Math.max(m,Math.abs(r[1]),Math.abs(r[2])),10)/10)*10
     chart('angles',slice,1,[-tilt,tilt])
     chart('loads',slice,3,[0,Math.ceil(slice.reduce((m,r)=>Math.max(m,r[3],r[4]),s.config.g1?400:1200)/400)*400])
   }
 }
 const checkpoint=()=>({rows:rows.slice(),events:events.slice(),last,step,loss,impact})
 const rewind=point=>{
   rows=point.rows.slice();events=point.events.slice()
   ;({last,step,loss,impact}=point)
   mode=''
 }
 return {draw,log,reset,checkpoint,rewind}
}
export function annotations(sim,cam){
 const layer=$('overlay'),ctx=layer.getContext('2d'),tags=new Map(),v=new T.Vector3()
 const normal=['Head','Spine','Wrist.L','Wrist.R','Boot.R','Boot.L']
 function label(key){
   if(!tags.has(key)){
     const el=document.createElement('div');el.className='tag'
     el.append(document.createElement('span'),document.createElement('b'));$('tags').append(el);tags.set(key,el)
   }
   return tags.get(key)
 }
 return (w,h,wide,s=sim)=>{
   const scale=Math.min(2,devicePixelRatio)
   if(layer.width!==Math.round(w*scale)||layer.height!==Math.round(h*scale)){layer.width=Math.round(w*scale);layer.height=Math.round(h*scale)}
   ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h)
   function project(a){v.fromArray(a).project(cam);return [(1+v.x)*w/2,(1-v.y)*h/2,v.z]}
   function line(x,y,X,Y,color){
     ctx.beginPath();ctx.strokeStyle=color;ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()
   }
   function dot(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='white';ctx.stroke()}
   const lists=[[],[]]
   const all=$('more').classList.contains('active')
   for(const tag of tags.values())tag.hidden=true
   const add=(key,text,value,pos,side,color='')=>{
     const [x,y,z]=project(pos)
     if(z>1||z< -1||x<0||x>w||y<0||y>h)return
     const el=label(key)
     el.hidden=false;el.className='tag '+color
     if(el.firstChild.textContent!==text)el.firstChild.textContent=text
     if(el.lastChild.textContent!==value)el.lastChild.textContent=value
     lists[side].push({x,y,color,el})
   }
   const ground=s.config.groundY
   const com=s.center
   if($('com').classList.contains('active')){
     const [x,y]=project(com),[px,py]=project([com[0],s.fallTime===null?0:ground,com[2]])
     ctx.setLineDash([4,4]);line(x,y,px,py,'#008579');ctx.setLineDash([]);dot(px,py,3,'#008579')
     add('com','重心',(com[1]-ground).toFixed(2)+' m',com,0,'teal')
   }
   if($('forces').classList.contains('active')){
     for(const row of s.parts){
       const hot=s.groundParts.includes(row.name)||s.lastPart===row.name&&s.time-s.lastPush<.7
       if(!all&&!hot&&!normal.includes(row.name))continue
       const pos=s.d.xipos.slice(3*row.id,3*row.id+3)
       let side=project(pos)[0]>project(com)[0]?1:0
       if(row.name==='Head')side=0
       if(row.name==='Spine')side=1
       if(row.name==='Pole'){for(let i=0;i<3;i++)pos[i]+=1.16*s.d.xmat[9*row.id+3*i];side=project(pos)[0]>w/2?1:0}
       add(row.name,part(row.name),Math.round(row.ext)+' N',pos,side,hot?'hot':'')
     }
   }
   lists.forEach((list,d)=>{
     list.sort((a,b)=>a.y-b.y)
     const top=95,bottom=h-80,gap=Math.min(w<520?24:32,(bottom-top)/Math.max(1,list.length-1))
     let prev=top-gap
     for(let i=0;i<list.length;i++){
       const {el,x,y,color}=list[i],size=el.offsetWidth
       const cy=prev=Math.min(bottom-(list.length-1-i)*gap,Math.max(prev+gap,y+(i%2?10:-10)))
       const dx=Math.min(w*.115,d?130:124)
       const cx=d?Math.min(w-size-10,Math.max(x+dx,w*.62)):Math.max(10,Math.min(x-dx-size,w*.38-size))
       el.style.transform='translate('+Math.round(cx)+'px,'+Math.round(cy-el.offsetHeight/2)+'px)'
       const col=color==='hot'?'#cf6b28':color?'#007e71':'#50768c'
       const end=d?cx:cx+size
       line(x,y,end+(d?-15:15),cy,col);line(end+(d?-15:15),cy,end,cy,col);dot(x,y,3.4,col)
     }
   })
   if(wide){
     const [x,y]=project([0,0,6]),[p,q]=project([0,ground,6])
     line(x,y,p,q,'#076962');line(x-7,y,x+7,y,'#076962');line(p-7,q,p+7,q,'#076962')
     ctx.fillStyle='#00655c';ctx.font='bold 13px Consolas';ctx.fillText((-ground).toFixed(2)+' m',(x+p)/2+7,(y+q)/2)
   }
   if(w>540){
     const x=54,y=h-58;ctx.font='bold 11px Consolas'
     for(const [n,i,c] of [['X',0,'#c8543f'],['Y',1,'#008770'],['Z',2,'#326fb9']]){
       v.set(0,0,0).setComponent(i,1).applyQuaternion(cam.quaternion.clone().invert())
       line(x,y,x+v.x*28,y-v.y*28,c);dot(x+v.x*28,y-v.y*28,3,c)
       ctx.fillStyle=c;ctx.fillText(n,x+v.x*39-4,y-v.y*39+4)
     }
   }
 }
}
