import {useState,useEffect} from 'react'
import type {RoadTo50kDataset} from '../types'
import type {PathData} from '../lab/model'
import Paths from '../lab/Paths'
import Factors from '../lab/Factors'
import Future from '../lab/Future'
import Retention from '../lab/Retention'
import Structure from '../lab/Structure'
import Cases from '../lab/Cases'
import Method from '../lab/Method'
import Cinema from './Cinema'
import type {IrelandData} from './Ireland'
import {Chase,Club,Line,Portraits,Buffer} from './Chapters'
import Korea from '../lab/Korea'
import '../lab/lab.css'
import './article.css'

const chapters=[
 ['chase','추격','추격의 시대','1970년, 한국의 1인당 국민소득은 287달러였다. 1만 달러를 넘기까지 24년이 걸렸다. 그다음 1만 달러를 더하는 데는 11년, 다시 1만 달러를 더하는 데는 9년이 걸렸다.'],
 ['club','진입','5만 달러 클럽','3만 달러부터 5만 달러까지 싱가포르는 5년, 미국은 14년, 일본은 20년이 걸렸다. 한국이 3만 달러를 넘은 건 2014년이다. 그때부터 같은 시계를 돌리면 어떤 차이가 보일까.'],
 ['line','이탈','5만 달러를 찍고 내려온 나라들','2011년 미국과 일본, 캐나다가 나란히 5만 달러를 넘었다. 세 나라의 차이는 700달러도 되지 않았다. 14년 뒤 가장 높은 미국과 가장 낮은 일본 사이에 5만 달러 이상의 간격이 벌어졌다.'],
 ['keep','유지','5만 달러를 넘어선 나라들','2009년 아일랜드의 1인당 국민소득은 17.99%, 노르웨이는 16.73% 줄었다. 노르웨이는 8만 달러를 지켰다. 아일랜드는 5만 달러 아래로 내려갔지만, 다시 돌아와 10년 연속 그 선을 지켰다.'],
 ['conditions','조건','5만 달러의 조건','2022년 한국의 실질 경제는 성장했다. 그런데 1인당 국민소득은 달러로 2,644달러 줄었다. 무엇이 성장을 지웠고, 다시 올라선 뒤에는 무엇이 소득을 지탱할까.'],
 ['future','미래','대한민국의 미래','한국은 언제 선을 넘을까. 그 이듬해 달러당 원화 환율이 10% 오르면 어떻게 될까. 다섯 변수를 바꿔 첫 진입과 이탈, 회복을 직접 계산해 보자.']
]
const images=['seoul84','port','digital','ship','exports','river']
function Heading({n}:{n:number}){
 const [, ,title,lead]=chapters[n-1]
 return <div className={'chapter-heading hd'+n}>
   <img src={'./edition/photos/'+images[n-1]+'.webp'} alt="" loading="lazy"/>
   <div className="lab-wrap"><span className="folio">CHAPTER　0{n}</span><h2>{title}</h2><p>{lead}</p></div>
 </div>
}
async function get<T,>(url:string):Promise<T>{
 const res=await fetch(url)
 if(!res.ok)throw Error(url)
 return res.json()
}
async function read(){
 const [ireland,db,dataset]=await Promise.all([get<IrelandData>('./edition/ireland.json'),get<PathData>('./edition/paths.json'),get<RoadTo50kDataset>('./data/road_to_50k_data.json')])
 const list=Object.values(db.countries).sort((a,b)=>a.name.localeCompare(b.name,'ko'))
 const eligible=list.filter(c=>dataset.formula.countries[c.iso3]?.available_years.length>=2)
 if(db.meta.endYear!==dataset.simulator.base_year||db.countries.KOR.latest!==dataset.simulator.base_values.gni_pc_usd||db.meta.gni.collected_at!==dataset.metadata.sources['NY.GNP.MKTP.CD'].collected_at)throw Error('자료의 기준 시점 불일치')
 return {db,list,eligible,dataset,ireland}
}
type Props={replay:()=>void;audible:boolean;sound:(enabled:boolean)=>void}
export default function Article(props:Props){
 const [data,setData]=useState<Awaited<ReturnType<typeof read>>>()
 const [error,setError]=useState(false)
 useEffect(()=>{read().then(setData).catch(()=>setError(true))},[])
 if(!data)return <div role="status" className="loading">{error?<button onClick={()=>location.reload()}>자료를 불러오지 못했습니다. 다시 시도</button>:'자료를 불러오는 중…'}</div>
 return <Story {...props} {...data}/>
}

function jump(id:string){
 if(location.hash!=='#'+id)history.pushState(null,'','#'+id)
 requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView())
}
function Story({db,ireland,list,eligible,dataset,replay,audible,sound}:Props&Awaited<ReturnType<typeof read>>){
 const [selected,setIso]=useState('KOR'),[compare,setCompare]=useState('JPN'),[focus,setFocus]=useState('IRL')
 const [example,setExample]=useState<{value?:number;n:number}>({n:0})
 const [active,setActive]=useState('chase')
 useEffect(()=>{
   const sections=Array.from(document.querySelectorAll<HTMLElement>('.journal article, #credits'))
   const update=()=>setActive(sections.filter(e=>e.getBoundingClientRect().top<=innerHeight*.39).at(-1)?.id??'chase')
   window.addEventListener('scroll',update,{passive:true})
   const watch=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in-frame');watch.unobserve(e.target)}}),{threshold:.12})
   document.querySelectorAll('.first-chart,.club-time,.chapter-heading,.panorama').forEach(el=>watch.observe(el))
   document.fonts.ready.then(()=>{if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();update()})
   return ()=>{watch.disconnect();window.removeEventListener('scroll',update)}
 },[])
 const factors=(id:string)=>{setIso(id);jump('decompose')}
 return <main className="lab journal">
  <nav aria-label="장 이동" className="contents"><div className="lab-wrap">
    <a className="brand" href="#title">databrew<span>.</span></a>
    {chapters.map(([id,name,title],i)=><a key={id} href={'#'+id} aria-label={'제'+(i+1)+'장 '+title} aria-current={active===id?'location':undefined}><span>0{i+1}</span>{name}</a>)}
    <a href="#credits">출처</a>
  </div></nav>
  <article id="chase"><Heading n={1}/><div className="lab-wrap section-body"><Chase db={db} list={list}/></div></article>
  <article id="club"><Heading n={2}/><div className="lab-wrap section-body">
    <Club list={list} choose={id=>{setCompare(id);jump('paths')}}/>
    <div id="paths"><Paths key={compare} comparison={compare} list={list} eligible={eligible} chooseFactors={factors}/></div>
  </div></article>
  <article id="line"><Heading n={3}/><div className="lab-wrap section-body">
    <Line db={db} factors={factors}/>
    <Cases list={list} dataset={dataset} select={factors}/>
  </div></article>
  <article id="keep"><Heading n={4}/>
    <div className="lab-wrap section-body"><Buffer db={db}/></div>
    <Portraits report={ireland} factors={()=>factors('IRL')} db={db} choose={id=>{setFocus(id);jump('retention')}}/>
    <div className="lab-wrap section-body">
     <div id="retention"><Retention key={focus} initial={focus} onTry={value=>{setExample({value,n:example.n+1});jump('simulate')}}/></div>
     <div className="interlude"><span className="folio">2013 — 2022</span><h2>성장률이 비슷해도<br/>한 사람이 만드는 가치는 달랐다</h2>
     <p>두 집단의 실질 성장률 중앙값은 2.11%와 2.08%였다. 취업자 한 명이 만든 부가가치는 무이탈 집단이 16만 국제달러, 이탈 집단은 12만 국제달러였다. 한국은 9만 국제달러였다.</p>
     <p>같은 10년을 비교했지만 일부 국가의 이탈은 그보다 앞선다. 두 집단의 차이만으로 이탈한 이유를 단정할 수 없다.</p></div>
     <div id="structure"><Structure/></div>
     <p className="lab-note">스위스는 1995년 5만 달러를 넘고 1997년 이탈했다. 2003년 회복해 2025년 11만629달러로 올라섰지만 이 표에서는 여전히 이탈 집단이다. <a href="./edition/retention.md">전체 분석 읽기</a></p>
    </div>
  </article>
  <article id="conditions"><Heading n={5}/>
   <div className="lab-wrap section-body">
    <div id="decompose"><span className="folio">PART A　·　도달</span>
     <Factors list={eligible} countries={dataset.formula.countries} selected={selected} choose={setIso} key={selected}/>
     {selected!=='KOR'&&<button className="lab-link" onClick={()=>factors('KOR')}>한국의 2021~2022년으로 돌아가기</button>}
    </div>
    <div id="korea"><span className="folio">PART B　·　유지</span><Korea sim={dataset.simulator}/></div>
   </div>
  </article>
  <article id="future"><Heading n={6}/>
   <div className="lab-wrap section-body" id="simulate"><Future key={example.n} sim={dataset.simulator} korea={db.countries.KOR} example={example.value}/></div>
  </article>
  <div className="lab-wrap"><div className="interlude closing"><span className="folio">EPILOGUE</span><h2>우리는 더 잘살게 될까</h2>
   <p>달러 소득이 줄었던 2022년, 한국 가계의 실질 순처분가능소득은 전년보다 1.21% 늘었다. 물가를 반영해 가계와 가계에 봉사하는 비영리단체 전체가 소비하거나 저축할 수 있는 소득을 합친 값이다. 한 사람의 몫이나 집집마다 겪는 차이까지 보여주지는 않는다.</p>
   <a href="https://sdmx.oecd.org/public/rest/data/OECD.SDD.NAD,DSD_NAAG@DF_NAAG_V,1.0/A.KOR.B6N_R_PPP_P31S14_GR.PC.NAAG_V?startPeriod=2022&amp;endPeriod=2022">OECD 가계소득 통계</a>　<a href="./analysis.html#illusion">가계와 물가 살펴보기 →</a>
  </div></div>
  <div id="end"><Cinema audible={audible} sound={sound} leave={()=>jump('credits')}/></div>
  <footer id="credits" className="lab-wrap section-body">
   <div className="colophon"><b>databrew<span>.</span></b><p>5만 달러, 그 이후</p><span>ROAD TO $50K</span>
    <div><button className="lab-link" onClick={replay}>인트로 다시 보기</button>　<a href="#chase">첫 장으로</a>　<a href="./analysis.html#race">기존 심화 분석</a></div>
   </div>
   <Method meta={db.meta}/>
   <section id="film-sources" className="film-sources">
    <h3>인트로에 쓰인 영상</h3>
    <p><b>기록영상</b>　처음 7초는 미 육군 통신대가 촬영한 1950년 10월 전쟁 중 서울의 폐허와 1960년 8월 서울 주택 건설 현장입니다.</p>
    <p><b>AI 재현</b>　방직공장(7.00~10.42초)과 반도체 웨이퍼 이송(17.58~20.83초)은 Runway로 만든 장면입니다. 특정 인물이나 사업장을 묘사하지 않습니다.</p>
    <p><b>자료화면</b>　용광로·자동차 조립·항구는 촬영 국가와 시기를 특정할 수 없는 산업 영상입니다. 도심과 한강은 서울에서 촬영했습니다.</p>
    <p lang="en">U.S. Army Signal Corps · 111-ADC-8403, 111-LC-44092<br/>Courtesy: National Archives and Records Administration</p>
    <div className="lab-links"><a href="./edition/intro.md">장면별 출처와 시각</a><a href="./edition/film-credits.txt">원작자와 이용 조건</a><a href="#title">타이틀로 돌아가기 ↑</a></div>
   </section>
   <div className="lab-footer"><span>databrew · ROAD TO $50K</span><div>{[['race','소득 레이스'],['dna','산업 구조'],['simulator','목표 조건 역산'],['illusion','생활 수준']].map(([id,label])=><a key={id} href={'./analysis.html#'+id}>{label}</a>)}</div></div>
  </footer>
 </main>
}
