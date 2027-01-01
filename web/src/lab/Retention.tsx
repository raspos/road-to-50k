import { useEffect, useState } from "react";
import { fmtPct, fmtUsd } from "../math";
import "./retention.css";

type Measures = {
  realPcPct: number | null;
  deflatorPct: number | null;
  nfiDeltaPp: number | null;
  localPcPct: number | null;
  fxPct: number | null;
};
type Cumulative = Measures & { entryGapPct:number; incomePct:number };
type Country = Cumulative & {
  iso3:string; name:string; kept:boolean; start:number; end:number; entry:number; final:number;
  firstExit:number | null; left50:boolean;
  worst: Measures & { year:number; before:number; after:number; changePct:number; cushionPct:number };
};
type WindowData = {
  meta:{years:number;total:number;kept:number;exited:number;aboveAtEnd:number};
  groups:{kept:Cumulative;exited:Cumulative};
  countries:Record<string,Country>;
};
type Report = WindowData & { extra: Record<string,WindowData> };
type Props = { initial?:string; onTry:(rate:number)=>void };
const metrics: [keyof Measures,string][] = [
  ["realPcPct","1인당 실질 GDP"],["deflatorPct","GDP 디플레이터"],["nfiDeltaPp","해외 순수취 본원소득 비중"],
  ["localPcPct","자국통화 GNI"],["fxPct","달러 환산율"],
];
const signed = (n:number | null) => n == null ? "—" : fmtPct(Math.abs(n)<.005 ? 0 : n,2,true);
const interval = (c:Country, yearly:boolean) => yearly ? (c.worst.year-1)+"–"+c.worst.year : c.start+"–"+c.end;

function Change({country:c, max}:{country:Country;max:number}) {
  const {before,after,changePct,cushionPct,year} = c.worst;
  const pos = (x:number) => x/max*100+"%";
  return <div className="ret-track">
    <div className="ret-name">
      <b>{c.name}</b><span>{interval(c,true)}년</span>
      <strong>{signed(changePct)}</strong>
    </div>
    <div className="ret-axis" aria-hidden="true">
      <i className="ret-limit" style={{left:pos(50000)}}/>
      <i className="ret-stroke" style={{left:pos(Math.min(before,after)),width:pos(Math.abs(after-before))}}/>
      <i className="ret-dot" style={{left:pos(before)}}/>
      <i className="ret-dot ret-end" style={{left:pos(after)}}/>
    </div>
    <p>{fmtUsd(before)} → <b>{fmtUsd(after)}</b>　{year}년 {after>=50000?"기준선 이상":"기준선 미만"}</p>
    <small>{cushionPct<0 ? "직전 해에 이미 5만 달러 미만이었습니다." :
      "5만 달러를 지킬 수 있던 최대 하락률 "+fmtPct(cushionPct,2)}</small>
  </div>;
}

function Explore({data,initial,onTry}:Props & {data:Report}) {
  const [years,setYears] = useState(initial && !data.countries[initial] && data.extra["5"].countries[initial] ? 5 : 10);
  const [codes,setCodes] = useState([initial || "IRL",!initial||initial==="IRL" ? "NOR" : "IRL"]);
  const [view,setView] = useState<"year"|"total"|"median">("year");
  const report = years===10 ? data : data.extra[years];
  const {meta,countries,groups} = report;
  const list = Object.values(countries).sort((a,b)=>a.name.localeCompare(b.name,"ko"));
  const primary = countries[codes[0]] ?? countries.IRL;
  const secondary = countries[codes[1]] && codes[1]!==primary.iso3 ?
    countries[codes[1]] : primary.iso3==="IRL" ? countries.NOR : countries.IRL;
  const pair = [primary,secondary];
  const max = Math.ceil(Math.max(60000,...pair.flatMap(c=>[c.worst.before,c.worst.after]))/10000)*10000;
  const annual = view==="year", median = view==="median";
  const rows = median ? [groups.kept,groups.exited] : pair;
  const trial = pair.filter(c=>(c.worst.fxPct ?? 0)>=.005);
  function select(group:number, code:string) {
    const next = pair.map(c=>c.iso3);
    if (next[1-group]===code) next.reverse();
    else next[group] = code;
    setCodes(next);
  }
  return <div className="retention">
    <h1>5만 달러를 지킨 나라들</h1>
    <p className="lab-lead" aria-live="polite">첫 진입 후 {years}년간 매년 관측된 {meta.total}곳 중 <b>{meta.kept}곳</b>이 줄곧 5만 달러를 지켰고, 복귀한 곳을 포함하면 {years}년 뒤에는 {meta.aboveAtEnd}곳이었습니다.</p>
    <div className="lab-pair">
      <div className="lab-two">
        {pair.map((item,i)=>
          <select key={i} aria-label={i===0 ? "첫 비교 경제권":"둘째 비교 경제권"} value={item.iso3}
            onChange={e=>select(i,e.target.value)}>
            {[true,false].map(kept=><optgroup key={String(kept)} label={kept ? years+"년간 무이탈":"이탈 경험"}>
              {list.filter(c=>c.kept===kept).map(c=><option key={c.iso3} value={c.iso3}>{c.name}{c.left50?"*":""}</option>)}
            </optgroup>)}
          </select>)}
      </div>
      <div className="lab-switch" role="group" aria-label="진입 후 관측 기간">
        {[5,10,15].map(n=><button key={n} aria-pressed={years===n} onClick={()=>setYears(n)}>진입 후 {n}년</button>)}
      </div>
    </div>
    {pair.some((c,i)=>c.iso3!==codes[i]) && <p className="lab-warn" role="status">선택한 기간의 관측이 부족한 경제권은 비교 가능한 다른 사례로 바꿨습니다.</p>}
    <div className="lab-layout">
      <div>
        <h2>연간 소득 등락률이 가장 낮았던 해</h2>
        <p className="lab-note">1인당 명목 GNI · 미 달러 · 전년 대비</p>
        <div className="ret-legend"><span>○ 전년</span><span>● 해당 연도</span><span>┊ 5만 달러</span></div>
        {pair.map(c=><Change key={c.iso3} country={c} max={max}/>)}
        <div className="ret-ticks" aria-hidden="true"><span>0</span><b style={{left:50000/max*100+"%"}}>5만</b><span>{max/10000}만 달러</span></div>
        <div className="lab-insight">
          <h2>한국도 같은 환율 변화를 겪는다면</h2>
          <p className="lab-note">2026년 성장률 급등을 반영하지 않은 한국의 장기 모의실험에서 진입 이듬해의 환율 상승률만 바꿉니다.</p>
          <div className="lab-links">{trial.map(c=>
            <button key={c.iso3} onClick={()=>onTry(c.worst.fxPct!)}>{c.name} {c.worst.year}년 {signed(c.worst.fxPct)} 적용 →</button>)}</div>
          {trial.length<2 && <small>환산율이 상승한 사례만 선택할 수 있습니다.</small>}
        </div>
      </div>
      <div>
        <h2>기준선과의 거리</h2>
        <table className="lab-metrics">
          <thead><tr><th>1인당 GNI</th>{pair.map(c=><th scope="col" key={c.iso3}>{c.name}{c.left50?"*":""}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">첫 5만 달러</th>{pair.map(c=><td key={c.iso3}>{c.start}년 {fmtUsd(c.entry)}</td>)}</tr>
            <tr><th scope="row">첫 이탈</th>{pair.map(c=><td key={c.iso3}>{c.kept?"기간 내 없음":c.firstExit+"년"}</td>)}</tr>
            <tr><th scope="row">{years}년 뒤</th>{pair.map(c=><td key={c.iso3}>{c.end}년 {fmtUsd(c.final)}</td>)}</tr>
          </tbody>
        </table>
        <p className="lab-note">첫 진입은 첫 관측 기준입니다. *는 앞선 자료가 없어 실제 진입이 더 이를 수 있습니다.</p>
        <details>
          <summary>소득·환율 변화와 집단 중앙값</summary>
          <div className="lab-switch" role="group" aria-label="비교 지표 기간">
            <button aria-pressed={annual} onClick={()=>setView("year")}>최저 등락률 해</button>
            <button aria-pressed={view==="total"} onClick={()=>setView("total")}>{years}년 누적</button>
            <button aria-pressed={median} onClick={()=>setView("median")}>집단 중앙값</button>
          </div>
          <table className="lab-metrics">
            <thead><tr><th>변화</th>{median?<><th scope="col">무이탈 {meta.kept}곳</th><th scope="col">이탈 {meta.exited}곳</th></> :
              pair.map(c=><th key={c.iso3} scope="col">{c.name}<br/><small>{interval(c,annual)}</small></th>)}</tr></thead>
            <tbody>
              {!annual && <tr><th scope="row">진입 초과율</th>{rows.map((c,i)=><td key={i}>{signed(c.entryGapPct)}</td>)}</tr>}
              {metrics.map(([key,name])=><tr key={key}><th scope="row">{name}</th>
                {rows.map((c,i)=>{
                  const n=annual ? pair[i].worst[key] : c[key];
                  return <td key={i}>{signed(n)}{key==="nfiDeltaPp" && n!=null && "p"}</td>;
                })}</tr>)}
              <tr><th scope="row">달러 GNI</th>{rows.map((c,i)=><td key={i}>{signed(annual ? pair[i].worst.changePct : c.incomePct)}</td>)}</tr>
            </tbody>
          </table>
          <p className="lab-note">{median && "각 집단의 "+years+"년 누적 변화 중앙값입니다. "}GNI는 1인당 명목 기준입니다. 환산율은 달러당 자국통화, 본원소득은 GDP 대비 비중의 변화입니다. —는 미관측입니다.</p>
        </details>
      </div>
    </div>
    <details>
      <summary>비교 범위와 계산 방법</summary>
      <p>세계은행 WDI에서 첫 5만 달러 관측부터 선택한 기간까지 매년 소득이 확인된 경제권을 비교합니다. 기간에 따라 표본이 달라집니다. 각국의 연간 등락률이 가장 낮은 해와 처음 이탈한 해는 다를 수 있습니다. 15년을 모두 관측한 18곳만 고정하면 5년간 8곳, 10년간 6곳, 15년간 5곳이 한 번도 이탈하지 않았습니다. 카타르는 10년을 지킨 뒤 2020년에 이탈했습니다.</p>
      <p>진입 초과율은 진입 소득이 5만 달러를 몇 퍼센트 웃돌았는지 보여줍니다. 한 해에 감당할 수 있는 하락률은 (직전 소득 − 5만 달러) ÷ 직전 소득입니다. 두 계산의 분모가 다릅니다.</p>
      <p>자국통화 GNI를 달러 GNI로 나눈 환산율이 높아지면 같은 자국통화 소득의 달러 가치는 줄어듭니다. 표는 항목별 변동을 보여줍니다. 집단 중앙값의 차이만으로 특정 요인이 소득 유지를 결정했다고 판단할 수 없습니다.</p>
      <a href="./edition/retention.json" download>유지 기간별 비교 자료 내려받기 (JSON)</a>
    </details>
  </div>;
}

export default function Retention(props:Props) {
  const [data,setData] = useState<Report>();
  const [failed,setFailed] = useState(false);
  const [retry,setRetry] = useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch("./edition/retention.json",{signal:controller.signal}).then(response=>{
      if(!response.ok) throw Error();
      return response.json();
    }).then((source:Report)=>{
      if(!source.countries?.IRL || !source.extra?.[5] || !source.extra?.[15]) throw Error();
      setData(source);
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[retry]);
  if(failed) return <p role="alert">유지 자료를 읽지 못했습니다. <button className="lab-link" onClick={()=>{setFailed(false); setRetry(retry+1)}}>다시 불러오기</button></p>;
  return data ? <Explore data={data} {...props}/> : <p role="status">유지 기록을 불러오는 중…</p>;
}
