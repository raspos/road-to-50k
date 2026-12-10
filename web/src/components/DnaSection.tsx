import { useState } from "react";
import type { ArticleDataset } from "../articleData";

const order = ["KOR", "IRL", "SGP", "CHE", "DNK", "NLD", "JPN"];

export default function DnaSection({ data }: { data: ArticleDataset }) {
  const [selected, setSelected] = useState("KOR");
  const exhibition = data.dna.exhibition;
  if (!exhibition) return null;
  const countries = order.map(iso => exhibition.countries[iso]).filter(Boolean);
  const country = exhibition.countries[selected] ?? countries[0];
  if (!country) return null;
  const shift = country.structure_shift;
  const largest = Math.max(...countries.flatMap(c => c.sector_chart.bars.map(b => b.value)));
  const scale = Math.max(10, Math.ceil(largest / 10) * 10);
  return <section id="dna" className="ed-section" aria-labelledby="dna-heading">
    <header className="ed-sec-head"><div><span className="ed-sec-kicker">03 · GROWTH DNA</span>
      <h2 className="ed-sec-title" id="dna-heading">부유한 나라들의 성장 DNA</h2>
      <p className="section-question">각국은 어떤 산업으로 소득을 높였을까?</p>
    </div><span className="ed-sec-unit">7개국 산업 구조 비교</span></header>
    <div className="country-switch" role="group" aria-label="산업 구조를 비교할 국가">
      {countries.map(c => <button key={c.iso3} type="button" onClick={() => setSelected(c.iso3)} aria-pressed={c.iso3 === country.iso3} aria-controls="country-profile">{c.name_ko}</button>)}
    </div>
    <article id="country-profile" aria-label={country.name_ko + "의 산업 구조"}>
      <div className="profile-intro">
        <div className="profile-copy"><p className="ed-sec-kicker">{country.iso3} <span>/</span> {country.name_ko}</p>
          <h3>{country.epithet_ko}</h3><p className="profile-hed">{country.headline_ko}</p>
          <p className="profile-note">{country.gni_vs_gdp_note}</p>
        </div>
        <figure className="profile-photo"><img loading="lazy" decoding="async" width="800" height="480" src={country.photo} alt={country.name_ko + " 산업·도시 전경"} /></figure>
      </div>
      <div className="profile-grid">
        <section className="industry-report"><h4>3대 핵심 산업과 대표 기업</h4>
          <ol>{country.core_industries.map(ind => <li key={ind.name}><h5>{ind.name}</h5><p className="industry-value">{ind.metric_label}</p><p>대표 기업 · {ind.companies}</p></li>)}</ol>
          <aside className="korea-lesson"><h4>한국이 참고할 성장 전략</h4><p>{country.korea_lesson}</p></aside>
        </section>
        <section className="sector-report"><h4>{country.sector_chart.title}</h4>
          <p className="data-unit">{country.sector_chart.unit}</p>
          <div className="sector-scale" aria-hidden="true"><span>0%</span><span>{scale}%</span></div>
          <ul className="sector-bars">{country.sector_chart.bars.map(b => <li key={b.label}>
            <div><span>{b.label}</span><strong>{b.value.toFixed(1)}%</strong></div>
            <div className="sector-track" aria-hidden="true"><i className={b.highlight ? "highlight" : ""} style={{ width: `${b.value / scale * 100}%` }} /></div>
          </li>)}</ul>
          <table className="shift-table"><caption>{shift.title}<small>{shift.unit}</small></caption>
            <thead><tr><th scope="col">구조 지표</th><th scope="col">{shift.past_year}</th><th scope="col">{shift.curr_year}</th><th scope="col">변화폭</th></tr></thead>
            <tbody>{shift.items.map(item => {
              const diff = item.curr - item.past;
              return <tr key={item.label}><th scope="row">{item.label}</th><td>{item.past.toFixed(1)}%</td><td>{item.curr.toFixed(1)}%</td><td className={diff < 0 ? "negative" : ""}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}%p</td></tr>;
            })}</tbody>
          </table>
        </section>
      </div>
      <details className="ed-drawer"><summary>산업 비교의 출처와 기준</summary><div className="ed-drawer-content"><p>{exhibition.methodology_note}</p><p>{exhibition.source}</p></div></details>
    </article>
    <a className="continue-link" href="#formula">다음 장 <span>성장 공식 →</span></a>
  </section>;
}
