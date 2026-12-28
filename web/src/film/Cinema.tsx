import {useEffect,useRef,useState} from 'react'

const icons={
 play:'M6 3L21 12L6 21Z',pause:'M5 4H10V20H5ZM14 4H19V20H14Z',
 skip:'M4 4L16 12L4 20ZM17 4H20V20H17Z',repeat:'M12 3a9 9 0 1 1-8.9 10h2.1A7 7 0 1 0 7 7l3 3H2V2l3.5 3.5A9 9 0 0 1 12 3',
 mute:'M2 9H6L12 4V20L6 15H2ZM15 10L16.4 8.6L19 11L21.6 8.6L23 10L20.4 12.5L23 15L21.6 16.4L19 14L16.4 16.4L15 15L17.6 12.5Z',
 sound:'M2 9H6L12 4V20L6 15H2ZM15 8A5 5 0 0 1 15 16L14 14A3 3 0 0 0 14 10ZM18 4A10 10 0 0 1 18 20L17 18A8 8 0 0 0 17 6Z'
}
export function Icon({name}:{name:keyof typeof icons}){
 return <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden><path d={icons[name]}/></svg>
}
// Fixed portrait framing per cut. Boundaries are 24 fps master frames in pipeline/intro.py.
const focusCuts=[[72,45],[111,58],[150,51],[228,51],[325,50],[400,50],[481,50],[546,50],[720,60]]
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
export default function Cinema({intro=false,startAt=0,leave,audible,sound,prepare,explore}:{startAt?:number;explore?:()=>void;intro?:boolean;prepare?:()=>void;leave:()=>void;audible:boolean;sound:(enabled:boolean)=>void}){
 const video=useRef<HTMLVideoElement>(null)
 const [show,setShow]=useState(false),[stopped,setStopped]=useState(reduce.matches)
 const [finished,setFinished]=useState(false),[failed,setFailed]=useState(false)
 const [cue,setCue]=useState(-1)
 const timer=useRef<number>(0)
 const file='./edition/'+(intro?'intro':'ending')
 // Keep the same source during playback, including on orientation changes.
 const [portrait]=useState(()=>intro&&matchMedia('(max-aspect-ratio:1/1) and (max-width:900px)').matches)
 const stream=portrait?'./edition/intro-portrait':file
 function reveal(){
   setShow(true)
   clearTimeout(timer.current)
   timer.current=window.setTimeout(()=>setShow(false),2000)
 }
 function play(){
   const v=video.current!
   if(failed){setFailed(false);v.load()}
   v.play().catch(()=>{if(v.isConnected&&v.paused)setStopped(true)})
 }
 function toggle(){if(video.current?.paused)play();else video.current?.pause()}
 function enable(){
   const v=video.current!
   v.muted=audible
   sound(!audible)
   if(v.paused)play()
   reveal()
 }
 function rewind(){video.current!.currentTime=0; play()}
 useEffect(()=>{
   const v=video.current!
   if(startAt>0)v.currentTime=startAt
   let scheduled=0
   function frame(){
     const t=v.currentTime
     const position=intro?(focusCuts.find(([end])=>t*24<end)?.[1]??60):(t<13?50:67)
     if(v.style.getPropertyValue('--focus')!==position+'%')v.style.setProperty('--focus',position+'%')
     if(!v.paused)scheduled=requestAnimationFrame(frame)
   }
   const follow=()=>{cancelAnimationFrame(scheduled);frame()}
   v.addEventListener('playing',follow)
   v.addEventListener('seeked',follow)
   const observer=new IntersectionObserver(([e])=>{
     if(!e.isIntersecting||e.intersectionRatio<.32){if(!intro&&!v.paused)v.pause()}
     else if(!intro&&!v.ended&&v.currentTime===0&&!reduce.matches)play()
   },{threshold:[0,.32]})
   if(!intro)observer.observe(v)
   if(intro&&!reduce.matches)play()
   function keys(e:KeyboardEvent){
     if(!intro||e.altKey||e.metaKey||e.ctrlKey)return
     if(e.key==='Escape'){leave();return}
     if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();toggle();reveal()}
   }
   function visibility(){if(document.hidden)v.pause()}
   document.addEventListener('keydown',keys)
   document.addEventListener('visibilitychange',visibility)
   return ()=>{cancelAnimationFrame(scheduled);v.removeEventListener("playing",follow);v.removeEventListener("seeked",follow);observer.disconnect();clearTimeout(timer.current);document.removeEventListener('keydown',keys);document.removeEventListener('visibilitychange',visibility)}
 },[])
 return <div className={'cinema '+(intro?'opening':'finale')+(show||stopped||failed||finished?' reveal':'')}
   onPointerMove={e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY))reveal()}} onPointerDown={reveal} onFocus={reveal}>
   <video key={file} ref={video} src={stream+'.mp4'} muted={!audible} autoPlay={intro&&!reduce.matches} playsInline
     preload={intro?'auto':'none'} poster={stream+'.jpg'} disablePictureInPicture
     aria-label={intro?'서울의 폐허에서 한강 야경까지. 제철과 수출항, 반도체와 도로는 AI 재현과 그래픽 합성. 30초, 대사 없음':'서울 거리와 한강의 일상. 18초, 대사 없음'}
     onPlay={()=>{setStopped(false);setFinished(false)}} onPause={()=>setStopped(true)}
     onError={()=>setFailed(true)}
     onTimeUpdate={e=>{
       const v=e.currentTarget,t=v.currentTime
       if(intro){
         if(prepare&&t>4&&(t>=20||(v.buffered.length&&v.buffered.end(v.buffered.length-1)>29.9)))prepare()
       }else setCue(t<.35||t>17.1?-1:t<4?0:t<7.5?1:t<13?2:3)
     }}
     onEnded={()=>{if(intro)leave();else setFinished(true)}}/>
   {!intro&&cue>=0&&<p className="subtitle">{['5만 달러.','우리가 오랫동안 바라본 숫자입니다.','그 선을 넘은 뒤,','우리는 더 잘살게 될까요?'][cue]}</p>}
   <div className="controls">
    {intro&&explore&&<button aria-label="인터랙티브 열기" onClick={explore}><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3" aria-hidden><path d="M5 20V12M12 20V4M19 20V9"/></svg></button>}
    <button aria-label={finished||failed?'다시 보기':stopped?'재생':'일시정지'} onClick={toggle}><Icon name={failed||finished?'repeat':stopped?'play':'pause'}/></button>
    <button aria-label={audible?'소리 끄기':'소리 켜기'} onClick={enable}><Icon name={audible?'sound':'mute'}/></button>
    <button aria-label="처음부터 다시 재생" onClick={rewind}><Icon name="repeat"/></button>
    <button aria-label={intro?'인트로 건너뛰기':'크레디트로 이동'} onClick={()=>{video.current?.pause();leave()}}><Icon name="skip"/></button>
   </div>
 </div>
}
