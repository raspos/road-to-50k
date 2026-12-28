import type {RoadTo50kDataset} from '../types'
import type {PathData} from '../lab/model'
import type {IrelandData} from './Ireland'

export const acts=[
 {at:0, id:'title',label:'타이틀',title:'5만 달러, 그 이후'},
 {at:6, id:'chase',label:'지금',title:'왜 지금 5만 달러인가'},
 {at:64,id:'peers',label:'이탈',title:'5만 달러를 찍고 내려온 나라들'},
 {at:107,id:'japan',label:'일본',title:'일본은 왜 5만 달러를 잃었나'},
 {at:146,id:'keep',label:'회복',title:'위기를 딛고 더 부유해진 나라들'},
 {at:217,id:'korea',label:'조건',title:'한국은 무엇으로 5만 달러를 지킬까'},
 {at:266,id:'future',label:'미래',title:'2035년의 대한민국'},
 {at:300,id:'end',label:'에필로그',title:'5만 달러 국가에 사는 사람들'}
]
// [first frame of the subject, inspection frame, label]. The same cues drive
// the scrubber and the scene selector. No alternate chart pages are loaded.
export const stops:[number,number,string][]=[
 [6,22.9,'한국의 55년'],[25,29.2,'달성 환율'],[36,43.2,'GDP와 GNI'],[45,58,'11개국의 경로'],
 [67.6,79,'이탈과 복귀'],[81,94.5,'동시 진입국'],[96,105,'세계 전체'],
 [107,121,'일본의 궤적'],[123,136.8,'엔화와 소득'],[139,144.8,'원화와 소득'],
 [146,161.8,'세 나라의 회복'],[163,174.7,'아일랜드'],[176,181,'수정 GNI'],[183,188.5,'수출 산업'],
 [190,195.5,'소득의 여유 폭'],[197,206.8,'미국·싱가포르'],[208,215,'생산성 격차'],
 [217,228,'반도체 수출'],[230,237,'서비스업'],[239,246.7,'국외 소득'],[248,255.1,'생산연령인구'],
 [256,264,'환율 민감도'],[266,289.6,'2035년 실험'],[300,308,'에필로그']
]
export const stopAt=(s:number)=>stops.reduce((a,[at],i)=>s>=at?i:a,0)
export const duration=318
export const actAt=(s:number)=>acts.reduce((a,b,i)=>s>=b.at?i:a,0)
export const pages=[
 [['chase','한국의 55년'],['outlook','5만 달러의 조건'],['income','GDP와 GNI']],
 [['peers','11개국의 경로'],['line','첫 진입 이후'],['paths','두 나라 비교'],['club','세계 전체'],['examples','국가별 사례']],
 [['japan','일본의 5요인'],['decompose','국가·기간 변경']],
 [['ireland','아일랜드'],['keep','유지한 나라들'],['buffer','하락 실험'],['retention','첫 10년'],['structure','경제 구조']],
 [['conditions','한국과 비교국'],['korea','환율과 성장']],
 [['simulate','시뮬레이터']]
]
export function pageId(id:string){
 if(id==='future')return 'simulate'
 if(id==='film-sources')return 'credits'
 return pages.flat().some(([p])=>p===id)||id==='credits'?id:'chase'
}
export const pageChapter=(id:string)=>pages.findIndex(items=>items.some(([p])=>p===pageId(id)))+1
const topics:[number,string][]=[[0,'chase'],[25,'outlook'],[36,'income'],[45,'peers'],[81,'line'],[96,'club'],[107,'japan'],[139,'decompose'],[146,'peers'],[163,'ireland'],[190,'buffer'],[197,'keep'],[208,'structure'],[217,'conditions'],[256,'korea'],[266,'simulate'],[300,'credits']]
export const topic=(t:number)=>topics.reduce((prev,[at,id])=>t>=at?id:prev,'chase')
export const timeFor=(id:string)=>({peers:64,decompose:139,keep:197} as Record<string,number>)[id]??topics.find(([,p])=>p===id)?.[0]??acts[pageChapter(id)].at
type Outlook={gdpFx:number,gniFx:number,gni2026:number,gni2027:number,gdp2026:number,premiumPct:number,gdpFxExact:number,gniFxExact:number,growth2026:number,growth2027:number,fx2026:number,sources:{label:string,url:string}[]}
type Structure={countries:Record<string,{values:Record<string,number>}>,metrics:{key:string,korea:number,kept:number,exited:number}[]}
async function get<T>(url:string):Promise<T>{
 const res=await fetch(url)
 if(!res.ok)throw Error(url)
 return res.json()
}
async function read(){
 const [ireland,db,dataset,structure,outlook]=await Promise.all([get<IrelandData>('./edition/ireland.json'),get<PathData>('./edition/paths.json'),get<RoadTo50kDataset>('./data/road_to_50k_data.json'),get<Structure>('./edition/structure.json'),get<Outlook>('./edition/outlook.json')])
 const list=Object.values(db.countries).sort((a,b)=>a.name.localeCompare(b.name,'ko'))
 const eligible=list.filter(c=>dataset.formula.countries[c.iso3]?.available_years.length>=2)
 if(db.meta.endYear!==dataset.simulator.base_year||db.countries.KOR.latest!==dataset.simulator.base_values.gni_pc_usd||db.meta.gni.collected_at!==dataset.metadata.sources['NY.GNP.MKTP.CD'].collected_at)throw Error('자료의 기준 시점 불일치')
 const peers=dataset.default_peers.filter(id=>id!=='KOR').map(id=>db.countries[id])
 const entered=peers.filter(c=>c.first50!==null).sort((a,b)=>a.first50!-b.first50!)
 return {db,list,eligible,dataset,ireland,structure,outlook,peers,entered}
}
export type Library=Awaited<ReturnType<typeof read>>
let pending:Promise<Library>|undefined
export const library=()=>pending??(pending=read().catch(e=>{pending=undefined;throw e}))
