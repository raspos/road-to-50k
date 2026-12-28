import {createContext,useContext,type ReactNode} from 'react'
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
function value(points:Point[],year:number){
 const a=points.find(p=>p.year===Math.floor(year))!
 const b=points.find(p=>p.year===a.year+1)
 return a.value+(b?b.value-a.value:0)*(year-a.year)
}
function Caption({children}:{children:ReactNode}){
 return <p className="reel-caption">{children}</p>
}
function Club({db,t}:Pick<Library,'db'>&{t:number}){
 const members=Object.values(db.countries).filter(c=>c.first50).sort((a,b)=>a.first50!-b.first50!)
 const {selected,select}=useContext(Inspector)
 const year=Math.floor(clock(t,[[96,1992],[97.8,2005],[99,2011],[100.5,2025]]))
 const entered=members.filter(c=>c.first50!<=year).length
 const exitYear=Math.floor(clock(t,[[101,1997],[102,2009],[103,2015],[104,2025]]))
 const fallen=members.filter(c=>c.exits[0]<=exitYear)
 const count=t<101?0:fallen.length
 return <><div className="reel-body"><div className="reel-data">
  <small>{t<101?year+'년까지 · 세계 전체':exitYear+'년까지 · 한 번 이상 이탈'}</small>
  <strong style={{color:t<101?gold:coral}}>{t<101?entered:count}<i>곳</i></strong>
 </div><div className="reel-lights" role="img" aria-label={'경제권 하나당 점 하나, 기준선 이탈 '+count+'곳'}>
  {members.map((c,i)=><div key={c.iso3} title={c.name} role="button" tabIndex={0} aria-label={c.name} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.click()}}} onClick={e=>{e.stopPropagation();select({detail:c.name+'　'+c.first50+'년 진입 · '+(c.exits.length?c.exits[0]+'년 이탈':'이탈 미관측')})}}><i style={{background:i>=entered?'#43505e':fallen.slice(0,count).includes(c)?coral:gold,opacity:i>=entered?.4:1}}/></div>)}
 </div></div><Caption>{selected?.detail??(t<101?'세계 217개 경제권으로 시야를 넓히면.':t<103.7?'5만 달러를 내준 곳이 하나씩 드러납니다.':'도달한 32곳 중 19곳이 다시 내려갔습니다.')}</Caption></>
}
export {money,clamp,ease,clock,value,Caption,Club}
