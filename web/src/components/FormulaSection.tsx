import { useEffect, useState } from "react";
import { decomposeGniChange, describeGniChange, fmtPct, fmtSignedUsd, fmtUsd } from "../math";
import type { ArticleDataset } from "../articleData";
import "./race-formula.css";

interface AnalysisPeriod { start: number; end: number; label: string }
const koreanEpisodes: AnalysisPeriod[] = [
  { start: 1996, end: 1998, label: "외환위기 전후" },
  { start: 2007, end: 2009, label: "글로벌 금융위기" },
  { start: 2019, end: 2021, label: "코로나19 충격과 회복" },
  { start: 2021, end: 2022, label: "물가 상승과 강달러" },
];
const sourceSeries = [
  ["실질 GDP · 불변 자국통화", "NY.GDP.MKTP.KN"],
  ["명목 GDP · 당해 자국통화", "NY.GDP.MKTP.CN"],
  ["명목 GNI · 당해 자국통화", "NY.GNP.MKTP.CN"],
  ["명목 GNI · 당해 미 달러", "NY.GNP.MKTP.CD"],
  ["총인구 · 명", "SP.POP.TOTL"],
  ["공식 연평균 환율 · 자국통화/달러", "PA.NUS.FCRF"],
];

function formatResidual(value: number) {
  if (Math.abs(value) < 1e-8) return "절댓값 0.00000001달러 미만";
  if (Math.abs(value) < 0.01) return `${value < 0 ? "−" : "+"}${Math.abs(value).toExponential(2)}달러`;
  return fmtSignedUsd(value, 2);
}

function initialPeriod(years: number[], milestone?: number | null): [number, number] {
  const end = years[years.length - 1];
  const start = milestone && end > milestone && years.includes(milestone) ? milestone : years[Math.max(0, years.length - 12)];
  return [start, end];
}

export default function FormulaSection({ data }: { data: ArticleDataset }) {
  const peers = data.default_peers.map((iso) => data.formula.countries[iso]).filter(Boolean);
  const [iso, setIso] = useState("KOR");
  const country = data.formula.countries[iso];
  const [period, setPeriod] = useState<[number, number]>(() =>
    initialPeriod(country.available_years, data.race.countries.KOR.first_reached.k30));
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("country") && !params.has("from") && !params.has("to")) return;
    const code = params.get("country") || "KOR";
    if (!data.default_peers.includes(code) || !data.formula.countries[code]) return;
    const years = data.formula.countries[code].available_years;
    const from = Number(params.get("from"));
    const to = Number(params.get("to"));
    setIso(code);
    setPeriod(from < to && years.includes(from) && years.includes(to)
      ? [from, to] : initialPeriod(years, data.race.countries[code]?.first_reached.k30));
  }, [data]);
  const [start, end] = period;
  const d = decomposeGniChange(country.series[start], country.series[end]);
  const rows = [
    ...d.factors.map((factor) => ({ id: factor.key, label: factor.label_ko, value: factor.usd_change })),
    { id: "total", label: "순변화", value: d.actual_diff_usd },
  ];
  const max = Math.max(1, ...rows.map((row) => Math.abs(row.value)));
  const years = country.available_years;
  const milestone = data.race.countries[iso]?.first_reached;
  const availablePeriods: AnalysisPeriod[] = [];
  function addPeriod(label: string, from: number | null | undefined, to: number | null | undefined) {
    if (from && to && from < to && years.includes(from) && years.includes(to)
      && !availablePeriods.some((p) => p.start === from && p.end === to)) availablePeriods.push({ label, start: from, end: to });
  }
  addPeriod("3만 달러 도달 이후", milestone?.k30, country.max_year);
  if (iso === "KOR") for (const p of koreanEpisodes) addPeriod(p.label, p.start, p.end);
  addPeriod("1만 → 2만 달러", milestone?.k10, milestone?.k20);
  addPeriod("2만 → 3만 달러", milestone?.k20, milestone?.k30);
  addPeriod("전체 기간", years[0], country.max_year);

  function selectCountry(next: string) {
    setPeriod(initialPeriod(data.formula.countries[next].available_years, data.race.countries[next]?.first_reached.k30));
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
            {!availablePeriods.some((p) => p.start === start && p.end === end) && <option value={`${start}-${end}`}>{start}–{end}</option>}
            {availablePeriods.map((p) => <option key={`${p.start}-${p.end}`} value={`${p.start}-${p.end}`}>{p.label} · {p.start}–{p.end}</option>)}
          </select>
        </label>
        <fieldset className="formula-periods"><legend>비교 기간</legend>
          {availablePeriods.map((p) => <button className="ed-btn" key={`${p.start}-${p.end}`} aria-pressed={p.start === start && p.end === end}
            onClick={() => setPeriod([p.start, p.end])}>{p.label}<small>{p.start}–{p.end}</small></button>)}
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
        <p className="formula-narrative" aria-live="polite">{describeGniChange(d)}</p>
        <p className="econ-source">자료 · 세계은행 WDI, {data.metadata.processed_at.slice(0, 10)} 가공. 각 금액은 달러 단위로 반올림했다.</p>
      </figure>
    </div>
    <details className="ed-drawer formula-method">
      <summary>기여율·잔차와 원자료 보기</summary>
      <div className="ed-drawer-content">
        <p>1인당 명목 GNI(미 달러) = 실질 GDP × (GDP 디플레이터 지수 ÷ 100) × (명목 GNI ÷ 명목 GDP) ÷ (총인구 × 달러 환산율). 실질 GDP는 각국 기준년의 불변 자국통화로 측정한다. 디플레이터는 자국통화 명목 GDP를 실질 GDP로 나눈 비율이다.</p>
        <p>달러 환산율은 WDI의 자국통화 GNI를 달러 GNI로 나눠 얻는다. {start}년 {country.series[start].fx_lcu_per_usd.toLocaleString("ko-KR", {maximumSignificantDigits: 6})}에서 {end}년 {country.series[end].fx_lcu_per_usd.toLocaleString("ko-KR", {maximumSignificantDigits: 6})} 자국통화/달러로 변했다. 세계은행의 공식 연평균 시장환율과 차이가 날 수 있다.</p>
        <p>시작 소득 y₀와 종료 소득 y₁의 로그평균 (y₁ − y₀) ÷ (ln y₁ − ln y₀)에 요인별 로그 변화율을 곱했다. 두 소득이 같으면 로그평균은 y₀다. 분모에 놓인 인구와 환산율에는 음의 부호를 적용한다. 이 회계적 분해는 관측된 변화를 나눠 보여주며, 각 요인의 인과 효과를 추정하지 않는다.</p>
        <table className="formula-audit"><caption>반올림 전 금액으로 계산한 기여율</caption><thead><tr><th scope="col">요인</th><th scope="col">기여액</th><th scope="col">기여율</th></tr></thead><tbody>
          {d.factors.map((f) => <tr key={f.key}><th scope="row">{f.label_ko}</th><td>{fmtSignedUsd(f.usd_change, 2)}</td><td>{fmtPct(f.share_of_change_pct, 1, true)}</td></tr>)}
        </tbody></table>
        <p>기여율은 기여액을 부호가 있는 실제 순변화로 나눈 값이다. 소득이 감소한 기간에는 감소에 기여한 요인의 기여율이 양수다. 반대 방향 요인이 상쇄하면 100%를 넘을 수 있다. 순변화의 절댓값이 1센트 미만이면 기여율을 표시하지 않는다.</p>
        <p><strong>검산 잔차 {formatResidual(d.residual_usd)}</strong> · 실제 변화 {fmtSignedUsd(d.actual_diff_usd, 2)}에서 다섯 기여액 합계 {fmtSignedUsd(d.sum_factors_usd, 2)}를 뺀 값이다. 계산기마다 차이가 나는 미세한 오차는 같은 범위로 표시한다.</p>
        <ul className="formula-sources">{sourceSeries.map(([label, code]) => <li key={code}><a href={`https://data.worldbank.org/indicator/${code}`}>{label}</a></li>)}</ul>
      </div>
    </details>
    <a className="continue-link" href="#simulator">다음 장 <span>시뮬레이터 →</span></a>
  </section>;
}
