import {useState} from 'react'
import {fmtNum,fmtPct,fmtUsd} from '../math'
import type {Library} from './program'

export default function Outlook({data}:{data:Library}){
 const o=data.outlook
 const [fx,setFx]=useState(1400)
 const rows=[
  {name:'GDP',amount:o.gdpFxExact*50000/fx,threshold:fmtNum(o.gdpFx,1)},
  {name:'GNI',amount:o.gniFxExact*50000/fx,threshold:fmtNum(o.gniFx)}
 ]
 const rate=fmtNum(fx,1)+'원'
 return <>
  <h1>2027년, 5만 달러가 되는 환율은?</h1>
  <p className="lab-note">한국 · 1인당 명목 미 달러 · 조건부 추산</p>
  <div className="lab-layout">
   <div className="fall-bars" aria-live="polite" aria-atomic="true">
    <div className="lab-row" aria-hidden="true">
     <small>4만</small><small style={{color:'var(--gold)'}}>5만 달러</small><small>6만</small>
    </div>
    {rows.map(({name,amount,threshold})=>{
     const position=(amount-40000)/200
     const color=amount>=50000?'var(--aqua)':'var(--coral)'
     return <div key={name} className="fall-row">
      <h3>{name}<b style={{color}}>{fmtUsd(amount)}</b></h3>
      <div aria-hidden="true" style={{height:8,background:'var(--line)'}}>
       <i style={{left:Math.min(position,50)+'%',width:Math.abs(position-50)+'%',background:color}}/>
       <i style={{left:position+'%',width:14,height:14,top:-3,borderRadius:'50%',transform:'translateX(-50%)',background:color}}/>
      </div>
      <small>5만 달러 기준환율 약 {threshold}원</small>
     </div>
    })}
   </div>
   <div className="lab-inputs">
    <label>
     <span>연평균 원/달러 환율<output>{rate}</output></span>
     <input type="range" min={1200} max={1600} step={0.1} value={fx} aria-label="2027년 연평균 원/달러 환율" aria-valuetext={rate} onChange={e=>setFx(+e.target.value)}/>
     <small><span>1,200원 · 원화 강세</span><span>원화 약세 · 1,600원</span></small>
    </label>
    <div className="lab-switch" role="group" aria-label="환율 바로 선택">
     {[1350,1400,1450].map(r=><button key={r} aria-pressed={r===fx} onClick={()=>setFx(r)}>{fmtNum(r)}원</button>)}
    </div>
    <p className="lab-note">정부의 명목 GDP 전망을 적용한 자체 계산입니다. 공식 GNI 전망은 아닙니다.</p>
   </div>
  </div>
  <details>
   <summary>GDP와 GNI의 차이 · 계산과 출처</summary>
   <p>국내에서 만든 부가가치가 GDP입니다. 여기에 거주자가 해외에서 받은 임금·이자·배당 등에서 비거주자에게 지급한 몫을 뺀 금액을 더하면 GNI가 됩니다.</p>
   <p>2025년 명목 GDP에 정부의 2026년 {fmtPct(o.growth2026)}, 2027년 {fmtPct(o.growth2027)} 성장률 전망을 차례로 적용했습니다. 이를 2027년 추계인구 51,875,174명과 선택한 환율로 나누면 1인당 GDP가 됩니다.</p>
   <p>2021~2025년 한국의 GDP 대비 순수취 본원소득 비율은 연평균 {fmtPct(o.premiumPct,4)}였습니다. 이 비율을 유지한다고 가정하면, 선택한 환율에서 1인당 GNI가 GDP보다 {fmtUsd(rows[1].amount-rows[0].amount,2)} 많습니다.</p>
   <p>5만 달러에 해당하는 환율은 GDP 약 {fmtNum(o.gdpFxExact,4)}원, GNI 약 {fmtNum(o.gniFxExact,4)}원입니다. 계산에는 반올림 전 값을 적용합니다.</p>
   <p>2026년은 기사에서 가정한 {fmtNum(o.fx2026,2)}원 기준으로 1인당 GDP {fmtUsd(o.gdp2026)}, GNI {fmtUsd(o.gni2026)}입니다. 같은 기간 한국은행에서 조회된 종가 평균은 1,431.27원입니다. 이 차이는 2027년 기준환율에 영향을 주지 않습니다.</p>
   <div className="lab-links">
    <a href="./edition/outlook.md" target="_blank" rel="noreferrer">연도별 계산 근거</a>
    {o.sources.map(({label,url})=><a key={url} href={url} target="_blank" rel="noreferrer">{label}</a>)}
   </div>
  </details>
 </>
}
