import {createRoot} from 'react-dom/client'
import {memo,useState,useEffect,useLayoutEffect,useRef,lazy,Suspense} from 'react'
import Cinema,{Icon} from './Cinema'
import Motion from './Motion'
import {Inspector,type Selection,ease} from './Graphics'
import {actAt,acts,stopAt,stops,duration,pageId,library,timeFor,topic,type Library} from './program'
import './film.css'
import './watch.css'
import './story-graphs.css'
import './stage.css'

const Article=memo(lazy(()=>import('./Article')), (a,b)=>a.data===b.data&&a.page===b.page)
const legacy=/^#(cover|race|dna|formula|simulator|illusion|epilogue|story)$/
const params=new URLSearchParams(location.search)
const deep=location.hash.slice(1)
const asTime=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const seekFrom=(id:string)=>id==='end'?300:Math.max(0,Math.min(duration-0.1,Number(id.split('=')[1])||0))
const isWatch=(id:string)=>/^(title|end|watch(?:=.+)?)$/.test(id)
const linked=!isWatch(deep)&&!!(deep||params.has('read'))
const lead=30
const total=lead+duration
const start=linked?stops[stopAt(timeFor(pageId(deep)))][1]:isWatch(deep)?seekFrom(deep):-lead
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
if(legacy.test(location.hash))location.replace('./analysis.html'+location.search+location.hash)
else{
 history.scrollRestoration='manual'
 createRoot(document.getElementById('root')!).render(<Edition/>)
}

// Programme time is relative to the title so previously shared #watch links
// remain frame-accurate. The transport includes the 30 s portrait/landscape lead.
function Edition(){
 const [page,setPage]=useState(pageId(deep)), [readOnce,setReadOnce]=useState(linked)
 const [reading,openNotes]=useState(linked),[hands,inspect]=useState(linked)
 const [audible,sound]=useState(false), [primed,prime]=useState(start>=0)
 const [db,save]=useState<Library>(), [error,fail]=useState(false)
 const [paused,stop]=useState(true), [menu,showMenu]=useState(false)
 const [t,clock]=useState(start)
 const [scrub,preview]=useState<number|null>(null)
 const scrubbing=useRef(false)
 const time=scrub??(lead+t)
 const [selected,pick]=useState<Selection>()
 const ambience=useRef<HTMLAudioElement>(null)
 const film=useRef<HTMLVideoElement>(null)
 const sheet=useRef<HTMLDivElement>(null)
 const next=useRef<number|null>(Math.max(0,start))
 const position=useRef(start)
 const [captions,cc]=useState(true)
 const opening=t<0
 const part=actAt(t),scene=stopAt(t),over=t>=duration-.025
 const [broken,mediaError]=useState(false)
 const [exposed,show]=useState(false)
 const timer=useRef(0)
 const exploring=hands||reading
 const moving=useRef(!linked&&!reduced.matches)
 const prepare=()=>prime(true)
 function reveal(){
   show(true)
   clearTimeout(timer.current)
   timer.current=window.setTimeout(()=>show(false),2600)
 }
 function readData(){
   fail(false)
   library().then(save).catch(()=>fail(true))
 }
 useEffect(()=>{if(primed)readData()},[primed])
 function reset(){
   pick(undefined);inspect(false);openNotes(false);showMenu(false)
 }
 function changeHash(id:string){
   history.replaceState(null,'',location.pathname+location.search+(id?'#'+id:''))
 }
 function seek(s:number){
   reset()
   const v=film.current
   const dest=Math.max(-lead,Math.min(duration,s))
   position.current=dest;clock(dest)
   if(dest<0){v?.pause();next.current=0;return}
   prepare()
   if(v&&v.readyState>0){v.currentTime=dest;next.current=null}
   else next.current=dest
 }
 // Keep pointer capture on the transport until the reader releases it,
 // including a drag across the beginning of the title and into the lead.
 function scrubTo(value:number){
   const dest=value-lead
   if(scrubbing.current&&dest<0){preview(value);return}
   preview(null);seek(dest)
   if(hands&&dest>=6)freeze()
 }
 function play(){
   const v=film.current
   if(!v)return
   if(over&&position.current>=duration-.025){intro();return}
   if(reading||location.hash&&!isWatch(location.hash.slice(1)))mark()
   reset();moving.current=true
   if(v.error){mediaError(false);v.load()}
   v.play().catch(e=>{
     if(!v.isConnected||e.name==='AbortError')return
     if(!v.muted&&e.name==='NotAllowedError'){
        v.muted=true;sound(false);v.play().catch(()=>stop(true))
     }else stop(true)
   })
 }
 function toggle(){if(film.current?.paused)play();else film.current?.pause()}
 function mark(){changeHash('watch='+Math.floor(Math.max(0,position.current)*10)/10)}
 function watch(s:number,route=true){
   moving.current=true
   seek(s)
   if(route)mark()
   if(!opening&&db)play()
 }
 function freeze(v?:Selection){
   moving.current=false
   film.current?.pause()
   if(v)pick(v)
   inspect(true);showMenu(false)
 }
 function explore(){
   if(opening||t<6||over){seek(22.9);mark()}
   freeze()
 }
 function visit(index:number){
   const stop=stops[index]
   if(!stop)return
   seek(stop[1]);mark();freeze()
 }
 function jump(i:number){
   if(!hands||!i){watch(acts[i].at);return}
   visit(stopAt(i===2?67.6:i===3?123:i===4?146:acts[i].at))
 }
 function interact(id:string){
   freeze()
   prepare();setPage(pageId(id));setReadOnce(true);openNotes(true)
 }
 function intro(){
   moving.current=true;changeHash('');seek(-lead)
 }
 useLayoutEffect(()=>{
   if(reading)sheet.current?.scrollTo(0,0)
 },[page,reading])
 useLayoutEffect(()=>{
  if(opening||!db)return
  const v=film.current!
  if(next.current!=null&&v.readyState>0){v.currentTime=next.current;next.current=null}
  if(moving.current)play()
  let raf=0,last=-1
  function sync(){
    if(!v.seeking&&next.current==null&&v.readyState>=2&&Math.abs(last-v.currentTime)>=1/48){
      last=v.currentTime;position.current=last;clock(last)
    }
    raf=requestAnimationFrame(sync)
  }
  raf=requestAnimationFrame(sync)
  return ()=>cancelAnimationFrame(raf)
 },[opening,db])
 useEffect(()=>{
   function route(){
     if(legacy.test(location.hash)){location.replace('./analysis.html'+location.search+location.hash);return}
     const id=location.hash.slice(1)
     if(isWatch(id))watch(seekFrom(id),false)
     else if(id||params.has('read')){if(opening)seek(stops[stopAt(timeFor(pageId(id)))][1]);interact(id)}
     else intro()
   }
   function keys(e:KeyboardEvent){
     if(opening||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented)return
     if(e.key==='Escape'&&menu){contents();return}
     if(e.key==='Escape'&&reading){openNotes(false);return}
     if(menu||reading||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
     if(exploring&&e.key==='Escape'){play();return}
     if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();toggle();reveal()}
     if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(position.current+(e.key==='ArrowRight'?5:-5));reveal()}
   }
   function visibility(){if(document.hidden)film.current?.pause()}
   window.addEventListener('hashchange',route)
   window.addEventListener('keydown',keys)
   document.addEventListener('visibilitychange',visibility)
   return ()=>{window.removeEventListener('hashchange',route);window.removeEventListener('keydown',keys);document.removeEventListener('visibilitychange',visibility)}
 },[opening,menu,reading,exploring,over,!!db])
 // Fade to the quiet sustain of the same score while the frame is held.
 useEffect(()=>{
   const a=ambience.current!,v=film.current!
   if(!a||!v)return
   let anim=0
   function update(){
     const want=audible&&exploring&&!document.hidden
     cancelAnimationFrame(anim)
     if(want&&a.paused){a.volume=0;void a.play().catch(()=>{})}
     if(document.hidden||!audible){a.pause();v.volume=1;return}
     if(!want&&a.paused){v.volume=1;return}
     const start=performance.now(),from=a.volume
     function tick(n:number){
       const k=ease((n-start)/(want?300:680))
       a.volume=from+((want?1:0)-from)*k
       v.volume=1-.85*a.volume
       if(k<1)anim=requestAnimationFrame(tick)
       else if(!want)a.pause()
     }
     anim=requestAnimationFrame(tick)
   }
   update()
   document.addEventListener('visibilitychange',update)
   return ()=>{cancelAnimationFrame(anim);document.removeEventListener('visibilitychange',update)}
 },[audible,exploring,primed,opening])
 const askSound=()=>{
   const v=film.current!
   v.muted=audible;sound(!audible)
   if(!exploring&&!menu&&v.paused&&!over)play()
 }
 const resumeMenu=useRef(false)
 function contents(){
   if(!menu){resumeMenu.current=!film.current?.paused;film.current?.pause()}
   else if(resumeMenu.current)play()
   showMenu(!menu)
 }
 const visible=paused||menu||exposed||exploring||scrub!=null
 return <div className={'showroom'+(visible?' expose':'')+(!captions?' no-cc':'')} data-inspect={exploring} data-act={part}
  onPointerMove={e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY))reveal()}} onPointerDown={reveal}>
  {opening&&<Cinema intro startAt={lead+t} prepare={primed?undefined:prepare} leave={()=>watch(0)} explore={explore} audible={audible} sound={sound}/>}
  {!opening&&<header data-title={part===0} className={'show-head '+(visible?'expose':'')}>
   <button className="show-logo" aria-label="인트로 처음부터" onClick={intro}>databrew<span>.</span><small>BREWMENTARY</small></button>
   <div className="show-modes" role="group" aria-label="감상 방식">
    <button aria-pressed={!exploring} onClick={()=>{if(paused||exploring)play()}}>
     <Icon name="play"/>{exploring?'이어보기':'자동재생'}</button>
    <button aria-pressed={exploring} onClick={()=>{if(reading)openNotes(false);else explore()}}>
      <svg width="16" height="16" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden><path d="M2 5H18M2 15H18"/><path d="M7 1V9M13 11V19" strokeWidth="3"/></svg>인터랙티브</button>
   </div>
   <div className="show-tools">
    <button aria-label={audible?'소리 끄기':'소리 켜기'} onClick={askSound}><Icon name={audible?'sound':'mute'}/></button>
    {reading?<button className="show-source" onClick={()=>interact('credits')}>출처</button>:
     <button aria-label={menu?'목차 닫기':'목차 열기'} aria-expanded={menu} onClick={contents}>
      <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6"><path d={menu?'M4 4L20 20M4 20L20 4':'M2 5H22M2 12H22M2 19H22'}/></svg>
     </button>}
   </div>
  </header>}
  {primed&&<audio ref={ambience} src="./edition/explore.m4a" loop preload="auto"/>}
  {primed&&<>
    <video className="reel-media" ref={film} src="./edition/documentary.mp4" muted={!audible} playsInline disablePictureInPicture
      aria-label="본편 영상과 음악" preload="auto"
      onLoadedMetadata={e=>{if(next.current!=null){e.currentTarget.currentTime=next.current;next.current=null}}}
      onPlay={()=>stop(false)} onPause={()=>stop(true)} onEnded={()=>clock(duration)}
      onError={()=>mediaError(true)}/>
    {!opening&&db&&!broken&&<>
      <div className="reel-wash" aria-hidden />
      <div className="reel-back" aria-hidden style={{opacity:ease((t-7)/3)*ease((300-t)/4)}}/>
      <div className="reel-visual" onClick={e=>{if(!hands||e.target===e.currentTarget)toggle()}}
       onPointerDownCapture={e=>{if(!hands&&(e.target as Element).closest('.reel-body :is(button, input, [role="button"], [role="slider"], .world-chart), .country-key'))film.current?.pause()}}
       inert={reading||menu}>
       {over?<div className="reel-act"><small>BREWMENTARY</small><h1>5만 달러, 그 이후</h1>
       <div className="reel-finish"><button onClick={e=>{e.stopPropagation();intro()}}>처음부터 다시 보기</button><button onClick={e=>{e.stopPropagation();explore()}}>직접 체험하기 →</button></div></div>:
       <Inspector.Provider value={{selected,active:hands,select:freeze}}><Motion t={t} data={db} active={hands} notes={()=>interact(topic(t))}/></Inspector.Provider>}
      </div>
      <footer className="show-dock" inert={reading||menu}>
       <input aria-label="다큐 재생 위치" type="range" min="0" max={total} step=".1" value={time}
        style={{backgroundSize:(time/total*100)+'% 2px'}}
        onPointerDown={e=>{scrubbing.current=true;e.currentTarget.setPointerCapture(e.pointerId)}}
        onPointerUp={e=>{scrubbing.current=false;if(+e.currentTarget.value<lead)scrubTo(+e.currentTarget.value)}}
        onPointerCancel={()=>{scrubbing.current=false;preview(null)}}
        onChange={e=>scrubTo(+e.target.value)}/>
       <div className="reel-controls">
        <button aria-label={hands?"이전 데이터":"이전 장"} disabled={hands&&scene===0} onClick={()=>hands?visit(scene-1):part===0?intro():jump(part-1)}><Icon name="skip"/></button>
        <button aria-label={paused?'재생':'일시정지'} onClick={toggle}><Icon name={over?'repeat':paused?'play':'pause'}/></button>
        <button aria-label={hands?"다음 데이터":"다음 장"} disabled={hands&&scene===stops.length-1} onClick={()=>hands?visit(scene+1):part<7?jump(part+1):interact('credits')}><Icon name="skip"/></button>
        <time>{asTime(time)} <span>/ {asTime(total)}</span></time>
        {hands?<label className="reel-current stage-select">
         {stops[scene][2]}　⌃
         <select aria-label="데이터 장면 선택" value={scene} onChange={e=>visit(+e.target.value)}>
          {stops.map(([at,,label],i)=><option key={at} value={i}>{String(i+1).padStart(2,'0')}　{label}</option>)}
         </select>
        </label>:<button className="reel-current" onClick={contents}>{part>0&&part<7?'0'+part+'　':''}{acts[part].label} <span>⌃</span></button>}
        <button className="reel-cc" aria-label="자막" aria-pressed={captions} onClick={()=>cc(!captions)}>CC</button>
        {document.fullscreenEnabled&&<button className="reel-full" aria-label="전체 화면 전환" onClick={()=>void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})}>
          <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" fill="none" strokeWidth="1.8"><path d="M2 7V2H7M13 2H18V7M18 13V18H13M7 18H2V13"/></svg></button>}
       </div>
      </footer>
      {menu&&<div className="show-index" onClick={contents}><nav aria-label="다큐 목차" onClick={e=>e.stopPropagation()}>
       <button onClick={intro}>인트로 <small>0:00</small></button>
       {acts.map(({at,title},i)=><button key={at} aria-current={part===i?'step':undefined} onClick={()=>jump(i)}>
        <span>{i>0&&i<7?'0'+i+'　':''}{i?title:'타이틀'}</span><small>{asTime(lead+at)}</small></button>)}
       <button onClick={()=>interact('credits')}>출처와 제작 정보 <span>↗</span></button>
      </nav></div>}
    </>}
  </>}
  {!opening&&(!db||broken)&&<div className="show-load" role="status">{broken?<button onClick={()=>{seek(t);play()}}>영상 다시 불러오기</button>:error?<button onClick={readData}>자료 다시 불러오기</button>:'불러오는 중…'}</div>}
  {readOnce&&db&&<aside className="reading" aria-label="자료와 분석" hidden={!reading} onClick={()=>openNotes(false)}>
    <div ref={sheet} className="source-sheet" onClick={e=>e.stopPropagation()}>
     <div className="sheet-nav"><button onClick={()=>interact('credits')}>출처 · 방법</button><button aria-label="자료 닫기" onClick={()=>openNotes(false)}>장면으로　✕</button></div>
     <Suspense fallback={<div className="show-load">불러오는 중…</div>}>
      <Article data={db} page={page} go={interact} replay={intro} play={watch}/>
     </Suspense>
    </div>
  </aside>}
 </div>
}
