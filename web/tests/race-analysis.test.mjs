import assert from "node:assert/strict";
import test from "node:test";
import { firstSustainedYear, pathSince30k, rankedObservations } from "../src/raceAnalysis.ts";

const point = (year, gni_pc) => ({ year, gni_pc });

test("three complete consecutive observations must meet the inclusive threshold", () => {
  const path = [point(1976, 51000), point(1978, 50000), point(1979, 51000), point(1980, 49999.99),
    point(1981, 50000), point(1982, 50100), point(1983, 55000), point(1984, 45000)];
  assert.equal(firstSustainedYear(path, 50000), 1983);
  assert.equal(firstSustainedYear(path.slice(0, 6), 50000), null);
  assert.equal(firstSustainedYear([], 50000), null);
});

test("the aligned path includes a pre-1980 origin and leaves missing calendar years empty", () => {
  const peer = { first_reached: { k30: 1977 }, early_path: [point(1977, 32000), point(1979, 27000)],
    series_1980_2025: [point(1980, 25000), point(1982, 39000)] };
  assert.deepEqual(pathSince30k(peer).map(p => [p.t, p.year]), [[0,1977],[2,1979],[3,1980],[5,1982]]);
  assert.deepEqual(pathSince30k({ ...peer, first_reached: { k30: null } }), []);
});

test("same-year ranking retains missingness and latest ranking labels every observation year", () => {
  const korea = { iso3: "KOR", name_ko: "한국", latest_year: 2025, latest_gni_pc: 36500, series_1980_2025: [point(2025,36500)] };
  const peer = { iso3: "JPN", name_ko: "일본", latest_year: 2023, latest_gni_pc: 40000, series_1980_2025: [point(2023,40000)] };
  assert.deepEqual(rankedObservations([peer,korea], 2025).map(r => [r.id, r.value]), [["KOR",36500],["JPN",null]]);
  assert.deepEqual(rankedObservations([peer,korea], "latest").map(r => [r.id, r.detail]), [["JPN","2023년"],["KOR","2025년"]]);
});
