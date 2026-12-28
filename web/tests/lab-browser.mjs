// Optional component check. Run from web/ with Playwright on NODE_PATH.
import { createRequire } from "node:module";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import assert from "node:assert/strict";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const html = `<!doctype html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.svg">
<style>@font-face{font-family:Pretendard;src:url(/fonts/pretendard.woff2);font-weight:100 900}
@font-face{font-family:Outfit;src:url(/src/fonts/outfit-latin-wght-normal.woff2);font-weight:100 900}
body{margin:0}</style></head><body><div id="app"></div><script type="module">
import React from 'react';
import { createRoot } from 'react-dom/client';
import Lab from '/src/lab/Lab.tsx';
createRoot(document.getElementById("app")).render(React.createElement(Lab,{initial:"paths",
onBack:()=>document.querySelector("body").dataset.back="true"}));
</script></body></html>`;
const server = await createServer({
  configFile:false, cacheDir:"node_modules/.vite-lab",
  optimizeDeps:{entries:["src/lab/Lab.tsx"],include:["react","react-dom/client","react/jsx-dev-runtime"]},
  plugins:[react(),{name:"lab-check", configureServer(s) {
    s.middlewares.use(async (req,res,next)=>{
      if (req.url !== "/__lab") return next();
      res.setHeader("Content-Type","text/html; charset=utf-8");
      res.end(await s.transformIndexHtml("/__lab",html));
    });
  }}], server:{host:"127.0.0.1",port:5208,hmr:false,open:false},
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({executablePath:process.env.CHROME_PATH || undefined});
  for (const [width,height] of [[1440,950],[390,844],[320,720],[768,1024]]) {
    const errors = [];
    const page = await browser.newPage({viewport:{width,height}, isMobile:width<500,hasTouch:width<500, reducedMotion:"reduce"});
    page.on("pageerror",error=>errors.push(error.message));
    page.on("response",response=>{if(response.status()>=400)errors.push(response.url())});
    page.on("console",message=>{if(message.type()==="error") errors.push(message.text())});
    page.setDefaultTimeout(30000);
    const button = name=>page.getByRole("button",{name, exact:true});
    const click = name=>button(name).click();
    async function check(view) {
      await page.evaluate(()=>document.fonts.ready);
      await page.locator(".lab").evaluate(el=>el.scrollTo(0,0));
      const overflow = await page.locator(".lab").evaluate(el=>el.scrollWidth-el.clientWidth);
      assert.ok(overflow<=1, view+" overflow "+overflow+" at "+width);
      assert.deepEqual(errors,[]);
      if (process.env.LAB_SHOTS && [390,1440].includes(width))
        await page.screenshot({path:join(process.env.LAB_SHOTS, "lab-"+width+"-"+view+".jpg"),quality:89});
    }
    await page.goto(server.resolvedUrls.local[0]+"__lab");
    await page.locator(".lab-metrics").first().waitFor().catch(async err=>{
      console.log("Page failure",errors,await page.locator("body").innerText());
      throw err;
    });
    await check("paths");
    await click("3만 기준");
    await page.getByRole("slider",{name:"그래프 시점"}).press("Home");
    assert.match(await page.locator(".lab-readout").first().innerText(),/2014/);
    assert.match(await page.locator(".lab-readout").first().innerText(),/1991/);
    await click("5만 기준");
    assert.match(await page.locator(".lab-warn").first().innerText(),/진입 기록이 없어/);
    await click("일본과 캐나다의 진입 이후");
    await page.getByRole("slider",{name:"그래프 시점"}).press("Home");
    assert.match(await page.locator(".lab-readout").innerText(),/50,540/);
    await click("첫 국가 선택, 일본");
    await page.getByRole("searchbox").fill("FIN");
    await page.getByRole("searchbox").press("Enter");
    assert.match(await page.locator(".lab-metrics").first().innerText(),/2009 · 2012 · 2015/);
    await click("비교 국가 선택, 캐나다");
    await page.getByRole("searchbox").fill("GIB");
    await page.getByRole("searchbox").press("Enter");
    assert.match(await page.locator(".lab-warn").innerText(), /관측값이 없습니다/);
    await click("핀란드 소득 분해 →");
    await click("분해 국가 선택, 핀란드");
    await page.getByRole("searchbox").fill("한국");
    await page.getByRole("searchbox").press("Enter");
    await click("2021–2022");
    assert.match(await page.locator(".lab-total").innerText(), /2,644/);
    assert.match(await page.locator(".lab-bars").innerText(), /4,439/);
    await check("factors");
    await click("유지 조건");
    await page.locator(".retention").waitFor();
    await check("retention");
    const r=page.locator(".retention");
    assert.match(await r.innerText(),/22.83%/);
    assert.match(await r.innerText(),/1.22%/);
    await click("집단 중앙값");
    assert.match(await r.innerText(),/24.20%/);
    await click("진입 후 5년");
    assert.match(await r.innerText(),/26곳/);
    await click("5년 누적");
    await click("진입 후 15년");
    await r.locator("select").first().selectOption("NOR");
    assert.match(await r.locator(".ret-name").first().innerText(),/노르웨이/);
    await click("진입 후 10년");
    await r.locator("select").first().selectOption("DNK");
    await r.locator(".lab-links button").first().click();
    assert.match(await page.locator(".lab-outcome").innerText(),/2037년/);
    for (const [name,year] of [["기준",2033],["성장 가속",2032],["원화 강세",2031],["저성장·원화 약세",2039],["환율 충격",2035],["진입 후 이탈",2033]]) {
      await click(name);
      assert.match(await page.locator(".lab-outcome").innerText(),new RegExp(String(year)));
    }
    assert.match(await page.locator(".lab-outcome").innerText(),/2034년[\s\S]+2035년/);
    await check("future");
    await page.getByRole("slider",{name:"실질 GDP 성장률"}).press("End");
    assert.match(await page.locator(".lab-inputs").innerText(),/직접 설정/);
    await click("2060년까지");
    await click("출처·방법");
    await check("method");
    await click("시뮬레이션");
    assert.match(await page.locator(".lab-inputs").innerText(),/직접 설정/);
    await click("본편으로");
    assert.equal(await page.locator("body").getAttribute("data-back"),"true");
    await page.close();
    console.log(width+"×"+height+": passed");
  }
} finally {
  await browser?.close();
  await server.close();
}
