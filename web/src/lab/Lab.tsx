import { useEffect, useRef, useState } from "react";
import type { RoadTo50kDataset } from "../types";
import type { PathData } from "./model";
import Paths from "./Paths";
import Factors from "./Factors";
import Future from "./Future";
import Method from "./Method";
import Cases from "./Cases";
import Retention from "./Retention";
import "./lab.css";

const tabs = {paths:"국가 비교", retention:"유지 조건", factors:"소득 분해", future:"시뮬레이션", method:"출처·방법"};
export type LabTab = keyof typeof tabs;
type Props = { initial:LabTab; onBack:()=>void; paths?:PathData; example?:number; onContinue?:()=>void };

async function readJson<T,>(url:string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("자료 요청에 실패했습니다.");
  return response.json();
}

async function load(paths?: PathData) {
  const [source,dataset] = await Promise.all([
    paths ?? readJson<PathData>("./edition/paths.json"),
    readJson<RoadTo50kDataset>("./data/road_to_50k_data.json"),
  ]);
  const list = Object.values(source.countries).sort((a,b)=>a.name.localeCompare(b.name,"ko"));
  const eligible = list.filter(c=>dataset.formula.countries[c.iso3]?.available_years.length >= 2);
  if (source.meta.endYear !== dataset.simulator.base_year ||
    source.countries.KOR.latest !== Number(dataset.simulator.base_values.gni_pc_usd.toFixed(2)) ||
    source.meta.gni.collected_at !== dataset.metadata.sources["NY.GNP.MKTP.CD"].collected_at) {
    throw new Error("관측 자료와 시뮬레이션 기준 시점이 다릅니다.");
  }
  return {dataset,list,eligible,source};
}

let pending: ReturnType<typeof load> | undefined;
export default function Lab({ initial, onBack, paths, example, onContinue }:Props) {
  const [testRate,setTestRate]=useState(example);
  const [tab,setTab] = useState(initial);
  const [visible,setVisible] = useState([initial]);
  const [iso,setIso] = useState("KOR");
  const [data,setData] = useState<Awaited<ReturnType<typeof load>>>();
  const [error,setError] = useState(false);
  const [retry,setRetry] = useState(0);
  const main = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);

  useEffect(()=>{
    let alive = true;
    pending ??= load(paths);
    pending.then(result=>{ if (alive) setData(result) }).catch(()=>{
      pending=undefined;
      if (alive) setError(true);
    });
    return ()=>{alive=false};
  },[retry,paths]);

  useEffect(()=>{
    nav.current?.querySelector<HTMLButtonElement>("[aria-pressed=true]")?.focus({preventScroll:true});
    main.current?.scrollTo(0,0);
  },[tab]);

  function go(next:LabTab) {
    setVisible(prev=>prev.includes(next)?prev:[...prev,next]);
    setTab(next);
    main.current?.scrollTo(0,0);
  }
  return <div className="lab" ref={main} onKeyDown={e=>{
    e.stopPropagation();
    if (e.key==="Escape" && !main.current?.querySelector("dialog[open]")) onBack();
  }}>
    <div className="lab-top">
      <div className="lab-wrap">
        <button className="lab-back" onClick={onBack}><span aria-hidden>←</span> 본편으로</button>
        <nav ref={nav} aria-label="데이터 탐색">
          {(Object.keys(tabs) as LabTab[]).map(id=>
            <button key={id} aria-pressed={tab===id} onClick={()=>go(id)}>{tabs[id]}</button>)}
        </nav>
        {onContinue?<button className="lab-brand chapterNext" onClick={onContinue}>다음 장 재생</button>:<span className="lab-brand">databrew</span>}
      </div>
    </div>
    <div className="lab-wrap lab-content" role="main" aria-label="5만 달러의 조건 데이터 탐색">
      {error ? <div role="alert">
        <p>같은 시점의 관측 자료와 분석 자료를 불러올 수 없습니다.</p>
        <button className="lab-link" onClick={()=>{setError(false);setRetry(retry+1)}}>다시 불러오기</button>
      </div> : !data ? <p role="status">국가별 자료를 불러오는 중…</p> : <>
        {visible.includes("paths") && <section hidden={tab!=="paths"}>
          <Paths list={data.list} eligible={data.eligible} chooseFactors={value=>{setIso(value);go("factors")}}/>
          <Cases list={data.list} dataset={data.dataset} select={value=>{setIso(value);go("factors")}}/>
        </section>}
        {visible.includes("retention") && <section hidden={tab!=="retention"}><Retention initial="IRL" onTry={rate=>{setTestRate(rate);go("future")}}/></section>}
        {visible.includes("factors") && <section hidden={tab!=="factors"}>
          <Factors key={iso} list={data.eligible} countries={data.dataset.formula.countries} selected={iso} choose={setIso}/>
        </section>}
        {visible.includes("future") && <section hidden={tab!=="future"}>
          <Future key={testRate} example={testRate} sim={data.dataset.simulator} korea={data.source.countries.KOR}/>
        </section>}
        {visible.includes("method") && <section hidden={tab!=="method"}>
          <Method meta={data.source.meta}/>
        </section>}
        <div className="lab-footer">
          <span>세계은행 WDI · {data.source.meta.startYear}–{data.source.meta.endYear}년 관측</span>
          <div>
            <a href="./analysis.html#race">소득 레이스</a>
            <a href="./analysis.html#dna">산업 구조</a>
            <a href="./analysis.html#simulator">목표 조건 역산</a>
            <a href="./analysis.html#illusion">생활 수준</a>
          </div>
        </div>
      </>}
    </div>
  </div>;
}
