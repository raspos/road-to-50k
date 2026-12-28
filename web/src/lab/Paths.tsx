import { useState } from "react";
import { fmtPct, fmtUsd } from "../math";
import Chart, { colors } from "./Chart";
import CountryPicker, { groups } from "./CountryPicker";
import { alignSeries } from "./model";
import type { PathCountry } from "./model";

const when = (v: number | null) => v == null ? "—" : v + "년";
const hit = (v: number | null, left: boolean) => when(v) + (left && v != null ? "*" : "");
const years = (entries: number[]) => entries.length ? entries.join(" · ") : "—";
function elapsed(c:PathCountry, from:number|null, to:number|null) {
  if (from == null || to == null) return "—";
  const count = c.series.filter(p=>p.year >= from-1 && p.year<=to).length;
  return count===to-from+2 ? when(to-from) : "—";
}
function after(c:PathCountry, milestone:30|50, offset:number) {
  const origin = milestone===30 ? c.first30 : c.first50;
  return origin==null ? "—" : fmtUsd(c.series.find(p=>p.year===origin+offset)?.value);
}
const rows = (milestone:30|50): [string, (c: PathCountry) => string][] => [
  ["경로 유형", c=>groups[c.type]],
  ["최근 관측", c=>c.latestYear ? when(c.latestYear) + " " + fmtUsd(c.latest) : "미관측"],
  ["첫 1만 달러", c=>hit(c.first10,c.first10!=null && !c.series.some(p=>p.year===c.first10!-1))],
  ["첫 2만 달러", c=>hit(c.first20,c.first20!=null && !c.series.some(p=>p.year===c.first20!-1))],
  ["첫 3만 달러", c=>hit(c.first30, c.left30)],
  ["첫 5만 달러", c=>hit(c.first50, c.left50)],
  ["1만 → 2만", c=>elapsed(c,c.first10,c.first20)],
  ["2만 → 3만", c=>elapsed(c,c.first20,c.first30)],
  ["3만 → 5만", c=>when(c.years30to50)],
  [milestone/10+"만 5년 뒤", c=>after(c,milestone,5)],
  ["10년 뒤", c=>after(c,milestone,10)],
  ["15년 뒤", c=>after(c,milestone,15)],
  ["이탈 연도", c=>years(c.exits)],
  ["재진입 연도", c=>years(c.returns)],
  ["회복 소요", c=>c.recoveryYears.map(n=>n == null ? "회복 미확인" : when(n)).join(" · ") || "—"],
  ["최고 소득", c=>c.peakYear ? when(c.peakYear) + " " + fmtUsd(c.peak) : "—"],
  ["5만 이후 최대 하락", c=>fmtPct(c.drawdownPct,1)],
  ["고점 → 저점", c=>c.drawdownFrom != null && c.drawdownTo != null ? c.drawdownFrom+" → "+c.drawdownTo : "—"],
];

export default function Paths({list, eligible, chooseFactors, comparison='JPN'}: {comparison?:string; list:PathCountry[]; eligible:PathCountry[]; chooseFactors:(iso:string)=>void}) {
  const [[first, second], setPair] = useState(["KOR",comparison]);
  const [axis, setAxis] = useState<0|30|50>(0);
  const aligned = axis!==0, milestone = axis || 50;
  const pair = [first,second].map(id=>list.find(c=>c.iso3===id)!);
  const palette = second === "KOR" ? [colors.aqua, colors.gold] : [colors.gold, colors.aqua];
  const tracks = pair.map((c,i)=>({
    label:c.name, color:palette[i], series:alignSeries(c, aligned, milestone),
    origin:(axis===30 ? c.first30 : c.first50) ?? undefined,
  }));
  const visible = tracks.filter(t=>t.series.length > 0);
  const allTimes = tracks.flatMap(t=>t.series.map(p=>p.year));
  const start = Math.min(...allTimes), end = Math.max(...allTimes);
  const shared = tracks[0].series.filter(p=>tracks[1].series.some(q=>q.year===p.year));
  const initial = shared.at(-1)?.year ?? end;
  const metrics = rows(milestone);
  const keyRows = new Set(["첫 3만 달러","첫 5만 달러","3만 → 5만","최근 관측"]);
  const renderRows = (primary:boolean) => metrics.filter(([k])=>keyRows.has(k)===primary).map(([k,fn])=>
    <tr key={k}><th scope="row">{k}</th>{pair.map(c=><td key={c.iso3}>{fn(c)}</td>)}</tr>);
  function change(id:string,i:number) {
    if (id === pair[1-i].iso3) setPair([second,first]);
    else setPair(i===0 ? [id,second] : [first,id]);
  }
  return <>
    <h1>어느 나라가 먼저 도착했을까</h1>
    <p className="lab-lead">관측된 {list.filter(c=>c.series.length).length}곳 중 {list.filter(c=>c.first50!=null).length}곳이 5만 달러에 도달했고, 그중 {list.filter(c=>c.exits.length>0).length}곳은 다시 선 아래로 내려갔습니다.</p>
    <div className="lab-pair">
      <div className="lab-two">{pair.map((c,i)=>
        <CountryPicker key={i} list={list} label={i?"비교 국가":"첫 국가"} selected={c} color={palette[i]} choose={id=>change(id,i)} />)}</div>
      <div className="lab-switch" role="group" aria-label="시간축">
        <button aria-pressed={!aligned} onClick={()=>setAxis(0)}>실제 연도</button>
        <button aria-pressed={axis===30} onClick={()=>setAxis(30)}>3만 기준</button>
        <button aria-pressed={axis===50} onClick={()=>setAxis(50)}>5만 기준</button>
      </div>
    </div>
    <div className="lab-layout">
      <div>
        <p className="lab-note">1인당 명목 GNI · 미 달러{aligned && " · 첫 "+milestone/10+"만 달러 관측 연도를 0년으로 정렬"}</p>
        {visible.length ? <Chart key={first+second+axis} tracks={tracks} start={start} end={end} initial={initial} aligned={aligned}/> :
          <p className="lab-empty" role="status">표시할 관측값이 없습니다. 국가나 시간축을 바꿔 보세요.</p>}
        {pair.filter((_,i)=>!tracks[i].series.length).map(c=>
          <p key={c.iso3} className="lab-warn">{c.name} · {c.type==="missing" ? "관측값이 없습니다." : milestone/10+"만 달러 진입 기록이 없어 정렬할 수 없습니다."}</p>)}
        <div className="lab-links" role="group" aria-label="대표 국가 조합">
          <button onClick={()=>{setPair(["KOR","JPN"]);setAxis(0)}}>한국과 일본</button>
          <button onClick={()=>{setPair(["KOR","USA"]);setAxis(30)}}>한국과 미국의 3만 달러 이후</button>
          <button onClick={()=>{setPair(["JPN","CAN"]);setAxis(50)}}>일본과 캐나다의 진입 이후</button>
          <button onClick={()=>{setPair(["USA","FIN"]);setAxis(50)}}>미국과 핀란드의 진입 이후</button>
        </div>
        <p className="lab-note">선이 끊긴 구간은 관측값이 없습니다.</p>
        <details>
          <summary>연도별 소득 전체 보기</summary>
          <div className="lab-scroll" tabIndex={0} role="region" aria-label="연도별 관측값">
            <table><thead><tr><th>연도</th>{pair.map(c=><th scope="col" key={c.iso3}>{c.name}</th>)}</tr></thead>
              <tbody>{Array.from(new Set(pair.flatMap(c=>c.series.map(p=>p.year)))).sort((a,b)=>a-b).map(year=>
                <tr key={year}><th scope="row">{year}</th>
                {pair.map(c=><td key={c.iso3}>{fmtUsd(c.series.find(p=>p.year===year)?.value,2)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </details>
      </div>
      <div>
        <table className="lab-metrics">
          <thead><tr><th>관측 기록</th>{pair.map((c,i)=>
            <th scope="col" key={c.iso3} style={{color:palette[i]}}>{c.name}</th>)}</tr></thead>
          <tbody>{renderRows(true)}</tbody>
        </table>
        <p className="lab-note">* 직전 해 자료가 없어 실제 진입은 더 이를 수 있습니다. —는 미관측 또는 계산 불가입니다.</p>
        <div className="lab-links">{pair.map(c=> eligible.includes(c) &&
          <button key={c.iso3} onClick={()=>chooseFactors(c.iso3)}>{c.name} 소득 분해 →</button>)}</div>
        <details>
          <summary>소득 이정표와 이탈·회복 기록</summary>
          <table className="lab-metrics">
            <thead><tr><th>관측 기록</th>{pair.map((c,i)=>
              <th scope="col" key={c.iso3} style={{color:palette[i]}}>{c.name}</th>)}</tr></thead>
            <tbody>{renderRows(false)}</tbody>
          </table>
        </details>
      </div>
    </div>
  </>;
}
