// Independent guards for the frozen release. No fetching and no fixture rewriting.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {decomposeGniChange} from '../src/math.ts';
import {filmDefault,filmOutlook,filmRanges,readFilm} from '../src/filmScenario.ts';
import {articleData} from '../src/articleData.ts';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=f=>readFileSync(f,'utf8'),json=f=>JSON.parse(read(f));
const dist=process.argv.includes('--built');
const pub=dist?'dist/':'public/', doc=read(dist?'dist/index.html':'index.html');
const inline=name=>JSON.parse(doc.split('const '+name+'=')[1].split(';\n')[0].trim().replace(/;$/,''));
const film=inline('DATA'),jp=inline('JAPAN_DATA'),swiss=inline('ch4Data'),six=inline('dSix');
const data=json(pub+'data/road_to_50k_data.json'),snap=json(pub+'edition/cohort.json'),paths=json(pub+'edition/paths.json'),article=articleData(data);
const n={},max={},failures=[];
const check=(k,pass,detail='')=>{n[k]=(n[k]??0)+1;if(!pass){failures.push(k+' '+detail);throw Error(k+' '+detail)}};
function close(k,value,want,eps,id=''){
 const err=Math.abs(value-want);
 max[k]=Math.max(max[k]??0,err);
 check(k,Number.isFinite(err)&&err<=eps,id+' '+value+' != '+want);
}
const expected={
 CHE:[1995,1997,2003,61621,6],DNK:[2006,null,null,55869,0],IRL:[2007,2009,2016,56607,7],
 NLD:[2007,2015,2018,48687,3],AUS:[2010,2016,2017,51013,1],USA:[2011,null,null,71782,0],
 JPN:[2011,2013,null,43494,9],SGP:[2011,null,null,68667,0],CAN:[2011,2015,2021,52401,6],
 DEU:[2018,2019,2021],GBR:[2024,null,null],KOR:[null,null,null],FRA:[null,null,null],ITA:[null,null,null]
};
const codes=Object.keys(expected),R=data.peer_review;
const raw=code=>Object.fromEntries(json('../data/raw/wb_'+code+'.json').records.filter(r=>codes.includes(r.countryiso3code)).map(r=>[r.countryiso3code+r.date,r.value]));
const [income,pop,local,gdp,real]=['NY.GNP.MKTP.CD','SP.POP.TOTL','NY.GNP.MKTP.CN','NY.GDP.MKTP.CN','NY.GDP.MKTP.KN'].map(raw);
const rows=iso=>data.formula.countries[iso].series;
let intervals=0,combos=0,allYears=0;
try{
 assert.deepEqual(data,json('../data/processed/road_to_50k_data.json'));
 assert.deepEqual([...data.default_peers].sort(),codes.sort());
 const units={'NY.GNP.MKTP.CD':'current US$','NY.GDP.MKTP.CD':'current US$','SP.POP.TOTL':'persons','NY.GNP.MKTP.CN':'current LCU','NY.GDP.MKTP.CN':'current LCU','NY.GDP.MKTP.KN':'constant LCU','NY.GDP.MKTP.KD.ZG':'%','PA.NUS.FCRF':'LCU per US$','SP.POP.1564.TO':'persons','NY.GDP.DEFL.ZS':'index','SL.GDP.PCAP.EM.KD':'constant 2021 PPP $'};
 for(const [key,meta] of Object.entries(data.metadata.sources)){
  const f=json('../data/raw/wb_'+key+'.json');
  check('metadata',meta.last_updated==='2026-12-16'&&meta.last_updated===f.last_updated&&meta.unit===(units[key]??'% of GDP')&&f.unit===meta.unit&&f.indicator_code===key&&new URL(f.url).hostname==='api.worldbank.org'&&f.url.includes('/'+key+'?')&&Date.parse(f.collected_at)>=Date.parse(f.last_updated),key);
  check('unique',new Set(f.records.map(x=>x.countryiso3code+'-'+x.date)).size===f.records.length,key);
 }
 const totals={countries:14,entered:11,exited:7,observed:9,tenth_above:7,recovered:4,ever_below:6,maintained:3};
 assert.deepEqual(R.totals,totals);
 for(const c of codes){
  const series=[];
  for(let y=1970;y<=2025;y++){
   const key=c+y, v=income[key]/pop[key];
   check('complete',income[key]>0&&pop[key]>0&&Number.isFinite(v),key);allYears++;
   series.push([y,v]);close('paths_display',paths.countries[c].series.find(x=>x.year===y).value,v,.00500001,key);
   if(y>=1980)close('article_raw',article.race.countries[c].series_1980_2025.find(x=>x.year===y).gni_pc,v,1e-9,key);
  }
  const first=series.find(([y,v])=>v>=5e4)?.[0]??null;
  const exit=first&&series.find(([y,v])=>y>first&&v<5e4)?.[0]||null;
  const back=exit&&series.find(([y,v])=>y>exit&&v>=5e4)?.[0]||null;
  const target=expected[c], record=R.countries[c], fc=film.countries.find(x=>x.id===c);
  const triple=[first,exit,back];
  assert.deepEqual(triple,target.slice(0,3));
  assert.deepEqual([record.first,record.exit,record.reentry],triple);
  assert.equal(article.race.countries[c].first_reached.k50,first);
  assert.equal(article.race.countries[c].first_drop_year,exit);
  check('cohort',Boolean(fc)===Boolean(first),c);
  if(first){
   for(const obj of [fc,snap.countries[c]])assert.deepEqual([obj.first50,obj.firstExit,obj.reentry],triple);
   for(const {year,value} of fc.series)close('film_display',value,income[c+year]/pop[c+year],.00500001,c+year);
  }
  if(target.length===5){
   const vals=series.filter(([y])=>y>first&&y<=first+10).map(p=>p[1]);
   assert.deepEqual(vals,record.decade.values);
   assert.deepEqual([Math.round(vals[9]),vals.filter(x=>x<50000).length],target.slice(3));
   const grid=fc.series.filter(x=>x.year>first&&x.year<=first+10);
   check('grid',grid.length===10&&grid.filter(x=>x.value<50000).length===target[4]&&Math.round(grid[9].value)===target[3],c);
  }else assert.equal(record.decade,null);
 }
 const factors=(c,y)=>{const k=c+y;return [real[k],gdp[k]/real[k],local[k]/gdp[k],1/pop[k],income[k]/local[k]]};
 for(const [iso,c] of Object.entries(data.formula.countries)){
  const ys=c.available_years;
  for(const y of ys){
   const d=c.series[y];
   close('gni_gdp',d.gni_lcu/d.gdp_lcu,d.nfi_to_gdp_ratio,1e-14);
   close('net_income',d.nfi_pct_of_gdp,(d.gni_lcu-d.gdp_lcu)/d.gdp_lcu*100,1e-10);
   close('identity',d.gni_pc_usd,d.gni_lcu/d.fx_lcu_per_usd/d.pop,1e-8);
  }
  for(let i=0;i<ys.length;i++)for(let j=i+1;j<ys.length;j++){
   const a=ys[i],b=ys[j],r=decomposeGniChange(c.series[a],c.series[b]);intervals++;
   close('lmdi_usd',r.sum_factors_usd,r.actual_diff_usd,1e-6,iso+a+'-'+b);
   if(!expected[iso])continue;
   const va=income[iso+a]/pop[iso+a],vb=income[iso+b]/pop[iso+b],m=va===vb?va:(vb-va)/Math.log(vb/va);
   const x=factors(iso,a),z=factors(iso,b);
   for(let k=0;k<5;k++)close('factors_usd',r.factors[k].usd_change,m*Math.log(z[k]/x[k]),1e-6,iso+a+'-'+b);
  }
 }
 for(const [iso,a,b,amounts,total] of [['CHE',2001,2003,[44.79,336.40,1133.61,-706.05,10632.84],11441.59],['JPN',2011,2025,[4963.46,7441.22,1543.15,1569.78,-27752.94],-12235.33],['KOR',2011,2025,[11044.65,8200.68,283.93,-1078.38,-7823.80],10627.07]]){
  const r=decomposeGniChange(rows(iso)[a],rows(iso)[b]);
  close('delta_display',r.actual_diff_usd,total,.005);
  r.factors.forEach((f,i)=>{close('factor_display',f.usd_change,amounts[i],.005,iso+i);
   if(iso!=='CHE')close('film_jp_kr',Object.values(jp[iso].at(-1).c)[i],f.usd_change,1e-6)});
 }
 for(const [i,pct] of [39.4,45.5,61.9,94.7,92.9,79.5].entries()){
  const r=decomposeGniChange(rows('CHE')[1997+i],rows('CHE')[2003]);
  const a=swiss.ch[i],b=swiss.ch.at(-1);
  close('swiss_share',r.factors[4].share_of_change_pct,pct,.05);
  close('film_swiss',100*Math.log(b.factors[4]/a.factors[4])/Math.log(b.gni/a.gni),r.factors[4].share_of_change_pct,1e-8);
  if(i===4)close('swiss_2001',r.factors[4].share_of_change_pct,92.9314998,1e-7);
 }
 const base=rows('CHE')[2001];
 for(const inc of [0,1e-8,-1e-8,1,-1]){
  const b={...base,gni_pc_usd:base.gni_pc_usd+inc,gdp_real_lcu:base.gdp_real_lcu*1.25,fx_lcu_per_usd:base.fx_lcu_per_usd*1.25/(1+inc/base.gni_pc_usd)};
  const d=decomposeGniChange(base,b);
  close('lmdi_near_zero',d.residual_usd,0,1e-7);
  check('share_guard',Math.abs(inc)<.01?d.factors.every(x=>x.share_of_change_pct===null):d.factors.some(x=>x.share_of_change_pct>100)&&d.factors.some(x=>x.share_of_change_pct<0));
 }
 const bok=json('../data/raw/bok_ecos_reference.json');assert.deepEqual(bok,data.hero.bok_ecos_comparison);
 const years=bok.indicators.gni_per_capita_usd_bok.values;
 for(const [y,v] of Object.entries({1953:66.5,2005:20026.2,2007:25019,2009:19915.9,2010:24109.9,2022:35284.3,2023:36157.8,2024:36856.6,2025:36963.4}))close('domestic',+years[y],v,0,y);
 for(const point of six.history)close('history',point.usd,+years[point.year],0);
 assert.equal(six.age[0]-six.age.at(-1),1668415);
 assert.equal(six.jobs.at(-1)-six.jobs[0],1947000);
 const ir=raw('NY.GDP.MKTP.KD.ZG').IRL2015;
 check('round_once',ir.toFixed(1)==='24.6'&&ir.toFixed(2)==='24.65'&&doc.includes('2015년 아일랜드 경제는 24.6% 성장했다.<br>다국적기업의 자산 이전도 한몫했다.')&&doc.includes('24.65%')&&!doc.includes('24.7%'));
 const ratio=[2021,2022,2023,2024,2025].reduce((a,y)=>a+bok.series[y].gni_krw_billion/bok.series[y].gdp_krw_billion,0)/5;
 close('premium',ratio,1.0131473992564781,1e-14);
 const gdp0=bok.series[2025].gdp_krw_billion*1e9*1.238*1.087/51875174, won=gdp0*ratio;
 const ref=filmOutlook(filmDefault);
 close('gdp_won',gdp0,69436245.91,.005);close('won',ref.won,won,1e-6);
 close('boundary',ref.boundary,1406.983039126,1e-8);close('gap',ref.gap,249.3942545,1e-7);
 for(const [rate,v] of [[1350,52110.48],[1400,50249.39],[1407,49999.40],[1450,48516.66]])close('rate_display',filmOutlook({...filmDefault,rate}).early[0],v,.005,rate);
 for(const [i,v] of [50249.39,49998.15,49746.90].entries())close('decline',won/1400*(1-i*.005),v,.005);
 for(const [k,v] of Object.entries({krw:[70349151.96,73264522.22,76300709.62],early:[50249.39,49369.62,51415.57],late:[50249.39,52331.80,51415.57]}))v.forEach((x,i)=>close('simulation_display',ref[k][i],x,.005));
 const run=new Function('gdp','won','return '+doc.match(/function sixRun\([^\n]*\{[\s\S]*?\n\}/)[0])(gdp0,won);
 function compare(p){
  const out=filmOutlook(p),other=run({...p,fx:p.rate});combos++;
  let amount=gdp0;
  for(let i=0;i<3;i++){
   if(i)amount*=((100+p.real)*(100+p.prices))/(100*(100+p.pop));
   const value=amount*(i?1+p.nfi/100:ratio);
   close('simulation_krw',out.krw[i],value,1e-6);
   for(const [k,year,code] of [['early',1,'a'],['late',2,'b']]){
    const v=value/(p.rate+(i>=year?p.rate*p.shock/100:0));
    close('simulation_usd',out[k][i],v,1e-8);
    close('simulation_film',other[code][i],v,1e-8);
   }
  }
  assert.equal(out.early[2],out.late[2]);
 }
 function sweep(keys,p){if(!keys.length)return compare(p);
  const [k,...tail]=keys,[a,b]=filmRanges[k];for(const v of new Set([a,b,filmDefault[k],...(a<=0?[0]:[])]))sweep(tail,{...p,[k]:v});}
 sweep(Object.keys(filmRanges),{});
 for(const key of Object.keys(filmDefault))for(const bad of [Infinity,NaN,-Infinity,-100]){
  assert.throws(()=>filmOutlook({...filmDefault,[key]:bad}),RangeError);
  assert.equal(readFilm('?mode=film&'+key+'='+bad)[key],filmDefault[key]);
 }
 const judge=new Function('return '+doc.match(/const sideOfLine=([^;]+)/)[1])();
 for(const [v,k] of [[49999.6,-1],[49999.99999,-1],[50000,0],[50000.00001,1]]){check('unrounded',judge(v)===k);compare({...filmDefault,rate:won/v})}
 if(dist){
  const list=json('approved.json');
  for(const file of list.filter(x=>/\.(js|html)$/.test(x.file)||x.file==='simulator')){
   const source=read('dist/'+(file.file==='simulator'?'simulator/index.html':file.file));
   check('legacy',!/BREWMENTARY[ -]003|5만 달러의 자격|watch-0728|7분 28초|90,204달러|131,592달러|113,853달러|79,039달러|72,127달러|38,220달러|36,849달러/.test(source),file.file);
   if(file.file.endsWith('.html')||file.file==='simulator'){
    for(const item of ['og:title','twitter:title','og:image','twitter:image','application/ld+json','name="description"','BREWMENTARY 001'])check('seo',source.includes(item),file.file+' '+item);
    check('cache',!source.includes('serviceWorker.register('));
   }
  }
  check('title',data.metadata.edition==='001'&&data.metadata.runtime_seconds===278&&doc.includes('<title>'+data.metadata.project+'</title>'));
  for(const item of ['제조업 37개국','서비스업 33개국','15~64세 인구','15세 이상 연평균 취업자','한국의 향후 이탈 확률','물가 변화에 따른 달러의 구매력','추가 영향은 반영하지 않았다','36,963.4달러','36,957.67달러','환율 변동에 따른 달러 환산 효과'])check('notes',doc.includes(item),item);

  const virtual=list.filter(r=>r.file.includes('_virtual_')&&r.file.endsWith('.js'));
  assert.equal(virtual.length,2);
  for(const r of virtual){
   const code=read('dist/'+r.file);
   const contents=await import('../dist/'+r.file);
   assert.deepEqual(contents.default,JSON.parse(JSON.stringify(article)));
   check('bundle',!code.includes('90,204달러'));
  }
 }
} catch(e){failures.push(String(e.stack).slice(0,1200)); process.exitCode=1}
const out={version:'001',built:dist,allYears,intervals,combos,checks:n,max,failures};
console.log(JSON.stringify(out,null,2));
if(process.env.AUDIT_RESULT)writeFileSync(process.env.AUDIT_RESULT,JSON.stringify(out,null,2));
