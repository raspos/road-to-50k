import type { ArticleDataset } from "./articleData";
import RaceSection from "./components/RaceSection";
import DnaSection from "./components/DnaSection";
import FormulaSection from "./components/FormulaSection";
import SimulatorSection from "./components/SimulatorSection";
import { IllusionSection, EpilogueSection } from "./components/ClosingSections";

export default function Chapters({ data }: { data: ArticleDataset }) {
  return <>
    <div className="container">
      <RaceSection data={data} />
      <DnaSection data={data} />
      <FormulaSection data={data} />
      <SimulatorSection data={data} />
      <IllusionSection data={data} />
      <EpilogueSection data={data} />
    </div>
    <footer className="footer"><div className="container">
      <a href="./index.html" style={{color:"inherit"}}>다큐멘터리 〈5만 달러의 조건〉 보기</a>
      <div className="footer-bar"><div><a className="wordmark" href="https://databrew.co.kr/">databrew</a><p>ROAD TO $50K</p></div><a href="#cover">표지로 돌아가기 ↑</a></div>
      <details className="ed-drawer"><summary>데이터 출처 · 기준 시점 · 산출 방법</summary>
        <div className="ed-drawer-content"><p>{data.metadata.methodology_note}</p>
          <p>World Bank WDI, IMF WEO, 한국은행 ECOS, UN Comtrade 및 각국 통계청 자료를 사용했습니다. 결측 연도는 보간하지 않았습니다. 시뮬레이션은 입력한 조건에서의 산출값입니다.</p>
          <p>데이터 갱신일 {data.metadata.processed_at.slice(0, 10)} · <a href="./data/road_to_50k_data.json" download>전체 데이터 내려받기 (JSON)</a></p>
        </div></details>
    </div></footer>
  </>;
}
