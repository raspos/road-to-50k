import { runSimulation, validSimulationBase, validSimulationParams } from "./math.ts";
import type { SimulatorParams } from "./types";
import type { ArticleDataset } from "./articleData";

export type SimConfig = ArticleDataset["simulator"];
export type Mode = "forward" | "reverse" | "matrix";
export type SolveFor = "real" | "fx" | "level" | "nfi" | "cagr";
export interface ModelView {
  mode: Mode;
  params: SimulatorParams;
  year: number;
  solve: SolveFor;
}

export interface Variable {
  key: keyof SimulatorParams;
  slug: string;
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
}
export const variables: Variable[] = [
  { key: "real_growth_pct", slug: "g", id: "sim-real-growth", label: "실질 GDP 성장률", min: -1, max: 5, step: 0.1 },
  { key: "fx_change_pct", slug: "fx", id: "sim-fx-rate", label: "원·달러 환율 변동률", min: -4, max: 4, step: 0.1 },
  { key: "deflator_pct", slug: "d", id: "sim-defl", label: "GDP 디플레이터 상승률", min: -1, max: 5, step: 0.1 },
  { key: "pop_growth_pct", slug: "p", id: "sim-pop", label: "인구증감률", min: -1, max: 0.5, step: 0.05 },
  { key: "nfi_share_pct", slug: "n", id: "sim-nfi", label: "GDP 대비 해외 순수취 본원소득", min: -1, max: 5, step: 0.1 },
];
export const solutions: Record<SolveFor, string> = {
  real: "필요한 연평균 실질 GDP 성장률",
  fx: "필요한 연평균 원·달러 환율 변동률",
  level: "목표 연도의 연평균 원·달러 환율",
  nfi: "필요한 GDP 대비 해외 순수취 본원소득",
  cagr: "필요한 달러 표시 1인당 GNI 연평균 증가율",
};

export function simulate(config: SimConfig, params: SimulatorParams) {
  return runSimulation(config.base_year, config.max_horizon_year, config.base_values.gni_pc_usd,
    config.base_values.nfi_gdp_share_pct, config.target_gni_pc_usd, params);
}

type Solved = { ok: true; value: number; impliedFx?: number; outsideControls: boolean } | { ok: false; message: string };

/** Invert the same constant-rate forward model, without rounding intermediate values. */
export function solveTarget(config: SimConfig, params: SimulatorParams, year: number, solve: SolveFor, baseFx: number | null): Solved {
  const years = year - config.base_year;
  const base = config.base_values.gni_pc_usd;
  const target = config.target_gni_pc_usd;
  const baseNfi = 1 + config.base_values.nfi_gdp_share_pct / 100;
  if (!Number.isInteger(year) || years <= 0 || year > config.max_horizon_year) {
    return { ok: false, message: `목표 연도는 ${config.base_year + 1}년부터 ${config.max_horizon_year}년 사이로 선택해 주세요.` };
  }
  if (!validSimulationBase(config.base_year, config.max_horizon_year, base, config.base_values.nfi_gdp_share_pct, target)) {
    return { ok: false, message: "양수인 기준 소득과 목표액, 기준 GNI/GDP 비율이 필요합니다." };
  }
  if (solve === "cagr") return { ok: true, value: 100 * Math.expm1(Math.log(target / base) / years), outsideControls: false };

  const real = 1 + params.real_growth_pct / 100;
  const deflator = 1 + params.deflator_pct / 100;
  const pop = 1 + params.pop_growth_pct / 100;
  const fx = 1 + params.fx_change_pct / 100;
  const nfi = 1 + params.nfi_share_pct / 100;
  if (!validSimulationParams(params)) {
    return { ok: false, message: "입력 조건으로는 양수인 소득 경로를 계산할 수 없습니다." };
  }
  const startingGdp = base / baseNfi;
  const needed = Math.pow(target / (startingGdp * nfi), 1 / years);
  let key: keyof SimulatorParams;
  let value: number;
  if (solve === "nfi") {
    key = "nfi_share_pct";
    value = 100 * (target / (startingGdp * Math.pow(real * deflator / (pop * fx), years)) - 1);
  } else if (solve === "real") {
    key = "real_growth_pct";
    value = 100 * (needed * pop * fx / deflator - 1);
  } else {
    key = "fx_change_pct";
    value = 100 * (real * deflator / (needed * pop) - 1);
  }
  const v = variables.find(v => v.key === key)!;
  const outsideControls = value < v.min - 1e-8 || value > v.max + 1e-8;
  if (!Number.isFinite(value) || value <= -100) return { ok: false, message: "주어진 조건에서는 유효한 해를 구할 수 없습니다." };
  if (solve === "level") {
    if (baseFx == null || !Number.isFinite(baseFx) || baseFx <= 0) {
      return { ok: false, message: `${config.base_year}년 실제 연평균 환율 관측값이 없어 원/달러 수준을 계산할 수 없습니다.` };
    }
    const level = baseFx * Math.pow(1 + value / 100, years);
    if (!Number.isFinite(level) || level <= 0) return { ok: false, message: "입력 조건에서 목표 환율 수준을 계산할 수 없습니다." };
    return { ok: true, value: level, impliedFx: value, outsideControls };
  }
  return { ok: true, value, outsideControls };
}

export function defaultView(sim: SimConfig): ModelView {
  return { mode: "forward", params: sim.presets.find(p => p.id === "baseline")!.params,
    year: Math.min(sim.max_horizon_year, sim.base_year + 10), solve: "real" };
}

export function readView(search: string, sim: SimConfig): ModelView {
  const q = new URLSearchParams(search);
  const view = defaultView(sim);
  const mode = q.get("mode");
  const solve = q.get("solve");
  if (mode === "matrix" || mode === "reverse") view.mode = mode;
  if (solve && Object.hasOwn(solutions, solve)) view.solve = solve as SolveFor;
  const year = Number(q.get("year"));
  if (Number.isInteger(year) && year > sim.base_year && year <= sim.max_horizon_year) view.year = year;
  view.params = { ...view.params };
  for (const variable of variables) {
    const raw = q.get(variable.slug);
    if (!raw || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) continue;
    const n = Number(raw);
    if (n < variable.min || n > variable.max || !Number.isFinite(n)) continue;
    const stepped = Math.round((n - variable.min) / variable.step) * variable.step + variable.min;
    view.params[variable.key] = Number(stepped.toFixed(2));
  }
  return view;
}

export function scenarioUrl(url: string, view: ModelView, clean = true) {
  const next = new URL(url);
  if (clean) next.search = "";
  for (const key of ["rate","real","prices","pop","nfi","shock"]) next.searchParams.delete(key);
  next.searchParams.set("mode", view.mode);
  for (const v of variables) next.searchParams.set(v.slug, String(view.params[v.key]));
  if (view.mode === "reverse") {
    next.searchParams.set("year", String(view.year));
    next.searchParams.set("solve", view.solve);
  } else {
    next.searchParams.delete("year");
    next.searchParams.delete("solve");
  }
  next.hash = "simulator";
  return next.toString();
}

export function timeDifference(year: number | null, baseline: number | null, horizon: number) {
  if (year === null) return `${horizon}년까지 미도달 · 기준 ${baseline == null ? "미도달" : baseline + "년"}`;
  if (baseline === null) return `기준은 ${horizon}년까지 미도달`;
  const difference = year - baseline;
  return difference === 0 ? "기준 시나리오와 같은 해" : `기준보다 ${Math.abs(difference)}년 ${difference < 0 ? "빠름" : "늦음"}`;
}

export type ScenarioPreset = { id: string; label: string; source: string; note: string; params: SimulatorParams };
export function scenarioPresets(sim: SimConfig): ScenarioPreset[] {
  const base = defaultView(sim).params;
  const legacy = Object.fromEntries(sim.presets.map(p => [p.id, p.params]));
  const source = "databrew 분석 가정";
  const presets = [
    { id: "baseline", label: "기준", source, note: "기존 모형의 중기 비교 기준이다. 성장률·물가·인구·환율·본원소득을 각각 일정하게 두고 다른 조건의 결과와 비교한다.", params: base },
    { id: "low", label: "저성장 장기화", source, note: "기존 저성장 경로를 사용한다. 낮은 성장률과 원화 약세가 이어지는 경우를 살핀다.", params: legacy.low },
    { id: "high", label: "생산성 혁신", source, note: "기존 고성장 경로를 사용한다. 생산성 개선을 가정해 실질 성장률을 올리고 원화 강세와 본원소득 증가를 함께 적용한다.", params: legacy.high },
    { id: "strong-won", label: "원화 강세", source, note: "환율만 기존 고성장 시나리오의 변동률로 바꾸어 원화 강세의 환산 효과를 본다.", params: { ...base, fx_change_pct: legacy.high.fx_change_pct } },
    { id: "weak-won", label: "원화 약세", source, note: "환율만 기존 저성장 시나리오의 변동률로 바꾸어 원화 약세의 환산 효과를 본다.", params: { ...base, fx_change_pct: legacy.low.fx_change_pct } },
    { id: "income", label: "해외 투자소득 확대", source, note: "GDP 대비 해외 순수취 본원소득을 기존 고성장 시나리오 수준으로 높인다. 본원소득에는 해외 투자소득과 노동소득이 포함된다.", params: { ...base, nfi_share_pct: legacy.high.nfi_share_pct } },
    { id: "shock", label: "복합 충격", source, note: "기존 저성장 조건에서 환율 변동률을 원화 약세 시험 범위의 상단에 두어 복합 충격을 살핀다.", params: { ...legacy.low, fx_change_pct: variables[1].max } },
  ];
  const w = sim.imf_weo_forecast;
  if (w?.horizon && w.avg_real_gdp_growth_pct != null && w.avg_pop_growth_pct != null &&
      Number.isFinite(w.avg_real_gdp_growth_pct) && Number.isFinite(w.avg_pop_growth_pct)) {
    const real = Number(w.avg_real_gdp_growth_pct.toFixed(1));
    const pop = Number((Math.round(w.avg_pop_growth_pct / 0.05) * 0.05).toFixed(2));
    if (real < variables[0].min || real > variables[0].max || pop < variables[3].min || pop > variables[3].max) return presets;
    presets.push({ id: "weo", label: "IMF 전망 반영", source: "공식 전망 일부 반영",
      note: `${w.source} ${w.horizon}년의 평균 실질 성장률(${w.avg_real_gdp_growth_pct}%)과 인구 연평균 변동률(${w.avg_pop_growth_pct}%)을 슬라이더 단위로 반올림했다. 이 두 가정을 전망 기간 이후에도 유지하고 물가·환율·본원소득은 기준값을 쓴다. GNI 경로는 databrew의 조건부 계산이다.`,
      params: { ...base, real_growth_pct: real, pop_growth_pct: pop } });
  }
  return presets;
}
