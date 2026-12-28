import type { PathData } from "./model";
import { groups } from "./CountryPicker";

const definitions = {
  A:"이탈한 적이 없고 최근 관측값이 6만 달러 이상",
  B:"최근 5만 달러 이상이며 이탈이 3회 이상이거나, 이탈 없이 최근 6만 달러 미만",
  C:"최근 관측값이 5만 달러 미만",
  D:"한두 번 이탈한 뒤 최근 5만 달러 이상",
  short:"진입부터 마지막 관측까지 5년 미만",
  gap:"진입 이후 시계열에 공백이 있음",
  below:"유효한 관측 중 5만 달러 이상이 없음",
  missing:"전 기간에 걸쳐 유효한 관측이 없음",
};

export default function Method({meta}: {meta: PathData["meta"]}) {
  return <>
    <h1>숫자를 읽는 법</h1>
    <p className="lab-lead">{meta.startYear}–{meta.endYear}년 세계은행 세계개발지표(WDI) · 원자료 갱신 {meta.gni.last_updated} · 수집 {meta.gni.collected_at.slice(0,10)}</p>
    <div className="lab-layout lab-method">
      <div>
        <h2>소득의 기준</h2>
        <p>1인당 명목 국민총소득(GNI)은 달러로 환산한 명목 GNI를 총인구로 나눈 값입니다. 세계은행의 당해 연도 미 달러 기준을 썼습니다. 일부 경제권에는 대체 환산율이 적용될 수 있습니다.</p>
        <p>물가나 구매력 차이를 보정하지 않았습니다. 세계은행 아틀라스 방식의 GNI와 기준이 다릅니다. 달러 소득의 하락만으로 실질 경기나 가계 생활 수준을 판단할 수 없습니다.</p>
        <h2>무엇을 관측했나</h2>
        <p>국가·경제권 {meta.total}곳에 종속 지역과 소규모 경제권이 포함됩니다. 이 중 {meta.observed}곳에서 소득을 관측했습니다. 결측값은 0으로 바꾸거나 보간하지 않았습니다.</p>
        <p>진입은 5만 달러 이상인 첫 관측입니다. 3만에서 5만 달러까지는 두 첫 관측 연도의 차이를 구했습니다. 출발 시점을 특정할 수 없거나 중간에 자료가 비면 소요 기간을 생략했습니다.</p>
        <p>연속된 두 해에 5만 달러 선을 아래로 통과하면 이탈 1회, 다시 위로 통과하면 재진입 1회로 셉니다. 최대 하락률은 진입 후 각 연도의 직전까지 최고액을 기준으로 이후 하락한 비율 중 가장 큰 값입니다.</p>
        <h2>네 유형과 예외</h2>
        <p>미관측과 미도달을 구분한 뒤 진입 이후 공백, 관측 기간이 짧은 경우를 먼저 분리했습니다. 연도별 관측 경로에 붙인 편집상의 분류입니다. 지속 성장형도 매년 소득이 오르지는 않습니다.</p>
        <table>
          <thead><tr><th>경로</th><th>기준</th><th>곳</th></tr></thead>
          <tbody>{(Object.keys(definitions) as (keyof typeof definitions)[]).map(k=>
            <tr key={k}><th scope="row">{groups[k]}</th><td>{definitions[k]}</td><td>{meta.counts[k] ?? 0}</td></tr>)}</tbody>
        </table>
      </div>
      <div>
        <h2>기여분과 모의실험</h2>
        <p>성장 분해는 각국의 명목 GNI와 명목·실질 GDP, 인구가 모두 있는 연도부터 가능합니다. 달러 환산율은 자국통화 GNI를 달러 GNI로 나눴습니다. 공식 연평균 환율과 다를 수 있습니다.</p>
        <p>GDP는 회계식의 구성 항목으로 썼습니다. 관측 경로에 IMF 전망이나 시뮬레이션 결과를 섞지 않았습니다. 소득 분해와 시뮬레이션 아래에서 산식을 확인할 수 있습니다.</p>
        <h2>원자료</h2>
        <ul>
          <li><a href={meta.gni.url}>명목 GNI · 당해 미 달러</a></li>
          <li><a href={meta.population.url}>총인구</a></li>
          <li><a href="https://data.worldbank.org/indicator/NY.GNP.MKTP.CN">명목 GNI · 자국통화</a></li>
          <li><a href="https://data.worldbank.org/indicator/NY.GDP.MKTP.CN">명목 GDP · 자국통화</a></li>
          <li><a href="https://data.worldbank.org/indicator/NY.GDP.MKTP.KN">실질 GDP · 자국통화</a></li>
        </ul>
        <h2>제작진과 자료</h2>
        <p>기획·제작　databrew<br/>오리지널 음악　Sound로 제작</p>
        <ul>
          <li><a href="./edition/paths.csv" download>경로 분석표 내려받기 (CSV)</a></li>
          <li><a href="./edition/paths.json" download>전 국가 시계열 내려받기 (JSON)</a></li>
          <li><a href="./data/road_to_50k_data.json" download>분해·시뮬레이션 데이터 (JSON)</a></li>
          <li><a href="./edition/verification.md">검증 보고서</a></li><li><a href="./edition/retention.md">유지 조건과 기간별 분석</a></li>
          <li><a href="./edition/ireland.md">아일랜드의 재진입과 가계소득</a></li><li><a href="./edition/script.md">내레이션 원고</a></li>
          <li><a href="./edition/archive.md">사진 출처와 이용 조건</a></li>
          <li><a href="./edition/places.md">국가별 사진과 이용 조건</a></li><li><a href="./edition/clips.md">실사 영상과 이용 조건</a></li><li><a href="./edition/photos/credits.json">사진별 크레디트 (JSON)</a></li>
        </ul>
      </div>
    </div>
  </>;
}
