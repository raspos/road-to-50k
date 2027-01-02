import { useState } from "react";
import { filmBasis, filmDefault, filmOutlook, filmRanges, filmUrl } from "../filmScenario";
import type { FilmControls } from "../filmScenario";
import { fmtNum, fmtPct, fmtUsd } from "../math";
import "./film-scenario.css";

type Props = { value: FilmControls; change: (next: FilmControls) => void };
const rateLabels: Record<keyof FilmControls,string> = {
  rate: "2027년 연평균 환율", real: "실질 GDP 성장률", prices: "GDP 디플레이터 상승률",
  pop: "총인구 증감률", nfi: "명목 GDP 대비 국외순수취본원소득", shock: "환율 상승폭"
};
const won = (v: number) => fmtNum(v) + "원";
const thresholdValue = (v:number) => {
  const d = Math.abs(v - 50000);
  if (d > 0 && d < .005) return v < 50000 ? "<50,000" : ">50,000";
  return fmtNum(v, d > 0 && d < 1 ? 2 : 0);
};
const fmtGap = (gap: number) => gap === 0 ? "기준선과 일치" : Math.abs(gap) < .005 ? "0.01달러 미만 " + (gap < 0 ? "부족" : "여유") : fmtNum(Math.abs(gap),Math.abs(gap) < 1 && gap !== 0 ? 2 : 0)
  + "달러 " + (gap >= 0 ? "여유" : "부족");
export function FilmScenario({ value, change }: Props) {
  const result = filmOutlook(value);
  const [copied, setCopied] = useState("");
  const update = (patch: Partial<FilmControls>) => { setCopied(""); change({ ...value, ...patch }); };
  const controls = (key: keyof FilmControls) => {
    const [min,max,step] = filmRanges[key];
    const label = key === "rate" ? won(value.rate) : fmtPct(value[key], key === "nfi" ? 5 : 1);
    const id = "film-" + key;
    return <div className="income-variable" key={key}>
      <div className="income-variable-head"><label htmlFor={id}>{rateLabels[key]}</label><output htmlFor={id}>{label}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value[key]} aria-valuetext={label}
        onChange={event => update({ [key]: Number(event.currentTarget.value) })} />
      <div className="income-range-scale"><span>{key === "rate" ? won(min)+" · 원화 강세" : min+"%"}</span>
        <span>{key === "rate" ? "원화 약세 · "+won(max) : max+"%"}</span></div>
    </div>;
  };
  const share = async () => {
    const url = filmUrl(location.href, value);
    try { await navigator.clipboard.writeText(url); setCopied("현재 가정을 담은 링크를 복사했습니다."); }
    catch { setCopied(url); }
  };
  return <div className="film-calc">
    <div className="film-hero">
      <div>
        <div className="film-supra">2027년 조건부 계산 · 1인당 명목 GNI</div>
        <div className="film-figure" aria-live="polite" aria-atomic="true">
          <strong>${thresholdValue(result.early[0])}</strong>
          <span className={result.gap < 0 ? "film-loss" : ""}>{fmtGap(result.gap)}</span>
        </div>
        <p>원화 기준 <b>{fmtNum(result.won/10_000)}만 원</b>을 달러로 환산한 값이다. 5만 달러의 경계는 연평균 {fmtNum(result.boundary, 3)}원이다.</p>
      </div>
      <div className="film-rates">
        {controls("rate")}
        <div className="income-quick-years" role="group" aria-label="연평균 원·달러 환율">
          {[1350,1400,1450].map(rate => <button type="button" key={rate} aria-pressed={rate===value.rate} onClick={() => update({rate})}>{won(rate)}</button>)}
        </div>
      </div>
    </div>
    <p className="film-note">정부의 공식 전망은 명목 GDP 성장률이다. 2027년 1인당 GNI는 databrew가 인구와 해외소득, 환율 가정을 더해 계산했다.</p>
    <details className="income-disclosure">
      <summary>2027년 원화 소득을 계산한 과정</summary>
      <div className="film-method">
        <ol>
          <li>한국은행의 2025년 명목 GDP 2,676.6748조 원에 정부의 2026년 성장률 {filmBasis.growth2026}%와 2027년 성장률 {filmBasis.growth2027}%를 차례로 적용했다.</li>
          <li>2027년 명목 GDP를 추계인구 {fmtNum(filmBasis.population2027)}명으로 나누면 1인당 명목 GDP가 {fmtNum(result.gdp,2)}원이다.</li>
          <li>2021~2025년의 연도별 (명목 GNI ÷ 명목 GDP − 1)을 단순평균한 {fmtPct(filmBasis.premiumPct,7)}를 적용했다. 1인당 GNI는 {fmtNum(result.won,2)}원이다.</li>
          <li>이 금액을 연평균 환율 {won(value.rate)}으로 나누면 {fmtUsd(result.early[0],2)}다. 중간 계산은 반올림하지 않았다.</li>
        </ol>
        <p>{result.gap >= 0 ? "달러 표시 소득이 "+fmtPct(result.fall,4)+" 하락하면 5만 달러에 닿는다. 이 비율은 환율의 상승률이나 실제 하락 확률과 다르다." : "이 환율에서는 이미 5만 달러 아래다."} 경계를 반올림한 1,407원에서는 {fmtUsd(result.won / 1407,2)}다.</p>
        <div className="film-source-links"><a href="https://www.korea.kr/briefing/policyBriefingView.do?newsId=156794974">재정경제부 전망</a><a href="https://kosis.kr/visual/nsportalStats/detailContents.do?listId=A&amp;statJipyoId=3640&amp;vStatJipyoId=5072">장래인구추계</a><a href="https://ecos.bok.or.kr/">한국은행 ECOS 200Y101</a><a href="./edition/outlook.md">2021~2025년 원자료와 산식</a></div>
      </div>
    </details>
    <div className="income-layout">
      <div>
        <h3>환율이 오르는 해를 바꿔 보면</h3>
        <p className="film-note">2028~2029년은 전망이 아닌 가정 실험이다. 원·달러 환율이 한 번 오른 뒤 그대로 유지되는 두 경로를 비교한다.</p>
        {controls("shock")}
        {controls("real")}
        <details className="income-disclosure">
          <summary>물가 · 인구 · 해외소득 가정</summary>
          {controls("prices")}{controls("pop")}{controls("nfi")}
          <p className="film-note">2028년부터 매년 전년도 1인당 원화 GDP에 (1 + 실질 성장률) × (1 + 물가 상승률) ÷ (1 + 인구 증감률)을 곱한다. 그해 GDP에 국외순수취본원소득을 더한 뒤 각 경로의 환율로 나눈다. 상승률과 증감률은 소수로 바꿔 쓴다.</p>
        </details>
      </div>
      <div className="film-table">
        <table><caption>1인당 명목 GNI · 달러</caption>
          <thead><tr><th scope="col">변경 시점</th><th scope="col">2027년</th><th scope="col">2028년</th><th scope="col">2029년</th></tr></thead>
          <tbody>{[result.early, result.late].map((rows,i)=><tr key={i}>
            <th scope="row">{i+2028}년</th>
            {rows.map((usd,j)=><td key={j} className={usd < 50000 ? "film-loss" : ""}>
              {thresholdValue(usd)}<small>{usd < 50000 ? "미만" : "이상"}</small>
            </td>)}
          </tr>)}</tbody>
        </table>
        <p className="film-note">환율 {won(value.rate)} → {fmtNum(result.shockRate,2)}원. 2028년에 두 경로의 차이는 {fmtUsd(result.late[1]-result.early[1])}다. 2029년에는 두 경로 모두 같은 환율을 적용한다.</p>
        <p className="film-note">2028~2029년 공통 가정　실질 성장률 {fmtPct(value.real)} · GDP 디플레이터 상승률 {fmtPct(value.prices)} · 인구 증감률 {fmtPct(value.pop)} · 국외순수취본원소득 비중 {fmtPct(value.nfi,5)}.</p>
      </div>
    </div>
    <div className="income-actions">
      <button type="button" onClick={() => update(filmDefault)}>본편 기준값으로 초기화</button>
      <button type="button" onClick={share}>내 계산 링크 복사</button>
    </div>
    {copied && <p className="film-note" role="status">{copied}</p>}
  </div>;
}
