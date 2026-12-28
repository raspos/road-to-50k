import {createRoot} from 'react-dom/client'
import {useState,useEffect,useLayoutEffect,lazy,Suspense} from 'react'
import Cinema,{Icon} from './Cinema'
import './film.css'

const params=new URLSearchParams(location.search)
const Article=lazy(()=>import('./Article'))
const next=()=>document.querySelector('#chase')?.scrollIntoView()
const deep=location.hash
const legacy=/^#(cover|race|dna|formula|simulator|illusion|epilogue|story)$/
const old=legacy.test(deep)
if(old)location.replace('./analysis.html'+location.search+deep)
else {
 history.scrollRestoration='manual'
 createRoot(document.getElementById('root')!).render(<Edition/>)
}

function Edition(){
 const [opening,setOpening]=useState(!deep&&!params.has('read'))
 useEffect(()=>{
  function route(){
    if(legacy.test(location.hash)){location.replace('./analysis.html'+location.search+location.hash);return}
    if(location.hash){setReady(true);setOpening(false);requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView())}
  }
  window.addEventListener('hashchange',route)
  return ()=>window.removeEventListener('hashchange',route)
 },[])
 const [audible,setSound]=useState(false),[ready,setReady]=useState(!opening)
 // Keep the fonts and large datasets off the network until the movie has a head start.
 useLayoutEffect(()=>{
   if(opening)document.documentElement.style.overflow='hidden'
   else document.documentElement.style.overflow=''
   if(!location.hash||location.hash==='#title')window.scrollTo(0,0)
 },[opening])
 function replay(){
   history.replaceState(null,'',location.pathname)
   setOpening(true)
 }
 return <>
  {opening&&<Cinema intro prepare={ready?undefined:()=>setReady(true)} leave={()=>{setReady(true);setOpening(false)}} audible={audible} sound={setSound}/>}
  <div hidden={!ready&&opening} inert={opening} className={opening?'waiting':'reading'}>
    <header className="front" id="title">
      <div className="mast">databrew<span>.</span></div>
      <div className="title-mark">
        <h1>5만 달러, 그 이후</h1>
        <div className="hairline"><span>ROAD TO $50K</span></div>
      </div>
      <div className="enter">
        <a href="#chase" onClick={next}>첫 장으로<span aria-hidden>↓</span></a>
        <button onClick={replay}><Icon name="repeat"/>인트로 다시 보기</button>
        <a className="scene-note" href="#film-sources">방직공장과 웨이퍼 이송은 AI 재현입니다.</a>
      </div>
    </header>
    {ready&&<Suspense fallback={<p role="status">데이터를 준비하고 있습니다.</p>}>
      <Article replay={replay} audible={audible} sound={setSound}/>
    </Suspense>}
  </div>
 </>
}
