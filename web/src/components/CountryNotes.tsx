import { useState } from "react";
import type { ArticleDataset } from "../articleData";
import { decomposeGniChange, fmtNum, fmtPct, fmtSignedUsd, fmtUsd } from "../math";

type Props = { data: ArticleDataset };
const cso = "https://www.cso.ie/en/releasesandpublications/ep/p-ana/annualnationalaccounts2025/gniandde-globalisedresults/";

export function CountryNotes({data}: Props) {
  const [from, changeYear] = useState(2001);
  const swiss = data.formula.countries.CHE.series;
  const breakdown = decomposeGniChange(swiss[String(from)], swiss["2003"]);
  const currency = breakdown?.factors.find(f => f.key === "fx");
  const reached = data.default_peers.map(k=>data.race.countries[k])
    .filter(c=>c.iso3!=="KOR" && c.first_reached.k50!=null)
    .sort((a,b)=>a.first_reached.k50! - b.first_reached.k50!);
  const exited = reached.filter(c=>c.first_drop_year!==null);
  const years = (cc:string,y:number)=>data.race.countries[cc].series_1980_2025.find(d=>d.year===y)!.gni_pc;
  const rows = reached.map(c=>{
    const first = c.first_reached.k50!;
    const next = c.series_1980_2025.filter(d=>d.year>first && d.year<=first+10);
    return {c, first, last:next.length===10?next[9]:null, low:next.find(d=>d.gni_pc<50000)};
  });
  return <div className="film-notes" id="paths">
    <h3>한 번 넘은 뒤에도 지켰을까</h3>
    <p>한국을 뺀 13개국 가운데 2025년까지 프랑스와 이탈리아는 5만 달러에 닿지 못했다. 나머지 {reached.length}개국 중 {exited.length}개국은 한 번 이상 다시 내려왔다.</p>
    <details className="ed-drawer">
      <summary>11개국의 전체 기록과 9개국의 첫 10년</summary>
      <div className="film-method">
        <p>첫 진입 다음 해부터 10개 연도 모두 관측된 9개국만 본편의 10년 비교에 썼다. 첫 이탈은 진입 이후 2025년까지 처음 선을 밑돈 해다. 독일과 영국은 관측 기간이 짧아 10년 비교에서 제외했다.</p>
        <div className="film-table"><table>
          <caption>1인당 명목 GNI 5만 달러 기준 · 세계은행 WDI, 1970~2025년</caption>
          <thead><tr><th scope="col">나라</th><th scope="col">첫 진입</th><th scope="col">첫 이탈</th><th scope="col">10년 뒤</th><th scope="col">내내 유지</th></tr></thead>
          <tbody>{rows.map(({c,first,last,low})=><tr key={c.iso3}>
            <th scope="row"><a href={"?country="+c.iso3+"&from="+first+"&to="+(last?.year??2025)+"#formula"}>{c.name_ko}</a></th>
            <td>{first}</td><td>{c.first_drop_year??"없음"}</td>
            <td>{last?<>{fmtUsd(last.gni_pc)}<small>{last.year}년</small></>:"―"}</td>
            <td>{!last?"미관측":low?"이탈":"유지"}</td>
          </tr>)}</tbody>
        </table></div>
        <p>2006년 처음 선을 넘은 덴마크라면 2007~2016년이 비교 기간이다. 국가명을 누르면 두 시점의 소득 차이를 다섯 요인으로 나눠 볼 수 있다.</p>
        <div className="film-source-links"><a href="./edition/cohort.md">비교국 선정 기준</a><a href="./edition/paths.csv" download>연도별 전체 기록 CSV</a><a href="./edition/retention.md">10년간의 경로</a></div>
      </div>
    </details>
    <details className="ed-drawer">
      <summary>덴마크와 네덜란드 · 더 크게 하락하고도 지킨 이유</summary>
      <div className="film-method">
        <p>두 나라 모두 2015년에 1인당 달러 소득이 줄었다. 덴마크의 하락률이 더 컸지만 전년 소득이 이미 5만 달러를 훌쩍 넘었다. 출발점부터 여유가 달랐다.</p>
        <div className="film-table"><table>
          <caption>1인당 명목 GNI · 당해 미국 달러</caption>
          <thead><tr><th scope="col">나라</th><th scope="col">2014년</th><th scope="col">여유</th><th scope="col">하락률</th><th scope="col">2015년</th></tr></thead>
          <tbody>{["DNK","NLD"].map(k=>{
            const a = years(k,2014), b = years(k,2015);
            return <tr key={k}><th scope="row">{data.race.countries[k].name_ko}</th><td>{fmtNum(a)}</td>
              <td>{fmtNum(a-50000)}</td><td>{fmtPct(100*(1-b/a),2)}</td><td className={b<50000?"film-loss":""}>{fmtNum(b)}</td></tr>;
          })}</tbody>
        </table></div>
        <p>여유는 2014년 금액에서 5만 달러를 뺀 값이다. 분모를 2014년 금액으로 놓으면 기준선에 닿기까지 떨어질 수 있는 폭은 덴마크 {fmtPct(100*(1-50000/years("DNK",2014)),2)}, 네덜란드 {fmtPct(100*(1-50000/years("NLD",2014)),2)}다.</p>
      </div>
    </details>
    <details className="ed-drawer">
      <summary>아일랜드 · 다국적기업과 수정 국민총소득</summary>
      <div className="film-method">
        <p>2015년 아일랜드의 실질 GDP는 24.65% 늘었다. 같은 해 명목 1인당 GDP는 64,213달러, 1인당 GNI는 {fmtNum(years("IRL",2015))}달러였다. 다국적기업의 지식재산 이전과 위탁생산으로 국내 생산 통계가 크게 뛰었다. 가계가 그만큼 더 벌었다는 뜻은 아니다.</p>
        <p>GDP에 해외에서 받은 임금·배당·이자 등을 더하고 비거주자에게 지급한 본원소득을 빼면 GNI가 된다. 아일랜드 통계청은 여기서 본사를 옮긴 기업의 소득과 지식재산·항공기 임대 관련 감가상각 등도 조정해 수정 국민총소득(GNI*)을 따로 낸다.</p>
        <p>2025년 GNI*는 3,339억 7,100만 유로다. 국가 전체의 경상가격 총액이므로 국가 간 1인당 달러 비교에는 넣지 않았다.</p>
        <div className="film-source-links"><a href={cso}>아일랜드 통계청 GNI*</a><a href="./edition/ireland.md">수정 항목과 계산 과정</a><a href="?country=IRL&amp;from=2014&amp;to=2015#formula">2014~2015년 기여액</a></div>
      </div>
    </details>
    <details className="ed-drawer">
      <summary>스위스 · 비교 시작점을 바꾸면 달라지는 환산 비중</summary>
      <div className="film-method">
        <p>1997년 5만 달러 아래로 내려간 스위스는 2003년 복귀했다. 비교하는 첫해를 바꿔가며 같은 2003년에 도착하는 경로를 살펴보자.</p>
        <div className="income-quick-years" role="group" aria-label="스위스 비교 시작 연도">{[1997,1998,1999,2000,2001,2002].map(y=><button key={y} type="button" aria-pressed={from===y} onClick={()=>changeYear(y)}>{y}년</button>)}</div>
        {breakdown && currency && <p aria-live="polite">{from}~2003년 1인당 명목 GNI 증가액 {fmtUsd(breakdown.actual_diff_usd,2)} 중 환산 기여액은 <strong>{fmtSignedUsd(currency.usd_change,2)} ({fmtPct(currency.share_of_change_pct,1)})</strong>다.</p>}
        <p>실질 GDP, GDP 디플레이터, GNI와 GDP의 비율, 인구, 통화 환산의 변화를 로그평균 방식으로 나눈 회계상 금액이다. 정책 효과나 인과관계로 해석할 수 없다.</p>
        <div className="film-source-links"><a href={"?country=CHE&from="+from+"&to=2003#formula"}>다섯 항목의 계산과 원자료</a><a href="./edition/verification.md">계산식과 검증</a></div>
      </div>
    </details>
  </div>;
}
