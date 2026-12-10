// Run from any directory with Node 22.13+ and Git.
// Compare the working tree against the code and data at the pre-redesign commit.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { articleData } from "../../../web/src/articleData.ts";

const base = "6d39302cbb0826d6397636eea6b5e8623c4ea76d";
const root = fileURLToPath(new URL("../../../", import.meta.url));
const dataPath = "web/public/data/road_to_50k_data.json";
const read = (path) => readFileSync(new URL("../../../" + path, import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: root, maxBuffer: 100 * 1024 * 1024 });
const files = (...args) => git(...args).toString().split(/\r?\n/).filter(Boolean);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const scope = ["data", "web/public/data"];
const originals = files("ls-tree", "-r", "--name-only", base, "--", ...scope);
const changed = files("diff", "--name-only", base, "--", ...scope);
const added = files("ls-files", "--others", "--exclude-standard", "--", ...scope);
assert.deepEqual([...changed, ...added], [], "Source and served data inventory must match baseline");
const dataset = JSON.parse(read(dataPath));
assert.deepEqual(dataset, JSON.parse(read("data/processed/road_to_50k_data.json")));
const articleJSON = JSON.stringify(articleData(dataset));
const article = JSON.parse(articleJSON);
function assertProjection(actual, source, path) {
  if (actual === null || typeof actual !== "object" || Array.isArray(actual)) {
    assert.deepEqual(actual, source, path);
    return;
  }
  for (const [key, value] of Object.entries(actual)) {
    assert.ok(Object.hasOwn(source, key), path + "." + key);
    assertProjection(value, source[key], path + "." + key);
  }
}
assertProjection(article, dataset, "article");
for (const group of ["race", "formula"]) {
  assert.deepEqual(Object.keys(article[group].countries), dataset.default_peers);
}
for (const peer of dataset.default_peers) {
  assert.deepEqual(article.formula.countries[peer].series, dataset.formula.countries[peer].series);
}
assert.deepEqual(article.dna.exhibition, dataset.dna.exhibition);
assert.deepEqual(article.simulator.presets, dataset.simulator.presets);

const raceFirstYear = 1980;
const raceLastYear = dataset.hero.latest_year;
let observedPeerYears = 0;
let missingPeerYears = 0;
const durationStatuses = {};
for (const iso of dataset.default_peers) {
  const published = dataset.race.countries[iso];
  const selected = article.race.countries[iso];
  assert.deepEqual(selected.series_1980_2025, published.series_1980_2025);
  for (let year = raceFirstYear; year <= raceLastYear; year++) {
    const row = selected.series_1980_2025.find((point) => point.year === year);
    if (row) observedPeerYears++;
    else missingPeerYears++;
  }
  assert.deepEqual(selected.first_reached, published.first_reached);
  assert.deepEqual(selected.stay_30k_to_50k, published.stay_30k_to_50k);
  const stay = selected.stay_30k_to_50k;
  if (!stay) continue;
  const end = stay.first_50k_year ?? stay.latest_year;
  const years = stay.years_to_50k ?? stay.years_elapsed_since_30k;
  assert.equal(years, end - stay.first_30k_year, iso + " duration");
  assert.equal(stay.first_50k_year, published.first_reached.k50, iso + " threshold year");
  const status = stay.first_50k_year === null ? "unreached"
    : selected.latest_gni_pc < article.hero.target_usd ? "fellBelow" : "reached";
  durationStatuses[status] = (durationStatuses[status] ?? 0) + 1;
}

const originalMath = git("show", base + ":web/src/math.ts").toString();
const baselineModule = Buffer.from(stripTypeScriptTypes(originalMath)).toString("base64");
const before = await import("data:text/javascript;base64," + baselineModule);
const after = await import("../../../web/src/math.ts");
let builtOutput;
if (process.argv.includes("--dist")) {
  const assets = new URL("../../../web/dist/assets/", import.meta.url);
  const chunks = readdirSync(assets).filter((name) => name.startsWith("_virtual_road-to-50k-article-") && name.endsWith(".js"));
  assert.equal(chunks.length, 1);
  const emitted = (await import(new URL(chunks[0], assets))).default;
  assert.deepEqual(emitted, article, "Vite article module");
  assert.deepEqual(read("web/dist/data/road_to_50k_data.json"), read(dataPath), "downloadable asset");
  const html = read("web/dist/index.html").toString().replaceAll("<!-- -->", "");
  const korea = dataset.race.countries.KOR;
  for (const row of korea.series_1980_2025) {
    assert.ok(html.includes('<th scope="row">' + row.year + "</th><td>" + after.fmtUsd(row.gni_pc) + "</td>"), "static cover " + row.year);
  }
  for (const amount of [dataset.hero.gni_per_capita_usd, dataset.hero.remaining_usd]) {
    assert.ok(html.includes("<dd>" + after.fmtUsd(amount) + "</dd>"), "cover ledger");
  }
  assert.ok(html.includes("<dd>" + after.fmtPct(dataset.hero.achievement_rate_pct) + "</dd>"), "cover achievement");
  for (const n of [10, 20, 30, 40, 50]) {
    const crossing = korea.first_reached["k" + n];
    const label = crossing ? crossing + "년 첫 도달" : "미도달";
    assert.ok(html.includes("<dt>" + after.fmtUsd(n * 1000) + "</dt><dd>" + label + "</dd>"), "cover milestone " + n);
  }
  builtOutput = { articleModuleBytes: readFileSync(new URL(chunks[0], assets)).length,
    fullDownloadMatches: true, coverAnnualRows: korea.series_1980_2025.length, coverMilestones: 5 };
}
const sim = dataset.simulator;
const preset = sim.presets.find((p) => p.id === "baseline").params;
const scenario = (api, params) => api.runSimulation(
  sim.base_year, sim.max_horizon_year, sim.base_values.gni_pc_usd,
  sim.base_values.nfi_gdp_share_pct, sim.target_gni_pc_usd, params
);
const cases = new Map(sim.presets.map((p) => [p.id, p.params]));
for (const [key, limits] of Object.entries({
  real_growth_pct: [-1, 5], fx_change_pct: [-4, 4], deflator_pct: [-1, 5],
  pop_growth_pct: [-1, 0.5], nfi_share_pct: [-1, 5],
})) {
  for (const limit of limits) cases.set(key + "=" + limit, { ...preset, [key]: limit });
}
cases.set("no-crossing", { ...preset, real_growth_pct: -1, fx_change_pct: 4, deflator_pct: -1 });

const scenarios = {};
for (const [name, params] of cases) {
  const expected = scenario(before, params);
  const actual = scenario(after, params);
  assert.deepEqual(actual, expected, "Conditional scenario " + name);
  scenarios[name] = {
    reachedYear: actual.reached_year,
    gni2035: actual.path.find((p) => p.year === 2035).gni_pc_usd,
  };
}

let decompositions = 0;
for (const [country, rows] of Object.entries(dataset.formula.countries)) {
  const years = rows.available_years;
  for (const [index, start] of years.entries()) {
    for (const end of years.slice(index + 1)) {
      const first = rows.series[start];
      const last = rows.series[end];
      assert.deepEqual(after.decomposeGniChange(first, last),
        before.decomposeGniChange(first, last), [country, start, end].join(" "));
      decompositions++;
    }
  }
}
console.log(JSON.stringify({
  baselineCommit: base, node: process.version, dataFiles: originals.length,
  publicDataBytes: read(dataPath).length, publicDataSHA256: sha256(read(dataPath)),
  articlePeers: article.default_peers.length,
  articleJSONBytes: Buffer.byteLength(articleJSON),
  articleJSONGzipBytes: gzipSync(articleJSON).length,
  observedPeerYears, missingPeerYears, durationStatuses, builtOutput,
  comparedCountries: Object.keys(dataset.formula.countries).length, decompositions,
  yearsPerSimulation: sim.max_horizon_year - sim.base_year + 1,
  scenarios, result: "PASS",
}, null, 2));
