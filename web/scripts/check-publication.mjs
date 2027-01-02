import { strict as assert } from 'node:assert';
import { readFile, stat, open } from 'node:fs/promises';
const dist=new URL('../dist/',import.meta.url);
const read=name=>readFile(new URL(name,dist),'utf8');
const html=await read('index.html'),article=await read('analysis.html'),sim=await read('simulator/index.html');
const brand='5만 달러의 조건 · ROAD TO $50K | databrew BREWMENTARY 001';
assert.ok(html.includes('<title>'+brand+'</title>'));
const downloaded=JSON.parse(await read('data/road_to_50k_data.json'));
assert.equal(downloaded.metadata.project,brand);
assert.equal(downloaded.metadata.edition,'001');
assert.equal(downloaded.metadata.runtime_seconds,278);
for(const page of [html,article,sim]){
 assert.ok(page.includes('<title>'+brand+'</title>'));
 for (const field of ['og:title','twitter:title']) assert(page.includes(field+'" content="'+brand+'"'),field);
 assert.doesNotMatch(page,/5만 달러의 자격|BREWMENTARY[ -]003|7분 28초|watch-0728|review-[a-f0-9]{32}/);
 assert.ok(page.includes('BREWMENTARY 001'));
 assert.ok(page.includes('brewmentary-001-0438.jpg'));
 assert.ok(page.includes('https://50k.databrew.co.kr/'));
 for(const k of page.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g))JSON.parse(k[1]);
}
assert.doesNotMatch(html,/noindex|media\/eaves|score-0728|watch-0748/);
for(const s of ['<dt>기획·제작</dt><dd>김원</dd>','<dt>영상</dt><dd>정인혜·권다빈</dd>','const introSec=10;','const lengthSec=278;','id="sExperiment"','id="sCredits"','id="dcEnd"','id="sEnding"','id="dcHouse"','id="seriesMark"','id="trialTip"','id="fxTip"','id="fYears"','id="jp-year"','id="ch4-base"','우리의 하루는 얼마나 달라질까?','BREWMENTARY-001-0438.mp4','정부 성장률 전망 등을 토대로 한 databrew의 조건부 추산','5만 달러를 겨우 ','2015년 아일랜드 경제는 24.6% 성장했다.','환산율 변동 기여분','직접 계산해 보는 대한민국의 5만 달러'])assert(html.includes(s),s);
assert.match(html,/<a id="begin" href="\.\/watch-0438\.mp4\?v=[^"]+"/);
assert.equal(html.match(/download="BREWMENTARY-001-0438\.mp4"/g).length,3);
for(const p of ['cover','race','dna','formula','simulator','illusion','epilogue']){
 assert.ok(article.includes('id="'+p+'"'),p);assert.ok(article.includes('href="#'+p+'"'),p)
}
assert.ok(article.includes('다큐멘터리 〈5만 달러의 조건〉 보기'));
assert.ok(sim.includes('id="simulator"')&&sim.includes('/simulator/assets/'));
const unique=new Set(Array.from(html.matchAll(/\bmedia\/(?:mobile\/)?[\w.-]+\.(?:mp4|m4a|jpg|woff2|png)/g),m=>m[0]));
for(const file of unique){
 assert.ok((await stat(new URL(file,dist))).size>0,file);
 if(/\.(mp4|m4a)$/.test(file)&&!file.includes('mobile/'))assert.ok((await stat(new URL(file.replace('media/','media/mobile/'),dist))).size>0,file)
}
const fd=await open(new URL('watch-0438.mp4',dist));
try{
 const buf=Buffer.alloc(4096);
 await fd.read(buf,0,4096,0);
 assert(buf.includes('moov')&&buf.includes('ftyp'));
 const idx=buf.indexOf('mvhd');
 assert(idx>0);assert.equal(buf.readUInt32BE(idx+20)/buf.readUInt32BE(idx+16),278);
}finally{await fd.close()}
console.log('BREWMENTARY 001, 278s, seven chapters and '+unique.size+' references verified.');
