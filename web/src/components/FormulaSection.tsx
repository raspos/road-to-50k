import { useState } from "react";
import { decomposeGniChange, fmtSignedUsd, fmtUsd } from "../math";
import type { ArticleDataset } from "../articleData";
import "./race-formula.css";

const periods = [[2014, 2025], [2005, 2014], [1994, 2005], [1980, 2025]];

function initialPeriod(years: number[]): [number, number] {
  const end = years[years.length - 1];
  const start = end > 2014 && years.includes(2014) ? 2014 : years[Math.max(0, years.length - 12)];
  return [start, end];
}

export default function FormulaSection({ data }: { data: ArticleDataset }) {
  const peers = data.default_peers.map((iso) => data.formula.countries[iso]).filter(Boolean);
  const [iso, setIso] = useState("KOR");
  const country = data.formula.countries[iso];
  const [period, setPeriod] = useState(() => initialPeriod(country.available_years));
  const [start, end] = period;
  const d = decomposeGniChange(country.series[start], country.series[end]);
  const rows = [
    ...d.factors.map((factor) => ({ id: factor.key, label: factor.label_ko, value: factor.usd_change })),
    { id: "total", label: "순변화", value: d.actual_diff_usd },
  ];
  const max = Math.max(1, ...rows.map((row) => Math.abs(row.value)));
  const availablePeriods = periods.filter(([s, e]) => country.available_years.includes(s) && country.available_years.includes(e));

  function selectCountry(next: string) {
    setPeriod(initialPeriod(data.formula.countries[next].available_years));
    setIso(next);
  }

  return <section className="ed-section" id="formula" aria-labelledby="formula-title">
    <div className="ed-sec-head"><div>
      <span className="ed-sec-kicker">04 · THE FORMULA</span>
      <h2 id="formula-title" className="ed-sec-title">부유해지는 공식</h2>
      <p className="econ-chapter-intro">같은 기간에 경제가 성장해도 달러로 본 국민소득은 다르게 움직인다. 성장과 물가, 환율은 각각 얼마나 기여했을까?</p>
    </div></div>
    <div className="formula-layout">
      <div className="formula-controls">
        <label className="formula-country" htmlFor="formula-country">분석할 국가
          <select id="formula-country" className="ed-select" value={iso} onChange={(e) => selectCountry(e.target.value)}>
            {peers.map((c) => <option key={c.iso3} value={c.iso3}>{c.name_ko} ({c.iso3})</option>)}
          </select>
        </label>
        <label className="formula-mobile-period">비교 기간
          <select className="ed-select" value={`${start}-${end}`} onChange={(e) => {
            const [s, end] = e.target.value.split("-").map(Number);
            setPeriod([s, end]);
          }}>
            {!availablePeriods.some(([s, e]) => s === start && e === end) && <option value={`${start}-${end}`}>{start}–{end}</option>}
            {availablePeriods.map(([s, e]) => <option key={s} value={`${s}-${e}`}>{s}–{e}</option>)}
          </select>
        </label>
        <fieldset className="formula-periods"><legend>비교 기간</legend>
          {availablePeriods.map(([s, e]) => <button className="ed-btn" key={s} aria-pressed={s === start && e === end}
            onClick={() => setPeriod([s, e])}>{s}–{e}</button>)}
        </fieldset>
        <details className="formula-custom"><summary>연도 직접 설정</summary><div className="formula-custom-years">
          <label>시작 연도<select className="ed-select" value={start} onChange={(e) => setPeriod([Number(e.target.value), end])}>
            {country.available_years.filter((y) => y < end).map((y) => <option key={y}>{y}</option>)}
          </select></label>
          <label>종료 연도<select className="ed-select" value={end} onChange={(e) => setPeriod([start, Number(e.target.value)])}>
            {country.available_years.filter((y) => y > start).map((y) => <option key={y}>{y}</option>)}
          </select></label>
        </div></details>
      </div>
      <figure className="econ-figure formula-figure">
        <figcaption><span className="econ-figure-time">{country.name_ko} · {start}–{end}년 실적</span>
          <h3>1인당 소득의 순변화 <strong>{fmtSignedUsd(Math.round(d.actual_diff_usd))}</strong></h3>
          <p>{start}년 {fmtUsd(d.start_gni_pc)}에서 {end}년 {fmtUsd(d.end_gni_pc)}로 변한 금액을 다섯 요인으로 나눴다.</p>
        </figcaption>
        <table className="factor-bars">
          <caption className="econ-sr">{country.name_ko} {start}–{end}년 1인당 GNI 변화의 요인별 기여액</caption>
          <thead><tr><th scope="col">요인</th><th scope="col"><span className="factor-axis"><span>감소</span><span>증가</span></span></th><th scope="col">미 달러</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={row.id} className={row.id === "total" ? "factor-total" : ""}>
            <th scope="row">{row.label}</th>
            <td className="factor-plot" aria-hidden="true"><i className={row.value < 0 ? "factor-negative" : "factor-positive"}
              style={{width: `${48 * Math.abs(row.value) / max}%`}} /></td>
            <td className="factor-amount">{fmtSignedUsd(Math.round(row.value))}</td>
          </tr>)}</tbody>
        </table>
        <p className="econ-source">자료 · 세계은행 WDI. 로그평균 디비지아지수(LMDI) 분해. 표시값은 달러 단위로 반올림했다.</p>
      </figure>
    </div>
    <details className="ed-drawer formula-method">
      <summary>산식 및 방법론 보기</summary>
      <div className="ed-drawer-content">
        <p>1인당 명목 GNI(미 달러) = 실질 GDP(자국통화) × GDP 디플레이터 × (명목 GNI ÷ 명목 GDP) ÷ (총인구 × 연평균 시장환율).</p>
        <p>시작값을 y₀, 종료값을 y₁로 두고 각 요인의 로그 변화율에 로그평균 (y₁ − y₀) ÷ (ln y₁ − ln y₀)를 곱했다. 반올림하기 전 다섯 요인 기여액의 합은 실제 소득 변화량 {fmtSignedUsd(d.actual_diff_usd, 2)}와 일치한다.</p>
      </div>
    </details>
    <a className="continue-link" href="#simulator">다음 장 <span>시뮬레이터 →</span></a>
  </section>;
}
