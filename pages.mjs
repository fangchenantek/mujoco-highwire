// Split the standalone build for caching across seed, language and condition URLs.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const dir='output/site/'
fs.mkdirSync(dir,{recursive:true})
const save=(prefix,source)=>{
 const name=prefix+'-'+createHash('sha256').update(source).digest('hex').slice(0,12)+'.js'
 fs.writeFileSync(dir+name,source)
 return '<script src="./'+name+'"></script>'
}
const html=fs.readFileSync('output/Highwire.html','utf8')
const a=html.indexOf('>',html.indexOf('id="endo-glb"'))+1
const b=html.indexOf('</script>',a)
const c=html.indexOf('</script></body>',b)
if(a<1||b<a||c<b)throw Error('Unexpected template')
const model=save('mesh','document.getElementById("endo-glb").textContent="'+html.slice(a,b)+'"')
const app=save('app',html.slice(html.indexOf('<script>',b)+8,c))
const page=html.slice(0,a)+'</script>'+model+app+html.slice(c+'</script>'.length)
fs.writeFileSync(dir+'index.html',page.replace('</head>','<link rel="icon" href="data:,"></head>'))
fs.writeFileSync(dir+'.nojekyll','')

