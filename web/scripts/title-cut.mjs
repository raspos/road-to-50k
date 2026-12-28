// A 30 s screening copy. Only the live title is composited here.
// No chart, interaction or browser control is baked into the programme.
import {createServer} from 'vite'
import {createRequire} from 'node:module'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const {chromium}=createRequire(import.meta.url)('playwright')
const root=fileURLToPath(new URL('../',import.meta.url))
const output=resolve(root,'../artifacts/director')
const work=resolve(output,'work')
const layers=resolve(work,'skyline-title')
const fps=24, duration=30, cut=24.75
const count=(duration-cut)*fps
const ff=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y',...args],{cwd:work,stdio:'inherit'})
await mkdir(layers,{recursive:true})

// A dedicated Vite page resolves the real component, CSS and local webfonts.
// No dependency on dist, media seeking, screen capture timing or a spare tab.
const html=`<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<style>
html,body,.showroom.journey{margin:0;background:transparent!important}
.journey:before{display:none}
</style>
<main class="showroom journey"></main>
<script type="module">
import {createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import Title from '/src/film/Title.tsx'
import '/src/film/film.css'
import '/src/film/watch.css'
import '/src/film/reading.css'
const root=createRoot(document.querySelector('main'))
window.drawAt=t=>flushSync(()=>root.render(createElement(Title,{t})))
window.drawAt(0)
</script>
</html>`
const server=await createServer({
  root,configFile:false,cacheDir:resolve(layers,'vite-cache'),logLevel:'error',
  optimizeDeps:{entries:['src/film/Title.tsx'],include:['react','react-dom','react-dom/client','react/jsx-dev-runtime']},
  server:{host:'127.0.0.1',port:5377,watch:null,hmr:false},
  esbuild:{jsx:'automatic'},
  plugins:[{name:'screening-title',transformIndexHtml:{order:'pre',handler:()=>html}}]
})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  page.on('pageerror',error=>console.error(error.message))
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('.city-title')
  const faces=await page.evaluate(async()=>{
    const loaded=await Promise.all([
      document.fonts.load('530 129px SerifKR','5만 달러, 그 이후'),
      document.fonts.load('690 40px Outfit','databrew')
    ])
    await document.fonts.ready
    return loaded.map(set=>set.length)
  })
  assert(faces.every(Boolean),'Title webfonts are missing')
  for(let i=0;i<count;i++){
    await page.evaluate(t=>window.drawAt(t),cut+i/fps-duration)
    await page.screenshot({omitBackground:true,path:resolve(layers,String(i).padStart(3,'0')+'.png')})
  }
}finally{
  await browser?.close()
  await server.close()
}

// The original master already carries the new opening mix. Stream-copy that
// exact AAC track while superimposing the title on frames 594 through 719.
const file=resolve(output,'Opening-Title.mp4')
ff('-filter_complex_threads','3','-threads','3','-i',resolve(root,'public/edition/intro.mp4'),
   '-itsoffset',String(cut),'-framerate',String(fps),'-i',resolve(layers,'%03d.png'),
   '-filter_complex','[0:v][1:v]overlay=eof_action=pass:repeatlast=0:enable=gte(t\\,24.75),format=yuv420p,setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709[v]',
   '-map','[v]','-map','0:a:0','-t',String(duration),'-map_metadata','0',
   '-c:v','libx264','-preset','veryfast','-crf','15','-g','48','-threads','4',
   '-c:a','copy','-movflags','+faststart',file)
const meta=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]))
const {streams:[video,audio]}=meta
assert.equal(Number(video.nb_frames),duration*fps)
assert.equal(video.r_frame_rate,'24/1')
assert.equal(Number(video.duration),duration)
assert.equal(Number(audio.duration),duration)
ff('-threads','3','-xerror','-i',file,'-f','null','-')
ff('-ss','24','-i',file,'-vf','fps=2,scale=640:360,tile=3x4','-frames:v','1','-q:v','2',resolve(layers,'review.jpg'))
console.log(file)
