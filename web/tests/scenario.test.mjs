import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { defaultView, readView, scenarioPresets, scenarioUrl, simulate, solveTarget, timeDifference } from "../src/scenario.ts";
import { runSimulation } from "../src/math.ts";

const data = JSON.parse(readFileSync(new URL("../public/data/road_to_50k_data.json", import.meta.url), "utf8"));
const sim = data.simulator;
const base = defaultView(sim);
const fx = data.formula.countries.KOR.series[sim.base_year].fx_official;
const at = (params, year) => simulate(sim, params).path.find(p => p.year === year).gni_pc_usd;
const near = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) <= tolerance, `${a} versus ${b}`);

test("forward projection and first attainment match independent compound arithmetic", () => {
  for (const preset of scenarioPresets(sim)) {
    const p = preset.params;
    const ratio = (1 + p.real_growth_pct / 100) * (1 + p.deflator_pct / 100) /
      (1 + p.pop_growth_pct / 100) / (1 + p.fx_change_pct / 100);
    const baseGdp = sim.base_values.gni_pc_usd / (1 + sim.base_values.nfi_gdp_share_pct / 100);
    const expected = Array.from({ length: sim.max_horizon_year - sim.base_year + 1 }, (_, n) =>
      n === 0 ? sim.base_values.gni_pc_usd : baseGdp * ratio ** n * (1 + p.nfi_share_pct / 100));
    const result = simulate(sim, p);
    const first = expected.findIndex(v => v >= sim.target_gni_pc_usd);
    assert.equal(result.reached_year, first === -1 ? null : sim.base_year + first);
    result.path.forEach((row, i) => near(row.gni_pc_usd, expected[i], .005001));
  }
});

test("closed-form target solutions round-trip through the annual forward model", () => {
  for (const { params } of scenarioPresets(sim)) {
    for (let y = sim.base_year + 1; y <= sim.max_horizon_year; y++) {
      for (const [kind, key] of [["real", "real_growth_pct"], ["fx", "fx_change_pct"], ["nfi", "nfi_share_pct"]]) {
        const solved = solveTarget(sim, params, y, kind, fx);
        assert.ok(solved.ok);
        const applied = { ...params, [key]: solved.value };
        near(at(applied, y), sim.target_gni_pc_usd, .005001);
        const output = simulate(sim, applied);
        if (output.implied_nominal_usd_cagr_pct > 0 && sim.base_values.gni_pc_usd < sim.target_gni_pc_usd) {
          assert.equal(output.reached_year, y);
        }
      }
      const cagr = solveTarget(sim, params, y, "cagr", fx);
      assert.ok(cagr.ok);
      near(sim.base_values.gni_pc_usd * (1 + cagr.value / 100) ** (y - sim.base_year), sim.target_gni_pc_usd);
    }
  }
});

test("actual annual-average base FX anchors level, with appreciation and depreciation signs", () => {
  for (const years of [1, 5, 10, 25]) {
    const y = sim.base_year + years;
    const solvedRate = solveTarget(sim, base.params, y, "fx", fx);
    const level = solveTarget(sim, base.params, y, "level", fx);
    if (fx == null) { assert.equal(level.ok, false); continue; }
    assert.ok(level.ok && solvedRate.ok);
    near(level.value, fx * (1 + solvedRate.value / 100) ** years);
    assert.equal(Math.sign(level.value - fx), Math.sign(solvedRate.value));
    near(solveTarget(sim, base.params, y, "level", 2 * fx).value, 2 * level.value);
    near(at({ ...base.params, fx_change_pct: level.impliedFx }, y), sim.target_gni_pc_usd, .005001);
  }
  for (const absent of [null, undefined, 0, NaN, Infinity]) {
    assert.equal(solveTarget(sim, base.params, base.year, "level", absent).ok, false);
  }
});

test("crossing boundary, unreachable targets, out-of-range and invalid inputs", () => {
  const p = { real_growth_pct: 0, deflator_pct: 0, pop_growth_pct: 0, fx_change_pct: 0, nfi_share_pct: 0 };
  assert.equal(runSimulation(2000, 2001, 49999.9999, 0, 50000, p).reached_year, null);
  assert.equal(runSimulation(2000, 2001, 50000, 0, 50000, p).reached_year, 2000);
  assert.equal(runSimulation(2000, 2001, 25000, 0, 50000, { ...p, real_growth_pct: 100 }).reached_year, 2001);
  for (const y of [sim.base_year, sim.max_horizon_year + 1, .5, NaN, Infinity]) {
    assert.equal(solveTarget(sim, p, y, "real", fx).ok, false);
  }
  assert.equal(solveTarget(sim, { ...p, deflator_pct: -100 }, base.year, "real", fx).ok, false);
  assert.equal(solveTarget(sim, { ...p, pop_growth_pct: null }, base.year, "fx", fx).ok, false);
  assert.throws(() => runSimulation(2000, 2001, null, 0, 50000, p), RangeError);
  assert.throws(() => runSimulation(2000, 2001, 40000, 0, 50000, { ...p, fx_change_pct: NaN }), RangeError);
  assert.equal(solveTarget({ ...sim, target_gni_pc_usd: 0 }, p, base.year, "real", fx).ok, false);
  assert.equal(solveTarget({ ...sim, target_gni_pc_usd: sim.base_values.gni_pc_usd * 2 }, p, sim.base_year + 1, "real", fx).outsideControls, true);
  assert.match(timeDifference(null, null, sim.max_horizon_year), /미도달/);
});

test("presets retain provenance and URLs restore all chosen assumptions without tracking queries", () => {
  const presets = scenarioPresets(sim);
  assert.equal(new Set(presets.map(p => p.id)).size, presets.length);
  assert.ok(presets.length >= 7);
  for (const p of presets) {
    assert.ok(p.source && p.note);
    for (const mode of ["forward", "reverse", "matrix"]) {
      const view = { ...base, mode, params: p.params, solve: "level", year: sim.base_year + 7 };
      const url = new URL(scenarioUrl("https://50k.databrew.co.kr/?tracking=remove", view));
      assert.equal(url.hash, "#simulator");
      assert.equal(url.searchParams.has("tracking"), false);
      const restored = readView(url.search, sim);
      assert.deepEqual(restored.params, p.params);
      assert.equal(restored.mode, mode);
      if (mode === "reverse") assert.deepEqual(restored, view);
    }
  }
  const revised = { ...sim, imf_weo_forecast: { ...sim.imf_weo_forecast, avg_pop_growth_pct: null } };
  assert.equal(scenarioPresets(revised).length, 7);
  assert.equal(readView("?mode=matrix", sim).mode, "matrix");
  assert.deepEqual(readView("?mode=no&year=Infinity&solve=no&g=NaN&fx=99999&p=&d=1e6&n=-Infinity", sim), base);
});
