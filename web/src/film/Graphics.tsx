import {createContext,useContext,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import type {Point} from '../lab/model'
import type {Library} from './program'

export type Selection={year?:number;key?:string;detail?:string;fx?:number}
export const Inspector=createContext<{selected?:Selection,active?:boolean,select:(v:Selection)=>void}>({select:()=>{}})
export const gold='#ffcf83',aqua='#7dded5',coral='#ff987d'
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const ease=(n:number)=>{const x=clamp(n);return x*x*(3-2*x)}
const money=(n:number)=>'$'+Math.round(n).toLocaleString('en-US')
type Key=[number,number]
function clock(t:number,keys:Key[]){
 for(let i=1;i<keys.length;i++){
  const [a,x]=keys[i-1], [b,y]=keys[i]
  if(t<b)return x+(y-x)*clamp((t-a)/(b-a))
 }
 return keys.at(-1)![1]
}
export type Trace={name:string;points:Point[];color:string}
function value(points:Point[],year:number){
 const a=points.find(p=>p.year===Math.floor(year))!
 const b=points.find(p=>p.year===a.year+1)
 return a.value+(b?b.value-a.value:0)*(year-a.year)
}
// The line tip moves between observations. Labels always report a real year.
function Plot({traces,year,start,end,cap,marks=[],projection=false,after}:{traces:Trace[],year:number,start:number,end:number,cap:number,marks?:number[],projection?:boolean,after?:number}){
 const {select,selected}=useContext(Inspector)
 const box=useRef<HTMLDivElement>(null)
 const [[w,h],size]=useState([700,350])
 useLayoutEffect(()=>{
  const el=box.current!
  const reset=()=>{if(el.clientWidth&&el.clientHeight)size([el.clientWidth,el.clientHeight])}
  const observer=new ResizeObserver(reset)
  observer.observe(el);reset()
  return ()=>observer.disconnect()
 },[])
 const left=w<460?34:51, right=w-15,bottom=h-29,top=17
 const x=(y:number)=>left+(y-start)/(end-start)*(right-left)
 const y=(v:number)=>bottom-v/cap*(bottom-top)
 const ticks=cap===50000?[0,10000,20000,30000,40000,50000]:cap===100000?[0,25000,50000,75000,100000]:cap>100000?[0,50000,100000,150000]:[0,25000,50000]
 const dates=after?[start,2014,2027]:w<510?[start,Math.floor((start+end)/2),end]:Array.from({length:5},(_,i)=>Math.round(start+i*(end-start)/4))
 const choose=(xPos:number)=>{
    const y=start+clamp((xPos-box.current!.getBoundingClientRect().left-left)/(right-left))*(end-start)
    select({...selected,year:Math.round(y)})
 }
 return <div ref={box} className="reel-plot" role="slider" tabIndex={0} aria-label="연도별 수치 탐색" aria-valuemin={start} aria-valuemax={end} aria-valuenow={Math.floor(year)}
 onClick={e=>e.stopPropagation()} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);choose(e.clientX)}}
 onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))choose(e.clientX)}}
 onKeyDown={e=>{
  const dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
  if(dir){e.stopPropagation();e.preventDefault();select({...selected,year:Math.min(end,Math.max(start,Math.floor(year)+dir))})}
 }}><svg width="100%" height="100%" viewBox={'0 0 '+w+' '+h} role="img" aria-label={'1인당 소득 추이 '+start+'년부터 '+Math.floor(year)+'년까지'}>
  <defs><linearGradient id="traceFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={gold} stopOpacity=".24"/><stop offset="100%" stopColor={gold} stopOpacity=".012"/></linearGradient></defs>
  {ticks.filter((v,i)=>v===50000||h>195||i%2===0).map(v=><g key={v}>
   <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={v===50000?gold:'#f1f6ff'} opacity={v===50000?.68:.15} strokeDasharray={v===50000?'5 5':undefined}/>
   <text x={left-7} y={y(v)+4} textAnchor="end" fill={v===50000?gold:'#a6b6bd'}>{v?v/10000+'만':'0'}</text>
  </g>)}
  {dates.map((d,i)=><text key={d} x={x(d)} y={h-5} fill="#a3b0bd" textAnchor={i===0?'start':i===dates.length-1?'end':'middle'}>{d}</text>)}
  <line x1={x(year)} x2={x(year)} y1={top} y2={bottom} stroke="#fff" strokeDasharray="2 5" opacity=".43"/>
  {traces.map(({name,points,color},i)=>{
    const drawn=selected?end:year
    const path=points.filter(p=>p.year>=start&&p.year<=Math.min(Math.floor(drawn),after??end)).map(p=>x(p.year)+','+y(p.value))
    if(!after||drawn<=after)path.push(x(drawn)+','+y(value(points,drawn)))
    const tail=after&&drawn>after?[...points.filter(p=>p.year>=after&&p.year<=drawn).map(p=>x(p.year)+','+y(p.value)),x(drawn)+','+y(value(points,drawn))]:[]
    const cy=y(value(points,year))
    return <g key={name} opacity={selected?.key&&selected.key!==name&&traces.some(r=>r.name===selected.key)?.25:1}>
     {tail.length>0&&<polyline className="outlook-tail" points={tail.join(' ')} fill="none" stroke={aqua} strokeWidth="3.5" strokeDasharray="4 4" strokeLinejoin="round"/>}
     {!i&&<polygon points={left+','+bottom+' '+path.join(' ')+' '+x(Math.min(drawn,after??end))+','+bottom} fill="url(#traceFill)"/>}
     <polyline className="progress-line" points={path.join(' ')} fill="none" stroke={color} strokeWidth={i?2.4:3.1} strokeDasharray={projection?'7 4':undefined} strokeLinejoin="round" strokeLinecap="round"/>
     {!i&&marks.filter(m=>m<=year).map(m=><circle key={m} cx={x(m)} cy={y(value(points,m))} r="3.5" fill={color}/>)}
     <circle cx={x(year)} cy={cy} r="11" opacity=".18" fill={color}/><circle className="live-head" cx={x(year)} cy={cy} r="5" fill={color} stroke="#101e26" strokeWidth="1.5"/>
    </g>
  })}
 </svg></div>
}
function Caption({children}:{children:ReactNode}){
 return <p className="reel-caption">{children}</p>
}
function Lines({year:progress,traces,caption,unit,...rest}:Parameters<typeof Plot>[0]&{caption:string,unit:string}){
 const {selected:pick,select}=useContext(Inspector)
 const year=pick?.year??progress,selected=Math.floor(year)
 return <><div className="reel-body">
   <div className="reel-data">
    <div><small>{unit}</small><strong>{selected}<i>년</i></strong></div>
    <div className="reel-values">{traces.map(r=><div key={r.name} style={{color:r.color}}><button onClick={e=>{e.stopPropagation();select({...pick,year:selected,key:traces.length===1?pick?.key:r.name})}}><span>{r.name}</span><b>{money(value(r.points,selected))}</b></button></div>)}</div>
   </div>
   <Plot year={year} traces={traces} {...rest}/>
 </div><Caption>{pick?(rest.projection||selected>2025?'조건부 시나리오':pick.detail||'')+(pick.key&&traces.length>1?'　'+pick.key:'')||selected+'년 · '+traces[0].name+' '+money(value(traces[0].points,selected)):caption}</Caption></>
}
function Bars({list,t,duration,unit,headline,caption,limit,positive}:{
 list:[string,number,string][],t:number,duration:number,unit:string,headline:string,caption:string,limit?:number,positive?:boolean
}){
 const {selected,select,active}=useContext(Inspector)
 const max=Math.max(...list.map(([,v])=>Math.abs(v)),limit||0)
 return <><div className="reel-body">
  <div className="reel-data"><small>{unit}</small><strong className="statistic">{headline}</strong></div>
  <div className="reel-bars">
  {list.map(([label,v,num],i)=>{
   const width=Math.abs(v)/max*(positive?100:50)*(active?1:ease((t-i*duration)/1.4))
   return <div key={i} role="button" tabIndex={0} aria-pressed={selected?.key===label} style={{opacity:selected&&selected.key!==label?.36:1}}
   onClick={e=>{e.stopPropagation();select({key:label,detail:label+'　'+num})}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.click()}}}><span>{label}</span><div className="reel-axis">
    {!positive&&<em/>}<i style={{left:(positive?0:v<0?50-width:50)+'%',width:width+'%',background:v<0?coral:i%2?aqua:gold}}/>
    {limit&&<em style={{left:limit/max*100+'%',background:gold}}/>}</div>
    <b style={{opacity:active?1:ease((t-i*duration)/1.35),color:v<0?coral:undefined}}>{num}</b></div>
  })}
  </div>
 </div><Caption>{selected?.detail??caption}</Caption></>
}
function Club({db,t}:Pick<Library,'db'>&{t:number}){
 const members=Object.values(db.countries).filter(c=>c.first50).sort((a,b)=>a.first50!-b.first50!)
 const {selected,select}=useContext(Inspector)
 const year=Math.floor(clock(t,[[96,1992],[97.8,2005],[99,2011],[100.5,2025]]))
 const entered=members.filter(c=>c.first50!<=year).length
 const fallen=members.filter(c=>c.exits.length)
 const count=Math.floor(ease((t-101)/3.4)*fallen.length)
 return <><div className="reel-body"><div className="reel-data">
  <small>{t<101?year+'년까지 · 세계 전체':'세계 전체 · 한 번 이상 이탈'}</small>
  <strong style={{color:t<101?gold:coral}}>{t<101?entered:count}<i>곳</i></strong>
 </div><div className="reel-lights" role="img" aria-label={'경제권 하나당 점 하나, 기준선 이탈 '+count+'곳'}>
  {members.map((c,i)=><div key={c.iso3} title={c.name} role="button" tabIndex={0} aria-label={c.name} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.click()}}} onClick={e=>{e.stopPropagation();select({detail:c.name+'　'+c.first50+'년 진입 · '+(c.exits.length?c.exits[0]+'년 이탈':'이탈 미관측')})}}><i style={{background:i>=entered?'#43505e':fallen.slice(0,count).includes(c)?coral:gold,opacity:i>=entered?.4:1}}/></div>)}
 </div></div><Caption>{selected?.detail??(t<101?'세계 217개 경제권으로 시야를 넓히면.':'도달한 32곳 중 19곳이 다시 내려갔습니다.')}</Caption></>
}
export {money,clamp,ease,clock,value,Caption,Lines,Bars,Club}
