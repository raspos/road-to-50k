// Run after npm run build. PUBLIC_URL may point to a deployed edition.
// The standalone check reuses every action in an offline browser context.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL,fileURLToPath} from 'node:url'
const {chromium}=createRequire(import.meta.url)('playwright')

async function journey(p,url){
 const q=s=>p.locator(s)
 const stage=q('.journey'),plot=q('.world-chart'),caption=q('.reel-caption')
 const manual=q('.show-modes button').nth(1),play=q('.show-modes button').first()
 const at=()=>stage.evaluate(el=>({time:+el.dataset.time,mode:el.dataset.mode,y:scrollY}))
 const waitForMode=mode=>p.waitForFunction(m=>document.querySelector('.journey')?.dataset.mode===m,mode)
 const waitForTime=(a,b=Infinity)=>p.waitForFunction(([a,b])=>{
   const n=Number(document.querySelector('.journey')?.dataset.time)
   return n>=a&&n<b
 },[a,b])
 const hold=async()=>{
   await manual.click()
   await waitForMode('read')
   assert.equal(await q('.reading:visible').count(),0)
   return at()
 }
 const same=async pos=>assert.deepEqual(await at(),pos,'Exploration moved the documentary')
 // Use real share links to skip long gaps. No private state or media is scrubbed.
 const link=async t=>{
   await p.evaluate(t=>{location.hash='watch='+t},t)
   await waitForMode('guided')
   await waitForTime(t,t+3)
 }
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(18000)
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
 await p.waitForFunction(()=>document.querySelector('.opening video')?.currentTime>.15)
 assert(await p.evaluate(()=>document.documentElement.scrollHeight>35*innerHeight))
 await p.keyboard.press('Escape')
 await waitForTime(0,.01)
 assert.match(await q('.city-title h1').innerText(),/5만 달러/)
 await q('.cover-actions button').nth(1).click()
 await waitForTime(13,13.01)
 const original=await q('.world-chart svg').elementHandle()
 const connected=async()=>{
   assert(await original.evaluate(el=>el.isConnected&&el===document.querySelector('.world-chart svg')),'Shared SVG was replaced')
 }
 const resume=async pos=>{
   await same(pos)
   await play.click()
   await waitForMode('guided')
   await waitForTime(pos.time+.15,pos.time+2)
   const now=await at()
   assert(now.y>pos.y&&now.time<pos.time+2,'Playback restarted or jumped')
   await connected()
 }

 // Wheel down and back over the real document, then drag the year cursor.
 const start=await at()
 await p.mouse.move(250,355)
 await p.mouse.wheel(0,264)
 await waitForTime(start.time+1)
 const down=await at()
 assert(down.y>start.y&&down.mode==='read')
 await p.mouse.wheel(0,-264)
 await waitForTime(start.time-.1,start.time+.1)
 assert(Math.abs((await at()).y-start.y)<2)
 const box=await plot.boundingBox()
 const year=async()=>Number(await plot.getAttribute('aria-valuenow'))
 await p.mouse.move(box.x+box.width*.43,box.y+box.height*.58)
 await p.mouse.down()
 const first=await year()
 await p.mouse.move(box.x+box.width*.76,box.y+box.height*.58,{steps:6})
 await p.mouse.up()
 assert(await year()>first+8)
 const picked=await year()
 await plot.press('ArrowLeft')
 assert.equal(await year(),picked-1)
 const cursor=await at()
 await q('.journey-tools [aria-label="소리 켜기"]').click()
 await p.waitForFunction(()=>document.querySelectorAll('audio')[1]?.currentTime>.1)
 await resume(cursor)
 await p.waitForFunction(()=>{
   const [score,bed]=document.querySelectorAll('audio')
   return !score.paused&&bed.paused&&Math.abs(score.currentTime-30-Number(document.querySelector('.journey').dataset.time))<1
 })
 await p.mouse.wheel(0,90)
 await waitForMode('await')
 const held=await at()
 await waitForMode('guided')
 await waitForTime(held.time+.15,held.time+2)
 await p.mouse.wheel(0,80)
 await q('.cancel-resume').click()
 await waitForMode('read')
 console.log('OK  Intro, title, wheel, year drag, soundtrack, timed resume and cancellation')

 await link(30)
 const fx=await hold()
 const bands=q('.fx-chart button'),rate=q('.fx-chart input')
 for(const [i,expected] of [[0,1388.7],[1,1407]]){
   await bands.nth(i).click()
   assert.match(await bands.nth(i).locator('b').innerText(),/50,000/)
   assert(Math.abs(Number(await rate.inputValue())-expected)<.6)
 }
 const oldRate=Number(await rate.inputValue())
 const oldAmount=await bands.last().locator('b').innerText()
 await rate.press('ArrowUp')
 assert(Number(await rate.inputValue())>oldRate)
 assert.notEqual(await bands.last().locator('b').innerText(),oldAmount)
 await same(fx)
 await q('.reader-foot [aria-label="다음으로"]').click()
 await waitForTime(34.8,34.81)
 await p.keyboard.press('PageDown')
 await waitForTime(43,43.01)
 const income=await at()
 const ireland=q('.income-pairs button').last()
 await ireland.click()
 assert.match(await caption.innerText(),/아일랜드/)
 const pair=await ireland.innerText()
 await q('.income-pairs input').press('ArrowLeft')
 assert.equal(await q('.income-pairs input').inputValue(),'2024')
 assert.notEqual(await ireland.innerText(),pair)
 await same(income)
 console.log('OK  FX thresholds, slider, next scene and GDP/GNI year')

 await link(57.7)
 await q('.country-key button[aria-label^="일본"]').click()
 await waitForMode('await')
 await q('.cancel-resume').click()
 const peer=await at()
 assert.equal(peer.mode,'read')
 assert.match(await caption.innerText(),/2013년 이탈/)
 await plot.press('ArrowRight')
 assert.equal(await year(),2014)
 for(const [country,iso,returned] of [['아일랜드','IRL','2016'],['스위스','CHE','2003']]){
   await q('.country-key').getByRole('button',{name:country,exact:true}).click()
   assert.match(await caption.innerText(),new RegExp(returned+'년 복귀'))
   assert.equal(await q('.world-chart [data-country="'+iso+'"]').count(),1)
 }
 await q('.country-key button').first().click()
 assert.equal(await q('.country-key button').count(),11)
 assert.match((await q('.hit-count').innerText()).replace(/\s/g,''),/11→7/)
 await same(peer)
 await connected()

 await link(135.7)
 const japan=await hold()
 const factors=q('.flow-columns [role=button]')
 assert.equal(await factors.count(),7)
 for(const label of ['실질성장','물가','해외소득','인구','환율']){
   await q('.flow-columns [aria-label^="'+label+' "]').click()
   assert((await caption.innerText()).startsWith(label))
 }
 await q('.stage-notes').click()
 await q('#japan .lab-total').waitFor()
 assert.match(await q('#japan .lab-total').innerText(),/12,235/)
 await q('.sheet-nav [aria-label="장면으로 돌아가기"]').click()
 await q('.reading').waitFor({state:'hidden'})
 await resume(japan)
 await link(143)
 await hold()
 await q('.flow-columns [aria-label^="2022 "]').waitFor()
 console.log('OK  11 → 7, three countries, five Japan factors, source sheet and Korea waterfall')

 await link(194.7)
 const crisis=await hold()
 const post=await q('.measure-post').first().elementHandle()
 await q('.measure-year').click()
 assert.match(await q('.measure-year').innerText(),/2008/)
 await post.click()
 assert.match(await caption.innerText(),/5만 달러/)
 await same(crisis)
 await link(244)
 const transfers=await hold()
 await q('.measure-post').last().click()
 assert.match(await caption.innerText(),/아일랜드/)
 await same(transfers)
 await p.keyboard.press('PageDown')
 await waitForTime(246.6,246.61)
 await p.keyboard.press('PageDown')
 await waitForTime(255,255.01)
 assert.match(await q('.measures .reel-data').innerText(),/15~64세/)
 await connected()

 await link(285.2)
 const future=await hold()
 const knobs=q('.live-sim input[type=range]'),result=q('.live-sim-result')
 assert.equal(await knobs.count(),5)
 assert.match(await result.innerText(),/50,521[\s\S]*2034년 이탈/)
 await q('.live-sim-actions [aria-pressed]').click()
 assert.match(await result.innerText(),/55,573/)
 for(let i=0;i<5;i++){
   const before=await result.locator('b').innerText()
   await knobs.nth(i).press('ArrowUp')
   assert.notEqual(await result.locator('b').innerText(),before,'Unresponsive variable '+i)
 }
 await q('.live-sim-actions button').last().click()
 assert.match(await result.innerText(),/50,521[\s\S]*2034년 이탈/)
 await resume(future)
 assert.equal(await q('.live-sim').count(),0)
 await link(315.5)
 await p.waitForFunction(()=>document.querySelector('.interlude video')?.readyState>=2)
 await q('.reel-finish').waitFor()
 assert.equal((await at()).time,318)
 // Manual arrival at the last pixel during playback must not arm a restart.
 await link(310)
 await p.keyboard.press('End')
 await q('.reel-finish').waitFor()
 await waitForMode('read')
 const last=await at()
 await p.waitForTimeout(4200)
 await same(last)
 assert.equal(last.time,318)
 assert.deepEqual(errors,[])
 console.log('OK  Ireland 2008/09, income, population, five simulation variables, FX shock, same SVG and end')
}

export async function check(url){
 let server,browser,page
 try{
   if(!url){
     const {preview}=await import('vite')
     server=await preview({root:fileURLToPath(new URL('..',import.meta.url)),preview:{host:'127.0.0.1',port:5370,open:false}})
     url=server.resolvedUrls.local[0]
   }
   const offline=url.startsWith('file:')
   browser=await chromium.launch({channel:'chrome'})
   page=await browser.newPage({viewport:{width:1366,height:768},offline,reducedMotion:'no-preference'})
   console.log(offline?'Offline HTML':url)
   await journey(page,url)
 }catch(error){
   if(page)console.error(await page.evaluate(()=>({mode:document.querySelector('.journey')?.dataset.mode,time:document.querySelector('.journey')?.dataset.time,caption:document.querySelector('.reel-caption')?.innerText})).catch(()=>null))
   throw error
 }finally{
   await browser?.close()
   server?.httpServer.close()
 }
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await check(process.env.PUBLIC_URL)
