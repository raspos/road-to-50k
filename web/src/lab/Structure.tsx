import { useEffect, useState } from "react";
import type { PointerEvent } from "react";
import "./structure.css";

type Value = number | null;
type Group = "kept" | "exited" | "korea";
type Economy = {
  iso3:string; name:string; group:Group;
  values:Record<string,Value>; annual:Record<string,Value[]>;
};
type Metric = {
  key:string; label:string; unit:string; description:string; source:string;
  kept:Value; exited:Value; korea:Value; keptN:number; exitedN:number;
};
type Report = {
  meta:{start:number;end:number;years:number;kept:number;exited:number;cohortYears:number};
  metrics:Metric[]; countries:Record<string,Economy>;
};
const labels = {kept:"무이탈",exited:"이탈 경험",korea:"별도 비교"};
const groups = ["kept","exited"] as const;
const indicators:Record<string,string> = {
  "NY.GDP.MKTP.KD.ZG":"실질 GDP 성장률",
  "SL.GDP.PCAP.EM.KD":"취업자당 GDP · 2021년 불변 PPP",
  "NY.GNP.MKTP.CD":"명목 GNI · 당해 미 달러",
  "SP.POP.TOTL":"총인구",
  "NV.IND.MANF.ZS":"제조업 부가가치 비중",
  "NV.SRV.TOTL.ZS":"서비스업 부가가치 비중",
  "GB.XPD.RSDV.GD.ZS":"연구개발 지출 비중",
  "SP.POP.1564.TO":"15–64세 인구",
  "NY.GNP.MKTP.CN":"명목 GNI · 자국통화",
  "NY.GDP.MKTP.CN":"명목 GDP · 자국통화",
  "NE.EXP.GNFS.ZS":"상품·서비스 수출 비중",
};
const has = (v:Value): v is number => Number.isFinite(v);
const format = (value:Value,unit:string,digits=unit==="국제달러" ? 0 : 2) => {
  if (!has(value)) return "—";
  const rounded = Math.abs(value)<0.5*10**-digits ? 0 : value;
  return rounded.toLocaleString("ko-KR",{minimumFractionDigits:digits,maximumFractionDigits:digits})+unit;
};
const rawUnit = (m:Metric) => m.key==="fxVolatility" ? "%" : m.unit;
function scale(values:Value[]) {
  const observed = values.filter(has);
  const min = Math.min(0,...observed);
  const max = Math.max(0,...observed);
  const span = max-min || 1;
  return { min, max:min+span, position:(n:number)=>(n-min)/span*100 };
}

function Comparison({report,metric,peer}:{report:Report;metric:Metric;peer:Economy}) {
  const list=Object.values(report.countries);
  const {key,unit}=metric;
  const axis=scale(list.map(c=>c.values[key]));
  const rows=[
    {label:"한국",value:metric.korea,sub:"별도 비교",tone:"korea",members:[]},
    ...groups.map(g=>({
      label:labels[g],value:metric[g],tone:g,
      sub:"중앙값 · "+(g==="kept"?metric.keptN:metric.exitedN)+"/"+report.meta[g]+"곳",
      members:list.filter(c=>c.group===g).map(c=>c.values[key]).filter(has),
    })),
    {label:peer.name,value:peer.values[key],sub:labels[peer.group],tone:"peer",members:[]},
  ];
  return <div className="st-comparison">
    <div aria-live="polite" aria-atomic="true">
      {rows.map(row=><div className={"st-item st-"+row.tone} key={row.tone}>
        <div><b>{row.label}</b><small>{row.sub}</small>
          <strong>{format(row.value,unit)}</strong></div>
        <div className="st-track" aria-hidden="true">
          <i className="st-zero" style={{left:axis.position(0)+"%"}}/>
          {row.members.map((n,i)=><i key={i} className="st-mark" style={{left:axis.position(n)+"%"}}/>)}
          {has(row.value) && <i className="st-focus" style={{left:axis.position(row.value)+"%"}}/>}
        </div>
      </div>)}
    </div>
    <div className="st-ticks"><span>{format(axis.min,unit)}</span><span>{format(axis.max,unit)}</span></div>
    <p className="lab-note">작은 점은 개별 경제권, 큰 점은 집단 중앙값과 두 나라의 값입니다. 같은 값은 겹칩니다.</p>
  </div>;
}

function Annual({report,metric,peer}:{report:Report;metric:Metric;peer:Economy}) {
  const {meta,countries}=report;
  const [index,setIndex]=useState(meta.years-1);
  const {key}=metric;
  const unit=rawUnit(metric);
  const tracks=[countries.KOR,peer].map(c=>({name:c.name,values:c.annual[key]}));
  const axis=scale(tracks.flatMap(t=>t.values));
  const x=(i:number)=>i/(meta.years-1)*300, y=(n:number)=>100-axis.position(n);
  function move(e:PointerEvent<SVGSVGElement>) {
    if (e.type==="pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    if (e.pointerType!=="mouse" && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect=e.currentTarget.getBoundingClientRect();
    const ix=Math.round((e.clientX-rect.left)/rect.width*(meta.years-1));
    setIndex(Math.max(0, Math.min(meta.years-1,ix)));
  }
  const info=(meta.start+index)+"년 "+tracks.map(t=>t.name+" "+format(t.values[index],unit)).join(", ");
  return <div className="st-annual">
    <h3>해마다 어떻게 달라졌나</h3>
    <p className="lab-note">{key==="fxVolatility" ? "달러 환산율의 연간 변동률(%)입니다. 변동성(%p)은 이 값들의 표준편차입니다." :
      metric.label+" · "+meta.start+"–"+meta.end+"년"}</p>
    <div className="st-legend">
      <b>{meta.start+index}년</b>
      {tracks.map((track,i)=><span className={i ? "st-peer":"st-korea"} key={i}>
        <small>{track.name}</small><strong>{format(track.values[index],unit)}</strong>
      </span>)}
    </div>
    <div className="st-year-chart">
      <small>{format(axis.max,unit)}</small>
      <svg viewBox="0 0 300 100" preserveAspectRatio="none" width="100%" height="150"
        role="img" aria-label={info} onPointerMove={move} onPointerDown={move}>
        {[0,50,100].map(n=><path d={"M0 "+n+" H300"} key={n} stroke="var(--line)"/>)}
        <line x1="0" x2="300" y1={y(0)} y2={y(0)} stroke="#82909c" strokeDasharray="3 4"/>
        <line x1={x(index)} x2={x(index)} y1="0" y2="100" stroke="#c4cbd7" opacity=".65"/>
        {tracks.map((track,i)=><g key={i} className={i ? "st-peer":"st-korea"}>
          <path stroke="var(--tone)" strokeWidth="2" fill="none" strokeLinejoin="round"
            strokeDasharray={i ? "5 3":undefined}
            d={track.values.map((n,j)=>has(n)?((j>0 && has(track.values[j-1]))?"L":"M")+x(j)+" "+y(n):"").join(" ")}/>
          {track.values.map((n,j)=>has(n) && <circle key={j} fill="var(--tone)" cx={x(j)} cy={y(n)} r={j===index?3.2:1.7}
            stroke="var(--ink)" strokeWidth={j===index?1.5:0}/>)}
        </g>)}
      </svg>
      <div className="st-ticks"><span>{format(axis.min,unit)}</span><span>{meta.start}–{meta.end}년</span></div>
    </div>
    <div className="lab-cursor">
      <button aria-label="비교 연도 한 해 전" disabled={index===0} onClick={()=>setIndex(index-1)}>←</button>
      <input type="range" min={0} max={meta.years-1} aria-label="구조 지표 비교 연도" value={index}
        aria-valuetext={info} onChange={e=>setIndex(+e.target.value)}/>
      <button aria-label="비교 연도 한 해 후" disabled={index===meta.years-1} onClick={()=>setIndex(index+1)}>→</button>
    </div>
    {!has(peer.values[key]) && <p className="lab-warn">{peer.name} · {meta.years}년 중 {peer.annual[key].filter(has).length}개 연도만 관측돼 집단 중앙값에서 제외했습니다.</p>}
    <details><summary>연도별 수치 확인</summary>
      <table><thead><tr><th>연도</th>{tracks.map(t=><th key={t.name} scope="col">{t.name}</th>)}</tr></thead>
        <tbody>{Array.from({length:meta.years},(_,i)=>
          <tr key={i}><th scope="row">{meta.start+i}</th>{tracks.map(t=><td key={t.name}>{format(t.values[i],unit,2)}</td>)}</tr>)}</tbody>
      </table>
    </details>
  </div>;
}

function Dashboard({report}:{report:Report}) {
  const {metrics,countries,meta}=report;
  const [key,setKey]=useState("nfi");
  const [selected,select]=useState("IRL");
  const metric=metrics.find(m=>m.key===key) ?? metrics[0];
  const peer=countries[selected];
  const list=Object.values(countries).sort((a,b)=>a.name.localeCompare(b.name,"ko"));
  const ordered=groups.flatMap(group=>list.filter(c=>c.group===group));
  return <>
    <p className="lab-lead">첫 진입 뒤 {meta.cohortYears}년간 5만 달러를 지킨 {meta.kept}곳과 이탈을 겪은 {meta.exited}곳을 한국과 비교합니다.</p>
    <div className="st-controls">
      <label>비교 지표
        <select value={key} onChange={e=>setKey(e.target.value)}>
          {metrics.map(m=><option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
      </label>
      <label>한국과 비교할 경제권
        <select value={selected} onChange={e=>select(e.target.value)}>
          {groups.map(group=><optgroup key={group} label={labels[group]}>
            {ordered.filter(c=>c.group===group).map(c=><option key={c.iso3} value={c.iso3}>{c.name}</option>)}
          </optgroup>)}
        </select>
      </label>
    </div>
    <div className="st-grid">
      <Annual report={report} peer={peer} metric={metric}/>
      <div>
        <h3>{meta.start}–{meta.end}년 {key==="fxVolatility" ? "변동성" : "평균"}</h3>
        <p className="lab-note">{metric.description}</p>
        <table className="lab-metrics">
          <thead><tr><th scope="col">비교 대상</th><th scope="col">{metric.label}</th></tr></thead>
          <tbody>
            <tr><th scope="row">한국</th><td>{format(metric.korea,metric.unit)}</td></tr>
            <tr><th scope="row">{peer.name}</th><td>{format(peer.values[key],metric.unit)}</td></tr>
            {groups.map(group=><tr key={group}><th scope="row">{labels[group]}</th>
              <td>{format(metric[group],metric.unit)} <small>중앙값 · {group==="kept"?metric.keptN:metric.exitedN}곳</small></td></tr>)}
          </tbody>
        </table>
        <details>
          <summary>경제권별 분포와 집단 중앙값</summary>
          <Comparison report={report} peer={peer} metric={metric}/>
        </details>
      </div>
    </div>
    <details><summary>전체 {metrics.length}개 지표 비교표</summary>
      <p>{meta.start}–{meta.end}년 기준입니다. 집단은 지표별 중앙값이며 괄호에는 실제 표본 수를 적었습니다. 취업자당 GDP는 구매력평가 기준 국제달러입니다.</p>
      <table className="st-verify"><thead><tr><th>지표</th><th scope="col">무이탈</th><th scope="col">이탈 경험</th><th scope="col">한국</th></tr></thead>
        <tbody>{metrics.map(m=>
          <tr key={m.key} className={key===m.key?"st-current":undefined}>
            <th scope="row">{m.label}</th>
            <td>{format(m.kept,m.unit)}<small>({m.keptN}곳)</small></td>
            <td>{format(m.exited,m.unit)}<small>({m.exitedN}곳)</small></td>
            <td>{format(m.korea,m.unit)}</td>
          </tr>)}</tbody>
      </table>
    </details>
    <details><summary>표본 검증표 · {metric.label}</summary>
      <p>한국은 두 집단에 포함하지 않고 따로 비교합니다. {meta.years}개 연도 값이 전부 있는 경제권만 지표별 계산에 포함합니다. —는 계산에 필요한 자료가 부족하다는 뜻입니다.</p>
      <table className="st-verify"><thead><tr><th>경제권</th><th scope="col">분류</th><th scope="col">관측 연수</th><th scope="col">{metric.key==="fxVolatility"?"표준편차":"평균"}</th></tr></thead>
        <tbody>{[countries.KOR,...ordered].map(c=>
          <tr key={c.iso3} className={c.iso3===selected?"st-current":undefined}>
            <th scope="row">{c.name}</th><td>{labels[c.group]}</td>
            <td>{c.annual[metric.key].filter(has).length}/{meta.years}</td><td>{format(c.values[metric.key],metric.unit,2)}</td>
          </tr>)}</tbody>
      </table>
    </details>
    <details><summary>산식과 원자료 · {metric.label}</summary>
      <p>{metric.description}.</p>
      <p>지표별로 각 경제권의 연간 값을 산술평균하고, 그 결과를 집단 안에서 크기순으로 정렬해 중앙값을 구했습니다. 달러 환산율 변동성만 산술평균 대신 모집단 표준편차를 썼습니다. 전년 대비 변동률은 가장 이른 비교 연도의 직전 해도 사용합니다.</p>
      <p>생산성 비교에는 취업자 수 기준 GDP를 사용했습니다. 노동시간당 생산성과 다릅니다. 집단 분류를 결정한 기간과 지표를 비교하는 기간이 다를 수 있습니다. 소수의 경제권에서 관측된 차이만으로 소득 유지의 원인을 가릴 수 없습니다.</p>
      <h3>세계은행 세계개발지표</h3>
      {metric.source.split(" / ").map(code=><a className="st-source" key={code}
        href={"https://data.worldbank.org/indicator/"+code} target="_blank" rel="noopener noreferrer">{indicators[code] ?? code} · {code} ↗</a>)}
      <a className="st-source" href="./edition/structure.json" download>원자료 가공 결과 내려받기 (JSON)</a>
    </details>
  </>;
}

export default function Structure() {
  const [report,setReport]=useState<Report>();
  const [error,setError]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const request=new AbortController();
    fetch("./edition/structure.json",{signal:request.signal}).then(response=>{
      if(!response.ok) throw Error();
      return response.json();
    }).then((data:Report)=>{
      if (!data.metrics?.length || !data.countries?.KOR || !data.countries.IRL) throw Error();
      setReport(data);
    }).catch(()=>{ if(!request.signal.aborted) setError(true) });
    return ()=>request.abort();
  },[attempt]);
  return <section className="st-structure" aria-label="소득 유지와 경제 구조">
    <h2>같은 10년, 다른 경제 구조</h2>
    {error ? <p role="alert">지표를 불러오지 못했습니다. <button className="lab-link" onClick={()=>{setError(false); retry(attempt+1)}}>다시 불러오기</button></p> :
      report ? <Dashboard report={report}/> : <p role="status">경제 구조 자료를 불러오는 중…</p>}
  </section>;
}
