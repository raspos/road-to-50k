// Explicit, local candidate step. npm run build only verifies a checked-in edition.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const manifest=JSON.parse(read('approved.json'));
const digest=(name,b)=>createHash(name).update(b).digest('hex');
const fresh=read('analysis-dist/analysis.html');
const root=source=>source.match(/<div id="root">[\s\S]*?<\/div>(?=\s*<noscript>)/)?.[0];
assert(root(fresh)?.includes('id="simulator"'));
const files=fs.readdirSync('analysis-dist/assets');
for(const section of ['analysis','simulator']){
 const path='approved/'+section+'.html', prefix=section==='analysis'?'':'simulator/';
 let html=read(path);
 assert(root(html));
 html=html.replace(root(html),()=>root(fresh));
 for(const f of files.filter(name=>name.endsWith('.js'))){
  const type=['App-','analysis-','_virtual_road-to-50k-article-'].find(key=>f.startsWith(key));
  assert(type,f);
  const row=manifest.find(x=>x.file.startsWith(prefix+'assets/'+type)&&x.file.endsWith('.js'));
  assert(row&&html.includes(row.file.slice(prefix.length)),f);
  let code=read('analysis-dist/assets/'+f);
  if(section==='simulator'&&type==='analysis-'){
   assert(code.includes('window.location.hash.slice(1)'));
   code=code.replace('window.location.hash.slice(1)','(window.location.hash.slice(1)||"simulator")')
  }
  html=html.replaceAll(row.file.slice(prefix.length),'assets/'+f);
  row.file=prefix+'assets/'+f;
  row.source='approved/'+row.file;
  fs.writeFileSync(row.source,code);
 }
 fs.writeFileSync(path,html);
}
for(const row of manifest){
 if(['data/road_to_50k_data.json','edition/retention.md','edition/verification.md'].includes(row.file)){
  row.source='public/'+row.file;
  fs.writeFileSync(row.source,read(row.source));
 }
 if(!row.source)continue;
 const b=fs.readFileSync(row.source);
 Object.assign(row,{bytes:b.length,sha256:digest('sha256',b),md5:digest('md5',b)});
}
assert.equal(new Set(manifest.map(row=>row.file)).size,113);
fs.writeFileSync('approved.json',JSON.stringify(manifest,null,2)+'\n');
