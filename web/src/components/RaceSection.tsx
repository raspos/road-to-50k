import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { fmtUsd } from "../math";
import type { ArticleDataset } from "../articleData";
import "./race-formula.css";

interface BarRow {
  id: string;
  name: string;
  value: number | null;
  detail?: string;
  year?: number;
}

// The bars share the same table cells as their text equivalents. A screen reader
// gets the exact same ordering and values as the visual chart.
function RankedBars({ rows, caption, valueLabel, target, animate = false }: {
  rows: BarRow[];
  caption: string;
  valueLabel: string;
  target?: number;
  animate?: boolean;
}) {
  const body = useRef<HTMLTableSectionElement>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const previousTop = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    if (!animate || !body.current) return;
    const bounds = body.current.getBoundingClientRect();
    if (bounds.top > window.innerHeight || bounds.bottom < 0) return;
    const positions = new Map<string, number>();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const row of Array.from(body.current.rows).filter((row) => !!row.dataset.iso)) {
      const id = row.dataset.iso!;
      const top = row.offsetTop;
      const oldTop = previousTop.current.get(id);
      if (!reduced && oldTop !== undefined && oldTop !== top) {
        row.getAnimations().forEach((animation) => animation.cancel());
        row.animate([{ transform: `translateY(${oldTop - top}px)` }, { transform: "translateY(0)" }], { duration: 235, easing: "ease-out" });
      }
      positions.set(id, top);
    }
    previousTop.current = positions;
  }, [rows, animate]);

  const max = Math.max(target ?? 1, ...rows.map((row) => row.value ?? 0)) * 1.04;
  const markerStyle: CSSProperties = { left: `${((target ?? 0) / max) * 100}%` };
  return <table className={`income-bars ${target ? "income-bars-money" : "income-bars-years"}`}>
    <caption className="econ-sr">{caption}</caption>
    <thead><tr><th scope="col">국가</th>
      <th scope="col" className="income-bar-heading"><span className="econ-sr">비교 막대</span>
        {target && <i style={markerStyle} aria-hidden="true">5만</i>}
      </th>
      <th scope="col">{valueLabel}</th>
    </tr></thead>
    <tbody ref={body}>{rows.map((row) => <Fragment key={row.id}><tr data-iso={row.id} className={row.id === "KOR" ? "income-korea" : ""}>
      <th scope="row">{target && row.value !== null ? <button className="income-country" aria-expanded={expanded === row.id}
        aria-label={`${row.name} 목표 격차`} onClick={() => setExpanded(expanded === row.id ? null : row.id)}>{row.name}</button> : row.name}</th>
      <td className="income-bar-cell" aria-hidden="true">
        <span className={`income-bar-fill ${target && (row.value ?? 0) >= target ? "income-above" : ""}`} style={{width: `${(row.value ?? 0) / max * 100}%`}} />
        {target && <i className="income-target-line" style={markerStyle} />}
      </td>
      <td>{row.value === null ? "자료 없음" : target ? fmtUsd(row.value) : `${row.value}년`}{row.detail && <small>{row.detail}</small>}</td>
    </tr>{target && expanded === row.id && row.value !== null && <tr className="income-note"><td colSpan={3}>{row.year}년 {row.name} · 5만 달러 {row.value === target ? "도달" : `${row.value > target ? "초과" : "미달"} ${fmtUsd(Math.abs(row.value - target))}`}</td></tr>}</Fragment>)}</tbody>
  </table>;
}

export default function RaceSection({ data }: { data: ArticleDataset }) {
  const peers = useMemo(() => data.default_peers.map((iso) => data.race.countries[iso]).filter(Boolean), [data]);
  const latest = Math.max(...peers.map((c) => c.latest_year));
  const target = data.hero.target_usd;
  const korea = data.race.countries.KOR;
  const firstYear = Math.min(...peers.map((c) => c.series_1980_2025[0].year));
  const [year, setYear] = useState(firstYear);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    if (!playing) return;
    if (year >= latest) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setYear(year + 1), 660 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, year, latest, speed]);

  const current = useMemo(() => peers.map((c) => ({
    id: c.iso3, name: c.name_ko, value: c.latest_gni_pc, year: c.latest_year,
    detail: c.latest_year !== latest ? `${c.latest_year}년` : undefined,
  })).sort((a, b) => b.value - a.value), [peers, latest]);

  const durations = useMemo(() => peers.flatMap((c) => {
    const s = c.stay_30k_to_50k;
    if (!s) return [];
    const years = s.years_to_50k ?? s.years_elapsed_since_30k;
    if (years === undefined) return [];
    const note = s.first_50k_year === null ? "미도달" : c.latest_gni_pc < target ? "도달 후 하락" : "도달";
    return [{ id: c.iso3, name: c.name_ko, value: years, detail: `${s.first_30k_year}–${s.first_50k_year ?? s.latest_year} · ${note}` }];
  }).sort((a, b) => a.value - b.value), [peers, target]);

  const historic = useMemo(() => peers.map((c) => ({
    id: c.iso3, name: c.name_ko, year, value: c.series_1980_2025.find((p) => p.year === year)?.gni_pc ?? null,
  })).sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity)), [peers, year]);
  const korIndex = historic.findIndex((row) => row.id === "KOR");
  const korValue = historic[korIndex]?.value;
  const observed = historic.filter((row) => row.value !== null);
  const reaching = current.filter((row) => row.value >= target).length;
  const source = "자료 · 세계은행 WDI. 명목 GNI(미 달러)를 총인구로 나눈 값.";

  return <section className="ed-section" id="race" aria-labelledby="race-title">
    <div className="ed-sec-head"><div>
      <span className="ed-sec-kicker">02 · THE RACE</span>
      <h2 id="race-title" className="ed-sec-title">5만 달러를 향한 경주</h2>
      <p className="econ-chapter-intro">한국이 3만 달러에 처음 도달한 해는 {korea.first_reached.k30}년이다. 다른 나라들은 3만 달러에서 5만 달러까지 몇 년이 걸렸을까?</p>
    </div></div>
    <div className="race-comparison">
      <figure className="econ-figure">
        <figcaption><span className="econ-figure-time">{latest}년 기준 · 1인당 명목 GNI</span>
          <h3>{peers.length}개 비교국 중 {reaching}개국이<br />5만 달러 선을 넘는다</h3>
          <p>점선은 1인당 5만 달러 기준선이다. 국가명을 누르면 기준선과의 차이를 볼 수 있다.</p>
        </figcaption>
        <RankedBars rows={current} target={target} caption="국가별 최근 1인당 국민소득" valueLabel="미 달러" />
        <p className="econ-source">{source}</p>
      </figure>
      <figure className="econ-figure">
        <figcaption><span className="econ-figure-time">최초 도달 연도 비교 · 경과 연수</span>
          <h3>같은 3만 달러에서 출발해<br />5만 달러에 이르기까지</h3>
          <p>처음 5만 달러에 도달한 해까지 계산했다. 미도달 국가는 마지막 관측 연도까지의 기간이다.</p>
        </figcaption>
        <RankedBars rows={durations} caption="3만 달러에서 5만 달러까지의 기간과 도달 여부" valueLabel="기간 · 상태" />
        <p className="econ-source">자료 · 세계은행 WDI. 도달 여부는 각국의 연간 관측값 기준.</p>
      </figure>
    </div>
    <figure className="econ-figure race-history">
      <figcaption><span className="econ-figure-time">연도별 실적 · {firstYear}–{latest}</span>
        <h3>한 해씩 되짚어 본 국민소득 순위</h3>
        <p>연도를 움직이면 같은 해의 나라별 순위와 한국의 위치를 비교할 수 있다.</p>
      </figcaption>
      <div className="race-interactive">
        <div className="race-controller">
          <label htmlFor="race-year">비교할 연도</label>
          <output htmlFor="race-year" className="race-year-number">{year}</output>
          <input id="race-year" className="sim-range" type="range" min={firstYear} max={latest} value={year} aria-valuetext={`${year}년`}
            onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }} />
          <div className="race-year-bounds"><span>{firstYear}</span><span>{latest}</span></div>
          <div className="race-playback"><button className="ed-btn active-green" onClick={() => {
            if (!playing && year === latest) setYear(firstYear);
            setPlaying(!playing);
          }}>{playing ? "일시정지" : "재생"}</button>
            <button className="ed-btn" onClick={() => { setYear(firstYear); setPlaying(true); }}>다시 재생</button>
          </div>
          <div className="race-speed" role="group" aria-label="재생 속도"><span>속도</span>{[0.5, 1, 2].map((s) =>
            <button className="ed-btn" key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}×</button>
          )}</div>
          <p className="race-standing">{year}년 한국 <strong>{fmtUsd(korValue)}</strong>
            <span>{korValue == null ? "해당 연도 자료 없음" : `관측된 ${observed.length}개국 중 ${korIndex + 1}위`}</span></p>
        </div>
        <RankedBars rows={historic} target={target} caption={`${year}년 국가별 1인당 국민소득 순위`} valueLabel="미 달러" animate />
      </div>
      <p className="econ-source">{source} 해당 연도 자료가 있는 국가만 순위에 포함했다.</p>
    </figure>
    <a className="continue-link" href="#dna">다음 장 <span>성장 DNA →</span></a>
  </section>;
}
