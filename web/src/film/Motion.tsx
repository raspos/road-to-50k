import {useContext} from 'react'
import {fmtPct} from '../math'
import {acts,actAt,type Library} from './program'
import {Bars,Caption,Club,ease,money,value,Inspector} from './Graphics'
import {Incomes,Exchange} from './DataScenes'
import {serviceOutput} from './Conditions'
import Title from './Title'
import Continuum from './Continuum'
import LiveSimulation from './LiveSimulation'

// Cue points on the single media clock, in seconds after the opening film.
const cues=[0,6,9.6,25,36,45,60,64,67.6,81,96,107,110.6,123,139,146,149.6,163,176,
 183,190,197,208,217,220.6,230,239,248,256,266,269.6,295,300]
type Row=[string,number]
const percentages=(rows:Row[])=>rows.map(([k,v]):[string,number,string]=>[k,v,fmtPct(v,1)])

function message(t:number){
 if(t<45)return t<13.4?'1970년, 한국의 1인당 국민소득은 287달러였습니다.':
      t<16.5?'외환위기로 꺾였던 소득은 다시 올랐습니다.':
      t<21?'2026년에 4만 달러를 넘는다면, 3만 달러에서 12년.':
      '4만 달러에서 5만 달러까지는 단 1년일 수도 있습니다.'
 if(t<60)return t<49?'먼저 5만 달러에 도달한 나라들은 어떻게 됐을까.':t<52.5?'5만 달러를 넘은 11개국.':t<57.5?'그런데 다시 선 아래로 내려가기 시작했습니다.':'11개국 중 7개국. 5만 달러는 결승선이 아니었습니다.'
 if(t<64)return '대한민국은 5만 달러를 지킬 수 있을까.'
 if(t<81)return t<71?'얼마나 깊게 떨어졌을까.':t<75?'아일랜드와 일본은 4만 달러마저 내줬습니다.':'2025년까지 돌아오지 못한 나라는 일본뿐입니다.'
 if(t<107)return t<84?'세 나라는 2011년 함께 5만 달러를 넘었습니다.':t<87?'일본은 2년 만에 선을 내줬습니다.':
      t<90?'2015년에는 캐나다도 이탈했습니다.':t<93?'캐나다가 돌아오기까지 6년.':'미국과 일본의 격차는 5만 달러를 넘었습니다.'
 if(t<123)return t<114?'일본이 선 위에 머문 건 두 해뿐이었습니다.':t<119?'2013년 이후 한 번도 돌아오지 못했습니다.':'일본 경제가 그만큼 작아졌을까요?'
 if(t<139)return t<127.5?'생산과 물가가 오르고,':t<131.5?'해외소득과 인구 감소도 1인당 소득을 높였습니다.':t<135?'엔화 약세가 증가분을 모두 지웠습니다.':'14년 사이 1인당 1만 2,235달러가 줄었습니다.'
 if(t<146)return t<142?'한국도 2022년 실질 생산이 늘었지만,':'원화 약세가 네 요인의 증가분을 지웠습니다.'
 if(t<163)return t<153.5?'스위스도 5만 달러를 내준 적이 있습니다.':t<157?'2003년 복귀한 뒤 줄곧 선을 지켰습니다.':
      t<160?'아일랜드와 네덜란드도 한 차례씩 이탈했습니다.':'세 나라 모두 다시 선을 넘었습니다.'
 if(t<197)return t<166.6?'아일랜드는 금융위기 때 선 아래로 떨어졌습니다.':t<170.4?'2015년에도 85달러가 모자랐습니다.':
      t<173?'이듬해인 2016년, 다시 선을 넘었습니다.':'복귀한 해부터 10년 연속입니다.'
 return t<200.6?'미국과 싱가포르는 같은 해에 진입했습니다.':t<204?'싱가포르는 2015년에도 선을 지켰습니다.':'두 나라 모두 15년 연속 5만 달러 이상입니다.'
}

export default function Motion({t,data,active,notes}:{t:number;data:Library;active:boolean;notes:()=>void}){
 const {db,dataset,ireland,structure}=data
 const c=db.countries, f=ireland.facts
 const part=actAt(t),act=acts[part]
 const index=cues.reduce((current,at,i)=>t>=at?i:current,0)
 const cue=cues[index]
 const local=t-cue
 const {selected}=useContext(Inspector)
 const step=(a:number,b:number)=>ease((t-a)/(b-a))
 const band=(a:number,b:number)=>step(a-.9,a+.3)*(1-step(b-.55,b+.85))
 const travel=band(25,45)+band(96,107)+band(176,197)+step(207.25,209)
 const behind=(t>=25&&t<45)||(t>=96&&t<107)||(t>=176&&t<197)||t>=208
 const fold=active?(behind&&t<208?1:0):travel
 const prelude=cue===act.at||cue===295
 const title=cue===295?acts[7].title:act.title
 if(cue===0)return <div data-scene={cue} style={{display:'contents'}}><Title t={t}/></div>
 if(cue===300)return <div className="reel-end" data-scene={cue}>
   {active&&<button className="stage-notes" onClick={e=>{e.stopPropagation();notes()}}>출처 · 제작 정보</button>}
   {local>.35&&local<17.7&&<Caption>{local<4?'1인당 5만 달러. 내 연봉과는 다릅니다.':
    local<8?'성장의 몫은 누구에게 돌아갔을까요?':
    local<12?'우리 집 살림도 그만큼 나아졌을까요?':
    '5만 달러는 결승선이 아니라 새로운 출발선이다.'}</Caption>}
 </div>
 function content(){
  switch(cue===217?208:cue){
   case 25:return <Exchange data={data} t={t}/>
   case 36:return <Incomes data={data} t={t}/>
   case 96:return <Club db={db} t={t}/>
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
   case 208:{
    const p=structure.metrics.find(m=>m.key==='productivity')!
    const rows:Row[]=[['무이탈',p.kept],['이탈 경험',p.exited],['한국',p.korea]]
    return <Bars positive t={t-208} duration={1.3} unit="취업자당 실질 GDP · 2021년 불변 국제달러" headline="2013–2022"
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

  }
 }
 const sim=t>=266
 const frozen=active||!!selected
 const expand=frozen?0:prelude?1-step(cue+1.25,cue+3.6):0
 return <section className="reel-graphic" data-scene={cue} data-depth={behind&&!sim?'detail':'path'}
     style={{'--pull':expand,'--fold':fold,'--coda':frozen?0:step(295,299)} as React.CSSProperties}>
   <div className="reel-chapter">
    <i>{cue===295?'EPILOGUE':'0'+part}</i><span>{title}</span>
    {active&&<button className="stage-notes" onClick={e=>{e.stopPropagation();notes()}}>자료 · 분석</button>}
   </div>
   {t<209&&<Continuum t={t} data={data} caption={message(t)} active={active} fold={fold} behind={behind}/>}
   {sim?<LiveSimulation t={t} data={data} active={active}/>:content()}
 </section>
}
