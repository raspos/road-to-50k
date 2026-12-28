import {useContext} from 'react'
import {acts,actAt,type Library} from './program'
import {Caption,Club,ease,Inspector} from './Graphics'
import {Incomes,Exchange} from './DataScenes'
import Measures from './Measures'
import Continuum from './Continuum'
import {useProjection} from './LiveSimulation'

// Editorial coordinates. Every pose is reversible when scrolling.
const cues=[0,6,9.6,25,36,45,60,64,67.6,81,96,107,110.6,123,139,146,149.6,163,176,
 183,190,197,208,217,220.6,230,239,248,256,266,269.6,295,300]
function message(t:number){
 if(t<45)return t<13.4?'1970년, 한 사람당 287달러.':
      t<16.5?'외환위기로 꺾였던 소득은 다시 올랐습니다.':
      t<21?'2026년 4만 달러를 넘는다면, 3만 달러에서 12년.':
      '그다음 1만 달러는 단 1년일 수도 있습니다.'
 if(t<60)return t<49?'먼저 5만 달러에 도달한 나라들은 어떻게 됐을까.':t<52.5?'5만 달러를 넘은 11개국.':t<57.5?'다시 선을 내준 나라가 늘어납니다.':'11개국 중 7개국.'
 if(t<64)return '대한민국은 5만 달러를 지킬 수 있을까.'
 if(t<81)return t<71?'얼마나 깊게 떨어졌을까.':t<75?'아일랜드와 일본은 4만 달러마저 내줬습니다.':'2025년까지 돌아오지 못한 나라는 일본뿐입니다.'
 if(t<107)return t<84?'세 나라는 2011년 함께 5만 달러를 넘었습니다.':t<87?'일본은 2년 만에 선을 내줬습니다.':
      t<90?'2015년에는 캐나다도 이탈했습니다.':t<93?'캐나다가 돌아오기까지 6년.':'미국과 일본의 격차는 5만 달러를 넘었습니다.'
 if(t<123)return t<114?'일본이 선 위에 머문 건 두 해뿐이었습니다.':t<119?'2013년 이후 한 번도 돌아오지 못했습니다.':'일본 경제가 그만큼 작아졌을까요?'
 if(t<139)return t<127.5?'생산과 물가가 오르고,':t<131.5?'해외소득과 인구 감소도 1인당 소득을 높였습니다.':t<135?'엔화 약세가 증가분을 모두 지웠습니다.':'14년 사이 1인당 1만 2,235달러가 줄었습니다.'
 if(t<146)return t<142?'한국도 2022년 실질 생산이 늘었지만,':'원화 약세가 네 요인의 증가분을 지웠습니다.'
 if(t<163)return t<153.5?'스위스도 5만 달러를 내준 적이 있습니다.':t<157?'2003년 복귀한 뒤 줄곧 선을 지켰습니다.':
      t<160?'아일랜드와 네덜란드도 한 차례씩 이탈했습니다.':'세 나라 모두 다시 선을 넘었습니다.'
 if(t<197)return t<166.6?'아일랜드는 금융위기 때 선 아래로 떨어졌습니다.':t<170.4?'2015년에도 85달러가 모자랐습니다.':
      t<173?'이듬해인 2016년, 다시 선을 넘었습니다.':'복귀한 해부터 10년 연속입니다.'
 return t<200.6?'미국과 싱가포르는 같은 해에 진입했습니다.':t<204?'싱가포르는 2015년에도 선을 지켰습니다.':'두 나라 모두 15년 연속 5만 달러 이상입니다.'
}

// A shot opens out from the graphic at each editorial hinge. Keep the data
// mounted throughout the transition, including while a reader scrolls back.
export default function Motion({t,data,active,depth}:{t:number;data:Library;active:boolean;depth:number}){
 const part=Math.max(1,actAt(t)),act=acts[part]
 const cue=cues.reduce((a,b)=>t>=b?b:a,0)
 const {selected}=useContext(Inspector)
 const step=(a:number,b:number)=>ease((t-a)/(b-a))
 const band=(a:number,b:number)=>step(a-1.4,a+.45)*(1-step(b-.55,b+1.35))
 const fold=band(25,45)+band(96,107)+band(176,197)+band(208,266)
 const behind=(t>=25&&t<45)||(t>=96&&t<107)||(t>=176&&t<197)||(t>=208&&t<266)
 const forecast=useProjection({data,t,active:active&&t>=266&&t<300})
 const sim=t>=266
 const chapter=t>=60&&t<68?'대한민국은 5만 달러를 지킬 수 있을까.':
    t>=265&&t<270?'2035년, 대한민국은 어디에 있을까.':
    t>=216?acts[6].title:t>=145?acts[4].title:t>=105?acts[3].title:act.title
 const filming=depth>0&&t<300&&!selected
 const cut=filming?depth:0
 const open=(1-step(3.5,7.8)),close=step(297.7,300.3)
 const opacity=(1-open)*(1-close)*(1-cut)
 if(t>=300)return <div className="reel-end" data-scene={cue}>
  <Caption>{t<303.7?'2035년, 대한민국은 어디에 있을까.':t<307.4?'5만 달러였던 나라로 남을까.':
   t<311.9?'아니면 6만 달러, 7만 달러를 향해 나아갈까.':
   t<315?'5만 달러는 결승선이 아니다.':'새로운 출발선이다.'}</Caption>
 </div>
 return <>
   <section className="reel-graphic" data-scene={cue} data-depth={behind?'detail':'path'}
     style={{'--pull':0,'--fold':fold,'--coda':0,opacity,transform:'scale('+(1+.05*cut)+')'} as React.CSSProperties}>
     <div className="reel-chapter" style={{opacity:1-cut}}>
       <i>{part===7?'EPILOGUE':'0'+part}</i><span>{act.title}</span>
     </div>
     <Continuum t={t} data={data} caption={sim?forecast.caption:message(t)} active={active} fold={fold} behind={behind} future={forecast}/>
     {t>=25&&t<36&&<Exchange data={data} t={t}/>}
     {t>=36&&t<45&&<Incomes data={data} t={t}/>}
     {t>=96&&t<107&&<Club db={data.db} t={t}/>}
     {((t>=175&&t<197)||(t>=207&&t<256))&&<Measures data={data} t={t} active={active}/>}
     {t>=256&&t<266&&<Exchange data={data} t={t} stress/>}
     {sim&&forecast.controls}
   </section>
   {filming&&<div className="film-question" style={{opacity:cut,transform:'translateY('+(1-cut)*12+'px)'}}><h1>{chapter}</h1></div>}
 </>
}
