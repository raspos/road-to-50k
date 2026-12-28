import {useState} from 'react'
import {fmtUsd} from '../math'
import Chart,{colors} from '../lab/Chart'
import type {PathCountry} from '../lab/model'
import './ireland.css'

type Annual={
 year:number; gni:number|null; gdp:number|null; growth:number|null; manufacturing:number|null
 services:number|null; nfi:number|null; fx:number|null
}
export type IrelandData={
 meta:{first50:number;streakStart:number;streakYears:number;latestYear:number;exits:number[];returns:number[]}
 series:Annual[]
 facts:Record<string,number>
 sources:Record<string,string>
}
const num=(n:number)=>n.toLocaleString('ko-KR',{maximumFractionDigits:2})
const pct=(n:number|null)=>n==null?'—':n.toFixed(2).replace('-','−')+'%'
const dates=[[2007,'진입'],[2009,'이탈'],[2012,'저점'],[2015,'급성장'],[2016,'재진입'],[2025,'최근']] as const
const questions=['어떤 산업이 컸나','소득은 어디로 갔나','가계는 어땠나']
const flags=['산업','소득','생활']
const bars=['국내총생산 GDP','국민총소득 GNI','수정 국민총소득 GNI*']
const fkeys=['gdp','gni','gniStar']

function Lens({report}:{report:IrelandData}){
 const [step,go]=useState(0)
 const {facts:f,sources:s}=report
 const find=(year:number)=>report.series.find(v=>v.year===year)!
 return <div className="ie-lens">
  <div className="ie-tabs" role="group" aria-label="아일랜드의 성장과 생활 수준">{questions.map((q,i)=>
   <button key={q} aria-pressed={step===i} onClick={()=>go(i)}><span>0{i+1}</span><b>{q}</b><em>{flags[i]}</em></button>)}</div>
  <div aria-live="polite" className="ie-story" key={step}>
  {step===0?<><div>
   <span className="ie-unit">아일랜드 GDP 중 제조업 부가가치 비중</span>
   <div className="ie-bars">{[2007,2014,2015,2016,2022,2025].filter(y=>find(y).manufacturing!=null).map(y=>{
     const value=find(y).manufacturing!
     return <div key={y}><span>{y}</span><i><u style={{width:Math.min(value*2,100)+'%'}}/></i><strong>{pct(value)}</strong></div>
   })}</div>
   <p className="lab-note">세계은행 WDI · 각 연도 명목 기준. 해외 위탁생산도 반영돼 국내 공장 생산이나 고용과 차이가 날 수 있다.</p>
  </div><div>
   <h3>공장과 연구소를 유치한 뒤</h3>
   <p>아일랜드 투자청(IDA)이 2025년 확보한 투자 프로젝트 {f.idaProjects}건 중 {f.idaNew}건이 첫 투자였다. 투자청 지원 기업 전체의 고용은 {num(f.idaJobs)}명이다. 골웨이에서는 데이터밴트가 연구개발센터를 열었다.</p>
   <p>의료·의약품 수출액은 한 해 새 {f.pharmaGrowth}% 늘어 상품 수출의 {f.pharmaShare}%를 차지했다. 정보통신업의 실질 부가가치는 {f.ictGrowth}% 성장했다. 서비스 수출의 {f.computerShare}%가 컴퓨터 서비스였다.</p>
   <p>외국계 다국적기업이 매출의 평균 85%를 넘게 차지하는 업종에서 실질 총부가가치의 {f.mneShare}%가 나왔다. 이들 기업이 생산 거점을 바꾸면 성장률도 크게 흔들릴 수 있다.</p>
   <div className="lab-links"><a href={s.ida}>투자청 실적</a><a href={s.goods}>상품 수출</a><a href={s.services}>서비스 수출</a><a href={s.gva}>산업별 부가가치</a></div>
  </div></>:step===1?<><div>
   <span className="ie-unit">2025년 아일랜드 경제 전체 · 명목, 억 유로</span>
   <div className="ie-accounts">{bars.map((name,i)=><div key={name}><div><span>{name}</span><strong>{num(Math.round(f[fkeys[i]]/100))}</strong></div>
    <i><u style={{width:f[fkeys[i]]/f.gdp*100+'%'}}/></i></div>)}</div>
   <p className="lab-note">아일랜드 통계청(CSO) 국민계정 잠정치. 세 수치는 같은 해에 서로 다른 범위를 측정한다. 합산하지 않는다.</p>
  </div><div>
   <h3>GDP 100유로 중 GNI*는 {f.gniStarShare}유로</h3>
   <p>외국계 기업이 국내에서 만든 이익은 GDP에 잡힌다. 그 이익 중 해외 투자자에게 귀속되는 몫은 국민소득을 계산할 때 빠진다. 국경을 넘는 임금과 이자 등도 함께 반영한다.</p>
   <p>2025년 해외에서 받은 본원소득보다 지급한 금액이 약 {num(Math.round((f.gdp-f.gni)/100))}억 유로 많았다. 이 차이만큼 GNI가 GDP보다 작았다.</p>
   <p>아일랜드 통계청은 본사를 옮겨 온 기업의 소득과 지식재산·항공기 리스 관련 감가상각 등도 조정해 GNI*를 발표한다. 이 지표를 개인의 몫으로 해석하거나 5만 달러 판정에 쓰지는 않았다.</p>
   <a href={s.modified}>CSO 국민계정과 GNI* 조정 내역</a>
  </div></>:<><div>
   <span className="ie-unit">2024년 소득 · 2025년 가계 조사</span>
   <div className="ie-house"><strong>€{num(f.householdMedian)}</strong><span>가구당 연간 가처분소득 중간값</span>
   <strong>+{f.realHouseholdGrowth}%</strong><span>물가를 반영한 중간값의 전년 대비 변화</span></div>
  </div><div>
   <h3>가운데 있는 가구의 지갑은</h3>
   <p>2024년 아일랜드의 1인당 명목 GNI는 {fmtUsd(find(2024).gni)}였다. 같은 해 가구소득 조사에서 가구 규모와 구성을 조정한 개인 기준 가처분소득 중간값은 {num(f.equivalisedMedian)}유로였다.</p>
   <p>국민소득에는 기업과 정부의 몫이 들어간다. 가처분소득은 가계가 세금 등을 내고 이전소득을 받은 뒤 쓸 수 있는 금액이다. 대상과 통화가 달라 두 수치의 차액을 계산할 수 없다.</p>
   <p>실질 중간값은 올랐다. 그래도 2025년 조사에서 가구의 {f.housingBurden}%는 주거비가 무거운 부담이라고 답했다. 소득 증가율 하나로는 보이지 않는 생활비의 무게다.</p>
   <a href={s.silc}>CSO 소득·생활 여건 조사</a>　<a href={s.housing}>주거비 부담</a>
  </div></>}
  </div>
  <div className="ie-change"><button className="lab-link" onClick={()=>go((step+1)%3)}>{questions[(step+1)%3]} →</button></div>
 </div>
}

export default function Ireland({report,country,factors}:{report:IrelandData;country:PathCountry;factors:()=>void}){
 const [cursor,set]=useState(2015)
 const {series,meta,sources}=report
 const annual=series.filter(p=>p.year>=2006&&p.year<=meta.latestYear)
 const row=annual.find(p=>p.year===cursor)!
 const prev=series.find(p=>p.year===cursor-1)!
 const tracks=['gni','gdp'].map((s,i)=>({
   label:i?'1인당 GDP':'1인당 GNI',color:i?colors.aqua:colors.gold,
   series:annual.flatMap(p=>{const value=i?p.gdp:p.gni;return value==null?[]:[{year:p.year,value}]})
 }))
 const above=annual.filter(p=>p.year>=meta.streakStart)
 const margin=row.gni!-50000
 return <div className="ie-report lab-wrap" id="ireland">
   <div className="ie-overline">IRELAND　/　{meta.first50} — {meta.latestYear}</div>
   <h2>아일랜드, 7년 만의 복귀</h2>
   <details><summary>2015년, GDP가 24.65% 늘어도 85달러 모자랐다</summary><p className="ie-intro">2015년 다국적기업들이 지식재산권 등 대규모 자산을 아일랜드로 옮겼다. 해외에 맡긴 생산 실적도 아일랜드 통계에 더 많이 잡혔다. 실질 GDP가 급증한 그해, 1인당 국민소득은 4만9915달러였다. <a href={sources.assets}>CSO의 설명</a></p></details>
   <div className="ie-dates" role="group" aria-label="아일랜드 소득 경로의 주요 연도">
     {dates.map(([y,tag])=><button key={y} onClick={()=>set(y)} aria-pressed={cursor===y}><b>{y}</b>{tag}</button>)}
   </div>
   <div className="ie-path">
    <div><Chart start={2006} end={meta.latestYear} initial={cursor} onTime={set} tracks={tracks}/>
    <p className="lab-note">세계은행 WDI · 1인당 명목 미 달러. 5만 달러 기준선은 금색 GNI에 적용한다. </p></div>
    <div className="ie-note" aria-live="polite">
     <small>{cursor}년 5만 달러 기준</small>
     <strong style={{color:margin<0?colors.coral:colors.gold}}>{fmtUsd(Math.abs(margin),2)} {margin<0?'부족':'초과'}</strong>
     <table><tbody>
      <tr><th>실질 GDP 증가율</th><td>{pct(row.growth)}</td></tr>
      <tr><th>달러당 유로 환산율 변화</th><td>{pct(row.fx&&prev.fx?100*(row.fx/prev.fx-1):null)}</td></tr>
      <tr><th>순본원소득 / GDP</th><td>{pct(row.nfi)}</td></tr>
     </tbody></table>
     <p>{cursor===2015?'유로가 약해졌고 국외에 지급한 본원소득이 받은 금액을 초과한 폭도 커졌다. 두 변화 모두 달러 소득을 낮추는 방향으로 작용했다.':cursor===2016?'경제성장률은 둔화했지만 순본원소득 적자 비중이 줄었다. 달러 GNI가 4.65% 늘어 다시 선을 넘었다.':cursor===2009?'1인당 실질 GDP가 6.05% 줄고 유로 가치도 떨어졌다. 달러 소득은 전년보다 17.99% 감소했다.':cursor===2012?'2008년 고점보다 24.77% 낮은 수준이다. 5만 달러를 회복하기까지 여기서 4년이 더 걸렸다.':cursor>=2016?'복귀한 2016년을 포함해 '+(cursor-2015)+'개 연도 연속으로 5만 달러 이상이었다.':cursor>=2009?'2009년부터 '+(cursor-2008)+'개 연도 연속 5만 달러를 밑돌았다.':cursor===2006?'첫 진입 직전 해였다.':cursor===2007?'처음 5만 달러를 돌파했다.':'이듬해 기준선 아래로 내려갔다.'}</p>
     <button className="lab-link" onClick={factors}>아일랜드의 소득 변화, 다섯 요인으로 보기 →</button>
    </div>
   </div>
   <div className="ie-streak">
    <div><b>{meta.streakStart} — {meta.latestYear}</b><strong>{above.length}년 연속</strong></div>
    <p>2007년 첫 진입, 2009년 이탈. 2016년 복귀한 해를 포함해 {meta.streakYears}개 연도 연속 선을 지켰다.</p>
   </div>
   <details><summary>무엇이 소득을 지탱했나</summary><p className="ie-context">2016~2025년, 순본원소득 적자 비율은 GDP 대비 10.11%포인트 커졌다. 같은 기간 1인당 실질 GDP는 57.97% 늘었고 달러 기준 1인당 GNI는 69.89% 증가했다. 생산의 증가가 국외로 나간 소득의 영향을 웃돌았다.</p><p>2016~2025년은 9년 간격의 10개 관측치다. 첫 진입 뒤 10년(2008~2017년)으로 분류하면 이탈 경험이 있다.</p></details>
   <details className="ie-expand"><summary>산업 · 해외소득 · 가계 생활 비교</summary><Lens report={report}/></details>
   <details><summary>한국이 투자 유치 뒤에 확인할 숫자</summary><div className="ie-korea">
    <p>2013~2022년 순본원소득의 GDP 대비 비율은 아일랜드가 연평균 −22.97%, 한국은 +0.63%였다. 외국인 투자와 해외에 투자한 국내 기업의 소득이 함께 반영돼 두 나라의 출발점부터 다르다.</p>
    <p>한국도 반도체 공장과 연구소 유치 성과를 볼 때 투자액과 수출액에 더해 국내 협력사의 부가가치, 지역 고용과 임금, 국외에 주고받는 소득을 추적할 필요가 있다. 성장의 과실이 가계까지 닿았는지는 물가를 반영한 중위 가처분소득으로 따로 확인해야 한다.</p>
    <div className="lab-links"><a href="#structure">한국과 13개 구조 지표 비교</a><a href="./edition/ireland.md">분석 근거와 출처</a><a href="./edition/ireland.json" download>가공 자료 내려받기</a></div>
   </div></details>
   <details><summary>아일랜드 연도별 소득과 산업 구성</summary>
   <div className="lab-scroll" role="region" tabIndex={0} aria-label="아일랜드 연도별 소득과 산업 구성"><table><thead><tr>{['연도','1인당 GNI','1인당 GDP','제조업','서비스업','순본원소득'].map(l=><th key={l}>{l}</th>)}</tr></thead>
   <tbody>{annual.map(p=><tr key={p.year}><th>{p.year}</th><td>{fmtUsd(country.series.find(v=>v.year===p.year)?.value,2)}</td><td>{fmtUsd(p.gdp,2)}</td><td>{pct(p.manufacturing)}</td><td>{pct(p.services)}</td><td>{pct(p.nfi)}</td></tr>)}</tbody></table></div>
   <p className="lab-note">1인당 금액은 당해 미 달러, 산업별 부가가치와 순본원소득은 명목 GDP 대비 비중이다. 미관측은 —로 표시했다.</p></details>
 </div>
}
