import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { fmtPct, fmtSignedUsd, fmtUsd, validSimulationBase, validSimulationParams } from "../math";
import type { ArticleDataset } from "../articleData";
import { defaultView, readView, scenarioPresets, scenarioUrl, simulate, timeDifference, variables } from "../scenario";
import type { Mode, ModelView, Variable } from "../scenario";
import { InversePanel, MatrixPanel } from "./SimulatorModes";
import { ScenarioShare } from "./ScenarioShare";
import { FilmScenario } from "./FilmScenario";
import { filmDefault, filmUrl, readFilm } from "../filmScenario";
import type { FilmControls } from "../filmScenario";
import "../sim.css";

const modes: [Mode, string][] = [["forward", "도달 시점"], ["reverse", "목표 조건 역산"], ["matrix", "성장률 × 환율"]];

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
  const config = data.simulator;
  const complete = config && validSimulationBase(config.base_year, config.max_horizon_year,
    config.base_values?.gni_pc_usd, config.base_values?.nfi_gdp_share_pct, config.target_gni_pc_usd) &&
    ["baseline", "low", "high"].every(id => config.presets?.some(p => p.id === id && validSimulationParams(p.params) &&
      variables.every(v => p.params[v.key] >= v.min && p.params[v.key] <= v.max)));
  if (!complete) return <section className="ed-section" id="simulator" aria-labelledby="sim-title">
    <h2 id="sim-title" className="ed-sec-title">국민소득 시뮬레이터</h2>
    <p>기준 소득 또는 시나리오 입력 자료를 확인할 수 없어 계산 결과를 표시할 수 없습니다.</p>
  </section>;
  return <Simulator data={data} />;
}

function Simulator({ data }: { data: ArticleDataset }) {
  const sim = data.simulator;
  const reference = sim.presets.find((p) => p.id === "baseline")!;
  const [view, setView] = useState(() => defaultView(sim));
  const [film, setFilm] = useState(true);
  const [filmValues, setFilmValues] = useState(filmDefault);
  useEffect(() => {
    const restore = () => {
      const search = window.location.search;
      const q = new URLSearchParams(search);
      const mode = q.get("mode");
      setFilm(mode === "film" || (!mode && !variables.some(v => q.has(v.slug))));
      setFilmValues(readFilm(search));
      setView(readView(search, sim));
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [sim]);
  const { params } = view;
  const presets = useMemo(() => scenarioPresets(sim), [sim]);
  const preset = presets.find((p) => variables.every(({ key }) => p.params[key] === params[key]));
  function change(next: ModelView) {
    setFilm(false);
    setView(next);
    window.history.replaceState(window.history.state, "", scenarioUrl(window.location.href, next, false));
  }
  function changeFilm(next: FilmControls) {
    setFilm(true);
    setFilmValues(next);
    window.history.replaceState(window.history.state, "", filmUrl(window.location.href, next, false));
  }
  const observedFx = data.formula.countries.KOR.series[String(sim.base_year)]?.fx_official;
  const baseFx = observedFx != null && Number.isFinite(observedFx) && observedFx > 0 ? observedFx : null;
  const selected = useMemo(() => simulate(sim, params), [sim, params]);
  const baseline = useMemo(() => simulate(sim, reference.params), [sim, reference]);
  const period = Math.min(sim.max_horizon_year, sim.base_year + 10);
  const projected = new Map(selected.path.map((p) => [p.year, p.gni_pc_usd]));
  const referencePath = new Map(baseline.path.map((p) => [p.year, p.gni_pc_usd]));
  const history = new Map(data.race.countries.KOR.series_1980_2025.map((p) => [p.year, p.gni_pc]));
  const milestones: Milestone[] = [];
  for (const delta of [-10, -5, 0, 3, 5, 8, 10, 15]) {
    const year = sim.base_year + delta;
    const value = delta > 0 ? projected.get(year) : history.get(year);
    if (value !== undefined) milestones.push({ year, value, actual: delta <= 0, reference: delta > 0 ? referencePath.get(year) : undefined });
  }
  const comparison = timeDifference(selected.reached_year, baseline.reached_year, sim.max_horizon_year);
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
          onChange={(event) => change({ ...view, params: { ...params, [v.key]: Number(event.currentTarget.value) } })} />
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
      <p className="income-intro">본편은 2027년의 환율을 바꿔 본다. 중기 기준은 {sim.base_year}년 세계은행 실적에서 출발해 매년 같은 성장률과 환율을 가정한다. 그 경로에서 처음 5만 달러에 닿는 해는 {baseline.reached_year}년이다. <a href="#income-sources" onClick={() => document.getElementById("income-sources")?.setAttribute("open","")}>2025년 두 소득 수치의 차이</a></p>
      <div className="income-presets film-presets" role="group" aria-label="시나리오 선택">
        <button type="button" aria-pressed={film} onClick={() => changeFilm(filmValues)}>본편 시나리오</button>
        {presets.map((p) => <button type="button" key={p.id} aria-pressed={!film && p.id === preset?.id}
          onClick={() => change({ ...view, params: p.params })}>{p.id === "baseline" ? "중기 기준 시나리오" : p.label}</button>)}
      </div>
      {film ? <FilmScenario value={filmValues} change={changeFilm} /> : <>
      <p className="income-intro">{sim.base_year}년 1인당 국민소득 {fmtUsd(sim.base_values.gni_pc_usd)}에서 출발해, 앞으로의 성장률과 환율을 바꾸며 목표 도달 시점을 살펴보세요.</p>
      <div className="income-modes" role="group" aria-label="시뮬레이터 모드">
        {modes.map(([mode, label]) => <button type="button" key={mode} aria-pressed={view.mode === mode}
          onClick={() => change({ ...view, mode })}>{label}</button>)}
      </div>
      {view.mode !== "reverse" && <div className="income-result" aria-live="polite" aria-atomic="true">
        <div><span>{preset?.label ?? "직접 설정"} 시나리오 · 목표 도달 시점</span>
          <strong className={selected.reached_year === null ? "income-unreached" : ""}>{selected.reached_year ?? "미도달"}{selected.reached_year !== null && <small>년</small>}</strong>
        </div>
        <div><span>{sim.base_year}년부터 걸리는 기간</span>
          <b>{selected.years_needed === null ? `${sim.max_horizon_year}년까지 미도달` : `${selected.years_needed}년`}</b>
          <span>{comparison}</span>
        </div>
        <div><span>{period}년 조건부 국민소득</span><b>{fmtUsd(projected.get(period))}</b>
          {projected.has(period) && referencePath.has(period) && <span>기준 대비 {fmtSignedUsd(projected.get(period)! - referencePath.get(period)!)}</span>}
        </div>
      </div>}
      <div className="income-layout">
        <div className="income-controls">
          <h3>시나리오 설정</h3>
          <p className="income-preset-note"><b>{preset?.source ?? "직접 설정한 분석 가정"}</b>
            {preset?.note ?? "입력한 값을 매년 유지하는 조건부 경로입니다."}
            {preset?.id === "weo" && <> <a href="https://www.imf.org/external/datamapper/NGDP_RPCH@WEO/KOR">IMF WEO 원자료</a></>}</p>
          <p className="income-annual">연평균 변동률 · 본원소득은 GDP 대비 비중</p>
          {variables.slice(0, 2).map(renderVariable)}
          <details className="income-disclosure">
            <summary>물가 · 인구 · 해외 본원소득 설정</summary>
            {variables.slice(2).map(renderVariable)}
          </details>
          <button type="button" className="income-reset" onClick={() => change({ ...view, params: reference.params })}>기준값으로 초기화</button>
          <details className="income-disclosure income-method">
            <summary>가정과 계산 방법</summary>
            <p>{sim.base_year}년의 1인당 명목 GDP를 시작값으로 놓습니다. 매년 실질 GDP 성장과 물가 상승을 곱해 반영하고, 인구와 원·달러 환율 변화를 분모에 적용합니다. 원·달러 환율이 오르면 달러로 환산한 소득은 줄어듭니다.</p>
            <p>각 연도의 1인당 GDP에 해외 순수취 본원소득 비중을 반영해 1인당 GNI를 계산합니다. 다섯 가정은 일정하게 유지하며, {sim.max_horizon_year}년까지 처음 {fmtUsd(sim.target_gni_pc_usd)}에 도달하는 해를 표시합니다.</p>
          </details>
        </div>
        {view.mode === "reverse" ? <InversePanel sim={sim} view={view} change={change} baseFx={baseFx} />
          : view.mode === "matrix" ? <MatrixPanel sim={sim} view={view} change={change} />
          : <div className="income-tool">
              <IncomeChart rows={milestones} target={sim.target_gni_pc_usd} baseYear={sim.base_year} />
              <details className="income-disclosure"><summary>연도별 국민소득 전체 보기</summary>
                <table className="income-annual-table"><caption>1인당 명목 GNI · 달러, {sim.base_year}년 이후 조건부 계산</caption>
                  <thead><tr><th>연도</th><th>선택 시나리오</th><th>기준</th><th>기준과 차이</th></tr></thead>
                  <tbody>{selected.path.map(row => <tr key={row.year}><th scope="row">{row.year}</th><td>{fmtUsd(row.gni_pc_usd)}</td>
                    <td>{fmtUsd(referencePath.get(row.year))}</td><td>{fmtSignedUsd(row.gni_pc_usd - referencePath.get(row.year)!)}</td></tr>)}</tbody>
                </table></details>
            </div>}
      </div>
      <ScenarioShare sim={sim} view={view} preset={preset?.label ?? "직접 설정"} reach={selected.reached_year}
        baseline={baseline.reached_year} baseFx={baseFx} />
      </>}
      <a className="income-next" href="#illusion">다음 장 · 5만 달러의 착시 <span aria-hidden="true">→</span></a>
    </section>
  );
}
