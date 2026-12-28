import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from 'react'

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
const focusCuts=[[72,45],[111,58],[150,51],[228,51],[325,50],[400,50],[481,50],[546,50],[720,50]]

// Small moving plates are placed in the story like photographs. While
// scrubbing, coalesce decoder requests and retain the last decoded frame.
function Plate({url,second,playing,videoRef,opening=false,poster,blocked}:{
 url:string,second:number,playing:boolean,videoRef?:RefObject<HTMLVideoElement|null>,
 opening?:boolean,poster?:string,blocked?:()=>void
}){
 const local=useRef<HTMLVideoElement>(null),ref=videoRef??local
 const desired=useRef(second)
 desired.current=second
 const [ready,mark]=useState(false)
 const status=useRef(false)
 useLayoutEffect(()=>{
   const v=ref.current!
   v.muted=true
   let live=true
   status.current=playing
   function align(){
     if(!live||v.seeking||!v.readyState)return
     const dest=Math.min(Math.max(0,desired.current),v.duration-1/30)
     if(Math.abs(dest-v.currentTime)>(status.current&&!opening?.12:.035))v.currentTime=dest
     if(status.current&&v.paused&&!v.ended){
       v.play().catch(e=>{if(live&&e.name!=='AbortError')blocked?.()})
     }
   }
   function settle(){if(!status.current||v.paused&&!v.ended)align()}
   v.addEventListener('loadedmetadata',align)
   v.addEventListener('seeked',settle)
   align()
   if(!playing)v.pause()
   return ()=>{live=false;v.removeEventListener('loadedmetadata',align);v.removeEventListener('seeked',settle)}
 },[playing,url])
 useLayoutEffect(()=>{
   const v=ref.current
   if(!v||!v.readyState||v.seeking||opening&&playing)return
   const dest=Math.max(0,Math.min(second,v.duration-1/30))
   if(Math.abs(v.currentTime-dest)>(playing?.24:.036))v.currentTime=dest
 },[second,playing])
 const focal=opening?focusCuts.find(([end])=>second*24<end)?.[1]??50:50
 return <video aria-hidden src={'./edition/'+url+'.mp4'} poster={poster} muted playsInline
   ref={ref} disablePictureInPicture preload="auto" onLoadedData={()=>mark(true)}
   onError={()=>blocked?.()} style={{opacity:ready?1:0,objectPosition:innerWidth<innerHeight?focal+'% 50%':'50% 50%'}}/>
}
const films:[number,number,string][]=[
 [60,68,'bridge-1'],[105,110,'bridge-2'],[145,150,'bridge-3'],[216,221,'bridge-4'],[265,270,'bridge-5'],[300,318,'ending']
]
export function passage(t:number){
 const shot=films.find(([a,b])=>t>=a&&t<=b)
 if(!shot)return 0
 const [a,b]=shot
 return Math.sin(Math.PI*.5*Math.min(1,(t-a)/1.4,b===318?1:(b-t)/1.5))
}
export default function Cinema({t,playing,videoRef,blocked}:{
 t:number,playing:boolean,videoRef:RefObject<HTMLVideoElement|null>,blocked:()=>void
}){
 const [portrait]=useState(()=>matchMedia('(max-aspect-ratio:1/1) and (max-width:900px)').matches)
 const film=portrait?'intro-portrait':'intro'
 const shade=1-Math.min(1,Math.max(0,(t-3.7)/6))
 const arrived=t>=-2
 return <div className="photography" aria-hidden>
   {t<10&&<div className="opening" style={{opacity:shade}}>
     <img src={'./edition/'+film+(arrived?'-last':'')+'.jpg'} alt="" style={{objectPosition:'center'}}/>
     {t<0&&<Plate url={film} second={t+30} opening playing={playing} videoRef={videoRef} blocked={blocked}/>}
   </div>}
   {films.map(([a,b,id])=>t>=a-3&&t<=b+.28&&<div key={id} className="interlude"
     style={{opacity:t>=a&&t<=b?passage(t):0}}>
     {id==='ending'&&<img src="./edition/ending.jpg" alt=""/>}
     <Plate url={id} second={t-a} playing={playing&&t>=a&&t<b}/>
   </div>)}
 </div>
}
