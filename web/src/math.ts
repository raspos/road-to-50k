import type { FormulaYearRow, SimulatorParams } from "./types";

export function fmtUsd(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  const sign = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  return `${sign}$${abs.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtSignedUsd(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  const abs = Math.abs(v);
  return `${sign}$${abs.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtPct(v: number | null | undefined, digits = 1, signed = false): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  const sign = signed && v > 0 ? "+" : "";
  return `${sign}${v.toFixed(digits)}%`;
}

export function fmtNum(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export interface DecompositionFactor {
  key: "real_gdp" | "deflator" | "nfi" | "pop" | "fx";
  label_ko: string;
  usd_change: number;
  log_pct: number;
  share_of_change_pct: number | null;
  raw_start: string;
  raw_end: string;
}

export interface DecompositionResult {
  start_year: number;
  end_year: number;
  start_gni_pc: number;
  end_gni_pc: number;
  actual_diff_usd: number;
  actual_pct_change: number;
  sum_factors_usd: number;
  residual_usd: number;
  factors: DecompositionFactor[];
}

/**
 * Exact Logarithmic Mean Decomposition (LMDI) of Nominal Dollar GNI per capita:
 * GNI_pc_USD = [GDP_real_LCU] * [Deflator] * [GNI_LCU / GDP_LCU] / [POP * FX_LCU_per_USD]
 *
 * Logarithmic mean L(y1, y0) = (y1 - y0) / (ln(y1) - ln(y0))
 * Sum of 5 factor contributions identically equals (y1 - y0).
 */
export function decomposeGniChange(row0: FormulaYearRow, row1: FormulaYearRow): DecompositionResult {
  const inputs = ["gni_pc_usd", "gdp_real_lcu", "deflator_idx", "nfi_to_gdp_ratio", "pop", "fx_lcu_per_usd"] as const;
  for (const row of [row0, row1]) {
    for (const key of inputs) {
      if (!Number.isFinite(row[key]) || row[key] <= 0) throw new RangeError(`Invalid LMDI input: ${row.year} ${key}`);
    }
  }
  const y0 = row0.gni_pc_usd;
  const y1 = row1.gni_pc_usd;
  const actual_diff_usd = y1 - y0;
  const actual_pct_change = (actual_diff_usd / y0) * 100;
  // log1p retains precision for close observations. Subtract logs for large changes
  // to avoid forming an extreme ratio or rounding a relative decrease to exactly -1.
  function logChange(a: number, b: number) {
    const delta = b - a;
    return Math.abs(delta) < a / 2 ? Math.log1p(delta / a) : Math.log(b) - Math.log(a);
  }
  const logMean = y0 === y1 ? y0 : actual_diff_usd / logChange(y0, y1);
  const dLnRealGdp = logChange(row0.gdp_real_lcu, row1.gdp_real_lcu);
  const dLnDeflator = logChange(row0.deflator_idx, row1.deflator_idx);
  const dLnNfi = logChange(row0.nfi_to_gdp_ratio, row1.nfi_to_gdp_ratio);
  const dLnPop = -logChange(row0.pop, row1.pop);
  const dLnFx = -logChange(row0.fx_lcu_per_usd, row1.fx_lcu_per_usd);

  const cRealGdp = logMean * dLnRealGdp;
  const cDeflator = logMean * dLnDeflator;
  const cNfi = logMean * dLnNfi;
  const cPop = logMean * dLnPop;
  const cFx = logMean * dLnFx;

  const sum_factors_usd = cRealGdp + cDeflator + cNfi + cPop + cFx;
  // A net change below one cent cannot support a meaningful displayed share.
  const share = (usd: number) => Math.abs(actual_diff_usd) < 0.01 ? null : (usd / actual_diff_usd) * 100;

  const factors: DecompositionFactor[] = [
    {
      key: "real_gdp",
      label_ko: "실질 GDP 성장",
      usd_change: cRealGdp,
      log_pct: (Math.exp(dLnRealGdp) - 1) * 100,
      share_of_change_pct: share(cRealGdp),
      raw_start: "기준 100",
      raw_end: `${((row1.gdp_real_lcu / row0.gdp_real_lcu) * 100).toFixed(1)}`,
    },
    {
      key: "deflator",
      label_ko: "GDP 디플레이터 변화",
      usd_change: cDeflator,
      log_pct: (Math.exp(dLnDeflator) - 1) * 100,
      share_of_change_pct: share(cDeflator),
      raw_start: row0.deflator_idx.toFixed(1),
      raw_end: row1.deflator_idx.toFixed(1),
    },
    {
      key: "nfi",
      label_ko: "해외 순수취 본원소득 변화",
      usd_change: cNfi,
      log_pct: (Math.exp(dLnNfi) - 1) * 100,
      share_of_change_pct: share(cNfi),
      raw_start: `GDP 대비 ${row0.nfi_pct_of_gdp >= 0 ? "+" : ""}${row0.nfi_pct_of_gdp.toFixed(2)}%`,
      raw_end: `GDP 대비 ${row1.nfi_pct_of_gdp >= 0 ? "+" : ""}${row1.nfi_pct_of_gdp.toFixed(2)}%`,
    },
    {
      key: "pop",
      label_ko: "인구 변화",
      usd_change: cPop,
      log_pct: ((row1.pop / row0.pop) - 1) * 100,
      share_of_change_pct: share(cPop),
      raw_start: `${(row0.pop / 1_000_000).toFixed(2)}백만 명`,
      raw_end: `${(row1.pop / 1_000_000).toFixed(2)}백만 명`,
    },
    {
      key: "fx",
      label_ko: "달러 환산율 변화",
      usd_change: cFx,
      log_pct: ((row1.fx_lcu_per_usd / row0.fx_lcu_per_usd) - 1) * 100,
      share_of_change_pct: share(cFx),
      raw_start: `${row0.fx_lcu_per_usd.toFixed(2)} LCU/$`,
      raw_end: `${row1.fx_lcu_per_usd.toFixed(2)} LCU/$`,
    },
  ];

  return {
    start_year: row0.year,
    end_year: row1.year,
    start_gni_pc: y0,
    end_gni_pc: y1,
    actual_diff_usd,
    actual_pct_change,
    sum_factors_usd,
    residual_usd: actual_diff_usd - sum_factors_usd,
    factors,
  };
}

export function describeGniChange(result: DecompositionResult): string {
  const strongest = [...result.factors].sort((a, b) => b.usd_change - a.usd_change);
  const positive = strongest[0];
  const negative = strongest[strongest.length - 1];
  const sentences = [];
  if (positive.usd_change >= 0.5) sentences.push(`소득을 가장 많이 높인 항목은 ${positive.label_ko}(${fmtSignedUsd(positive.usd_change)})였다.`);
  if (negative.usd_change <= -0.5) sentences.push(`감소 방향의 가장 큰 기여는 ${negative.label_ko}(${fmtSignedUsd(negative.usd_change)})에서 나왔다.`);
  return sentences.join(" ") || "다섯 항목 모두 달러 단위로 반올림한 기여액이 0이었다.";
}

export interface SimulationPoint {
  year: number;
  gni_pc_usd: number;
  gdp_pc_usd: number;
}

export interface SimulationOutput {
  reached_year: number | null;
  years_needed: number | null;
  implied_nominal_usd_cagr_pct: number;
  path: SimulationPoint[];
}

export function validSimulationParams(params: SimulatorParams) {
  if (!params) return false;
  return [params.real_growth_pct, params.deflator_pct, params.pop_growth_pct, params.fx_change_pct, params.nfi_share_pct]
    .every(value => Number.isFinite(value) && value > -100);
}

export function validSimulationBase(baseYear: number, lastYear: number, baseIncome: number, baseNfi: number, target: number) {
  return Number.isInteger(baseYear) && Number.isInteger(lastYear) && lastYear >= baseYear &&
    Number.isFinite(baseIncome) && baseIncome > 0 && Number.isFinite(target) && target > 0 &&
    Number.isFinite(baseNfi) && baseNfi > -100;
}

export function runSimulation(
  baseYear: number,
  maxYear: number,
  baseGniPcUsd: number,
  baseNfiPct: number,
  targetUsd: number,
  params: SimulatorParams
): SimulationOutput {
  if (!validSimulationBase(baseYear, maxYear, baseGniPcUsd, baseNfiPct, targetUsd) || !validSimulationParams(params)) {
    throw new RangeError("Invalid simulator base or assumptions");
  }
  const gReal = params.real_growth_pct / 100;
  const gDefl = params.deflator_pct / 100;
  const gPop = params.pop_growth_pct / 100;
  const gFx = params.fx_change_pct / 100;
  const nfi = params.nfi_share_pct / 100;
  const baseNfi = baseNfiPct / 100;

  const baseGdpPc = baseGniPcUsd / (1 + baseNfi);
  const annualGdpPcMult = ((1 + gReal) * (1 + gDefl)) / ((1 + gPop) * (1 + gFx));
  const implied_nominal_usd_cagr_pct = (annualGdpPcMult - 1) * 100;

  const path: SimulationPoint[] = [
    {
      year: baseYear,
      gni_pc_usd: Number(baseGniPcUsd.toFixed(2)),
      gdp_pc_usd: Number(baseGdpPc.toFixed(2)),
    },
  ];

  let reached_year: number | null = baseGniPcUsd >= targetUsd ? baseYear : null;
  let currGdpPc = baseGdpPc;

  for (let yr = baseYear + 1; yr <= maxYear; yr++) {
    currGdpPc = currGdpPc * annualGdpPcMult;
    const gniPc = currGdpPc * (1 + nfi);
    path.push({
      year: yr,
      gni_pc_usd: Number(gniPc.toFixed(2)),
      gdp_pc_usd: Number(currGdpPc.toFixed(2)),
    });
    // An analytically inverted rate can land a few floating-point units below the target.
    const tolerance = Number.EPSILON * Math.max(1, Math.abs(targetUsd)) * (yr - baseYear + 2) * 4;
    if (reached_year === null && gniPc >= targetUsd - tolerance) {
      reached_year = yr;
    }
  }

  return {
    reached_year,
    years_needed: reached_year !== null ? reached_year - baseYear : null,
    implied_nominal_usd_cagr_pct,
    path,
  };
}
