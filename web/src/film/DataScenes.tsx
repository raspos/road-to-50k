import {useContext} from 'react'
import type {Library} from './program'
import {Inspector,Caption,gold,aqua,clock,clamp,ease,money} from './Graphics'
type Props={data:Library,t:number}

export function Exchange({data,t,stress=false}:Props&{stress?:boolean}){
 const {outlook:o}=data
 const {selected,select}=useContext(Inspector)
 const anchor=o.gniFxExact
 const rate=selected?.fx??(stress?anchor*(1+.10*ease((t-258)/4)):clock(t,[[25,1480],[29,anchor],[30.5,anchor],[33.2,o.gdpFxExact]]))
 const rows:[string,number][]=[['GDP',o.gdpFxExact],['GNI',anchor]]
 const label=(v:number,n=1)=>v.toLocaleString('ko-KR',{minimumFractionDigits:n,maximumFractionDigits:n})
 return <><div className="reel-body">
  <div className="reel-data">
    <small>2027년 가정 · 연평균 원/달러</small>
    <strong className="statistic">{label(rate)}<i>원</i></strong>
    <small>{stress?'원화 소득 고정 · 환율 10% 상승':'정부 명목 성장률 전망'}<br/>{stress?'':('2026년 +'+o.growth2026+'%　2027년 +'+o.growth2027+'%')}</small>
  </div>
  <div className="fx-chart" onClick={e=>e.stopPropagation()}>
   {rows.map(([key,threshold])=>{
     const v=50000*threshold/rate
     return <button key={key} onClick={()=>select({fx:threshold})}>
       <span>1인당 {key}　<b style={{color:v>=49999.999?gold:aqua}}>{money(v)}</b></span>
       <div><i style={{width:clamp((v-40000)/20000)*100+'%'}}/><em/></div>
       <small>5만 달러 기준　약 {key==='GNI'?label(o.gniFx,0):label(o.gdpFx)}원</small>
      </button>
   })}
   <input aria-label="2027년 연평균 환율" type="range" min="1250" max="1600" value={rate} step=".1" onPointerDown={()=>select({fx:rate})} onChange={e=>select({fx:+e.currentTarget.value})}/>
   <small>조건부 추산 · 정부 공식 소득 전망 아님</small>
  </div>
 </div><Caption>{selected?'GNI는 최근 5년간 GDP와의 평균 격차를 적용했습니다.':stress?(t<260?'턱걸이로 들어선 5만 달러.':'환율이 10% 오르면 4만 5천 달러대로 내려갑니다.'):t<29?'정부 전망대로 경제가 성장하고,':t<32?'연평균 환율이 이만큼 낮아진다면,':'2027년, 처음 5만 달러를 넘을 수 있습니다.'}</Caption></>
}
export function Incomes({data,t}:Props){
 const {selected,select,active}=useContext(Inspector)
 const year=selected?.year??2025
 return <><div className="reel-body">
   <div className="reel-data"><small>1인당 명목 금액 · 미 달러</small><strong>{year}<i>년</i></strong><small style={{color:gold}}>━　국내 생산 GDP</small><small style={{color:aqua}}>━　주민 소득 GNI</small></div>
   <div className="income-pairs">
    {['KOR','JPN','IRL'].map((id,i)=>{
     const r=data.dataset.formula.countries[id].series[year]
     const gdp=r.gdp_lcu/r.fx_lcu_per_usd/r.pop,gni=r.gni_pc_usd
     const k=active?1:ease((t-37-i*1.3)/1.7)
     const amount=gdp+(gni-gdp)*k
     return <button key={id} style={{opacity:selected?.key&&selected.key!==id?.46:1}} onClick={e=>{e.stopPropagation();select({key:id,year})}}>
       <span>{data.db.countries[id].name}</span>
       <div>{[gdp,amount].map((num,j)=><div key={j} style={{color:j?aqua:gold}}><i style={{width:num/1350+'%'}}/><b>{money(j?gni:gdp)}</b></div>)}</div>
     </button>
    })}
    {active&&<input type="range" min="2007" max="2025" value={year} onClick={e=>e.stopPropagation()} onChange={e=>select({...selected,year:+e.currentTarget.value})} aria-label="GDP와 GNI 비교 연도"/>}
   </div>
  </div><Caption>{selected?.key?data.db.countries[selected.key].name+'의 해외 순수취 본원소득은 GDP의 '+data.dataset.formula.countries[selected.key].series[year].nfi_pct_of_gdp.toFixed(2)+'%':t<40?'국내에서 만든 가치에 해외에서 순수하게 벌어온 소득을 더하면,':'거주자에게 돌아가는 국민소득이 됩니다.'}</Caption></>
}
