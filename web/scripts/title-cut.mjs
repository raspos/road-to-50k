// Render only the typography for the review copy. The documentary renders all charts live.
import {preview} from 'vite'
import {createRequire} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await preview({preview:{host:'127.0.0.1',port:5377}})
const dir=resolve('../artifacts/director/work')
const ff=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y',...args],{cwd:dir,stdio:'inherit'})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
 await p.goto(server.resolvedUrls.local[0]+'#watch=0')
 await p.waitForSelector('.title-black')
 await p.addStyleTag({content:'.show-dock,.show-head{display:none!important}'})
 await p.evaluate(()=>document.fonts.ready)
 await mkdir(dir+'/card',{recursive:true})
 for(let i=0;i<144;i++){
   await p.evaluate(async f=>{
     const v=document.querySelector('.reel-media')
     if(!f)return
     await new Promise(ok=>{v.addEventListener('seeked',ok,{once:true});v.currentTime=f/24})
     await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
   },i)
   await p.screenshot({path:dir+'/card/'+String(i).padStart(3,'0')+'.png'})
 }
}finally{await b.close();server.httpServer.close()}
ff('-framerate','24','-i','card/%03d.png','-an','-vf','format=yuv420p,setparams=range=tv:colorspace=bt709:color_trc=bt709:color_primaries=bt709',
   '-c:v','libx264','-crf','13','-threads','3','-pix_fmt','yuv420p','-video_track_timescale','12288','card.mp4')
await writeFile(dir+'/screen.txt',"file 'threshold.mp4'\nfile 'card.mp4'\n")
ff('-f','concat','-safe','0','-i','screen.txt','-i','threshold.wav','-map','0:v','-map','1:a',
   '-map_metadata','0','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',
   '-metadata','comment=AI reconstruction and circuit graphics 6.25 to 22.75 s. 1950 Seoul US Army Signal Corps 111-ADC-8403 Courtesy: National Archives and Records Administration. Seoul: Jueon Kim via Pexels. Sound score. See docs/intro.md.','../Opening-Title.mp4')
ff('-xerror','-i','../Opening-Title.mp4','-f','null','-')
console.log('Opening-Title.mp4')
