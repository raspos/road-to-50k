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
   if(v instanceof HTMLVideoElement)window.marks.push({type,track:v.className||"intro",t:v.currentTime,muted:v.muted,ms:Math.round(performance.now()),frames:v.getVideoPlaybackQuality().totalVideoFrames})
  },true)
  window.chapters=[];window.scenes=[]
  const watch=new MutationObserver(()=>{
   const el=document.querySelector('.showroom:not([hidden])')
   const s=el?.querySelector('[data-scene]')?.dataset.scene
   if(s&&window.scenes.at(-1)!==s)window.scenes.push(s)
   if(el&&window.chapters.at(-1)!==el.dataset.act)window.chapters.push(el.dataset.act)
  })
  watch.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-act','hidden','data-scene']})
 })
 await p.goto(root)
  await p.waitForFunction(()=>document.querySelector('.opening video')?.currentTime>0)
 assert.equal(await p.locator('.opening').innerText(),'')
 if(process.env.WITH_SOUND){
   await p.mouse.click(408,321)
   await p.locator('.opening [aria-label="소리 켜기"]').click()
   assert(await p.locator('.opening video').evaluate(v=>!v.muted))
 }
 await p.waitForFunction(()=>document.querySelector('.title-black')&&document.querySelector('.reel-media')?.currentTime>1,null,{timeout:52000})
 console.log('Intro advanced to title')
 if(process.env.WITH_SOUND)assert(await p.locator('.reel-media').evaluate(v=>!v.muted))
 await p.waitForFunction(()=>document.querySelector('.live-head')&&document.querySelector('.reel-media').currentTime>12)
 const x=await p.locator('.live-head').first().getAttribute('cx')
 await p.waitForFunction(start=>Number(document.querySelector('.live-head')?.getAttribute('cx'))>Number(start)+20,x)
 const rate=Number(process.env.TEST_RATE||1)
 if(rate!==1)await p.locator('.reel-media').evaluate((v,r)=>{v.playbackRate=r},rate)
 if(rate===1&&process.env.CAPTURE){
   for(const s of [19,30,42,46,49,51,55,59,68,74,79,84,93,101,109,120,123,126,135,143,151,162,168,174,181,188,196,206,215,226,237,245,254,264,274,283,291,297,309,315]){
     await p.waitForFunction(t=>document.querySelector('.reel-media').currentTime>=t,s)
     await p.screenshot({path:'../artifacts/director/work/v4-run'+s+'-1280.jpg',quality:86})
   }
 }
 await p.waitForSelector('.reel-finish',{timeout:385000})
 await p.waitForFunction(()=>document.querySelector('.reel-media').ended)
 const {events,chapters,scenes}=await p.evaluate(()=>({events:window.marks,chapters:window.chapters,scenes:window.scenes}))
 console.log({events,chapters,scenes,errors});assert.equal(scenes.length,33)
 assert(events.some(e=>e.type==='ended'&&e.t===30))
 assert(events.some(e=>e.type==='ended'&&e.t===318))
 assert.deepEqual(chapters,['0','1','2','3','4','5','6','7'])
 await p.goto(root+'?read#ireland')
 await p.waitForSelector('#ireland .ie-streak')
 await p.goto(root+'?read#future')
 await p.waitForSelector('.lab-future')
 const disabled=await b.newPage()
 await disabled.addInitScript(()=>{HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'));const setAttribute=Element.prototype.setAttribute;Element.prototype.setAttribute=function(key,value){if(key.toLowerCase()!=='autoplay')return setAttribute.call(this,key,value)};Object.defineProperty(HTMLMediaElement.prototype,'autoplay',{set(){},get(){return false}})})
 await disabled.goto(root)
 await disabled.waitForSelector('.opening.reveal',{timeout:5000})
 await disabled.locator('[aria-label="인터랙티브 열기"]').click()
 await disabled.waitForSelector('.world-chart')
 assert.deepEqual(errors,[])
 await writeFile('../artifacts/director/'+(process.env.SCREEN_LOG||(process.env.WITH_SOUND?'playback-audible':'playback'))+'.json',JSON.stringify({rateAfter12s:rate,events,chapters,scenes,errors,autoplayDenied:'interactive available',deepLinks:['ireland','future']},null,2))
}finally{await b.close();server.httpServer.close()}
