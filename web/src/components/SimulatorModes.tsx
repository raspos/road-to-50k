import { fmtPct } from "../math";
import { defaultView, simulate, solutions, solveTarget, timeDifference, variables } from "../scenario";
import type { ModelView, SimConfig, SolveFor } from "../scenario";

interface Props {
  sim: SimConfig;
  view: ModelView;
  change: (view: ModelView) => void;
}

export function resultNumber(value: number, kind: SolveFor) {
  return kind === "level" ? `${value.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}원/달러` : fmtPct(value, 2, true);
}

export function InversePanel({ sim, view, change, baseFx }: Props & { baseFx: number | null }) {
  const solved = solveTarget(sim, view.params, view.year, view.solve, baseFx);
  const projectedYears = Array.from({ length: sim.max_horizon_year - sim.base_year }, (_, i) => sim.base_year + i + 1);
  const popular = projectedYears.filter(y => y % 5 === 0).slice(0, 4);
  return <section className="income-tool" aria-labelledby="inverse-title">
    <h3 id="inverse-title">목표 연도에 어떤 조건이 필요할까?</h3>
    <div className="income-fields"><label>목표 연도
      <select value={view.year} onChange={e => change({ ...view, year: Number(e.target.value) })}>
        {projectedYears.map(y => <option key={y} value={y}>{y}년</option>)}
      </select></label>
      <label>역산할 항목<select value={view.solve} onChange={e => change({ ...view, solve: e.target.value as SolveFor })}>
        {Object.entries(solutions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label></div>
    <div className="income-quick-years" role="group" aria-label="자주 쓰는 목표 연도">{popular.map(y => <button type="button" key={y}
      aria-pressed={view.year === y} onClick={() => change({ ...view, year: y })}>{y}년</button>)}</div>
    <div className="income-inverse-answer" aria-live="polite">
      <span>{view.year}년 · {solutions[view.solve]}</span>
      {solved.ok ? <><strong>{resultNumber(solved.value, view.solve)}</strong>
        {solved.impliedFx !== undefined && <p>원·달러 환율이 해마다 {fmtPct(solved.impliedFx, 2, true)} 변할 때의 수준입니다.</p>}
        {solved.outsideControls && <p className="income-warning">시뮬레이터의 가정 범위를 벗어나는 값입니다. 목표 연도나 다른 조건을 조정해 비교할 수 있습니다.</p>}
      </> : <p>{solved.message}</p>}
    </div>
    <p className="income-explain">{view.solve === "cagr" ? "기준 소득에서 목표액까지 필요한 달러 표시 1인당 명목 GNI의 연평균 복리 증가율입니다. 두 소득 수준과 기간으로 계산합니다." :
      "선택한 항목 이외의 조건을 고정하고 목표 연도의 소득이 목표액과 같아지는 값을 구합니다. 화면의 값은 소수 둘째 자리까지 표시합니다."}</p>
    {view.solve === "level" && <p className="income-source">{sim.base_year}년 실제 연평균 원·달러 환율 {baseFx === null ? "관측값 없음" : resultNumber(baseFx, "level")}. <a href="https://data.worldbank.org/indicator/PA.NUS.FCRF?locations=KR">World Bank WDI · PA.NUS.FCRF</a></p>}
  </section>;
}

function axisValues(min: number, reference: number, max: number, selected: number) {
  const values = [min, (min + reference) / 2, reference, (reference + max) / 2, max, selected];
  return Array.from(new Set(values.map(n => Number(n.toFixed(1))))).sort((a, b) => a - b);
}

export function MatrixPanel({ sim, view, change }: Props) {
  const baseline = defaultView(sim).params;
  const { params } = view;
  const growth = axisValues(variables[0].min, baseline.real_growth_pct, variables[0].max, params.real_growth_pct).reverse();
  const fx = axisValues(variables[1].min, baseline.fx_change_pct, variables[1].max, params.fx_change_pct);
  const at = (g: number, f: number) => simulate(sim, { ...params, real_growth_pct: g, fx_change_pct: f }).reached_year;
  const fullBaseline = simulate(sim, baseline).reached_year;
  const ref = at(baseline.real_growth_pct, baseline.fx_change_pct);
  const sameBackground = variables.slice(2).every(v => params[v.key] === baseline[v.key]);
  const impacts: [string, number | null][] = [
    ["성장률만 변경", at(params.real_growth_pct, baseline.fx_change_pct)],
    ["환율만 변경", at(baseline.real_growth_pct, params.fx_change_pct)],
    ["성장률과 환율 함께 변경", at(params.real_growth_pct, params.fx_change_pct)],
  ];
  return <section className="income-tool" aria-labelledby="matrix-title"><h3 id="matrix-title">성장률과 환율이 만나는 지점</h3>
    <p className="income-explain">칸을 선택하면 두 가정이 모든 모드에 적용됩니다. 물가·인구·본원소득은 현재 설정을 유지합니다.</p>
    <div className="income-matrix-wrap" role="region" aria-label="성장률과 환율별 최초 도달 연도" tabIndex={0}>
      <table className="income-matrix"><caption>가로축은 연평균 원·달러 환율 변동률, 세로축은 연평균 실질 GDP 성장률입니다.</caption>
        <thead><tr><th scope="col">성장률 ↓<br/>환율 →</th>{fx.map(f => <th scope="col" key={f}>{fmtPct(f, 1, true)}</th>)}</tr></thead>
        <tbody>{growth.map(g => <tr key={g}><th scope="row">{fmtPct(g, 1, true)}</th>{fx.map(f => {
          const year = at(g, f);
          const isBase = g === baseline.real_growth_pct && f === baseline.fx_change_pct;
          const pressed = params.real_growth_pct === g && params.fx_change_pct === f;
          const difference = year === null || ref === null ? 0 : year - ref;
          const tone = year === null ? "never" : difference < 0 ? "early" : difference > 0 ? "late" : "middle";
          return <td key={f}><button type="button" data-tone={tone} aria-pressed={pressed}
            aria-label={`성장률 ${fmtPct(g, 1)}, 환율 ${fmtPct(f, 1)}, ${year === null ? "미도달" : year + "년 도달"}${isBase ? ", 기준 조합" : ""}`}
            onClick={() => change({ ...view, params: { ...params, real_growth_pct: g, fx_change_pct: f } })}>
            <span>{year ?? "미도달"}</span>{isBase && <small>{sameBackground ? "기준" : "기준 축"}</small>}
          </button></td>;
        })}</tr>)}</tbody>
      </table></div>
    <p className="income-source">숫자는 최초 도달 연도입니다. 미도달은 {sim.max_horizon_year}년까지 목표액에 닿지 않은 경우입니다. 굵은 테두리는 선택한 조합입니다.</p>
    <dl className="income-impacts">{impacts.map(([label, year]) => <div key={label}><dt>{label}</dt><dd>{year === null ? "미도달" : year + "년"}<small>{timeDifference(year, ref, sim.max_horizon_year)}</small></dd></div>)}</dl>
    <p className="income-source">변수별 차이는 현재 물가·인구·본원소득에서 성장률과 환율만 기준값으로 둔 결과({ref === null ? "미도달" : ref + "년"})와 비교합니다. 다섯 변수를 모두 기준값으로 둔 결과는 {fullBaseline === null ? "미도달" : fullBaseline + "년"}입니다.</p>
  </section>;
}
