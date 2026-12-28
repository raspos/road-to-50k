import {createRoot} from 'react-dom/client'
import {memo,useState,useEffect,useLayoutEffect,useRef,lazy,Suspense} from 'react'
import Cinema,{Icon} from './Cinema'
import Motion from './Motion'
import {Inspector,type Selection} from './Graphics'
import {actAt,acts,duration,pageId,library,timeFor,topic,type Library} from './program'
import './film.css'
import './watch.css'
import './story-graphs.css'

const Article=memo(lazy(()=>import('./Article')), (a,b)=>a.data===b.data&&a.page===b.page)
const legacy=/^#(cover|race|dna|formula|simulator|illusion|epilogue|story)$/
const params=new URLSearchParams(location.search)
const deep=location.hash.slice(1)
const asTime=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const watchLink=(s:number)=>'watch='+Math.floor(s*10)/10
const seekFrom=(id:string)=>id==='end'?300:Math.max(0,Math.min(duration-0.1,Number(id.split('=')[1])||0))
const isWatch=(id:string)=>/^(title|end|watch(?:=.+)?)$/.test(id)
const isRead=(id:string)=>!isWatch(id)&&!!(id||params.has('read'))
type Mode='intro'|'watch'|'read'
if(legacy.test(location.hash))location.replace('./analysis.html'+location.search+location.hash)
else{
 history.scrollRestoration='manual'
 createRoot(document.getElementById('root')!).render(<Edition/>)
}

function Edition(){
 const [mode,setMode]=useState<Mode>(isRead(deep)?'read':isWatch(deep)?'watch':'intro')
 const [page,setPage]=useState(pageId(deep)), [readOnce,setReadOnce]=useState(mode==='read')
 const [audible,sound]=useState(false), [primed,prime]=useState(mode!=='intro')
 const [db,save]=useState<Library>(), [error,fail]=useState(false)
 const [paused,stop]=useState(true), [menu,showMenu]=useState(false)
 const [t,clock]=useState(seekFrom(deep))
 const [selected,pick]=useState<Selection>()
 const ambience=useRef<HTMLAudioElement>(null)
 const film=useRef<HTMLVideoElement>(null)
 const next=useRef<number|null>(isWatch(deep)?t:0)
 const bookmark=useRef({id:'',time:0})
 const [captions,cc]=useState(true)
 const watching=mode==='watch',reading=mode==='read',opening=mode==='intro'
 const part=actAt(t),over=t>=duration-.025
 const [broken,mediaError]=useState(false)
 const prepare=()=>prime(true)
 const seen=useRef(false)
 function readData(){
   fail(false)
   library().then(save).catch(()=>fail(true))
 }
 useEffect(()=>{if(primed)readData()},[primed])
 function seek(s:number){
   pick(undefined)
   const v=film.current
   const dest=Math.max(0,Math.min(duration,s))
   clock(dest)
   if(v&&v.readyState>0){v.currentTime=dest;next.current=null}
   else next.current=dest
 }
 function play(){
   pick(undefined)
   const v=film.current
   if(!v)return
   if(v.error){mediaError(false);v.load()}
   if(v.ended||v.currentTime>=duration-.025)seek(0)
   v.play().catch(e=>{
     if(!v.isConnected||e.name==='AbortError')return
     if(!v.muted&&e.name==='NotAllowedError'){
        v.muted=true;sound(false);v.play().catch(()=>stop(true))
     }else stop(true)
   })
 }
 function toggle(){if(film.current?.paused)play();else film.current?.pause()}
 function changeHash(id:string,replace=false){
   history[replace?'replaceState':'pushState'](null,'',location.pathname+(id?'#'+id:''))
 }
 function watch(s:number,route=true){
   prepare();showMenu(false)
   if(route)changeHash(watchLink(s),!reading)
   setMode('watch');seek(s)
   if(watching)play()
 }
 function interact(id:string,route=true){
   const p=pageId(id)
   if(!reading){
     film.current?.pause()
     const now=film.current?.currentTime??t
     bookmark.current={id:opening?'chase':topic(now),time:now}
     if(route&&!opening)changeHash(watchLink(now),true)
   }
   showMenu(false);pick(undefined)
   if(route)changeHash(p)
   prepare();setPage(p);setReadOnce(true);setMode('read')
   window.scrollTo(0,0)
 }
 function resume(){
   const mark=bookmark.current
   watch(mark.id&&mark.time<duration-.05?mark.time:timeFor(page))
 }
 function intro(){
   film.current?.pause();changeHash('');showMenu(false)
   setMode('intro');seek(0)
 }
 useLayoutEffect(()=>{
  if(opening)return
  window.scrollTo(0,0)
  if(watching&&db){
    const v=film.current!
    if(next.current!=null)seek(next.current)
    if(!seen.current&&matchMedia('(prefers-reduced-motion: reduce)').matches&&isWatch(deep))stop(true)
    else play()
    seen.current=true
    return ()=>{v.pause()}
  }
 },[mode,db])
 useEffect(()=>{
  if(!watching||!db)return
  const v=film.current!
  let raf=0,last=-1
  function sync(){
    if(!v.seeking&&next.current==null&&v.readyState>=2&&Math.abs(last-v.currentTime)>=1/40){
      last=v.currentTime;clock(last)
    }
    raf=requestAnimationFrame(sync)
  }
  raf=requestAnimationFrame(sync)
  return ()=>cancelAnimationFrame(raf)
 },[mode,db])
 useEffect(()=>{
   function route(){
     if(legacy.test(location.hash)){location.replace('./analysis.html'+location.search+location.hash);return}
     const id=location.hash.slice(1)
     if(isWatch(id))watch(seekFrom(id),false)
     else if(id||params.has('read'))interact(id,false)
     else {film.current?.pause();setMode('intro');showMenu(false);seek(0)}
   }
   function keys(e:KeyboardEvent){
     if(!watching||e.altKey||e.metaKey||e.ctrlKey)return
     if(e.key==='Escape'&&menu){contents();return}
     if(menu||e.target instanceof HTMLInputElement)return
     if(selected&&e.key==='Escape'){play();return}
     if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();toggle()}
     if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(t+(e.key==='ArrowRight'?5:-5))}
   }
   function visibility(){if(document.hidden)film.current?.pause()}
   window.addEventListener('hashchange',route)
   window.addEventListener('keydown',keys)
   document.addEventListener('visibilitychange',visibility)
   return ()=>{window.removeEventListener('hashchange',route);window.removeEventListener('keydown',keys);document.removeEventListener('visibilitychange',visibility)}
 },[mode,menu,!!selected,Math.floor(t)])
 useLayoutEffect(()=>{
   if(!reading)return
   const frame=requestAnimationFrame(()=>window.scrollTo(0,0))
   return ()=>cancelAnimationFrame(frame)
 },[mode,page])
 const exploring=reading||!!selected
 useEffect(()=>{
   const a=ambience.current!
   if(!a)return
   let anim=0
   const gain=(v:number)=>{try{a.volume=v}catch{/* iOS uses the quieter master */}}
   function update(){
     const want=audible&&exploring&&!document.hidden
     cancelAnimationFrame(anim)
     if(want&&a.paused){gain(0);void a.play().catch(()=>{})}
     if(!want&&a.paused)return
     const start=performance.now(),from=a.volume
     function tick(n:number){
       const k=Math.min(1,(n-start)/(want?420:540))
       gain(from+((want?1:0)-from)*k)
       if(k<1)anim=requestAnimationFrame(tick)
       else if(!want)a.pause()
     }
     if(document.hidden||!audible)a.pause()
     else anim=requestAnimationFrame(tick)
   }
   update()
   document.addEventListener('visibilitychange',update)
   return ()=>{cancelAnimationFrame(anim);document.removeEventListener('visibilitychange',update)}
 },[audible,exploring])
 const askSound=()=>{
   const v=film.current!
   v.muted=audible;sound(!audible)
   if(!exploring&&v.paused&&!over)play()
 }
 const resumeMenu=useRef(false)
 function contents(){
   if(!menu){resumeMenu.current=!film.current?.paused;film.current?.pause()}
   else if(resumeMenu.current)play()
   showMenu(!menu)
 }
 return <>
  {opening&&<Cinema intro prepare={primed?undefined:prepare} leave={()=>watch(0)} explore={()=>interact('chase')} audible={audible} sound={sound}/>}
  {!opening&&<header data-title={watching&&part===0} className={'show-head '+(reading?'is-reading':paused||menu?'expose':'')}>
   <button className="show-logo" aria-label="인트로 처음부터" onClick={intro}>databrew<span>.</span><small>BREWMENTARY</small></button>
   <div className="show-modes" role="group" aria-label="감상 방식">
    <button aria-pressed={watching&&!selected} onClick={()=>{if(reading)resume();else if(paused)play()}}>
     <Icon name="play"/>{exploring?'이어보기':'자동재생'}</button>
    <button aria-pressed={exploring} onClick={()=>{if(watching)interact(topic(t))}}>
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
  {primed&&<audio ref={ambience} src="./edition/explore.m4a" loop preload="none"/>}
  {primed&&<div data-inspect={!!selected} className={'showroom'+(paused||menu?' expose':'')+(!captions?' no-cc':'')} hidden={!watching} data-act={part}>
    <video className="reel-media" ref={film} src="./edition/documentary.mp4" muted={!audible} playsInline disablePictureInPicture
      aria-label="본편 영상과 음악" preload={watching?'auto':'metadata'}
      onLoadedMetadata={()=>{if(next.current!=null)seek(next.current)}}
      onPlay={()=>stop(false)} onPause={()=>stop(true)} onEnded={()=>clock(duration)}
      onError={()=>mediaError(true)}/>
    {watching&&db&&!broken&&<>
      {part===4&&t>=163&&t<190&&<img className="reel-dublin" alt="" src="./edition/places/IRL.webp"/>}
      <div className="reel-wash" aria-hidden />
      <div className="reel-back" aria-hidden style={{opacity:part>0&&part<7?Math.min(1,Math.max(0,(t-acts[part].at-2)/2))*Math.min(1,Math.max(0,((acts[part+1]?.at??300)-t)/1.3))*(t>=295?0:1):0}}/>
      <div className="reel-visual" onClick={toggle}>
       {over?<div className="reel-act"><small>BREWMENTARY</small><h1>5만 달러, 그 이후</h1>
       <div className="reel-finish"><button onClick={e=>{e.stopPropagation();intro()}}>처음부터 다시 보기</button><button onClick={e=>{e.stopPropagation();interact('chase')}}>직접 체험하기 →</button></div></div>:
       <Inspector.Provider value={{selected,select:v=>{film.current?.pause();pick(v)}}}><Motion t={t} data={db}/></Inspector.Provider>}
      </div>
      <footer className="show-dock">
       <input aria-label="다큐 재생 위치" type="range" min="0" max={duration} step=".1" value={t}
        style={{backgroundSize:(t/duration*100)+'% 2px'}} onChange={e=>seek(+e.target.value)}/>
       <div className="reel-controls">
        <button aria-label="이전 장" onClick={()=>part===0?intro():watch(acts[part-1].at)}><Icon name="skip"/></button>
        <button aria-label={paused?'재생':'일시정지'} onClick={toggle}><Icon name={over?'repeat':paused?'play':'pause'}/></button>
        <button aria-label="다음 장" onClick={()=>part<7?watch(acts[part+1].at):interact('credits')}><Icon name="skip"/></button>
        <time>{asTime(t)} <span>/ {asTime(duration)}</span></time>
        <button className="reel-current" onClick={contents}>{part>0&&part<7?'0'+part+'　':''}{acts[part].label} <span>⌃</span></button>
        <button className="reel-cc" aria-label="자막" aria-pressed={captions} onClick={()=>cc(!captions)}>CC</button>
        {document.fullscreenEnabled&&<button className="reel-full" aria-label="전체 화면 전환" onClick={()=>void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})}>
          <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" fill="none" strokeWidth="1.8"><path d="M2 7V2H7M13 2H18V7M18 13V18H13M7 18H2V13"/></svg></button>}
       </div>
      </footer>
      {menu&&<div className="show-index" onClick={contents}><nav aria-label="다큐 목차" onClick={e=>e.stopPropagation()}>
       <button onClick={intro}>인트로 <small>0:30</small></button>
       {acts.map(({at,title},i)=><button key={at} aria-current={part===i?'step':undefined} onClick={()=>watch(at)}>
        <span>{i>0&&i<7?'0'+i+'　':''}{i?title:'타이틀'}</span><small>{asTime(at)}</small></button>)}
       <button onClick={()=>interact('credits')}>출처와 제작 정보 <span>↗</span></button>
      </nav></div>}
    </>}
  </div>}
  {!opening&&(!db||broken&&watching)&&<div className="show-load" role="status">{broken&&watching?<button onClick={()=>{seek(t);play()}}>영상 다시 불러오기</button>:error?<button onClick={readData}>자료 다시 불러오기</button>:'불러오는 중…'}</div>}
  {readOnce&&db&&<div className="reading" hidden={!reading}>
   <Suspense fallback={<div className="show-load">불러오는 중…</div>}>
    <Article data={db} page={page} go={interact} replay={intro} play={watch}/>
   </Suspense>
  </div>}
 </>
}
