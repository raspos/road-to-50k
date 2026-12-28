import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dist = new URL("../dist/", import.meta.url);
const read = name => readFile(new URL(name, dist), "utf8");
const film = await read("index.html");
assert.ok(film.includes("5만 달러, 그 이후"));
const html = await read("analysis.html");
const data = JSON.parse(await read("data/road_to_50k_data.json"));
const canonical = "https://50k.databrew.co.kr/";
const sections = ["cover", "race", "dna", "formula", "simulator", "illusion", "epilogue"];
for (const id of sections) {
  assert.ok(html.includes('id="' + id + '"'), "Missing prerendered chapter " + id);
  assert.ok(html.includes('href="#' + id + '"'), "Missing chapter link " + id);
}
assert.match(html, /<html lang="ko">/);
assert.match(html, /<script type="application\/ld\+json">/);
assert.ok(html.includes('<link rel="canonical" href="' + canonical + '"'));
assert.ok(html.includes("나라의 평균과 가계의 지갑"));
assert.ok(html.includes("반도체 수출 다음에 볼 숫자"));
assert.ok(html.includes(Math.round(data.hero.gni_per_capita_usd).toLocaleString("en-US")));
assert.ok(!html.includes("신년" + "기획"));
assert.ok((await read("sitemap.xml")).includes("<loc>" + canonical + "</loc>"));
assert.ok((await read("robots.txt")).includes(canonical + "sitemap.xml"));
console.log("Verified seven prerendered chapters, published data, internal navigation and discovery metadata.");
