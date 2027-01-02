import type { ArticleDataset } from "../articleData";
import { decomposeGniChange, fmtNum, fmtSignedUsd, fmtUsd } from "../math";
import "./closing.css";

type Props = { data: ArticleDataset };
const wb = "https://data.worldbank.org/indicator/";
const survey = "https://www.oecd.org/en/publications/oecd-economic-surveys-korea-2024_c243e16a-en.html";
const definitions = {
  ppp: ["구매력 기준 국민소득", "당해 국제달러 / 명", "각국에서 같은 상품과 서비스를 사는 데 드는 비용을 반영한다."],
  real: ["실질 국민소득", "불변 미국 달러 / 명", "기준년 가격으로 평가한 소득이다. 국내 물가 변화를 걷어낸 시간 비교에 쓴다."],
  productivity: ["취업자 1인당 생산성", "불변 PPP 달러 / 취업자", "한 사람이 취업해 창출하는 평균 GDP다. 근로시간과 가구원 수는 조정하지 않는다."],
  gini: ["지니계수", "지수 · 0–100", "조사에 나타난 분배의 불균등 정도다. 0에 가까울수록 균등하다."],
} as const;

export function IllusionSection({ data }: Props) {
  const korea = data.race.countries.KOR;
  const living = data.living_standards;
  const nominal = korea.series_1980_2025;
  const from = korea.first_reached.k30;
  const observations = new Map(living.real.series.map(row => [row.year, row.value]));
  const common = nominal.filter(row => observations.has(row.year));
  const start = common.find(row => row.year === from);
  const last = common.at(-1);
  const hh = data.household_income;
  const hhLast = hh?.observations.at(-1);
  return <section id="illusion" className="ed-section" aria-labelledby="illusion-heading">
    <header className="closing-header"><span className="ed-sec-kicker">06 / LIVING STANDARDS</span>
      <h2 id="illusion-heading">5만 달러의 착시</h2><p>국민소득 5만 달러는 누구의 소득일까.</p></header>
    <div className="closing-spread"><div className="closing-prose">
      <h3>나라의 평균과 가계의 지갑</h3>
      <p>원화 소득이 그대로여도 원화 가치가 오르면 달러로 표시한 소득은 커진다. 같은 국민총소득을 더 적은 인구로 나눠도 1인당 수치는 높아진다. 어느 쪽도 그 자체로 한 가구의 장보기 예산을 늘려 주지는 않는다.</p>
      <p>국민총소득에는 기업과 정부에 귀속되는 소득도 들어간다. 배당이나 이자로 들어온 해외소득이 가계 소비로 이어지는 과정을 보려면 세금과 이전을 거친 가계소득과 물가를 함께 살펴야 한다. 또 평균이 같아도 소득이 누구에게 돌아갔는지는 다를 수 있다.</p>
    </div>
    {start && last && last.year > start.year && <figure className="closing-pull"><figcaption>{start.year}–{last.year}년 · 같은 두 해를 비교하면</figcaption>
      <dl><div><dt>시장환율 기준 명목 GNI 증가율</dt><dd>{fmtNum((last.gni_pc / start.gni_pc - 1) * 100, 1)}%</dd></div>
      <div><dt>불변가격 실질 GNI 증가율</dt><dd>{fmtNum((observations.get(last.year)! / observations.get(start.year)! - 1) * 100, 1)}%</dd></div></dl>
      <p>두 값 모두 한국의 1인당 누적 변화다. 가격과 환산 기준이 달라 이 차이만으로 가계 구매력의 변화를 계산할 수 없다.</p></figure>}
    </div>
    <div className="film-notes film-households">
      <h3>가계가 소비하거나 저축할 수 있는 몫</h3>
      <p>2025년 한국은행 국민계정에서 가계와 가계에 봉사하는 비영리단체가 세금과 사회보험료를 내고 연금 등 이전소득을 받은 뒤 처분할 수 있는 소득을 인구로 나눴다. 이 지표가 1인당 가계총처분가능소득(PGDI)이다.</p>
      <div className="film-table"><table>
        <caption>한국은행 국민계정 · 1인당 명목 금액, 2025년 잠정</caption>
        <thead><tr><th scope="col">지표</th><th scope="col">2024년</th><th scope="col">2025년</th><th scope="col">증가율</th></tr></thead>
        <tbody><tr><th scope="row">GNI</th><td>5,027.2만 원</td><td>5,257만 원</td><td>4.6%</td></tr>
          <tr><th scope="row">PGDI</th><td>2,803만 원</td><td>2,917.7만 원</td><td>4.1%</td></tr></tbody>
      </table></div>
      <p>두 금액의 차이는 개인이 낸 세금이 아니다. 기업과 정부를 포함하는 범위와 소득을 집계하는 단계가 다르다. 어느 쪽도 물가를 반영한 실질 구매력이나 개인 연봉을 뜻하지 않는다.</p>
      <div className="film-source-links"><a href="https://www.bok.or.kr/portal/bbs/B0000501/view.do?menuNo=200690&amp;nttId=10098382">한국은행 국민계정</a><a href="https://www.index.go.kr/unity/potal/eNara/sub/showStblGams3.do?freq=Y&amp;idx_cd=F0134&amp;period=N&amp;stts_cd=F013401">국가지표체계 원표</a></div>
    </div>
    <div className="living-ledger"><h3>질문에 따라 달라지는 한국의 소득 지표</h3>
      <dl><div><dt>시장환율 기준 명목 국민소득</dt><dd><b>{fmtUsd(korea.latest_gni_pc)}</b> / 명 · {korea.latest_year}년</dd>
        <dd>당해 미국 달러. 국민총소득을 총인구로 나눈 이 특집의 기준 지표다. <a href={wb+"NY.GNP.MKTP.CD?locations=KR"}>WDI · NY.GNP.MKTP.CD</a> / <a href={wb+"SP.POP.TOTL?locations=KR"}>SP.POP.TOTL</a></dd></div>
      {(Object.keys(definitions) as (keyof typeof definitions)[]).map(key => {
        const series = living[key], point = series.series.at(-1);
        if (!point) return null;
        const [name, unit, note] = definitions[key];
        const base = series.definition.match(/constant (\d{4})/i)?.[1];
        return <div key={key}><dt>{name}</dt><dd><b>{fmtNum(point.value,key === "gini" ? 1 : 0)}</b> {base ? base+"년 " : ""}{unit} · {point.year}년</dd>
          <dd>{note} <a href={wb+series.code+"?locations=KR"}>WDI · {series.code}</a><small>원자료 갱신 {series.updated}</small></dd></div>;
      })}
      <div><dt>{hh?.indicator_ko ?? "실질 가계처분가능소득"}</dt>{hh && hhLast ? <><dd><b>{fmtNum(hhLast.value, 2)}</b> {hh.unit_ko} · {hhLast.period}{hhLast.status === "E" ? "년 (OECD 추정치)" : "년"}</dd>
        <dd>{hh.definition_ko} <a href={hh.source_url}>{hh.source} · {hh.series_id}</a><small>자료 수집 {hh.fetched_at.slice(0,10)}</small></dd></> :
        <dd>검증된 한국 관측값을 확보하지 못해 수치 비교에서 제외했다.</dd>}</div>
      </dl></div>
    <a className="closing-next" href="#epilogue">대한민국의 다음 성장 공식 ↓</a>
  </section>;
}

export function EpilogueSection({ data }: Props) {
  const korea = data.race.countries.KOR, formula = data.formula.countries.KOR;
  const from = korea.first_reached.k30, end = formula.max_year;
  const start = from != null ? formula.series[String(from)] : undefined;
  const result = start && end > start.year ? decomposeGniChange(start, formula.series[String(end)]) : null;
  const effect = (key: string) => fmtSignedUsd(result?.factors.find(f => f.key === key)?.usd_change);
  return <section id="epilogue" className="ed-section epilogue" aria-labelledby="epilogue-heading">
    <header className="closing-header"><span className="ed-sec-kicker">07 / EPILOGUE</span><h2 id="epilogue-heading">대한민국의 다음 성장 공식</h2>
      <p>달러 소득의 문턱을 넘은 뒤에도 남는 질문이 있다.</p></header>
    <div className="epilogue-body"><h3>달러로 번 성장, 원화로 만든 성장</h3>
      {result && <p>한국이 처음 3만 달러에 닿은 {from}년부터 {end}년까지, 1인당 달러 소득의 순변화는 {fmtSignedUsd(result.actual_diff_usd)}다. 실질 GDP의 회계적 기여는 {effect("real_gdp")}, 환율 환산의 기여는 {effect("fx")}였다. 달러 소득의 속도만 보면 국내에서 실제로 생산한 양의 변화를 놓치게 된다. <a href={`?country=KOR&from=${from}&to=${end}#formula`}>같은 기간의 다섯 기여액</a></p>}
      <p>원화 강세는 달러 환산액을 끌어올리지만 수출기업의 가격 경쟁력과 수입 원가에는 서로 다른 영향을 준다. 같은 성장률을 두고 환율 가정만 바꿔 보면 목표 도달 연도가 왜 경기 전망과 다른 질문인지 드러난다. <a href="#simulator">조건을 바꿔 계산하기</a></p>
      <h3>반도체 수출 다음에 볼 숫자</h3>
      <p>AI용 반도체가 더 팔렸을 때 수출 통계에 먼저 잡히는 것은 판매액이다. 국내에 남은 부가가치, 고용과 임금, 배당으로 이어지는 몫은 각각 다른 장부에 적힌다. 다음 성장동력을 가늠하려면 공장 밖의 생산성도 살펴야 한다. OECD는 한국의 서비스업과 중소기업에서 나타나는 낮은 생산성을 기업 간 생산성 격차의 주요 배경으로 지목했다. <a href="#dna-milestones">소득 단계별 산업구조</a> · <a href={survey}>OECD 한국경제보고서</a></p>
      <h3>해외에서 번 소득은 어디로 가나</h3>
      <p>해외 투자에서 받은 이자와 배당은 국외에 지급한 소득을 빼고 국민소득에 반영된다.{result && ` 같은 기간 해외 순수취 본원소득 비율 변화의 1인당 기여액은 ${effect("nfi")}였다.`} 기업이 이를 재투자할 때와 가계에 배당할 때 국민소득에 잡힌 금액은 같아도 당장 가계가 쓸 수 있는 돈은 다르다. <a href="#illusion">소득 지표의 차이</a></p>
      <h3>사람 수와 일할 수 있는 시간</h3>
      <p>인구가 줄면 같은 소득을 나누는 분모가 작아진다. 동시에 일할 사람도 줄어들 수 있다. OECD가 한국의 고령화를 노동공급 문제로 다루는 까닭이다. 5만 달러에 닿는 해를 확인한 뒤에는 한 사람이 일해 만드는 가치와 그 성과가 가계에 돌아가는 경로를 함께 물어야 한다. <a href={survey}>OECD의 고령화·노동공급 분석</a></p>
    </div></section>;
}
