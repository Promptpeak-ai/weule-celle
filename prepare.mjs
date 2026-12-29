// Optional setup for the camera comparisons in clock/. Run from the repository root.
// Fetch only the three published exhibition images named here, or read the same files
// from an extracted exhibition package. Validate before writing. Never replace a file.
import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=fileURLToPath(new URL('./clock/',import.meta.url))
const list=JSON.parse(await fs.readFile(path.join(dir,'dateien.json')))
const origin='https://history.promptpeak.ai/celle/herzschlag/'
const argv=process.argv.slice(2)
assert(argv.length===0||argv.length===2&&argv[0]==='--from','Usage: node prepare.mjs [--from PATH_TO_EXTRACTED_WORKSHOP]')
const files=['werk/links.jpg','werk/rechts.jpg','werk/vorlage.png']
const hash=b=>createHash('sha256').update(b).digest('hex')
const limit=4*1024*1024
async function exists(p){
 try{return await fs.lstat(p)}
 catch(e){if(e.code==='ENOENT')return null;throw e}
}
async function load(file){
 if(argv.length){
  const source=path.resolve(argv[1],file)
  const st=await fs.lstat(source)
  assert(st.isFile()&&st.size>0&&st.size<=limit)
  return fs.readFile(source)
 }
 const r=await fetch(new URL(file,origin),{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(60000)})
 assert(r.ok&&r.body,'Download failed for '+file)
 const parts=[];let bytes=0
 for await(const part of r.body){
  bytes+=part.byteLength
  assert(bytes<=limit,'Unexpected size')
  parts.push(part)
 }
 return Buffer.concat(parts)
}
assert((await fs.lstat(dir)).isDirectory()&&(await fs.lstat(path.join(dir,'werk'))).isDirectory())
for(const file of files){
 const dest=path.join(dir,file),st=await exists(dest)
 assert(/^[0-9a-f]{64}$/.test(list[file]))
 if(st){
  assert(st.isFile()&&st.size<=limit,'Unexpected destination: '+file)
  assert.equal(hash(await fs.readFile(dest)),list[file],'Existing file differs. Kept it unchanged: '+file)
 }else{
  const b=await load(file)
  assert.equal(hash(b),list[file],file+' differs from the exhibition package')
  const h=await fs.open(dest,'wx',0o644)
  try{await h.writeFile(b);await h.sync()}finally{await h.close()}
  assert.equal(hash(await fs.readFile(dest)),list[file])
 }
 console.log('Verified',file)
}
console.log('Ready. Run: cd clock && node pruefen.mjs')
