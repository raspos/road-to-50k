import {useContext,useEffect,useMemo,useState} from 'react'
import {project,shockFx} from '../lab/model'
import {fmtPct} from '../math'
import {variables} from '../scenario'
import type {SimulatorParams} from '../types'
import {clock,coral,gold,Inspector,Lines,money} from './Graphics'
import type {Library} from './program'
import './live-simulation.css'

type Props={data:Library,t:number,active:boolean}
const labels:Record<keyof SimulatorParams,string>={
 real_growth_pct:'실질 성장률',fx_change_pct:'원·달러 환율 변동률',
 deflator_pct:'GDP 물가 상승률',pop_growth_pct:'인구 증감률',nfi_share_pct:'국외 순소득 / GDP'
}

function caption(t:number){
 return t<274?'이번에는 실질 성장률과 물가 상승률을 연 2%로 가정합니다.':
  t<277.8?'원·달러 환율은 그대로 둡니다.':t<281?'이 조건에서는 2033년에 5만 달러를 넘습니다.':
  t<284?'그런데 이듬해 환율이 10% 오르면,':t<288?'1년 만에 다시 선을 내줍니다.':
  t<291.5?'같은 성장세가 이어지면 2035년에 복귀합니다.':'우리가 넘어야 할 선은 이 숫자 하나일까요?'
}

export default function LiveSimulation({data,t,active}:Props){
 const sim=data.dataset.simulator
 const start=sim.base_year,end=2035
 const baseline=sim.presets.find(p=>p.id==='baseline')!.params
 const clockYear=clock(t,[[269.6,2025],[271,2025],[278,2033],[282,2033],[284,2034],[287,2034],[289,2035]])
 const {selected,select}=useContext(Inspector)
 const [userParams,setParams]=useState<SimulatorParams>()
 const [userShock,setShock]=useState<boolean>()
 const reset=()=>{setParams(undefined);setShock(undefined)}
 // The film always resumes with the original data, even during the first render after play.
 useEffect(()=>{if(!active)reset()},[active])
 const params=active&&userParams?userParams:baseline
 const shock=active&&userShock!=null?userShock:t>=281
 const base=useMemo(()=>project(sim,params),[sim,params])
 const result=useMemo(()=>shock?project(sim,params,true):base,[sim,params,shock,base])
 const isDefault=variables.every(({key})=>params[key]===baseline[key])
 const traces=[{name:isDefault?'기준':'내 설정',points:base.series,color:gold}]
 if(shock)traces.push({name:'환율 충격',points:result.series,color:coral})
 const peak=Math.max(...base.series.filter(p=>p.year<=end).map(p=>p.value))
 const cap=peak<=75000?75000:Math.ceil(peak/50000)*50000
 const {entry,exit,reentry}=result
 const last=result.series.find(p=>p.year===end)!
 const year=selected?.year??Math.floor(clockYear)
 const status=entry==null||entry>end?'2035년까지 미도달':[
  entry+'년 진입',
  exit!=null&&exit<=end?exit+'년 이탈':null,
  reentry!=null&&reentry<=end?reentry+'년 복귀':null
 ].filter(Boolean).join(' · ')
 return <>
  <Inspector.Provider value={{selected:active?{...selected,year}:selected,select}}>
   <Lines year={clockYear} start={start} end={end} traces={traces} cap={cap} projection
    unit={active?'1인당 GNI · 조건부 미 달러':'한국 · 1인당 GNI 조건부 시나리오 · 미 달러'} caption={caption(t)}/>
  </Inspector.Provider>
  {active&&<>
   <div className="live-sim" role="group" aria-label="2035년 소득 시뮬레이션" onClick={e=>e.stopPropagation()}>
    {variables.map(v=>{
     const pct=fmtPct(params[v.key],v.step<.1?2:1,true)
     return <label key={v.key}>
      <span>{labels[v.key]}</span>
      <input type="range" aria-label={v.label} aria-valuetext={pct} min={v.min} max={v.max} step={v.step}
       value={params[v.key]} onChange={e=>setParams({...params,[v.key]:+e.currentTarget.value})}/>
      <output>{pct}</output>
     </label>
    })}
    <div className="live-sim-actions">
     <button aria-pressed={shock} onClick={()=>setShock(!shock)}>진입 이듬해 환율 +{shockFx}%</button>
     <button onClick={reset}>초기화</button>
    </div>
   </div>
   <div className="live-sim-result" role="status" aria-atomic="true">
    <span>2035년 <b style={{color:shock?coral:gold}}>{money(last.value)}</b></span>
    <span>{status}</span>
   </div>
  </>}
 </>
}
