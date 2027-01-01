import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {checkRevision} from '../scripts/check-revision.mjs';

const html=await readFile(new URL('../index.html',import.meta.url),'utf8');

test('film, download and 2026 annual sources agree',()=>checkRevision(html));
test('an obsolete film export label blocks the build',async()=>{
  await assert.rejects(checkRevision(html.replace('5,342<small>','3,403<small>')));
});

test('film calculator keeps the reader’s choice into the shock scene',()=>{
  const o=JSON.parse(html.match(/const DATA=(\{[^\n]+\});/)[1]).o;
  const select=re=>html.match(re)[0];
  const model=Function('o',[
    'const state={rate:null,play:false},rate={min:1300,max:1550};let fLoss=0;',
    'const syncButtons=()=>{},render=()=>{};',
    select(/^const gdp=o\.gdpKrw2025.*$/m),select(/^const clamp=.*$/m),
    select(/^const autoRate=.*$/m),select(/function directRate\(n\)\{[\s\S]*?\n\}/),
    select(/function resetSix\(\)\{[\s\S]*?\n\}/),select(/function sixRun\(s=state\.six\)\{[\s\S]*?\n\}/),
    'resetSix();return {directRate,sixRun,autoRate};'
  ].join('\n'))(o);
  for(const [fx,entry,next] of [[1325.9,53058,52129],[1400,50249,49370],[1325.9,53058,52129]]){
    model.directRate(fx);
    const r=model.sixRun();
    assert.equal(r.fx,fx);
    assert.equal(Math.round(r.a[0]),entry);
    assert.equal(Math.round(r.a[1]),next);
  }
  model.directRate(1407);
  assert.equal(model.sixRun().gap.toFixed(2),'-0.60');
  assert.deepEqual([26,31,39].map(model.autoRate),[1320,1400,1450]);
});
