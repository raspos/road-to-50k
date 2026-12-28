import {preview} from 'vite'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await preview({preview:{host:'127.0.0.1',port:5369}})
const root=server.resolvedUrls.local[0]
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:800}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  window.marks=[]
  for(const type of ['playing','error','waiting','stalled','ended'])document.addEventListener(type,e=>{
   const v=e.target
   if(v instanceof HTMLVideoElement) window.marks.push({type,t:v.currentTime,muted:v.muted,ms:Math.round(performance.now()),frames:v.getVideoPlaybackQuality().totalVideoFrames})
  },true)
 })
 await p.goto(root)
 await p.waitForFunction(()=>document.querySelector('.opening video')?.currentTime>0)
 await p.waitForSelector('.reading',{timeout:45000})
 assert.equal(await p.locator('.front').evaluate(e=>e.getBoundingClientRect().top),0)
 assert.equal(await p.locator('article').count(),6)
 await p.waitForTimeout(1500)
 const events=await p.evaluate(()=>window.marks)
 console.log(events,errors)
 assert(events.find(e=>e.type==='ended'&&e.t===30))
 await p.goto(root+'?read#keep')
 await p.waitForSelector('.st-structure select')
 await p.waitForTimeout(550)
 console.log('keep',await p.locator('#keep').evaluate(e=>e.getBoundingClientRect().top))
 await p.goto(root+'?read#ireland')
 await p.waitForSelector('#ireland .ie-streak')
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForFunction(()=>Math.abs(document.getElementById('ireland').getBoundingClientRect().top)<120)
 await p.goto(root+'?read#future')
 await p.waitForTimeout(300)
 assert(await p.locator('#future').evaluate(e=>e.getBoundingClientRect().top<100))
 const disabled=await b.newPage()
 await disabled.addInitScript(()=>{HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'));const setAttribute=Element.prototype.setAttribute;Element.prototype.setAttribute=function(key,value){if(key.toLowerCase()!=='autoplay')return setAttribute.call(this,key,value)};Object.defineProperty(HTMLMediaElement.prototype,'autoplay',{set(){},get(){return false}})})
 await disabled.goto(root)
 await disabled.waitForSelector('.opening .reveal, .opening.reveal',{timeout:5000})
 assert(await disabled.locator('.opening video').evaluate(v=>v.paused))
 await disabled.locator('[aria-label="인트로 건너뛰기"]').click()
 await disabled.waitForSelector('.reading')
 await writeFile('../artifacts/director/playback.json',JSON.stringify({events,errors,autoplayDenied:'skip',deepLinks:['keep','ireland','future']},null,2))
}finally{await b.close();server.httpServer.close()}
