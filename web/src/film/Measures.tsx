import {useContext,useMemo,type CSSProperties} from 'react'
import {Inspector,Caption,ease,value,coral,aqua,gold,money} from './Graphics'
import {fmtNum,fmtPct} from '../math'
import {serviceOutput} from './Conditions'
import type {Library} from './program'
import './measures.css'

type Mark={
 slot:number;name:string;value:number;label:string;info:string
 hint?:string;color?:string
}
type Frame={
 at:number;date:string;unit:string;max:number;min?:number;marks:Mark[]
 caption:(t:number)=>string
}
const percent=(x:number)=>fmtPct(x,2,true).replace('-','−')
const mix=(a:number,b:number,k:number)=>a+(b-a)*k
const relative=(v:number,frame:Frame)=>(v-(frame.min??0))/(frame.max-(frame.min??0))
const countryIds=['USA','SGP','IRL','KOR']

function scores({db,dataset,structure,ireland}:Library){
 const {facts:f}=ireland
 const countries=db.countries
 const work=structure.metrics.find(m=>m.key==='productivity')!
 const industry=dataset.dna.semicon_export_engine!.annual_series.filter(r=>r.year>=2022&&r.year<=2025)
 const workingAge=dataset.dna.countries.KOR.indicators.working_age_pop_growth.recent_10y_trajectory
 const share=(slot:number,name:string,v:number,info:string,hint?:string):Mark=>
  ({slot,name,value:v,info,hint,label:fmtPct(v,1)})
 const output=(slot:number,name:string,v:number,info:string):Mark=>
  ({slot,name,value:v,label:fmtNum(v),info,color:name==='한국'?gold:aqua})
 const buffer=(year:number):Frame=>({
   at:year===2008?190:193.5,date:year+'년',unit:'1인당 명목 GNI · 미 달러',max:100000,
   marks:['IRL','NOR'].map((id,slot)=>{
     const c=countries[id],v=value(c.series,year)
     const info=c.name+' · 5만 달러보다 '+money(Math.abs(v-50000))+(v>=50000?' 높았습니다.':' 낮았습니다.')
     return {slot,name:c.name,value:v,label:money(v),color:v<50000?coral:slot?aqua:gold,info}
   }),
   caption:()=>year===2008?'위기 직전, 기준선과의 거리가 달랐습니다.':'노르웨이는 16.7% 줄고도 8만 달러를 지켰습니다.'
 })
 const irelandFrames:Frame[]=[
  {at:176,date:'2025년',unit:'아일랜드 · GDP 대비 비율',max:100,
   marks:[
    share(0,'GDP',100,'국내총생산 · '+fmtNum(Math.round(f.gdp/100))+'억 유로'),
    share(1,'GNI',100*f.gni/f.gdp,'국민총소득 · '+fmtNum(Math.round(f.gni/100))+'억 유로'),
    share(2,'수정 GNI*',100*f.gniStar/f.gdp,'지식재산권과 항공기 리스 등의 영향을 덜어냈습니다.')
   ],
   caption:t=>t<179.6?'다국적기업이 번 이익의 일부는 해외로 갑니다.':'다국적기업의 영향을 더 걷어낸 수정 GNI는 GDP의 '+f.gniStarShare+'%입니다.'},
  {at:183,date:'2025년',unit:'아일랜드 · 수출 구성비',max:100,
   marks:[
    share(0,'의료·의약품',f.pharmaShare,'의료·의약품 수출액은 전년보다 '+f.pharmaGrowth+'% 늘었습니다.','상품 수출 중'),
    share(1,'컴퓨터 서비스',f.computerShare,'정보통신업의 실질 부가가치는 '+f.ictGrowth+'% 늘었습니다.','서비스 수출 중')
   ],
   caption:t=>t<186.6?'상품 수출의 절반 이상이 의료·의약품입니다.':'서비스 수출은 컴퓨터 서비스가 이끌었습니다.'},
  buffer(2008),buffer(2009)
 ]
 const koreaFrames:Frame[]=[
  {at:208,date:'2013–2022',unit:'취업자당 실질 GDP · 2021년 불변 국제달러',max:180000,
   marks:[
    output(0,'무이탈',work.kept,'진입 후 첫 10년간 5만 달러를 지킨 곳의 중앙값입니다.'),
    output(1,'이탈 경험',work.exited,'첫 10년 안에 한 번 이상 이탈한 곳의 중앙값입니다.'),
    output(3,'한국',work.korea,'한국 취업자 한 명이 만든 실질 GDP의 10년 평균입니다.')
   ],
   caption:t=>t<211.5?'첫 10년간 5만 달러를 지킨 곳은 취업자당 생산도 컸습니다.':'두 집단의 중앙값과 한국의 10년 평균입니다.'},
  {at:214.5,date:'2025년',unit:'취업자당 실질 GDP · 2021년 불변 국제달러',max:270000,
   marks:countryIds.map((id,slot)=>{
    const p=dataset.dna.countries[id].indicators.labor_productivity
    const name=countries[id].name
    return output(slot,name,p.latest_val!,name+' · 2013~2022년 서비스업 부가가치는 GDP의 '+fmtPct(structure.countries[id].values.services,1)+'였습니다.')
   }),
   caption:t=>t<217.6?'미국과 싱가포르는 15년 연속 5만 달러를 지켰습니다.':'아일랜드는 2016년 복귀한 뒤 생산 규모를 키웠습니다.'},
  {at:220.6,date:'2022–2025',unit:'한국 반도체 수출액 · 억 달러',max:190,
   marks:industry.map((p,slot)=>({slot,name:p.year+'년',value:p.total_semicon_usd_b,
    label:fmtNum(p.total_semicon_usd_b*10),color:slot===1?coral:slot===3?gold:aqua,
    info:p.year+'년 · D램 수출액은 '+fmtNum(p.dram_usd_b*10,1)+'억 달러입니다.'})),
   caption:t=>t<225?'한국의 반도체 수출은 급감했다가 반등했습니다.':'2025년 상품 수출의 24.4%가 반도체였습니다.'},
  {at:230,date:'2023년',unit:'서비스업 취업자당 생산 · 구매력 기준 달러',max:165000,
   marks:[0,1,3,2].map((i,slot)=>{
    const [name,v]=serviceOutput[i],mean=serviceOutput[1][1]
    return {...output(slot,name,v,i===1?'서비스업 노동생산성의 OECD 평균입니다.':
      name+' · OECD 평균의 '+fmtPct(v/mean*100,1)+'입니다.'),label:money(v)}
   }),
   caption:t=>t<234?'서비스업에서 한 사람이 만든 가치는 어떨까요?':'한국은 OECD 평균의 68.9%입니다.'},
  {at:239,date:'2025년',unit:'국외 순수취 본원소득 ÷ GDP',min:-39,max:10,
   marks:['USA','SGP','JPN','KOR','IRL'].map((id,slot)=>{
    const v=dataset.formula.countries[id].series[2025].nfi_pct_of_gdp
    const name=countries[id].name
    return {slot,name,value:v,label:percent(v),info:name+' · '+(v<0?'해외로 지급한 몫':'해외에서 받은 몫')+'이 더 컸습니다.'}
   }),
   caption:t=>t<243.5?'해외에서 받는 이자와 배당도 국민소득에 들어갑니다.':'한국과 일본은 해외에서 받은 몫이 더 컸습니다.'},
  {at:248,date:'2018–2025',unit:'한국 15~64세 인구 · 전년 대비',min:-1.6,max:.6,
   marks:workingAge.filter(p=>[2018,2019,2021,2023,2025].includes(p.year)).map((p,slot)=>({
    slot,name:p.year+'년',value:p.value,label:percent(p.value),
    info:p.year+'년 · 전년보다 '+fmtPct(Math.abs(p.value),2)+(p.value<0?' 감소했습니다.':' 증가했습니다.')
   })),
   caption:t=>t<252?'한국의 생산연령인구는 2019년부터 줄었습니다.':'일할 사람이 줄어도 생산을 늘릴 수 있을까요?'}
 ]
 return {irelandFrames,koreaFrames}
}

// A slot survives each axis change. New marks branch off their nearest neighbour.
// Only geometry is interpolated. The displayed amounts always come from a single observation.
function pose(frame:Frame,slot:number){
 const rows=frame.marks
 const mark=rows.find(r=>r.slot===slot)
 const anchor=mark??rows.reduce((a,b)=>Math.abs(a.slot-slot)<Math.abs(b.slot-slot)?a:b)
 return {x:(rows.indexOf(anchor)+.5)/rows.length,tip:relative(anchor.value,frame),
  width:mark ? Math.min(.18,.53/rows.length) : 0,mark}
}

// Follow the observation in the narration without moving its numeric endpoint.
function emphasis(t:number,slot:number){
 const shift=(a:number,b:number)=>ease((t-a)/(b-a))
 if(t<183)return slot===2?shift(177.8,179.8):1-shift(179,181)
 if(t<190)return slot===0?1-shift(185,187):shift(185,187)
 if(t<197)return slot===0?1-shift(193.7,195):shift(193.7,195)
 if(t<214.5)return slot===3?shift(210,212):1-shift(211.4,213.8)
 if(t<220.6)return slot<2?1-shift(216,218):shift(216,218)
 if(t<230)return 1-ease(Math.abs(t-(222.2+slot*1.62))/2.4)
 if(t<239)return slot===3?shift(232,234):slot===1?1-shift(235,238):1-shift(231,233)
 if(t<248)return slot===2||slot===3?shift(241,244):1-shift(241,244)
 return 1-ease(Math.abs(t-(249+slot*1.26))/2.1)
}

export default function Measures({data,t,active}:{data:Library,t:number,active:boolean}){
 const {select,selected}=useContext(Inspector)
 const {irelandFrames,koreaFrames}=useMemo(()=>scores(data),[data])
 const irish=t<197
 const frames=irish?irelandFrames:koreaFrames
 const buffer=irish&&t>=190
 const override=buffer&&active&&selected?.key?.match(/^(buffer-|measure-19)/)?selected.year:undefined
 const s=override===2008?191.5:override===2009?195.5:t
 const current=frames.reduce((a,b)=>s>=b.at?b:a,frames[0])
 const boundary=frames.findIndex((f,i)=>i>0&&s>=f.at-.85&&s<f.at+.85)
 const from=boundary>0?frames[boundary-1]:current
 const to=boundary>0?frames[boundary]:current
 const k=boundary>0?ease((s-to.at+.85)/1.7):1
 const entry=frames[0].at
 const leaving=irish?197:256
 const alpha=ease((t-entry+1)/1.12)*(1-ease((t-leaving+.78)/.78))
 const state=(a:number,b:number)=>mix(a,b,k)
 const {db,ireland}=data
 const start=irish?[ireland.series.find(row=>row.year===2025)!.gdp!/150000,db.countries.IRL.latest!/150000]:
   [db.countries.USA.latest!/100000,db.countries.SGP.latest!/100000]
 const release=ease((t-leaving+1)/1)
 const labelOpacity=(from===to?1:.15+.85*ease(Math.abs(s-to.at)/.66))*ease((t-entry+.12)/.54)
 const zero=state(relative(0,from),relative(0,to))
 const focus=current.marks.find(r=>selected?.key==='measure-'+current.at+'-'+r.slot)
 const caption=focus?.info??current.caption(s)
 const guide=ease((s-189.2)/1.4)
 const oldYear=irelandFrames[2]
 const year=Number.parseInt(current.date)
 return <>
  <div className="reel-body measures" style={{'--appear':alpha,'--legend':labelOpacity} as CSSProperties}>
   <div className="reel-data">
    <small>{current.unit}</small>
    {buffer?<button className="measure-year" aria-label={(year===2008?'2009':'2008')+'년과 비교'}
      onClick={e=>{e.stopPropagation();select({key:'buffer-year',year:year===2008?2009:2008})}}>
      <strong className="statistic">{current.date}</strong><span aria-hidden>↔</span>
    </button>:<strong className="statistic">{current.date}</strong>}
   </div>
   <div className="measure-field" role="group" aria-label={current.date+' '+current.unit} data-count={current.marks.length}>
    <div className="measure-space">
     <div className="measure-origin" style={{bottom:zero*100+'%'}}/>
     {irish&&<div className="measure-limit" style={{opacity:guide}}><span>5만 달러</span></div>}
     {[0,1,2,3,4].map(slot=>{
      const a=pose(from,slot),b=pose(to,slot)
      const r=current===from?a.mark:b.mark
      const row=r??a.mark??b.mark
      // The two preceding traces separate at the right edge; a third mark splits off.
      const open=ease((s-entry+.94-Math.min(slot,2)*.51)/2.12)
      const x=mix(mix(.98,state(a.x,b.x),open),irish ? .025 : .5,release)
      const span=state(a.width,b.width)*open*(1-release)
      const tip=mix(mix(start[Math.min(1,slot)],state(a.tip,b.tip),open),irish ? .5 : zero,release)
      const foot=mix(tip,zero,open*(1-release))
      const height=Math.abs(tip-foot)
      const opacity=focus&&r!==focus?0.36:1
      const tone=focus?1:mix(.56,1,emphasis(s,slot))
      const textAlpha=labelOpacity*ease((open-.52)/.48)*(1-ease(release*2))
      const color=row?.color??(row&&row.value<0?coral:row?.name==='한국'?gold:slot%2?aqua:gold)
      const markId='measure-'+current.at+'-'+slot
      const previous=buffer&&slot<2?pose(oldYear,slot).tip:undefined
      return <button key={slot} className="measure-post" disabled={!r} aria-hidden={!r||undefined}
       aria-pressed={!!r&&focus===r} aria-label={r&&[r.name,r.hint,r.label].filter(Boolean).join(' ')}
       style={{left:x*100+'%',width:(r?99/current.marks.length:0)+'%',color,opacity,'--mark-text':textAlpha,'--tone':tone} as CSSProperties}
       onClick={e=>{
        e.stopPropagation()
        if(!r)return
        select({key:focus===r?(buffer?'buffer-year':''):markId,detail:r.info,year:buffer?year:undefined})
       }}>
       <span className="reel-axis" data-negative={tip<foot} style={{width:span*100+'cqw',bottom:Math.min(foot,tip)*100+'%',height:height*100+'%'}}>
        <i/>
       </span>
       {previous!=null&&year===2009&&<span className="measure-old" style={{bottom:previous*100+'%'}}/>}
       {r&&<>
         <b className={buffer?'measure-buffer':tip<zero?'measure-loss':''} style={{bottom:tip*100+'%'}}>{r.label}</b>
         <span className="measure-label">{r.name}{r.hint&&<small>{r.hint}</small>}</span>
       </>}
      </button>
     })}
    </div>
   </div>
  </div>
  {t>=entry&&<Caption>{caption}</Caption>}
 </>
}
