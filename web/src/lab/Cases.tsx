import {fmtUsd,fmtSignedUsd,decomposeGniChange} from '../math'
import type {PathCountry} from './model'
import type {RoadTo50kDataset} from '../types'

const examples=[
 ['USA','미국','달러가 기준인 나라','2020년 실적도 6만 달러를 웃돌았다. 미국의 소득은 이미 달러로 표시되므로 환산율 기여는 0이다.',10.25,77.07],
 ['FIN','핀란드','세 번 내려갔다가 세 번 돌아왔다','2009년과 2012년 이탈 뒤에는 각각 2년 만에 복귀했다. 2015년 이탈 뒤에는 6년이 걸렸다. 2011년 이후 유로화 약세가 국내 생산물 가격 상승분을 상당 부분 상쇄했다.',15.71,59.46],
 ['JPN','일본','엔화로 늘고 달러로 줄었다','2011년 403만 엔에서 2025년 573만 엔으로 1인당 소득이 늘었다. 같은 기간 달러당 약 80엔이던 환산율은 150엔에 가까워졌다.',18.82,71.12],
 ['CAN','캐나다','6년 만에 돌아온 선','2015년 이탈 이후 이듬해 4만 2천 달러 아래로 내려갔다. 2021년 다시 5만 달러를 넘었다. 생산 증가분을 인구 증가와 캐나다달러 약세가 상쇄한 구간이 있었다.',9.32,64.11]
] as const

export default function Cases({list,dataset,select}:{list:PathCountry[];dataset:RoadTo50kDataset;select:(iso:string)=>void}){
 return <div className="country-studies">
  <h1>네 나라의 소득과 산업 구조</h1>
  <p className="lab-note">2011~2025년 1인당 명목 GNI · 미 달러</p>
  {examples.map(([id,name,title,desc,industry,services])=>{
    const country=list.find(c=>c.iso3===id)!
    const rows=dataset.formula.countries[id].series
    const v=decomposeGniChange(rows[2011],rows[2025])
    return <details key={id}>
      <summary>{name}　{title}</summary>
      <p>{desc}</p>
      <p className="lab-note">첫 진입 {country.first50}년 {fmtUsd(country.entry)} · 최고 {country.peakYear}년 {fmtUsd(country.peak)} · 2025년 {fmtUsd(country.latest)}<br/>
      2011~2025년 실질 GDP 기여 {fmtSignedUsd(v.factors[0].usd_change)} · 환율 기여 {fmtSignedUsd(v.factors[4].usd_change)}<br/>
      2022년 GDP 중 제조업 {industry}% · 서비스업 {services}%</p>
      <button className="lab-link" onClick={()=>select(id)}>{name}의 다섯 요인 살펴보기</button>
    </details>
  })}
  <details>
   <summary>비교 기준과 출처</summary>
   <p>미국·일본·캐나다는 2011년에, 핀란드는 2008년에 처음 5만 달러에 도달했다. 핀란드는 13개 비교국 밖에서 여러 차례 이탈한 사례다. 네 나라 모두 2011~2025년을 기준으로 실질 생산과 환율의 기여액을 비교했다. 산업 비중은 2022년 수치이며 소득 변동의 원인으로 단정할 수 없다.</p>
   <div className="lab-links">
    <a href="https://data.worldbank.org/indicator/NY.GNP.MKTP.CD">세계은행 명목 GNI</a>
    <a href="https://data.worldbank.org/indicator/NV.IND.MANF.ZS">제조업 부가가치</a>
    <a href="https://data.worldbank.org/indicator/NV.SRV.TOTL.ZS">서비스업 부가가치</a>
   </div>
  </details>
 </div>
}
