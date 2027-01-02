import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const html=fs.readFileSync('lab.html','utf8').replace('/*CSS*/',()=>fs.readFileSync('lab.css','utf8'))
for(const channel of ['chrome','msedge']){
 const browser=await chromium.launch({channel})
 try{
   const p=await browser.newPage()
   await p.setContent(html)
   await p.evaluate(()=>{
     document.body.prepend(document.createElement('div'))
     document.body.append(document.createElement('aside'))
     document.querySelector('header').append(Object.assign(document.createElement('button'),{id:'lang',textContent:'English'}))
   })
   for(const [width,height] of [[1506,695],[781,680],[1516,1214],[1440,900],[390,830]]){
     await p.setViewportSize({width,height})
     const layout=await p.evaluate(()=>['header','main','footer'].map(k=>{
       const a=document.querySelector(k).getBoundingClientRect()
       return [a.y,a.height]
     }))
     console.log(channel,width,layout)
     assert(layout[0][0]===0 && layout[0][1]<=80 && layout[1][1]>height*.65)
   }
 }finally{await browser.close()}
}
