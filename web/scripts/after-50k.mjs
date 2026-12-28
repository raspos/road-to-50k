import {preview} from 'vite'
import {createRequire} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const dir='../artifacts/director/'
await mkdir(dir,{recursive:true})
const server=await preview({preview:{host:'127.0.0.1',port:5273}})
const b=await chromium.launch({channel:'chrome'})
const root=server.resolvedUrls.local[0]
const errors=[],runs=[]
try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 p.on('pageerror',e=>errors.push(e.message))
 const c=await p.context().newCDPSession(p)
 await c.send('Network.enable')
 await c.send('Network.setCacheDisabled',{cacheDisabled:true})
 await c.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:625000,uploadThroughput:200000})
 await p.addInitScript(()=>{
   window.events=[]
   for(const type of ['playing','error','waiting','stalled','ended'])
    document.addEventListener(type,e=>{
     const v=e.target
     if(v instanceof HTMLVideoElement && v.closest('.opening')){
      const q=v.getVideoPlaybackQuality()
      window.events.push({type,t:v.currentTime,ms:Math.round(performance.now()),frames:q.totalVideoFrames,dropped:q.droppedVideoFrames})
     }
    },true)
 })
 await p.goto(root,{waitUntil:'domcontentloaded'})
 // The city title appears while the last film frames are still moving.
 // The browser may detach the video just before dispatching "ended".
 await p.waitForSelector('.opening video',{timeout:30000})
 const opening=await p.locator('.opening video').elementHandle()
 await p.waitForSelector('.city-title',{timeout:75000})
 assert(await opening.evaluate(v=>v.muted&&v.duration===30&&v.videoWidth===960))
 await p.waitForSelector('.cover-actions',{timeout:30000})
 assert(await opening.evaluate(v=>v.currentTime>29.9))
 assert.equal(await p.locator('.journey').getAttribute('data-mode'),'read')
 const events=await p.evaluate(()=>window.events)
 console.log('5Mbps',events)
 assert(events.some(e=>e.type==='playing')&&!events.some(e=>e.type==='error'))
 await c.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1})
 await p.locator('.cover-actions button:last-child').click()
 await p.waitForSelector('.world-chart')
 await p.locator('.reader-foot .stage-notes').click()
 await p.locator('.sheet-nav button:first-child').click()
 await p.waitForSelector('#film-sources')
 assert.match(await p.locator('#film-sources').innerText(),/AI 재현/)
 for(const width of [390,1440]){
  await p.setViewportSize({width,height:width===390?844:900})
  await p.goto(root+'?read&width='+width+'#ireland')
  await p.waitForSelector('#ireland .ie-note')
  await p.evaluate(()=>document.fonts.ready)
  await p.locator('.ie-note button').click()
  const pick=p.locator('#decompose .lab-switch button')
  assert.equal(await pick.count(),4)
  assert.equal(await pick.nth(2).getAttribute('aria-pressed'),'true')
  const periods=[]
  for(const item of await pick.all()){
    await item.click()
    assert.equal(await item.getAttribute('aria-pressed'),'true')
    periods.push([await item.innerText(),await p.locator('#decompose .lab-total').innerText()])
  }
  const out=[]
  await p.locator('.contents a[href="#ireland"]').click()
  await p.locator('.topics a[href="#retention"]').click()
  for(const iso of ['IRL','NOR']){
    if(iso==='NOR'){
      await p.locator('.contents a[href="#ireland"]').click()
      await p.locator('.topics a[href="#retention"]').click()
    }
    const button=p.locator('#retention .lab-links button').filter({hasText:iso==='IRL'?'아일랜드':'노르웨이'}).first()
    await button.click()
    await p.waitForTimeout(250)
    out.push([iso,await p.locator('.lab-outcome').innerText()])
  }
  await p.locator('.contents a[href="#ireland"]').click()
  await p.locator('.topics a[href="#retention"]').click()
  await p.waitForTimeout(300)
  await p.screenshot({path:dir+'retained-'+width+'.jpg',quality:89})
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
  console.log(width,periods,out)
  runs.push({width,periods,out})
 }
 assert.deepEqual(errors,[])
 await writeFile(dir+'ireland-check.json',JSON.stringify({mbps:5,latencyMs:80,events,runs,errors},null,2))
}finally{await b.close();server.httpServer.close()}
