/* Serve only the packaged viewer and the files listed with it, on loopback.
 * All other links open the corresponding documents in the exhibition. */
import * as fs from 'node:fs'
import {createServer} from 'node:http'
import {extname} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=new URL('./',import.meta.url),assets=JSON.parse(fs.readFileSync(new URL('dateien.json',dir)))
const current='https://history.promptpeak.ai/celle/herzschlag/'
const content={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'}
const port=Number(process.argv[2]||4198)
assert(Number.isInteger(port)&&port>=1024&&port<65536)
const root='http://127.0.0.1:'+port+'/'
const app=createServer((req,res)=>{
 function halt(code){res.writeHead(code);res.end()}
 try{
  if(req.method!=='GET'&&req.method!=='HEAD')return halt(405)
  if(req.headers.host!=='127.0.0.1:'+port)return halt(403)
  const u=new URL(req.url,root)
  if(u.origin!==new URL(root).origin)return halt(403)
  const k=u.pathname.slice(1)
  if(k===''&&!u.search){
   res.writeHead(302,{Location:'/raum.html'});res.end();return
  }
  if(k==='favicon.ico')return halt(204)
  if(k&&(!/^[a-zA-Z0-9._/-]+$/.test(k)||k.startsWith('/')||k.includes('..')))return halt(404)
  if(!Object.hasOwn(assets,k)){
   if(k===''||k.endsWith('.html')||k.endsWith('.mp4')||k.endsWith('.zip')){
    res.writeHead(302,{Location:current+k+u.search});res.end();return
   }
   return halt(404)
  }
  if(!content[extname(k)])return halt(404)
  const b=fs.readFileSync(new URL(k,dir))
  if(createHash('sha256').update(b).digest('hex')!==assets[k]&&!process.env.WERKSTATT)return halt(409)
  res.writeHead(200,{'Content-Type':content[extname(k)],'Content-Length':b.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(req.method==='HEAD'?undefined:b)
 }catch{halt(400)}
})
app.listen(port,'127.0.0.1',()=>console.log(root+'raum.html'))
