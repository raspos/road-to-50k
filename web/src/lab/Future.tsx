import { useMemo, useState } from "react";
import { fmtPct, fmtUsd } from "../math";
import { variables } from "../scenario";
import type { SimulatorConfig, SimulatorParams } from "../types";
import Chart, { colors } from "./Chart";
import { breakEvenFx, project, projectPaths, shockFx } from "./model";
import type { PathCountry, Shock } from "./model";

export default function Future({sim,korea,example}: {sim:SimulatorConfig; korea:PathCountry; example?:number}) {
  const options = useMemo(()=>projectPaths(sim),[sim]);
  const base = options[0], start = sim.base_year, end = sim.max_horizon_year;
  const [params, setParams] = useState<SimulatorParams>(base.params);
  const [shock,setShock] = useState<Shock>(example!=null);
  const [shockRate,setRate]=useState(example??shockFx);
  const [full,setFull] = useState(false);
  const selected = options.find(o=>(!shock||shockRate===shockFx)&&shock === o.timing && variables.every(v=>o.params[v.key]===params[v.key]));
  const timingLabel = shock === "early" ? (start+1)+"년" : "진입 이듬해";
  const result = project(sim,params,shock,shockRate);
  const {entry,exit,reentry,shockYear} = result;
  const entryValue = result.series.find(p=>p.year===entry)?.value;
  const threshold = entryValue == null ? null : breakEvenFx(params,entryValue,sim.target_gni_pc_usd);
  const last = full ? end : Math.min(start+15,end);
  const series = [...korea.series.filter(p=>p.year >= start-11 && p.year < start),...result.series.filter(p=>p.year<=last)];
  const reference = base.series.filter(p=>p.year<=last);
  const same = reference.every((p,i)=>p.value===result.series[i].value);
  const following = entry != null && entry+5<=end;
  const history = Object.values(sim.historical_benchmarks)[0];
  return <>
    <h1>한국, 5만 달러를 지키려면</h1>
    <p className="lab-lead">{start}년 실적 {fmtUsd(sim.base_values.gni_pc_usd)}를 기준으로 {end}년까지의 경로를 모의실험합니다.</p>
    <p className="lab-note"><strong>2026년 성장률 급등 미반영</strong> · 2025년 실적에서 출발한 모의실험으로, 2026년 반도체 호황에 따른 명목 성장률 급등과 정부 전망을 반영하지 않았습니다. 본편의 2027년 조건부 추산과 가정이 다릅니다.</p>
    {example!=null&&shock===true&&shockRate===example&&shockYear!=null&&<p className="lab-note">비교 사례에서 가져온 환율 상승률 {fmtPct(example,2)}를 진입 이듬해에만 적용합니다.</p>}
    <div className="lab-pair lab-cases">
      <div className="lab-switch" role="group" aria-label="시나리오">
        {options.map(o=><button key={o.id} aria-pressed={selected?.id===o.id} onClick={()=>{setRate(shockFx);setParams(o.params);setShock(o.timing)}}>{o.label}</button>)}
      </div>
      <button className="lab-link" aria-label="기준값으로 초기화" onClick={()=>{setRate(shockFx);setParams(base.params);setShock(false);setFull(false)}}><span>기준값으로 </span>초기화 ↺</button>
    </div>
    <div className="lab-layout lab-future">
      <div>
        <div className="lab-outcome" aria-live="polite" aria-atomic="true">
          <span><small>5만 달러 첫 진입</small><b>{entry ? entry+"년" : "미도달"}</b></span>
          <span><small>첫 이탈</small><b>{exit ? exit+"년" : (entry && entry<end ?"없음":"—")}</b></span>
          <span><small>다시 진입</small><b>{reentry ? reentry+"년" : (exit ? "미회복" : "—")}</b></span>
        </div>
        <div className="lab-row">
          <small>1인당 명목 GNI · 미 달러</small>
          <div className="lab-switch" role="group" aria-label="그래프 범위">
            {[false,true].map(all=><button key={String(all)} aria-pressed={all===full} onClick={()=>setFull(all)}>{all ? end : start+15}년까지</button>)}
          </div>
        </div>
        {shockYear!=null && <p className="lab-note">{shockYear}년 환율 {fmtPct(shockRate,2,true)} 적용 시 1인당 GNI {fmtUsd(result.series[shockYear-start].value)}</p>}
        <Chart key={last+":"+shock} tracks={[
          {label:selected?.label ?? "직접 설정",color:colors.gold,series},
          ...(same ? [] : [{label:"기준", color:colors.aqua,series:reference,forecast:true}]),
        ]} start={series[0].year} end={last} initial={shockYear!=null && shockYear<=last ? shockYear : start+10} projection={start}/>
        <p className="lab-note">실선은 실적, 점선은 가정에 따른 경로입니다.{entry && entry>last && " 전체 기간에서 진입을 확인할 수 있습니다."}</p>
        {entry && threshold!=null && entry<end &&
          <p className="lab-note">다른 조건이 같다면 {entry+1}년 환율 상승률이 약 <strong>{fmtPct(threshold,2)}</strong> 이하여야 5만 달러를 지킵니다.</p>}
      </div>
      <div className="lab-inputs">
        <div className="lab-input-title">
          <h2>{selected?.label ?? "직접 설정"} 시나리오</h2>
          <small>첫 진입 {entry ? entry+"년" : "미도달"}　{exit ? "첫 이탈 "+exit+"년" : start+10+"년 "+fmtUsd(result.series[10]?.value)}</small>
        </div>
        <p className="lab-note">해외소득은 GDP 대비 비중, 나머지는 연간 변동률입니다.</p>
        {variables.map(v=>{
          const digits = v.step<0.1 ? 2 : 1;
          const value = fmtPct(params[v.key],digits,true);
          return <label key={v.key}>
            <span>{v.label}<output>{value}</output></span>
            <input type="range" min={v.min} max={v.max} step={v.step} value={params[v.key]} aria-label={v.label} aria-valuetext={value}
              onChange={e=>setParams({...params,[v.key]:+e.target.value})}/>
            <small><span>{fmtPct(v.min,digits)}{v.slug==="fx" && " 강세"}</span>
              기준 {fmtPct(base.params[v.key],digits,true)}
              <span>{fmtPct(v.max,digits,true)}{v.slug==="fx" && " 약세"}</span>
            </small>
          </label>;
        })}
        <div className="lab-switch" role="group" aria-label="추가 환율 충격 시점">
          <button aria-pressed={!shock} onClick={()=>setShock(false)}>충격 없음</button>
          <button aria-pressed={shock==="early"} onClick={()=>setShock("early")}>{start+1}년</button>
          <button aria-pressed={shock===true} onClick={()=>setShock(true)}>진입 이듬해</button>
        </div>
        {shock&&<label><span>{timingLabel} 환율 상승률 <output>{fmtPct(shockRate,2)}</output></span><input aria-label={timingLabel+" 환율 상승률"} type="range" min={0} max={Math.max(45,Math.ceil(example??0))} step={0.01} value={shockRate} onChange={e=>setRate(+e.target.value)}/></label>}
        {shock && <p className="lab-note">{shockYear ? shockYear+"년만 +"+Number(shockRate.toFixed(2))+"%로 바꾼 뒤, 그 수준에서 기존 변동률을 적용합니다." : "진입 이듬해가 계산 범위에 없어 환율 충격을 적용하지 않았습니다."}</p>}
      </div>
    </div>
    <details>
      <summary>진입 이후 5년과 환율 조건</summary>
      {entry && threshold!=null && entry<end ?
        <p>첫 진입한 {entry}년의 소득은 {fmtUsd(entryValue)}입니다. {entry+1}년에 5만 달러를 지키려면 다른 조건이 같을 때 원·달러 환율 상승률이 약 {fmtPct(threshold,2)} 이하여야 합니다. 모의실험에서 적용한 상승률은 {fmtPct(shock===true ? shockRate : params.fx_change_pct,2,true)}입니다.</p> :
        <p>{end}년까지 진입 이듬해를 확인할 수 없습니다. 성장률을 높이거나 원·달러 환율 변동률을 낮춰 보세요.</p>}
      {entry && <p>{exit && exit <= entry+5 ? "첫 진입 후 5년 안에 이탈합니다." :
        following ? "첫 진입 직후 5년 연속으로 5만 달러 이상을 유지합니다." :
        "계산 기간이 짧아 진입 후 5년 연속 유지 여부는 알 수 없습니다."}</p>}
    </details>
    <details>
      <summary>계산식과 입력 범위</summary>
      <p>이 경로는 공식 전망이 아닙니다. 원·달러 환율이 오르면 원화 가치는 낮아집니다. 다른 나라의 사례를 적용할 때는 한국의 기준 경로에 해당 연도의 환산율 상승률만 반영합니다.</p>
      <p>{start}년 1인당 GNI {fmtUsd(sim.base_values.gni_pc_usd,2)}를 (1 + 해외 순수취 본원소득 비중 {fmtPct(sim.base_values.nfi_gdp_share_pct,2)})으로 나눠 출발점의 GDP를 구합니다.</p>
      <p>다음 해 1인당 달러 GDP = 전년 값 × (1 + 실질 성장률) × (1 + GDP 디플레이터 상승률) ÷ [(1 + 인구증감률) × (1 + 원·달러 환율 변동률)]. 여기에 (1 + 본원소득 비중)을 곱해 GNI를 구합니다. 각 비율은 100으로 나눠 대입합니다.</p>
      <p>{history.period}의 연평균 실질 GDP 성장률은 {fmtPct(history.real_gdp_growth_pct,2)}, GDP 디플레이터 상승률은 {fmtPct(history.deflator_growth_pct,2)}, 인구증감률은 {fmtPct(history.pop_growth_pct,2)}, 원·달러 환율 변동률은 {fmtPct(history.fx_change_pct,2)}입니다.</p>
      <p>입력 범위와 기준값은 기존 ROAD TO $50K의 비교 실험 설정입니다. 통계적 신뢰구간을 뜻하지 않습니다. 환율 충격은 {start+1}년, 진입 후 이탈은 5만 달러 진입 이듬해에만 원·달러 환율을 10% 올립니다.</p>
    </details>
    <details>
      <summary>연도별 조건부 계산표</summary>
      <div className="lab-scroll" tabIndex={0} role="region" aria-label="연도별 조건부 계산표"><table>
        <thead><tr><th>연도</th><th>선택 경로</th><th>기준 경로</th></tr></thead>
        <tbody>{result.series.map(({year,value},i)=><tr key={year}>
          <th scope="row">{year}{year===start && " 실적"}</th><td>{fmtUsd(value,2)}</td><td>{fmtUsd(base.series[i].value,2)}</td>
        </tr>)}</tbody>
      </table></div>
    </details>
  </>;
}
