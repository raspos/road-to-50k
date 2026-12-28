import {createRoot} from 'react-dom/client'
import {memo,useState,useEffect,useLayoutEffect,useRef,lazy,Suspense} from 'react'
import Cinema,{Icon,passage} from './Cinema'
import Motion from './Motion'
import Title from './Title'
import {Inspector} from './Graphics'
import {actAt,acts,duration,pageId,library,timeFor,topic,type Library} from './program'
import {lead,reduced,useJourney,useScore} from './journey'
import './film.css'
import './watch.css'
import './story-graphs.css'
import './stage.css'
import './reading.css'

const Article=memo(lazy(()=>import('./Article')),(a,b)=>a.data===b.data&&a.page===b.page)
const legacy=/^#(cover|race|dna|formula|simulator|illusion|epilogue|story)$/
const asTime=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const deep=location.hash.slice(1)
const isWatch=(id:string)=>/^(title|end|watch(?:=.+)?)$/.test(id)
const seekFrom=(id:string)=>id==='end'?300:Math.max(0,Math.min(duration,Number(id.split('=')[1])||0))
const linked=!isWatch(deep)&&!!(deep||new URLSearchParams(location.search).has('read'))
const start=linked?Math.max(10,timeFor(pageId(deep))):isWatch(deep)?seekFrom(deep):-lead
const total=duration+lead
if(legacy.test(location.hash))location.replace('./analysis.html'+location.search+location.hash)
else{
 history.scrollRestoration='manual'
 createRoot(document.getElementById('root')!).render(<Edition/>)
}

function Edition(){
 const guide=useJourney(start,linked?'read':reduced.matches?'paused':start<0?'lead':'guided')
 const {t,mode,selected,pick,move,run,step,hold,select,playing}=guide
 const {audio,bed,audible,follow,unlock,listen}=useScore()
 const [db,save]=useState<Library>(),[error,fail]=useState(false)
 const [page,setPage]=useState(pageId(deep)),[readOnce,setReadOnce]=useState(linked)
 const [reading,openNotes]=useState(linked),[menu,setMenu]=useState(false)
 const [captions,cc]=useState(true),[visible,show]=useState(false)
 const [broken,videoError]=useState(false)
 const timer=useRef(0),sheet=useRef<HTMLDivElement>(null)
 const part=actAt(t),over=t>=duration,opening=t<0
 const onTitle=t>=0&&t<4.5,manual=mode==='read',waiting=mode==='await'
 const guided=mode==='guided'
 const blocked=reading||menu
 guide.locked.current=blocked
 guide.busy.current=!db&&t>=4
 const explicit=manual||waiting||mode==='paused'
 const editing=!!selected||explicit&&(t>=268&&t<299||t>=36&&t<45)
 const reveal=()=>{
   show(true);clearTimeout(timer.current)
   timer.current=window.setTimeout(()=>show(false),2400)
 }
 function readData(){
   fail(false)
   library().then(save).catch(()=>fail(true))
 }
 // Leave the first seconds of bandwidth to the archive film. The long
 // history is fetched once we have a buffer or the reader skips ahead.
 const prepare=t>=-18
 useEffect(()=>{if(prepare&&!db)readData()},[prepare])
 useEffect(()=>()=>clearTimeout(timer.current),[])
 useEffect(()=>{follow(t,mode,blocked)},[t,mode,blocked,audible])
 function close(){setMenu(false);openNotes(false)}
 function setHash(hash=''){
   history.replaceState(null,'',location.pathname+location.search+(hash?'#'+hash:''))
 }
 function jump(at:number,play=false){
   close()
   if(play)run(at)
   else move(at,Math.abs(t-at)<34)
   setHash(at>=0?'watch='+Math.round(at*10)/10:'')
 }
 function interact(id:string){
   hold();setMenu(false);setPage(pageId(id));setReadOnce(true);openNotes(true)
 }
 function startGuide(){
   listen()
   close();if(location.hash&&!isWatch(location.hash.slice(1)))setHash()
   if(over)run(-lead)
   else run()
 }
 function toggle(){
   if(playing)hold('paused')
   else startGuide()
 }
 function explore(){
   close()
   if(opening||onTitle||over){move(13,!over);return}
   if(t>=36&&t<45)select({year:2025})
   hold()
 }
 function contents(){
   if(!menu){hold();setMenu(true)}else setMenu(false)
 }
 useLayoutEffect(()=>{
   if(reading)sheet.current?.scrollTo(0,0)
   document.documentElement.classList.toggle('has-panel',blocked)
 },[page,blocked,reading])
 useEffect(()=>{
   function route(){
     if(legacy.test(location.hash)){location.replace('./analysis.html'+location.search+location.hash);return}
     const id=location.hash.slice(1)
     if(isWatch(id))jump(seekFrom(id),true)
     else if(id){if(t<0)move(Math.max(10,timeFor(pageId(id))),false);interact(id)}
     else jump(-lead,true)
   }
   function keys(e:KeyboardEvent){
     if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented)return
     if(e.key==='Escape'){
       if(blocked)close()
       else if(opening)jump(0)
       else if(selected){pick(undefined);hold()}
       return
     }
     if(blocked||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
     if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();toggle();reveal()}
     if(['ArrowDown','ArrowUp','PageDown','PageUp','ArrowRight','ArrowLeft'].includes(e.key)){
       e.preventDefault();step(['ArrowDown','PageDown','ArrowRight'].includes(e.key)?1:-1)
     }
   }
   window.addEventListener('hashchange',route)
   window.addEventListener('keydown',keys)
   return ()=>{window.removeEventListener('hashchange',route);window.removeEventListener('keydown',keys)}
 },[mode,blocked,opening,over,!!selected,part])
 const controls=visible||explicit||blocked
 const clip=passage(t)
 const titleScreen=t>=-5.25&&t<7.4
 return <>
  <div ref={guide.track} className="scroll-route" aria-hidden />
  <main className={'showroom journey'+(controls?' expose':'')+(!captions?' no-cc':'')}
   data-act={part} data-mode={mode} data-time={t.toFixed(3)} data-inspect={editing}
   onPointerMove={e=>{if(e.pointerType==='mouse')reveal()}} onPointerDown={reveal}>
   <audio ref={audio} src="./edition/score.m4a" preload="none"/>
   <audio ref={bed} src="./edition/explore.m4a" loop preload="none"/>
   <Cinema t={t} playing={playing} videoRef={guide.leadVideo} blocked={()=>{hold('paused');videoError(true)}}/>
   {titleScreen&&<Title t={t}/>}
   {t<0&&<div className={'lead-tools'+(controls?' revealed':'')}>
     <button aria-label={playing?'오프닝 일시정지':'오프닝 재생'} onClick={()=>playing?hold('paused'):run(undefined,'lead')}><Icon name={playing?'pause':'play'}/></button>
     <button aria-label={audible?'소리 끄기':'소리 켜기'} onClick={unlock}><Icon name={audible?'sound':'mute'}/></button>
     <button aria-label="제목으로 이동" onClick={()=>jump(0)}><Icon name="skip"/></button>
     {t<-5.25&&<button className="lead-auto" aria-pressed={guided} onClick={()=>guided?run(undefined,'lead'):startGuide()}>{guided?'끝까지 재생 중':'자동재생'}</button>}
     {broken&&<button onClick={()=>jump(0)}>본편 보기</button>}
   </div>}
   {t>=0&&<>
     <header className={'journey-head'+(onTitle?' at-cover':'')}>
       <button className="wordmark" aria-label="인트로 처음부터" onClick={()=>{close();run(-lead,'lead');setHash()}}>databrew<span>.</span><small>BREWMENTARY　003</small></button>
       {!onTitle&&<nav aria-label="챕터">{acts.slice(1).map(({at,label},i)=><button key={at} aria-current={part===i+1?'step':undefined} onClick={()=>jump(at)}><i>{i<6?'0'+(i+1):'E'}</i>{label}</button>)}</nav>}
       <div className="journey-tools">
        {!onTitle&&!over&&<div className="show-modes">
          <button aria-pressed={guided} onClick={guided?()=>hold('paused'):startGuide}><Icon name={guided?'pause':'play'}/>{guided?'일시정지':waiting||selected||mode==='paused'?'이어보기':'자동재생'}</button>
          <button aria-pressed={manual||waiting} onClick={explore}>인터랙티브</button>
        </div>}
        <button aria-label={audible?'소리 끄기':'소리 켜기'} onClick={unlock}><Icon name={audible?'sound':'mute'}/></button>
        {reading?<button onClick={close} aria-label="자료 닫기">✕</button>:<button aria-label={menu?'목차 닫기':'목차 열기'} aria-expanded={menu} onClick={contents}><svg aria-hidden width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={menu?'M4 4L20 20M4 20L20 4':'M2 6H22M2 12H22M2 18H22'}/></svg></button>}
       </div>
     </header>
     {onTitle&&!guided&&!blocked&&<div className="cover-actions">
        <button onClick={startGuide}><Icon name="play"/>자동재생</button>
        <button onClick={explore}>인터랙티브　↓</button>
     </div>}
     {db&&!over&&<div className="reel-visual" inert={blocked||t<6||clip>.84&&t<300}
       onPointerDownCapture={e=>{if((e.target as Element).closest('.reel-body :is(button,input,[role=button],[role=slider],.world-chart),.live-sim,.country-key'))select(selected)}}>
       <Inspector.Provider value={{selected,active:editing,select}}>
        <Motion t={t} data={db} active={editing} depth={clip}/>
       </Inspector.Provider>
     </div>}
     {over&&<div className="reel-act conclusion">
       <small>BREWMENTARY　003</small><h1>새로운 출발선이다.</h1>
       <div className="reel-finish"><button onClick={startGuide}>처음부터 다시 보기</button>
       <button onClick={()=>jump(289.5)}>2035년 직접 실험하기 →</button></div>
       <button className="fineprint" onClick={()=>interact('credits')}>출처와 제작 정보</button>
     </div>}
     {!db&&t>=4&&<div className="show-load" role="status">{error?<button onClick={readData}>자료 다시 불러오기</button>:'불러오는 중…'}</div>}
     {!onTitle&&!over&&<footer className="reader-foot" inert={blocked}>
       <button aria-label="앞으로" onClick={()=>step(-1)}>↑</button>
       <button aria-label="다음으로" onClick={()=>step(1)}>↓</button>
       <button className="stage-notes" onClick={()=>interact(topic(t))}>자료 · 분석</button>
       {waiting&&<button className="cancel-resume" onClick={()=>hold()} aria-label="자동 재개 취소">{guide.count}초 후 재개　×</button>}
       <button className="reader-cc" aria-pressed={captions} onClick={()=>cc(!captions)} aria-label="자막">CC</button>
       {document.fullscreenEnabled&&<button className="expand" aria-label="전체 화면 전환" onClick={()=>void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})}>
          <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" fill="none" strokeWidth="1.8"><path d="M2 7V2H7M13 2H18V7M18 13V18H13M7 18H2V13"/></svg></button>}
       <div className="meter" aria-hidden><i style={{transform:'scaleX('+((t+lead)/total)+')'}}/></div>
     </footer>}
     {menu&&<div className="show-index" onClick={contents}><nav aria-label="다큐 목차" onClick={e=>e.stopPropagation()}>
       <button onClick={()=>jump(-lead,true)}>인트로 <small>0:00</small></button>
       {acts.slice(1).map(({at,title},i)=><button key={at} aria-current={part===i+1?'step':undefined} onClick={()=>jump(at)}>
        <span>{i<6?'0'+(i+1)+'　':''}{title}</span><small>{asTime(lead+at)}</small></button>)}
       <button onClick={()=>interact('credits')}>출처와 제작 정보 <span>↗</span></button>
     </nav></div>}
   </>}
   {readOnce&&db&&<aside className="reading" aria-label="자료와 분석" hidden={!reading} onClick={close}>
    <div ref={sheet} className="source-sheet" onClick={e=>e.stopPropagation()}>
     <div className="sheet-nav"><button onClick={()=>interact('credits')}>출처 · 방법</button><button aria-label="장면으로 돌아가기" onClick={close}>장면으로　✕</button></div>
     <Suspense fallback={<div className="show-load">불러오는 중…</div>}>
      <Article data={db} page={page} go={interact} replay={()=>jump(-lead,true)} play={s=>jump(s,true)}/>
     </Suspense>
    </div>
   </aside>}
  </main>
 </>
}
