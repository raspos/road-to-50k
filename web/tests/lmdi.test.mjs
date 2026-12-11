import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { decomposeGniChange, describeGniChange, fmtSignedUsd } from "../src/math.ts";

const published = JSON.parse(readFileSync(new URL("../public/data/road_to_50k_data.json", import.meta.url)));
const countries = published.formula.countries;

test("every published country and pair of observed years reconciles within one microdollar", (t) => {
  let pairs = 0;
  let maximum = 0;
  let worst = "";
  for (const [iso, {available_years: years, series}] of Object.entries(countries)) {
    for (let i = 0; i < years.length; i++) {
      for (const end of years.slice(i + 1)) {
        const result = decomposeGniChange(series[years[i]], series[end]);
        const gap = Math.abs(result.residual_usd);
        assert.ok(gap < 1e-6, `${iso} ${years[i]}–${end}: $${gap}`);
        if (gap > maximum) { maximum = gap; worst = `${iso} ${years[i]}–${end}`; }
        for (const f of result.factors) {
          const expected = Math.abs(result.actual_diff_usd) < 0.01 ? null : 100 * (f.usd_change / result.actual_diff_usd);
          assert.equal(f.share_of_change_pct, expected);
        }
        pairs++;
      }
    }
  }
  assert.ok(pairs > 0);
  t.diagnostic(`${Object.keys(countries).length} economies; ${pairs} year pairs; maximum |residual| $${maximum} at ${worst}`);
});

const base = {
  year: 2020, gni_pc_usd: 100, gni_usd: 1000, gni_lcu: 1000,
  gdp_lcu: 1000, gdp_real_lcu: 1000, deflator_idx: 100, nfi_to_gdp_ratio: 1,
  nfi_pct_of_gdp: 0, pop: 10, fx_lcu_per_usd: 1, fx_official: 1,
};

test("unchanged and sub-cent net incomes retain offsetting dollar effects and omit shares", () => {
  for (const delta of [0, 0.00000001, -0.005]) {
    const after = {...base, year: 2021, gni_pc_usd: 100 + delta, gdp_real_lcu: 20 * (100 + delta), pop: 20};
    const d = decomposeGniChange(base, after);
    assert.ok(Math.abs(d.residual_usd) < 1e-10);
    assert.ok(d.factors.find((f) => f.key === "pop").usd_change < -69);
    assert.ok(d.factors.find((f) => f.key === "real_gdp").usd_change > 69);
    assert.ok(d.factors.every((f) => f.share_of_change_pct === null));
  }
  assert.match(describeGniChange(decomposeGniChange(base, base)), /모두.*0/);
});

test("a shrinking net is the signed denominator, and narrative reports the observed extrema", () => {
  const after = {...base, year: 2021, gni_pc_usd: 60, gdp_real_lcu: 1200, pop: 20};
  const d = decomposeGniChange(base, after);
  const real = d.factors.find((f) => f.key === "real_gdp");
  const pop = d.factors.find((f) => f.key === "pop");
  assert.ok(real.share_of_change_pct < 0 && pop.share_of_change_pct > 100);
  for (const f of [real, pop]) assert.ok(describeGniChange(d).includes(`${f.label_ko}(${fmtSignedUsd(f.usd_change)})`));
});

test("an inconsistent observed income remains a visible residual", () => {
  const d = decomposeGniChange(base, {...base, year: 2021, gni_pc_usd: 115});
  assert.equal(d.sum_factors_usd, 0);
  assert.equal(d.residual_usd, 15);
  assert.ok(d.factors.every((f) => f.usd_change === 0));
});

test("missing, nonpositive or nonfinite inputs cannot enter a logarithmic decomposition", () => {
  for (const key of ["gni_pc_usd", "gdp_real_lcu", "deflator_idx", "nfi_to_gdp_ratio", "pop", "fx_lcu_per_usd"]) {
    for (const invalid of [null, undefined, 0, -2, NaN, Infinity]) {
      assert.throws(() => decomposeGniChange(base, {...base, [key]: invalid}), RangeError);
    }
  }
});
