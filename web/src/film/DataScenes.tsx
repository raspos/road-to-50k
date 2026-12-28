import {useContext} from 'react'
import {decomposeGniChange} from '../math'
import type {Library} from './program'
import {Inspector,Caption,Lines,gold,aqua,coral,clock,clamp,ease,money,value} from './Graphics'
import type {PathCountry} from '../lab/model'

type Props={data:Library,t:number}
const unit='1인당 명목 GNI · 미 달러'
const signed=(x:number)=>(x<0?'−':'+')+money(Math.abs(x))

// Each country has its own calendar origin. No point is interpolated across a gap.
function Spark({country:c,elapsed}:{country:PathCountry,elapsed:number}){
 const first=c.first50!
 const end=Math.min(c.latestYear!,c.exits[0]??first+8)
 const year=Math.min(end,first+elapsed)
 const points=c.series.filter(p=>p.year>=first-3&&p.year<=Math.floor(year))
 const x=(n:number)=>4+(n-first+3)*10
 const y=(v:number)=>29-(v-50000)/1550
 const exit=year>=c.exits[0],color=exit?coral:year>=first?gold:'#97adb9'
 const tip=value(c.series,year)
 const str=[...points.map(p=>x(p.year)+','+y(p.value)),x(year)+','+y(tip)].join(' ')
 return <><span style={{color}}>{c.name} <i>{Math.floor(year)}</i></span>
 <svg viewBox="0 0 118 58" preserveAspectRatio="none" aria-hidden>
  <path d="M0 29H118" stroke="#eee8" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>
  <polyline points={str} fill="none" stroke={color} strokeWidth="2.3" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
  {year>=first&&<circle cx={x(first)} cy={y(c.entry!)} r="2.4" fill={gold}/>}
  <circle cx={x(year)} cy={y(tip)} r="3" fill={color}/>
 </svg></>
}

export function Crossings({data,t,history=false}:Props&{history?:boolean}){
 const {selected,select}=useContext(Inspector)
 const {entered}=data
 const falls=entered.filter(c=>c.exits.length)
 const inspect=entered.find(c=>c.iso3===selected?.key)
 const elapsed=clock(t,[[45,-3],[49,0],[51.2,0],[56.8,8]])
 const count=entered.filter(c=>c.first50!+elapsed>=c.exits[0]).length
 if(inspect){
   const start=inspect.first50!-3
   return <Lines start={start} end={2025} year={inspect.exits[0]??inspect.first50!} cap={inspect.iso3==='CHE'?150000:100000}
    traces={[{name:inspect.name,points:inspect.series,color:gold}]} marks={[inspect.first50!,...inspect.exits,...inspect.returns]}
    unit={unit} caption=""/>
 }
 const choose=(c:PathCountry,year:number)=>select({key:c.iso3,year,detail:c.first50+'년 진입 · '+(c.exits.length?c.exits[0]+'년 이탈 · '+(c.returns.length?c.returns[0]+'년 복귀':'2025년까지 미복귀'):'2025년까지 이탈 없음')})
 if(history)return <><div className="reel-body">
   <div className="reel-data"><small>진입 이후 최저 GNI · 1인당 미 달러</small><strong>{t<75?falls.length:falls.filter(c=>c.returns.length).length}<i>{t<75?'개국 이탈':'개국 복귀'}</i></strong></div>
   <div className="recovery"><div><span>국가</span><span>진입</span><span>최저</span><span>복귀</span></div>
    {falls.map((c,j)=>{
     const bottom=c.series.filter(p=>p.year>c.first50!).reduce((a,b)=>a.value<b.value?a:b)
     return <button key={c.iso3} onClick={e=>{e.stopPropagation();choose(c,bottom.year)}} style={{opacity:ease((t-67.6-j*.38)/.65)}}>
       <span>{c.name}</span><span>{c.first50}</span>
       <span style={{opacity:ease((t-70-j*.44)/.75)}}>{money(bottom.value)} <i>{bottom.year}</i></span>
       <span style={{opacity:ease((t-74.4-j*.5)/.8),color:c.returns.length?aqua:coral}}>{c.returns[0]??'미복귀'}</span>
     </button>
    })}
   </div>
  </div><Caption>{t<71?'얼마나 깊게 떨어졌을까.':t<75?'아일랜드와 일본은 4만 달러마저 내줬습니다.':'2025년까지 돌아오지 못한 나라는 일본뿐입니다.'}</Caption></>
 return <><div className="reel-body">
   <div className="reel-data"><small>해외 비교 {data.peers.length}개국 · 1970–2025</small>
   <strong className="hit-count">{entered.length}{elapsed>0&&<><i>→</i><span style={{color:coral}}>{count}</span></>}</strong>
   <small>점선　1인당 GNI 5만 달러</small></div>
   <div className="sparks">{entered.map(c=><button aria-label={c.name+' 연도별 GNI'} key={c.iso3} onClick={e=>{e.stopPropagation();choose(c,c.exits[0]??c.first50!)}}><Spark country={c} elapsed={elapsed}/></button>)}</div>
  </div><Caption>{t<48.7?'먼저 5만 달러에 도달한 나라들은 어떻게 됐을까.':t<51.3?'5만 달러를 넘은 11개국.':t<56.8?'그런데 다시 선 아래로 내려가기 시작했습니다.':'11개국 중 7개국. 5만 달러는 결승선이 아니었습니다.'}</Caption></>
}

export function Waterfall({data,t}:Props){
 const {selected,select}=useContext(Inspector)
 const series=data.dataset.formula.countries.JPN.series
 const f=decomposeGniChange(series[2011],series[2025])
 const amounts=f.factors.map(f=>f.usd_change)
 const stages=[f.start_gni_pc]
 for(const v of amounts)stages.push(stages.at(-1)!+v)
 const labels=['2011','실질성장','물가','해외소득','인구','환율','2025']
 const progress=(i:number)=>selected?1:ease((t-[123,124.2,125.9,127.6,129.3,131.5,135][i])/(i===5?2.8:1.15))
 const total=amounts.reduce((sum,v,i)=>sum+v*progress(i+1),f.start_gni_pc)
 // Floating columns start at the preceding subtotal. First and last columns use zero.
 const y=(n:number)=>n/76000*100+'%'
 return <><div className="reel-body">
   <div className="reel-data"><small>일본 · 1인당 GNI 변화 기여액</small><strong className="statistic">{money(total)}</strong><small>{t<131.5?'시작액 + 누적 기여액':'달러당 79.81엔 → 149.66엔'}</small></div>
   <div className="cascade">
    <div className="water-limit" style={{bottom:y(50000)}}>5만</div>
    {labels.map((label,i)=>{
      const delta=i===0?stages[0]:i===6?stages[5]:amounts[i-1]
      const a=i===0||i===6?0:stages[i-1], b=a+delta*progress(i)
      const color=delta<0?coral:i===0||i===6?gold:aqua
      const show=i===0||i===6?money: signed
      return <button key={label} style={{color,opacity:selected&&selected.key!==label?.46:1}} onClick={e=>{e.stopPropagation();select({key:label,detail:label+'　'+show(delta)})}}>
       <span style={{bottom:y(Math.min(a,b)),height:y(Math.abs(a-b)),background:color}}/>
       {i<6&&<em style={{bottom:y(b),opacity:progress(i)}}/>}
       <b style={{bottom:y(Math.max(a,b)),opacity:progress(i)}}>{show(delta*progress(i))}</b>
       <small>{label}</small>
      </button>
    })}
   </div>
  </div><Caption>{selected?.detail??(t<127.5?'생산과 물가가 오르고,':t<131.5?'해외소득과 인구 감소도 1인당 소득을 높였습니다.':t<135?'엔화 약세가 증가분을 모두 지웠습니다.':'14년 사이 1인당 1만 2,235달러가 줄었습니다.')}</Caption></>
}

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
   <input aria-label="2027년 연평균 환율" type="range" min="1250" max="1600" value={rate} step=".1" onChange={e=>select({fx:+e.currentTarget.value})}/>
   <small>조건부 추산 · 정부 공식 소득 전망 아님</small>
  </div>
 </div><Caption>{selected?'GNI는 최근 5년간 GDP와의 평균 격차를 적용했습니다.':stress?(t<260?'턱걸이로 들어선 5만 달러.':'환율이 10% 오르면 4만 5천 달러대로 내려갑니다.'):t<29?'정부 전망대로 경제가 성장하고,':t<32?'연평균 환율이 이만큼 낮아진다면,':'2027년, 처음 5만 달러를 넘을 수 있습니다.'}</Caption></>
}
export function Incomes({data,t}:Props){
 const {selected,select}=useContext(Inspector)
 const year=selected?.year??2025
 return <><div className="reel-body">
   <div className="reel-data"><small>1인당 명목 금액 · 미 달러</small><strong>{year}<i>년</i></strong><small style={{color:gold}}>━　국내 생산 GDP</small><small style={{color:aqua}}>━　주민 소득 GNI</small></div>
   <div className="income-pairs">
    {['KOR','JPN','IRL'].map((id,i)=>{
     const r=data.dataset.formula.countries[id].series[year]
     const gdp=r.gdp_lcu/r.fx_lcu_per_usd/r.pop,gni=r.gni_pc_usd
     const k=selected?1:ease((t-37-i*1.3)/1.7)
     const amount=gdp+(gni-gdp)*k
     return <button key={id} style={{opacity:selected?.key&&selected.key!==id?.46:1}} onClick={e=>{e.stopPropagation();select({key:id,year})}}>
       <span>{data.db.countries[id].name}</span>
       <div>{[gdp,amount].map((num,j)=><div key={j} style={{color:j?aqua:gold}}><i style={{width:num/1350+'%'}}/><b>{money(num)}</b></div>)}</div>
     </button>
    })}
    {selected&&<input type="range" min="2007" max="2025" value={year} onClick={e=>e.stopPropagation()} onChange={e=>select({...selected,year:+e.currentTarget.value})} aria-label="GDP와 GNI 비교 연도"/>}
   </div>
  </div><Caption>{selected?.key?data.db.countries[selected.key].name+'의 해외 순수취 본원소득은 GDP의 '+data.dataset.formula.countries[selected.key].series[year].nfi_pct_of_gdp.toFixed(2)+'%':t<40?'국내에서 만든 가치에 해외에서 순수하게 벌어온 소득을 더하면,':'거주자에게 돌아가는 국민소득이 됩니다.'}</Caption></>
}
