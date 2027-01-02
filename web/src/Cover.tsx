import { useEffect, useRef, useState } from "react";
import type { HeroData, RaceCountry } from "./types";
import { fmtPct, fmtUsd } from "./math";

const chapters = [
  ["cover", "표지"], ["race", "성장 레이스"], ["dna", "성장 DNA"],
  ["formula", "성장 공식"], ["simulator", "시뮬레이터"], ["illusion", "5만 달러의 착시"], ["epilogue", "에필로그"],
] as const;

export function Masthead({ ready }: { ready: boolean }) {
  const [active, setActive] = useState("cover");
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      const top = (header.current?.offsetHeight ?? 60) + 48;
      let current = "cover";
      for (const [id] of chapters) {
        const section = document.getElementById(id);
        if (section && section.getBoundingClientRect().top <= top) current = id;
      }
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
      if (progress.current) progress.current.style.transform = `scaleX(${ratio})`;
      setActive(current);
      frame = 0;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ready]);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); menu.current?.focus(); }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const index = chapters.findIndex(([id]) => id === active);
  return <header ref={header} className="masthead">
    <a href="#story" className="skip-link">본문으로 이동</a>
    <div className="container masthead-row">
      <div className="masthead-brand"><a className="wordmark" href="https://databrew.co.kr/">databrew</a><a className="series-name" href="#cover">경제특집</a></div>
      <button type="button" ref={menu} className="menu-toggle" aria-expanded={open} aria-controls="chapters" onClick={() => setOpen(!open)}>
        <span>0{index + 1} / 0{chapters.length}</span> {chapters[index][1]} <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      <nav id="chapters" aria-label="특집 목차" className={open ? "chapter-nav is-open" : "chapter-nav"}>
        {chapters.map(([id, label], i) => <a href={`#${id}`} key={id} aria-current={active === id ? "location" : undefined} onClick={() => setOpen(false)}><small>0{i + 1}</small>{label}</a>)}
      </nav>
    </div>
    <div ref={progress} className="reading-progress" aria-hidden="true" />
  </header>;
}

type Series = RaceCountry["series_1980_2025"];

function IncomeTrace({ hero, series }: { hero: HeroData; series: Series }) {
  const first = series[0], last = series[series.length - 1];
  const left = 45, right = 399, top = 38, bottom = 216;
  const ceiling = Math.max(hero.target_usd, ...series.map(p => p.gni_pc));
  const x = (year: number) => left + (right - left) * (year - first.year) / Math.max(1, last.year - first.year);
  const y = (value: number) => bottom - (bottom - top) * value / ceiling;
  const line = series.map((p, i) => `${i && series[i - 1].year === p.year - 1 ? "L" : "M"}${x(p.year).toFixed(2)},${y(p.gni_pc).toFixed(2)}`).join(" ");
  const crossing = series.find(p => p.year === hero.first_30k_year);
  const ticks = [first.year, ...[1990, 2000, 2010, 2020].filter(year => year > first.year && year < last.year - 7), last.year];
  return <figure className="cover-figure">
    <div className="figure-rubric"><span>FIG. 01</span><span>{first.year} — {last.year}</span></div>
    <h2>한국의 1인당 국민소득</h2><p className="figure-unit">시장환율 기준 명목 GNI · 미국 달러</p>
    <svg viewBox="0 0 448 247" className="income-trace" role="img" aria-labelledby="trace-title trace-desc">
      <title id="trace-title">한국의 연도별 1인당 국민소득과 5만 달러 목표선</title>
      <desc id="trace-desc">{first.year}년 {fmtUsd(first.gni_pc, 0)}에서 {last.year}년 {fmtUsd(last.gni_pc, 0)}. {hero.first_30k_year}년에 처음 3만 달러를 넘었다.</desc>
      {[0, 10000, 20000, 30000, 40000].map(v => <g key={v}><line className="trace-rule" x1={left} x2={right} y1={y(v)} y2={y(v)} /><text x={left - 8} y={y(v) + 4} textAnchor="end">{v === 0 ? "0" : v / 1000 + "k"}</text></g>)}
      <line className="trace-target" x1={left} x2={right} y1={y(hero.target_usd)} y2={y(hero.target_usd)} />
      <text className="trace-goal-label" x={right} y={y(hero.target_usd) - 10} textAnchor="end">목표 {fmtUsd(hero.target_usd, 0)}</text>
      <path className="trace-series" d={line} />
      {crossing && <g><line className="trace-guide" x1={x(crossing.year)} y1={y(crossing.gni_pc)} x2={x(crossing.year) - 23} y2={y(crossing.gni_pc) - 31} />
        <circle cx={x(crossing.year)} cy={y(crossing.gni_pc)} r="3.6" className="trace-point" /><text className="trace-note" x={x(crossing.year) - 24} y={y(crossing.gni_pc) - 36} textAnchor="end">{crossing.year} · 첫 3만 달러</text></g>}
      <circle cx={x(last.year)} cy={y(last.gni_pc)} r="4.5" className="trace-point" />
      <text className="trace-latest" x={right + 1} y={y(last.gni_pc) - 12} textAnchor="end">{fmtUsd(last.gni_pc, 0)}</text>
      {ticks.map(year => <text key={year} x={x(year)} y={bottom + 20} textAnchor="middle">{year}</text>)}
    </svg>
    <figcaption>자료 · World Bank, World Development Indicators</figcaption>
  </figure>;
}

export function Cover({ hero, series, milestones }: { hero: HeroData; series: Series; milestones: RaceCountry["first_reached"] }) {
  return <section id="cover" className="cover container" aria-labelledby="cover-heading">
    <div className="issue-line"><span><i /> ECONOMY <b>/</b> DATA JOURNALISM</span><span>{hero.latest_year}년 실적 기준</span></div>
    <div className="cover-spread">
      <div className="cover-copy">
        <div className="cover-slug">ROAD TO $50K</div>
        <div className="cover-target" aria-hidden="true"><span>$</span>{fmtUsd(hero.target_usd, 0).slice(1)}</div>
        <h1 id="cover-heading">대한민국 5만 달러의 조건</h1>
        <p className="cover-deck">한국은 왜 3만 달러대에 오래 머물렀을까.<br />다음 1만 달러는 어디에서 올까.</p>
        <a className="read-story" href="#race">특집 읽기 <span aria-hidden="true">↓</span></a>
      </div>
      <IncomeTrace hero={hero} series={series} />
      <div className="cover-ledger">
        <dl><dt>한국의 1인당 국민소득</dt><dd>{fmtUsd(hero.gni_per_capita_usd, 0)}</dd><dd className="ledger-note">{hero.latest_year}년 · World Bank WDI</dd></dl>
        <dl><dt>목표까지 남은 금액</dt><dd>{fmtUsd(hero.remaining_usd, 0)}</dd><dd className="ledger-note">1인당 명목 GNI 기준</dd></dl>
        <dl><dt>5만 달러 달성률</dt><dd>{fmtPct(hero.achievement_rate_pct, 1)}</dd><dd className="target-meter" aria-hidden="true"><i style={{ width: `${Math.min(100, hero.achievement_rate_pct)}%` }} /></dd></dl>
      </div>
    </div>
    <details className="ed-drawer film-basis" id="income-sources">
      <summary>2025년, 본편은 36,963달러인데 왜 여기서는 36,958달러일까?</summary>
      <div className="film-method">
        <p>본편의 국내 실적은 한국은행이 발표한 1인당 명목 GNI를 썼다. 국제 비교와 중기 시나리오는 14개국에 공통으로 적용한 세계은행 WDI의 당해 미 달러 GNI를 총인구로 나눴다.</p>
        <p>2025년 원화 GNI 2,717.0628조 원과 인구 51,684,564명을 고정해도 두 자료의 연평균 원·달러 환율을 각각 적용하면 두 값이 재현된다. 소득 차이로 해석할 필요는 없다.</p>
        <div className="film-table"><table><caption>원화 GNI ÷ 인구 ÷ 연평균 환율 · 2025년</caption>
          <thead><tr><th scope="col">자료</th><th scope="col">환율</th><th scope="col">산출액</th><th scope="col">달러 표시</th></tr></thead>
          <tbody><tr><th scope="row">한국은행</th><td>1,422.22원</td><td>$36,963.41</td><td>$36,963</td></tr>
          <tr><th scope="row">세계은행</th><td>1,422.4408원</td><td>$36,957.67</td><td>$36,958</td></tr></tbody>
        </table></div>
        <p>한국은행 ECOS 공표값은 36,963.4달러다. 표는 소수점 아래를 반올림해 표시했다. 세계은행의 연평균 환율은 반올림하기 전 값으로 계산했다.</p>
        <div className="film-source-links"><a href="https://www.bok.or.kr/portal/bbs/B0000501/view.do?menuNo=200690&amp;nttId=10098382">한국은행 국민계정</a><a href="https://ecos.bok.or.kr/">ECOS 200Y101 · 731Y004</a><a href="https://data.worldbank.org/indicator/NY.GNP.MKTP.CD?locations=KR">WDI 명목 GNI</a><a href="https://data.worldbank.org/indicator/SP.POP.TOTL?locations=KR">총인구</a><a href="https://data.worldbank.org/indicator/PA.NUS.FCRF?locations=KR">연평균 환율</a></div>
      </div>
    </details>
    <figure className="threshold-story"><h2>다음 1만 달러까지 걸린 시간</h2>
      <ol>{(["k10", "k20", "k30", "k40", "k50"] as const).map((key, i, keys) => {
        const year = milestones[key];
        const previous = i ? milestones[keys[i - 1]] : null;
        return <li key={key} className={year == null ? "unreached" : ""}><strong>{i + 1}만 달러</strong>
          <span>{year == null ? "미도달" : `${year}년`}</span>
          <small>{previous != null ? (year != null ? `직전 문턱에서 ${year - previous}년` : `직전 문턱 이후 ${hero.latest_year - previous}년 경과`) : (year != null ? "첫 도달" : "목표")}</small>
        </li>;
      })}</ol>
      <figcaption>각 문턱을 처음 넘은 연도 사이의 간격. 달러 소득이 다시 낮아진 해도 경과 기간에 포함한다.</figcaption>
    </figure>
    <details className="cover-milestones"><summary>한국의 연도별 실적 보기</summary>
      <table><caption>한국의 연도별 1인당 명목 GNI · World Bank WDI</caption><thead><tr><th>연도</th><th>미국 달러</th></tr></thead><tbody>{series.map(p => <tr key={p.year}><th scope="row">{p.year}</th><td>{fmtUsd(p.gni_pc, 0)}</td></tr>)}</tbody></table>
    </details>
  </section>;
}
