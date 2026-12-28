import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alignSeries, breakEvenFx, project, projectPaths, segments, shockFx } from "../src/lab/model.ts";
import { decomposeGniChange } from "../src/math.ts";
import { variables } from "../src/scenario.ts";

const json = p=>JSON.parse(readFileSync(new URL("../public/"+p, import.meta.url),"utf8"));
const data = json("data/road_to_50k_data.json");
const {countries,meta} = json("edition/paths.json");
const sim = data.simulator;
const paths = projectPaths(sim);

test("Lab and film source dates and 2025 Korean base agree",()=>{
  assert.equal(meta.gni.collected_at,data.metadata.sources["NY.GNP.MKTP.CD"].collected_at);
  assert.equal(meta.population.collected_at,data.metadata.sources["SP.POP.TOTL"].collected_at);
  assert.equal(meta.endYear,sim.base_year);
  assert.equal(countries.KOR.latest,sim.base_values.gni_pc_usd);
  assert.deepEqual(paths.map(p=>p.entry),[2033,2032,2031,2039,2033,2035]);
  assert.deepEqual([paths[4].exit,paths[4].reentry],[2034,2035]);
  assert.equal(paths[4].series.find(p=>p.year===2034).value,48510.72);
  assert.equal(paths[4].series.find(p=>p.year===2035).value,50521.07);
  assert.equal(paths[5].shockYear,2026);
  assert.deepEqual(paths[5].series[0],paths[0].series[0]);
  assert.deepEqual(paths[5].series.slice(9),paths[4].series.slice(9));
  assert.notEqual(paths[5].series[1].value,paths[4].series[1].value);
  assert.equal(paths[5].exit,null);
});

test("Both alignment thresholds preserve each source year, including missing years",()=>{
  for (const country of Object.values(countries)) for (const k of [30,50]) {
    assert.deepEqual(alignSeries(country,false,k),country.series);
    const origin = country["first"+k];
    const aligned = alignSeries(country,true,k);
    if (origin==null) assert.deepEqual(aligned,[]);
    else assert.deepEqual(aligned.map(p=>({year:p.year+origin,value:p.value})),country.series.filter(p=>p.year>=origin));
  }
  const kr = alignSeries(countries.KOR,true,30);
  assert.equal(kr[0].year,0);
  assert.equal(kr.at(-1).year,11);
  assert.equal(kr.at(-1).value,36957.67);
});

test("Event-time curves retain gaps and have no invented observations",()=>{
  for (const country of Object.values(countries)) {
    const points=alignSeries(country,true);
    if (country.first50==null) { assert.deepEqual(points,[]);continue; }
    assert.equal(points[0].year,0);
    assert.equal(points[0].value,country.entry);
    for (const offset of [5,10,15]) assert.equal(points.find(p=>p.year===offset)?.value ?? null, country["plus"+offset]);
    assert.deepEqual(segments(country.series).flat(),country.series);
  }
  assert.deepEqual(segments([{year:0},{year:1},{year:3}]).map(group=>group.length),[2,1]);
});

test("All exposed LMDI endpoints reconcile to published dollars",()=>{
  for (const [iso,c] of Object.entries(data.formula.countries)) {
    assert.ok(c.available_years.length>1);
    for (const year of c.available_years) {
      const row = c.series[year];
      const point = countries[iso].series.find(p=>p.year===year);
      assert.ok(Math.abs(point.value-row.gni_pc_usd)<=0.0051,iso+" "+year);
      assert.ok(Math.abs(decomposeGniChange(c.series[c.available_years[0]],row).residual_usd)<1e-6);
    }
  }
});

test("Annual identity at each input boundary under both FX shock timings and no shock",()=>{
  const inputs = variables.reduce((sets,v)=>sets.flatMap(s=>[v.min,v.max].map(x=>({...s,[v.key]:x}))),[{}]);
  for (const p of [...inputs,...paths.map(o=>o.params)]) for (const shock of [false,true,"early"]) {
    const out = project(sim,p,shock);
    const base = sim.base_values;
    let gdp = base.gni_pc_usd/(1+base.nfi_gdp_share_pct/100);
    let entry=null,exit=null,reentry=null;
    for (let i=1;i<out.series.length;i++) {
      const {year,value}=out.series[i];
      const changed = shock==="early" ? i===1 : shock && entry!=null && year===entry+1;
      const fx=changed ? shockFx : p.fx_change_pct;
      gdp *= (100+p.real_growth_pct)*(100+p.deflator_pct)/((100+fx)*(100+p.pop_growth_pct));
      const exact=gdp*(1+p.nfi_share_pct/100);
      assert.ok(Math.abs(exact-value)<0.0051);
      if (entry==null && exact>=50000) entry=year;
      if (entry!=null && exact<50000 && exit==null) exit=year;
      if (exit!=null && exact>=50000 && reentry==null) reentry=year;
      if (entry===year) {
        const limit = breakEvenFx(p,exact,50000);
        const next = exact * (100+p.real_growth_pct)*(100+p.deflator_pct)/((100+limit)*(100+p.pop_growth_pct));
        assert.ok(Math.abs(next-50000)<1e-8);
      }
    }
    assert.deepEqual([out.entry,out.exit,out.reentry],[entry,exit,reentry]);
  }
});

test("A positive observed FX shock changes exactly one rate and carries the new level forward",()=>{
  const report = json("edition/retention.json");
  const base = paths[0];
  for (const section of [report, report.extra[5], report.extra[15]]) {
    const countries = Object.values(section.countries);
    assert.equal(section.meta.total,countries.length);
    assert.equal(section.meta.kept,countries.filter(c=>c.firstExit==null).length);
    for (const c of countries) {
      const rate=c.worst.fxPct;
      if (rate==null || rate<0.005) continue;
      for (const timing of [true,"early"]) {
        const result=project(sim,base.params,timing,rate);
        assert.equal(result.shockYear,timing===true?2034:2026);
        for (const [i,point] of result.series.entries()) {
          const adjustment=point.year>=result.shockYear?1+rate/100:1;
          assert.ok(Math.abs(point.value-base.series[i].value/adjustment)<.0101);
        }
      }
    }
  }
  for (const rate of [NaN,Infinity,-1]) assert.throws(()=>project(sim,base.params,true,rate),RangeError);
});
