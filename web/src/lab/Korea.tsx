import { useEffect, useId, useState } from "react";
import type { SimulatorConfig } from "../types";
import { breakEvenFx, projectPaths, shockFx } from "./model";
import "./korea.css";

type Report = {
  meta: { start: number; end: number };
  metrics: {
    key: string; kept: number | null; exited: number | null; korea: number | null;
    keptN: number; exitedN: number;
  }[];
  countries: { KOR: { annual: Record<string, (number | null)[]> } };
};
type Row = [label: string, value: number, highlight?: boolean];
type Note = {
  number: string; unit: string; caption: string;
  chart: string; rows: Row[]; format: (n: number) => string;
  title: string; evidence: string; takeaway: string;
  sources: [label: string, url: string][];
};
const topics = ["반도체", "생산성", "서비스업", "인구", "해외소득", "환율"] as const;
type Topic = typeof topics[number];
const wdi = "https://data.worldbank.org/indicator/";
const pct = (n: number) => n.toFixed(2) + "%";
const integer = (n: number) => Math.round(n).toLocaleString("ko-KR");

// Annual merchandise totals and semiconductor exports in USD 100 million.
const chips2024 = 100 * 1419 / 6838;
const chips2025 = 100 * 1734 / 7097;
const chips: Note = {
  number: chips2025.toFixed(1), unit: "%", caption: "2025년 한국 상품 수출 중 반도체 비중",
  chart: "전체 상품 수출액 대비 반도체 수출액", format: n => n.toFixed(1) + "%",
  rows: [["2024년", chips2024], ["2025년", chips2025, true]],
  title: "반도체가 수출의 약 4분의 1을 차지했다",
  evidence: "2025년 한국의 상품 수출액 7,097억 달러 가운데 반도체가 1,734억 달러를 차지했다. 반도체 가격과 수요가 흔들리면 전체 수출 실적도 영향을 받기 쉽다.",
  takeaway: "수출액에는 수입한 원재료 값도 들어간다. 반도체 경기가 꺾일 때 다른 업종이 국내에서 얼마나 많은 부가가치를 만들어 내는지도 살펴야 한다.",
  sources: [
    ["산업부 2024년 수출 실적", "https://english.motir.go.kr/eng/article/EATCLdfa319ada/2185/view?bbsCdN=2&pageIndex=1"],
    ["산업부 2025년 수출 실적", "https://english.motir.go.kr/eng/article/EATCLdfa319ada/2470/view"],
  ],
};

function exchangeRate(sim: SimulatorConfig): Note | undefined {
  const paths = projectPaths(sim);
  const base = paths[0], shock = paths.find(p => p.id === "shock")!;
  const first = base.series.find(p => p.year === base.entry);
  const next = base.series.find(p => p.year === shock.shockYear);
  const stressed = shock.series.find(p => p.year === shock.shockYear);
  if (!first || !next || !stressed) return;
  const limit = breakEvenFx(base.params, first.value, sim.target_gni_pc_usd);
  return {
    number: "+" + limit.toFixed(2), unit: "%", caption: "기준 경로에서 진입 이듬해 5만 달러를 지킬 수 있는 원·달러 환율 상승률 상한",
    chart: next.year + "년 가정별 1인당 명목 GNI", format: n => integer(n) + "달러",
    rows: [["환율 그대로", next.value], ["환율 +" + shockFx + "%", stressed.value, true]],
    title: "5만 달러를 넘은 뒤 원화가 약해진다면",
    evidence: "기준 경로에서 한국은 " + first.year + "년 " + integer(first.value) + "달러로 처음 5만 달러를 넘는다. 이듬해 달러당 원화 환율이 " + shockFx + "% 오르면 달러 소득은 " + integer(stressed.value) + "달러로 내려간다.",
    takeaway: "실질 GDP와 GDP 디플레이터가 각각 연 2% 오르고, 인구가 0.1% 줄며, 순본원소득 비율은 GDP의 1.7%로 둔 별도 실험이다. 2025년 실적이나 본편의 5년 평균과 구분한다. 성장률이 달라지면 감당할 수 있는 환율 상승폭도 바뀐다.",
    sources: [["계산 근거와 가정", "./edition/retention.md"]],
  };
}

function structuralNotes(report: Report): Partial<Record<Topic, Note>> {
  const { start, end } = report.meta;
  const period = start + "년부터 " + end + "년까지";
  const series = report.countries.KOR.annual;
  const metric = (key: string) => report.metrics.find(m => m.key === key)!;
  const notes: Partial<Record<Topic, Note>> = {};
  const prod = metric("productivity"), growth = metric("productivityGrowth");
  const services = metric("services");
  const peers = (m: typeof prod): Row[] =>
    [["한국", m.korea!, true], ["무이탈 " + m.keptN + "곳", m.kept!], ["이탈 " + m.exitedN + "곳", m.exited!]];
  const complete = (m: typeof prod) => [m.korea, m.kept, m.exited].every(Number.isFinite);
  if (complete(prod) && complete(growth)) notes["생산성"] = {
    number: growth.korea!.toFixed(2), unit: "%", caption: period + " 한국의 취업자당 실질 GDP 증가율 평균",
    chart: "같은 기간 취업자당 GDP 평균과 집단별 중앙값 · 2021년 불변 PPP 국제달러",
    rows: peers(prod), format: integer,
    title: "생산성은 빠르게 늘었지만 격차가 남았다",
    evidence: "한국의 취업자당 실질 GDP 증가율은 10년간 5만 달러를 지킨 곳의 중앙값(" + pct(growth.kept!) + ")과 이탈을 겪은 곳의 중앙값(" + pct(growth.exited!) + ")을 웃돌았다.",
    takeaway: "하지만 취업자 한 명이 만들어 낸 부가가치는 두 집단보다 적었다. 일손이 줄어드는 상황에서 이 격차를 좁히려면 일한 시간과 시간당 생산성을 나눠 봐야 한다.",
    sources: [["세계은행 취업자당 GDP", wdi + "SL.GDP.PCAP.EM.KD"]],
  };
  if (complete(services)) notes["서비스업"] = {
    number: services.korea!.toFixed(2), unit: "%", caption: period + " 한국 GDP에서 서비스업 부가가치가 차지한 비중의 평균",
    chart: "서비스업 부가가치 비중 평균과 집단별 중앙값", rows: peers(services), format: pct,
    title: "서비스업의 생산성을 높일 인력이 관건이다",
    evidence: "OECD는 한국에서 내수 중심의 일부 서비스 중소기업이 디지털 기술을 도입할 숙련 인력을 구하는 데 어려움을 겪는다고 짚었다.",
    takeaway: "서비스업 비중이 커져도 일하는 한 사람이 더 많은 가치를 만드는지는 별개다. 기술을 도입한 뒤 업종별로 시간당 부가가치가 얼마나 늘었는지까지 확인해야 한다.",
    sources: [
      ["세계은행 서비스업", wdi + "NV.SRV.TOTL.ZS"],
      ["OECD 한국경제보고서 2024", "https://www.oecd.org/en/publications/oecd-economic-surveys-korea-2024_c243e16a-en/full-report/red-light-green-light-reforms-to-boost-productivity_1e59e1af.html"],
    ],
  };
  const endpoints = (values: (number | null)[]): Row[] =>
    [[start + "년", values[0]!], [end + "년", values.at(-1)!, true]];
  const population = series.workingAge, changes = series.workingGrowth;
  const years = [...changes].reverse().findIndex(n => n == null || n >= 0);
  const streak = years < 0 ? changes.length : years;
  if (population.every(Number.isFinite) && changes.every(Number.isFinite)) notes["인구"] = {
    number: String(streak), unit: "년", caption: end + "년까지 한국의 15~64세 인구가 연속으로 줄어든 기간",
    chart: "전체 인구 중 15~64세 비중", rows: endpoints(population), format: pct,
    title: "10년 평균에 가려진 생산가능인구의 감소",
    evidence: period + " 15~64세 인구의 연평균 증가율은 " + pct(metric("workingGrowth").korea!) + "였다. 10년 평균만 보면 " + (end - streak + 1) + "년부터 해마다 줄어든 변화가 가려진다.",
    takeaway: "1인당 소득은 전체 인구로 나눈다. 생산을 떠받치는 인력은 취업 여부에 따라 달라진다. 연령대별 고용률과 일하는 시간도 함께 봐야 줄어든 일손의 영향을 알 수 있다.",
    sources: [["세계은행 15~64세 인구", wdi + "SP.POP.1564.TO"], ["세계은행 총인구", wdi + "SP.POP.TOTL"]],
  };
  if (series.nfi.every(Number.isFinite)) notes["해외소득"] = {
    number: series.nfi.at(-1)!.toFixed(2), unit: "%", caption: end + "년 한국의 국내총생산(GDP) 대비 국외순수취본원소득 비율",
    chart: "해외에서 받은 본원소득과 지급한 본원소득의 차이 ÷ GDP", rows: endpoints(series.nfi), format: pct,
    title: "해외에서 받은 소득이 지급한 소득보다 컸다",
    evidence: "해외에서 받은 배당·이자·임금 등에서 해외로 지급한 몫을 빼면 국외순수취본원소득이 남는다. 이 금액이 양수인 만큼 한국의 국민총소득(GNI)은 국내총생산보다 컸다.",
    takeaway: "해외 자산 가격이 오른 만큼 국민소득이 늘지는 않는다. 국내 성장이 둔화한 해에도 배당·이자 등으로 얼마나 꾸준히 순소득을 얻었는지 살펴야 한다.",
    sources: [["세계은행 원화 GNI", wdi + "NY.GNP.MKTP.CN"], ["세계은행 원화 GDP", wdi + "NY.GDP.MKTP.CN"]],
  };
  return notes;
}

function Detail({ note }: { note: Note }) {
  const max = Math.max(...note.rows.map(([, value]) => value));
  return <div className="kr-detail">
    <div className="kr-graphic">
      <strong>{note.number}<span>{note.unit}</span></strong>
      <p>{note.caption}</p>
      <div className="kr-bars">
        <small>{note.chart}</small>
        {note.rows.map(([label, value, highlight]) => <div className="kr-row" key={label}>
          <span>{label}</span>
          <span className="kr-track" aria-hidden="true">
            <span style={{width: 100 * value / max + "%", background: highlight ? "var(--gold)" : "var(--aqua)"}} />
          </span>
          <b>{note.format(value)}</b>
        </div>)}
      </div>
    </div>
    <div className="kr-copy">
      <h3>{note.title}</h3>
      <details>
        <summary>수치의 의미와 해석</summary>
        <p>{note.evidence}</p>
        <p>{note.takeaway}</p>
      </details>
      <div className="kr-links">{note.sources.map(([label, url]) =>
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">{label} <span aria-hidden="true">↗</span></a>
      )}</div>
    </div>
  </div>;
}

export default function Korea({ sim }: { sim?: SimulatorConfig } = {}) {
  const [topic, select] = useState<Topic>("반도체");
  const [notes, setNotes] = useState<Partial<Record<Topic, Note>>>();
  const [scenario, setScenario] = useState<Note | null>();
  const [retry, setRetry] = useState(0);
  const panel = useId();
  useEffect(() => {
    const cancel = new AbortController();
    fetch("./edition/structure.json", { signal: cancel.signal })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(report => { if (!cancel.signal.aborted) setNotes(structuralNotes(report)); })
      .catch(() => { if (!cancel.signal.aborted) setNotes({}); });
    return () => cancel.abort();
  }, [retry]);
  useEffect(() => {
    if (sim || topic !== "환율" || scenario !== undefined) return;
    const cancel = new AbortController();
    fetch("./data/road_to_50k_data.json", { signal: cancel.signal })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => { if (!cancel.signal.aborted) setScenario(exchangeRate(data.simulator) ?? null); })
      .catch(() => { if (!cancel.signal.aborted) setScenario(null); });
    return () => cancel.abort();
  }, [sim, topic, scenario]);
  const note = topic === "반도체" ? chips : topic === "환율" ? (sim ? exchangeRate(sim) : scenario) : notes?.[topic];
  const loading = topic === "환율" ? !sim && scenario === undefined : !notes;
  return <section className="kr-conditions" aria-labelledby={panel + "-heading"}>
    <h2 id={panel + "-heading"}>한국이 5만 달러를 지키려면</h2>
    <div className="kr-topics" role="group" aria-label="한국 경제의 여섯 가지 쟁점">
      {topics.map((label, index) => <button key={label} type="button" aria-controls={panel}
        aria-pressed={label === topic} onClick={() => select(label)}>
        <span aria-hidden="true">0{index + 1}</span>{label}
      </button>)}
    </div>
    <div id={panel} aria-live="polite" aria-atomic="true">
      {note ? <Detail key={topic} note={note} /> :
        <p className="kr-state">{loading ? "자료를 불러오는 중입니다." : <>수치를 확인할 수 없습니다.{" "}
          <button type="button" onClick={() => { setScenario(undefined); setNotes(undefined); setRetry(n => n + 1); }}>다시 불러오기</button></>}</p>}
    </div>
    <a className="kr-next" href="#future">한국의 미래 경로 계산하기 <span aria-hidden="true">→</span></a>
  </section>;
}
