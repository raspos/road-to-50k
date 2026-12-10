import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { fmtPct, fmtSignedUsd, fmtUsd, runSimulation } from "../math";
import type { ArticleDataset } from "../articleData";
import type { SimulatorParams } from "../types";
import "../sim.css";

interface Variable {
  key: keyof SimulatorParams;
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
}

const variables: Variable[] = [
  { key: "real_growth_pct", id: "sim-real-growth", label: "실질 경제성장률", min: -1, max: 5, step: 0.1 },
  { key: "fx_change_pct", id: "sim-fx-rate", label: "원·달러 환율 변동률", min: -4, max: 4, step: 0.1 },
  { key: "deflator_pct", id: "sim-defl", label: "GDP 디플레이터 상승률", min: -1, max: 5, step: 0.1 },
  { key: "pop_growth_pct", id: "sim-pop", label: "인구증감률", min: -1, max: 0.5, step: 0.05 },
  { key: "nfi_share_pct", id: "sim-nfi", label: "GDP 대비 해외 순수취 본원소득", min: -1, max: 5, step: 0.1 },
];

function simulate(config: ArticleDataset["simulator"], params: SimulatorParams) {
  return runSimulation(config.base_year, config.max_horizon_year, config.base_values.gni_pc_usd,
    config.base_values.nfi_gdp_share_pct, config.target_gni_pc_usd, params);
}

type Milestone = { year: number; actual: boolean; value: number; reference?: number };

function IncomeChart({ rows, target, baseYear }: { rows: Milestone[]; target: number; baseYear: number }) {
  const [selectedYear, setYear] = useState(baseYear + 10);
  const selected = rows.find((row) => row.year === selectedYear) ?? rows[rows.length - 1];
  const maximum = Math.ceil(Math.max(target, ...rows.flatMap((r) => [r.value, r.reference ?? 0])) / 10000) * 10000;
  const position = (value: number) => `${100 * value / maximum}%`;
  return (
    <figure className="income-figure" style={{ "--target-position": position(target) } as CSSProperties}>
      <figcaption>
        <h3>한국의 1인당 국민소득 경로</h3>
        <p>연도를 선택하면 해당 시점의 값을 확인할 수 있습니다.</p>
      </figcaption>
      <div className="income-chart-key"><span className="income-goal-key">목표 {fmtUsd(target)}</span><span className="income-base-key">기준 시나리오</span></div>
      {[true, false].map((actual) => (
        <div className={actual ? "income-observed" : "income-projected"} key={String(actual)}>
          <p className="income-row-group">{actual ? "실적" : "조건부 시뮬레이션"} <span>달러 / 명</span></p>
          {rows.filter((row) => row.actual === actual).map((row) => (
            <button type="button" key={row.year} className="income-row" aria-pressed={row.year === selected.year}
              aria-label={`${row.year} ${fmtUsd(row.value)} · ${actual ? "실적" : "조건부 시뮬레이션"}`}
              onClick={() => setYear(row.year)}>
              <span>{row.year}</span>
              <span className="income-bar-space" aria-hidden="true">
                <i className="income-bar" style={{ width: position(row.value) }} />
                {row.reference !== undefined && <i className="income-reference" style={{ left: position(row.reference) }} />}
              </span>
              <span>{fmtUsd(row.value)}</span>
            </button>
          ))}
        </div>
      ))}
      <p className="income-readout" aria-live="polite">
        <strong>{selected.year}년 {selected.actual ? "실적" : "선택 시나리오"} {fmtUsd(selected.value)}</strong>
        {selected.reference !== undefined && <span>기준 {fmtUsd(selected.reference)} · 차이 {fmtSignedUsd(selected.value - selected.reference)}</span>}
      </p>
      <p className="income-source">자료 World Bank WDI · 시장환율 기준 명목 1인당 GNI. {baseYear}년 이후 값은 선택한 가정을 적용한 계산 결과입니다.</p>
    </figure>
  );
}

export default function SimulatorSection({ data }: { data: ArticleDataset }) {
  const sim = data.simulator;
  const reference = sim.presets.find((p) => p.id === "baseline")!;
  const [params, setParams] = useState(reference.params);
  const preset = sim.presets.find((p) => variables.every(({ key }) => p.params[key] === params[key]));
  const selected = useMemo(() => simulate(sim, params), [sim, params]);
  const baseline = useMemo(() => simulate(sim, reference.params), [sim, reference]);
  const period = sim.base_year + 10;
  const projected = new Map(selected.path.map((p) => [p.year, p.gni_pc_usd]));
  const referencePath = new Map(baseline.path.map((p) => [p.year, p.gni_pc_usd]));
  const history = new Map(data.race.countries.KOR.series_1980_2025.map((p) => [p.year, p.gni_pc]));
  const milestones: Milestone[] = [];
  for (const delta of [-10, -5, 0, 3, 5, 8, 10, 15]) {
    const year = sim.base_year + delta;
    const value = delta > 0 ? projected.get(year) : history.get(year);
    if (value !== undefined) milestones.push({ year, value, actual: delta <= 0, reference: delta > 0 ? referencePath.get(year) : undefined });
  }
  const difference = selected.reached_year !== null && baseline.reached_year !== null
    ? selected.reached_year - baseline.reached_year : null;
  const comparison = difference === null ? `기준 시나리오 ${baseline.reached_year ?? "미도달"}${baseline.reached_year ? "년 도달" : ""}`
    : difference === 0 ? "기준 시나리오와 같은 해"
    : `기준보다 ${Math.abs(difference)}년 ${difference < 0 ? "빠름" : "늦음"}`;
  function renderVariable(v: Variable) {
    const digits = v.step < 0.1 ? 2 : 1;
    return (
      <div className="income-variable" key={v.key}>
        <div className="income-variable-head">
          <label htmlFor={v.id}>{v.label}</label>
          <output htmlFor={v.id}>{fmtPct(params[v.key], digits, true)}</output>
        </div>
        <input type="range" id={v.id} min={v.min} max={v.max} step={v.step} value={params[v.key]}
          aria-valuetext={fmtPct(params[v.key], digits, true)} aria-describedby={v.id + "-scale"}
          onChange={(event) => setParams({ ...params, [v.key]: Number(event.currentTarget.value) })} />
        <div className="income-range-scale" id={v.id + "-scale"}>
          <span>{fmtPct(v.min, digits)}{v.key === "fx_change_pct" && " 강세"}</span>
          <span>기준 {fmtPct(reference.params[v.key], digits, true)}</span>
          <span>{fmtPct(v.max, digits, true)}{v.key === "fx_change_pct" && " 약세"}</span>
        </div>
      </div>
    );
  }
  return (
    <section className="ed-section" id="simulator" aria-labelledby="sim-title">
      <div className="ed-sec-head"><div>
        <span className="ed-sec-kicker">05 · SIMULATOR</span>
        <h2 className="ed-sec-title" id="sim-title">대한민국, 언제 5만 달러에 도달할까?</h2>
      </div></div>
      <p className="income-intro">{sim.base_year}년 1인당 국민소득 {fmtUsd(sim.base_values.gni_pc_usd)}에서 출발해, 앞으로의 성장률과 환율을 바꾸며 목표 도달 시점을 살펴보세요.</p>
      <div className="income-result" aria-live="polite" aria-atomic="true">
        <div><span>{preset?.label_ko ?? "직접 설정"} 시나리오 · 목표 도달 시점</span>
          <strong className={selected.reached_year === null ? "income-unreached" : ""}>{selected.reached_year ?? "미도달"}{selected.reached_year !== null && <small>년</small>}</strong>
        </div>
        <div><span>{sim.base_year}년부터 걸리는 기간</span>
          <b>{selected.years_needed === null ? `${sim.max_horizon_year}년까지 미도달` : `${selected.years_needed}년`}</b>
          <span>{comparison}</span>
        </div>
        <div><span>{period}년 조건부 국민소득</span><b>{fmtUsd(projected.get(period))}</b>
          {projected.has(period) && referencePath.has(period) && <span>기준 대비 {fmtSignedUsd(projected.get(period)! - referencePath.get(period)!)}</span>}
        </div>
      </div>
      <div className="income-layout">
        <div className="income-controls">
          <h3>시나리오 설정</h3>
          <div className="income-presets" role="group" aria-label="시나리오">
            {sim.presets.map((p) => <button type="button" key={p.id} aria-pressed={p.id === preset?.id}
              onClick={() => setParams(p.params)}>{p.label_ko}</button>)}
          </div>
          <p className="income-annual">연평균 변동률</p>
          {variables.slice(0, 2).map(renderVariable)}
          <details className="income-disclosure">
            <summary>물가 · 인구 · 해외 본원소득 설정</summary>
            {variables.slice(2).map(renderVariable)}
          </details>
          <button type="button" className="income-reset" onClick={() => setParams(reference.params)}>기준값으로 초기화</button>
          <details className="income-disclosure income-method">
            <summary>가정과 계산 방법</summary>
            <p>{sim.base_year}년의 1인당 명목 GDP를 시작값으로 놓습니다. 매년 실질 GDP 성장과 물가 상승을 곱해 반영하고, 인구와 원·달러 환율 변화를 분모에 적용합니다. 원·달러 환율이 오르면 달러로 환산한 소득은 줄어듭니다.</p>
            <p>각 연도의 1인당 GDP에 해외 순수취 본원소득 비중을 반영해 1인당 GNI를 계산합니다. 다섯 가정은 일정하게 유지하며, {sim.max_horizon_year}년까지 처음 {fmtUsd(sim.target_gni_pc_usd)}에 도달하는 해를 표시합니다.</p>
          </details>
        </div>
        <IncomeChart rows={milestones} target={sim.target_gni_pc_usd} baseYear={sim.base_year} />
      </div>
    </section>
  );
}
