// From web/, run node scripts/playback.mjs against a fresh Vite build.
// Set PUBLIC_URL to screen the published film instead. Never seek or speed up.
import {preview} from 'vite'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const {chromium}=createRequire(import.meta.url)('playwright')
const published=process.env.PUBLIC_URL?.trim()
const output=fileURLToPath(new URL('../../artifacts/director/',import.meta.url))
const work=join(output,'work')
const report=join(published?work:output,published?'playback-audible.json':'playback.json')
const viewport={width:1280,height:800}
// Elapsed score seconds. The stage clock starts at -30, ends at 318.
const shots=[
  2,4,6,8,11,15,18,21,24,26,29,30,34,39,49,53,59,72,78,83,89,
  94,105,118,131,137,149,157,166,172,177,188,202,209,216,225,233,241,
  248,257,267,276,285,293,298,309,319,327,332,337,341,345,348
]

// Observe the mixed signal after the application's gains. The analyser's output
// stays disconnected. This neither changes volume nor opens an audio input.
function instrument(){
  const log=window.screening={events:[],chapters:[],scenes:[],samples:[],probeErrors:[],
    changedTrack:false,restarts:[],jumps:[],rateChanged:false,scoreMuted:false,unmutedVideo:false}
  let meter,buffer,score,previous,second=-1
  if(window.AudioNode){
    const original=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(...args){
      const result=Reflect.apply(original,this,args)
      if(args[0]===this.context.destination){
        try{
          if(!meter){
            meter=this.context.createAnalyser()
            meter.fftSize=4096
            buffer=new Float32Array(meter.fftSize)
          }
          Reflect.apply(original,this,[meter])
        }catch(e){log.probeErrors.push(e.message)}
      }
      return result
    }
  }
  const file=m=>(m.currentSrc||m.src||'').split('/').pop().split('?')[0]
  const elapsed=()=>Number(document.querySelector('main[data-time]')?.dataset.time)+30
  const round=x=>Math.round(x*1000)/1000
  for(const name of ['play','playing','pause','ended','waiting','stalled','error','seeking','ratechange','emptied']){
    document.addEventListener(name,e=>{
      const m=e.target
      if(!(m instanceof HTMLMediaElement))return
      const media=file(m)
      log.events.push({name,media,elapsed:round(elapsed()),position:round(m.currentTime),
        ms:Math.round(performance.now()),muted:m.muted,frames:m.getVideoPlaybackQuality?.().totalVideoFrames,
        error:m.error?.message})
      if(media==='score.m4a'&&elapsed()>5&&m.currentTime<.3&&['playing','seeking','emptied'].includes(name))
        log.restarts.push(round(elapsed()))
      if(m.playbackRate!==1)log.rateChanged=true
    },true)
  }
  function sample(){
    const stage=document.querySelector('main[data-time]')
    const a=stage?.querySelector('audio[src$="score.m4a"]')
    if(!a)return
    score??=a
    if(score!==a)log.changedTrack=true
    const t=Number(stage.dataset.time),now=round(t+30),sec=Math.floor(now)
    const act=stage.dataset.act,scene=stage.querySelector('[data-scene]')?.dataset.scene
    if(act!=null&&log.chapters.at(-1)!==act)log.chapters.push(act)
    if(scene!=null&&log.scenes.at(-1)!==scene)log.scenes.push(scene)
    const video=[...stage.querySelectorAll('video')].find(v=>!v.paused)
    if(video&&!video.muted)log.unmutedVideo=true
    if(a.playbackRate!==1||video&&video.playbackRate!==1)log.rateChanged=true
    if(now>5&&now<346&&(a.muted||a.volume===0))log.scoreMuted=true
    if(previous){
      if(now<previous.now-.05)log.jumps.push({from:previous.now,to:now})
      if(previous.music>4&&a.currentTime<.3)log.restarts.push(now)
    }
    previous={now,music:a.currentTime}
    if(sec!==second){
      second=sec
      log.samples.push({elapsed:now,time:t,ms:Math.round(performance.now()),act,scene,
        mode:stage.dataset.mode,score:round(a.currentTime),paused:a.paused,ready:a.readyState,
        video:video?file(video):null,clip:video?round(video.currentTime):null,
        graph:!!stage.querySelector('.reel-visual svg,.live-sim'),rmsMaxDb:null})
    }
    if(meter){
      const row=log.samples.at(-1)
      row.context=meter.context.state
      meter.getFloatTimeDomainData(buffer)
      let sum=0
      for(const value of buffer)sum+=value*value
      const db=Math.round(100*Math.log10(Math.max(1e-12,sum/buffer.length)))/10
      row.rmsMaxDb=Math.max(row.rmsMaxDb??-120,db)
    }
  }
  setInterval(sample,100)
  window.lastSample=sample
}

const result={started:new Date().toISOString(),viewport,speed:1,shots:[],errors:[],ok:false}
let server,browser,page
await mkdir(work,{recursive:true})
try{
  if(!published)server=await preview({preview:{host:'127.0.0.1',port:5369}})
  const url=result.url=published||server.resolvedUrls.local[0]
  console.log('Screening',url,'at 1x. Elapsed captures:',shots.join(', '))
  browser=await chromium.launch({channel:'chrome'})
  page=await browser.newPage({viewport,reducedMotion:'no-preference',deviceScaleFactor:1})
  page.on('pageerror',e=>result.errors.push(e.message))
  page.on('response',r=>{
    if(r.status()>=400&&new URL(r.url()).origin===new URL(url).origin&&
       ['document','script','stylesheet','media','image','fetch','font'].includes(r.request().resourceType()))
      result.errors.push(r.status()+' '+r.url())
  })
  await page.addInitScript(instrument)
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  const stage=page.locator('main[data-time]')
  await page.waitForFunction(()=>document.querySelector('.opening video')?.currentTime>.05,null,{timeout:45000})
  await page.mouse.move(200,240)
  await page.mouse.move(960,690,{steps:4})
  const controls=page.locator('.lead-tools')
  await controls.getByRole('button',{name:'소리 켜기'}).click({timeout:12000})
  await controls.locator('.lead-auto[aria-pressed="false"]').click({timeout:8000})
  result.enabledAt=30+Number(await stage.getAttribute('data-time'))
  assert(result.enabledAt<25,'Could not select guided playback before the title')
  assert.equal(await stage.getAttribute('data-mode'),'guided')
  assert(await controls.getByRole('button',{name:'소리 끄기'}).isVisible())
  await page.mouse.move(1,1)
  // For a full visual review, retain a frame per elapsed second as well.
  // No seeking, no video clock overrides, no changes to the work itself.
  const timeline=process.env.SCREEN_ALL?Array.from({length:348},(_,i)=>i+1):shots
  for(const target of timeline){
    await page.waitForFunction(time=>Number(document.querySelector('main[data-time]')?.dataset.time)+30>=time,
      target,{polling:70,timeout:45000})
    if(!shots.includes(target)){
      await page.screenshot({path:join(work,'v4-air'+target+'-1280.jpg'),type:'jpeg',quality:76,timeout:12000})
      continue
    }
    if(target===348)await page.locator('.conclusion').waitFor({state:'visible'})
    const at=await stage.evaluate(el=>({time:+el.dataset.time,mode:el.dataset.mode,
      score:el.querySelector('audio').currentTime,scene:el.querySelector('[data-scene]')?.dataset.scene}))
    const filename='v4-air'+target+'-1280.jpg'
    await page.screenshot({path:join(work,filename),type:'jpeg',quality:88,timeout:12000})
    result.shots.push({target,filename,...at})
    console.log(filename,'data-time',at.time,'score',at.score.toFixed(2),at.mode)
  }
  result.conclusion=await page.locator('.conclusion h1').innerText()
  Object.assign(result,await page.evaluate(()=>{window.lastSample();return window.screening}))
  const active=result.samples.filter(s=>s.elapsed>=5&&s.elapsed<345)
  const measured=active.filter(s=>s.rmsMaxDb!==null)
  const signal=measured.filter(s=>s.context==='running'&&s.rmsMaxDb>-80)
  const advancing=active.filter(s=>!s.paused&&s.ready>=2&&Math.abs(s.elapsed-s.score)<1.5)
  const videos=[...new Set(result.samples.map(s=>s.video).filter(Boolean))]
  const faults=result.events.filter(e=>e.name==='error')
  result.audio={source:'score.m4a',duration:await page.locator('audio[src$="score.m4a"]').evaluate(a=>a.duration),
    mode:measured.length?'post-gain Web Audio RMS':'media clock only',
    measured:measured.length,audible:signal.length,active:active.length,inSync:advancing.length,
    low:measured.filter(s=>s.rmsMaxDb<=-80).map(s=>s.elapsed),
    peakDrift:Math.max(...active.map(s=>Math.abs(s.elapsed-s.score))),
    seeks:result.events.filter(e=>e.media==='score.m4a'&&e.name==='seeking').length}
  result.videos=videos
  result.wallSeconds=(result.samples.at(-1).ms-result.samples[0].ms)/1000
  console.log({chapters:result.chapters,scenes:result.scenes,videos,audio:result.audio,errors:result.errors})
  assert.deepEqual(result.errors,[])
  assert.deepEqual(faults,[])
  assert.deepEqual(result.jumps,[])
  assert.deepEqual(result.restarts,[])
  assert(!result.changedTrack&&!result.rateChanged&&!result.scoreMuted&&!result.unmutedVideo)
  assert.equal(result.audio.duration,348)
  assert(active.length>=330&&advancing.length>=active.length*.97,'Missing or unsynchronized soundtrack')
  assert(!measured.length||signal.length>=measured.length*.97,'No sustained signal at the gain outputs')
  assert(active.every(s=>s.mode==='guided'),'Unexpected interruption of guided playback')
  assert(result.samples.some(s=>s.graph),'No live visualization observed')
  assert.deepEqual(result.chapters,['0','1','2','3','4','5','6','7'])
  assert.deepEqual(videos,['intro.mp4',...Array.from({length:5},(_,i)=>'bridge-'+(i+1)+'.mp4'),'ending.mp4'])
  assert.match(result.conclusion,/새로운 출발선/)
  result.ok=true
}catch(error){
  result.failure=String(error.stack||error)
  if(page&&!page.isClosed())Object.assign(result,await page.evaluate(()=>window.screening).catch(()=>({})))
  throw error
}finally{
  result.finished=new Date().toISOString()
  await browser?.close()
  server?.httpServer.close()
  await writeFile(report,JSON.stringify(result,null,2)+'\n')
  console.log('Report',report)
}
