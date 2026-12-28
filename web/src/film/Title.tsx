import {ease} from './Graphics'
import './title.css'

// Last five seconds of the moving skyline. Keep the type in the same DOM
// through the hand-off from live film to its last exposed frame.
export default function Title({t}:{t:number}){
 const mast=ease((t+5.25)/1.15),name=ease((t+4.68)/1.58),line=ease((t+3.45)/1.5)
 return <div className="city-title" style={{opacity:1-ease((t-2.55)/3.65),transform:'translateY('+(-ease((t-2)/4)*5)+'vh)'}}>
   <div className="title-sign" style={{opacity:mast}}>databrew<div>BREWMENTARY</div></div>
   <h1 style={{opacity:name,letterSpacing:(-.008-.045*ease((t+4.68)/5.1))+'em'}}>5만 달러, 그 이후</h1>
   <div className="title-road" lang="en" style={{opacity:line}}>ROAD TO $50K</div>
 </div>
}
