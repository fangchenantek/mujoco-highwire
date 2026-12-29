import * as T from 'three'
import {box,group,texture,batch,glow} from './v61/art'
import {finish} from './v61/materials'
import {emblem} from './v61/brand'
const {PI,sin,cos}=Math
let seed=74
function r(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
const flat=(c)=>new T.MeshBasicMaterial({color:c,toneMapped:false})
const panel=(p,map,x,y,z,w,h)=>{
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
 p.add(m);m.position.set(x,y,z);return m
}
function windowTexture(i){
 return texture(512,1536,c=>{
  const tone=['#091329','#0a1c2b','#152039','#082132'][i%4]
  c.fillStyle=tone;c.fillRect(0,0,512,1536)
  const cl=['#5fcee9','#6493ad','#ffb87a','#a5d6ee','#e2ebfc','#2c6a88']
  const dx=[16,32,24,38][i%4],dy=[22,16,28,25][i%4]
  for(let y=0;y<1536;y+=dy){
   c.globalAlpha=.55;c.fillStyle='#000715';c.fillRect(0,y,512,dy*.67)
   let lit=r()>.57
   if(y/dy%11===0){c.fillStyle='#265475';c.fillRect(0,y+dy*.8,512,2)}
   for(let x=1;x<512;x+=dx){
    const bright=r()<(lit?.60:.10)
    const color=cl[r()<.12?2:Math.floor(r()*6)]
    const k=bright?.25+r()*.72:r()*.14
    c.fillStyle=color;c.globalAlpha=k
    c.fillRect(x,y+2,dx-4,dy*.55);c.globalAlpha=k*.6;c.fillStyle='#f5faff'
    c.fillRect(x,y+2,dx-4,1.8)
    c.fillStyle=tone;c.globalAlpha=.7;c.fillRect(x+dx*.42,y,1.5,dy)
    if(r()<.4)c.fillRect(x,y+dy*.32,dx-4,dy*.35)
   }
  }
  for(let x=0;x<512;x+=dx*(i%3+3)){
   c.globalAlpha=.94;c.fillStyle=tone;c.fillRect(x,0,6,1536)
   c.globalAlpha=.25;c.fillStyle='#4fa1c8';c.fillRect(x,0,1,1536)
  }
  const shade=c.createLinearGradient(0,0,512,0)
  shade.addColorStop(0,'#08244288');shade.addColorStop(.45,'#05132400');shade.addColorStop(1,'#000511bc')
  c.globalAlpha=.8;c.fillStyle=shade;c.fillRect(0,0,512,1536)
 })
}
function sign(text,color){
 return texture(256,1024,c=>{
  c.fillStyle='#091022';c.fillRect(0,0,256,1024)
  c.strokeStyle=color;c.lineWidth=5;c.strokeRect(16,10,224,1003)
  c.fillStyle=color;c.font='bold 40px Arial';c.textAlign='center';c.fillText('E  /  9',128,90)
  c.fillRect(56,125,144,5);c.shadowBlur=12;c.shadowColor=color
  c.font='bold 156px Microsoft YaHei';[...text].forEach((v,i)=>{c.fillText(v,128,325+i*206)})
  c.shadowBlur=0;c.font='bold 32px Arial';c.fillText('S K Y P O R T',128,865)
  for(let k=0;k<7;k++)c.fillRect(57+k*22,915,k%3?6:14,40)
  c.fillStyle='#00061e45';for(let k=0;k<1024;k+=7)c.fillRect(0,k,256,3)
 })
}
export function skyline(){
 const city=new T.Scene(), blocks=group(city)
 city.fog=new T.FogExp2(0x295474,.016)
 const sky=new T.Mesh(new T.SphereGeometry(480,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`varying vec3 v;
  float hash(vec2 p){return fract(sin(dot(p,vec2(51.82,205.7)))*2321.5);}
  float noise(vec2 p){vec2 q=floor(p),d=fract(p);d=d*d*(3.-2.*d);
  return mix(mix(hash(q),hash(q+vec2(1,0)),d.x),mix(hash(q+vec2(0,1)),hash(q+vec2(1)),d.x),d.y);}
  void main(){vec3 n=normalize(v);float a=n.y;
    vec2 co=n.xz*.9+vec2(n.z+n.x,a*3.)*2.;
    float cl=noise(co*4.)*.52+noise(co*11.)*.26+noise(co*21.)*.12+noise(co*44.)*.06;
    vec3 color=mix(vec3(.012,.025,.070),vec3(.062,.235,.32),exp(-abs(a-.025)*4.));
    color+=vec3(.23,.18,.16)*pow(max(0.,dot(n,normalize(vec3(-.36,.04,-1.)))),9.)*exp(-abs(a-.05)*5.);
    color*=.5+cl;gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`}))
 city.add(sky)
 const facades=Array.from({length:8},(_,i)=>new T.MeshBasicMaterial({map:windowTexture(i),toneMapped:false}))
 const dark=flat(0x071525),rib=flat(0x203749),clad=flat(0x0d2038)
 const reds=['#ff483b','#fcb571','#45dafa','#62f5ef','#bf8dff']
 function building(x,z,h,w,d,i,important=false){
  const facade=facades[i%8], c=reds[i%reds.length]
  const bottom=-82
  const step=w*2.9
  for(let y=h;y>bottom;y-=step)box(blocks,facade,x,y-step/2,z,w,step,d)
  box(blocks,dark,x,h-.18,z,w+.12,.36,d+.12)
  box(blocks,clad,x,h+.25,z,w*.75,.6,d*.78)
  for(let s of [-1,1]){
    box(blocks,rib,x+s*w*.43,h-17,z,.13,34,d+.09)
    box(blocks,dark,x,h-17,z+s*d*.39,w+.12,34,.18)
  }
  if(i%2 ||important){
   for(let j=0;j<3;j++){
    let u=1.2+r()*4
    box(blocks,rib,x+w*(.18*j-.22),h+u*.5,z,.055,u,.055)
    box(blocks,'#ff412e',x+w*(.18*j-.22),h+u,z,.1,.1,.1)
    if(j==0)glow(city,'#ff3c27',x+w*(.18*j-.22),h+u,z,1.15,1.15,.94)
   }
   box(blocks,c,x,h-.44,z,w+.13,.11,d+.13)
   for(let s of [-1,1])box(blocks,c,x+s*w*.49,h-w*.92,z+s*d*.50,.08,w*1.68,.08)
  }
  if(important){
   for(let j=0;j<6;j++){
    box(blocks,dark,x,h-.9-j*4,z,w+.19,.23,d+.19)
    if(j%3===0)box(blocks,c,x,h-1.08-j*4,z,w+.14,.059,d+.14)
   }
   const side=Math.abs(x)>Math.abs(z), len=side?d:w
   const b=group(city)
   b.position.set(side?x-Math.sign(x)*(w*.5+.15):x,h-5.6,side?z:z-Math.sign(z)*(d*.5+.15))
   b.rotation.y=side?-Math.sign(x)*PI*.5:z<0?0:PI
   panel(b,sign(['新地球','天际线','星港站','远航社'][i%4],i===20?'#ff8868':c),0,0,0,len*.39,len*1.56)
   glow(b,c,0,0,.2,len*1.9,len*3.4,.23)
  }
 }
 for(let i=0;i<124;i++){
   const rad=31+64*r(),a=i*2.399
   const h=(r()-.64)*rad*.67-(i%7?0:12)
   building(sin(a)*rad,cos(a)*rad,h,2.9+r()*5,3.1+r()*4,i)
 }
 for(let i=0;i<24;i++){
  const a=i*2.4,rad=11+r()*24
  building(sin(a)*rad,cos(a)*rad,-8-r()*22,3+r()*4,3+r()*3,i+128)
 }
 building(-20.5,-10.5,2.2,4.6,5.4,20,true)
 building(-14.8,-4.5,3.7,4.5,4.8,42,true)
 building(.5,-23,6.9,5.5,6.4,22,true)
 building(-11.7,-17.7,-6,4.8,4.2,38)
 building(17,9,5,6.4,6.4,51,true)
 building(5,20,7,5,6,17,true)
 building(29,-8,10,8,7,16,true)
 building(-15,20,4,6,5,11,true)
 for(let i=0;i<7;i++){
  const z=-27+i*9,y=-11-r()*18
  box(blocks,clad,0,y,z,96,1.3,1.9)
  box(blocks,i%2?'#39bddf':'#ff9756',0,y+.45,z,96,.095,2)
  for(let k=0;k<44;k++)box(blocks,rib,k*2-44,y,z,.13,1.85,2.1)
 }
 batch(blocks)
 for(let j=0;j<5;j++){
  const body=group(city)
  body.position.set(-17+j*5,-8-3*j,-24+j*3.65)
  glow(body,j%2?'#8b65ff':'#098be8',0,0,0,19,38,.47)
 }
 const craft=[]
 for(let j=0;j<52;j++){
  const obj=group(city),col=j%3?'#f49b68':'#66ecff'
  const len=.45+r()*2
  box(obj,col,0,0,0,len,.05,.05);glow(obj,col,0,0,0,3,.5,.76)
  obj.position.set(r()*100-50,r()*29-21,r()*76-38)
  if(Math.abs(obj.position.z)<16)obj.position.y-=21
  craft.push(obj)
 }
 return {city,animate(dt){craft.forEach((o,i)=>{o.position.x+=(i%2?1:-1)*(1+i%6)*dt;if(Math.abs(o.position.x)>56)o.position.x*=-.99})}}
}

export function dock(scene,z){
 const g=group(scene),deco=group(g), black=finish(0x182531),steel=finish(0x657687),gold=finish(0xd26125,'paint'),paint=finish(0x3c5160),deck=finish(0x647489,'deck')
 g.position.set(0,-.023,z);g.rotation.y=z>0?PI:0
 const cyan='#78eaff',orange='#ff9432'
 box(deco,deck,0,-.24,-2.6,4.5,.38,5.2)
 box(deco,black,0,-.62,-2.63,4.37,.45,5.2)
 box(deco,paint,0,-8.65,-2.88,3.83,16,4.7)
 for(const s of [-1,1]){
  for(let j=0;j<4;j++){
   box(deco,j%2?black:steel,s*2.08,-8,-1-j, .42,15.5,.64)
   box(deco,j%2?cyan:gold,s*2.299,-6,-1-j,.026,10,.042)
  }
  box(deco,black,s*1.91,-8,-.61,.38,15.2,.5)
  box(deco,steel,s*1.84,-6,-.34,.08,10,.11)
  for(let j=0;j<5;j++){
   box(deco,black,s*2.09,.44,-j-0.15,.085,1.02,.095)
   box(deco,gold,s*2.09,.93,-j-.15,.10,.18,.12)
   box(deco,orange,s*2.09,1.08,-j-.15,.08,.09,.08)
   glow(g,orange,s*2.09,1.12,-j-.15,.45,.45,.75)
  }
  for(const y of [.52,1.02])box(deco,steel,s*2.09,y,-2.16,.048,.053,4.29)
  for(let j=0;j<9;j++)box(deco,j%2?gold:black,s*(.37+j*.18),-.2,.013,.175,.23,.048).rotation.z=.26
  box(deco,cyan,s*1.6,-.46,.03,1.09,.073,.026)
  box(deco,black,s*1.56,.86,-1.28,.22,1.87,.35)
  box(deco,steel,s*1.56,1.56,-1.22,.26,.26,.49)
  box(deco,z<0?cyan:orange,s*1.56,1.61,-.96,.18,.12,.04)
  glow(g,z<0?cyan:orange,s*1.56,1.61,-.91,2.7,1.36,1)
  glow(g,z<0?cyan:orange,s*1.56,1.61,-.91,3,.095,.71)
  for(let j=0;j<5;j++){
   box(deco,black,s*1.56,1.0+j*.07,-1.27,.245,.032,.38)
   box(deco,steel,s*1.56,1.0+j*.07,-1.08,.082,.018,.035)
  }
  box(deco,black,s*1.56,.07,-1.26,.5,.23,.63)
  for(let j=0;j<6;j++)box(deco,orange,s*1.38,-.038,-.4-j*.8,.032,.012,.41)
  glow(g,cyan,s*1.6,-.45,.06,1.8,.57,.76)
 }
 for(let j=0;j<18;j++){
  box(deco,black,0,-j*1.04-1,-2.68,4.01,.23,4.68)
  box(deco,steel,0,-j*1.04-1.13,-2.68,4.025,.035,4.74)
 }
 box(deco,black,0,-.056,-.05,.51,.27,.45)
 for(let i=0;i<4;i++){
  const shaft=box(deco,i===1?gold:steel,0,0,.188+.053*i,1,1,1,new T.CylinderGeometry(.09-i*.013,.09-i*.013,.052,20))
  shaft.rotation.x=PI*.5
 }
 box(deco,gold,0,.077,-.05,.35,.038,.41)
 box(deco,paint,0,-2.4,-.27,2.88,2.3,.25)
 const mark=texture(512,384,c=>{
    c.fillStyle='#081521';c.fillRect(0,0,512,384)
    c.fillStyle='#ffc052';c.fillRect(0,0,512,14)
    c.fillStyle='#d4f8ff';c.font='bold 206px Arial';c.fillText(z<0?'01':'02',65,255)
    c.font='bold 36px Arial';c.fillText('E9   /   HIGHWIRE',65,324);emblem(c,358,74,84)
 })
 panel(g,mark,0,-2.35,-.131,2.68,2)
 batch(deco)
 return g
}
