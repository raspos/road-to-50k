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
const cents = n => Number(n.toFixed(2));
const raw = code => JSON.parse(readFileSync(
  new URL("../../data/raw/wb_"+code+".json",import.meta.url),"utf8"
)).records;
const series = code => new Map(raw(code).map(r=>[r.countryiso3code+"-"+r.date,r.value]));
const totals = series("NY.GNP.MKTP.CD"), pop = series("SP.POP.TOTL");
const key = "KOR-"+sim.base_year;
const rawIncome = totals.get(key)/pop.get(key);
const rawRatio = series("NY.GNP.MKTP.CN").get(key)/series("NY.GDP.MKTP.CN").get(key);

// Frozen pre-correction inputs. Do not use production data to recreate the old fixture.
const historical = {
  base_year:2025, max_horizon_year:2060, target_gni_pc_usd:50000,
  base_values:{ gni_pc_usd:36957.67, nfi_gdp_share_pct:1.51 },
  presets:[
    {id:"baseline",params:{real_growth_pct:2,deflator_pct:2,pop_growth_pct:-0.1,fx_change_pct:0,nfi_share_pct:1.7}},
    {id:"high",params:{real_growth_pct:2.8,deflator_pct:2.2,pop_growth_pct:-0.05,fx_change_pct:-1.5,nfi_share_pct:2.2}},
    {id:"low",params:{real_growth_pct:1.3,deflator_pct:1.8,pop_growth_pct:-0.15,fx_change_pct:1,nfi_share_pct:1.2}},
  ],
};

test("Lab and film source dates and 2025 Korean base agree",()=>{
  assert.equal(meta.gni.collected_at,data.metadata.sources["NY.GNP.MKTP.CD"].collected_at);
  assert.equal(meta.population.collected_at,data.metadata.sources["SP.POP.TOTL"].collected_at);
  assert.equal(meta.endYear,sim.base_year);
  assert.equal(sim.base_values.gni_pc_usd,rawIncome);
  assert.equal(sim.base_values.nfi_gdp_share_pct,(rawRatio-1)*100);
  assert.equal(countries.KOR.latest,cents(sim.base_values.gni_pc_usd));
  assert.equal(countries.KOR.latest,historical.base_values.gni_pc_usd);
  assert.equal(cents(sim.base_values.nfi_gdp_share_pct),historical.base_values.nfi_gdp_share_pct);
});

test("Archived two-decimal inputs reproduce the original long-range illustration",()=>{
  const paths=projectPaths(historical);
  assert.equal(paths[0].series.find(p=>p.year===2033).value,51238.40);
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

test("Current trajectories use unrounded WDI income and GNI/GDP, with one FX shock",()=>{
  assert.deepEqual(paths.map(p=>p.entry),[2033,2032,2031,2039,2033,2035]);
  assert.deepEqual([paths[4].exit,paths[4].reentry,paths[5].shockYear,paths[5].exit],[2034,2035,2026,null]);
  assert.deepEqual(paths[5].series[0],paths[0].series[0]);
  assert.deepEqual(paths[5].series.slice(9),paths[4].series.slice(9));
  assert.notEqual(paths[5].series[1].value,paths[4].series[1].value);
  for(const path of paths) {
    const p=path.params;
    const annual=(100+p.real_growth_pct)*(100+p.deflator_pct)/((100+p.pop_growth_pct)*(100+p.fx_change_pct));
    const shockAt=path.id==="early"?2026:path.id==="shock"?2034:null;
    assert.equal(path.shockYear,shockAt);
    for(let i=0;i<=2060-2025;i++){
      const year=2025+i;
      const shocked=shockAt!==null&&year>=shockAt;
      const amount=i===0?rawIncome:rawIncome/rawRatio * annual**i * (100+p.nfi_share_pct)/100
        * (shocked?(100+p.fx_change_pct)/110:1);
      assert.deepEqual(path.series[i],{year,value:cents(amount)},path.id+" "+year);
    }
  }
});

test("Both published retention notes reproduce the current WDI projection",()=>{
  const growth=1.02*1.02/.999;
  const entry=rawIncome/rawRatio*growth**8*1.017;
  const fx=(entry*growth/50000-1)*100;
  const under=entry*growth/1.10, back=under*growth;
  const loss=(1-50000/entry)*100;
  const money=n=>n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})+"달러";
  const read=relative=>readFileSync(new URL(relative,import.meta.url),"utf8").replaceAll("\r\n","\n");
  const source=read("../../docs/retention.md"), edition=read("../public/edition/retention.md");
  assert.equal(edition,source.replaceAll("../web/public/edition/","./"));
  const paragraph=source.split("\n").find(line=>line.startsWith("**어디까지 하락을 감당할 수 있나."));
  for(const value of ["2033년 "+money(entry),"2034년 "+money(under),"2035년 "+money(back),
    loss.toFixed(2)+"%",fx.toFixed(2)+"%"]) assert.ok(paragraph.includes(value),value);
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
      const key=iso+"-"+year;
      assert.equal(row.gni_pc_usd,totals.get(key)/pop.get(key),key);
      assert.equal(point.value,cents(row.gni_pc_usd),key);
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
