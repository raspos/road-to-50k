import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filmDefault, filmOutlook } from "../src/filmScenario.ts";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const start = html.indexOf("function trialComment(");
const end = html.indexOf("function sTrialDraw(", start);
assert.ok(start >= 0 && end > start, "film caption decision tree exists");
const trialComment = new Function(html.slice(start, end) + "; return trialComment;")();

test("default film scenario retains the verified 2027-2029 values", () => {
  const r = filmOutlook(filmDefault);
  const round = n => Math.round(n);
  assert.equal(round(r.early[0]), 50249);
  assert.equal(round(r.early[1]), 49370);
  assert.equal(round(r.late[1]), 52332);
  assert.equal(round(r.early[2]), 51416);
  assert.equal(r.early[2], r.late[2]);
});

test("early FX shock below 50k differs from delayed shock", () => {
  const message = trialComment(1, -1, 1, 1, 6);
  assert.match(message, /환율이 먼저 오르면 5만 달러 아래/);
  assert.match(message, /한 해 늦게 오르면 5만 달러를 지킬 수/);
});

test("both paths stay above 50k", () => {
  assert.match(trialComment(1, 1, 1, 1, 6), /두 경로 모두 2028년과 2029년 5만 달러를 지킨다/);
});

test("both paths fall below in 2028 and do not recover by 2029", () => {
  assert.match(trialComment(1, -1, -1, -1, 6), /2028년에 5만 달러 아래로 내려가고 2029년에도 회복하지 못한다/);
});

test("both paths fall below in 2028 but recover in 2029", () => {
  assert.match(trialComment(1, -1, 1, -1, 6), /2028년에 5만 달러 아래로 내려간다. 2029년에는 회복한다/);
});

test("2029 remains below the threshold after the shock", () => {
  assert.match(trialComment(1, 1, -1, 1, 6), /2029년에도 두 경로 모두 5만 달러를 회복하지 못한다/);
});

test("zero shock produces identical paths", () => {
  assert.match(trialComment(1, 1, 1, 1, 0), /환율이 오르지 않으면 두 경로는 겹친다/);
});

test("exact 2027 threshold is handled explicitly", () => {
  assert.match(trialComment(0, 1, 1, 1, 6), /2027년 소득은 정확히 5만 달러/);
});

test("exact 2028 threshold is handled explicitly", () => {
  assert.match(trialComment(1, 0, 1, 1, 6), /2028년 1년 뒤 환율이 오르면 정확히 5만 달러/);
});

test("exact 2029 threshold is handled explicitly", () => {
  assert.match(trialComment(1, 1, 0, 1, 6), /2029년에는 두 경로 모두 정확히 5만 달러/);
});

test("below-threshold 2027 starting point is not rounded up to a pass", () => {
  const message = trialComment(-1, -1, -1, -1, 6);
  assert.match(message, /2027년부터 5만 달러에 미치지 못한다/);
  assert.match(message, /2029년에는 두 경로 모두 5만 달러를 넘지 못한다/);
});

test("scene exposes dynamic exchange-rate labels and staged captions", () => {
  assert.match(html, /id="sChartTitle"/);
  assert.match(html, /id="xShockNote"/);
  assert.match(html, /once\(id\('sShock'\),sFixed\(s\.shock\)\+'% · '\+rateBefore\+'원 → '\+rateAfter\+'원'\)/);
  assert.match(html, /5만 달러 진입보다 어려운 건, 5만 달러를 지키는 일이다/);
  assert.match(html, /두 그래프는 왜 다시 만날까\?/);
});
