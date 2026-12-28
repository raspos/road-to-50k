import {useMemo,useContext,useLayoutEffect,useRef,useState} from 'react'
import {decomposeGniChange,fmtSignedUsd} from '../math'
import {Inspector,Caption,clock,ease,clamp,gold,aqua,coral,value,money} from './Graphics'
import type {Library} from './program'
import type {useProjection} from './LiveSimulation'
import type {Point} from '../lab/model'

const lerp=(a:number,b:number,k:number)=>a+(b-a)*k
const tones:Record<string,string>={USA:gold,CHE:gold,KOR:gold,JPN:coral,CAN:aqua,IRL:coral,NLD:aqua,SGP:aqua,GDP:aqua}
const unit='1인당 명목 GNI · 미 달러'
const keys=['실질성장','물가','해외소득','인구','환율']
const groups=[['KOR'],['USA','CAN','JPN'],['JPN'],['CHE','NLD','IRL'],['IRL','GDP'],['USA','SGP']]
const timeline=[
 [[9.6,1970],[10.3,1970],[12.8,1994],[13.7,1998],[14.6,2005],[15.9,2014],[17,2014],[18.5,2025],[19.4,2025],[20.1,2026],[21.6,2026],[22.7,2027]],
 [[81,2011],[83,2011],[84.6,2013],[85.7,2013],[87,2015],[88.3,2015],[91.1,2021],[92.3,2021],[94,2025]],
 [[110.6,2011],[112,2011],[113,2012],[114.5,2013],[116,2013],[119.5,2024],[120.8,2024],[121.5,2025]],
 [[149.6,1994],[151,1997],[152,1997],[153.8,2003],[155.1,2007],[156.3,2009],[158.3,2015],[159,2016],[159.8,2018],[161.7,2025]],
 [[163,2007],[164,2007],[165.2,2009],[166.5,2012],[167.4,2012],[169.1,2015],[170,2015],[170.7,2016],[171.7,2016],[174,2025]],
 [[197,2011],[198,2011],[200.3,2015],[201.5,2015],[204,2020],[206,2025]]
] as [number,number][][]

type Props={data:Library,t:number,caption:string,active:boolean,fold:number,behind:boolean,future:ReturnType<typeof useProjection>}
export default function Continuum({data,t,caption,active,fold,behind,future}:Props){
 const {selected,select}=useContext(Inspector)
 const {entered,outlook,db,ireland,dataset}=data,c=db.countries
 const archive=useMemo(()=>{
   const paths:Record<string,Point[]>={}
   for(const id of [...entered.map(p=>p.iso3),'KOR'])paths[id]=c[id].series
   paths.KOR=[...paths.KOR,{year:2026,value:outlook.gni2026},{year:2027,value:outlook.gni2027}]
   paths.GDP=ireland.series.map(r=>({year:r.year,value:r.gdp!}))
   return paths
 },[data])
 const paths={...archive}
 const sim=t>=266, korea=t>=217
 if(korea){
   paths.KOR=[...c.KOR.series,...future.traces[0].points.filter(p=>p.year>2025)]
   if(future.traces[1])paths.shock=future.traces[1].points
 }
 const falls=useMemo(()=>entered.filter(p=>p.exits.length).map(p=>({...p,low:p.series.filter(r=>r.year>p.first50!).reduce((a,b)=>a.value<b.value?a:b)})),[data])
 const box=useRef<HTMLDivElement>(null)
 const [[w,h],size]=useState([700,360])
 useLayoutEffect(()=>{
   const el=box.current!
   const read=()=>{if(el.clientWidth&&el.clientHeight)size([el.clientWidth,el.clientHeight])}
   const ro=new ResizeObserver(read);ro.observe(el);read()
   return ()=>ro.disconnect()
 },[])
 const step=(a:number,b:number)=>ease((t-a)/(b-a))
 const cohort=t>=45&&t<81,rows=t>=67.6&&t<81
 const choice=behind?undefined:selected
 const focus=cohort?entered.find(p=>p.iso3===choice?.key):undefined
 const crowd=cohort&&!focus
 const bridge=t>=123&&t<146, won=t>=139&&t<149
 const period=t<81?0:t<107?1:t<146?2:t<163?3:t<197?4:5
 const current=korea?(sim&&future.traces[1]?['KOR','shock']:['KOR']):groups[period]
 const ids=focus?[focus.iso3]:current
 const name=(id:string)=>sim&&id==='KOR'?future.traces[0].name:id==='shock'?'환율 충격':id==='GDP'?'1인당 GDP':id==='IRL'&&period===4?'1인당 GNI':c[id].name
 const tint=(id:string)=>id==='shock'?coral:id==='IRL'&&period===4?gold:tones[id]||aqua
 const begin=korea?2011:focus?((choice?.year??2025)<focus.first50!-3?1970:focus.first50!-3):[1970,2011,2011,1994,2007,2011][period]
 const end=korea?2035:period||focus?2025:2027
 const rise=sim?future.year:korea?2025:clock(t,timeline[period])
 const playhead=Math.max(sim?2025:begin,Math.min(end,choice?.year??rise))
 const report=Math.floor(playhead)
 const elapsed=clock(t,[[45,-3],[49.6,-3],[51.2,0],[52.5,0],[57.5,8]])
 const count=entered.filter(p=>p.first50!+elapsed>=p.exits[0]).length
 // Camera move 1: bring the countries into Korea's calendar, translate each
 // origin to its own entry, then reveal AFTER entry without advancing past 2025.
 const align=focus?0:step(47.6,49.6)
 const lane=focus?0:active&&cohort?(rows?1:0):step(66.6,68.6)*(1-step(79.8,82))
 const split=active?(period>0?1:0):step(79.8,82)
 const isolate=step(106.9,109.2)
 const irelandZoom=step(162.3,164)
 const handoff=active&&!behind?(t>=123?1:0):step(121.7,123.9)
 const release=active&&!behind?(t>=146?1:0):step(145.2,148.8)
 const narrow=w<540,small=w<380,short=h<175
 const left=small?33:48,right=w-(small?10:16),top=short?14:24,bottom=h-(short?22:32),height=bottom-top
 const cap=korea?lerp(100000,future.cap,step(265,270)):focus?(focus.iso3==='CHE'?125000:100000):t<107?55000+15000*step(45,47.5)+30000*split:
  t<149?100000-24000*isolate+74000*release:t<197?150000:100000
 const min=focus?0:30000*align*(1-split)
 const x=(v:number)=>(left+(right-left)*v)
 const y=(v:number)=>bottom-height*(v-min)/(cap-min)
 const camera=step(265,270)
 const startX=korea?lerp(2011,2021,camera):begin
 const finishX=korea?lerp(2025,2035,camera):end
 const date=(yr:number,a=startX,b=finishX)=>x((yr-a)/(b-a))
 const yearAxis=(yr:number)=>x((yr-2011)/14)
 const factors=useMemo(()=>{
   const series=dataset.formula.countries[won?'KOR':'JPN'].series
   return decomposeGniChange(series[won?2021:2011],series[won?2022:2025])
 },[data,won])
 const amounts=factors.factors.map(f=>f.usd_change)
 const stages=[factors.start_gni_pc]
 for(const v of amounts)stages.push(stages.at(-1)!+v)
 const progress=(i:number)=>active?1:won?ease((t-139-i*.72)/.85):ease((t-[122.1,124.2,125.9,127.6,129.3,131.5,135][i])/(i===5?2.8:1.15))
 const running=amounts.reduce((s,v,i)=>s+v*progress(i+1),stages[0])
 const barrel=(i:number)=>x((i+.5)/7)
 const waterfall=handoff*(1-release)

 const timeAxis=sim?[2021,2025,2030,2035]:korea?[2011,2018,2025]:cohort&&align>.52&&!focus?[-3,0,4,8]:period===0&&!focus?[1970,1990,2010,2027]:[begin,Math.floor((begin+end)/2),end]
 const ticks=[0,10000,20000,30000,40000,50000,60000,70000,75000,100000,125000,150000].filter(v=>
   v<=cap+.01&&v>=min&&(v===50000||v%((cap>110000||short)?50000:cap>73000?25000:10000)===0))
 const rowHeight=(h-22)/7
 const rowY=(i:number)=>22+(i+.5)*rowHeight
 const ruleWidth=Math.min(84,w*.224)
 const labelEnd=w-ruleWidth
 function choose(id:string,yr?:number){
   const p=c[id]
   const year=yr??p.exits[0]??p.first50!
   select({key:id,year,detail:p.first50+'년 진입 · '+(p.exits.length?p.exits[0]+'년 이탈 · '+(p.returns.length?p.returns[0]+'년 복귀':'2025년까지 미복귀'):'2025년까지 이탈 없음')})
 }
 function locate(px:number,py:number){
   const r=box.current!.getBoundingClientRect(),mx=px-r.left,my=py-r.top
   if(crowd){
     if(rows){const p=falls[Math.max(0,Math.min(6,Math.floor((my-22)/rowHeight)))];choose(p.iso3,p.low.year);return}
     let distance=Infinity,ref=entered[0],yr=ref.first50!
     for(const p of entered){
       const last=Math.min(2025,p.exits[0]??p.first50!+8)
       const raw=align<.5?1970+57*clamp((mx-left)/(right-left)):p.first50!-3+11*clamp((mx-left)/(right-left))
       const z=Math.min(last,Math.max(align<.5?1970:p.first50!-3,Math.round(raw)))
       const dx=align<.5?date(z):x((z-p.first50!+3)/11)
       const d=Math.hypot(dx-mx,y(value(p.series,z))-my)
       if(d<distance){distance=d;ref=p;yr=z}
     }
     choose(ref.iso3,yr);return
   }
   const yr=Math.max(sim?2025:begin,Math.round(startX+clamp((mx-left)/(right-left))*(finishX-startX)))
   select({...choice,year:yr})
 }
 function draw(id:string,index:number){
   const points=paths[id],p=c[id],first=p?.first50
   const early=period<2&&first!=null&&!focus
   const row=falls.findIndex(f=>f.iso3===id)
   const join=period===0&&!focus&&id!=='KOR'
   const visible=active&&!behind&&ids.includes(id)
   const laneEnd=first?Math.min(first+elapsed,2025,p.exits[0]??Infinity):2027
   let alpha=1,color=tint(id),from=begin,last=visible?end:playhead
   let X=(z:number)=>date(z),Y=y
   if(korea){
     if(id==='shock')from=2025
     if(!sim)last=2025
   }else if(early&&t<82&&!(period===1&&active)){
     const start=first-3
     from=1970
     const emerge=step(44.45+index*.11,46.65+index*.11)
     last=lerp(1970,laneEnd,emerge)
     color=laneEnd>=p.exits[0]?coral:elapsed>=0?gold:'#a9cace'
     alpha=emerge*(1-(row<0?lane:0))*(1-(groups[1].includes(id)?0:split))
     const laneX=(z:number)=>lerp(ruleWidth,labelEnd-2,(z-first)/(2025-first))
     const laneY=(v:number)=>rowY(row)+rowHeight*.18+(50000-v)/75000*rowHeight*.43
     const rowEnd=row<0?laneEnd:lerp(laneEnd,2025,step(68+row*.15,75+row*.23))
     last=lerp(lerp(last,rowEnd,lane),2011,split)
     X=z=>lerp(lerp(lerp(date(z,1970,2027),x((z-start)/11),align),laneX(z),lane),yearAxis(z),split)
     Y=v=>lerp(y(v),laneY(v),lane)
     if(row>=0&&lane>.5)color=p.returns.length&&rowEnd>=p.returns[0]?aqua:coral
     if(split>.5)color=tint(id)
   }else if(id==='KOR'&&!focus){
     alpha=1-step(47.45,49.25)
   }else if(t>=107&&t<110.6&&id!=='JPN'){
     from=2011;last=2025;alpha=1-isolate
   }else if(t>=107&&t<146&&id==='JPN'){
     if(!visible&&t<110.6)last=lerp(2025,2011,step(108.9,110.6))
     X=z=>lerp(yearAxis(z),lerp(barrel(0),barrel(6),(z-2011)/14),handoff)
     alpha=1-step(123,124.3)
   }else if(period===3||period===4){
     if(id==='GDP')alpha=active?1:irelandZoom
     if(id!=='GDP'&&id!=='IRL')alpha=1-irelandZoom
     if(!visible&&t>=162.3&&t<164){
       from=1994;last=lerp(2025,2007,irelandZoom)
     }
     X=z=>date(z,active?begin:lerp(1994,2007,irelandZoom),2025)
     alpha*=release
   }
   if(active&&!behind&&!crowd&&!ids.includes(id))return null
   if(alpha<=0||last<points[0].year)return null
   const tip=visible?playhead:last
   const coord=(z:number)=>X(z).toFixed(2)+','+Y(value(points,z)).toFixed(2)
   const tail=id==='KOR'&&last>2025
   const tipBase=tail?2025:last
   const line=points.filter(pt=>pt.year>=from&&pt.year<tipBase).map(pt=>X(pt.year).toFixed(2)+','+Y(pt.value).toFixed(2))
   line.push(coord(tipBase))
   const stop=!!choice?.key&&ids.includes(choice.key)&&choice.key!==id
   const cx=X(tip),cy=Y(value(points,tip))
   const activeColor=!sim&&id==='KOR'&&tip>2025?aqua:color
   const lineWidth=crowd||join?(lane>.5?2:1.75):2.9
   return <g key={id} data-country={id} opacity={alpha*(stop?.2:1)}>
     {lane>0&&row>=0&&<line x1={ruleWidth} x2={labelEnd} y1={rowY(row)+rowHeight*.18} y2={rowY(row)+rowHeight*.18} stroke={gold} opacity={lane*.6} strokeDasharray="3 4"/>}
     <g clipPath="url(#chart-edge)">
      {id==='KOR'&&<polygon fill="url(#koreaLight)" points={left+','+bottom+' '+line.join(' ')+' '+X(tipBase)+','+bottom}/>}
      <polyline className="progress-line" fill="none" stroke={color} strokeWidth={lineWidth} strokeDasharray={id==='shock'?'6 4':undefined} strokeLinejoin="round" strokeLinecap="round" points={line.join(' ')}/>
      {tail&&<polyline className="outlook-tail" points={[coord(2025),...points.filter(pt=>pt.year>2025&&pt.year<last).map(pt=>coord(pt.year)),coord(last)].join(' ')} stroke={sim?gold:aqua} strokeDasharray={sim?"7 4":"3 5"} strokeLinecap="round" strokeWidth="3.2" fill="none"/>}
      {id==='KOR'&&[1994,1998,2005,2014,2025,2026].filter(z=>z<=last).map(z=><circle key={z} cx={X(z)} cy={Y(value(points,z))} fill={z>2025?aqua:color} r={3}/>)}
      {!crowd&&<circle cx={cx} cy={cy} r="12" opacity=".18" fill={activeColor}/>}
      <circle className="live-head" cx={cx} cy={cy} r={crowd?lane>.5?2.8:3.6:5.3+lift*2.5} fill={activeColor} stroke="#081219" strokeWidth="1.4"/>
     </g>
   </g>
 }

 const list=focus?ids:t>=44.45&&t<82?[...entered.map(p=>p.iso3),'KOR']:t>=107&&t<110.6?groups[1]:
   t>=162.3&&t<164?[...groups[3],'GDP']:ids
 const detail=focus?choice?.detail:choice?.key&&bridge?choice.detail:choice?.year?choice.year+'년'+(period===0&&!focus&&choice.year>2025?' · 조건부 추산':''):null
 const status=t<75?'개국 이탈':'개국 복귀'
 const opacity=step(4,7.6)
 const compact=lerp(1,.405,fold)
 const lift=1-step(5,9.6)
 const hint=rows?'진입 · 최저액(연도) · 첫 복귀':align<.52?'같은 달력 위에서':'각국의 첫 진입을 0년으로'
 const width=right-left
 // Match the lamp at (1001,625) in the 1920×1080 river negative, accounting for
 // both transmission crops and the native object-fit:cover crop.
 const [origin,rebase]=useState({x:0,y:0})
 useLayoutEffect(()=>{
   if(!box.current||t>=10)return
   const portrait=matchMedia('(max-aspect-ratio:1/1) and (max-width:900px)').matches
   const dw=portrait?960:1920,dh=portrait?960:1080
   const zoom=Math.max(innerWidth/dw,innerHeight/dh)
   const r=box.current.getBoundingClientRect()
   const tr=new DOMMatrixReadOnly(getComputedStyle(box.current).transform)
   rebase({x:innerWidth/2+(portrait?36.45:41)*zoom-r.left+tr.e-left,y:innerHeight/2+(portrait?75.55:85)*zoom-r.top+tr.f-y(287)})
 },[w,h,t<10])

 return <>
 <div className="reel-body panorama-line" style={{opacity,pointerEvents:behind?'none':undefined}} aria-hidden={behind||undefined} inert={behind}>
  <div className="reel-data" style={{opacity:(1-fold)*step(6.1,9)}}>
    {crowd?<><small>해외 비교 {data.peers.length}개국 중　·　1970–2025</small>
      <strong className="hit-count">{rows?(t<75?falls.length:falls.filter(p=>p.returns.length).length):entered.length}
       {rows?<i>{status}</i>:count>0&&<><i>→</i><span style={{color:coral}}>{count}</span></>}</strong>
      <small>{unit}<br/>{hint}</small></>:bridge?
     <><small>{won?'한국':'일본'} · 1인당 GNI 변화 기여액</small>
     <strong className="statistic">{money(running)}</strong>
     <small>{won?'2021–2022　'+fmtSignedUsd(factors.actual_diff_usd):t<131.5?'시작액 + 누적 기여액':'달러당 79.81엔 → 149.66엔'}</small></>:
    <><div><small>{sim?'한국 · 1인당 GNI · 미 달러　┄ 조건부':period===4?'아일랜드 · 명목 미 달러':unit}</small>
      <strong>{report}<i>년</i></strong></div>
     <div className="reel-values">
      {ids.map(id=><div key={id} style={{color:!sim&&id==='KOR'&&report>2025?aqua:tint(id)}}>
       <button onClick={e=>{e.stopPropagation();select({...choice,year:report,key:id===choice?.key&&!focus?undefined:id})}}>
        <span>{name(id)}</span><b>{money(value(paths[id],report))}</b></button></div>)}
      {!focus&&period===0&&<small style={{color:aqua}}>┄　2026–27 조건부 추산</small>}
     </div></>}
  </div>
  <div ref={box} className="reel-plot world-chart" role={crowd||bridge?'group':'slider'}
   style={{transform:'translate('+(-fold*84)+'%,'+(fold*32)+'%) translate('+(lift*origin.x)+'px,'+(lift*origin.y)+'px) scale('+compact+')',opacity:1-fold*.5}}
   aria-label={crowd?'5만 달러 진입국':bridge?'소득 변화 분해':'연도별 수치 탐색'}
   tabIndex={behind||bridge||crowd?-1:0}
   aria-valuemin={sim?2025:begin} aria-valuemax={end} aria-valuenow={report}
   onClick={e=>e.stopPropagation()}
   onPointerDown={e=>{if(bridge||behind||e.button!==0)return;if(!crowd)e.currentTarget.setPointerCapture(e.pointerId);locate(e.clientX,e.clientY)}}
   onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)&&!bridge)locate(e.clientX,e.clientY)}}
   onKeyDown={e=>{
    if(bridge||crowd)return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.stopPropagation();e.preventDefault();select({...choice,year:Math.max(sim?2025:begin,Math.min(end,report+(e.key==='ArrowRight'?1:-1)))})
    }
   }}>
   <svg width={w} height={h} viewBox={'0 0 '+w+' '+h} aria-label={unit}>
    <defs>
      <linearGradient id="koreaLight" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={gold} stopOpacity=".28"/><stop offset="1" stopColor={gold} stopOpacity=".012"/></linearGradient>
      <clipPath id="chart-edge"><rect x={lerp(left-6,ruleWidth-3,lane)} y="0" width={lerp(width+12,labelEnd-ruleWidth+7,lane)} height={h}/></clipPath>
    </defs>
    <g opacity={1-lane}>
     {ticks.map(v=><g key={v} opacity={v===50000?step(5,8.6):(1-waterfall)*(1-fold)*(1-lift)}>
      <line className={v===50000?'threshold':undefined} x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={v===50000?gold:'#d7eaf3'} opacity={v===50000?.85:.16} strokeDasharray={v===50000?'6 5':undefined}/>
      <text x={left-7} y={y(v)+4} textAnchor="end" fill={v===50000?gold:'#b5c4cd'}>{v?v/10000+'만':'0'}</text>
     </g>)}
     <g opacity={(1-waterfall)*(1-fold)*(1-lift)}>
      {timeAxis.map((a,i)=>{
       const rel=cohort&&align>.52&&!focus
       return <text key={a} x={rel?x((a+3)/11):date(a)} y={h-4} textAnchor={!i?'start':i===timeAxis.length-1?'end':'middle'} fill={rel&&a===0?gold:'#c2ccd5'}>
        {rel?(a===0?'진입':(a>0?'+':'')+a+'년'):a}
       </text>
      })}
      {crowd?<line x1={x(3/11)} x2={x(3/11)} y1={top} y2={bottom} stroke={gold} strokeDasharray="3 4" opacity={align*.6}/>:
       <line x1={date(playhead)} x2={date(playhead)} y1={top} y2={bottom} stroke="white" strokeDasharray="2 5" opacity=".4"/>}
     </g>
    </g>
    {list.map(draw)}
    {lane>0&&<g opacity={lane} className="lane-text" fill="#edeeec" fontSize={short?10:narrow?11:15}>
      <text x={0} y={12} fill={gold}>최초 진입</text>
      <text x={w*.5} y={12} textAnchor="middle">최저 GNI</text>
      <text x={w} y={12} textAnchor="end" fill={aqua}>첫 복귀</text>
      {falls.map((p,i)=><g key={p.iso3} transform={'translate(0 '+rowY(i)+')'}>
        <text y={short?3:-2}>{p.name}</text>
        {!short&&<text y={13} fill={gold}>{p.first50}</text>}
        <text x={w*.51} y={short?3:-rowHeight*.12} textAnchor="middle" stroke="#0d1922" strokeWidth={3.2} paintOrder="stroke" strokeLinejoin="round" fill="#fff0d6" opacity={active?1:step(69.7+i*.45,70.5+i*.45)}>{money(p.low.value)} · {p.low.year}</text>
        <text x={w} y={4} textAnchor="end" fill={p.returns.length?aqua:coral} opacity={active?1:step(74+i*.5,74.8+i*.5)}>{p.returns[0]??'미복귀'}</text>
      </g>)}
    </g>}
    {waterfall>0&&<g opacity={waterfall} className="flow-columns" fontSize={Math.min(18,Math.max(9,w*.03))}>
     {[won?'2021':'2011',...keys,won?'2022':'2025'].map((key,i)=>{
       const amount=i===0?stages[0]:i===6?stages[5]:amounts[i-1]
       const a=i===0||i===6?0:stages[i-1],b=a+amount*progress(i)
       const col=amount<0?coral:i===0||i===6?gold:aqua
       const show=(n:number)=>i===0||i===6?money(n):fmtSignedUsd(n)
       const choose=()=>select({key,detail:key+'　'+show(amount)})
       return <g key={i} transform={'translate('+barrel(i)+' 0)'} opacity={choice&&choice.key!==key?.45:1}
        tabIndex={bridge?0:-1} role="button" aria-label={key+' '+show(amount)} onClick={choose}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}}}>
        <rect x={-width/14} width={width/7} height={h} fill="transparent"/>
        {i<6&&<line x1={width*.04} x2={width*.103} y1={y(b)} y2={y(b)} stroke="#c5d1d9" strokeDasharray="2 3" opacity={progress(i)}/>}
        <rect x={-width*.04} width={width*.08} y={y(Math.max(a,b))} height={Math.abs(y(b)-y(a))} fill={col}/>
        <text textAnchor="middle" y={y(Math.max(a,b))-7} fill={col} opacity={i===0||i===6?ease((progress(i)-.84)/.16):progress(i)}>{show(amount)}</text>
        <text textAnchor="middle" y={h-4} fill="#edf1f3">{key}</text>
       </g>
     })}
    </g>}
   </svg>
  </div>
 </div>
 {!behind&&crowd&&(!rows||active)&&<div className="country-key" onClick={e=>e.stopPropagation()}>
  {(rows?falls:entered).map(p=><button key={p.iso3} aria-label={p.name+' 연도별 GNI'}
   style={{color:p.first50!+elapsed>=p.exits[0]?coral:elapsed>=0?gold:'#b8cbd5'}}
   onClick={()=>choose(p.iso3)}>{p.name}</button>)}
 </div>}
 {!behind&&focus&&<div className="country-key" onClick={e=>e.stopPropagation()}><button onClick={()=>select({})}>← 전체 궤적</button>
    {entered.map(p=><button key={p.iso3} style={{color:p===focus?gold:undefined}} onClick={()=>choose(p.iso3)}>{p.name}</button>)}</div>}
 {!behind&&<Caption>{detail||caption}</Caption>}
 </>
}
