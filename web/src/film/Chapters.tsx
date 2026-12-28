import Ireland,{type IrelandData} from './Ireland'
import {useState} from 'react'
import type {PathCountry,PathData} from '../lab/model'
import {alignSeries} from '../lab/model'
import Chart,{colors} from '../lab/Chart'
import CountryPicker from '../lab/CountryPicker'
import {fmtUsd} from '../math'

const events=[
 [1994,'1만 달러','한국은 1993년까지 한 번도 1만 달러를 기록하지 못했다. 이듬해 1만708달러로 처음 선을 넘었다.'],
 [1998,'외환위기','1997년 1만2755달러에서 이듬해 8476달러로 주저앉았다. 1만 달러를 넘은 지 4년 만이다.'],
 [2005,'2만 달러','1만 달러를 기록한 뒤 11년. 2만30달러로 두 번째 이정표를 지났다.'],
 [2009,'금융위기','2007년 2만5017달러에서 2008년 2만2258달러, 2009년 1만9908달러로 2년 연속 줄었다.'],
 [2014,'3만 달러','2005년부터 9년이 걸렸다. 한국이 처음 3만 달러를 넘었을 때, 일본은 이미 5만 달러 선을 넘었다가 내려온 뒤였다.'],
 [2025,'최근 실적','한국은 3만6958달러에 이르렀다. 5만 달러까지 남은 간격은 1만3042달러다.']
] as const
const at=(c:PathCountry,y:number)=>c.series.find(p=>p.year===y)?.value
function duration(c:PathCountry,a:number|null,b:number|null){
 if(!a||!b||c.series.filter(p=>p.year>=a-1&&p.year<=b).length!==b-a+2)return '—'
 return b-a+'년'
}
export function Chase({db,list}:{db:PathData;list:PathCountry[]}){
 const [iso,setIso]=useState('JPN'),[year,select]=useState(2014)
 const a=db.countries.KOR,b=db.countries[iso]
 const tracks=[a,b].map((c,i)=>({label:c.name,color:i?colors.aqua:colors.gold,series:c.series.filter(p=>p.year>=1970)}))
 const event=events.find(e=>e[0]===year)
 return <div className="first-chart">
  <div className="lab-pair"><h1>한국이 지나온 55년</h1>
    <CountryPicker label="추격 비교 국가" list={list.filter(c=>c.iso3!=='KOR'&&c.series.some(p=>p.year>=1970))} selected={b} color={colors.aqua} choose={setIso}/>
  </div>
  <div className="lab-layout"><div>
    <p className="lab-note">1인당 명목 국민총소득(GNI) · 당해 미 달러</p>
    <Chart tracks={tracks} start={1970} end={2025} initial={year} onTime={select}/>
    <p className="lab-note">선 위에서 연도를 고르거나 아래 막대를 움직여 보세요. 자료가 없는 해에는 선을 잇지 않았습니다.</p>
   </div>
   <div><div className="events">{events.map(([y,title])=><button key={y} aria-pressed={year===y} onClick={()=>select(y)}><b>{y}</b>{title}</button>)}</div>
    <p className="event-story" aria-live="polite">{event?.[2]??year+'년 한국의 1인당 소득은 '+fmtUsd(at(a,year))+'였다.'}</p>
    <table><thead><tr><th>진입 간격</th><th>1만 → 2만</th><th>2만 → 3만</th></tr></thead>
     <tbody>{[a,b].map(c=><tr key={c.iso3}><th>{c.name}</th><td>{duration(c,c.first10,c.first20)}</td><td>{duration(c,c.first20,c.first30)}</td></tr>)}</tbody>
    </table><p className="lab-note">직전 해부터 연속 관측한 경우만 계산했습니다.</p>
   </div></div>
  <details><summary>달러로 본 국민소득은 무엇을 보여줄까</summary><p>국민총소득은 한 나라의 거주자가 국내외에서 벌어들인 소득이다. 세계은행 WDI의 당해 미 달러 GNI를 인구로 나눴다. 환율과 물가가 바뀌면 실질 생산이 그대로여도 달러 금액이 달라진다. 개인이 받는 급여나 가구의 구매력은 여기서 알 수 없다.</p></details>
 </div>
}

export function Club({list,choose}:{list:PathCountry[];choose:(c:string)=>void}){
 const hits=list.filter(c=>c.first50!==null).sort((a,b)=>a.first50!-b.first50!)
 const [year,set]=useState(2025)
 const start=hits[0].first50!
 return <div className="club-time">
  <div className="counter"><strong>{year}</strong><label>누적 첫 관측　<b>{hits.filter(c=>c.first50!<=year).length}</b>곳</label></div>
  <input type="range" aria-label="5만 달러 진입 집계 연도" min={start} max={2025} value={year} onChange={e=>set(+e.target.value)}/>
  <div className="arrivals">{hits.map((c,i)=><button key={c.iso3} disabled={year<c.first50!} style={{animationDelay:i*.035+'s'}} onClick={()=>choose(c.iso3)}><span>{c.first50}{c.left50?'*':''}</span>{c.name}</button>)}</div>
  <p className="lab-note">해당 연도까지 한 번이라도 기준을 넘은 국가·경제권입니다. 별표는 수록 첫해부터 이미 5만 달러 이상입니다. 이름을 누르면 한국과 비교합니다.</p>
 </div>
}

const cases=[
 ['JPN','도쿄','엔화로 늘고 달러로 줄었다','2013년 일본인의 1인당 소득은 엔화로 2.62% 늘었다. 같은 해 달러당 엔화 환산율은 22.31% 뛰었다. 달러로 바꾼 소득은 선 아래로 내려가 2025년까지 돌아오지 못했다.','일본은행','https://www.boj.or.jp/en/mopo/outlook/gor1404b.pdf#page=20'],
 ['CAN','토론토','돌아오는 데 6년','유가 하락과 캐나다달러 약세가 겹친 2015년 선을 이탈했다. 이듬해 4만2000달러에도 미치지 못했던 1인당 소득이 2021년 다시 5만 달러를 넘었다.','캐나다 중앙은행','https://www.bankofcanada.ca/2019/06/flexible-exchange-rates-commodity-prices-and-price-stability/'],
 ['FIN','헬싱키','세 번 내려가 세 번 돌아왔다','금융위기 뒤 전자산업이 위축되고 생산성 증가세도 둔화했다. 2009년과 2012년 이탈 뒤에는 각각 2년 만에 복귀했다. 2015년 이탈 뒤에는 6년이 걸렸다.','핀란드 중앙은행','https://www.bofbulletin.fi/article/analysis/2019/investment-weakened-by-uncertainty-and-the-structure-of-the-finnish-economy/']
]
export function Line({db,factors}:{db:PathData;factors:(id:string)=>void}){
 const [year,set]=useState(10),[index,pick]=useState(0)
 const [id,city,title,text,source,url]=cases[index],c=db.countries[id]
 const tracks=['USA','JPN','CAN','FIN'].map((code,i)=>{
   const country=db.countries[code]
   return {label:country.name,series:alignSeries(country,true),color:[colors.gold,colors.coral,colors.aqua,'#a8b5fc'][i],origin:country.first50!}
 })
 return <div className="line-chart">
  <div className="lab-pair"><h1>THE $50K LINE</h1>
   <div className="lab-switch" aria-label="진입 후 비교 시점" role="group">{[0,5,10,15].map(y=><button key={y} aria-pressed={year===y} onClick={()=>set(y)}>{y===0?'첫 진입':'+'+y+'년'}</button>)}</div>
  </div>
  <Chart tracks={tracks} start={0} end={17} initial={year} aligned onTime={set}/>
  <p className="lab-note">진입 시점을 0년으로 맞췄습니다. 네 나라 중 핀란드는 2008년, 다른 세 나라는 2011년부터입니다. {year>14?'15년 뒤부터는 핀란드만 관측됩니다. 나머지 세 나라의 15년째는 관측 범위 밖입니다.':'실선은 2025년까지 관측한 1인당 명목 GNI입니다.'}</p>
  <div className="casebar">{cases.map(([iso],i)=><button key={iso} aria-pressed={i===index} onClick={()=>pick(i)}>{db.countries[iso].name} <span>0{i+1}</span></button>)}</div>
  <div className="case-edit">
   <div className="city"><img key={id} loading="lazy" src={'./edition/places/'+id+'.webp'} alt={city}/></div>
   <div aria-live="polite"><span className="folio">{city}　·　{c.first50}년 진입</span><h2>{title}</h2>
   <p>{text} <a href={url}>{source}</a></p>
   <p className="lab-note">최고 {fmtUsd(c.peak)} ({c.peakYear}년)　·　2025년 {fmtUsd(c.latest)}<br/>진입 후 고점 대비 최대 하락률 {c.drawdownPct?.toFixed(1)}% ({c.drawdownFrom}~{c.drawdownTo}년)</p>
   <button className="lab-link" onClick={()=>factors(id)}>{c.name}의 성장과 환율 기여액 비교 →</button>　<a href="./edition/places.md">{({IRL:"Corey Leopold",SGP:"Merlion444",NOR:"Guillaume Baviere",JPN:"Syced",FIN:"Tony Webster",CAN:"Mitul Shah"} as Record<string,string>)[id]} · 사진 출처</a>
   </div>
  </div>
 </div>
}

export function Buffer({db}:{db:PathData}){
 const [fall,change]=useState(18)
 return <div className="cushion">
  <div><span className="folio">2008 — 2009</span><h1>같은 비율로 줄었다면</h1>
   <p>2008년 아일랜드는 5만 달러보다 3109달러, 노르웨이는 4만6443달러 높았다. 두 나라에 똑같은 하락률을 적용해 보자. 아일랜드가 견딜 수 있었던 하락폭은 5.85%, 노르웨이는 48.16%였다.</p>
   <label>2008년 대비 가상 하락률　<strong>{fall.toFixed(1)}%</strong><input aria-label="두 나라 소득 하락률" type="range" min="0" max="55" step=".1" value={fall} onChange={e=>change(+e.target.value)}/></label>
  </div>
  <div className="fall-bars">
   <div className="limit"><span>5만 달러</span></div>
   {['IRL','NOR'].map(iso=>{
     const c=db.countries[iso],base=at(c,2008)!,result=base*(1-fall/100)
     return <div key={iso} className="fall-row"><h3>{c.name}<b style={{color:result>=50000?colors.aqua:colors.coral}}>{fmtUsd(result)} · {result>=50000?'유지':'이탈'}</b></h3>
      <div><i style={{width:base/1000+'%'}}/><i style={{width:result/1000+'%',background:result>=50000?colors.aqua:colors.coral}}/></div>
      <small>실제 {fmtUsd(base)} → {fmtUsd(at(c,2009))} ({iso==='IRL'?'−17.99':'−16.73'}%)</small>
     </div>
   })}
  </div>
 </div>
}
const kept=[
 ['IRL','더블린','7년 만에 돌아온 아일랜드','2007년 처음 5만 달러를 넘었다. 부동산 거품이 꺼지고 은행이 흔들리던 2009년에 이탈했다. 2012년에는 4만 달러도 밑돌았다.','2016년부터 2025년까지는 해마다 5만 달러를 지켰다. 그사이 아일랜드에서 이뤄진 생산과 거주자에게 돌아간 소득은 얼마나 달라졌을까.','IMF','https://www.elibrary.imf.org/view/journals/002/2010/209/article-A003-en.xml'],
 ['SGP','싱가포르','설계에서 장비까지, 반도체의 도시','생산시설 주위로 설계·연구개발과 장비 공급업체가 모였다. 2013~2022년 제조업 부가가치는 GDP의 평균 18.95%, 서비스업은 70.69%였다.','첫 10년간 1인당 실질 GDP는 33.78% 늘었고, 해외 순수취 본원소득의 GDP 대비 비중은 오히려 11.67%포인트 낮아졌다.','싱가포르 경제개발청','https://www.edb.gov.sg/en/business-insights/insights/diverse-capabilities-infrastructure-help-drive-chips-industry-in-singapore.html'],
 ['NOR','스타방에르','석유를 팔아 해외에 투자하다','정부가 거둬들인 석유 관련 수입 일부를 해외 자산에 장기 투자한다. 보유 자산의 가격 상승분은 그해 국민소득에 그대로 더해지지 않는다.','2003년 5만396달러로 출발했다. 2008년 9만6443달러까지 오른 뒤 이듬해 8만310달러로 급락했지만 기준선과는 여전히 멀었다.','노르웨이 중앙은행 투자운용부문','https://www.nbim.no/globalassets/reports/2009/nbim_annualreport09.pdf#page=66']
]
export function Portraits({db,choose,report,factors}:{db:PathData;choose:(iso:string)=>void;report:IrelandData;factors:()=>void}){
 const [index,select]=useState(0)
 const [id,city,title,text,caption,by,url]=kept[index],c=db.countries[id]
 return <div className="postcard">
   <div className="lab-wrap"><div className="casebar">{kept.map(([iso],i)=><button key={iso} aria-pressed={i===index} onClick={()=>select(i)}>{db.countries[iso].name}<span>0{i+1}</span></button>)}</div></div>
   <div className="panorama">
    <img loading="lazy" key={id} src={'./edition/places/'+id+'.webp'} alt={city+'의 도시 풍경'}/>
    <div className="lab-wrap"><span className="folio">{city}　/　{id}</span><h2>{title}</h2></div>
   </div>
   <div className="lab-wrap case-copy">
    <div><p>{text} <a href={url}>{by}</a></p><p>{caption}</p>
     <button className="lab-link" onClick={()=>choose(id)}>{c.name}의 첫 10년과 {id==="IRL"?"노르웨이":"아일랜드"} 비교 →</button>　<a href="./edition/places.md">{({IRL:"Corey Leopold",SGP:"Merlion444",NOR:"Guillaume Baviere",JPN:"Syced",FIN:"Tony Webster",CAN:"Mitul Shah"} as Record<string,string>)[id]} · 사진 출처</a>
    </div>
    <div><div className="steps">{[5,6,7,8].map(n=><div key={n}><small>첫 {n}만 달러</small><b>{c.series.find(p=>p.value>=n*10000)?.year}</b></div>)}</div>
     <p className="lab-note">2025년 1인당 명목 GNI　{fmtUsd(c.latest)}<br/>{id==="IRL"?"첫 진입 뒤 이탈을 겪고 다시 5만 달러를 유지한 사례입니다.":"첫 진입 이후 10년 동안 한 해도 이탈하지 않은 사례입니다."}</p></div>
   </div>
   {id==='IRL'&&<Ireland report={report} country={c} factors={factors}/>}
 </div>
}
