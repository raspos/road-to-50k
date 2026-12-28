import {useState} from 'react'
import Paths from '../lab/Paths'
import Factors from '../lab/Factors'
import Future from '../lab/Future'
import Retention from '../lab/Retention'
import Structure from '../lab/Structure'
import Cases from '../lab/Cases'
import Method from '../lab/Method'
import Ireland from './Ireland'
import Outlook from './Outlook'
import Peers from './Peers'
import Conditions from './Conditions'
import {fmtSignedUsd,fmtUsd} from '../math'
import {acts,pages,pageChapter,type Library} from './program'
import {Chase,Club,Line,Portraits,Buffer} from './Chapters'
import Korea from '../lab/Korea'
import '../lab/lab.css'
import './article.css'

function Income({data}:{data:Library}){
 const ids=['KOR','JPN','IRL']
 const {countries}=data.dataset.formula
 const years=countries.KOR.available_years.filter(y=>ids.every(id=>countries[id].series[y]))
 const [index,setIndex]=useState(years.length-1)
 const year=years[index]
 return <>
  <h1>국내에서 만든 가치, 거주자에게 돌아간 소득</h1>
  <div className="lab-row">
   <h3>{year}년</h3>
   <p className="lab-note">1인당 명목 금액 · 미 달러</p>
  </div>
  <table aria-label={year+'년 한국·일본·아일랜드의 1인당 GDP와 GNI'}>
   <thead><tr><th scope="col">국가</th><th scope="col">GDP</th><th scope="col">GNI</th><th scope="col">GNI − GDP</th></tr></thead>
   <tbody>{ids.map(id=>{
    const row=countries[id].series[year]
    const gdp=row.gdp_lcu/row.pop/row.fx_lcu_per_usd
    const gni=row.gni_pc_usd
    return <tr key={id}>
     <th scope="row">{data.db.countries[id].name}</th>
     <td>{fmtUsd(gdp)}</td><td>{fmtUsd(gni)}</td>
     <td style={{color:gni>=gdp?'var(--aqua)':'var(--coral)'}}>{fmtSignedUsd(gni-gdp)}</td>
    </tr>
   })}</tbody>
  </table>
  <div className="lab-cursor">
   <button aria-label="이전 연도" disabled={index===0} onClick={()=>setIndex(index-1)}>←</button>
   <input type="range" aria-label="GDP와 GNI 비교 연도" aria-valuetext={year+'년'} min={years[0]} max={years.at(-1)} value={year}
    onChange={e=>setIndex(years.indexOf(+e.target.value))}/>
   <button aria-label="다음 연도" disabled={index===years.length-1} onClick={()=>setIndex(index+1)}>→</button>
  </div>
  <p className="lab-note">두 금액의 차이는 해외에서 받은 임금·이자·배당 등에서 해외로 지급한 몫을 뺀 값입니다.</p>
  <details>
   <summary>국외 순수취 본원소득과 계산 방법</summary>
   <p>국내에서 생산한 부가가치인 GDP에 국외 순수취 본원소득을 더하면 거주자에게 귀속되는 소득인 GNI가 됩니다. 거주자에는 기업과 정부도 포함됩니다.</p>
   <p>세계은행의 자국통화 GDP와 GNI를 같은 인구와 환산율로 나눴습니다. 자국통화 GNI를 당해 미 달러 GNI로 나눈 값이 환산율입니다. 각 금액은 반올림 전 값으로 계산했습니다.</p>
   <div className="lab-links">
    <a href="https://data.worldbank.org/indicator/NY.GDP.MKTP.CN">명목 GDP</a>
    <a href="https://data.worldbank.org/indicator/NY.GNP.MKTP.CN">자국통화 GNI</a>
    <a href="https://data.worldbank.org/indicator/NY.GNP.MKTP.CD">달러 GNI</a>
    <a href="https://data.worldbank.org/indicator/SP.POP.TOTL">총인구</a>
   </div>
  </details>
 </>
}

type Props={data:Library;page:string;go:(id:string)=>void;replay:()=>void;play:(at:number)=>void}
export default function Article({data,page,go,replay,play}:Props){
 const {db,dataset,list,eligible,ireland}=data
 const [selected,setIso]=useState('KOR'),[comparison,setCompare]=useState({iso:'JPN',n:0}),[focus,setFocus]=useState('IRL')
 const [example,setExample]=useState<{value?:number;n:number}>({n:0})
 const factors=(id:string)=>{setIso(id);go('decompose')}
 const compare=(iso:string)=>{setCompare(prev=>({iso,n:prev.n+1}));go('paths')}
 const chapter=pageChapter(page)
 const tabs=pages[chapter-1]||[]
 const slot=pages.flat().findIndex(([key])=>key===page)
 const next=pages.flat()[slot+1]
 return <main className="lab journal hands-on" onClick={e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    const link=(e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
    const id=link?.hash.slice(1)
    if(!id||id==='title')return
    e.preventDefault()
    go(id)
  }}>
  <nav className="contents" aria-label="장 이동"><div className="lab-wrap">
   {[...acts.slice(1,5),acts[6],acts[7]].map(({label,title},i)=><a key={i} href={'#'+pages[i][0][0]} aria-current={chapter===i+1?'location':undefined} aria-label={'제'+(i+1)+'장 '+title}><span>0{i+1}</span>{label}</a>)}
  </div></nav>
  {tabs.length>1&&<div className="topics lab-wrap">{tabs.map(([key,label])=><a href={'#'+key} aria-current={page===key?'page':undefined} key={key}>{label}</a>)}</div>}
  <div className="chapter-live">
   <article className="lab-wrap" hidden={page!=='chase'} id="chase"><Chase db={db} list={list}/></article>
   <article className="lab-wrap" hidden={page!=='outlook'} id="outlook"><Outlook data={data}/></article>
   <article className="lab-wrap" hidden={page!=='income'} id="income"><Income data={data}/></article>
   <article className="lab-wrap" hidden={page!=='peers'} id="peers"><Peers data={data} compare={compare}/></article>
   <article className="lab-wrap" hidden={page!=='line'} id="line"><Line db={db} factors={factors}/></article>
   <article className="lab-wrap" hidden={page!=='paths'} id="paths"><Paths key={comparison.n} comparison={comparison.iso} list={list} eligible={eligible} chooseFactors={factors}/></article>
   <article className="lab-wrap" hidden={page!=='club'} id="club"><Club list={list} choose={compare}/></article>
   <article className="lab-wrap" hidden={page!=='examples'} id="examples"><Cases list={list} dataset={dataset} select={factors}/></article>
   <article className="lab-wrap" hidden={page!=='japan'} id="japan">
    <Factors list={eligible} countries={dataset.formula.countries} selected="JPN" choose={id=>{if(id!=='JPN')factors(id)}}/>
    <div className="lab-links">
     <button onClick={()=>factors('KOR')}>한국의 2021~2022년과 비교하기 →</button>
     <a href="./edition/cohort.md">일본의 기여액 검증</a>
    </div>
   </article>
   <article className="lab-wrap" hidden={page!=='decompose'} id="decompose">
    <Factors list={eligible} countries={dataset.formula.countries} selected={selected} choose={setIso} key={selected}/>
    {selected!=='KOR'&&<button className="lab-link" onClick={()=>factors('KOR')}>한국의 2021~2022년으로 돌아가기</button>}
   </article>
   <article hidden={page!=='ireland'}><Ireland report={ireland} country={db.countries.IRL} factors={()=>factors('IRL')}/></article>
   <article hidden={page!=='keep'} id="keep"><Portraits report={ireland} factors={()=>factors('IRL')} db={db} choose={id=>{setFocus(id);go('retention')}}/></article>
   <article className="lab-wrap" hidden={page!=='buffer'} id="buffer"><Buffer db={db}/></article>
   <article className="lab-wrap" hidden={page!=='retention'} id="retention"><Retention key={focus} initial={focus} onTry={value=>{setExample({value,n:example.n+1});go('simulate')}}/></article>
   <article className="lab-wrap" hidden={page!=='structure'} id="structure"><Structure/>
    <details><summary>생산성과 소득 유지의 관계</summary><p>2013~2022년 두 집단의 실질 성장률 중앙값은 2.11%와 2.08%였다. 취업자 한 명이 만든 가치는 무이탈 집단 16만 국제달러, 이탈 집단 12만 국제달러, 한국 9만 국제달러였다. 이탈 시기가 서로 달라 인과관계는 알 수 없다. <a href="./edition/retention.md">분석 읽기</a></p></details>
   </article>
   <article className="lab-wrap" hidden={page!=='conditions'} id="conditions"><Conditions data={data}/></article>
   <article className="lab-wrap" hidden={page!=='korea'} id="korea"><Korea sim={dataset.simulator}/></article>
   <article className="lab-wrap" hidden={page!=='simulate'} id="simulate">
    <Future key={example.n} sim={dataset.simulator} korea={db.countries.KOR} example={example.value}/>
    <details><summary>가계의 살림도 나아졌을까</summary>
   <p>달러 소득이 줄었던 2022년, 한국 가계의 실질 순처분가능소득은 전년보다 1.21% 늘었다. 물가를 반영해 가계와 가계에 봉사하는 비영리단체 전체가 소비하거나 저축할 수 있는 소득을 합친 값이다. 한 사람의 몫이나 집집마다 겪는 차이까지 보여주지는 않는다.</p>
   <a href="https://sdmx.oecd.org/public/rest/data/OECD.SDD.NAD,DSD_NAAG@DF_NAAG_V,1.0/A.KOR.B6N_R_PPP_P31S14_GR.PC.NAAG_V?startPeriod=2022&amp;endPeriod=2022">OECD 가계소득 통계</a>　<a href="./analysis.html#illusion">가계와 물가 살펴보기 →</a>

    </details>
   </article>
  </div>
  {chapter>0&&<div className="lab-wrap next-topic">
    <button className="lab-link" onClick={()=>play(acts[chapter>=5?chapter+1:chapter].at)}>▷ 이 장 처음부터</button>
    {next?<a href={'#'+next[0]}>{next[1]} →</a>:<button className="lab-link" onClick={()=>play(300)}>에필로그 보기 →</button>}
  </div>}
  <footer id="credits" hidden={chapter!==0} className="lab-wrap section-body">
   <div className="colophon"><b>databrew<span>.</span></b><p>5만 달러, 그 이후</p><span>ROAD TO $50K</span>
    <div><button className="lab-link" onClick={replay}>인트로 다시 보기</button>　<a href="#chase">첫 장으로</a>　<a href="./analysis.html#race">기존 심화 분석</a></div>
   </div>
   <details><summary>자료와 계산 방법</summary>
    <div className="lab-links">
     <a href="./edition/outlook.md">정부 전망과 달성 환율</a>
     <a href="./edition/cohort.md">비교국 13개국과 일본의 소득 분해</a>
     <a href="./edition/conditions.md">한국과 비교국의 경제 구조</a>
     <a href="./edition/script.md">내레이션 원고</a>
    </div>
    <Method meta={db.meta}/>
   </details>
   <section id="film-sources" className="film-sources">
    <h3>영상과 음악</h3>
    <p><b>기록영상</b>　첫 6.25초는 미 육군 통신대가 촬영한 1950년 10월 전쟁 중 서울입니다. 손에서 흩어지는 먼지는 합성했습니다.</p>
    <p><b>AI 재현</b>　6.25~22.75초의 제철소, 수출항, 웨이퍼 반사광과 교차로는 Runway로 재현했습니다. 16.67~20.04초에는 컨테이너와 도로에 맞춰 그린 회로를 합성했습니다. 20.04~22.75초에는 한강 다리의 가로등과 위치가 맞도록 도로 조명을 합성했습니다. 실제 사업장이나 도로의 기록은 아닙니다.</p>
    <p><b>자료화면</b>　오프닝의 마지막 장면은 김주언 작가가 촬영한 서울 한강의 저녁입니다.</p>
    <p><b>본편</b>　도시의 불빛, 교차로, 해안, 전자 기판과 전망대는 자료화면입니다. 일본과 유럽 국가들의 사례에 등장하는 장면이 해당 지역이나 연도의 현장 기록을 뜻하지는 않습니다. 시간에 맞춰 나타나는 선과 막대는 본문 데이터에서 직접 그립니다. 음악은 Sound로 제작한 연주곡입니다.</p>
    <p lang="en">U.S. Army Signal Corps · 111-ADC-8403<br/>Courtesy: National Archives and Records Administration</p>
    <div className="lab-links"><a href="./edition/intro.md">장면별 출처와 시각</a><a href="./edition/clips.md">본편 자료화면</a><a href="./edition/film-credits.txt">원작자와 이용 조건</a><a href="#title">타이틀로 돌아가기 ↑</a></div>
   </section>
   <div className="lab-footer"><span>databrew · ROAD TO $50K</span><div>{[['race','소득 레이스'],['dna','산업 구조'],['simulator','목표 조건 역산'],['illusion','생활 수준']].map(([id,label])=><a key={id} href={'./analysis.html#'+id}>{label}</a>)}</div></div>
  </footer>
 </main>
}
