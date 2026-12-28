import { useRef, useState } from "react";
import type { PathCountry, PathType } from "./model";

export const groups: Record<PathType, string> = {
  A: "지속 성장형", B: "정체·등락형", C: "재이탈형", D: "재진입형",
  short: "관측 5년 미만", gap: "진입 후 공백", below: "미도달", missing: "미관측",
};

export default function CountryPicker({ list, selected, label, choose, color }: {
  list: PathCountry[];
  selected: PathCountry;
  label: string;
  choose: (iso: string) => void;
  color?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const results = list.filter(c => {
    const needle = query.trim().toLowerCase();
    const alias = c.iso3 === "KOR" ? "대한민국 " : "";
    return (filter === "all" || filter === c.type || (filter === "hit" && c.first50 != null)) &&
      (alias + c.name + " " + c.nameEn + " " + c.iso3).toLowerCase().includes(needle);
  });
  function select(id: string) {
    dialog.current?.close();
    choose(id);
  }
  return <>
    <button className="lab-country" aria-label={label + " 선택, " + selected.name} aria-haspopup="dialog" onClick={() => {
      setQuery(""); setFilter("all"); dialog.current?.showModal(); search.current?.focus();
      dialog.current?.querySelector(".lab-options")?.scrollTo(0,0);
    }}>
      {color && <i aria-hidden style={{backgroundColor:color}} />}
      <span>{selected.name}</span>
      <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden><path d="M1 2L7 8L13 2" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
    </button>
    <dialog ref={dialog} className="lab-picker" aria-label={label + " 선택"} onClick={e => {
      if (e.currentTarget === e.target) dialog.current?.close();
    }}>
      <div>
        <div className="lab-row">
          <h3>{label} 선택</h3>
          <button aria-label="선택창 닫기" className="lab-close" onClick={()=>dialog.current?.close()}>×</button>
        </div>
        <div className="lab-search">
          <input ref={search} type="search" aria-label="국가명 또는 코드" placeholder="국가명 또는 코드" value={query}
            onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
              if (e.key === "Enter" && !e.nativeEvent.isComposing && results.length) {
                e.preventDefault();
                select(results[0].iso3);
              }
            }}/>
          <select aria-label="5만 달러 경로 유형" value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="all">유형 전체</option>
            <option value="hit">5만 진입</option>
            {Object.entries(groups).map(([k,text]) => list.some(c=>c.type===k) &&
              <option key={k} value={k}>{text}</option>)}
          </select>
        </div>
        <p role="status">국가·경제권 {results.length}곳</p>
        <div className="lab-options">
          {results.map(c => <button key={c.iso3} onClick={()=>select(c.iso3)} aria-pressed={c === selected}>
            <span><small>{c.iso3}</small> {c.name}</span>
            <span>{c.first50 != null && c.first50 + "년 · "}{groups[c.type]}</span>
          </button>)}
          {!results.length && <p>검색어나 경로 유형을 바꿔 보세요.</p>}
        </div>
      </div>
    </dialog>
  </>;
}
