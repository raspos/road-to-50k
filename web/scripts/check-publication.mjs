import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dist = new URL("../dist/", import.meta.url);
const read = name => readFile(new URL(name, dist), "utf8");
const film = await read("index.html");
assert.ok(film.includes("5만 달러의 자격"));
assert.ok(film.includes("const introSec=10;"));
assert.ok(film.includes("const lengthSec=448;"));
assert.ok(film.includes("우리는 이 소득을 지켜낼 힘을 갖췄을까."));
assert.ok(film.includes('id="sExperiment"'));
assert.ok(film.includes('id="sEnding"'));
assert.ok(film.includes('id="sCredits"'));
assert.match(film, /<section id="front">\s*<div id="seriesMark"><img src="(?:\.\/|\/)?media\/brewmentary-0728\.png"/);

assert.ok(film.includes('<dt>기획·제작</dt><dd>김원</dd>'));
assert.ok(film.includes('<dt>영상</dt><dd>정인혜·권다빈</dd>'));
assert.ok(film.includes("BREWMENTARY-003-0728.mp4"));
assert.doesNotMatch(film, /alleyBrand|watch-0748|한강의 불꽃과 타이틀/);
assert.doesNotMatch(film,/시사용|시사본|비공개|noindex|data-endline|마지막 문구 비교|5만 달러, 그 이후/);
assert.equal((film.match(/<video\s[^>]*\bsrc="[^"]+\.mp4"/g) ?? []).length, 21);
const media = new Set(Array.from(film.matchAll(/(?:\.\/|\/)?media\/[\w.-]+\.(?:mp4|m4a|jpg|woff2)\b/g), m=>m[0].replace(/^\.?\//,"")));
assert.equal(media.size, 40);
const { stat, readdir } = await import("node:fs/promises");
assert.ok((await stat(new URL("media/brewmentary-0728.png",dist))).size>0);
// The landing control must still open the complete film if app startup fails.
assert.match(film, /<a id="begin" href="(?:\.\/|\/)?watch-0728\.mp4"/);
const movie = new URL('watch-0728.mp4', dist);
assert.ok((await stat(movie)).size > 0);
const { open } = await import("node:fs/promises");
const file = await open(movie);
try {
  const header = Buffer.alloc(256);
  await file.read(header, 0, header.length, 0);
  assert.ok(header.includes("ftyp") && header.includes("moov"), "Use a fast-start MP4");
} finally { await file.close(); }
for (const file of media) assert.ok((await stat(new URL(file, dist))).size > 0, file);
assert.match(film, /poster="(?:\.\/|\/)?media\/intro-start-0728\.jpg"/);
assert.doesNotMatch(film, /<img\s[^>]*\ssrc="media\/[^"]+\.jpg"/);
for (const src of media) {
  if (!/\.(mp4|m4a)$/.test(src)) continue;
  const small = await stat(new URL(src.replace("media/", "media/mobile/"), dist));
  assert.ok(small.size > 0 && small.size < (await stat(new URL(src, dist))).size, src);
}
assert.match(film, /<style id="feature-type" media="not all">/);
for (const name of ["road-opening", "road-sans", "road-serif"]) {
  assert.ok((await stat(new URL("media/mobile/" + name + ".woff2", dist))).size > 0);
}
for (const name of await readdir(new URL("edition/", dist))) {
  assert.doesNotMatch(name,/\.(?:m4a|mp4|vtt|jpg|webp)$|^(?:places|photos|script\.md)$/);
}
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
assert.ok(film.includes('<link rel="canonical" href="' + canonical + '"'));
assert.ok(html.includes('<link rel="canonical" href="' + canonical + 'analysis.html"'));
assert.ok(html.includes('다큐멘터리 〈5만 달러의 자격〉 보기'));
assert.ok(html.includes("나라의 평균과 가계의 지갑"));
assert.ok(html.includes("반도체 수출 다음에 볼 숫자"));
assert.ok(html.includes(Math.round(data.hero.gni_per_capita_usd).toLocaleString("en-US")));
assert.ok(!html.includes("신년" + "기획"));
assert.ok((await read("sitemap.xml")).includes("<loc>" + canonical + "</loc>"));
assert.ok((await read("robots.txt")).includes(canonical + "sitemap.xml"));
console.log("Verified seven prerendered chapters, published data, internal navigation and discovery metadata.");
