// Inspect the same chapter transitions at different viewport sizes using real scroll positions.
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
 for(const [width,height] of [[390,844],[1366,768],[320,568],[844,390],[768,1024]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<900,hasTouch:width<900})
  const q=selector=>p.locator(selector).first()
  p.setDefaultTimeout(12500)
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  const shot=async name=>p.screenshot({path:dir+'work/v4-v6'+name+'-'+width+'.jpg',quality:86})
  await p.goto(root)
  await p.waitForFunction(()=>document.querySelector('.opening video')?.currentTime>.12)
  assert.equal(await q('.opening').innerText(),'')
  assert(await q('.opening video').evaluate(v=>v.videoWidth===(innerWidth<=innerHeight&&innerWidth<=900?960:1920)))
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>document.querySelector('main').dataset.time==='0.000')
  await p.evaluate(()=>document.fonts.ready)
  await p.waitForTimeout(850)
  await shot('title')
  assert(await q('.cover-actions').isVisible())
  const observations=[]
  for(const [screen,name] of [[3.26,'lamp'],[4.33,'growth'],[5.55,'rise'],[6.15,'rates'],[7.8,'income'],[8.4,'join'],[9.31,'hit'],[10.42,'eleven'],[10.91,'question'],[12.6,'seven'],[14.35,'split'],[15.3,'world'],[17.2,'japan'],[19.3,'waterfall'],[22.2,'rich'],[23.94,'irish'],[24.64,'star'],[25.27,'pharma'],[26.13,'margin'],[27.28,'sgp'],[28.05,'prod'],[28.2,'capacity'],[29.6,'chips'],[30.5,'service'],[31.4,'nfi'],[32.45,'pop'],[33.3,'fx'],[35.25,'base'],[37,'sim'],[38.55,'ending'],[40.3,'last']]){
    await p.evaluate(s=>scrollTo(0,s*document.documentElement.clientHeight),screen)
    await p.waitForFunction(s=>Math.abs(scrollY-s*document.documentElement.clientHeight)<2,screen)
    await p.waitForTimeout(170)
    if(name==='last')await q('.conclusion').waitFor()
    await shot(name)
    observations.push(await p.evaluate(name=>{
      const stage=document.querySelector('main')
      const rect=document.querySelector('.reel-visual')?.getBoundingClientRect()
      const outside=[...document.querySelectorAll('.journey-head,.reel-graphic .reel-data,.world-chart,.reel-caption,.country-key,.live-sim,.live-sim-result,.measure-field,.film-question h1,.reader-foot')].filter(el=>{
        if(el.closest('[aria-hidden=true]'))return false
        const r=el.getBoundingClientRect()
        return r.width&&r.height&&(r.right>innerWidth+3||r.left< -3||r.bottom>innerHeight+2||r.top< -2)
      }).map(el=>el.className)
      const header=document.querySelector('.journey-head')
      return {name,t:stage.dataset.time,mode:stage.dataset.mode,outside,headerOverflow:header.scrollWidth-header.clientWidth,blank:!rect&&name!=='last'}
    },name))
  }
  const bad=observations.filter(x=>x.outside.length||x.headerOverflow>4||x.blank)
  console.log(width,JSON.stringify(bad),errors)
  runs.push({width,height,observations})
  await p.close()
 }
 assert.equal(errors.length,0)
 assert(!runs.some(r=>r.observations.some(s=>s.outside.length||s.headerOverflow>4||s.blank)))
 await writeFile(dir+'watch-tests.json',JSON.stringify({runs,errors},null,2))
}finally{await browser.close();server.httpServer.close()}
