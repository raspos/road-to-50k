import {useState} from 'react'
import Chart, {colors} from '../lab/Chart'
import {fmtUsd} from '../math'
import type {Library} from './program'

export default function Peers({data,compare}:{data:Library,compare:(iso:string)=>void}){
  const {peers,entered,db:{meta}}=data
  const [iso,choose]=useState('JPN')
  const [year,seek]=useState(meta.endYear)
  const current=entered.find(c=>c.iso3===iso)!
  const fallen=entered.filter(c=>c.exits.length)
  const held=entered.filter(c=>!c.exits.length)
  const entry=current.first50!
  const start=Math.max(entry-3,meta.startYear)
  const series=current.series.filter(p=>p.year>=start)
  const low=series.filter(p=>p.year>entry).reduce((a,b)=>a.value<=b.value?a:b)
  const events:[string,number|undefined][]=[['첫 진입',entry]]
  if(current.exits.length)events.push(['첫 이탈',current.exits[0]])
  events.push(['진입 후 최저',low.year])
  if(current.exits.length)events.push(['재진입',current.returns[0]])
  events.push(['최근',meta.endYear])
  const since=current.returns.at(-1)??entry
  const streak=current.exits.length>current.returns.length?0:meta.endYear-since+1
  const color=current.exits.length?colors.coral:colors.aqua

  return <>
    <h1>5만 달러를 넘은 {entered.length}개국 중 {fallen.length}개국이 이탈했다</h1>
    <p className="lab-note">비교국 {peers.length}개국 · {meta.startYear}~{meta.endYear}년</p>
    <div className="lab-layout">
      <div>
        <div className="lab-row">
          <select aria-label="5만 달러 도달 국가" value={iso}
            onChange={e=>{choose(e.target.value);seek(meta.endYear)}}>
            {[fallen,held].map((countries,i)=>
              <optgroup key={i} label={(i?'이탈 없음':'이탈 경험')+' · '+countries.length+'개국'}>
                {countries.map(c=><option value={c.iso3} key={c.iso3}>{c.name}</option>)}
              </optgroup>)}
          </select>
          <small>1인당 명목 GNI · 미 달러</small>
        </div>
        <Chart tracks={[{label:current.name,series,color}]} start={start} end={meta.endYear}
          initial={year} onTime={seek}/>
      </div>
      <div>
        <h3>{current.name} · {streak?streak+'년 연속 5만 달러 이상':meta.endYear+'년까지 미회복'}</h3>
        <table aria-label={current.name+'의 진입과 회복'}>
          <tbody>{events.map(([label,date])=>
            <tr key={label}>
              <th scope="row">{label}</th>
              {date==null?<td colSpan={2}>미회복</td>:<>
                <td><button className="lab-link" aria-label={label+' '+date+'년 보기'}
                  aria-pressed={date===year} onClick={()=>seek(date)}>{date}년</button></td>
                <td style={date===year?{color}:undefined}>{fmtUsd(series.find(p=>p.year===date)?.value)}</td>
              </>}
            </tr>)}</tbody>
        </table>
        <button className="lab-link" onClick={()=>compare(iso)}>한국과 비교하기 →</button>
        <details>
          <summary>비교국 {peers.length}개국과 집계 기준</summary>
          <p className="lab-note">{meta.startYear}~{meta.endYear}년 기존 비교국 중
            {' '}{peers.filter(c=>!c.first50).map(c=>c.name).join('·')}는 5만 달러에 닿지 못했다.
            첫 진입 다음 해부터 최저점을 찾았다. 영국은 2024년에 진입해 관측 기간이 짧다.</p>
          <p className="lab-note">세계은행의 <a href="https://data.worldbank.org/indicator/NY.GNP.MKTP.CD">명목 GNI</a>를
            {' '}<a href="https://data.worldbank.org/indicator/SP.POP.TOTL">총인구</a>로 나눴다.
            전체 {meta.observed}개 경제권에서는 {meta.entered}곳이 진입했고 {meta.exited}곳이 이탈했다.</p>
          <a href="./edition/cohort.md">국가별 기록과 검증 방법</a>
        </details>
      </div>
    </div>
  </>
}
