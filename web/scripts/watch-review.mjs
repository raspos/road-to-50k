import {preview} from 'vite'
import {createRequire} from 'node:module'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const dir='../artifacts/director/'
const server=await preview({preview:{host:'127.0.0.1',port:5345}})
const root=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome'})
const errors=[],runs=[]
try{
 for(const [width,height] of [[390,844],[1440,900],[320,680],[844,390],[768,1024]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<900,hasTouch:width<900})
  const q=selector=>p.locator(selector).first()
  p.setDefaultTimeout(10500)
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  const shot=async name=>p.screenshot({path:dir+'work/v4-'+name+'-'+width+'.jpg',quality:86})
  await p.goto(root)
  await p.waitForFunction(()=>document.querySelector('.opening video')?.currentTime>.12)
  assert.equal(await q('.opening').innerText(),'')
  await q('.opening video').evaluate(v=>{v.currentTime=29.62})
  await p.waitForFunction(()=>document.querySelector('.reel-media')?.currentTime>2.3)
  console.log(width,'auto')
  const media=q('.reel-media')
  assert(await media.evaluate(v=>v.duration===318&&v.muted&&!v.paused))
  const transport=q('.show-dock input')
  assert.equal(await transport.getAttribute('max'),'348')
  const explore=q('.show-modes button:nth-child(2)'),resume=q('.show-modes button:first-child')
  const notes=q('button.stage-notes')
  const closeNotes=async()=>{
    await q('.sheet-nav button[aria-label="자료 닫기"]').click()
    await p.waitForSelector('.reading',{state:'hidden'})
  }
  const hold=async selector=>{
    const chart=await q(selector).elementHandle()
    await explore.click()
    await notes.waitFor()
    assert.equal(await explore.getAttribute('aria-pressed'),'true')
    assert.equal(await p.locator('.reading:visible').count(),0)
    const time=await media.evaluate(v=>v.currentTime)
    assert(await media.evaluate(v=>v.paused))
    assert(await chart.evaluate(el=>el.isConnected&&el.getBoundingClientRect().width>0))
    return {chart,time}
  }
  const continueFrom=async({chart,time})=>{
    assert(await media.evaluate((v,t)=>v.paused&&Math.abs(v.currentTime-t)<.06,time))
    await resume.click()
    await p.waitForFunction(t=>{const v=document.querySelector('.reel-media');return !v.paused&&v.currentTime>t+.1},time)
    assert(await media.evaluate((v,t)=>v.currentTime<t+2,time))
    assert(await chart.evaluate(el=>el.isConnected&&el.getBoundingClientRect().width>0))
    await chart.dispose()
  }
  assert(await q('.title-black').evaluate(el=>Number(getComputedStyle(el).opacity)>.75))
  await shot('title')
  await q('.show-tools button').click()
  assert(await media.evaluate(v=>!v.muted))
  await q('.show-tools button').click()
  await q('.reel-controls button:nth-child(2)').click()
  assert(await media.evaluate(v=>v.paused))
  const seek=async t=>{
    await transport.evaluate((el,t)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,t+30);el.dispatchEvent(new Event('input',{bubbles:true}))},t)
    await p.waitForFunction(t=>{let v=document.querySelector('.reel-media');return !v.seeking&&Math.abs(v.currentTime-t)<.06},t)
    await p.waitForTimeout(130)
  }
  const log=[]
  for(const [t,name] of [[7.9,'chapter'],[23.5,'rise'],[32,'rates'],[42,'accounts'],[58,'eleven'],[79,'seven'],[94,'split'],[105,'dots'],[136.8,'waterfall'],[144,'fx'],[174,'irish'],[181,'gni'],[188,'tech'],[196,'fall'],[215,'labor'],[237,'service'],[285.8,'shock'],[313,'end']]){
   await seek(t)
   if(['fall','gni','labor'].includes(name))assert(await q('.reel-axis i').evaluate(el=>el.getBoundingClientRect().width>2))
   if(name==='waterfall'||name==='fx'){
    const bars=p.locator('.flow-columns [role="button"]')
    assert.equal(await bars.count(),7)
    assert.match(await bars.first().getAttribute('aria-label'),name==='fx'?/^2021 /:/^2011 /)
    assert.match(await bars.last().getAttribute('aria-label'),name==='fx'?/^2022 /:/^2025 /)
    assert(await bars.nth(5).locator('rect').last().evaluate(el=>el.getBoundingClientRect().height>2))
   }
   if(name==='eleven'){
    assert.equal(await p.locator('.country-key button').count(),11)
    assert.match(await q('.hit-count').textContent(),/11\s*→\s*7/)
   }
   if(name==='seven')assert.equal(await p.locator('.lane-text g').count(),7)
   await shot(name)
   log.push(await p.evaluate(()=>{
    const g=document.querySelector('.reel-visual')
    const box=g.getBoundingClientRect()
    const bad=[...g.querySelectorAll('.reel-caption,.reel-data,.reel-values,.reel-bars,b,.reel-plot,.reel-lights,.country-key')].filter(el=>{
      const r=el.getBoundingClientRect()
      return r.width&&r.height&&!el.closest('[aria-hidden="true"]')&&(r.right>innerWidth+2||r.left<0||r.bottom>box.bottom+4||r.top<box.top-5)
    }).map(el=>el.className)
    return {text:g.innerText.slice(-70),bad}
   }))
  }
  console.log(width,'overflow',JSON.stringify(log.map(x=>x.bad).filter(x=>x.length)))
  await seek(57.9)
  await q('.country-key button[aria-label^="일본"]').click()
  assert.match(await q('.reel-caption').innerText(),/2013년 이탈/)
  await q('.world-chart').click()
  assert(await media.evaluate(v=>v.paused))
  await q('.show-tools button').click()
  await p.waitForFunction(()=>document.querySelector('audio')?.currentTime>.25)
  await q('.show-modes button:first-child').click()
  await p.waitForFunction(()=>document.querySelector('audio').paused)
  assert(await media.evaluate(v=>!v.paused&&v.currentTime>57.8&&v.currentTime<62))
  await q('.show-tools button').click()
  await q('.reel-controls button:nth-child(2)').click()
  await seek(164)
  const cx=()=>q('.world-chart [data-country="IRL"] .live-head').getAttribute('cx')
  const before=await cx()
  await q('.reel-controls button:nth-child(2)').click()
  await p.waitForTimeout(1550)
  assert.notEqual(before,await cx())
  const ireland=await hold('.world-chart svg')
  const left=ireland.time
  await q('.world-chart').press('ArrowRight')
  assert.match(await q('.reel-caption').innerText(),/20\d\d년/)
  await notes.click()
  await p.waitForSelector('#ireland .ie-note')
  assert(await media.evaluate(v=>v.paused))
  await q('.ie-dates button:last-child').click()
  assert.match(await q('.ie-note').innerText(),/38,743/)
  await shot('experience')
  await closeNotes()
  await continueFrom(ireland)
  const second=await hold('.world-chart svg')
  await notes.click()
  await p.waitForSelector('#ireland .ie-note')
  assert.match(await q('.ie-note').innerText(),/38,743/)
  const interactive={}
  for(const id of ['chase','outlook','income','peers','japan','conditions','club','paths','line','examples','ireland','keep','buffer','retention','structure','decompose','korea','simulate']){
    await p.evaluate(x=>{location.hash=x},id)
    await p.waitForSelector('#'+id,{state:'visible'})
    await p.waitForTimeout(95)
    interactive[id]=await q('.source-sheet').evaluate(el=>el.scrollWidth-el.clientWidth)
    if(['chase','simulate'].includes(id)){await p.waitForTimeout(300);await shot(id)}
  }
  console.log(width,'interactive',JSON.stringify(interactive))
  assert.equal(await p.locator('#simulate .lab-inputs input[type=range]').count(),5)
  await p.locator('#simulate .lab-cases .lab-switch button').nth(4).click()
  assert.match(await q('.lab-outcome').innerText(),/2034년/)
  await closeNotes()
  await continueFrom(second)
  await q('.reel-controls button:nth-child(2)').click()
  await seek(285.8)
  const inline=await hold('.reel-plot:not(.world-chart) svg')
  const knobs=p.locator('.live-sim input[type="range"]'),result=q('.live-sim-result')
  const shock=q('.live-sim-actions button[aria-pressed]')
  assert.equal(await knobs.count(),5)
  assert.equal(await shock.getAttribute('aria-pressed'),'true')
  assert.match(await result.innerText(),/50,521[\s\S]*2033년 진입.*2034년 이탈.*2035년 복귀/)
  await shot('inlinesim')
  await shock.click()
  assert.match(await result.innerText(),/55,573/)
  await knobs.first().press('ArrowUp')
  assert.equal(await knobs.first().inputValue(),'2.1')
  assert.doesNotMatch(await result.innerText(),/55,573/)
  await q('.live-sim-actions button:last-child').click()
  assert.match(await result.innerText(),/50,521/)
  await continueFrom(inline)
  assert.equal(await p.locator('.live-sim:visible').count(),0)
  await q('.reel-controls button:nth-child(2)').click()
  await seek(317.65)
  await q('.reel-controls button:nth-child(2)').click()
  await p.waitForSelector('.reel-finish')
  await q('.reel-finish button').click()
  await p.waitForSelector('.opening')
  runs.push({width,height,log,interactive,resume:left,simulationResume:inline.time})
  await p.close()
  console.log(width,'pass',errors)
 }
 assert.equal(errors.length,0)
 await writeFile(dir+'watch-tests.json',JSON.stringify({runs,errors},null,2))
}finally{await browser.close();server.httpServer.close()}
