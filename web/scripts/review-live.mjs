// Read the 4:38 release, preserve the input, and emit a local candidate only.
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';
import {revise} from './revise-2027.mjs';
import {checkRevision} from './check-revision.mjs';

const [source,folder]=process.argv.slice(2);
if(!source||!folder)throw Error('Usage: node web/scripts/review-live.mjs --from-live|path/to/index.html review-folder');
const root=resolve(folder);
await mkdir(root,{recursive:true});
const dir=await mkdtemp(join(root,'film-0438-'));
const read=async name=>JSON.parse(await readFile(new URL(name,import.meta.url),'utf8'));
const live=async()=>{
  const r=await fetch('https://50k.databrew.co.kr/',{redirect:'error',signal:AbortSignal.timeout(30000),cache:'no-store'});
  if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error('Unexpected film response '+r.status);
  return r.text();
};
const html=source==='--from-live'?await live():await readFile(source,'utf8');
assert.match(html,/5만 달러의 조건/);
assert.match(html,/\b(?:const|let)\s+lengthSec\s*=\s*278(?:\.0+)?\s*;/);
await writeFile(join(dir,'original.html'),html,{flag:'wx'});
console.log('운영본 원본 보관',dir);
const outlook=await read('../public/edition/outlook.json');
const annual=await read('../../data/raw/motir_annual_exports.json');
const candidate=revise(html,outlook,annual.rows);
const fingerprints=s=>s.match(/(?:\b(?:const|let)\s+(?:lengthSec|introSec)\s*=[^;]*;|<(?:video|audio|source)\b[^>]*>|[^\s"'<>]+\.(?:mp4|m4a|webm|mp3)\b)/g);
assert.deepEqual(fingerprints(candidate),fingerprints(html));
assert.match(candidate,/5만 달러의 조건/);
const scripts=[...candidate.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.ok(scripts.length>0);
for(const [,js] of scripts)new Script(js); // Parse, never execute the downloaded page.
await checkRevision(candidate);
await writeFile(join(dir,'index.html'),candidate,{flag:'wx'});
console.log('검토용 수정본 저장',join(dir,'index.html'));
