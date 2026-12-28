import { runSimulation } from "../math.ts";
import type { SimConfig } from "../scenario";
import type { SimulatorParams } from "../types";

export type Point = { year: number; value: number };
export type PathType = "A" | "B" | "C" | "D" | "short" | "gap" | "below" | "missing";
export type PathCountry = {
  iso3: string;
  name: string;
  nameEn: string;
  type: PathType;
  series: Point[];
  first10: number | null;
  first20: number | null;
  first30: number | null;
  first40: number | null;
  first50: number | null;
  left30: boolean;
  left50: boolean;
  years30to50: number | null;
  entry: number | null;
  latestYear: number | null;
  latest: number | null;
  peakYear: number | null;
  peak: number | null;
  drawdownPct: number | null;
  drawdownFrom: number | null;
  drawdownTo: number | null;
  exits: number[];
  returns: number[];
  recoveryYears: (number | null)[];
  plus5: number | null;
  plus10: number | null;
  plus15: number | null;
};
export type PathData = {
  countries: Record<string, PathCountry>;
  meta: {
    startYear: number; endYear: number; total: number; observed: number;
    entered: number; exited: number; reentered: number; recovered: number;
    gni: {url:string; collected_at:string; last_updated:string};
    population: {url:string; collected_at:string; last_updated:string};
    counts: Partial<Record<PathType,number>>;
  };
};

export const shockFx = 10;

/** The annual rate at which the next dollar amount equals the target, with
 * the same NFI share in both years. The argument is post-entry GNI. */
export function breakEvenFx(params: SimulatorParams, current: number, target: number) {
  return 100 * (current / target * (1 + params.real_growth_pct / 100)
    * (1 + params.deflator_pct / 100) / (1 + params.pop_growth_pct / 100) - 1);
}

// true preserves the original post-entry stress case. "early" replaces
// the exchange-rate change for the first projection year only.
export type Shock = boolean | "early";
export function project(sim: SimConfig, params: SimulatorParams, shock: Shock = false, shockPct = shockFx) {
  const { base_year: start, max_horizon_year: end, target_gni_pc_usd: target, base_values: base } = sim;
  const trajectory = (level: number) => runSimulation(start, end, level,
    base.nfi_gdp_share_pct, target, params);
  const reference = trajectory(base.gni_pc_usd);
  const first = reference.reached_year;
  if (shock && (!Number.isFinite(shockPct) || shockPct < 0)) throw new RangeError("Invalid FX shock");
  const shockYear = shock === "early" && start < end ? start + 1 :
    shock === true && first != null && first < end ? first + 1 : null;
  // Replace just one annual FX rate. The level change persists. Scaling the
  // starting level avoids reusing rounded dollars as a new base.
  const after = shockYear == null ? reference :
    trajectory(base.gni_pc_usd * (100 + params.fx_change_pct) / (100 + shockPct));
  const series = reference.path.map(({ year, gni_pc_usd }, i) => ({
    year, value: shockYear != null && year >= shockYear ? after.path[i].gni_pc_usd : gni_pc_usd,
  }));
  // At the Korean starting level the first year cannot cross on an NFI
  // change alone. Every crossing within the slider limits is on a rising
  // path. runSimulation uses unrounded amounts for its threshold comparison.
  const entry = shock === "early" ? after.reached_year : first;
  const exit = shock === true && shockYear != null && (after.reached_year == null || after.reached_year > shockYear) ? shockYear : null;
  const reentry = exit == null ? null : after.reached_year;
  return { series, entry, exit, reentry, shockYear };
}

export function projectPaths(sim: SimConfig) {
  const get = (id: string) => sim.presets.find(p => p.id === id)!.params;
  const base = get("baseline"), high = get("high");
  const cases = [
    { id: "base", label: "기준", params: base },
    { id: "growth", label: "성장 가속", params: { ...base, real_growth_pct: high.real_growth_pct } },
    { id: "won", label: "원화 강세", params: { ...base, fx_change_pct: high.fx_change_pct } },
    { id: "slow", label: "저성장·원화 약세", params: get("low") },
    { id: "shock", label: "진입 후 이탈", params: base },
    { id: "early", label: "환율 충격", params: base },
  ] as const;
  return cases.map(item => {
    const timing: Shock = item.id === "early" ? "early" : item.id === "shock";
    return { ...item, timing, ...project(sim, item.params, timing) };
  });
}

export function alignSeries(country: PathCountry, aligned: boolean, milestone: 30 | 50 = 50): Point[] {
  if (!aligned) return country.series;
  const zero = milestone === 30 ? country.first30 : country.first50;
  if (zero == null) return [];
  return country.series.filter(p => p.year >= zero).map(p => ({ year: p.year - zero, value: p.value }));
}

/** Split at each missing year, preserving isolated observations. */
export function segments(points: Point[]) {
  const groups: Point[][] = [];
  for (const point of points) {
    if (groups.at(-1)?.at(-1)?.year !== point.year - 1) groups.push([]);
    groups.at(-1)!.push(point);
  }
  return groups;
}
