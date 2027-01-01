import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

export async function checkRevision(html, root=new URL('../',import.meta.url)) {
  const read=name=>readFile(new URL(name,root),'utf8');
  const json=async name=>JSON.parse(await read(name));
  const primary=await json('public/data/road_to_50k_data.json');
  const outlook=await json('public/edition/outlook.json');
  const annual=await json('../data/raw/motir_annual_exports.json');
  const fxRows=(await read('public/edition/ecos-731Y003-0000003-2026.csv')).trim().split(/\r?\n/).slice(1).map(row=>row.split(','));
  assert.equal(fxRows.length,252);
  assert.equal(new Set(fxRows.map(([date])=>date)).size,252);
  assert.ok(fxRows.every(([date,v],i)=>/^2026-\d\d-\d\d$/.test(date)&&Number(v)>0&&(!i||date>fxRows[i-1][0])));
  assert.equal(fxRows.at(-1)[0],'2026-12-31');
  assert.equal(Number(fxRows.at(-1)[1]),1325.9);
  const mean=fxRows.reduce((sum,[,v])=>sum+Number(v),0)/fxRows.length;
  assert.ok(Math.abs(outlook.fx2026-mean)<1e-8);
  const usd=outlook.gdpKrw2025*(1+outlook.growth2026/100)/outlook.population2026/mean;
  assert.equal(Math.round(usd),outlook.gdp2026);
  assert.equal(Math.round(usd*(1+outlook.premiumPct/100)),outlook.gni2026);
  const scene=JSON.parse(html.match(/const\s+DATA\s*=\s*(\{[^\n]+\});/)[1]);
  assert.deepEqual(scene.o,outlook,'Update the film and outlook.json together');
  assert.deepEqual(scene.exportsAnnual,annual.rows);
  assert.deepEqual(primary.dna.semicon_export_engine.annual_exports,annual);
  assert.equal('bok_ecos_comparison' in primary.hero,false);
  assert.equal(Object.keys(primary.dna.exhibition.countries).length,7);
  for(const c of Object.values(primary.dna.exhibition.countries)){
    assert.ok(!['gni_vs_gdp_note','sector_chart','structure_shift'].some(k=>k in c));
    assert.ok(c.core_industries.every(i=>i.name&&i.companies&&!('metric_label' in i)));
  }
  const [a,b]=annual.rows;
  for(const r of annual.rows){
    assert.equal(+(r.chip*100/r.total).toFixed(1),r.pct);
    assert.ok(html.includes(Math.round(r.chip/1e8).toLocaleString('en-US')+'<small>억 달러'));
  }
  assert.ok(html.includes((b.chip/a.chip).toFixed(2)+'배'));
  assert.ok(html.includes('약 '+Math.round(b.pct)+'달러가 반도체'));
  assert.doesNotMatch(html,/3,403|아홉 달|42달러가 반도체|exports9|2026년 1~9월|1,350원|2026-12-21"|1432\.47/);
  for(const id of ['rate','xFx']){
    const tag=html.match(new RegExp('<input [^>]*id="'+id+'"[^>]*>'))?.[0]??'';
    assert.match(tag,/min="1300" max="1550" step="0.1"/);
  }
  assert.ok(html.includes('왜 1,400원일까?'));
  const data=outlook;
  const won=data.gdpKrw2025*(1+data.growth2026/100)*(1+data.growth2027/100)*(1+data.premiumPct/100)/data.population2027;
  assert.equal((won/50000).toFixed(3),'1406.983');
  assert.equal((won/1407-50000).toFixed(2),'-0.60');
  assert.equal(Math.round(won/1325.9),53058);
  assert.equal(Math.round(won/1400),50249);
  assert.equal(Math.round(won/1450),48517);
}
