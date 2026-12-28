import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {duration} from './program'
import {ease,type Selection} from './Graphics'

export const lead=30
export const reduced=matchMedia('(prefers-reduced-motion:reduce)')
export type Mode='lead'|'guided'|'read'|'await'|'paused'
const clamp=(n:number)=>Math.max(-lead,Math.min(duration,n))
// Anchor pairs: score seconds relative to the title, distance in screens.
// Dwell on the threshold, on the loss and on each of the two returns.
// Both maps are continuous and invertible in either direction.
const route=[[-30,0],[0,2.66],[6,3.02],[10,3.5],[23,5.55],[36,6.9],[45,8],[51,9.12],
 [58,10.42],[64,11.04],[81,12.8],[96,14.5],[107,15.6],[123,17.4],[139,19.6],[146,20.4],
 [163,22.4],[176,24.1],[190,25.45],[208,27.5],[217,28.45],[230,29.8],[248,31.6],[266,33.6],
 [278,35.25],[289,37],[296,37.7],[300,38.1],[318,40.3]]
const resting=[0,15.9,19,23.6,29.6,34.8,43,47.45,52,58.5,62.3,73,79,86,94.4,105,114.6,121.5,130.9,137,145,155,162,171,175,182,189,195,206,215,228,237,246.6,255,264,278.5,285.7,292,298,303,308,313,318]
function translate(n:number,side:0|1){
 const i=route.findIndex(p=>p[side]>=n)
 if(i<0)return route.at(-1)![1-side]
 if(i===0)return route[0][1-side]
 const [a,b]=[route[i-1],route[i]]
 return a[1-side]+(b[1-side]-a[1-side])*(n-a[side])/(b[side]-a[side])
}
export function useJourney(start:number,initial:Mode){
 const [t,setTime]=useState(start),[mode,setMode]=useState<Mode>(initial)
 const [selected,pick]=useState<Selection>(),[count,setCount]=useState(4)
 const leadVideo=useRef<HTMLVideoElement>(null)
 const track=useRef<HTMLDivElement>(null)
 const head=useRef(start),state=useRef(initial),expected=useRef(0)
 const height=useRef(innerHeight),touch=useRef(false),deadline=useRef(0)
 const glide=useRef<{a:number,b:number,ms:number,start:number}|null>(null)
 const busy=useRef(false),locked=useRef(false)
 function change(m:Mode){
   state.current=m;setMode(m)
   if(m==='await'){deadline.current=performance.now()+4000;setCount(4)}
 }
 function place(sec:number,scroll=true){
   const n=clamp(sec)
   head.current=n;setTime(n)
   if(scroll){
     const y=Math.round(translate(n,0)*height.current)
     expected.current=y
     if(Math.abs(scrollY-y)>.5)window.scrollTo({top:y,behavior:'instant'})
   }
 }
 function run(at?:number,m:Mode='guided'){
   glide.current=null
   pick(undefined)
   if(at!=null)place(at)
   else if(head.current>=duration)place(-lead)
   change(m)
 }
 function hold(m:Mode='read'){
   glide.current=null
   change(m)
 }
 function select(s?:Selection){
   if(state.current==='guided'||state.current==='await')hold('await')
   else hold()
   if(s)pick(s)
 }
 function move(target:number,animate=true){
   pick(undefined)
   hold()
   const a=head.current,b=clamp(target)
   if(!animate||reduced.matches||Math.abs(a-b)<.02){place(b);return}
   glide.current={a,b,ms:Math.min(1800,460+Math.abs(b-a)*38),start:performance.now()}
 }
 function step(dir:number){
   const from=glide.current?.b??head.current
   const b=dir===1?resting.find(s=>s>from+.22):[...resting].reverse().find(s=>s<from-.22)
   move(b??(dir===1?duration:-lead))
 }
 useLayoutEffect(()=>{
   const resize=()=>{
     const h=document.documentElement.clientHeight
     if(!h)return
     height.current=h
     if(track.current)track.current.style.height=(Math.round(route.at(-1)![1]*h)+h)+'px'
     place(head.current)
   }
   resize()
   let raf=0,last=performance.now()
   function advance(now:number){
     const dt=Math.max(0,Math.min(.14,(now-last)/1000));last=now
     raf=requestAnimationFrame(advance)
     if(document.hidden||locked.current)return
     const m=state.current,g=glide.current
     if(g){
       const progress=(now-g.start)/g.ms
       place(g.a+(g.b-g.a)*ease(progress))
       if(progress>=1)glide.current=null
       return
     }
     if(m==='await'){
       if(touch.current)deadline.current=now+4000
       const seconds=Math.ceil((deadline.current-now)/1000)
       if(head.current>=duration)change('read')
       else if(seconds<=0)run()
       else setCount(seconds)
       return
     }
     if(m!=='lead'&&m!=='guided')return
     const at=head.current
     if(at<0){
       const v=leadVideo.current
       if(!v||v.seeking||v.readyState<2||v.paused&&!v.ended)return
       if(v.ended||v.currentTime>=lead-.015){
         place(0)
         if(m==='lead')change('read')
       }else if(v.currentTime-lead>=at+.015)place(v.currentTime-lead)
       return
     }
     if(busy.current)return
     const next=Math.min(duration,at+dt)
     place(next)
     if(next>=duration)change('read')
   }
   const scroll=()=>{
     if(locked.current||Math.abs(scrollY-expected.current)<1.5)return
     glide.current=null
     if(state.current==='guided'||state.current==='await')change('await')
     else if(state.current!=='read')change('read')
     expected.current=scrollY;pick(undefined)
     // The browser rounds the scroll extent to CSS pixels. Snap the two
     // edges so all viewport heights can reach the final controls.
     const atEnd=scrollY>=document.documentElement.scrollHeight-height.current-1
     // At the end there is nothing to resume. Replaying needs a deliberate click.
     if(atEnd)change('read')
     place(atEnd?duration:translate(scrollY/height.current,1),false)
   }
   const input=(e:Event)=>{
     if(locked.current||e.target instanceof Element&&e.target.closest('.reading,.show-index'))return
     if(e.type==='pointerdown')touch.current=true
     if(e.type==='wheel'||e.type==='touchmove'){
       if(state.current==='guided'||state.current==='await')change('await')
       else if(state.current==='lead')change('read')
       glide.current=null
     }
     if(state.current==='await')deadline.current=performance.now()+4000
   }
   const release=()=>{touch.current=false;if(state.current==='await')deadline.current=performance.now()+4000}
   const hide=()=>{if(document.hidden){release();if(['await','lead','guided'].includes(state.current))hold('paused')}}
   window.addEventListener('scroll',scroll,{passive:true})
   window.addEventListener('resize',resize)
   const events=['pointerdown','wheel','touchmove']
   for(const type of events)window.addEventListener(type,input,{passive:true,capture:true})
   window.addEventListener('pointerup',release)
   window.addEventListener('pointercancel',release)
   document.addEventListener('visibilitychange',hide)
   raf=requestAnimationFrame(advance)
   return ()=>{
     cancelAnimationFrame(raf)
     window.removeEventListener('scroll',scroll);window.removeEventListener('resize',resize)
     for(const type of events)window.removeEventListener(type,input,true)
     window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release)
     document.removeEventListener('visibilitychange',hide)
   }
 },[])
 return {t,mode,selected,head,leadVideo,track,locked,busy,run,hold,step,move,select,count,pick,
   playing:mode==='lead'||mode==='guided'}
}

// The soundtrack follows the guide. It can never change scroll position.
// An independent, pre-edited sustain carries long periods of exploration.
export function useScore(){
 const audio=useRef<HTMLAudioElement>(null),bed=useRef<HTMLAudioElement>(null)
 const [audible,set]=useState(false)
 const mixer=useRef<{ctx:AudioContext,gains:GainNode[]}|null>(null)
 const wanted=useRef(false),chosen=useRef(false)
 const lastMode=useRef('')
 function unlock(){
   chosen.current=true
   if(wanted.current){wanted.current=false;set(false);audio.current?.pause();bed.current?.pause();lastMode.current='';return}
   const players=[audio.current!,bed.current!]
   try{
     if(!mixer.current){
       const ctx=new AudioContext()
       const gains=players.map(p=>{
         const g=ctx.createGain();g.gain.value=0
         ctx.createMediaElementSource(p).connect(g);g.connect(ctx.destination);return g
       })
       mixer.current={ctx,gains}
     }
     void mixer.current.ctx.resume()
   }catch{players.forEach(p=>{p.volume=0})}
   wanted.current=true;set(true);lastMode.current=''
   players.forEach(p=>{void p.play().catch(()=>{})})
 }
 function follow(t:number,mode:Mode,quiet:boolean){
   const a=audio.current,b=bed.current
   if(!a||!b||!wanted.current)return
   const state=document.hidden||t>=duration||mode==='paused'?'off':
    quiet?'read':mode==='guided'||mode==='lead'?'guide':'read'
   const n=Math.max(0,t+lead)
   if(lastMode.current===state){
     if(state==='guide'&&!a.seeking&&a.readyState>=2&&Math.abs(a.currentTime-n)>.68)a.currentTime=n
     return
   }
   lastMode.current=state
   if(state==='guide'&&Math.abs(a.currentTime-n)>.07)a.currentTime=n
   const mix=mixer.current
   ;[a,b].forEach((p,i)=>{
     const dest=state==='guide'&&!i?1:state==='read'&&i?.84:0
     const d=state==='off'?.21:state==='guide'?1.15:.8
     if(dest&&p.paused)void p.play().catch(()=>{})
     if(mix){
       const param=mix.gains[i].gain,now=mix.ctx.currentTime
       param.cancelScheduledValues(now);const from=param.value;param.setValueAtTime(from,now)
       for(let k=1;k<=28;k++){
         const x=k/28
         param.linearRampToValueAtTime(Math.sqrt(from*from*(1-x)+dest*dest*x),now+d*x)
       }
     }else p.volume=dest
     if(!dest)window.setTimeout(()=>{if(lastMode.current===state)p.pause()},d*1000+40)
   })
 }
 useEffect(()=>{
   const hide=()=>{if(document.hidden){lastMode.current='';audio.current?.pause();bed.current?.pause()}}
   document.addEventListener('visibilitychange',hide)
   return ()=>document.removeEventListener('visibilitychange',hide)
 },[])
 function listen(){if(!chosen.current)unlock()}
 return {audio,bed,unlock,audible,follow,listen}
}
