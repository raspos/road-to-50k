const tabsHere = (await listBrowserTabs()).filter(t => t.url.startsWith("http://127.0.0.1:4185/"));
if (tabsHere.length) await attachBrowserTab(tabsHere[0].targetId); else await openTab("http://127.0.0.1:4185/#simulator");
const controls = () => snapshot(page,{interactive:true,selector:"#simulator"});
for (const [w,h] of [[1440,900],[390,844]]) {
  await page.setViewportSize({width:w,height:h});
  console.log((await controls()).tree);
  const read = () => page.evaluate(()=>({
    result: document.querySelector(".income-result").innerText.replace(/\s+/g," "),
    active: document.querySelector('.income-presets [aria-pressed="true"]')?.textContent,
    selectedYear: document.querySelector(".income-readout").innerText,
    slider: document.getElementById("sim-real-growth").value,
    targetSizes: Array.from(document.querySelectorAll("#simulator button, #simulator input, #simulator summary")).filter(e=>e.getBoundingClientRect().height>0).map(e=>+e.getBoundingClientRect().height.toFixed(2)),
  }));
  const check = async (id, expected) => {
    const result=await read();
    if(!result.result.includes(expected)) throw Error(id+" unexpected: "+result.result);
    if(result.targetSizes.some(h=>h<44)) throw Error(id+" small control "+JSON.stringify(result.targetSizes));
    console.log(JSON.stringify({width:w,test:id,...result}));
  };
  const button = name => page.locator("#simulator button").filter({hasText:name});
  await button("기준값으로 초기화").click(); console.log((await controls()).diff);
  await check("reset-first","55,296");
  await button("고성장").click(); console.log((await controls()).diff);
  await check("high","70,913");
  await button("저성장").click(); console.log((await controls()).diff);
  await check("low","45,823");
  await button("기준값으로 초기화").click(); console.log((await controls()).diff);
  await check("reset","55,296");
  await page.locator("#sim-real-growth").press("End");console.log((await controls()).diff);
  await check("growth-maximum","73,890");
  await page.locator(".income-disclosure summary").first().click();console.log((await controls()).diff);
  await page.locator("#sim-pop").press("Home");console.log((await controls()).diff);
  console.log(JSON.stringify({width:w,test:"advanced",...await read()}));
  await button("기준값으로 초기화").click();console.log((await controls()).diff);
  await page.locator("#sim-fx-rate").press("End");console.log((await controls()).diff);
  await check("not-reached","미도달");
  await page.locator(".income-row").first().click();console.log((await controls()).diff);
  const row=await read();
  if(!row.selectedYear.includes("30,262")) throw Error("Historical selection failed");
  console.log(JSON.stringify({width:w,test:"historic",...row}));
  await page.locator(".income-disclosure summary").first().click();console.log((await controls()).diff);
}
