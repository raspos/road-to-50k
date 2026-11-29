import { useEffect, useMemo, useState } from "react";
import Chart from "./components/Chart";
import { decomposeGniChange, fmtNum, fmtPct, fmtSignedUsd, fmtUsd, runSimulation } from "./math";
import type {
  DnaCountryProfile,
  HeroData,
  RaceCountry,
  RoadTo50kDataset,
  SimulatorParams,
} from "./types";

const KOR_COLOR = "#084C33";
const PEER_DARK = "#4A524D";
const PEER_MUTED = "#A3AAA5";
const CRIMSON = "#B82222";

const COUNTRY_FLAGS: Record<string, string> = {
  KOR: "🇰🇷",
  USA: "🇺🇸",
  JPN: "🇯🇵",
  DEU: "🇩🇪",
  GBR: "🇬🇧",
  FRA: "🇫🇷",
  ITA: "🇮🇹",
  CHE: "🇨🇭",
  SGP: "🇸🇬",
  IRL: "🇮🇪",
  DNK: "🇩🇰",
  NLD: "🇳🇱",
  AUS: "🇦🇺",
  CAN: "🇨🇦",
  ESP: "🇪🇸",
};

// Embedded SVG Flag Data URIs so Windows browsers render crisp full-color flags inside ECharts
const FLAG_SVGS: Record<string, string> = {
  KOR: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" fill="#fff" stroke="#ccc" stroke-width="1"/><circle cx="18" cy="12" r="6" fill="#CD2E3A"/><path d="M18,12 a3,3 0 0,1 6,0 a3,3 0 0,1 -6,0 a3,3 0 0,0 -6,0 a3,3 0 0,0 6,0" fill="#0047A0"/><g stroke="#000" stroke-width="1.3"><line x1="7" y1="5" x2="10" y2="9"/><line x1="8.5" y1="3.8" x2="11.5" y2="7.8"/><line x1="26" y1="15" x2="29" y2="19"/><line x1="24.5" y1="16.2" x2="27.5" y2="20.2"/><line x1="26" y1="9" x2="29" y2="5"/><line x1="24.5" y1="7.8" x2="27.5" y2="3.8"/><line x1="7" y1="19" x2="10" y2="15"/><line x1="8.5" y1="20.2" x2="11.5" y2="16.2"/></g></svg>`),
  USA: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" fill="#B22234"/><g fill="#fff"><rect y="3.4" width="36" height="1.8"/><rect y="7" width="36" height="1.8"/><rect y="10.6" width="36" height="1.8"/><rect y="14.2" width="36" height="1.8"/><rect y="17.8" width="36" height="1.8"/><rect y="21.4" width="36" height="1.8"/></g><rect width="15" height="12.5" fill="#3C3B6E"/></svg>`),
  JPN: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" fill="#fff" stroke="#ccc" stroke-width="1"/><circle cx="18" cy="12" r="6.5" fill="#BC002D"/></svg>`),
  DEU: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="8" fill="#000"/><rect y="8" width="36" height="8" fill="#D00"/><rect y="16" width="36" height="8" fill="#FFCE00"/></svg>`),
  GBR: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" fill="#012169"/><path d="M0,0 L36,24 M36,0 L0,24" stroke="#fff" stroke-width="4"/><path d="M0,0 L36,24 M36,0 L0,24" stroke="#C8102E" stroke-width="2"/><path d="M18,0 V24 M0,12 H36" stroke="#fff" stroke-width="6"/><path d="M18,0 V24 M0,12 H36" stroke="#C8102E" stroke-width="3.6"/></svg>`),
  FRA: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="12" height="24" fill="#002395"/><rect x="12" width="12" height="24" fill="#fff"/><rect x="24" width="12" height="24" fill="#ED2939"/><rect width="36" height="24" fill="none" stroke="#ccc" stroke-width="0.8"/></svg>`),
  ITA: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="12" height="24" fill="#009246"/><rect x="12" width="12" height="24" fill="#fff"/><rect x="24" width="12" height="24" fill="#CE2B37"/><rect width="36" height="24" fill="none" stroke="#ccc" stroke-width="0.8"/></svg>`),
  CHE: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" fill="#D52B1E"/><rect x="15.5" y="5" width="5" height="14" fill="#fff"/><rect x="11" y="9.5" width="14" height="5" fill="#fff"/></svg>`),
  SGP: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="12" fill="#EF3340"/><rect y="12" width="36" height="12" fill="#fff"/><circle cx="10" cy="6" r="4" fill="#fff"/><circle cx="11.5" cy="6" r="3.6" fill="#EF3340"/><rect width="36" height="24" fill="none" stroke="#ccc" stroke-width="0.8"/></svg>`),
  IRL: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="12" height="24" fill="#169B62"/><rect x="12" width="12" height="24" fill="#fff"/><rect x="24" width="12" height="24" fill="#FF883E"/><rect width="36" height="24" fill="none" stroke="#ccc" stroke-width="0.8"/></svg>`),
  DNK: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" fill="#C60C30"/><rect x="10" width="4" height="24" fill="#fff"/><rect y="10" width="36" height="4" fill="#fff"/></svg>`),
  NLD: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="8" fill="#AE1C28"/><rect y="8" width="36" height="8" fill="#fff"/><rect y="16" width="36" height="8" fill="#21468B"/></svg>`),
  AUS: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" fill="#00008B"/><path d="M0,0 L18,12 M18,0 L0,12" stroke="#fff" stroke-width="2.2"/><path d="M9,0 V12 M0,6 H18" stroke="#fff" stroke-width="3.2"/><path d="M9,0 V12 M0,6 H18" stroke="#C8102E" stroke-width="1.8"/><circle cx="9" cy="18" r="2.2" fill="#fff"/><circle cx="27" cy="6" r="1.5" fill="#fff"/><circle cx="27" cy="18" r="1.5" fill="#fff"/><circle cx="23" cy="12" r="1.5" fill="#fff"/><circle cx="31" cy="11" r="1.5" fill="#fff"/></svg>`),
  CAN: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="9" height="24" fill="#FF0000"/><rect x="9" width="18" height="24" fill="#fff"/><rect x="27" width="9" height="24" fill="#FF0000"/><polygon points="18,5 15,12 12,11 14,16 11,16 17,18 17,21 19,21 19,18 25,16 22,16 24,11 21,12" fill="#FF0000"/></svg>`),
};

const ECHARTS_FLAG_RICH = Object.fromEntries(
  Object.entries(FLAG_SVGS).map(([iso, uri]) => [
    iso,
    {
      height: 15,
      width: 22,
      align: "center",
      backgroundColor: { image: uri },
    },
  ])
);

const DNA_SHOWCASE_NATIONS: {
  iso3: string;
  name_ko: string;
  theme_ko: string;
  photo: string;
}[] = [
  {
    iso3: "KOR",
    name_ko: "대한민국",
    theme_ko: "서울과 첨단 제조·반도체 산업화",
    photo: "./images/cover-seoul.jpg",
  },
  {
    iso3: "IRL",
    name_ko: "아일랜드",
    theme_ko: "바이오·첨단산업과 글로벌 기술 허브",
    photo: "./images/dna-ireland.jpg",
  },
  {
    iso3: "SGP",
    name_ko: "싱가포르",
    theme_ko: "마리나베이와 글로벌 금융·무역 도시",
    photo: "./images/dna-singapore.jpg",
  },
  {
    iso3: "CHE",
    name_ko: "스위스",
    theme_ko: "정밀제조·제약과 고부가가치 산업",
    photo: "./images/dna-switzerland.jpg",
  },
  {
    iso3: "JPN",
    name_ko: "일본",
    theme_ko: "도쿄와 5만 달러 도달 후 역성장의 교훈",
    photo: "./images/dna-japan.jpg",
  },
];

export default function App() {
  const [data, setData] = useState<RoadTo50kDataset | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("./data/road_to_50k_data.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((d: RoadTo50kDataset) => setData(d))
      .catch((e) => setError(String(e)));
  }, []);

  if (error) {
    return (
      <div className="container" style={{ padding: "64px 28px" }}>
        데이터 로드 오류: {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container" style={{ padding: "64px 28px", fontFamily: "var(--font-mono)" }}>
        LOADING...
      </div>
    );
  }

  return (
    <div>
      <TopBar />
      <CoverSection hero={data.hero} korRace={data.race.countries["KOR"]} />
      <main className="container">
        <RaceSection data={data} />
        <DnaSection data={data} />
        <FormulaSection data={data} />
        <SimulatorSection data={data} />
      </main>
      <FooterSection data={data} />
    </div>
  );
}

/* ============================================================================
   MASTHEAD
   ============================================================================ */
function TopBar() {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-wrap">
          <a href="#cover" className="brand-en">
            ROAD TO $50K
          </a>
          <a
            href="https://raspos.github.io/databrew/"
            target="_blank"
            rel="noopener noreferrer"
            className="brand-databrew"
          >
            DataBrew ↗
          </a>
        </div>
        <nav className="topnav" aria-label="섹션 메뉴">
          <a href="#race">성장 레이스</a>
          <a href="#dna">성장 DNA</a>
          <a href="#formula">성장 공식</a>
          <a href="#simulator">시뮬레이터</a>
        </nav>
      </div>
    </header>
  );
}

/* ============================================================================
   01. COVER — 대한민국 5만 달러의 조건
   Strictly restricted to the 4 specified lines of text, 3 big numbers,
   and 1 signature horizontal milestone graphic.
   ============================================================================ */
function CoverSection({ hero, korRace }: { hero: HeroData; korRace: RaceCountry }) {
  const pct = Math.min(100, Math.max(0, hero.achievement_rate_pct));
  const gapPct = 100 - pct;

  const steps = [
    { usd: 0, label: "$0", yr: null, hideMobile: true },
    { usd: 10000, label: "$10,000", yr: korRace.first_reached.k10, hideMobile: false },
    { usd: 20000, label: "$20,000", yr: korRace.first_reached.k20, hideMobile: false },
    { usd: 30000, label: "$30,000", yr: korRace.first_reached.k30, hideMobile: false },
    { usd: 40000, label: "$40,000", yr: null, hideMobile: true },
    { usd: 50000, label: "$50,000", yr: null, hideMobile: false },
  ];

  return (
    <section id="cover">
      <div className="cover-hero">
        <img
          src="./images/cover-seoul.jpg"
          alt="서울 한강과 도심 스카이라인"
          className="cover-photo"
        />
        <div className="cover-scrim" />
        <div className="cover-content">
          <div className="cover-kicker">2027 NEW YEAR SPECIAL</div>
          <h1 className="cover-title-en">ROAD TO $50K</h1>
          <div className="cover-title-ko">대한민국 5만 달러의 조건</div>
          <p className="cover-lead">한국은 무엇으로 다음 1만 달러를 벌 것인가.</p>
        </div>
      </div>

      <div className="cover-stats-band">
        <div className="container">
          <div className="cover-3numbers">
            <div className="big-stat-col primary">
              <div className="big-stat-label">대한민국 1인당 국민소득</div>
              <div className="big-stat-value">{fmtUsd(hero.gni_per_capita_usd, 0)}</div>
            </div>

            <div className="big-stat-col">
              <div className="big-stat-label">5만 달러까지 남은 금액</div>
              <div className="big-stat-value">{fmtUsd(hero.remaining_usd, 0)}</div>
            </div>

            <div className="big-stat-col">
              <div className="big-stat-label">목표 달성률</div>
              <div className="big-stat-value">{fmtPct(hero.achievement_rate_pct, 1)}</div>
            </div>
          </div>

          <div className="landmark-progress" aria-label="대한민국 5만 달러 진행 그래픽">
            <div className="landmark-top-labels">
              <span className="landmark-now-tag">
                현재 {fmtUsd(hero.gni_per_capita_usd, 0)} ({hero.latest_year})
              </span>
              <span className="landmark-goal-tag">목표 $50,000</span>
            </div>

            <div className="landmark-track">
              <div className="landmark-fill" style={{ width: `${pct}%` }} />
              <div
                className="landmark-gap-zone"
                style={{ left: `${pct}%`, width: `${gapPct}%` }}
              >
                +{fmtUsd(hero.remaining_usd, 0)}
              </div>
              {steps.map((s) => (
                <div
                  key={s.usd}
                  className="landmark-step-line"
                  style={{ left: `${(s.usd / 50000) * 100}%` }}
                />
              ))}
              <div className="landmark-now-marker" style={{ left: `${pct}%` }} />
            </div>

            <div className="landmark-axis">
              {steps.map((s) => {
                const left = (s.usd / 50000) * 100;
                const align =
                  s.usd === 0 ? "left-0" : s.usd === 50000 ? "right-50" : "";
                return (
                  <div
                    key={s.usd}
                    className={`landmark-tick-label ${align} ${s.hideMobile ? "hide-mobile" : ""}`}
                    style={{ left: `${left}%` }}
                  >
                    <div className="landmark-tick-usd">{s.label}</div>
                    {s.yr && <div className="landmark-tick-yr">{s.yr}년</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   02. THE RACE — 5만 달러를 향한 경주
   - Primary visual 1: Horizontal bar chart of Current GNI per capita with $50,000 line
   - Primary visual 2: Horizontal bar chart of Years from $30,000 to $50,000 (or years stagnant)
   - Core dynamic feature: Animated Bar Chart Race (1980–2025) using EChartsrealtimeSort
     with flags, direct labels, $50,000 line, distinct $50k+ vs <$50k styling,
     giant bottom-right year watermark, Play / Pause / Replay / Speed (0.5x, 1x, 2x) / Year Slider (~30s at 1x).
   ============================================================================ */
function RaceSection({ data }: { data: RoadTo50kDataset }) {
  const [raceYear, setRaceYear] = useState<number>(1980);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);

  const peers = useMemo(() => {
    return data.default_peers
      .map((iso) => data.race.countries[iso])
      .filter((c): c is RaceCountry => Boolean(c));
  }, [data]);

  // Pre-index yearly official GNI per capita for each country (1980–2025)
  const peerYearMaps = useMemo(() => {
    const out: Record<string, Map<number, number>> = {};
    for (const c of peers) {
      out[c.iso3] = new Map(c.series_1980_2025.map((pt) => [pt.year, pt.gni_pc]));
    }
    return out;
  }, [peers]);

  // 46 years (1980..2025): 660ms per year at 1x speed = ~30.3 seconds full playback
  const stepIntervalMs = Math.round(660 / speed);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setRaceYear((prev) => {
        if (prev >= 2025) {
          setIsPlaying(false);
          return 2025;
        }
        return prev + 1;
      });
    }, stepIntervalMs);
    return () => window.clearInterval(id);
  }, [isPlaying, stepIntervalMs]);

  const handlePlayPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (raceYear >= 2025) {
        setRaceYear(1980);
      }
      setIsPlaying(true);
    }
  };

  const handleReplay = () => {
    setRaceYear(1980);
    setIsPlaying(true);
  };

  // Horizontal Bar Chart 1: Current GNI per capita ($ USD, 2025) with $50,000 reference line
  const gniBarOption = useMemo(() => {
    const sorted = [...peers].sort((a, b) => b.latest_gni_pc - a.latest_gni_pc);

    return {
      animation: false,
      grid: { top: 28, right: 110, bottom: 20, left: 108 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#111312",
        borderWidth: 1,
        textStyle: { color: "#111312", fontSize: 13 },
        formatter: (p: any) => {
          const c = sorted[p[0].dataIndex];
          return `<b>${c.name_ko}</b> (${c.latest_year})<br/>1인당 GNI: <b>${fmtUsd(c.latest_gni_pc, 0)}</b>`;
        },
      },
      xAxis: {
        type: "value",
        max: 128000,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: "category",
        data: sorted.map((c) => c.iso3),
        inverse: true,
        axisLine: { lineStyle: { color: "#111312", width: 1.5 } },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: "IBM Plex Sans KR",
          fontSize: 13,
          fontWeight: (iso: string) => (iso === "KOR" ? 800 : 600),
          color: (iso: string) => (iso === "KOR" ? KOR_COLOR : "#111312"),
          formatter: (iso: string) => {
            const c = sorted.find((x) => x.iso3 === iso);
            return `{${iso}|}  ${c?.name_ko ?? iso}`;
          },
          rich: ECHARTS_FLAG_RICH,
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 22,
          data: sorted.map((c) => ({
            value: Math.round(c.latest_gni_pc),
            itemStyle: {
              color:
                c.iso3 === "KOR"
                  ? KOR_COLOR
                  : c.latest_gni_pc >= 50000
                  ? PEER_DARK
                  : PEER_MUTED,
            },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: "IBM Plex Mono",
            fontSize: 12.5,
            fontWeight: 700,
            color: "#111312",
            formatter: (p: any) => fmtUsd(p.value, 0),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: CRIMSON, type: "dashed", width: 2 },
            label: {
              formatter: "$50,000 기준선",
              position: "start",
              fontFamily: "IBM Plex Mono",
              fontSize: 11.5,
              fontWeight: 700,
              color: CRIMSON,
            },
            data: [{ xAxis: 50000 }],
          },
        },
      ],
    };
  }, [peers]);

  // Horizontal Bar Chart 2: Duration from $30,000 to $50,000 (or years stagnant in $30k-$40k)
  const durationBarOption = useMemo(() => {
    const rows = peers
      .filter((c) => c.stay_30k_to_50k !== null)
      .map((c) => {
        const s = c.stay_30k_to_50k!;
        const passed = c.first_reached.k50 !== null && c.latest_gni_pc >= 50000;
        const dropped = c.first_reached.k50 !== null && c.latest_gni_pc < 50000;
        const yrs =
          s.years_to_50k !== undefined ? s.years_to_50k : s.years_elapsed_since_30k ?? 0;
        return {
          iso: c.iso3,
          name: c.name_ko,
          years: yrs,
          first30: s.first_30k_year,
          first50: s.first_50k_year,
          passed,
          dropped,
        };
      })
      .sort((a, b) => a.years - b.years);

    return {
      animation: false,
      grid: { top: 28, right: 155, bottom: 20, left: 108 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#111312",
        borderWidth: 1,
        textStyle: { color: "#111312", fontSize: 13 },
        formatter: (p: any) => {
          const r = rows[p[0].dataIndex];
          if (r.passed) {
            return `<b>${r.name}</b><br/>$30k(${r.first30}년) → $50k(${r.first50}년): <b>${r.years}년 소요</b>`;
          }
          if (r.dropped) {
            return `<b>${r.name}</b><br/>$30k(${r.first30}년) → $50k(${r.first50}년, ${r.years}년 소요) 후 재하락`;
          }
          return `<b>${r.name}</b><br/>$30k(${r.first30}년) 이후 <b>${r.years}년째 미도달</b>`;
        },
      },
      xAxis: {
        type: "value",
        max: 27,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: "category",
        data: rows.map((r) => r.iso),
        inverse: true,
        axisLine: { lineStyle: { color: "#111312", width: 1.5 } },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: "IBM Plex Sans KR",
          fontSize: 13,
          fontWeight: (iso: string) => (iso === "KOR" ? 800 : 600),
          color: (iso: string) => (iso === "KOR" ? KOR_COLOR : "#111312"),
          formatter: (iso: string) => {
            const r = rows.find((x) => x.iso === iso);
            return `{${iso}|}  ${r?.name ?? iso}`;
          },
          rich: ECHARTS_FLAG_RICH,
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 22,
          data: rows.map((r) => ({
            value: r.years,
            itemStyle: {
              color:
                r.iso === "KOR"
                  ? KOR_COLOR
                  : r.dropped
                  ? CRIMSON
                  : r.passed
                  ? PEER_DARK
                  : PEER_MUTED,
            },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: "IBM Plex Mono",
            fontSize: 12,
            fontWeight: 700,
            color: "#111312",
            formatter: (p: any) => {
              const r = rows[p.dataIndex];
              if (r.iso === "KOR") return `${r.years}년째 체류 (${r.first30}~)`;
              if (r.dropped) return `${r.years}년 (이후 재하락)`;
              if (!r.first50) return `${r.years}년째 정체 (${r.first30}~)`;
              return `${r.years}년 (${r.first30}→${r.first50})`;
            },
          },
        },
      ],
    };
  }, [peers]);

  // Compute Korea's current rank & GNI among the 14 comparison economies in raceYear
  const korRaceStats = useMemo(() => {
    const vals = peers
      .map((c) => ({
        iso: c.iso3,
        val: peerYearMaps[c.iso3]?.get(raceYear) ?? 0,
      }))
      .sort((a, b) => b.val - a.val);
    const korIdx = vals.findIndex((v) => v.iso === "KOR");
    const korVal = vals[korIdx]?.val ?? 0;
    const passed50kCount = vals.filter((v) => v.val >= 50000).length;
    return {
      rank: korIdx + 1,
      total: vals.length,
      gni: Math.round(korVal),
      passed50kCount,
    };
  }, [peers, peerYearMaps, raceYear]);

  // Animated Bar Chart Race Option (ECharts realtimeSort)
  const barRaceOption = useMemo(() => {
    // Keep category array in a fixed canonical order so ECharts realtimeSort
    // animates both bar length and vertical rank smoothly without losing series identity.
    const categories = peers.map((c) => c.iso3);

    const barData = peers.map((c) => {
      const rawVal = peerYearMaps[c.iso3]?.get(raceYear) ?? 0;
      const val = Math.round(rawVal);
      const isKor = c.iso3 === "KOR";
      const above50k = val >= 50000;

      return {
        name: c.iso3,
        value: val,
        itemStyle: {
          color: isKor ? KOR_COLOR : above50k ? PEER_DARK : PEER_MUTED,
        },
      };
    });

    // Dynamic max axis ceiling so $50,000 target line is always prominent and bars have room for labels
    const currentMax = Math.max(...barData.map((d) => d.value), 55000);
    const axisMax = Math.max(65000, Math.ceil((currentMax * 1.22) / 5000) * 5000);

    const isoToCountry = Object.fromEntries(peers.map((c) => [c.iso3, c]));

    return {
      animation: true,
      animationDuration: isPlaying ? stepIntervalMs : 500,
      animationDurationUpdate: isPlaying ? stepIntervalMs : 450,
      animationEasing: "linear" as const,
      animationEasingUpdate: "linear" as const,
      grid: { top: 32, right: 195, bottom: 24, left: 48 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#111312",
        borderWidth: 1,
        textStyle: { color: "#111312", fontSize: 13 },
        formatter: (params: any) => {
          const item = params[0];
          const iso = item.name;
          const c = isoToCountry[iso];
          const val = item.value;
          const status = val >= 50000 ? "$50,000 돌파" : `$50,000까지 -${fmtUsd(50000 - val, 0)}`;
          return `<b>${COUNTRY_FLAGS[iso] ?? ""} ${c?.name_ko ?? iso} (${raceYear}년)</b><br/>1인당 GNI: <b>${fmtUsd(val, 0)}</b> (${status})`;
        },
      },
      xAxis: {
        type: "value",
        max: axisMax,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: "IBM Plex Mono",
          fontSize: 11.5,
          color: "#6E726E",
          formatter: (v: number) => `$${v / 1000}k`,
        },
        splitLine: { show: false },
      },
      yAxis: {
        type: "category",
        data: categories,
        inverse: true,
        max: 13, // Always display all 14 economies so Korea is always visible regardless of rank
        axisLine: { lineStyle: { color: "#111312", width: 2 } },
        axisTick: { show: false },
        axisLabel: {
          formatter: (iso: string) => `{${iso}|}`,
          rich: ECHARTS_FLAG_RICH,
        },
        animationDuration: 300,
        animationDurationUpdate: isPlaying ? Math.round(stepIntervalMs * 0.85) : 350,
      },
      series: [
        {
          realtimeSort: true,
          name: "1인당 GNI",
          type: "bar",
          barWidth: 26,
          data: barData,
          label: {
            show: true,
            position: "right",
            distance: 8,
            fontFamily: "IBM Plex Sans KR",
            fontSize: 13.5,
            fontWeight: 700,
            color: "#111312",
            formatter: (p: any) => {
              const iso = p.name;
              const c = isoToCountry[iso];
              const valStr = fmtUsd(p.value, 0);
              const badge = p.value >= 50000 ? " ★$50k+" : "";
              return `{${iso}|}  ${c?.name_ko ?? iso}  ${valStr}${badge}`;
            },
            rich: ECHARTS_FLAG_RICH,
          },
          markLine: {
            silent: true,
            symbol: "none",
            animation: false,
            lineStyle: { color: CRIMSON, type: "dashed", width: 2.2 },
            label: {
              formatter: "목표 기준선 $50,000",
              position: "start",
              fontFamily: "IBM Plex Mono",
              fontSize: 12,
              fontWeight: 700,
              color: CRIMSON,
            },
            data: [{ xAxis: 50000 }],
          },
        },
      ],
    };
  }, [peers, peerYearMaps, raceYear, isPlaying, stepIntervalMs]);

  return (
    <section className="ed-section" id="race">
      <div className="ed-sec-head">
        <div>
          <span className="ed-sec-kicker">02 · THE RACE</span>
          <h2 className="ed-sec-title">5만 달러를 향한 경주</h2>
        </div>
        <span className="ed-sec-unit">단위: 시장환율 명목 GNI (US$, 1980–2025)</span>
      </div>

      {/* Primary Side-by-Side Static Horizontal Bar Charts */}
      <div className="ed-grid-2">
        <div className="ed-chart-block">
          <div className="ed-chart-head">
            <h3 className="ed-chart-title">국가별 현재 1인당 국민소득 (2025)</h3>
            <span className="ed-chart-unit">단위: 미 달러($)</span>
          </div>
          <Chart option={gniBarOption} height={510} label="국가별 현재 1인당 국민소득 가로 막대그래프" />
        </div>

        <div className="ed-chart-block">
          <div className="ed-chart-head">
            <h3 className="ed-chart-title">3만 달러 → 5만 달러 소요 및 체류 기간</h3>
            <span className="ed-chart-unit">단위: 년 (최초 $30,000 도달 연도 기준)</span>
          </div>
          <Chart option={durationBarOption} height={510} label="3만 달러에서 5만 달러 소요 기간 가로 막대그래프" />
        </div>
      </div>

      {/* Animated Bar Chart Race (1980–2025) */}
      <div className="ed-chart-block" style={{ marginTop: 56 }}>
        <div className="ed-chart-head">
          <h3 className="ed-chart-title">장기 성장 궤적 — 1980–2025 국민소득 순위 레이스</h3>
          <span className="ed-chart-unit">
            짙은 녹색: 대한민국 · 짙은 회색(★$50k+): 5만 달러 돌파 · 연회색: 5만 달러 미만
          </span>
        </div>

        <div className="ed-toolbar">
          <div className="ed-btn-group">
            <button
              type="button"
              className={`ed-btn ${isPlaying ? "active" : "active-green"}`}
              onClick={handlePlayPause}
            >
              {isPlaying ? "일시정지" : "재생"}
            </button>
            <button type="button" className="ed-btn" onClick={handleReplay}>
              다시 재생 (1980~)
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "14px", flex: 1, minWidth: 220 }}>
            <input
              type="range"
              className="sim-range"
              aria-label="레이스 연도 슬라이더"
              min={1980}
              max={2025}
              step={1}
              value={raceYear}
              onChange={(e) => {
                setIsPlaying(false);
                setRaceYear(Number(e.target.value));
              }}
            />
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "1.1rem",
                fontWeight: 700,
                minWidth: 56,
              }}
            >
              {raceYear}
            </span>
          </div>

          <div className="ed-btn-group" role="group" aria-label="재생 속도 조절">
            {([0.5, 1, 2] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                className={`ed-btn ${speed === spd ? "active" : ""}`}
                onClick={() => setSpeed(spd)}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        <div className="bar-race-stage">
          <Chart
            option={barRaceOption}
            height={610}
            label="1980년부터 2025년까지 국가별 1인당 국민소득 Bar Chart Race"
            notMerge={false}
          />
          <div className="bar-race-kor-rank-tag">
            <img
              src={FLAG_SVGS["KOR"]}
              alt="대한민국 국기"
              style={{ width: 24, height: 16, verticalAlign: "middle", marginRight: 8, border: "1px solid #ccc" }}
            />
            대한민국 {fmtUsd(korRaceStats.gni, 0)} ({korRaceStats.rank}위/{korRaceStats.total}개국)
          </div>
          <div className="bar-race-year-watermark" aria-live="polite">
            {raceYear}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   03. GROWTH DNA — 부유한 나라들의 성장 DNA
   - Large editorial photographs for the 5 key nations (대한민국, 아일랜드, 싱가포르, 스위스, 일본)
   - Country name + Core indicators + 4 Horizontal Bar Charts (노동생산성, R&D 투자, 총투자, 생산가능인구 증감률)
   - Zero tables, zero radar charts, zero arbitrary scores.
   ============================================================================ */
function DnaSection({ data }: { data: RoadTo50kDataset }) {
  const [activeIso, setActiveIso] = useState<string>("KOR");
  const activeMeta =
    DNA_SHOWCASE_NATIONS.find((n) => n.iso3 === activeIso) || DNA_SHOWCASE_NATIONS[0];
  const activeRace = data.race.countries[activeMeta.iso3];
  const activeDna = data.dna.countries[activeMeta.iso3];

  const dnaBarPeers = useMemo(() => {
    const order = ["KOR", "CHE", "USA", "SGP", "IRL", "DNK", "NLD", "DEU", "AUS", "CAN", "GBR", "JPN", "FRA", "ITA"];
    return order
      .map((iso) => data.dna.countries[iso])
      .filter((c): c is DnaCountryProfile => Boolean(c));
  }, [data]);

  const core4Indicators = [
    {
      key: "labor_productivity",
      title: "노동생산성 (취업자당 GDP)",
      unit: "단위: 2021 PPP 달러($)",
      decimals: 0,
      fmt: (v: number) => `$${Math.round(v).toLocaleString("en-US")}`,
    },
    {
      key: "rd_share",
      title: "GDP 대비 연구개발(R&D) 투자",
      unit: "단위: GDP 대비 %",
      decimals: 2,
      fmt: (v: number) => `${v.toFixed(2)}%`,
    },
    {
      key: "investment_share",
      title: "GDP 대비 총투자",
      unit: "단위: GDP 대비 %",
      decimals: 1,
      fmt: (v: number) => `${v.toFixed(1)}%`,
    },
    {
      key: "working_age_pop_growth",
      title: "생산가능인구(15–64세) 증감률",
      unit: "단위: 연 %",
      decimals: 2,
      fmt: (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`,
    },
  ];

  return (
    <section className="ed-section" id="dna">
      <div className="ed-sec-head">
        <div>
          <span className="ed-sec-kicker">03 · GROWTH DNA</span>
          <h2 className="ed-sec-title">부유한 나라들의 성장 DNA</h2>
        </div>
        <span className="ed-sec-unit">$50,000 진입국 진입 직전 10년 평균 vs 한국 현재</span>
      </div>

      {/* 5-Nation Editorial Selector Tabs */}
      <div className="dna-country-tabs" role="tablist" aria-label="국가별 성장 DNA 선택">
        {DNA_SHOWCASE_NATIONS.map((n) => {
          const rc = data.race.countries[n.iso3];
          const isAct = n.iso3 === activeIso;
          return (
            <button
              key={n.iso3}
              type="button"
              role="tab"
              aria-selected={isAct}
              className={`dna-tab-btn ${isAct ? "active" : ""}`}
              onClick={() => setActiveIso(n.iso3)}
            >
              <span className="dna-tab-name">{n.name_ko}</span>
              <span className="dna-tab-gni">{fmtUsd(rc?.latest_gni_pc, 0)}</span>
            </button>
          );
        })}
      </div>

      {/* Large Editorial Photo + Core Metrics Only */}
      <div className="dna-feature-spread">
        <figure className="dna-photo-wrap">
          <img src={activeMeta.photo} alt={`${activeMeta.name_ko} — ${activeMeta.theme_ko}`} />
          <figcaption className="dna-photo-label">
            {activeMeta.name_ko} · {activeMeta.theme_ko}
          </figcaption>
        </figure>

        <div className="dna-metrics-panel">
          <div className="dna-nation-header">
            <h3 className="dn-title">{activeMeta.name_ko}</h3>
            <div className="dn-tag">
              $30,000 도달: {activeRace.first_reached.k30 ?? "—"}년 · $50,000 도달:{" "}
              {activeRace.first_reached.k50 ? `${activeRace.first_reached.k50}년` : "미도달"}
            </div>
          </div>

          <div className="dna-big-kpis">
            <div className="dna-kpi-item highlight">
              <div className="dk-label">현재 1인당 GNI (2025)</div>
              <div className="dk-val">{fmtUsd(activeRace.latest_gni_pc, 0)}</div>
            </div>

            <div className="dna-kpi-item">
              <div className="dk-label">노동생산성 (취업자당)</div>
              <div className="dk-val">
                {fmtUsd(activeDna.indicators["labor_productivity"]?.latest_val, 0)}
              </div>
            </div>

            <div className="dna-kpi-item">
              <div className="dk-label">GDP 대비 R&amp;D 투자</div>
              <div className="dk-val">
                {fmtPct(activeDna.indicators["rd_share"]?.latest_val, 2)}
              </div>
            </div>

            <div className="dna-kpi-item">
              <div className="dk-label">GDP 대비 수출 비중</div>
              <div className="dk-val">
                {fmtPct(activeDna.indicators["exports_share"]?.latest_val, 1)}
              </div>
            </div>

            <div className="dna-kpi-item">
              <div className="dk-label">제조업 부가가치 비중</div>
              <div className="dk-val">
                {fmtPct(activeDna.indicators["manufacturing_share"]?.latest_val, 1)}
              </div>
            </div>

            <div className="dna-kpi-item">
              <div className="dk-label">생산가능인구 증감률</div>
              <div className="dk-val">
                {fmtPct(activeDna.indicators["working_age_pop_growth"]?.latest_val, 2, true)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Core Structural Horizontal Bar Charts */}
      <div className="ed-grid-2">
        {core4Indicators.map((ind) => (
          <DnaHorizontalBarChart
            key={ind.key}
            indKey={ind.key}
            title={ind.title}
            unit={ind.unit}
            decimals={ind.decimals}
            fmt={ind.fmt}
            peers={dnaBarPeers}
            activeIso={activeIso}
          />
        ))}
      </div>
    </section>
  );
}

function DnaHorizontalBarChart({
  indKey,
  title,
  unit,
  decimals,
  fmt,
  peers,
  activeIso,
}: {
  indKey: string;
  title: string;
  unit: string;
  decimals: number;
  fmt: (v: number) => string;
  peers: DnaCountryProfile[];
  activeIso: string;
}) {
  const option = useMemo(() => {
    const rows = peers
      .map((p) => {
        const s = p.indicators[indKey];
        const usePre50 = p.first_50k_year !== null && s?.pre50k_10y_avg !== null;
        const val = usePre50 ? s.pre50k_10y_avg : s?.recent_5y_avg ?? s?.latest_val;
        return {
          iso: p.iso3,
          label: p.name_ko,
          val,
        };
      })
      .filter((r): r is typeof r & { val: number } => r.val !== null && r.val !== undefined)
      .sort((a, b) => b.val - a.val);

    return {
      animation: false,
      grid: { top: 14, right: 86, bottom: 16, left: 78 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#111312",
        borderWidth: 1,
        textStyle: { color: "#111312", fontSize: 13 },
        formatter: (p: any) => {
          const r = rows[p[0].dataIndex];
          return `<b>${r.label}</b>: <b>${fmt(r.val)}</b>`;
        },
      },
      xAxis: {
        type: "value",
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        inverse: true,
        axisLine: { lineStyle: { color: "#111312", width: 1.5 } },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: "IBM Plex Sans KR",
          fontSize: 12.5,
          fontWeight: (v: string) => (v === "한국" ? 800 : 500),
          color: (v: string) => (v === "한국" ? KOR_COLOR : "#111312"),
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 17,
          data: rows.map((r) => ({
            value: Number(r.val.toFixed(decimals)),
            itemStyle: {
              color:
                r.iso === "KOR"
                  ? KOR_COLOR
                  : r.iso === activeIso
                  ? "#111312"
                  : PEER_MUTED,
            },
          })),
          label: {
            show: true,
            position: r_pos_helper(rows, decimals, fmt),
            fontFamily: "IBM Plex Mono",
            fontSize: 11.5,
            fontWeight: 700,
            color: "#111312",
            formatter: (p: any) => fmt(p.value),
          },
        },
      ],
    };
  }, [peers, indKey, decimals, fmt, activeIso]);

  return (
    <div className="ed-chart-block" style={{ marginBottom: 16 }}>
      <div className="ed-chart-head">
        <h3 className="ed-chart-title">{title}</h3>
        <span className="ed-chart-unit">{unit}</span>
      </div>
      <Chart option={option} height={370} label={title} />
    </div>
  );
}

function r_pos_helper(_rows: any[], _decimals: number, _fmt: (v: number) => string) {
  return "right" as const;
}

/* ============================================================================
   04. THE FORMULA — 부유해지는 공식
   - Diverging Horizontal Bar Chart (+ factors in deep green, - factors in crimson)
     showing immediately what lifted GNI and what dragged it down.
   - Collapsible drawer for LMDI equation & methodology.
   ============================================================================ */
function FormulaSection({ data }: { data: RoadTo50kDataset }) {
  const [countryIso, setCountryIso] = useState<string>("KOR");
  const country = data.formula.countries[countryIso] || data.formula.countries["KOR"];
  const [startYear, setStartYear] = useState<number>(2014);
  const [endYear, setEndYear] = useState<number>(2025);

  const handleCountryChange = (iso: string) => {
    const c = data.formula.countries[iso];
    if (!c) return;
    setCountryIso(iso);
    const yrs = c.available_years;
    setStartYear(yrs.includes(2014) ? 2014 : yrs[Math.max(0, yrs.length - 12)]);
    setEndYear(yrs[yrs.length - 1]);
  };

  const validStart = country.series[String(startYear)] ? startYear : country.min_year;
  const validEnd =
    country.series[String(endYear)] && endYear > validStart ? endYear : country.max_year;

  const decomp = useMemo(() => {
    return decomposeGniChange(
      country.series[String(validStart)],
      country.series[String(validEnd)]
    );
  }, [country, validStart, validEnd]);

  // Diverging Horizontal Bar Chart: 5 Factors + Net Change
  const formulaBarOption = useMemo(() => {
    const rows = [
      ...decomp.factors.map((f) => ({
        label: f.label_ko,
        val: Math.round(f.usd_change),
        isTotal: false,
      })),
      {
        label: `순변화 (${decomp.start_year}→${decomp.end_year})`,
        val: Math.round(decomp.actual_diff_usd),
        isTotal: true,
      },
    ];

    const maxAbs = Math.max(...rows.map((r) => Math.abs(r.val)), 5000);
    const limit = Math.ceil(maxAbs * 1.32);

    return {
      animation: false,
      grid: { top: 20, right: 110, bottom: 20, left: 175 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#111312",
        borderWidth: 1,
        textStyle: { color: "#111312", fontSize: 13 },
        formatter: (p: any) => {
          const r = rows[p[0].dataIndex];
          return `<b>${r.label}</b>: <b>${fmtSignedUsd(r.val, 0)}</b>`;
        },
      },
      xAxis: {
        type: "value",
        min: -limit,
        max: limit,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: "category",
        data: rows.map((r) => r.label),
        inverse: true,
        axisLine: { lineStyle: { color: "#111312", width: 1.5 } },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: "IBM Plex Sans KR",
          fontSize: 13.5,
          fontWeight: 700,
          color: "#111312",
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 28,
          data: rows.map((r) => ({
            value: r.val,
            itemStyle: {
              color: r.isTotal
                ? "#111312"
                : r.val >= 0
                ? KOR_COLOR
                : CRIMSON,
            },
            label: {
              show: true,
              position: r.val >= 0 ? "right" : "left",
              fontFamily: "IBM Plex Mono",
              fontSize: 13.5,
              fontWeight: 700,
              color: r.isTotal ? "#111312" : r.val >= 0 ? KOR_COLOR : CRIMSON,
              formatter: () => fmtSignedUsd(r.val, 0),
            },
          })),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#111312", width: 1.5, type: "solid" },
            data: [{ xAxis: 0 }],
          },
        },
      ],
    };
  }, [decomp]);

  const peerOptions = useMemo(() => {
    return data.default_peers
      .map((iso) => data.formula.countries[iso])
      .filter(Boolean);
  }, [data]);

  return (
    <section className="ed-section" id="formula">
      <div className="ed-sec-head">
        <div>
          <span className="ed-sec-kicker">04 · THE FORMULA</span>
          <h2 className="ed-sec-title">부유해지는 공식</h2>
        </div>
        <span className="ed-sec-unit">
          단위: 1인당 명목 GNI 증감 기여액 (US$, {validStart}→{validEnd})
        </span>
      </div>

      <div className="ed-toolbar">
        <div className="ed-btn-group">
          {peerOptions.slice(0, 7).map((c) => (
            <button
              key={c.iso3}
              type="button"
              className={`ed-btn ${countryIso === c.iso3 ? "active-green" : ""}`}
              onClick={() => handleCountryChange(c.iso3)}
            >
              {c.name_ko}
            </button>
          ))}
          <select
            className="ed-select"
            aria-label="국가 선택"
            value={countryIso}
            onChange={(e) => handleCountryChange(e.target.value)}
          >
            {peerOptions.map((c) => (
              <option key={c.iso3} value={c.iso3}>
                {c.name_ko} ({c.iso3})
              </option>
            ))}
          </select>
        </div>

        <div className="ed-btn-group">
          {[
            { label: "2014 → 2025 ($30k 이후)", s: 2014, e: 2025 },
            { label: "2005 → 2014 ($20k→$30k)", s: 2005, e: 2014 },
            { label: "1994 → 2005 ($10k→$20k)", s: 1994, e: 2005 },
            { label: "1980 → 2025 (전체)", s: 1980, e: 2025 },
          ].map((p) => {
            if (
              !country.available_years.includes(p.s) ||
              !country.available_years.includes(p.e)
            )
              return null;
            const act = validStart === p.s && validEnd === p.e;
            return (
              <button
                key={p.label}
                type="button"
                className={`ed-btn ${act ? "active" : ""}`}
                onClick={() => {
                  setStartYear(p.s);
                  setEndYear(p.e);
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="ed-chart-block">
        <div className="ed-chart-head">
          <h3 className="ed-chart-title">
            {country.name_ko} ({validStart}년 {fmtUsd(decomp.start_gni_pc, 0)} → {validEnd}년{" "}
            {fmtUsd(decomp.end_gni_pc, 0)})
          </h3>
          <span className="ed-chart-unit">
            녹색(+): 소득 상승 요인 · 적색(-): 소득 하락 요인
          </span>
        </div>
        <Chart option={formulaBarOption} height={360} label="성장 공식 5대 요인 기여도 가로 막대그래프" />
      </div>

      <details className="ed-drawer">
        <summary>산식 및 방법론 보기</summary>
        <div className="ed-drawer-content">
          • 1인당 달러 명목 GNI = [실질 GDP(자국통화)] × [GDP 디플레이터] × [명목 GNI / 명목 GDP] ÷ [총인구 × 연평균 시장환율].<br />
          • 로그 평균 디비지아(LMDI) 가중치 L(y₁, y₀) = (y₁ - y₀) / (ln y₁ - ln y₀)를 각 요인의 로그 변화율에 곱해 분해하며, 5개 요인 기여액의 합은 실제 GNI 변화량({fmtSignedUsd(decomp.actual_diff_usd, 2)})과 오차 없이 일치한다.
        </div>
      </details>
    </section>
  );
}

/* ============================================================================
   05. SIMULATOR — 대한민국, 언제 5만 달러에 도달할까?
   - Front & center: Real Economic Growth Rate & Exchange Rate Change
   - Remaining 3 variables tucked into "상세 설정" (Advanced Settings)
   - Focused strictly on 3 outputs:
     1) 5만 달러 예상 도달 연도 (Giant typography)
     2) 5만 달러까지 남은 기간
     3) 연도별 예상 국민소득 (Actual vs Simulated clearly distinguished)
   ============================================================================ */
function SimulatorSection({ data }: { data: RoadTo50kDataset }) {
  const sim = data.simulator;
  const baselinePreset = sim.presets.find((p) => p.id === "baseline")!;
  const [params, setParams] = useState<SimulatorParams>(baselinePreset.params);

  const updateParam = (key: keyof SimulatorParams, val: number) => {
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const userOut = useMemo(
    () =>
      runSimulation(
        sim.base_year,
        sim.max_horizon_year,
        sim.base_values.gni_pc_usd,
        sim.base_values.nfi_gdp_share_pct,
        sim.target_gni_pc_usd,
        params
      ),
    [sim, params]
  );

  // Horizontal Bar / Milestone comparison by year (Actual 2015, 2020, 2025 vs Simulated 2028, 2030, 2033, 2035, 2040)
  const simBarOption = useMemo(() => {
    const korActuals = new Map(
      data.race.countries["KOR"].series_1980_2025.map((p) => [p.year, p.gni_pc])
    );
    const simMap = new Map(userOut.path.map((p) => [p.year, p.gni_pc_usd]));

    const milestones = [
      { yr: 2015, type: "실적" as const, val: Math.round(korActuals.get(2015) ?? 0) },
      { yr: 2020, type: "실적" as const, val: Math.round(korActuals.get(2020) ?? 0) },
      { yr: 2025, type: "실적" as const, val: Math.round(korActuals.get(2025) ?? 0) },
      { yr: 2028, type: "시뮬레이션" as const, val: Math.round(simMap.get(2028) ?? 0) },
      { yr: 2030, type: "시뮬레이션" as const, val: Math.round(simMap.get(2030) ?? 0) },
      { yr: 2033, type: "시뮬레이션" as const, val: Math.round(simMap.get(2033) ?? 0) },
      { yr: 2035, type: "시뮬레이션" as const, val: Math.round(simMap.get(2035) ?? 0) },
      { yr: 2040, type: "시뮬레이션" as const, val: Math.round(simMap.get(2040) ?? 0) },
    ];

    const maxVal = Math.max(...milestones.map((m) => m.val), 60000);

    return {
      animation: false,
      grid: { top: 28, right: 115, bottom: 20, left: 105 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#FFFFFF",
        borderColor: "#111312",
        borderWidth: 1,
        textStyle: { color: "#111312", fontSize: 13 },
        formatter: (p: any) => {
          const m = milestones[p[0].dataIndex];
          return `<b>${m.yr}년 (${m.type})</b>: <b>${fmtUsd(m.val, 0)}</b>`;
        },
      },
      xAxis: {
        type: "value",
        max: Math.ceil(maxVal * 1.18),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: "category",
        data: milestones.map((m) => (m.type === "실적" ? `${m.yr} 실적` : `${m.yr} 예상`)),
        inverse: true,
        axisLine: { lineStyle: { color: "#111312", width: 1.5 } },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: "IBM Plex Mono",
          fontSize: 12.5,
          fontWeight: 700,
          color: (v: string) => (v.includes("예상") ? KOR_COLOR : "#3E423F"),
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 24,
          data: milestones.map((m) => ({
            value: m.val,
            itemStyle: {
              color:
                m.type === "실적"
                  ? "#4B524E"
                  : m.val >= 50000
                  ? KOR_COLOR
                  : "#147A54",
            },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: "IBM Plex Mono",
            fontSize: 13,
            fontWeight: 700,
            color: "#111312",
            formatter: (p: any) => fmtUsd(p.value, 0),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: CRIMSON, type: "dashed", width: 2 },
            label: {
              formatter: "$50,000 목표선",
              position: "start",
              fontFamily: "IBM Plex Mono",
              fontSize: 11.5,
              fontWeight: 700,
              color: CRIMSON,
            },
            data: [{ xAxis: 50000 }],
          },
        },
      ],
    };
  }, [data, userOut]);

  return (
    <section className="ed-section" id="simulator">
      <div className="ed-sec-head">
        <div>
          <span className="ed-sec-kicker">05 · SIMULATOR</span>
          <h2 className="ed-sec-title">대한민국, 언제 5만 달러에 도달할까?</h2>
        </div>
        <span className="ed-sec-unit">기준: 2025년 실적 $36,849 → 목표 $50,000</span>
      </div>

      <div className="sim-grid">
        {/* Left: 2 Primary Sliders + Collapsible Advanced Settings */}
        <div className="sim-panel">
          <div className="ed-btn-group" style={{ marginBottom: 18 }}>
            {sim.presets.map((p) => (
              <button
                key={p.id}
                type="button"
                className="ed-btn"
                onClick={() => setParams({ ...p.params })}
              >
                {p.label_ko}
              </button>
            ))}
          </div>

          <div className="sim-primary-slider">
            <div className="sim-slider-top">
              <label htmlFor="sim-real-growth" className="sim-slider-name">
                연평균 실질 경제성장률
              </label>
              <span className="sim-slider-readout">
                {fmtPct(params.real_growth_pct, 1, true)}
              </span>
            </div>
            <input
              id="sim-real-growth"
              type="range"
              className="sim-range"
              min={-1.0}
              max={5.0}
              step={0.1}
              value={params.real_growth_pct}
              onChange={(e) => updateParam("real_growth_pct", Number(e.target.value))}
            />
            <div className="sim-range-marks">
              <span>-1.0%</span>
              <span>잠재성장률 2.0%</span>
              <span>+5.0%</span>
            </div>
          </div>

          <div className="sim-primary-slider">
            <div className="sim-slider-top">
              <label htmlFor="sim-fx-rate" className="sim-slider-name">
                연평균 환율 변동률 (원/달러)
              </label>
              <span className="sim-slider-readout">
                {fmtPct(params.fx_change_pct, 1, true)}
              </span>
            </div>
            <input
              id="sim-fx-rate"
              type="range"
              className="sim-range"
              min={-4.0}
              max={4.0}
              step={0.1}
              value={params.fx_change_pct}
              onChange={(e) => updateParam("fx_change_pct", Number(e.target.value))}
            />
            <div className="sim-range-marks">
              <span>-4.0% (원화 강세)</span>
              <span>0.0%</span>
              <span>+4.0% (원화 약세)</span>
            </div>
          </div>

          <details className="ed-drawer">
            <summary>상세 설정 (물가 · 인구 · 해외 본원소득)</summary>
            <div className="ed-drawer-content">
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                  <label htmlFor="sim-defl">GNI 디플레이터 상승률</label>
                  <span style={{ fontFamily: "var(--font-mono)" }}>
                    {fmtPct(params.deflator_pct, 1, true)}
                  </span>
                </div>
                <input
                  id="sim-defl"
                  type="range"
                  className="sim-range"
                  min={-1.0}
                  max={5.0}
                  step={0.1}
                  value={params.deflator_pct}
                  onChange={(e) => updateParam("deflator_pct", Number(e.target.value))}
                />
              </div>

              <div style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                  <label htmlFor="sim-pop">연평균 인구증감률</label>
                  <span style={{ fontFamily: "var(--font-mono)" }}>
                    {fmtPct(params.pop_growth_pct, 2, true)}
                  </span>
                </div>
                <input
                  id="sim-pop"
                  type="range"
                  className="sim-range"
                  min={-1.0}
                  max={0.5}
                  step={0.05}
                  value={params.pop_growth_pct}
                  onChange={(e) => updateParam("pop_growth_pct", Number(e.target.value))}
                />
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                  <label htmlFor="sim-nfi">GDP 대비 해외 순수취 본원소득</label>
                  <span style={{ fontFamily: "var(--font-mono)" }}>
                    {fmtPct(params.nfi_share_pct, 1, true)}
                  </span>
                </div>
                <input
                  id="sim-nfi"
                  type="range"
                  className="sim-range"
                  min={-1.0}
                  max={5.0}
                  step={0.1}
                  value={params.nfi_share_pct}
                  onChange={(e) => updateParam("nfi_share_pct", Number(e.target.value))}
                />
              </div>
            </div>
          </details>
        </div>

        {/* Right: 3 Outcomes + Actual vs Simulated Horizontal Bar Chart */}
        <div>
          <div className="sim-hero-outcomes">
            <div className="sim-outcome-main">
              <div className="sim-out-label">5만 달러 예상 도달 연도</div>
              <div
                className="sim-out-giant"
                style={{ color: userOut.reached_year ? "var(--green)" : "var(--crimson)" }}
              >
                {userOut.reached_year ? `${userOut.reached_year}년` : "2060년 내 미도달"}
              </div>
            </div>

            <div className="sim-outcome-sub">
              <div className="sim-out-label">5만 달러까지 남은 기간</div>
              <div className="sim-out-num">
                {userOut.years_needed !== null ? `${userOut.years_needed}년` : "—"}
              </div>
            </div>

            <div className="sim-outcome-sub">
              <div className="sim-out-label">2035년 예상 국민소득</div>
              <div className="sim-out-num">
                {fmtUsd(userOut.path.find((p) => p.year === 2035)?.gni_pc_usd, 0)}
              </div>
            </div>
          </div>

          <div className="ed-chart-block">
            <div className="ed-chart-head">
              <h3 className="ed-chart-title">연도별 예상 국민소득 (실적 vs 조건부 시뮬레이션)</h3>
              <span className="ed-chart-unit">회색: 확정 실적(2015–2025) · 녹색: 조건부 시뮬레이션(2028–2040)</span>
            </div>
            <Chart option={simBarOption} height={360} label="연도별 예상 국민소득 가로 막대그래프" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   FOOTER — Collapsible Sources & Methodology Note
   ============================================================================ */
function FooterSection({ data }: { data: RoadTo50kDataset }) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-bar">
          <div>
            <strong style={{ color: "var(--ink)" }}>ROAD TO $50K | 대한민국 5만 달러의 조건</strong> · DataBrew 2027 신년 기획
            <details className="ed-drawer" style={{ marginTop: 8, borderTop: "none", paddingTop: 0 }}>
              <summary>데이터 출처 · 기준 시점 · 주의사항</summary>
              <div className="ed-drawer-content">
                • 출처: World Bank WDI (1980–2025, 시장환율 명목 GNI NY.GNP.MKTP.CD / 총인구 SP.POP.TOTL 및 구조 지표), IMF WEO, 한국은행 ECOS.<br />
                • 기준: 국가 간 비교는 시장환율 명목 GNI 단일 기준을 사용하며(Atlas·PPP·GDP 미혼용), 결측치는 임의 보간하지 않음. 시뮬레이터는 확률 예측이 아닌 조건부 산출임. (갱신: {data.metadata.processed_at.slice(0, 10)})
              </div>
            </details>
          </div>
          <a
            href="https://raspos.github.io/databrew/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--green)", fontWeight: 700 }}
          >
            ← DataBrew 허브
          </a>
        </div>
      </div>
    </footer>
  );
}
