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
  assert(await q('.title-black').evaluate(el=>Number(getComputedStyle(el).opacity)>.75))
  await shot('title')
  await q('.show-tools button').click()
  assert(await media.evaluate(v=>!v.muted))
  await q('.show-tools button').click()
  await q('.reel-controls button:nth-child(2)').click()
  assert(await media.evaluate(v=>v.paused))
  const seek=async t=>{
    await q('.show-dock input').evaluate((el,t)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,t);el.dispatchEvent(new Event('input',{bubbles:true}))},t)
    await p.waitForFunction(t=>{let v=document.querySelector('.reel-media');return !v.seeking&&Math.abs(v.currentTime-t)<.06},t)
    await p.waitForTimeout(130)
  }
  const log=[]
  for(const [t,name] of [[7.9,'chapter'],[23.5,'rise'],[32,'rates'],[42,'accounts'],[58,'eleven'],[79,'seven'],[94,'split'],[105,'dots'],[136.8,'waterfall'],[144,'fx'],[174,'irish'],[181,'gni'],[188,'tech'],[196,'fall'],[215,'labor'],[237,'service'],[285.8,'shock'],[313,'end']]){
   await seek(t)
   if(name==='fx'||name==='fall'||name==='gni'||name==='labor')assert(await q('.reel-axis i').evaluate(el=>el.getBoundingClientRect().width>2))
   await shot(name)
   log.push(await p.evaluate(()=>{
    const g=document.querySelector('.reel-visual')
    const box=g.getBoundingClientRect()
    const bad=[...g.querySelectorAll('.reel-caption, .reel-data,.reel-values,.reel-bars,b,.reel-plot,.reel-lights')].filter(el=>{const r=el.getBoundingClientRect();return r.right>innerWidth+2||r.left<0||r.bottom>box.bottom+4||r.top<box.top-5}).map(el=>el.className)
    return {text:g.innerText.slice(-70),bad}
   }))
  }
  console.log(width,'overflow',JSON.stringify(log.map(x=>x.bad).filter(x=>x.length)))
  await seek(57.9)
  await q('.sparks button[aria-label^="일본"]').click()
  assert.match(await q('.reel-caption').innerText(),/2013년 이탈/)
  await q('.reel-plot').click()
  assert(await media.evaluate(v=>v.paused))
  await q('.show-tools button').click()
  await p.waitForFunction(()=>document.querySelector('audio')?.currentTime>.25)
  await q('.show-modes button:first-child').click()
  await p.waitForFunction(()=>document.querySelector('audio').paused)
  assert(await media.evaluate(v=>!v.paused&&v.currentTime>57.8&&v.currentTime<62))
  await q('.show-tools button').click()
  await q('.reel-controls button:nth-child(2)').click()
  await seek(164)
  const cx=()=>q('.live-head').getAttribute('cx')
  const before=await cx()
  await q('.reel-controls button:nth-child(2)').click()
  await p.waitForTimeout(1550)
  assert.notEqual(before,await cx())
  await q('.show-modes button:nth-child(2)').click()
  await p.waitForSelector('#ireland .ie-note')
  const left=await media.evaluate(v=>v.currentTime)
  assert(await media.evaluate(v=>v.paused))
  await q('.ie-dates button:last-child').click()
  assert.match(await q('.ie-note').innerText(),/38,743/)
  await shot('experience')
  await q('.show-modes button:first-child').click()
  await p.waitForFunction(t=>document.querySelector('.reel-media').currentTime>t+.1,left)
  assert(await media.evaluate((v,t)=>v.currentTime<t+2,left))
  await q('.show-modes button:nth-child(2)').click()
  assert.match(await q('.ie-note').innerText(),/38,743/)
  const interactive={}
  for(const id of ['chase','outlook','income','peers','japan','conditions','club','paths','line','examples','ireland','keep','buffer','retention','structure','decompose','korea','simulate']){
    await p.evaluate(x=>{location.hash=x},id)
    await p.waitForSelector('#'+id,{state:'visible'})
    await p.waitForTimeout(95)
    interactive[id]=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    if(['chase','simulate'].includes(id)){await p.waitForTimeout(300);await shot(id)}
  }
  console.log(width,'interactive',JSON.stringify(interactive))
  assert.equal(await p.locator('#simulate .lab-inputs input[type=range]').count(),5)
  await p.locator('#simulate .lab-cases .lab-switch button').nth(4).click()
  assert.match(await q('.lab-outcome').innerText(),/2034년/)
  await q('.show-modes button:first-child').click()
  await p.waitForFunction(()=>document.querySelector('.reel-media').currentTime>164.1)
  await q('.reel-controls button:nth-child(2)').click()
  await seek(317.65)
  await q('.reel-controls button:nth-child(2)').click()
  await p.waitForSelector('.reel-finish')
  await q('.reel-finish button').click()
  await p.waitForSelector('.opening')
  runs.push({width,height,log,interactive,resume:left})
  await p.close()
  console.log(width,'pass',errors)
 }
 assert.equal(errors.length,0)
 await writeFile(dir+'watch-tests.json',JSON.stringify({runs,errors},null,2))
}finally{await browser.close();server.httpServer.close()}
