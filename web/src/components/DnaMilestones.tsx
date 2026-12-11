import type { ArticleDataset } from "../articleData";
import type { DnaIndicatorMeta } from "../types";

const indicators = ["manufacturing_share", "services_share", "labor_productivity", "rd_share", "exports_share", "net_primary_income", "working_age_pop_growth", "investment_share"];
const label: Record<string, string> = {
  exports_share: "상품·서비스 수출",
  working_age_pop_growth: "15~64세 인구 증감률",
  labor_productivity: "취업자 1인당 실질 GDP",
};
const amount = (v: number, digits: number) => v.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

function codesFor(meta: DnaIndicatorMeta) {
  return meta.wb_code.match(/[A-Z]+(?:\.[A-Z0-9]+)+/g) ?? [];
}

export default function DnaMilestones({ data, iso, name }: { data: ArticleDataset; iso: string; name: string }) {
  const country = data.dna.structures[iso];
  if (!country) return null;
  const { first_30k_year: firstYear, first_50k_year: nextYear } = country;
  const metas = indicators.map((k) => data.dna.indicators_meta.find((m) => m.key === k)).filter((m): m is DnaIndicatorMeta => !!m);
  const rows = metas.map((m) => ({ m, value: country.indicators[m.key] }));
  const structuralRow = rows.find(({ m, value }) => m.key === "manufacturing_share" && value?.first != null && value.latest != null)
    ?? rows.find(({ m, value }) => m.unit === "GDP 대비 %" && value?.first != null && value.latest != null);
  const render = (v: number | null | undefined, meta: DnaIndicatorMeta) => v == null ? "자료 없음" : amount(v, meta.decimals);
  const sourceDates = new Map(metas.flatMap((m) => codesFor(m).map((code) => [code, data.dna.updated[code]] as const)));
  return <section className="dna-milestones" id="dna-milestones" aria-label={name + " 소득 단계별 경제구조"}>
    <span className="econ-figure-time">소득 단계별 경제구조</span>
    <h4>3만 달러를 넘던 해, 무엇이 달랐나</h4>
    {structuralRow && <p className="dna-observation">{firstYear}년 {name}의 {label[structuralRow.m.key] ?? structuralRow.m.name_ko}은 GDP의 {amount(structuralRow.value.first!, 1)}%였다. {structuralRow.value.year}년에는 {amount(structuralRow.value.latest!, 1)}%로, 두 시점의 차이는 {amount(Math.abs(structuralRow.value.latest! - structuralRow.value.first!), 1)}%포인트다.</p>}
    <div className="income-table-wrap" role="region" aria-label={name + " 소득 단계별 구조 표"} tabIndex={0}>
      <table className="shift-table dna-stage-table">
        <caption className="econ-sr">{name}의 3만·5만 달러 최초 도달 연도 및 최근 관측 시점의 경제지표</caption>
        <thead><tr><th scope="col">지표 · 단위</th><th scope="col">3만 달러<small>{firstYear === null ? "미도달" : firstYear + "년"}</small></th><th scope="col">5만 달러<small>{nextYear === null ? "미도달" : nextYear + "년"}</small></th><th scope="col">최근 관측<small>지표별 연도</small></th></tr></thead>
        <tbody>{rows.map(({ m, value }) => <tr key={m.key}><th scope="row">{label[m.key] ?? m.name_ko}<small>{m.key === "labor_productivity" ? "2021년 불변 국제달러(PPP)" : m.key === "working_age_pop_growth" ? "전년 대비 %" : m.unit}</small></th>
          <td>{firstYear === null ? "미도달" : render(value?.first, m)}</td><td>{nextYear === null ? "미도달" : render(value?.next, m)}</td>
          <td>{render(value?.latest, m)}{value?.year != null && <small>{value.year}년</small>}</td></tr>)}</tbody>
      </table>
    </div>
    <p className="econ-source">도달한 해에 해당 지표가 비어 있으면 ‘자료 없음’으로 표시했다. 최근값의 연도는 지표마다 다르다.</p>
    <details className="ed-drawer"><summary>통계의 정의와 원자료</summary>
      <div className="ed-drawer-content"><p>해외 순수취 본원소득은 같은 해 자국통화 명목 GNI에서 명목 GDP를 뺀 값이다. 이를 GDP로 나눠 백분율로 표시했다. 양수이면 국외에서 받은 본원소득이 지급한 금액보다 크다.</p>
      <p>취업자 1인당 GDP는 구매력을 맞춘 2021년 가격으로 생산량을 측정한다. 15~64세 인구 증감률은 연속한 두 해의 인구로 계산한다. 경제활동 참가 여부는 이 인구 지표에서 구분되지 않는다.</p>
      <p>상품·서비스 수출은 수출총액을 GDP로 나눈 비율이다. 중계무역이 많은 경제에서는 100%를 넘을 수 있다. 품목별 집중도는 같은 상품 분류와 분모를 갖춘 국가별 자료가 필요하다.</p>
      <ul>{metas.map((m) => <li key={m.key}>{label[m.key] ?? m.name_ko} · {codesFor(m).map((code, i) => <span key={code}>{i > 0 && " / "}<a href={"https://data.worldbank.org/indicator/" + code}>{code}</a> ({sourceDates.get(code)})</span>)}</li>)}</ul><p>자료 · 세계은행 WDI. 괄호 안 날짜는 수집 당시 WDI 갱신일.</p>
      </div>
    </details>
  </section>;
}
