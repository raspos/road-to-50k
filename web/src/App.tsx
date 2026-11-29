import { useEffect, useMemo, useState } from "react";
import Chart, { PALETTE } from "./components/Chart";
import { decomposeGniChange, fmtNum, fmtPct, fmtSignedUsd, fmtUsd, runSimulation } from "./math";
import type {
  DnaCountryProfile,
  DnaIndicatorMeta,
  HeroData,
  RaceCountry,
  RoadTo50kDataset,
  SemiconExportEngine,
  SimulatorParams,
} from "./types";

const PEER_COLORS: Record<string, string> = {
  KOR: "#095439",
  USA: "#1D63B8",
  JPN: "#C22525",
  DEU: "#4B5563",
  GBR: "#623CEA",
  FRA: "#0F766E",
  ITA: "#B45309",
  CHE: "#047857",
  SGP: "#D97706",
  IRL: "#2563EB",
  DNK: "#7C3AED",
  NLD: "#EA580C",
  AUS: "#475569",
  CAN: "#DC2626",
};

// Clean default 5 core countries for the Race chart so lines are never messy
const CORE_5_PEERS = ["KOR", "USA", "JPN", "DEU", "SGP"];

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
      <div className="container" style={{ padding: "48px 24px" }}>
        데이터 로드 오류: {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container" style={{ padding: "48px 24px", fontFamily: "var(--font-mono)" }}>
        LOADING OFFICIAL DATA...
      </div>
    );
  }

  return (
    <div>
      <TopBar />
      <HeroSection
        hero={data.hero}
        korRace={data.race.countries["KOR"]}
        semicon={data.dna.semicon_export_engine}
      />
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
   2. BRAND & TOP NAVIGATION (Strictly 4 Menu Items)
   ============================================================================ */
function TopBar() {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-wrap">
          <a href="#top" className="brand-en">
            ROAD TO $50K
          </a>
          <span className="brand-ko">대한민국 5만 달러의 조건</span>
          <a
            href="https://raspos.github.io/databrew/"
            target="_blank"
            rel="noopener noreferrer"
            className="brand-databrew"
          >
            DataBrew ↗
          </a>
        </div>
        <nav className="topnav" aria-label="주요 섹션">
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
   3. MAIN SCREEN (HERO)
   - Current GNI per capita, Remaining to $50K, Achievement %, YoY %, World Rank
   - Large High-Impact Documentary Photo Frame + Single Horizontal Progress Bar
   - Technical reference notes collapsed into a clean drawer
   ============================================================================ */
function HeroSection({
  hero,
  korRace,
  semicon,
}: {
  hero: HeroData;
  korRace: RaceCountry;
  semicon?: SemiconExportEngine | null;
}) {
  const pct = Math.min(100, Math.max(0, hero.achievement_rate_pct));
  const peakPct = Math.min(100, (hero.peak_gni_per_capita_usd / hero.target_usd) * 100);
  const r25 = hero.world_rank.latest_2025;
  const r24 = hero.world_rank.full_2024;
  const bok25 = hero.bok_ecos_comparison.series[String(hero.latest_year)];

  const milestones = [
    { val: 0, label: "$0", year: null, hideMobile: true },
    { val: 10000, label: "$10,000", year: korRace.first_reached.k10, hideMobile: false },
    { val: 20000, label: "$20,000", year: korRace.first_reached.k20, hideMobile: false },
    { val: 30000, label: "$30,000", year: korRace.first_reached.k30, hideMobile: false },
    { val: 40000, label: "$40,000", year: null, hideMobile: true },
    { val: 50000, label: "$50,000", year: null, hideMobile: false },
  ];

  return (
    <section className="hero-sec" id="top">
      <div className="container">
        <div className="hero-top-grid">
          {/* Left Column: Core Headline & Impact Numbers */}
          <div className="hero-left-col">
            <div>
              <div className="hero-kicker">ROAD TO $50K · 대한민국 5만 달러의 조건</div>
              <h1 className="hero-copy">한국은 어떻게 5만 달러 국가가 될 수 있을까.</h1>

              <div className="hero-main-metric">
                <div className="metric-label">현재 대한민국 1인당 GNI ({hero.latest_year})</div>
                <div className="metric-number">{fmtUsd(hero.gni_per_capita_usd, 0)}</div>
              </div>
            </div>

            <div className="hero-sub-metrics">
              <div className="stat-item">
                <div className="stat-label">5만 달러까지 남은 금액</div>
                <div className="stat-val">{fmtUsd(hero.remaining_usd, 0)}</div>
                <div className="stat-sub">
                  고점({hero.peak_year}년 {fmtUsd(hero.peak_gni_per_capita_usd, 0)}) 대비{" "}
                  {fmtSignedUsd(hero.gni_per_capita_usd - hero.peak_gni_per_capita_usd, 0)}
                </div>
              </div>

              <div className="stat-item">
                <div className="stat-label">목표 달성률</div>
                <div className="stat-val">{fmtPct(hero.achievement_rate_pct, 1)}</div>
                <div className="stat-sub">
                  3만 달러 진입({hero.first_30k_year}년) 후 {hero.years_since_30k}년 경과
                </div>
              </div>

              <div className="stat-item stat-neutral">
                <div className="stat-label">전년 대비 증감률</div>
                <div
                  className="stat-val"
                  style={{ color: hero.yoy_growth_pct >= 0 ? "var(--green)" : "var(--crimson)" }}
                >
                  {fmtPct(hero.yoy_growth_pct, 2, true)}
                </div>
                <div className="stat-sub">
                  {hero.prev_year}년 {fmtUsd(hero.prev_gni_per_capita_usd, 0)} (
                  {fmtSignedUsd(hero.yoy_diff_usd, 0)})
                </div>
              </div>

              <div className="stat-item stat-neutral">
                <div className="stat-label">세계 순위</div>
                <div className="stat-val">{r25.rank_all}위</div>
                <div className="stat-sub">
                  인구 100만+ 주권국 {r25.rank_sovereign_1m}위 ({r25.total_sovereign_1m}개국 중)
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Large Documentary Photo Frame */}
          <figure className="hero-photo-frame">
            <img
              src="./images/hero-export-port.jpg"
              alt="대한민국 수출 컨테이너 항만과 산업 스카이라인"
              className="hero-photo-img"
            />
            <figcaption className="hero-photo-caption">
              <div>
                <div className="cap-title">수출·반도체 엔진과 환율의 줄다리기</div>
                <div className="cap-meta">
                  GDP 대비 수출 45.8% (2025) · 반도체 수출 $1,734억 (2025) → $3,403억 (2026.1~9월)
                </div>
              </div>
              {semicon && (
                <div className="cap-stat">
                  <strong>${semicon.latest_month_summary.total_semicon_usd_b.toFixed(1)}B</strong>
                  <span>2026.09 월간 반도체 수출 (+{semicon.latest_month_summary.total_semicon_yoy_pct}%)</span>
                </div>
              )}
            </figcaption>
          </figure>
        </div>

        {/* Single Horizontal Progress Graph toward $50,000 */}
        <div className="progress-track-wrap" aria-label="5만 달러 진행 그래프">
          <div className="progress-header">
            <span>
              한국 현재 위치: <strong>{fmtUsd(hero.gni_per_capita_usd, 0)}</strong> ({fmtPct(pct, 1)})
            </span>
            <span>
              역대 최고: {hero.peak_year}년 {fmtUsd(hero.peak_gni_per_capita_usd, 0)} · 목표:{" "}
              <strong>$50,000</strong>
            </span>
          </div>

          <div className="progress-bar-outer">
            <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
            {milestones.map((m) => (
              <div
                key={m.val}
                className="progress-tick"
                style={{ left: `${(m.val / 50000) * 100}%` }}
              />
            ))}
            <div
              className="progress-tick-peak"
              style={{ left: `${peakPct}%` }}
              title={`${hero.peak_year}년 최고점 ${fmtUsd(hero.peak_gni_per_capita_usd, 0)}`}
            />
          </div>

          <div className="progress-scale">
            {milestones.map((m) => {
              const leftPct = (m.val / 50000) * 100;
              const edgeClass =
                m.val === 0 ? "left-edge" : m.val === 50000 ? "right-edge" : "";
              return (
                <div
                  key={m.val}
                  className={`progress-scale-mark ${edgeClass} ${m.hideMobile ? "hide-mobile" : ""}`}
                  style={{ left: `${leftPct}%` }}
                >
                  <div>{m.label}</div>
                  {m.year && <div style={{ color: "var(--green)", fontWeight: 700 }}>{m.year}년</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   4. 성장 레이스 | THE RACE
   - Clean 5-country default focus (한국·미국·일본·독일·싱가포르) + 14-country / custom toggle
   - Interactive Animated Timeline Playback (▶ 레이스 재생 1980→2025 & t=0→t+32)
   - Smooth ECharts line drawing & hover focus
   ============================================================================ */
function RaceSection({ data }: { data: RoadTo50kDataset }) {
  // Default to 5 core comparison countries on the chart so lines are crisp and uncluttered
  const [selected, setSelected] = useState<string[]>(CORE_5_PEERS);
  const [playYear, setPlayYear] = useState<number>(2025);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showAllTablePeers, setShowAllTablePeers] = useState<boolean>(true);

  const allCountries = useMemo(() => {
    return Object.values(data.race.countries).sort((a, b) => b.latest_gni_pc - a.latest_gni_pc);
  }, [data]);

  // Animation loop when user clicks ▶ 레이스 재생
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setPlayYear((prev) => {
        if (prev >= 2025) {
          setIsPlaying(false);
          return 2025;
        }
        return prev + 1;
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const startRaceReplay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      setPlayYear(1982);
      setIsPlaying(true);
    }
  };

  const toggleCountry = (iso: string) => {
    if (iso === "KOR") return;
    setSelected((prev) =>
      prev.includes(iso) ? prev.filter((x) => x !== iso) : [...prev, iso]
    );
  };

  const addFromSelect = (iso: string) => {
    if (!iso) return;
    if (!selected.includes(iso)) {
      setSelected((prev) => [...prev, iso]);
    }
  };

  const selectedCountries = useMemo(() => {
    return selected
      .map((iso) => data.race.countries[iso])
      .filter((c): c is RaceCountry => Boolean(c));
  }, [selected, data]);

  // Chart 1: 1980-2025 GNI per capita trajectory (Animated & Clean)
  const chart1Option = useMemo(() => {
    const years = Array.from({ length: 2025 - 1980 + 1 }, (_, i) => 1980 + i);
    const showEndLabels = selectedCountries.length <= 7;

    const series = selectedCountries.map((c) => {
      const isKor = c.iso3 === "KOR";
      const isJpn = c.iso3 === "JPN";
      const map = new Map(c.series_1980_2025.map((p) => [p.year, p.gni_pc]));
      const color = PEER_COLORS[c.iso3] || PALETTE.peerLine;

      // Filter up to playYear for interactive timeline playback
      const dataPts = years.map((y) => (y <= playYear ? map.get(y) ?? null : null));

      return {
        name: c.name_ko,
        type: "line",
        smooth: 0.25,
        data: dataPts,
        showSymbol: false,
        symbolSize: isKor ? 8 : 6,
        emphasis: {
          focus: "series",
          lineStyle: { width: isKor ? 5 : 3.5, opacity: 1 },
        },
        blur: {
          lineStyle: { opacity: 0.15 },
        },
        endLabel: {
          show: isKor || (showEndLabels && (isJpn || c.iso3 === "USA" || c.iso3 === "DEU" || c.iso3 === "SGP" || c.iso3 === "CHE")),
          formatter: (params: any) => {
            const val = params.value;
            if (val === null || val === undefined) return c.name_ko;
            return isKor ? `한국 $${(val / 1000).toFixed(1)}k` : `${c.name_ko} $${(val / 1000).toFixed(0)}k`;
          },
          fontSize: isKor ? 13 : 11.5,
          fontWeight: isKor ? 800 : 600,
          color: isKor ? PALETTE.greenDeep : color,
          distance: 6,
        },
        lineStyle: {
          width: isKor ? 4.5 : isJpn ? 2.6 : 2.2,
          color: isKor ? PALETTE.greenDeep : color,
          opacity: isKor ? 1 : 0.85,
        },
        itemStyle: {
          color: isKor ? PALETTE.greenDeep : color,
        },
        ...(isKor
          ? {
              areaStyle: {
                color: {
                  type: "linear",
                  x: 0,
                  y: 0,
                  x2: 0,
                  y2: 1,
                  colorStops: [
                    { offset: 0, color: "rgba(9, 84, 57, 0.26)" },
                    { offset: 1, color: "rgba(9, 84, 57, 0.01)" },
                  ],
                },
              },
            }
          : {}),
        z: isKor ? 15 : isJpn ? 6 : 3,
        ...(isKor
          ? {
              markLine: {
                silent: true,
                symbol: "none",
                lineStyle: { color: "#0D1210", type: "dashed", width: 1.5 },
                label: {
                  formatter: "목표 $50,000",
                  position: "insideStartTop",
                  fontFamily: "IBM Plex Mono",
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: "#0D1210",
                },
                data: [{ yAxis: 50000 }],
              },
              markArea: {
                silent: true,
                itemStyle: { color: "rgba(212, 155, 39, 0.07)" },
                data: [[{ yAxis: 30000 }, { yAxis: 50000 }]],
              },
            }
          : {}),
      };
    });

    return {
      animation: !isPlaying,
      animationDuration: 1100,
      animationEasing: "cubicOut" as const,
      grid: { top: 28, right: 108, bottom: 36, left: 60 },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(255, 255, 255, 0.98)",
        borderColor: PALETTE.ink,
        borderWidth: 1,
        textStyle: { color: PALETTE.ink, fontSize: 13, fontFamily: "IBM Plex Sans KR" },
        valueFormatter: (val: number | null) => (val !== null && val !== undefined ? fmtUsd(val, 0) : "—"),
      },
      xAxis: {
        type: "category",
        data: years,
        axisLine: { lineStyle: { color: PALETTE.ink } },
        axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 11.5, color: PALETTE.inkSecondary },
      },
      yAxis: {
        type: "value",
        axisLabel: {
          fontFamily: "IBM Plex Mono",
          fontSize: 11.5,
          color: PALETTE.inkSecondary,
          formatter: (v: number) => `$${v / 1000}k`,
        },
        splitLine: { lineStyle: { color: PALETTE.ruleLight } },
      },
      series,
    };
  }, [selectedCountries, playYear, isPlaying]);

  // Chart 2: Aligned at $30,000 attainment year (t = 0)
  const chart2Option = useMemo(() => {
    const maxOffset = Math.min(30, Math.max(5, Math.round(((playYear - 1980) / 45) * 30)));
    const tValues = Array.from({ length: 34 }, (_, i) => i - 3); // t = -3 .. +30
    const showEndLabels = selectedCountries.length <= 7;

    const series = selectedCountries
      .filter((c) => c.first_reached.k30 !== null)
      .map((c) => {
        const isKor = c.iso3 === "KOR";
        const isJpn = c.iso3 === "JPN";
        const map = new Map(c.aligned_30k.map((p) => [p.t, p.gni_pc]));
        const color = PEER_COLORS[c.iso3] || PALETTE.peerLine;

        return {
          name: `${c.name_ko} (${c.first_reached.k30})`,
          type: "line",
          smooth: 0.25,
          data: tValues.map((t) => (t <= maxOffset ? map.get(t) ?? null : null)),
          showSymbol: false,
          emphasis: {
            focus: "series",
            lineStyle: { width: isKor ? 5 : 3.5, opacity: 1 },
          },
          blur: {
            lineStyle: { opacity: 0.15 },
          },
          endLabel: {
            show: isKor || (showEndLabels && (isJpn || c.iso3 === "USA" || c.iso3 === "DEU" || c.iso3 === "SGP")),
            formatter: isKor ? "한국 (t+11년, $36.8k)" : c.name_ko,
            fontSize: isKor ? 12.5 : 11,
            fontWeight: isKor ? 800 : 600,
            color: isKor ? PALETTE.greenDeep : color,
            distance: 6,
          },
          lineStyle: {
            width: isKor ? 4.5 : isJpn ? 2.6 : 2.2,
            color: isKor ? PALETTE.greenDeep : color,
            opacity: isKor ? 1 : 0.85,
          },
          itemStyle: {
            color: isKor ? PALETTE.greenDeep : color,
          },
          ...(isKor
            ? {
                areaStyle: {
                  color: {
                    type: "linear",
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                      { offset: 0, color: "rgba(9, 84, 57, 0.24)" },
                      { offset: 1, color: "rgba(9, 84, 57, 0.01)" },
                    ],
                  },
                },
              }
            : {}),
          z: isKor ? 15 : isJpn ? 6 : 3,
          ...(isKor
            ? {
                markLine: {
                  silent: true,
                  symbol: "none",
                  lineStyle: { color: "#0D1210", type: "dashed", width: 1.4 },
                  data: [
                    {
                      yAxis: 50000,
                      label: {
                        formatter: "$50,000 진입선",
                        position: "insideStartTop",
                        fontFamily: "IBM Plex Mono",
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: "#0D1210",
                      },
                    },
                    {
                      xAxis: "+0년",
                      label: {
                        formatter: "$30k 도달(t=0)",
                        position: "insideEndTop",
                        fontFamily: "IBM Plex Mono",
                        fontSize: 10.5,
                        color: PALETTE.inkSecondary,
                      },
                    },
                  ],
                },
                markArea: {
                  silent: true,
                  itemStyle: { color: "rgba(212, 155, 39, 0.07)" },
                  data: [[{ yAxis: 30000 }, { yAxis: 50000 }]],
                },
              }
            : {}),
        };
      });

    return {
      animation: !isPlaying,
      animationDuration: 1100,
      animationEasing: "cubicOut" as const,
      grid: { top: 28, right: 118, bottom: 36, left: 60 },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(255, 255, 255, 0.98)",
        borderColor: PALETTE.ink,
        borderWidth: 1,
        textStyle: { color: PALETTE.ink, fontSize: 13, fontFamily: "IBM Plex Sans KR" },
        valueFormatter: (val: number | null) => (val !== null && val !== undefined ? fmtUsd(val, 0) : "—"),
      },
      xAxis: {
        type: "category",
        data: tValues.map((t) => `${t >= 0 ? `+${t}` : t}년`),
        axisLine: { lineStyle: { color: PALETTE.ink } },
        axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 11.5, color: PALETTE.inkSecondary },
      },
      yAxis: {
        type: "value",
        axisLabel: {
          fontFamily: "IBM Plex Mono",
          fontSize: 11.5,
          color: PALETTE.inkSecondary,
          formatter: (v: number) => `$${v / 1000}k`,
        },
        splitLine: { lineStyle: { color: PALETTE.ruleLight } },
      },
      series,
    };
  }, [selectedCountries, playYear, isPlaying]);

  // Table rows: user can view all 14 default peers + any added countries, or just chart countries
  const tableCountries = useMemo(() => {
    const baseList = showAllTablePeers
      ? Array.from(new Set([...data.default_peers, ...selected]))
      : selected;
    return baseList
      .map((iso) => data.race.countries[iso])
      .filter((c): c is RaceCountry => Boolean(c))
      .sort((a, b) => {
        if (a.iso3 === "KOR") return -1;
        if (b.iso3 === "KOR") return 1;
        return b.latest_gni_pc - a.latest_gni_pc;
      });
  }, [selected, showAllTablePeers, data]);

  return (
    <section className="section-block" id="race">
      <div className="sec-header">
        <div>
          <div className="sec-title-group">
            <span className="sec-num">01 · THE RACE</span>
            <h2 className="sec-title">성장 레이스</h2>
          </div>
        </div>
      </div>

      {/* Interactive Timeline Animation Bar */}
      <div className="race-timeline-bar">
        <button type="button" className="pill-btn play-btn" onClick={startRaceReplay}>
          {isPlaying ? "⏸ 일시정지" : "▶ 성장 레이스 애니메이션 재생"}
        </button>
        <span className="race-year-badge">1980 → {playYear}년</span>
        <input
          type="range"
          className="race-scrubber"
          aria-label="성장 레이스 연도 타임라인"
          min={1982}
          max={2025}
          step={1}
          value={playYear}
          onChange={(e) => {
            setIsPlaying(false);
            setPlayYear(Number(e.target.value));
          }}
        />
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          <button
            type="button"
            className={`pill-btn ${selected.length === CORE_5_PEERS.length && CORE_5_PEERS.every((k) => selected.includes(k)) ? "kor" : ""}`}
            onClick={() => setSelected(CORE_5_PEERS)}
          >
            핵심 5개국 (한·미·일·독·싱)
          </button>
          <button
            type="button"
            className={`pill-btn ${selected.length === 7 ? "kor" : ""}`}
            onClick={() => setSelected(["KOR", "JPN", "ITA", "FRA", "GBR", "DEU", "USA"])}
          >
            3만~4만 달러 정체·통과 비교
          </button>
          <button
            type="button"
            className={`pill-btn ${selected.length === data.default_peers.length ? "kor" : ""}`}
            onClick={() => setSelected(data.default_peers)}
          >
            기본 14개국 전체
          </button>
        </div>
      </div>

      {/* Country Filter Pills */}
      <div className="control-strip">
        <div className="country-pills" role="group" aria-label="비교 국가 선택">
          {data.default_peers.map((iso) => {
            const c = data.race.countries[iso];
            if (!c) return null;
            const active = selected.includes(iso);
            return (
              <button
                key={iso}
                type="button"
                onClick={() => toggleCountry(iso)}
                className={`pill-btn ${iso === "KOR" ? "kor" : active ? "active" : ""}`}
              >
                {c.name_ko}
              </button>
            );
          })}
          {selected
            .filter((iso) => !data.default_peers.includes(iso))
            .map((iso) => {
              const c = data.race.countries[iso];
              if (!c) return null;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => toggleCountry(iso)}
                  className="pill-btn active"
                >
                  {c.name_ko} ×
                </button>
              );
            })}
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <select
            className="select-flat"
            aria-label="전체 국가에서 추가"
            value=""
            onChange={(e) => addFromSelect(e.target.value)}
          >
            <option value="">+ 전체 {allCountries.length}개국에서 추가</option>
            {allCountries.map((c) => (
              <option key={c.iso3} value={c.iso3} disabled={selected.includes(c.iso3)}>
                {c.name_ko} ({c.iso3}) — {fmtUsd(c.latest_gni_pc, 0)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Two Core Charts Only */}
      <div className="grid-2col">
        <div className="chart-panel-highlight">
          <div className="chart-head">
            <h3 className="chart-title">① 국가별 1인당 국민소득 추이 (1980–{playYear})</h3>
            <span className="chart-unit">단위: 명목 미 달러($) · 음영: $30k~$50k 구간</span>
          </div>
          <Chart option={chart1Option} height={415} label="1980년 이후 국가별 1인당 GNI 추이" />
        </div>

        <div className="chart-panel-highlight">
          <div className="chart-head">
            <h3 className="chart-title">② 3만 달러 도달 시점(t=0) 기준 성장 레이스</h3>
            <span className="chart-unit">출발선: 각국 최초 $30,000 도달 연도</span>
          </div>
          <Chart option={chart2Option} height={415} label="3만 달러 도달 시점을 통일한 성장 레이스" />
        </div>
      </div>

      {/* Milestone Years, Passage Durations, and Post-$50K Fallback Table */}
      <div className="table-wrap">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "10px 14px",
            background: "var(--bg-surface)",
            borderTop: "2px solid var(--ink)",
          }}
        >
          <strong style={{ fontFamily: "var(--font-serif)", fontSize: "1rem" }}>
            국가별 소득 구간 최초 도달 연도·통과 기간·5만 달러 재하락 이력
          </strong>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setShowAllTablePeers((v) => !v)}
          >
            {showAllTablePeers ? `선택된 ${selected.length}개국만 표에 보기` : "기본 14개국 전체 표에 보기"}
          </button>
        </div>
        <table className="ed-table">
          <thead>
            <tr>
              <th>국가</th>
              <th className="num">현재 GNI (2025)</th>
              <th className="num">$1만 도달</th>
              <th className="num">$2만 도달</th>
              <th className="num">$3만 도달</th>
              <th className="num">$4만 도달</th>
              <th className="num">$5만 도달</th>
              <th className="num">$1만→$3만</th>
              <th className="num">$3만→$5만</th>
              <th>$5만 도달 후 재하락 이력</th>
            </tr>
          </thead>
          <tbody>
            {tableCountries.map((c) => {
              const r = c.first_reached;
              const d = c.durations;
              const d10to30 =
                r.k10 && r.k30 && r.k30 >= r.k10 ? `${r.k30 - r.k10}년` : "—";
              const d30to50 =
                d["30k_to_50k"] !== null
                  ? `${d["30k_to_50k"]}년`
                  : r.k30
                  ? `${c.latest_year - r.k30}년째 체류`
                  : "—";

              let dropText = "—";
              if (c.post_50k_drop) {
                const p = c.post_50k_drop;
                if (!p.currently_above_50k) {
                  dropText = `${p.first_drop_year}년 재하락 후 미회복 (최저 ${p.min_year}년 ${fmtUsd(p.min_val, 0)})`;
                } else {
                  dropText = `${p.first_drop_year}년 일시 하락 (${p.min_year}년 ${fmtUsd(p.min_val, 0)}) → ${p.recovered_year}년 재진입`;
                }
              } else if (r.k50) {
                dropText = "재하락 없음";
              }

              return (
                <tr key={c.iso3} className={c.iso3 === "KOR" ? "row-kor" : ""}>
                  <td>
                    {c.name_ko} <span style={{ color: "var(--muted)", fontSize: "0.78rem" }}>{c.iso3}</span>
                  </td>
                  <td className="num">{fmtUsd(c.latest_gni_pc, 0)}</td>
                  <td className="num">{r.k10 ?? "—"}</td>
                  <td className="num">{r.k20 ?? "—"}</td>
                  <td className="num">{r.k30 ?? "—"}</td>
                  <td className="num">{r.k40 ?? "—"}</td>
                  <td className="num">{r.k50 ?? "미도달"}</td>
                  <td className="num">{d10to30}</td>
                  <td className="num">{d30to50}</td>
                  <td
                    style={{
                      color:
                        c.post_50k_drop && !c.post_50k_drop.currently_above_50k
                          ? "var(--crimson)"
                          : "var(--ink-secondary)",
                    }}
                  >
                    {dropText}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ============================================================================
   5. 성장 DNA | GROWTH DNA
   ============================================================================ */
function DnaSection({ data }: { data: RoadTo50kDataset }) {
  const [mode, setMode] = useState<"pre50k_vs_now" | "trajectory_10y">("pre50k_vs_now");
  const [focusPeer, setFocusPeer] = useState<string>("DEU");

  const dnaPeers = useMemo(() => {
    const order = ["KOR", "USA", "DEU", "CHE", "SGP", "IRL", "DNK", "NLD", "AUS", "CAN", "GBR", "JPN", "FRA", "ITA"];
    return order
      .map((iso) => data.dna.countries[iso])
      .filter((c): c is DnaCountryProfile => Boolean(c));
  }, [data]);

  const stayDurationOption = useMemo(() => {
    const candidates = [
      "IRL", "NLD", "SGP", "GBR", "AUS", "CAN", "CHE", "DNK", "USA", "JPN", "DEU",
      "FRA", "ITA", "ESP", "KOR",
    ]
      .map((iso) => data.race.countries[iso])
      .filter((c): c is RaceCountry => Boolean(c && c.stay_30k_to_50k));

    const rows = candidates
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
          latestVal: c.latest_gni_pc,
        };
      })
      .sort((a, b) => a.years - b.years);

    return {
      animation: true,
      animationDuration: 900,
      grid: { top: 18, right: 140, bottom: 28, left: 82 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "rgba(255, 255, 255, 0.98)",
        borderColor: PALETTE.ink,
        borderWidth: 1,
        textStyle: { color: PALETTE.ink, fontSize: 13 },
        formatter: (params: any) => {
          const idx = params[0].dataIndex;
          const r = rows[idx];
          if (r.first50 && r.passed) {
            return `<b>${r.name}</b><br/>$30k 도달: ${r.first30}년 → $50k 도달: ${r.first50}년 (${r.years}년 소요)<br/>현재: ${fmtUsd(r.latestVal, 0)}`;
          }
          if (r.dropped) {
            return `<b>${r.name}</b><br/>$30k 도달: ${r.first30}년 → $50k 도달: ${r.first50}년 (${r.years}년 소요 후 재하락)<br/>현재: ${fmtUsd(r.latestVal, 0)}`;
          }
          return `<b>${r.name}</b><br/>$30k 도달: ${r.first30}년 → 현재 ${r.years}년째 3만~4만 달러대 체류<br/>현재: ${fmtUsd(r.latestVal, 0)}`;
        },
      },
      xAxis: {
        type: "value",
        name: "소요·체류 기간(년)",
        nameTextStyle: { fontFamily: "IBM Plex Mono", fontSize: 11.5, color: PALETTE.muted },
        axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 11.5, color: PALETTE.inkSecondary },
        splitLine: { lineStyle: { color: PALETTE.ruleLight } },
      },
      yAxis: {
        type: "category",
        data: rows.map((r) => r.name),
        inverse: true,
        axisLine: { lineStyle: { color: PALETTE.ink } },
        axisLabel: {
          fontFamily: "IBM Plex Sans KR",
          fontSize: 12.5,
          fontWeight: (val: string) => (val === "한국" ? 800 : 500),
          color: (val: string) => (val === "한국" ? PALETTE.greenDeep : PALETTE.ink),
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 16,
          data: rows.map((r) => ({
            value: r.years,
            itemStyle: {
              color:
                r.iso === "KOR"
                  ? "#095439"
                  : r.dropped
                  ? "#C22525"
                  : r.passed
                  ? "#1D63B8"
                  : "#D06B0E",
            },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: "IBM Plex Mono",
            fontSize: 11.5,
            fontWeight: 600,
            color: PALETTE.ink,
            formatter: (p: any) => {
              const r = rows[p.dataIndex];
              if (r.iso === "KOR") return `${r.years}년째 체류 (${r.first30}~)`;
              if (r.dropped) return `${r.years}년 (이후 재하락)`;
              if (!r.first50) return `${r.years}년째 미진입 (${r.first30}~)`;
              return `${r.years}년 (${r.first30}→${r.first50})`;
            },
          },
        },
      ],
    };
  }, [data]);

  return (
    <section className="section-block" id="dna">
      <div className="sec-header">
        <div>
          <div className="sec-title-group">
            <span className="sec-num">02 · GROWTH DNA</span>
            <h2 className="sec-title">성장 DNA</h2>
          </div>
        </div>
      </div>

      {/* Stay Duration in $30k~$50k Bracket */}
      <div className="chart-panel-highlight" style={{ marginBottom: 32 }}>
        <div className="chart-head">
          <h3 className="chart-title">3만 달러 도달 이후 5만 달러 진입 소요 기간 및 장기 체류국</h3>
          <span className="chart-unit">
            짙은 녹색: 한국 · 파랑: $50k 통과 · 주황: 3만~4만 달러대 장기 정체 · 적색: $50k 도달 후 재하락
          </span>
        </div>
        <Chart option={stayDurationOption} height={380} label="소득 구간별 체류 기간 비교" />
      </div>

      {/* Mode Switcher for 8 DNA Indicators */}
      <div className="control-strip">
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className={`pill-btn ${mode === "pre50k_vs_now" ? "kor" : ""}`}
            onClick={() => setMode("pre50k_vs_now")}
          >
            8대 지표 국가별 비교 ($50k 진입 전 10년 평균 vs 한국 현재)
          </button>
          <button
            type="button"
            className={`pill-btn ${mode === "trajectory_10y" ? "kor" : ""}`}
            onClick={() => setMode("trajectory_10y")}
          >
            진입 전 10년 변화 경로 비교 (t-10년 → t=0년)
          </button>
        </div>

        {mode === "trajectory_10y" && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "var(--ink-secondary)" }}>
              대조 국가 ($50k 진입국):
            </span>
            <select
              className="select-flat"
              value={focusPeer}
              onChange={(e) => setFocusPeer(e.target.value)}
            >
              {dnaPeers
                .filter((p) => p.first_50k_year !== null)
                .map((p) => (
                  <option key={p.iso3} value={p.iso3}>
                    {p.name_ko} ($50k 진입: {p.first_50k_year}년)
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

      {/* 8 Structural Indicators Small Multiples */}
      <div className="dna-grid">
        {data.dna.indicators_meta.map((ind, idx) => (
          <DnaIndicatorCell
            key={ind.key}
            index={idx + 1}
            meta={ind}
            peers={dnaPeers}
            mode={mode}
            focusPeerIso={focusPeer}
          />
        ))}
      </div>

      {data.dna.semicon_export_engine && (
        <SemiconductorExportSpotlight
          engine={data.dna.semicon_export_engine}
          dnaPeers={dnaPeers}
        />
      )}
    </section>
  );
}

function DnaIndicatorCell({
  index,
  meta,
  peers,
  mode,
  focusPeerIso,
}: {
  index: number;
  meta: DnaIndicatorMeta;
  peers: DnaCountryProfile[];
  mode: "pre50k_vs_now" | "trajectory_10y";
  focusPeerIso: string;
}) {
  const kor = peers.find((p) => p.iso3 === "KOR")!;
  const korSummary = kor.indicators[meta.key];
  const isFeatured =
    meta.key === "exports_share" ||
    meta.key === "manufacturing_share" ||
    meta.key === "rd_share";

  const option = useMemo(() => {
    if (mode === "pre50k_vs_now") {
      const items = peers
        .map((p) => {
          const s = p.indicators[meta.key];
          const isPre50 = p.first_50k_year !== null && s.pre50k_10y_avg !== null;
          const val = isPre50 ? s.pre50k_10y_avg : s.recent_5y_avg ?? s.latest_val;
          return {
            iso: p.iso3,
            name: p.first_50k_year
              ? `${p.name_ko} ('${String(p.first_50k_year).slice(2)} 전)`
              : `${p.name_ko} (현재)`,
            val,
            latestVal: s.latest_val,
            group: p.group,
          };
        })
        .filter((x): x is typeof x & { val: number } => x.val !== null && x.val !== undefined);

      return {
        animation: true,
        animationDuration: 750,
        grid: { top: 14, right: 62, bottom: 24, left: 100 },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          backgroundColor: "rgba(255, 255, 255, 0.98)",
          borderColor: PALETTE.ink,
          borderWidth: 1,
          textStyle: { color: PALETTE.ink, fontSize: 12.5 },
          formatter: (params: any) => {
            const it = items[params[0].dataIndex];
            return `<b>${it.name}</b><br/>비교치: ${fmtNum(it.val, meta.decimals)} ${meta.unit}<br/>최신치: ${fmtNum(it.latestVal, meta.decimals)} ${meta.unit}`;
          },
        },
        xAxis: {
          type: "value",
          axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 10.5, color: PALETTE.inkSecondary },
          splitLine: { lineStyle: { color: PALETTE.ruleLight } },
        },
        yAxis: {
          type: "category",
          data: items.map((i) => i.name),
          inverse: true,
          axisLine: { lineStyle: { color: PALETTE.ink } },
          axisLabel: {
            fontFamily: "IBM Plex Sans KR",
            fontSize: 11.5,
            fontWeight: (v: string) => (v.startsWith("한국") ? 800 : 400),
            color: (v: string) => (v.startsWith("한국") ? "#095439" : PALETTE.ink),
          },
        },
        series: [
          {
            type: "bar",
            barWidth: 12.5,
            data: items.map((i) => ({
              value: Number(i.val.toFixed(meta.decimals)),
              itemStyle: {
                color:
                  i.iso === "KOR"
                    ? "#095439"
                    : i.group === "PASSED_50K"
                    ? "#1D63B8"
                    : i.group === "FELL_FROM_50K"
                    ? "#C22525"
                    : "#D06B0E",
              },
            })),
            label: {
              show: true,
              position: "right",
              fontFamily: "IBM Plex Mono",
              fontSize: 10.5,
              fontWeight: 600,
              color: PALETTE.ink,
              formatter: (p: any) => fmtNum(p.value, meta.decimals),
            },
          },
        ],
      };
    } else {
      const offsets = Array.from({ length: 11 }, (_, i) => i - 10);
      const focusPeer = peers.find((p) => p.iso3 === focusPeerIso) || peers[1];
      const peerTraj = new Map(
        focusPeer.indicators[meta.key].pre50k_trajectory.map((pt) => [pt.t, pt.value])
      );
      const korTraj = new Map(
        kor.indicators[meta.key].recent_10y_trajectory.map((pt) => [pt.t, pt.value])
      );

      const avg50k = offsets.map((t) => {
        const vals = peers
          .filter((p) => p.group === "PASSED_50K")
          .map((p) => p.indicators[meta.key].pre50k_trajectory.find((x) => x.t === t)?.value)
          .filter((v): v is number => v !== undefined && v !== null);
        return vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(meta.decimals)) : null;
      });

      return {
        animation: true,
        animationDuration: 750,
        grid: { top: 30, right: 24, bottom: 28, left: 54 },
        legend: {
          top: 0,
          textStyle: { fontSize: 11.5, fontFamily: "IBM Plex Sans KR" },
        },
        tooltip: {
          trigger: "axis",
          backgroundColor: "rgba(255, 255, 255, 0.98)",
          borderColor: PALETTE.ink,
          borderWidth: 1,
          textStyle: { color: PALETTE.ink, fontSize: 12.5 },
        },
        xAxis: {
          type: "category",
          data: offsets.map((t) => (t === 0 ? "t=0" : `t${t}년`)),
          axisLine: { lineStyle: { color: PALETTE.ink } },
          axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 10.5 },
        },
        yAxis: {
          type: "value",
          axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 10.5 },
          splitLine: { lineStyle: { color: PALETTE.ruleLight } },
        },
        series: [
          {
            name: `한국 최근 10년 (2015→${korSummary.latest_year ?? 2025})`,
            type: "line",
            smooth: 0.25,
            data: offsets.map((t) => korTraj.get(t) ?? null),
            lineStyle: { width: 3.5, color: "#095439" },
            itemStyle: { color: "#095439" },
          },
          {
            name: `${focusPeer.name_ko} $50k 진입 전 10년 (t=0: ${focusPeer.first_50k_year})`,
            type: "line",
            smooth: 0.25,
            data: offsets.map((t) => peerTraj.get(t) ?? null),
            lineStyle: { width: 2.5, color: "#1D63B8" },
            itemStyle: { color: "#1D63B8" },
          },
          {
            name: "$50k 진입국 평균 (진입 전 10년)",
            type: "line",
            smooth: 0.25,
            data: avg50k,
            lineStyle: { width: 1.8, type: "dashed", color: "#D06B0E" },
            itemStyle: { color: "#D06B0E" },
          },
        ],
      };
    }
  }, [mode, peers, meta, focusPeerIso, kor, korSummary.latest_year]);

  return (
    <div className={`dna-cell ${isFeatured ? "dna-cell-featured" : ""}`}>
      <div className="chart-head">
        <h3 className="chart-title">
          {index}. {meta.name_ko}
        </h3>
        <span className="chart-unit">
          한국 최신({korSummary.latest_year ?? "—"}):{" "}
          <strong style={{ color: "var(--green)" }}>{fmtNum(korSummary.latest_val, meta.decimals)}</strong> ({meta.unit})
        </span>
      </div>
      <Chart option={option} height={290} label={meta.name_ko} />
    </div>
  );
}

/* ============================================================================
   SEMICONDUCTOR & EXPORT SPOTLIGHT COMPONENT
   ============================================================================ */
function SemiconductorExportSpotlight({
  engine,
}: {
  engine: SemiconExportEngine;
  dnaPeers: DnaCountryProfile[];
}) {
  const [viewMode, setViewMode] = useState<"annual" | "monthly">("annual");
  const s = engine.latest_month_summary;
  const alloc = engine.bok_576_trillion_allocation;

  const exportChartOption = useMemo(() => {
    if (viewMode === "annual") {
      const rows = engine.annual_series;
      const labels = rows.map((r) => r.label);

      return {
        animation: true,
        animationDuration: 850,
        grid: { top: 54, right: 64, bottom: 36, left: 56 },
        legend: {
          top: 0,
          textStyle: { fontFamily: "IBM Plex Sans KR", fontSize: 11.5 },
        },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          backgroundColor: "rgba(255, 255, 255, 0.98)",
          borderColor: PALETTE.ink,
          borderWidth: 1,
          textStyle: { color: PALETTE.ink, fontSize: 12.5 },
        },
        xAxis: {
          type: "category",
          data: labels,
          axisLine: { lineStyle: { color: PALETTE.ink } },
          axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 10.5, color: PALETTE.inkSecondary },
        },
        yAxis: [
          {
            type: "value",
            name: "반도체 수출(십억$)",
            nameTextStyle: { fontFamily: "IBM Plex Mono", fontSize: 10.5, color: PALETTE.inkSecondary },
            axisLabel: {
              fontFamily: "IBM Plex Mono",
              fontSize: 10.5,
              formatter: (v: number) => `$${v}B`,
            },
            splitLine: { lineStyle: { color: PALETTE.ruleLight } },
          },
          {
            type: "value",
            name: "1인당 GNI($)",
            nameTextStyle: { fontFamily: "IBM Plex Mono", fontSize: 10.5, color: "#095439" },
            min: 15000,
            max: 45000,
            axisLabel: {
              fontFamily: "IBM Plex Mono",
              fontSize: 10.5,
              color: "#095439",
              formatter: (v: number) => `$${v / 1000}k`,
            },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: "D램 (DRAM)",
            type: "bar",
            stack: "semi",
            data: rows.map((r) => r.dram_usd_b),
            itemStyle: { color: "#1D63B8" },
          },
          {
            name: "복합구조칩 (MCP·HBM류)",
            type: "bar",
            stack: "semi",
            data: rows.map((r) => r.mcp_usd_b),
            itemStyle: { color: "#623CEA" },
          },
          {
            name: "플래시 메모리",
            type: "bar",
            stack: "semi",
            data: rows.map((r) => r.flash_usd_b),
            itemStyle: { color: "#16B87F" },
          },
          {
            name: "시스템·기타 반도체",
            type: "bar",
            stack: "semi",
            data: rows.map((r) => r.other_semicon_usd_b),
            itemStyle: { color: "#B8C2CC" },
          },
          {
            name: "한국 1인당 명목 GNI (우축)",
            type: "line",
            yAxisIndex: 1,
            smooth: 0.2,
            data: rows.map((r) => r.kor_gni_pc_usd),
            lineStyle: { width: 3.5, color: "#095439" },
            itemStyle: { color: "#095439" },
            symbolSize: 6,
          },
        ],
      };
    } else {
      const mRows = engine.monthly_supercycle;
      const yms = mRows.map((r) => r.ym);

      return {
        animation: true,
        animationDuration: 850,
        grid: { top: 54, right: 64, bottom: 36, left: 56 },
        legend: {
          top: 0,
          textStyle: { fontFamily: "IBM Plex Sans KR", fontSize: 11.5 },
        },
        tooltip: {
          trigger: "axis",
          backgroundColor: "rgba(255, 255, 255, 0.98)",
          borderColor: PALETTE.ink,
          borderWidth: 1,
          textStyle: { color: PALETTE.ink, fontSize: 12.5 },
        },
        xAxis: {
          type: "category",
          data: yms,
          axisLine: { lineStyle: { color: PALETTE.ink } },
          axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 10.5, color: PALETTE.inkSecondary },
        },
        yAxis: [
          {
            type: "value",
            name: "월간 수출액(십억$)",
            nameTextStyle: { fontFamily: "IBM Plex Mono", fontSize: 10.5 },
            axisLabel: {
              fontFamily: "IBM Plex Mono",
              fontSize: 10.5,
              formatter: (v: number) => `$${v}B`,
            },
            splitLine: { lineStyle: { color: PALETTE.ruleLight } },
          },
          {
            type: "value",
            name: "개당 단가($/U)",
            nameTextStyle: { fontFamily: "IBM Plex Mono", fontSize: 10.5, color: "#C22525" },
            axisLabel: {
              fontFamily: "IBM Plex Mono",
              fontSize: 10.5,
              color: "#C22525",
              formatter: (v: number) => `$${v}`,
            },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: "전체 반도체 월간 수출액(MTI 831)",
            type: "line",
            smooth: 0.25,
            data: mRows.map((r) => r.total_usd_b),
            lineStyle: { width: 3.2, color: "#095439" },
            itemStyle: { color: "#095439" },
            areaStyle: {
              color: {
                type: "linear",
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: "rgba(9, 84, 57, 0.26)" },
                  { offset: 1, color: "rgba(9, 84, 57, 0.02)" },
                ],
              },
            },
            showSymbol: false,
          },
          {
            name: "D램+복합구조칩(MCP) 합계",
            type: "line",
            smooth: 0.25,
            data: mRows.map((r) => Number((r.dram_usd_b + r.mcp_usd_b).toFixed(2))),
            lineStyle: { width: 2.4, color: "#1D63B8" },
            itemStyle: { color: "#1D63B8" },
            showSymbol: false,
          },
          {
            name: "복합구조칩(MCP) 개당 단가 ($/U, 우축)",
            type: "line",
            yAxisIndex: 1,
            smooth: 0.25,
            data: mRows.map((r) => r.mcp_unit_price),
            lineStyle: { width: 2.4, type: "dashed", color: "#C22525" },
            itemStyle: { color: "#C22525" },
            showSymbol: false,
          },
          {
            name: "D램 개당 단가 ($/U, 우축)",
            type: "line",
            yAxisIndex: 1,
            smooth: 0.25,
            data: mRows.map((r) => r.dram_unit_price),
            lineStyle: { width: 2.2, type: "dotted", color: "#623CEA" },
            itemStyle: { color: "#623CEA" },
            showSymbol: false,
          },
        ],
      };
    }
  }, [engine, viewMode]);

  const allocationOption = useMemo(() => {
    const items = alloc.items;
    return {
      animation: true,
      animationDuration: 850,
      grid: { top: 14, right: 112, bottom: 26, left: 150 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "rgba(255, 255, 255, 0.98)",
        borderColor: PALETTE.ink,
        borderWidth: 1,
        textStyle: { color: PALETTE.ink, fontSize: 12.5 },
        formatter: (params: any) => {
          const it = items[params[0].dataIndex];
          return `<b>${it.category}</b><br/>추정 규모: <b>${it.krw_trillion}조 원</b> (${it.share_pct}%)`;
        },
      },
      xAxis: {
        type: "value",
        max: 480,
        axisLabel: {
          fontFamily: "IBM Plex Mono",
          fontSize: 10.5,
          formatter: (v: number) => `${v}조`,
        },
        splitLine: { lineStyle: { color: PALETTE.ruleLight } },
      },
      yAxis: {
        type: "category",
        data: items.map((i) =>
          i.category.includes("저축·금융투자") ? "저축·금융투자 등" : i.category.split(" (")[0]
        ),
        inverse: true,
        axisLine: { lineStyle: { color: PALETTE.ink } },
        axisLabel: {
          fontFamily: "IBM Plex Sans KR",
          fontSize: 12,
          fontWeight: (v: string) => (v.includes("저축") || v.includes("민간소비") ? 700 : 500),
          color: (v: string) => (v.includes("민간소비") ? "#C22525" : PALETTE.ink),
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 18,
          data: items.map((it, idx) => ({
            value: it.krw_trillion,
            itemStyle: {
              color:
                idx === 0
                  ? "#143B66"
                  : idx === items.length - 1
                  ? "#C22525"
                  : "#8B95A1",
            },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: "IBM Plex Mono",
            fontSize: 11.5,
            fontWeight: 700,
            color: PALETTE.ink,
            formatter: (p: any) => {
              const it = items[p.dataIndex];
              return `${it.krw_trillion}조 원 (${it.share_pct}%)`;
            },
          },
        },
      ],
    };
  }, [alloc]);

  return (
    <div className="semicon-spotlight">
      <div className="semicon-photo-banner">
        <div className="semicon-photo-col">
          <img
            src="./images/semiconductor-wafer-hbm.jpg"
            alt="한국 반도체 클린룸 300mm 실리콘 웨이퍼와 적층형 메모리 다이"
          />
          <div className="semicon-photo-overlay">
            DEEP DIVE · 한국 수출(GDP 대비 45.8%)의 코어 엔진 — 반도체 슈퍼사이클과 국민소득(GNI) 파급경로
          </div>
        </div>

        <div className="semicon-lead-col">
          <div>
            <div className="semicon-kicker">EXPORT &amp; SEMICONDUCTOR ENGINE</div>
            <h3 className="semicon-headline">
              반도체 수출과 576조 원 초과 부가가치의 파급 경로
            </h3>
          </div>

          <div className="semicon-kpi-strip">
            <div className="semi-kpi">
              <div className="sk-label">2026.1~9월 반도체 수출</div>
              <div className="sk-val">${s.y2026_ytd_9m_usd_b.toFixed(1)}B</div>
              <div className="sk-sub">2025년 연간 ${s.y2025_annual_usd_b.toFixed(1)}B의 2배</div>
            </div>
            <div className="semi-kpi">
              <div className="sk-label">2026.09 D램 수출·단가</div>
              <div className="sk-val" style={{ color: "#1D63B8" }}>
                +{s.dram_yoy_pct}%
              </div>
              <div className="sk-sub">월 ${s.dram_usd_b}B (개당 $24.55)</div>
            </div>
            <div className="semi-kpi">
              <div className="sk-label">2026.1Q 교역조건 효과</div>
              <div className="sk-val">GDI +13.2%</div>
              <div className="sk-sub">실질 GDP(+3.8%) 대비 +9.4%p</div>
            </div>
            <div className="semi-kpi">
              <div className="sk-label">반도체 초과부가가치(576조)</div>
              <div className="sk-val" style={{ color: "#C22525" }}>
                소비 0.9%
              </div>
              <div className="sk-sub">저축·금융투자 445조(77.2%)</div>
            </div>
          </div>
        </div>
      </div>

      <div className="semicon-charts-body">
        <div className="grid-2col">
          <div className="chart-panel">
            <div className="chart-head">
              <h4 className="chart-title">
                ① 한국 반도체 품목별 수출 구조와 1인당 명목 GNI (2007–2026.09)
              </h4>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  className={`pill-btn ${viewMode === "annual" ? "kor" : ""}`}
                  style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                  onClick={() => setViewMode("annual")}
                >
                  연간 품목구조·GNI
                </button>
                <button
                  type="button"
                  className={`pill-btn ${viewMode === "monthly" ? "kor" : ""}`}
                  style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                  onClick={() => setViewMode("monthly")}
                >
                  월별 슈퍼사이클·단가
                </button>
              </div>
            </div>
            <Chart
              option={exportChartOption}
              height={340}
              label="한국 반도체 수출 구조와 1인당 GNI 추이"
            />
          </div>

          <div className="chart-panel">
            <div className="chart-head">
              <h4 className="chart-title">
                ② 반도체 호황이 더한 576조 원, 어디로 가나 (2026년 초과 부가가치 사용처)
              </h4>
              <span className="chart-unit">자료: 한국은행 BOK 이슈노트 제2026-31호 (그림 25)</span>
            </div>
            <Chart
              option={allocationOption}
              height={340}
              label="한국은행 BOK 이슈노트 반도체발 초과 부가가치 576조 원 사용처"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   6. 성장 공식 | THE FORMULA
   ============================================================================ */
function FormulaSection({ data }: { data: RoadTo50kDataset }) {
  const [countryIso, setCountryIso] = useState<string>("KOR");
  const country = data.formula.countries[countryIso] || data.formula.countries["KOR"];

  const [startYear, setStartYear] = useState<number>(2014);
  const [endYear, setEndYear] = useState<number>(2025);

  const handleCountryChange = (newIso: string) => {
    const c = data.formula.countries[newIso];
    if (!c) return;
    setCountryIso(newIso);
    const yrs = c.available_years;
    const defaultStart = yrs.includes(2014) ? 2014 : yrs[Math.max(0, yrs.length - 12)];
    const defaultEnd = yrs[yrs.length - 1];
    setStartYear(defaultStart);
    setEndYear(defaultEnd);
  };

  const quickPeriods = [
    { label: "3만 달러 이후 (2014→2025)", s: 2014, e: 2025 },
    { label: "최근 5년 (2020→2025)", s: 2020, e: 2025 },
    { label: "고점 이후 (2021→2025)", s: 2021, e: 2025 },
    { label: "2만→3만 달러 (2005→2014)", s: 2005, e: 2014 },
    { label: "1만→2만 달러 (1994→2005)", s: 1994, e: 2005 },
    { label: "장기 전체 (1980→2025)", s: 1980, e: 2025 },
  ];

  const validStart = country.series[String(startYear)] ? startYear : country.min_year;
  const validEnd =
    country.series[String(endYear)] && endYear > validStart ? endYear : country.max_year;

  const decomp = useMemo(() => {
    const r0 = country.series[String(validStart)];
    const r1 = country.series[String(validEnd)];
    return decomposeGniChange(r0, r1);
  }, [country, validStart, validEnd]);

  const waterfallOption = useMemo(() => {
    const shortLabels: Record<string, string> = {
      real_gdp: "실질\n성장",
      deflator: "물가\n(디플)",
      nfi: "본원\n소득",
      pop: "인구\n변화",
      fx: "환율\n변화",
    };
    const categories = [
      `${decomp.start_year}\nGNI`,
      ...decomp.factors.map((f) => shortLabels[f.key] || f.label_ko),
      `${decomp.end_year}\nGNI`,
    ];

    const baseData: number[] = [];
    const posData: (number | string)[] = [];
    const negData: (number | string)[] = [];
    const totalData: (number | string)[] = [];

    baseData.push(0);
    posData.push("-");
    negData.push("-");
    totalData.push(Number(decomp.start_gni_pc.toFixed(0)));

    let running = decomp.start_gni_pc;
    for (const f of decomp.factors) {
      const val = f.usd_change;
      if (val >= 0) {
        baseData.push(Number(running.toFixed(0)));
        posData.push(Number(val.toFixed(0)));
        negData.push("-");
        totalData.push("-");
      } else {
        baseData.push(Number((running + val).toFixed(0)));
        posData.push("-");
        negData.push(Number(Math.abs(val).toFixed(0)));
        totalData.push("-");
      }
      running += val;
    }

    baseData.push(0);
    posData.push("-");
    negData.push("-");
    totalData.push(Number(decomp.end_gni_pc.toFixed(0)));

    return {
      animation: true,
      animationDuration: 750,
      grid: { top: 32, right: 20, bottom: 48, left: 56 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "rgba(255, 255, 255, 0.98)",
        borderColor: PALETTE.ink,
        borderWidth: 1,
        textStyle: { color: PALETTE.ink, fontSize: 13 },
        formatter: (params: any) => {
          const idx = params[0].dataIndex;
          if (idx === 0) {
            return `<b>${decomp.start_year}년 1인당 GNI</b>: ${fmtUsd(decomp.start_gni_pc, 2)}`;
          }
          if (idx === categories.length - 1) {
            return `<b>${decomp.end_year}년 1인당 GNI</b>: ${fmtUsd(decomp.end_gni_pc, 2)}<br/>총 변화량: ${fmtSignedUsd(decomp.actual_diff_usd, 2)} (${fmtPct(decomp.actual_pct_change, 1, true)})`;
          }
          const f = decomp.factors[idx - 1];
          return `<b>${f.label_ko}</b><br/>달러 기여도: <b>${fmtSignedUsd(f.usd_change, 2)}</b><br/>요인 자체 증감률: ${fmtPct(f.log_pct, 1, true)}<br/>(${f.raw_start} → ${f.raw_end})`;
        },
      },
      xAxis: {
        type: "category",
        data: categories,
        axisLine: { lineStyle: { color: PALETTE.ink } },
        axisLabel: {
          fontFamily: "IBM Plex Sans KR",
          fontSize: 11.5,
          fontWeight: 600,
          interval: 0,
          color: PALETTE.ink,
        },
      },
      yAxis: {
        type: "value",
        axisLabel: {
          fontFamily: "IBM Plex Mono",
          fontSize: 11.5,
          color: PALETTE.inkSecondary,
          formatter: (v: number) => `$${(v / 1000).toFixed(0)}k`,
        },
        splitLine: { lineStyle: { color: PALETTE.ruleLight } },
      },
      series: [
        {
          name: "기준",
          type: "bar",
          stack: "waterfall",
          itemStyle: { borderColor: "transparent", color: "transparent" },
          emphasis: { itemStyle: { borderColor: "transparent", color: "transparent" } },
          data: baseData,
        },
        {
          name: "기준·최종 소득",
          type: "bar",
          stack: "waterfall",
          barWidth: "52%",
          barMaxWidth: 44,
          itemStyle: { color: "#143B66" },
          label: {
            show: true,
            position: "top",
            fontFamily: "IBM Plex Mono",
            fontSize: 11.5,
            fontWeight: 700,
            color: PALETTE.ink,
            formatter: (p: any) => (typeof p.value === "number" ? fmtUsd(p.value, 0) : ""),
          },
          data: totalData,
        },
        {
          name: "증가 요인 (+)",
          type: "bar",
          stack: "waterfall",
          barWidth: "52%",
          barMaxWidth: 44,
          itemStyle: { color: "#095439" },
          label: {
            show: true,
            position: "top",
            fontFamily: "IBM Plex Mono",
            fontSize: 11.5,
            fontWeight: 700,
            color: "#095439",
            formatter: (p: any) => (typeof p.value === "number" ? `+$${p.value.toLocaleString()}` : ""),
          },
          data: posData,
        },
        {
          name: "감소 요인 (-)",
          type: "bar",
          stack: "waterfall",
          barWidth: "52%",
          barMaxWidth: 44,
          itemStyle: { color: "#C22525" },
          label: {
            show: true,
            position: "bottom",
            fontFamily: "IBM Plex Mono",
            fontSize: 11.5,
            fontWeight: 700,
            color: "#C22525",
            formatter: (p: any) => (typeof p.value === "number" ? `-$${p.value.toLocaleString()}` : ""),
          },
          data: negData,
        },
      ],
    };
  }, [decomp]);

  const sortedCountries = useMemo(() => {
    return Object.values(data.formula.countries).sort((a, b) => {
      if (a.iso3 === "KOR") return -1;
      if (b.iso3 === "KOR") return 1;
      if (a.is_default_peer !== b.is_default_peer) return a.is_default_peer ? -1 : 1;
      return a.name_ko.localeCompare(b.name_ko, "ko");
    });
  }, [data]);

  return (
    <section className="section-block" id="formula">
      <div className="sec-header">
        <div>
          <div className="sec-title-group">
            <span className="sec-num">03 · THE FORMULA</span>
            <h2 className="sec-title">성장 공식</h2>
          </div>
        </div>
      </div>

      <div className="control-strip">
        <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ fontSize: "0.86rem", fontWeight: 700 }}>
            분석 국가:{" "}
            <select
              className="select-flat"
              value={countryIso}
              onChange={(e) => handleCountryChange(e.target.value)}
            >
              {sortedCountries.map((c) => (
                <option key={c.iso3} value={c.iso3}>
                  {c.name_ko} ({c.iso3}) [{c.min_year}–{c.max_year}]
                </option>
              ))}
            </select>
          </label>

          <label style={{ fontSize: "0.86rem", fontWeight: 700 }}>
            시작 연도:{" "}
            <select
              className="select-flat"
              value={validStart}
              onChange={(e) => {
                const y = Number(e.target.value);
                setStartYear(y);
                if (y >= validEnd) setEndYear(country.max_year);
              }}
            >
              {country.available_years
                .filter((y) => y < country.max_year)
                .map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
            </select>
          </label>

          <label style={{ fontSize: "0.86rem", fontWeight: 700 }}>
            종료 연도:{" "}
            <select
              className="select-flat"
              value={validEnd}
              onChange={(e) => setEndYear(Number(e.target.value))}
            >
              {country.available_years
                .filter((y) => y > validStart)
                .map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
            </select>
          </label>
        </div>

        <div className="country-pills">
          {quickPeriods.map((qp) => {
            const avail =
              country.available_years.includes(qp.s) && country.available_years.includes(qp.e);
            if (!avail) return null;
            const isAct = validStart === qp.s && validEnd === qp.e;
            return (
              <button
                key={qp.label}
                type="button"
                className={`pill-btn ${isAct ? "kor" : ""}`}
                onClick={() => {
                  setStartYear(qp.s);
                  setEndYear(qp.e);
                }}
              >
                {qp.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="chart-panel-highlight">
        <div className="chart-head">
          <h3 className="chart-title">
            {country.name_ko} ({validStart} → {validEnd}) 1인당 GNI 요인별 기여도
          </h3>
          <span className="chart-unit">
            총 변화: {fmtSignedUsd(decomp.actual_diff_usd, 0)} ({fmtPct(decomp.actual_pct_change, 1, true)})
          </span>
        </div>
        <Chart option={waterfallOption} height={400} label="성장 공식 요인 분해 워터폴 차트" />
      </div>

      <div className="table-wrap">
        <table className="ed-table">
          <thead>
            <tr>
              <th>분해 요인</th>
              <th>기초 지표 변화 ({validStart} → {validEnd})</th>
              <th className="num">요인 자체 증감률</th>
              <th className="num">1인당 GNI 달러 기여도</th>
              <th className="num">총 변화량 대비 비중</th>
            </tr>
          </thead>
          <tbody>
            {decomp.factors.map((f) => (
              <tr key={f.key}>
                <td style={{ fontWeight: 700 }}>{f.label_ko}</td>
                <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.82rem", color: "var(--ink-secondary)" }}>
                  {f.raw_start} → {f.raw_end}
                </td>
                <td className="num">{fmtPct(f.log_pct, 2, true)}</td>
                <td
                  className="num"
                  style={{
                    fontWeight: 700,
                    color: f.usd_change >= 0 ? "var(--green)" : "var(--crimson)",
                  }}
                >
                  {fmtSignedUsd(f.usd_change, 2)}
                </td>
                <td className="num">{fmtPct(f.share_of_change_pct, 1, true)}</td>
              </tr>
            ))}
            <tr className="row-kor">
              <td>합계</td>
              <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.82rem" }}>
                {fmtUsd(decomp.start_gni_pc, 2)} → {fmtUsd(decomp.end_gni_pc, 2)}
              </td>
              <td className="num">{fmtPct(decomp.actual_pct_change, 2, true)}</td>
              <td className="num">{fmtSignedUsd(decomp.sum_factors_usd, 2)}</td>
              <td className="num">100.0%</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ============================================================================
   7. 시뮬레이터 | $50K SIMULATOR
   ============================================================================ */
function SimulatorSection({ data }: { data: RoadTo50kDataset }) {
  const sim = data.simulator;
  const baselinePreset = sim.presets.find((p) => p.id === "baseline")!;

  const [activePreset, setActivePreset] = useState<string>("baseline");
  const [params, setParams] = useState<SimulatorParams>(baselinePreset.params);

  const selectPreset = (id: "low" | "baseline" | "high") => {
    const found = sim.presets.find((p) => p.id === id);
    if (!found) return;
    setActivePreset(id);
    setParams({ ...found.params });
  };

  const updateParam = (key: keyof SimulatorParams, val: number) => {
    setActivePreset("custom");
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const baselineOut = useMemo(
    () =>
      runSimulation(
        sim.base_year,
        sim.max_horizon_year,
        sim.base_values.gni_pc_usd,
        sim.base_values.nfi_gdp_share_pct,
        sim.target_gni_pc_usd,
        baselinePreset.params
      ),
    [sim, baselinePreset]
  );

  const hist10yParams: SimulatorParams = useMemo(
    () => ({
      real_growth_pct: sim.historical_benchmarks.recent_10y_2015_2025.real_gdp_growth_pct,
      deflator_pct: sim.historical_benchmarks.recent_10y_2015_2025.deflator_growth_pct,
      pop_growth_pct: sim.historical_benchmarks.recent_10y_2015_2025.pop_growth_pct,
      fx_change_pct: sim.historical_benchmarks.recent_10y_2015_2025.fx_change_pct,
      nfi_share_pct: sim.historical_benchmarks.recent_10y_2015_2025.nfi_gdp_share_pct,
    }),
    [sim]
  );

  const histTrendOut = useMemo(
    () =>
      runSimulation(
        sim.base_year,
        sim.max_horizon_year,
        sim.base_values.gni_pc_usd,
        sim.base_values.nfi_gdp_share_pct,
        sim.target_gni_pc_usd,
        hist10yParams
      ),
    [sim, hist10yParams]
  );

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

  const simChartOption = useMemo(() => {
    const korActuals = data.race.countries["KOR"].series_1980_2025.filter((p) => p.year >= 2010);
    const displayEndYear = 2045;
    const allYears = Array.from({ length: displayEndYear - 2010 + 1 }, (_, i) => 2010 + i);

    const actualMap = new Map(korActuals.map((p) => [p.year, p.gni_pc]));
    const userMap = new Map(userOut.path.map((p) => [p.year, p.gni_pc_usd]));
    const baseMap = new Map(baselineOut.path.map((p) => [p.year, p.gni_pc_usd]));
    const histMap = new Map(histTrendOut.path.map((p) => [p.year, p.gni_pc_usd]));

    return {
      animation: true,
      animationDuration: 600,
      grid: { top: 36, right: 36, bottom: 32, left: 64 },
      legend: {
        top: 0,
        textStyle: { fontFamily: "IBM Plex Sans KR", fontSize: 11.5 },
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(255, 255, 255, 0.98)",
        borderColor: PALETTE.ink,
        borderWidth: 1,
        textStyle: { color: PALETTE.ink, fontSize: 13 },
        valueFormatter: (v: number | null) => (v !== null && v !== undefined ? fmtUsd(v, 0) : "—"),
      },
      xAxis: {
        type: "category",
        data: allYears,
        axisLine: { lineStyle: { color: PALETTE.ink } },
        axisLabel: { fontFamily: "IBM Plex Mono", fontSize: 11.5, color: PALETTE.inkSecondary },
      },
      yAxis: {
        type: "value",
        axisLabel: {
          fontFamily: "IBM Plex Mono",
          fontSize: 11.5,
          color: PALETTE.inkSecondary,
          formatter: (v: number) => `$${v / 1000}k`,
        },
        splitLine: { lineStyle: { color: PALETTE.ruleLight } },
      },
      series: [
        {
          name: "실적 (2010–2025)",
          type: "line",
          smooth: 0.2,
          data: allYears.map((y) => (y <= sim.base_year ? actualMap.get(y) ?? null : null)),
          lineStyle: { width: 3.4, color: "#0D1210" },
          itemStyle: { color: "#0D1210" },
          showSymbol: false,
        },
        {
          name: "사용자 설정 경로",
          type: "line",
          smooth: 0.2,
          data: allYears.map((y) => (y >= sim.base_year ? userMap.get(y) ?? null : null)),
          lineStyle: { width: 4.2, color: "#095439" },
          itemStyle: { color: "#095439" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(9, 84, 57, 0.22)" },
                { offset: 1, color: "rgba(9, 84, 57, 0.01)" },
              ],
            },
          },
          showSymbol: false,
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#0D1210", type: "dashed", width: 1.5 },
            data: [
              {
                yAxis: 50000,
                label: {
                  formatter: "목표 $50,000",
                  position: "insideEndTop",
                  fontFamily: "IBM Plex Mono",
                  fontSize: 11.5,
                  fontWeight: 700,
                },
              },
            ],
          },
        },
        {
          name: "기준 경로 (잠재성장 2.0%·환율 불변)",
          type: "line",
          smooth: 0.2,
          data: allYears.map((y) => (y >= sim.base_year ? baseMap.get(y) ?? null : null)),
          lineStyle: { width: 2.4, type: "dashed", color: "#1D63B8" },
          itemStyle: { color: "#1D63B8" },
          showSymbol: false,
        },
        {
          name: "최근 10년 추세 연장 (2015–2025 실적 평균)",
          type: "line",
          smooth: 0.2,
          data: allYears.map((y) => (y >= sim.base_year ? histMap.get(y) ?? null : null)),
          lineStyle: { width: 2, type: "dotted", color: "#C22525" },
          itemStyle: { color: "#C22525" },
          showSymbol: false,
        },
      ],
    };
  }, [data, sim, userOut, baselineOut, histTrendOut]);

  const h10 = sim.historical_benchmarks.recent_10y_2015_2025;
  const imf = sim.imf_weo_forecast;

  return (
    <section className="section-block" id="simulator">
      <div className="sec-header">
        <div>
          <div className="sec-title-group">
            <span className="sec-num">04 · $50K SIMULATOR</span>
            <h2 className="sec-title">5만 달러 시뮬레이터</h2>
          </div>
        </div>
      </div>

      <div className="sim-layout">
        <div className="sim-controls">
          <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--ink-secondary)", marginBottom: 8 }}>
            시나리오 프리셋 (3종)
          </div>
          <div className="preset-row" role="group" aria-label="시뮬레이터 프리셋">
            {sim.presets.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`preset-btn ${activePreset === p.id ? "active" : ""}`}
                onClick={() => selectPreset(p.id)}
              >
                {p.label_ko}
              </button>
            ))}
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <label htmlFor="sim-real" className="slider-label">
                연평균 실질 경제성장률
              </label>
              <span className="slider-val">{fmtPct(params.real_growth_pct, 1, true)}</span>
            </div>
            <input
              id="sim-real"
              type="range"
              className="slider-input"
              min={-1.0}
              max={5.0}
              step={0.1}
              value={params.real_growth_pct}
              onChange={(e) => updateParam("real_growth_pct", Number(e.target.value))}
            />
            <div className="slider-bench">
              <span>최근 10년: {fmtPct(h10.real_gdp_growth_pct, 1)}</span>
              <span>IMF WEO('26-'31): {fmtPct(imf.avg_real_gdp_growth_pct, 1)}</span>
            </div>
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <label htmlFor="sim-defl" className="slider-label">
                연평균 GNI 디플레이터 상승률
              </label>
              <span className="slider-val">{fmtPct(params.deflator_pct, 1, true)}</span>
            </div>
            <input
              id="sim-defl"
              type="range"
              className="slider-input"
              min={-1.0}
              max={5.0}
              step={0.1}
              value={params.deflator_pct}
              onChange={(e) => updateParam("deflator_pct", Number(e.target.value))}
            />
            <div className="slider-bench">
              <span>최근 10년: {fmtPct(h10.deflator_growth_pct, 1)}</span>
              <span>IMF 물가전망: {fmtPct(imf.avg_cpi_inflation_pct, 1)}</span>
            </div>
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <label htmlFor="sim-pop" className="slider-label">
                연평균 인구증감률
              </label>
              <span className="slider-val">{fmtPct(params.pop_growth_pct, 2, true)}</span>
            </div>
            <input
              id="sim-pop"
              type="range"
              className="slider-input"
              min={-1.0}
              max={0.5}
              step={0.05}
              value={params.pop_growth_pct}
              onChange={(e) => updateParam("pop_growth_pct", Number(e.target.value))}
            />
            <div className="slider-bench">
              <span>최근 10년: {fmtPct(h10.pop_growth_pct, 2, true)}</span>
              <span>장래인구 중위: -0.10%</span>
            </div>
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <label htmlFor="sim-fx" className="slider-label">
                연평균 환율 변동률 (원/달러)
              </label>
              <span className="slider-val">{fmtPct(params.fx_change_pct, 1, true)}</span>
            </div>
            <input
              id="sim-fx"
              type="range"
              className="slider-input"
              min={-4.0}
              max={4.0}
              step={0.1}
              value={params.fx_change_pct}
              onChange={(e) => updateParam("fx_change_pct", Number(e.target.value))}
            />
            <div className="slider-bench">
              <span>(-) 원화 강세 · (+) 원화 약세</span>
              <span>최근 10년: {fmtPct(h10.fx_change_pct, 1, true)}/년</span>
            </div>
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <label htmlFor="sim-nfi" className="slider-label">
                GDP 대비 해외 순수취 본원소득 비중
              </label>
              <span className="slider-val">{fmtPct(params.nfi_share_pct, 1, true)}</span>
            </div>
            <input
              id="sim-nfi"
              type="range"
              className="slider-input"
              min={-1.0}
              max={5.0}
              step={0.1}
              value={params.nfi_share_pct}
              onChange={(e) => updateParam("nfi_share_pct", Number(e.target.value))}
            />
            <div className="slider-bench">
              <span>2025년 실적: +{sim.base_values.nfi_gdp_share_pct}%</span>
              <span>2015년 실적: +0.46%</span>
            </div>
          </div>
        </div>

        <div className="sim-results">
          <div className="sim-result-head">
            <div className="sim-kpi">
              <div className="kpi-label">5만 달러 예상 도달 연도 (사용자 설정)</div>
              <div
                className="kpi-value"
                style={{
                  color: userOut.reached_year ? "var(--green)" : "var(--crimson)",
                }}
              >
                {userOut.reached_year ? `${userOut.reached_year}년` : `2060년 내 미도달`}
              </div>
              <div className="kpi-sub">
                {userOut.years_needed !== null
                  ? `2025년 이후 ${userOut.years_needed}년 소요`
                  : `2060년 예상치 ${fmtUsd(userOut.path[userOut.path.length - 1].gni_pc_usd, 0)}`}
              </div>
            </div>

            <div className="sim-kpi">
              <div className="kpi-label">기준 경로 대비 도달 시점 차이</div>
              <div className="kpi-value" style={{ color: "var(--ink)" }}>
                {userOut.reached_year && baselineOut.reached_year
                  ? userOut.reached_year === baselineOut.reached_year
                    ? "동일 (2033년)"
                    : userOut.reached_year < baselineOut.reached_year
                    ? `${baselineOut.reached_year - userOut.reached_year}년 단축`
                    : `${userOut.reached_year - baselineOut.reached_year}년 지연`
                  : "비교 불가 (미도달)"}
              </div>
              <div className="kpi-sub">
                기준 경로: {baselineOut.reached_year}년 도달 · 최근 10년 추세 연장 시:{" "}
                {histTrendOut.reached_year ? `${histTrendOut.reached_year}년` : "미도달"}
              </div>
            </div>

            <div className="sim-kpi">
              <div className="kpi-label">달러 환산 1인당 GNI 연평균 증가율</div>
              <div
                className="kpi-value"
                style={{
                  color:
                    userOut.implied_nominal_usd_cagr_pct >= 0 ? "var(--green)" : "var(--crimson)",
                }}
              >
                {fmtPct(userOut.implied_nominal_usd_cagr_pct, 2, true)}
              </div>
              <div className="kpi-sub">
                2030년 {fmtUsd(userOut.path.find((p) => p.year === 2030)?.gni_pc_usd, 0)} · 2035년{" "}
                {fmtUsd(userOut.path.find((p) => p.year === 2035)?.gni_pc_usd, 0)}
              </div>
            </div>
          </div>

          <div className="chart-panel-highlight">
            <div className="chart-head">
              <h3 className="chart-title">연도별 1인당 GNI 예상 경로 비교 (2010–2045)</h3>
              <span className="chart-unit">단위: 명목 미 달러($)</span>
            </div>
            <Chart option={simChartOption} height={385} label="시뮬레이터 1인당 GNI 예상 경로" />
          </div>

          <div className="table-wrap" style={{ marginTop: 18 }}>
            <table className="ed-table">
              <thead>
                <tr>
                  <th>경로 구분</th>
                  <th className="num">2025 (실적)</th>
                  <th className="num">2028</th>
                  <th className="num">2030</th>
                  <th className="num">2033</th>
                  <th className="num">2035</th>
                  <th className="num">2040</th>
                  <th className="num">$50,000 도달 연도</th>
                </tr>
              </thead>
              <tbody>
                <tr className="row-kor">
                  <td>사용자 설정 경로</td>
                  {[2025, 2028, 2030, 2033, 2035, 2040].map((yr) => (
                    <td key={yr} className="num">
                      {fmtUsd(userOut.path.find((p) => p.year === yr)?.gni_pc_usd, 0)}
                    </td>
                  ))}
                  <td className="num">
                    {userOut.reached_year ? `${userOut.reached_year}년` : "2060년 내 미도달"}
                  </td>
                </tr>
                <tr>
                  <td>기준 경로 (잠재성장 2.0%)</td>
                  {[2025, 2028, 2030, 2033, 2035, 2040].map((yr) => (
                    <td key={yr} className="num">
                      {fmtUsd(baselineOut.path.find((p) => p.year === yr)?.gni_pc_usd, 0)}
                    </td>
                  ))}
                  <td className="num">
                    {baselineOut.reached_year ? `${baselineOut.reached_year}년` : "2060년 내 미도달"}
                  </td>
                </tr>
                <tr>
                  <td>최근 10년 추세 연장 (2015–2025 평균)</td>
                  {[2025, 2028, 2030, 2033, 2035, 2040].map((yr) => (
                    <td key={yr} className="num">
                      {fmtUsd(histTrendOut.path.find((p) => p.year === yr)?.gni_pc_usd, 0)}
                    </td>
                  ))}
                  <td className="num">
                    {histTrendOut.reached_year ? `${histTrendOut.reached_year}년` : "2060년 내 미도달"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   8. FOOTER (Clean, Minimal Summary + Collapsible Methodology Detail)
   ============================================================================ */
function FooterSection({ data }: { data: RoadTo50kDataset }) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div style={{ fontWeight: 700, color: "var(--ink)", fontSize: "0.88rem" }}>
            ROAD TO $50K · DataBrew ({data.hero.latest_year} World Bank WDI · IMF WEO · K-stat · BOK ECOS)
          </div>
          <div>
            <a
              href="https://raspos.github.io/databrew/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--green)", fontWeight: 700, fontSize: "0.9rem" }}
            >
              ← DataBrew 허브로 이동
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
