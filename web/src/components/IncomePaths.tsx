import { useState } from "react";
import { firstSustainedYear, pathSince30k } from "../raceAnalysis";
import type { RacePeer } from "../raceAnalysis";
import { fmtUsd } from "../math";
import "./income-analysis.css";

const width = 600;
const height = 220;
const formatter = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });

export default function IncomePaths({ peers, target }: { peers: RacePeer[]; target: number }) {
  const korea = peers.find((c) => c.iso3 === "KOR")!;
  const options = peers.filter((c) => c.iso3 !== "KOR" && c.first_reached.k30 !== null);
  const [comparison, setComparison] = useState("JPN");
  const [mode, setMode] = useState<"usd" | "relative">("usd");
  const [offset, setOffset] = useState(korea.latest_year - (korea.first_reached.k30 ?? korea.latest_year));
  const other = options.find((c) => c.iso3 === comparison) ?? options[0];
  const series = [korea, other].filter(Boolean).map((c) => {
    const observations = pathSince30k(c);
    const base = observations.find((p) => p.t === 0)?.gni_pc;
    const points = observations.flatMap((p) => {
      if (mode === "relative" && !base) return [];
      return [{ ...p, value: mode === "usd" ? p.gni_pc : (p.gni_pc / base! - 1) * 100 }];
    });
    return { country: c, points };
  });
  const elapsed = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.t)));
  const t = Math.min(elapsed, offset);
  const values = series.flatMap((s) => s.points.map((p) => p.value));
  const tick = mode === "usd" ? 25000 : 50;
  const min = Math.floor(Math.min(0, ...values) / tick) * tick;
  const max = Math.ceil(Math.max(mode === "usd" ? target : tick, ...values) / tick) * tick;
  const x = (v: number) => v / elapsed * width;
  const y = (v: number) => (max - v) / (max - min) * height;
  const ticks = Array.from({ length: Math.round((max - min) / tick) + 1 }, (_, i) => max - i * tick);
  const format = (v: number) => mode === "usd" ? fmtUsd(v) : formatter.format(v) + "%";
  const at = series.map((s) => s.points.find((p) => p.t === t));
  const gains = series.map((s, i) => {
    const base = s.points.find((p) => p.t === 0)?.gni_pc;
    return at[i] && base ? (at[i]!.gni_pc / base - 1) * 100 : null;
  });
  const lead = gains[0] != null && gains[1] != null ? gains[0] - gains[1] : null;

  return <figure className="econ-figure income-paths" id="race-paths">
    <figcaption><span className="econ-figure-time">최초 3만 달러 도달 연도 = T+0</span>
      <h3>출발선을 맞추면 보이는 소득의 궤적</h3>
      <p>각국이 처음 3만 달러 이상을 기록한 해에서 출발한다. 변화율은 그해의 실제 소득을 기준으로 계산한다.</p>
    </figcaption>
    <div className="path-controls">
      <label>한국과 비교할 국가 <select value={other?.iso3 ?? ""} onChange={(e) => setComparison(e.target.value)}>
        {options.map((c) => <option key={c.iso3} value={c.iso3}>{c.name_ko}</option>)}</select></label>
      <div role="group" aria-label="소득 경로 세로축 단위">{(["usd", "relative"] as const).map((m) =>
        <button className="ed-btn" key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{m === "usd" ? "명목 미 달러" : "도달 당시 대비 변화율"}</button>)}</div>
    </div>
    <div className="path-legend">{series.map((s, i) => <span key={s.country.iso3}><i className={i === 0 ? "path-kor" : "path-peer"} />{s.country.name_ko} · {s.country.first_reached.k30}년 출발</span>)}</div>
    <div className="path-unit">{mode === "usd" ? "1인당 명목 GNI · 미 달러" : "최초 도달 시점 대비 변화율 · %"}</div>
    <div className="path-plot" aria-hidden="true">
      {ticks.map((v) => <span key={v} className="path-y-tick" style={{ top: y(v) / height * 100 + "%" }}>{mode === "usd" ? (v / 10000).toLocaleString("ko-KR") + (v ? "만" : "") : v + "%"}</span>)}
      <svg viewBox={"0 0 " + width + " " + height} preserveAspectRatio="none">
        {ticks.map((v) => <line key={v} className={v === target && mode === "usd" ? "path-target" : "path-grid"} x1="0" x2={width} y1={y(v)} y2={y(v)} />)}
        <line className="path-cursor" x1={x(t)} x2={x(t)} y1="0" y2={height} />
        {series.map((s, i) => <g key={s.country.iso3} className={i ? "path-peer" : "path-kor"}>
          <path d={s.points.map((p, n, all) => (n && all[n - 1].t + 1 === p.t ? "L" : "M") + x(p.t) + "," + y(p.value)).join(" ")} />
          {s.points.map((p) => <circle key={p.t} cx={x(p.t)} cy={y(p.value)} r={p.t === t ? 4.2 : 1.6} />)}
        </g>)}
      </svg>
      {Array.from(new Set([0, Math.floor(elapsed / 2), elapsed])).map((v) => <span key={v} className="path-x-tick" style={{ left: x(v) / width * 100 + "%" }}>T+{v}</span>)}
    </div>
    <div className="path-readout">
      <label htmlFor="path-offset">출발 후 <strong>{t}년</strong></label>
      <input type="range" className="sim-range" id="path-offset" min="0" max={elapsed} value={t}
        aria-valuetext={"출발 후 " + t + "년"} onChange={(e) => setOffset(Number(e.target.value))} />
      <div aria-live="polite">{series.map((s, i) => <span key={s.country.iso3}>{s.country.name_ko} · {(s.country.first_reached.k30 ?? 0) + t}년 <b>{at[i] ? format(at[i]!.value) : "관측값 없음"}</b></span>)}</div>
    </div>
    {lead !== null && t > 0 && <p className="dna-observation">출발 후 {t}년간의 달러 소득 증가율을 비교하면 {Math.abs(lead) < 0.05 ? "두 나라가 표시 단위에서 같았다." : "한국이 " + formatter.format(Math.abs(lead)) + "%포인트 " + (lead > 0 ? "높았다." : "낮았다.")}</p>}
    <details className="ed-drawer"><summary>5만 달러 최초 도달과 3년 연속 유지 비교</summary>
      <div className="ed-drawer-content"><p>DataBrew는 3개 달력연도 연속으로 5만 달러 이상을 관측한 세 번째 해를 ‘안착’으로 표시한다. 첫 재하락은 최초 도달 후 다시 5만 달러 미만을 기록한 첫해다. 결측 연도에서 연속 관측은 끊긴다.</p>
      <div className="income-table-wrap" role="region" aria-label="국가별 소득 도달 기록" tabIndex={0}><table className="milestone-outcomes"><caption className="econ-sr">선정 비교국의 1인당 명목 GNI 도달·유지·재하락 기록</caption>
        <thead><tr><th scope="col">비교국</th><th scope="col">3만 도달</th><th scope="col">5만 도달</th><th scope="col">도달 기간</th><th scope="col">3년 안착</th><th scope="col">첫 재하락</th></tr></thead>
        <tbody>{peers.map((c) => {
          const stable = firstSustainedYear(pathSince30k(c), target);
          const { k30, k50 } = c.first_reached;
          return <tr key={c.iso3}><th scope="row">{c.name_ko}</th><td>{k30 ?? "미도달"}</td><td>{k50 ?? "미도달"}</td><td>{k30 !== null && k50 !== null ? (k50 - k30) + "년" : "—"}</td><td>{stable ?? "미관측"}</td><td>{k50 === null ? "해당 없음" : c.first_drop_year ?? "미관측"}</td></tr>;
        })}</tbody></table></div></div>
    </details>
    <p className="econ-source">자료 · 세계은행 WDI. 1970년부터 확보한 관측값에서 첫 도달을 찾았다. 빈 연도는 연결하지 않는다.</p>
  </figure>;
}
