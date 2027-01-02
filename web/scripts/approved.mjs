// Build only the pinned release snapshot. No network fallbacks to the mutable data pipeline.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
const web=fileURLToPath(new URL('../',import.meta.url));
const rows=JSON.parse(fs.readFileSync(path.join(web,'approved.json')));
if(!rows.some(r=>r.file==='watch-0438.mp4'))throw Error('Missing approved movie');
const output=path.join(web,'dist');
const base='https://50k.databrew.co.kr/';
function sha(file) {
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()) return '';
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}
function requireLocal(root,file) {
  const src=path.resolve(root,file);
  if(!src.startsWith(path.resolve(root)+path.sep)||!/^[-\w./]+$/.test(file)||file.includes('..'))throw Error(file);
  return src;
}
const wanted=new Set();
for(const item of rows){
 const {file,source,sha256}=item;
 const key=file==='simulator'?'simulator/index.html':file;
 const dest=requireLocal(output,key);
 if(wanted.has(key))throw Error('Duplicate path '+key);
 wanted.add(key);
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 const candidates=source?[requireLocal(web,source)]:[process.env.BREW_MEDIA_DIR,path.join(web,'public')].filter(Boolean).map(root=>requireLocal(root,file));
 const src=candidates.find(f=>sha(f)===sha256);
 if(source&&!src)throw Error('Source drift: '+file);
 if(sha(dest)===sha256)continue;
 if(src){
  if(process.env.BREW_VERIFY_LINKS==='1'&&!fs.existsSync(dest))fs.linkSync(src,dest);
  else fs.copyFileSync(src,dest);
 }else{
  if(process.env.BREW_OFFLINE==='1')throw Error('Missing exact offline asset: '+file);
  const tmp=dest+'.partial';
  let ok=false;
  for(let i=0;i<3&&!ok;i++){
   const res=await fetch(base+file+'?asset='+sha256.slice(0,14),{redirect:'error',headers:{'User-Agent':'databrew-release-build/1.0'}});
   if(res.ok){
    await pipeline(Readable.fromWeb(res.body),fs.createWriteStream(tmp));
    ok=sha(tmp)===sha256;
   }else await res.body?.cancel();
   if(!ok)await new Promise(resolve=>setTimeout(resolve,1000*(i+1)));
  }
  if(!ok)throw Error('Missing or changed AWS asset: '+file);
  fs.renameSync(tmp,dest);
 }
 if(sha(dest)!==sha256)throw Error('Checksum mismatch: '+file);
}
for(const f of fs.readdirSync(output,{recursive:true})){
 if(fs.statSync(path.join(output,f)).isFile()&&!wanted.has(f.replaceAll('\\','/')))throw Error('Unexpected build artifact. Use a clean dist: '+f)
}
console.log('Verified the full 04:38 release with SHA-256:',rows.length,'files');
