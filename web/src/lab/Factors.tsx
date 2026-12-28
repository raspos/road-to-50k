import { useState } from "react";
import type { FormulaCountry } from "../types";
import { decomposeGniChange, fmtPct, fmtSignedUsd, fmtUsd } from "../math";
import CountryPicker from "./CountryPicker";
import type { PathCountry } from "./model";

const labels = {
  real_gdp:"실질 GDP", deflator:"GDP 디플레이터", nfi:"해외 순수취 본원소득", pop:"인구", fx:"달러 환산율",
};

export default function Factors({list, countries, selected, choose}: {
  list:PathCountry[];
  countries:Record<string,FormulaCountry>;
  selected:string;
  choose:(code:string)=>void;
}) {
  const country = countries[selected], name = list.find(c=>c.iso3===selected)!;
  const years = country.available_years;
  const latest = years.at(-1)!;
  const peak = name.peakYear;
  const startYear = peak != null && peak < latest && years.includes(peak) ? peak : years[Math.max(0,years.length-6)];
  const [[start,end], setPeriod] = useState(
    selected==="JPN" && years.includes(2011) && years.includes(2025) ? [2011,2025] :
    selected==="KOR" && years.includes(2021) && years.includes(2022) ? [2021,2022] :
    selected==="IRL" && years.includes(2015) && years.includes(2016) ? [2015,2016] :
    [startYear,latest]);
  const base = country.series[start], final = country.series[end];
  const result = decomposeGniChange(base,final);
  const bars = result.factors;
  const max = Math.max(...bars.map(f=>Math.abs(f.usd_change)), 1);
  const fixedFx = result.end_gni_pc * final.fx_lcu_per_usd / base.fx_lcu_per_usd;
  const periods = selected === "JPN" ? [[2011,2013],[2011,2024],[2011,2025]] :
    selected === "KOR" ? [[2014,2021],[2021,2022],[2021,latest]] :
    selected === "IRL" ? [[2008,2009],[2014,2015],[2015,2016],[2016,latest]] :
    [[years[0],latest],[years[Math.max(0,years.length-11)],latest],[startYear,latest]];
  const pctFx = (final.fx_lcu_per_usd/base.fx_lcu_per_usd - 1) * 100;
  const fx = (value:number) => value.toLocaleString("ko-KR",{maximumSignificantDigits:6});
  return <>
    <h1>무엇이 소득을 바꿨을까</h1>
    <p className="lab-lead">두 해의 1인당 명목 GNI 차이를 다섯 요인의 기여액으로 나눴습니다.</p>
    <div className="lab-pair">
      <div className="lab-period">
        <CountryPicker list={list} selected={name} label="분해 국가" choose={choose}/>
        <select value={start} aria-label="시작 연도" onChange={e=>setPeriod([+e.target.value,end])}>
          {years.filter(y=>y<end).map(y=><option key={y} value={y}>{y}년</option>)}
        </select><span>–</span>
        <select value={end} aria-label="종료 연도" onChange={e=>setPeriod([start,+e.target.value])}>
          {years.filter(y=>y>start).map(y=><option key={y} value={y}>{y}년</option>)}
        </select>
      </div>
      <div className="lab-switch" role="group" aria-label="기간 바로 선택">
        {periods.filter(([a,b],i)=>a<b && years.includes(a) && years.includes(b) && periods.findIndex(([x,y])=>x===a && y===b)===i)
          .map(([a,b])=><button key={a+"-"+b} aria-pressed={a===start && b===end} onClick={()=>setPeriod([a,b])}>{a}–{b}</button>)}
      </div>
    </div>
    <div className="lab-layout">
      <div>
        <p className="lab-note">1인당 명목 GNI 변화 · 미 달러</p>
        <div className="lab-total" aria-live="polite">
          <strong>{fmtSignedUsd(result.actual_diff_usd)}</strong>
          <span>{fmtUsd(result.start_gni_pc)} → {fmtUsd(result.end_gni_pc)}</span>
        </div>
        <table className="lab-bars">
          <thead><tr><th>요인</th><th><span>감소</span>증가</th><th>기여액</th></tr></thead>
          <tbody>{bars.map(f=>
            <tr key={f.key}>
              <th scope="row">{labels[f.key]}</th>
              <td aria-hidden><div>
                <i className={f.usd_change < 0 ? "lab-loss" : "lab-gain"} style={{width:Math.abs(f.usd_change)/max*49+"%"}}/>
              </div></td>
              <td>{fmtSignedUsd(f.usd_change)}</td>
            </tr>)}</tbody>
        </table>
        <p className="lab-note">각 기여액은 달러 단위로 반올림했습니다.</p>
      </div>
      <div className="lab-insight">
        <h2>{start}년 환율을 적용하면</h2>
        <p>{end}년 {name.name}의 1인당 GNI는 <strong>{fmtUsd(fixedFx)}</strong>로, 실제와의 차이는 {fmtSignedUsd(fixedFx-result.end_gni_pc)}입니다.</p>
        <details>
          <summary>환산율 변동과 계산 조건</summary>
          <p>1달러당 자국통화는 {start}년 {fx(base.fx_lcu_per_usd)}에서 {end}년 {fx(final.fx_lcu_per_usd)}로 {fmtPct(pctFx,2,true)} 변했습니다.</p>
          <p>{end}년의 자국통화 소득을 그대로 두고 환산율만 바꿨습니다. 다섯 요인을 동시에 고려한 표의 환산율 기여액과 다를 수 있습니다.</p>
        </details>
      </div>
    </div>
    <details>
      <summary>산식과 기여율 검산</summary>
      <p>자료가 갖춰진 {list.length}개 국가·경제권에서 두 해를 비교할 수 있습니다. 기여액은 회계적으로 나눈 값으로 인과관계를 뜻하지 않습니다. 각 항목을 반올림한 합계와 순변화는 다를 수 있습니다.</p>
      <p>1인당 명목 GNI = 실질 GDP × (GDP 디플레이터 ÷ 100) × (명목 GNI ÷ 명목 GDP) ÷ (인구 × 달러 환산율)</p>
      <p>두 소득의 로그평균에 각 항의 로그 변화량을 곱합니다. 분모 항에는 음의 부호를 붙입니다. 기여율은 기여액을 순변화로 나눕니다. 순변화가 1센트 미만이면 생략합니다.</p>
      <table>
        <thead><tr><th>요인</th><th>기여액</th><th>기여율</th></tr></thead>
        <tbody>{bars.map(f=><tr key={f.key}><th scope="row">{labels[f.key]}</th><td>{fmtSignedUsd(f.usd_change,2)}</td><td>{fmtPct(f.share_of_change_pct,2,true)}</td></tr>)}</tbody>
      </table>
      <p>순변화 {fmtSignedUsd(result.actual_diff_usd,2)} · 기여액 합계 {fmtSignedUsd(result.sum_factors_usd,2)} · 반올림 전 잔차 {result.residual_usd.toExponential(2)}달러</p>
    </details>
  </>;
}
