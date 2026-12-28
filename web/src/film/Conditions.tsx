import {useState} from 'react'
import {fmtNum,fmtPct} from '../math'
import type {Library} from './program'
import '../lab/korea.css'

// 국회예산정책처 표 Ⅱ-11. 서비스업 취업자당 노동생산성, 2023년 PPP 달러.
export const serviceOutput:[string,number][]=[
 ['미국',151770],['OECD 평균',113497],['한국',78225],['일본',76762]
]

const cases=[
 {iso:'USA',industry:'금융과 전문 서비스',question:'제조업에서 얻은 기술을 설계와 자문 서비스로도 수출할 수 있을까?',
  context:'미국 상무부는 금융서비스에 은행·증권·보험을 포함합니다. 2024년 이 부문이 미국에서 만든 부가가치는 약 2조 2천억 달러입니다.',
  source:'미국 상무부',url:'https://www.trade.gov/selectusa-professional-services-industry'},
 {iso:'CHE',industry:'의약품 연구와 수출',question:'한국의 연구개발 투자가 수출 제품으로 얼마나 이어질까?',
  context:'스위스 연방 외무부의 2023년 소개 자료에 따르면 화학·제약은 스위스 수출액의 약 절반을 차지합니다. 주력 업종의 경쟁력과 수출 편중을 함께 볼 사례입니다.',
  source:'스위스 연방 외무부',url:'https://www.aboutswitzerland.eda.admin.ch/en/chemical-and-pharmaceutical-industry'},
 {iso:'NLD',industry:'반도체 노광 장비',question:'한국도 반도체를 만드는 장비에서 더 큰 가치를 얻을 수 있을까?',
  context:'네덜란드 정부는 반도체 회로를 새기는 심자외선 노광 장비를 자국의 강점으로 꼽습니다. 2024년에는 관련 장비 수출 허가 대상을 확대했습니다.',
  source:'네덜란드 정부',url:'https://www.government.nl/latest/news/2024/09/06/the-netherlands-expands-export-control-measure-advanced-semiconductor-manufacturing-equipment'},
 {iso:'SGP',industry:'반도체와 첨단 패키징',question:'메모리 가격이 내려가도 설계와 후공정에서 수익을 낼 수 있을까?',
  context:'싱가포르는 반도체 생산과 함께 여러 칩을 연결하는 첨단 패키징 분야를 육성합니다. 생산이 늘 때 소득이 국내 거주자에게 얼마나 남는지도 따져봐야 합니다.',
  source:'싱가포르 경제개발청',url:'https://www.edb.gov.sg/en/business-insights/insights/the-ai-boom-has-made-memory-chips-the-star-of-the-show-singapore-stakes-its-role-in-advanced-packaging.html'},
 {iso:'IRL',industry:'다국적기업과 제약·전자산업',question:'해외 기업의 생산이 늘면 국내에 남는 소득은 얼마나 늘까?',
  context:'아일랜드 통계청은 제약·화학과 컴퓨터·전자장비 제조를 외국계 다국적기업의 비중이 높은 업종으로 분류합니다. 외국인 투자자의 이익 등은 GDP와 GNI에 다르게 반영됩니다.',
  source:'아일랜드 통계청',url:'https://www.cso.ie/en/releasesandpublications/ep/p-na/quarterlynationalaccountsquarter22026/foreignanddomesticgva/'}
]

type Row=[string,number]
function Compare({title,rows,min=0,max,format}:{title:string,rows:Row[],min?:number,max:number,format:(v:number)=>string}){
 const pos=(x:number)=>(x-min)/(max-min)*100
 return <div className="kr-bars" style={{marginBlock:'16px'}}>
  <small>{title}</small>
  {rows.map(([name,value])=><div className="kr-row" key={name}>
   <span>{name}</span>
   <span className="kr-track" aria-hidden="true" style={{position:'relative'}}>
    {min<0&&<i style={{position:'absolute',left:pos(0)+'%',top:-5,bottom:-5,borderLeft:'1px solid var(--paper)'}}/>}
    <span style={{position:'absolute',left:Math.min(pos(0),pos(value))+'%',width:Math.abs(pos(value)-pos(0))+'%',transformOrigin:value<0?'right':'left',background:name==='한국'?'var(--gold)':'var(--aqua)'}}/>
   </span>
   <b>{format(value)}</b>
  </div>)}
 </div>
}

export default function Conditions({data}:{data:Library}){
 const [peer,setPeer]=useState(cases[0])
 const {dataset,db,structure}=data
 const rows=(read:(iso:string)=>number):Row[]=>['KOR',peer.iso].map(iso=>[db.countries[iso].name,read(iso)])
 const productivity=(iso:string)=>dataset.dna.countries[iso].indicators.labor_productivity.latest_val!
 const services=(iso:string)=>structure.countries[iso].values.services
 const income=(iso:string)=>dataset.formula.countries[iso].series[2025].nfi_pct_of_gdp
 return <>
  <div className="lab-row">
   <h1>한국과 {db.countries[peer.iso].name}</h1>
   <div className="lab-switch" role="group" aria-label="한국과 비교할 나라">
    {cases.map(c=><button key={c.iso} aria-pressed={peer===c} onClick={()=>setPeer(c)}>{db.countries[c.iso].name}</button>)}
   </div>
  </div>
  <div className="lab-layout" key={peer.iso} aria-live="polite">
   <div>
    <Compare title="취업자당 GDP · 2025년, 2021년 불변 국제달러" rows={rows(productivity)} max={260000} format={v=>fmtNum(v)}/>
    <Compare title="서비스업 부가가치 ÷ GDP · 2013~2022년 평균" rows={rows(services)} max={100} format={v=>fmtPct(v)}/>
    <Compare title="국외 순수취 본원소득 ÷ GDP · 2025년" rows={rows(income)} min={-30} max={5} format={v=>fmtPct(v,2,true)}/>
   </div>
   <div className="kr-copy" style={{alignSelf:'center'}}>
    <small>{peer.industry}</small>
    <h3>{peer.question}</h3>
    <details>
     <summary>산업 배경과 해석</summary>
     <p>{peer.context}</p>
     <p>한 산업이 소득 유지를 이끌었다고 단정할 수는 없습니다. 국외 순수취 본원소득은 해외에서 받은 임금과 투자소득 등에서 해외로 준 몫을 뺀 값입니다.</p>
     <a href={peer.url} target="_blank" rel="noreferrer">{peer.source} 자료</a>
    </details>
   </div>
  </div>
  <details>
   <summary>서비스업 종사자 한 명이 만든 가치는?</summary>
   <Compare title="서비스업 취업자당 노동생산성 · 2023년, PPP 달러" rows={serviceOutput} max={160000} format={v=>fmtNum(v)}/>
   <p>한국의 서비스업 취업자당 노동생산성은 OECD 평균의 68.9%입니다. 위의 취업자당 GDP는 산업 전체를 대상으로 합니다.</p>
   <a href="https://www.nabo.go.kr/board/file/down.do?fid=33318971#page=53" target="_blank" rel="noreferrer">국회예산정책처 표 Ⅱ-11</a>
  </details>
  <details>
   <summary>비교 기준과 출처</summary>
   <p>세계은행의 취업자당 GDP는 국가별 물가 차이를 조정한 값입니다. 서비스업 비중은 공통 10개 연도의 산술평균입니다. 국외 순수취 본원소득 비율은 자국 통화로 계산한 (GNI ÷ GDP − 1) × 100입니다.</p>
   <a href="./edition/conditions.md" target="_blank" rel="noreferrer">여섯 나라의 수치와 자료 출처</a>
  </details>
 </>
}
