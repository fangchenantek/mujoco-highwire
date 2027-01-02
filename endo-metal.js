import * as T from 'three'
export function metal(meshes){
 const c=document.createElement('canvas'),w=1024;c.width=c.height=w
 const ctx=c.getContext('2d')
 let seed=3361,rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 ctx.fillStyle='#808080';ctx.fillRect(0,0,w,w)
 for(let size of [8,22,59,160,438,1024]){
  const field=document.createElement('canvas');field.width=field.height=size
  let cc=field.getContext('2d'),img=cc.createImageData(size,size)
  for(let i=0;i<img.data.length;i+=4)img.data.set([255*rnd(),255*rnd(),255*rnd(),255],i)
  cc.putImageData(img,0,0);ctx.globalAlpha=size===1024?.49:.34;ctx.drawImage(field,0,0,w,w)
 }
 for(let i=0;i<3200;i++){
  let x=rnd()*w,y=rnd()*w,t=rnd()<.48?.08*rnd():rnd()*6.283,L=1+Math.pow(rnd(),4)*124
  ctx.strokeStyle=rnd()<.34?'#fffdcc':'#140700';ctx.lineWidth=rnd()*1.3+.22;ctx.globalAlpha=.1+rnd()*.65
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+L*Math.cos(t),y+L*Math.sin(t));ctx.stroke()
 }
 const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 for(let o of meshes){
  let m=o.material
  o.frustumCulled=false
  if(!['Polished_alloy','Polished alloy','Chrome','Titanium','Oxide','Bronze'].includes(m.name))continue
  m.onBeforeCompile=shader=>{
   shader.uniforms.tooling={value:tex}
   shader.vertexShader='varying vec3 basePos;varying vec3 localN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbasePos=position;localN=normal;')
   shader.fragmentShader='varying vec3 basePos;varying vec3 localN;uniform sampler2D tooling;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 d=basePos*3.85;
   vec3 w=pow(abs(localN),vec3(4.));w/=max(.001,w.x+w.y+w.z);
   vec3 grain=(texture2D(tooling,d.zy).rgb*w.x+texture2D(tooling,d.xz).rgb*w.y+texture2D(tooling,d.xy).rgb*w.z)-.5;
   vec3 patina=texture2D(tooling,vec2(d.x+.54*d.z,d.y-.32*d.x)*.34).rgb-.5;
   float wear=smoothstep(.12,.33,grain.r+patina.g*.74);
   roughnessFactor=clamp(roughnessFactor+.044+grain.x*.33+patina.r*.22+.19*wear,.115,.7);
   diffuseColor.rgb*=vec3(1.05,1.,.92)*clamp(1.+grain.g*.63+patina.g*.52-.6*wear,.25,1.36);
   normal=normalize(normal+grain*.12+patina*.043);
   `)
  }
 }
}

