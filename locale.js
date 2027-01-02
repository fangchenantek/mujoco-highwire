import dictionary from './en.json'
const url = new URL(location.href)
let stored
try {stored=localStorage.getItem('lab-language')} catch {}
export const en=(url.searchParams.get('lang')||stored||(/^(localhost|127\.)/.test(location.hostname)||navigator.language.startsWith('zh')?'zh':'en'))==='en'
document.documentElement.lang=en?'en':'zh-CN'
const pattern=new RegExp(Object.keys(dictionary).sort((a,b)=>b.length-a.length).join('|'),'g')
export function tr(value){
 if(!en||typeof value!=='string'||!/\p{Script=Han}/u.test(value))return value
 return value.replace(pattern,key=>dictionary[key]).replaceAll('，',', ').replaceAll('。','. ').replaceAll('（',' (').replaceAll('）',')').replaceAll('、',', ').replaceAll('：',': ')
}
const sw=document.createElement('button')
sw.translate=false
sw.id='lang'
sw.textContent=en?'中文':'English'
sw.onclick=()=>{
 const next=en?'zh':'en'
 try{localStorage.setItem('lab-language',next)}catch{}
 url.searchParams.set('lang',next)
 const seed=document.querySelector('#seed')?.value
 if(seed)url.searchParams.set('seed',seed)
 location.href=url.href
}
document.querySelector('header').append(sw)
const other=document.getElementById('switchRobot')
const base=location.protocol==='file:'?'https://fangchenantek.github.io/mujoco-highwire/':'./'
other.href=(other.dataset.g1?'../':base+'g1/')+'?lang='+(en?'en':'zh')
if(en){
 function update(n){
   if(n.nodeType===3){
     if(n.parentElement?.closest('script,style,[translate=no]'))return
     const v=tr(n.data)
     if(n.data!==v)n.data=v
   }else if(n.nodeType===1&&!n.matches('script,style,[translate=no]')){
     for(const attr of ['title','aria-label','placeholder']){
       const old=n.getAttribute(attr),v=tr(old)
       if(old!==v)n.setAttribute(attr,v)
     }
     n.childNodes.forEach(update)
   }
 }
 update(document.documentElement)
 new MutationObserver(list=>{
   for(const m of list){
     if(m.type==='childList')m.addedNodes.forEach(update)
     else update(m.target)
   }
 }).observe(document.documentElement,{childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder'],subtree:true})
}
