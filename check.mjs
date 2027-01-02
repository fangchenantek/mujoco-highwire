import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('output',{recursive:true})
const chrome=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const errors=[]
try{
 const p=await chrome.newPage({viewport:{width:1540,height:940}})
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,400))})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))})
 const state=()=>p.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const snap=async id=>{
   await p.screenshot({path:'output/'+id+'.jpg',quality:92})
   console.log(id,(await p.evaluate(()=>document.body.innerText.match(/[\u3400-\u9fff]+/g)||[])).slice(0,35))
 }
 const url=process.env.TEST_URL||pathToFileURL('output/Highwire.html').href
 await p.goto(url+'?lang=en',{timeout:180000})
 await p.waitForFunction(()=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).mode,null,{timeout:40000})
 const g1=await p.locator('#gripError').count()
 if(g1){
   assert.equal((await state()).torque.length,29)
   await p.evaluate(()=>{window.advanceTime(0);document.querySelector('#reset').click()
     window.advanceTime(300);document.querySelector('#forward').click();window.advanceTime(900)})
   const mid=await state()
   assert(mid.feet.some(f=>f.load<1&&f.y>.042))
   await snap('g1-step')
   await p.evaluate(()=>window.advanceTime(4200))
   assert.equal((await state()).steps,2)
   await p.evaluate(()=>{document.querySelector('#reset').click();window.advanceTime(300)})
 }
 await snap('highwire')
 await p.evaluate(()=>{window.advanceTime(0);document.querySelector('#reset').click();window.advanceTime(500);document.querySelector('#drop').click();window.advanceTime(1400)})
 await snap('flight')
 await p.evaluate(()=>window.advanceTime(10000))
 await snap('landing')
 const v=await state()
 assert.equal(v.mode,'fallen')
 assert.ok(v.paused)
 assert.equal(await p.locator('#watchFall').isVisible(),true)
 await p.click('#watchFall')
 assert.ok((await state()).watchingFall)
 await p.click('#closeFall')
 await p.click('#again')
 assert.notEqual((await state()).mode,'fallen')
 await p.click('#lang')
 await p.waitForFunction(()=>document.documentElement.lang==='zh-CN'&&window.render_game_to_text,null,{timeout:150000})
 await snap('zh')
 assert.deepEqual(errors,[])
}finally{await chrome.close()}

