import {ease} from './Graphics'
import './title.css'

export default function Title({t}:{t:number}){
 const mast=ease(t/.98),name=ease((t-.36)/1.48),line=ease((t-1.4)/1.4)
 return <div className="title-black" style={{opacity:ease((5.98-t)/.92)}}>
   <div className="title-sign" style={{opacity:mast}}>databrew<div>BREWMENTARY</div></div>
   <h1 style={{opacity:name,letterSpacing:(-.018-.03*ease(t/4.6))+'em'}}>5만 달러, 그 이후</h1>
   <div className="title-road" lang="en" style={{opacity:line}}>ROAD TO $50K</div>
 </div>
}
