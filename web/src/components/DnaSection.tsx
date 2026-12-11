import { useState } from "react";
import type { ArticleDataset } from "../articleData";
import { fmtUsd } from "../math";
import DnaMilestones from "./DnaMilestones";
import "./income-analysis.css";

const order = ["KOR", "IRL", "SGP", "CHE", "DNK", "NLD", "JPN"];
const crossKeys = ["manufacturing_share", "services_share", "exports_share", "rd_share", "investment_share"];

export default function DnaSection({ data }: { data: ArticleDataset }) {
  const [selected, setSelected] = useState("KOR");
  const exhibition = data.dna.exhibition;
  if (!exhibition) return null;
  const countries = order.map(iso => exhibition.countries[iso]).filter(Boolean);
  const country = exhibition.countries[selected] ?? countries[0];
  if (!country) return null;
  const structure = data.dna.structures[country.iso3];
  const income = data.race.countries[country.iso3];
  const chartRows = (iso: string) => crossKeys.flatMap(key => {
    const meta = data.dna.indicators_meta.find(m => m.key === key);
    const row = data.dna.structures[iso]?.indicators[key];
    if (row?.latest == null || !meta) return [];
    return [{ label: key === "exports_share" ? "상품·서비스 수출" : meta.name_ko, value: row.latest, year: row.year }];
  });
  const scale = Math.max(10, Math.ceil(Math.max(...countries.flatMap(c => chartRows(c.iso3).map(r => r.value))) / 10) * 10);
  const net = structure?.indicators.net_primary_income;
  return <section id="dna" className="ed-section" aria-labelledby="dna-heading">
    <header className="ed-sec-head"><div><span className="ed-sec-kicker">03 · GROWTH DNA</span>
      <h2 className="ed-sec-title" id="dna-heading">부유한 나라들의 성장 DNA</h2>
      <p className="section-question">국민소득이 3만 달러에서 5만 달러로 가는 동안 산업과 인구는 어떻게 달라졌을까?</p>
    </div><span className="ed-sec-unit">{countries.length}개국 산업 구조 비교</span></header>
    <div className="country-switch" role="group" aria-label="산업 구조를 비교할 국가">
      {countries.map(c => <button key={c.iso3} type="button" onClick={() => setSelected(c.iso3)} aria-pressed={c.iso3 === country.iso3} aria-controls="country-profile">{c.name_ko}</button>)}
    </div>
    <article id="country-profile" aria-label={country.name_ko + "의 산업 구조"}>
      <div className="profile-intro">
        <div className="profile-copy"><p className="ed-sec-kicker">{country.iso3} <span>/</span> {country.name_ko}</p>
          <h3>{country.epithet_ko}</h3><p className="profile-hed">{income.latest_year}년 1인당 명목 국민소득 {fmtUsd(income.latest_gni_pc)}</p>
          {structure && <p className="profile-note">{structure.first_30k_year}년에 3만 달러를 처음 넘었다. {structure.first_50k_year === null ? income.latest_year + "년까지 5만 달러 도달 기록은 없다." : structure.first_50k_year + "년에 처음 5만 달러 이상을 기록했다."}</p>}
        </div>
        <figure className="profile-photo"><img loading="lazy" decoding="async" width="800" height="480" src={country.photo} alt={country.name_ko + " 산업·도시 전경"} /></figure>
      </div>
      <DnaMilestones data={data} iso={country.iso3} name={country.name_ko} />
      <div className="profile-grid">
        <section className="industry-report"><h4>주요 산업과 대표 기업</h4>
          <ol>{country.core_industries.map(ind => <li key={ind.name}><h5>{ind.name}</h5><p>대표 기업 · {ind.companies}</p></li>)}</ol>
          {net?.latest != null && <aside className="korea-lesson"><h4>생산과 소득 사이</h4><p>{net.year}년 {country.name_ko}의 해외 순수취 본원소득은 GDP의 {net.latest.toFixed(2)}%였다. {net.latest < 0 ? "국외 지급액이 수취액보다 많아 국내 생산액(GDP)이 국민총소득(GNI)보다 컸다." : net.latest > 0 ? "국외 수취액이 지급액보다 많아 국민총소득(GNI)이 국내 생산액(GDP)보다 컸다." : "해외 수취·지급 차이가 표시 단위에서 0이었다."}</p></aside>}
        </section>
        <section className="sector-report"><h4>GDP와 견준 산업·수출 규모</h4>
          <p className="data-unit">각 지표의 최근 관측값 · GDP 대비 % · 모든 국가에 같은 눈금</p>
          <div className="sector-scale" aria-hidden="true"><span>0%</span><span>{scale}%</span></div>
          <ul className="sector-bars">{chartRows(country.iso3).map(b => <li key={b.label}>
            <div><span>{b.label} · {b.year}년</span><strong>{b.value.toFixed(1)}%</strong></div>
            <div className="sector-track" aria-hidden="true"><i className={country.iso3 === "KOR" ? "highlight" : ""} style={{ width: b.value / scale * 100 + "%" }} /></div>
          </li>)}</ul>
          <p className="econ-source">제조업·서비스업은 국내 부가가치, 수출은 상품·서비스의 총거래액이다. 각 막대는 별개의 비율이다.</p>
        </section>
      </div>
    </article>
    <a className="continue-link" href="#formula">다음 장 <span>성장 공식 →</span></a>
  </section>;
}
