// Hold and resume a single stage, then exercise the data-first route.
import {preview} from 'vite'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await preview({preview:{host:'127.0.0.1',port:5370}})
const url=server.resolvedUrls.local[0]
const b=await chromium.launch({channel:'chrome'})
const log=[],errors=[]
try{
 for(const [width,height] of [[1366,768],[390,844],[320,568],[844,390]]){
   const p=await b.newPage({viewport:{width,height}})
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(13000)
   await p.goto(url+'#watch=165')
   const q=s=>p.locator(s).first()
   const film=q('.reel-media'),svg=await q('.world-chart svg').elementHandle()
   await p.waitForFunction(()=>document.querySelector('.reel-media').currentTime>165.1)
   await q('.show-modes button:last-child').click()
   const t=await film.evaluate(v=>v.currentTime)
   assert(await film.evaluate(v=>v.paused))
   assert(await svg.evaluate(s=>s.isConnected))
   const marker=await svg.evaluate(s=>[s.querySelector('[data-country="IRL"] .live-head').cx.baseVal.value,+[...s.querySelectorAll('line')].at(-1).getAttribute('x1')])
   assert(Math.abs(marker[0]-marker[1])<1,JSON.stringify(marker))
   const choose=q('[aria-label="데이터 장면 선택"]')
   const stops=await choose.locator('option').count()
   assert.equal(stops,24)
   let pos=-1
   const views=[]
   for(let i=0;i<stops;i++){
     await choose.selectOption(String(i))
     await p.waitForFunction(pos=>{const v=document.querySelector('.reel-media');return v.paused&&!v.seeking&&v.currentTime>pos},pos)
     pos=await film.evaluate(v=>v.currentTime)
     assert(await film.evaluate(v=>v.isConnected))
     const view=await p.evaluate(()=>{
       const stage=document.querySelector('.reel-visual')
       const dock=document.querySelector('.reel-controls')
       const label=document.querySelector('.stage-select').firstChild.textContent
       const nodes=[...stage.querySelectorAll('button, input, [role=slider], [role=button]')].filter(e=>!e.closest('[inert]')&&e.getBoundingClientRect().width)
       const sc=stage.querySelector('[data-scene]')?.dataset.scene
       const rect=stage.getBoundingClientRect()
       const outside=[...stage.querySelectorAll('.reel-body:not([aria-hidden]), .reel-caption, .live-sim,.live-sim-result,.country-key,.reel-chapter,.stage-notes,.reel-body:not([aria-hidden]) .reel-plot')].filter(el=>{
         const r=el.getBoundingClientRect()
         return r.height&&r.width&&(r.right>innerWidth+1||r.left<0||r.bottom>rect.bottom+5||r.top<rect.top-4)
       }).map(el=>el.className)
       return {sc,label,controls:nodes.length,overhang:dock.scrollWidth-dock.clientWidth,outside}
     })
     views.push(view)
     assert(view.controls>0)
     assert.equal(await p.locator('.reading:visible').count(),0)
     assert.equal(view.outside.length,0,JSON.stringify(view))
     assert(view.overhang<=2)
     if(i===2){
       const yr=q('.income-pairs input')
       await yr.press('ArrowLeft')
       assert.equal(await yr.inputValue(),'2024')
     }
     if(i===3){
       assert(await svg.evaluate(s=>s.isConnected))
       for(const id of ['일본','아일랜드','스위스']){
         await q('.country-key button').locator('..').getByRole('button',{name:id,exact:false}).click()
         await q('.world-chart').press('ArrowRight')
         assert(await film.evaluate((v,t)=>v.paused&&Math.abs(v.currentTime-t)<.03,pos))
       }
     }
   }
   await q('[aria-label="이전 데이터"]').click()
   await p.waitForSelector('.live-sim')
   const inputs=p.locator('.live-sim input')
   assert.equal(await inputs.count(),5)
   for(let i=0;i<5;i++){
     const before=await q('.live-sim-result b').innerText()
     await inputs.nth(i).press('ArrowUp')
     assert.notEqual(await q('.live-sim-result b').innerText(),before)
   }
   await q('.show-modes button:first-child').click()
   await p.waitForFunction(()=>{const v=document.querySelector('.reel-media');return !v.paused&&v.currentTime>289.7&&v.currentTime<292})
   if(width>1000){
     const input=q('.show-dock input')
     const r=await input.boundingBox()
     await p.mouse.move(r.x+r.width*.8,r.y+11)
     await p.mouse.down()
     await p.mouse.move(r.x+24,r.y+11,{steps:15})
     await p.mouse.up()
     await p.waitForSelector('.opening video')
     const second=await q('.opening video').evaluate(v=>v.currentTime)
     assert(second<12,second)
   }
   log.push({width,height,views})
   console.log(width, '24 stops, 5 knobs, same playhead',views.filter(v=>v.overhang>2||v.outside.length))
   await p.close()
 }
 assert.deepEqual(errors,[])
 await writeFile('../artifacts/director/continuity.json',JSON.stringify(log,null,2))
}finally{await b.close();server.httpServer.close()}
