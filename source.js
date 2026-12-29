// The build embeds unminified source from this project, independent of third-party code.
export function sourceViewer(){
 const $=id=>document.getElementById(id)
 const tabs=[
   ['一行版','play.py',__PLAY__],['全身救险','recovery.js',__RECOVERY__],
   ['平衡控制','physics.js',__PHYSICS__,'  step(){','  advance(dt)'],
   ['推与力矩','physics.js',__PHYSICS__,'  // 把击中','  // 阵风'],
   ['风与油','physics.js',__PHYSICS__,'  // 阵风','  // 指定'],
   ['投掷碰撞','physics.js',__PHYSICS__,'  // 指定','  // cfrc'],
   ['受力','physics.js',__PHYSICS__,'  // cfrc','  get time'],
   ['反馈增益','design.py',__DESIGN__,'def design','def with_projectiles'],
   ['模型全文','design.py',__DESIGN__],['物理全文','physics.js',__PHYSICS__],['玩法全文','arena.js',__GAME__]]
 let current=''
 const tokens=/((?:\/\/|#).*|'.*?'|".*?"|\b(?:const|if|return|function|def|lambda|for|while|let|this|true|false|else|in|of|new|break|continue|import|from|export|class)\b|\b\d+(?:\.\d+)?\b)/g
 function show(i){
    const [,file,src,start,end]=tabs[i]
    const offset=start?src.indexOf(start):0
    const n=src.slice(0,offset).split('\n').length
    current=src.slice(offset,end?src.indexOf(end):undefined).trimEnd()
    $('filename').textContent=file+'  /  L'+n+'–'+(n+current.split('\n').length-1)
    const pre=$('code');pre.replaceChildren()
    $('compactInfo').hidden=file!=='play.py'
    if(file==='play.py'){
      const payload=current.match(/b64decode\('([^']+)'\)/)[1]
      $('filename').textContent='play.py  /  '+current.length+' 字符'
      $('encoded').textContent=payload.length+' 字符'
      pre.classList.add('compact')
    }else pre.classList.remove('compact')
    for(const [index,line] of current.split('\n').entries()){
      const el=document.createElement('div')
      el.dataset.n=n+index
      if(/this\.motion\.carry|d\.ctrl\[j.u\]|this\.lifts\[m\.foot\]|servo\(j\[|this\.request\(|this\.mj\.mj_step|f\[k\+5\]|this\.windZ=|this\.grip\(\.012\)|v\.set\(\[dx|row\.ext=|K=np\.linalg\.solve/.test(line))el.className='core'
      line.split(tokens).forEach((text,k)=>{
        if(k%2===0){el.append(text);return}
        const frag=document.createElement('span')
        frag.style.color=/^(#|\/\/)/.test(text)?'#93b19e':/^['"]/.test(text)?'#f8c77b':/^\d/.test(text)?'#92eaff':'#ffa7b3'
        frag.textContent=text;el.append(frag)
      })
      pre.append(el)
    }
    pre.scrollTo(0,0)
    Array.from($('tabs').children).forEach((b,j)=>b.classList.toggle('on',i===j))
 }
 tabs.forEach(([name],i)=>{
   const b=document.createElement('button')
   b.textContent=name;b.onclick=()=>show(i);$('tabs').append(b)
 })
 $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(current);$('copy').textContent='已复制'}
    catch{const r=document.createRange();r.selectNodeContents($('code'));getSelection().removeAllRanges();getSelection().addRange(r);$('copy').textContent='按 Ctrl+C'}
    setTimeout(()=>$('copy').textContent='复制代码',1800)
 }
 show(0)
}
