import {useMemo} from 'react'
import {decomposeGniChange,fmtPct,fmtSignedUsd} from '../math'
import {projectPaths} from '../lab/model'
import {acts,actAt,duration,type Library} from './program'
import {Bars,Caption,Lines,Club,clock,ease,money,value,gold,aqua,coral,type Trace} from './Graphics'
import {Incomes,Exchange,Waterfall,Crossings} from './DataScenes'
import {serviceOutput} from './Conditions'
import Title from './Title'

// Cue points on the single media clock, in seconds after the opening film.
const cues=[0,6,9.6,25,36,45,60,64,67.6,81,96,107,110.6,123,139,146,149.6,163,176,
 183,190,197,208,217,220.6,230,239,248,256,266,269.6,295,300]
const unit='1인당 명목 GNI · 미 달러'
type Row=[string,number]
const percentages=(rows:Row[])=>rows.map(([k,v]):[string,number,string]=>[k,v,fmtPct(v,1)])

export default function Motion({t,data}:{t:number;data:Library}){
 const {db,dataset,ireland,structure,outlook}=data
 const c=db.countries, f=ireland.facts
 const paths=useMemo(()=>projectPaths(dataset.simulator),[dataset])
 const korea=useMemo(()=>[...c.KOR.series,{year:2026,value:outlook.gni2026},{year:2027,value:outlook.gni2027}],[c,outlook])
 const factors=useMemo(()=>{
   const k=dataset.formula.countries.KOR.series
   return decomposeGniChange(k[2021],k[2022])
 },[dataset])
 const part=actAt(t),act=acts[part]
 const index=cues.reduce((current,at,i)=>t>=at?i:current,0)
 const cue=cues[index],end=cues[index+1]??duration
 const local=t-cue
 const fade=(n:number)=>ease(local/n)*ease((end-t)/n)
 const trace=(id:string,color:string):Trace=>({name:c[id].name,points:c[id].series,color})
 if(cue===0)return <div data-scene={cue} style={{display:'contents'}}><Title t={t}/></div>
 if(cue===300)return <div className="reel-end" data-scene={cue}>
   {local>.35&&local<17.7&&<Caption>{local<4?'1인당 5만 달러. 내 연봉과는 다릅니다.':
    local<8?'성장의 몫은 누구에게 돌아갔을까요?':
    local<12?'우리 집 살림도 그만큼 나아졌을까요?':
    '5만 달러는 결승선이 아니라 새로운 출발선이다.'}</Caption>}
 </div>
 if(cue===act.at||cue===60||cue===295){
   const question=cue===60, epilogue=cue===295
   return <div data-scene={cue} className="reel-act" style={{opacity:fade(.65)}}>
    {!question&&<small>{epilogue?'EPILOGUE':'CHAPTER　0'+part}</small>}
    <h1>{question?'대한민국은 5만 달러를 지킬 수 있을까.':epilogue?acts.at(-1)!.title:act.title}</h1>
   </div>
 }
 function content(){
  switch(cue){
   case 9.6:{
    const year=clock(t,[[9.6,1970],[10.3,1970],[12.8,1994],[13.7,1998],[14.6,2005],[15.9,2014],[17,2014],[18.5,2025],[19.4,2025],[20.1,2026],[21.6,2026],[22.7,2027]])
    return <Lines year={year} start={1970} end={2027} cap={50000} after={2025} marks={[1994,1998,2005,2014,2026,2027]}
     unit="1인당 명목 GNI · 미 달러 · 점선은 조건부 추산" traces={[{name:'한국',points:korea,color:gold}]}
     caption={t<13.4?'1970년, 한국의 1인당 국민소득은 287달러였습니다.':
      t<16.5?'외환위기로 꺾였던 소득은 다시 올랐습니다.':
      t<21?'2026년에 4만 달러를 넘는다면, 3만 달러에서 12년.':
      '4만 달러에서 5만 달러까지는 단 1년일 수도 있습니다.'}/>
   }
   case 25:return <Exchange data={data} t={t}/>
   case 36:return <Incomes data={data} t={t}/>
   case 45:return <Crossings data={data} t={t}/>
   case 67.6:return <Crossings data={data} t={t} history/>
   case 81:{
    const year=clock(t,[[81,2011],[83,2011],[84.6,2013],[85.7,2013],[87,2015],[88.3,2015],[91.1,2021],[92.3,2021],[94,2025]])
    return <Lines {...{unit,year}} start={2011} end={2025} cap={100000} traces={[trace('USA',gold),trace('CAN',aqua),trace('JPN',coral)]}
     caption={t<84?'세 나라는 2011년 함께 5만 달러를 넘었습니다.':t<87?'일본은 2년 만에 선을 내줬습니다.':
      t<90?'2015년에는 캐나다도 이탈했습니다.':t<93?'캐나다가 돌아오기까지 6년.':'미국과 일본의 격차는 5만 달러를 넘었습니다.'}/>
   }
   case 96:return <Club db={db} t={t}/>
   case 110.6:{
    const year=clock(t,[[110.6,2011],[112,2011],[113,2012],[114.5,2013],[116,2013],[119.5,2024],[120.8,2024],[121.5,2025]])
    return <Lines {...{year,unit}} start={2011} end={2025} cap={75000} traces={[trace('JPN',coral)]} marks={[2013,2024]}
     caption={t<114?'일본이 선 위에 머문 건 두 해뿐이었습니다.':t<119?'2013년 이후 한 번도 돌아오지 못했습니다.':'일본 경제가 그만큼 작아졌을까요?'}/>
   }
   case 123:return <Waterfall data={data} t={t}/>
   case 139:return <Bars t={local} duration={.8} unit="한국 · 2021~2022년 1인당 GNI 변화" headline={fmtSignedUsd(factors.actual_diff_usd)}
     list={factors.factors.map((r,i)=>[['실질 GDP','국내 물가','국외 소득','인구','환율'][i],r.usd_change,fmtSignedUsd(r.usd_change)])}
     caption={local<3?'한국도 2022년 실질 생산이 늘었지만,':'원화 약세가 네 요인의 증가분을 지웠습니다.'}/>
   case 149.6:{
    const year=clock(t,[[149.6,1994],[151,1997],[152,1997],[153.8,2003],[155.1,2007],[156.3,2009],[158.3,2015],[159,2016],[159.8,2018],[161.7,2025]])
    return <Lines {...{year,unit}} start={1994} end={2025} cap={150000} traces={[trace('CHE',gold),trace('NLD',aqua),trace('IRL',coral)]}
     caption={t<153.5?'스위스도 5만 달러를 내준 적이 있습니다.':t<157?'2003년 복귀한 뒤 줄곧 선을 지켰습니다.':
      t<160?'아일랜드와 네덜란드도 한 차례씩 이탈했습니다.':'세 나라 모두 다시 선을 넘었습니다.'}/>
   }
   case 163:{
    const year=clock(t,[[163,2007],[164,2007],[165.2,2009],[166.5,2012],[167.4,2012],[169.1,2015],[170,2015],[170.7,2016],[171.7,2016],[174,2025]])
    const gdp={name:'1인당 GDP',color:aqua,points:ireland.series.map(r=>({year:r.year,value:r.gdp!}))}
    return <Lines year={year} start={2007} end={2025} cap={150000} marks={[2009,2016]} unit="아일랜드 · 명목 미 달러" traces={[{...trace('IRL',gold),name:'1인당 GNI'},gdp]}
     caption={t<166.6?'아일랜드는 금융위기 때 선 아래로 떨어졌습니다.':t<170.4?'2015년에도 85달러가 모자랐습니다.':
      t<173?'이듬해인 2016년, 다시 선을 넘었습니다.':'복귀한 해부터 10년 연속입니다.'}/>
   }
   case 176:return <Bars t={local} duration={1.1} positive unit="아일랜드 · 2025년 GDP 대비" headline={f.gniStarShare+'%'}
     list={percentages([['GDP',100],['GNI',100*f.gni/f.gdp],['수정 GNI*',100*f.gniStar/f.gdp]])}
     caption={local<3.6?'다국적기업이 번 이익의 일부는 해외로 갑니다.':'다국적기업의 영향을 더 걷어낸 지표가 수정 GNI입니다.'}/>
   case 183:return <Bars t={local} duration={1.9} positive headline="2025년" unit="아일랜드 · 상품과 서비스 수출에서 각각 차지한 비중"
     list={percentages([['의료·의약품',f.pharmaShare],['컴퓨터 서비스',f.computerShare]])}
     caption={local<3.5?'상품 수출의 절반 이상이 의료·의약품입니다.':'서비스 수출은 컴퓨터 서비스가 이끌었습니다.'}/>
   case 190:{
    const yr=t<193.5?2008:2009
    return <Bars t={local%3.5+.25} duration={.26} positive limit={50000} unit="1인당 명목 GNI · 금색 선 5만 달러" headline={yr+'년'}
     list={['IRL','NOR'].map(k=>{const v=value(c[k].series,yr);return [c[k].name,v,money(v)]})}
     caption={yr===2008?'위기 직전, 기준선과의 거리가 달랐습니다.':'노르웨이는 16.7% 줄고도 8만 달러를 지켰습니다.'}/>
   }
   case 197:{
    const year=clock(t,[[197,2011],[198,2011],[200.3,2015],[201.5,2015],[204,2020],[206,2025]])
    return <Lines {...{unit,year}} start={2011} end={2025} cap={100000} traces={[trace('USA',gold),trace('SGP',aqua)]}
     caption={t<200.6?'미국과 싱가포르는 같은 해에 진입했습니다.':t<204?'싱가포르는 2015년에도 선을 지켰습니다.':'두 나라 모두 15년 연속 5만 달러 이상입니다.'}/>
   }
   case 208:{
    const p=structure.metrics.find(m=>m.key==='productivity')!
    const rows:Row[]=[['무이탈',p.kept],['이탈 경험',p.exited],['한국',p.korea]]
    return <Bars positive t={local} duration={1.3} unit="취업자당 실질 GDP · 2021년 불변 국제달러" headline="2013–2022"
     list={rows.map(([label,v])=>[label,v,(v/10000).toFixed(1)+'만'])}
     caption={local<4.5?'첫 10년간 선을 지킨 곳은 취업자당 생산이 더 컸습니다.':'집단별 중앙값과 한국을 비교했습니다.'}/>
   }
   case 220.6:{
    const chips=dataset.dna.semicon_export_engine!.annual_series.filter(r=>r.year>=2022&&r.year<=2025)
    return <Bars positive t={local} duration={1.25} unit="한국 반도체 수출액 · 억 달러" headline="2022–2025"
     list={chips.map(r=>[r.year+'년',r.total_semicon_usd_b,Math.round(r.total_semicon_usd_b*10).toLocaleString('ko-KR')])}
     caption={local<4.5?'반도체 수출액은 한 해 사이 급감했다가 반등했습니다.':'2025년 한국 상품 수출의 24.4%가 반도체였습니다.'}/>
   }
   case 230:return <Bars positive t={local} duration={1.25} unit="서비스업 취업자당 생산 · 구매력 기준 달러" headline="2023년"
     list={serviceOutput.map(([k,v])=>[k,v,money(v)])}
     caption={local<4?'서비스업에서 한 사람이 만든 가치는 어떨까요?':'한국은 OECD 평균의 68.9%입니다.'}/>
   case 239:return <Bars t={local} duration={1.1} unit="국외 순수취 본원소득 ÷ GDP" headline="2025년"
     list={['JPN','KOR','USA','SGP','IRL'].map(id=>{const v=dataset.formula.countries[id].series[2025].nfi_pct_of_gdp;return [c[id].name,v,fmtPct(v,2,true)]})}
     caption={local<4.5?'해외에서 받는 이자와 배당도 국민소득에 들어갑니다.':'한국과 일본은 해외에서 받은 몫이 더 컸습니다.'}/>
   case 248:return <Bars t={local} duration={.98} unit="한국 15~64세 인구 · 전년 대비" headline="2018–2025"
     list={dataset.dna.countries.KOR.indicators.working_age_pop_growth.recent_10y_trajectory
       .filter(r=>[2018,2019,2021,2023,2025].includes(r.year)).map(r=>[r.year+'년',r.value,fmtPct(r.value,2,true)])}
     caption={local<4?'한국의 생산연령인구는 2019년부터 줄었습니다.':'일할 사람이 줄어도 생산을 늘릴 수 있을까요?'}/>
   case 256:return <Exchange data={data} t={t} stress/>
   case 269.6:{
    const year=clock(t,[[269.6,2025],[271,2025],[278,2033],[282,2033],[284,2034],[287,2034],[289,2035]])
    const forecast=[{name:'기준',points:paths[0].series,color:gold}]
    if(t>=281)forecast.push({name:'환율 충격',points:paths[4].series,color:coral})
    return <Lines year={year} start={2025} end={2035} traces={forecast} cap={75000} unit="한국 · 1인당 GNI 조건부 시나리오 · 미 달러" projection
      caption={t<274?'이번에는 실질 성장률과 물가 상승률을 연 2%로 가정합니다.':
       t<277.8?'원·달러 환율은 그대로 둡니다.':t<281?'이 조건에서는 2033년에 5만 달러를 넘습니다.':
       t<284?'그런데 이듬해 환율이 10% 오르면,':t<288?'1년 만에 다시 선을 내줍니다.':
       t<291.5?'같은 성장세가 이어지면 2035년에 복귀합니다.':'우리가 넘어야 할 선은 이 숫자 하나일까요?'}/>
   }
  }
 }
 return <section className="reel-graphic" data-scene={cue} style={{opacity:fade(.48)}}>
   <div className="reel-chapter"><i>0{part}</i>{act.title}</div>
   {content()}
 </section>
}
