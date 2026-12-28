import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { fmtUsd } from "../math";
import { segments } from "./model";
import type { Point } from "./model";

type Track = { label: string; series: Point[]; color: string; origin?: number; forecast?: boolean };
type Props = {
  tracks: Track[];
  start: number;
  end: number;
  aligned?: boolean;
  projection?: number;
  initial: number;
  onTime?: (time:number)=>void;
};

const gold = "#e6b975", aqua = "#81d0c5", coral = "#f4a692";
export const colors = { gold, aqua, coral };

function ticks(start: number, end: number, width: number) {
  const space = Math.ceil((end - start) * 58 / width);
  const step = [1, 2, 5, 10, 15, 20, 25, 50].find(v => v >= space) ?? 50;
  const result = [start];
  for (let t = Math.ceil((start + 1) / step) * step; t < end; t += step) {
    if (t - start >= space && end - t >= space) result.push(t);
  }
  if (end > start) result.push(end);
  return result;
}

export default function Chart({ tracks, start, end, aligned, initial, projection, onTime }: Props) {
  const outer = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [cursor, update] = useState(initial);
  const setCursor = (value:number) => {if(onTime)onTime(value);else update(value)};

  useEffect(() => {
    const resize = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setWidth(Math.floor(entry.contentRect.width));
    });
    resize.observe(outer.current!);
    return () => resize.disconnect();
  }, []);
  const height = width < 540 ? 248 : 300;
  const plotTop = 24, plotBottom = height - 33, left = 50, right = width - 20;
  const max = Math.max(50000, ...tracks.flatMap(t => t.series.map(p => p.value)));
  const step = [10000, 20000, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000]
    .find(n => max <= 5.5 * n) ?? Math.ceil(max / 5);
  const ceiling = Math.ceil(max / step) * step;
  const x = (time: number) => left + (right - left) * (time - start) / Math.max(end - start, 1);
  const y = (v: number) => plotBottom - (plotBottom - plotTop) * (v / ceiling);
  const format = (yr: number) => aligned ? (yr === 0 ? "진입" : "+" + yr + "년") : String(yr);
  const time = Math.min(end, Math.max(start, onTime ? initial : cursor));
  const selected = (t: Track) => t.series.find(p => p.year === time);
  function move(ev: PointerEvent<SVGSVGElement>) {
    if (ev.type === "pointerdown") ev.currentTarget.setPointerCapture(ev.pointerId);
    if (ev.pointerType !== "mouse" && !ev.currentTarget.hasPointerCapture(ev.pointerId)) return;
    const box = ev.currentTarget.getBoundingClientRect();
    const pos = ((ev.clientX - box.left) * width / box.width - left) / (right - left);
    setCursor(Math.max(start, Math.min(end, Math.round(start + pos * (end - start)))));
  }
  const summary = tracks.map(t => t.label + " " + (selected(t) ? fmtUsd(selected(t)!.value) : "관측 없음")).join(", ");
  const label = projection == null ? "관측" : time <= projection ? "실적" : "조건부 계산";
  return <div className="lab-chart" ref={outer}>
    <div className="lab-readout">
      <span><small>{aligned ? "진입 기준" : label}</small><b>{format(time)}</b></span>
      {tracks.filter(t => !t.forecast || (projection != null && time > projection)).map((t, idx) =>
        <span key={idx} style={{color:t.color}}>
          <small>{t.label}{aligned && t.origin != null && selected(t) && " · " + (t.origin + time)}</small>
          <b>{fmtUsd(selected(t)?.value)}</b>
        </span>)}
    </div>
    <svg role="img" aria-label={"1인당 명목 GNI, 달러. " + format(time) + ", " + summary}
      viewBox={`0 0 ${width} ${height}`} width="100%" height={height} onPointerDown={move} onPointerMove={move}>
      {projection != null && <g>
        <rect x={x(projection)} y={plotTop-16} width={right - x(projection)} height={plotBottom-plotTop+16} fill="#eef6ff" opacity=".035" />
        <line x1={x(projection)} x2={x(projection)} y1={plotTop-16} y2={plotBottom} stroke="#758290" strokeDasharray="3 4"/>
        <text x={x(projection)-8} y={17} textAnchor="end">실적</text>
        <text x={x(projection)+8} y={17}>조건부 계산</text>
      </g>}
      {Array.from({length:ceiling / step + 1}, (_, i) => i * step).filter(v => Math.abs(y(v)-y(50000)) > 17).map(v =>
        <g key={v}>
          <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke="#34414e" />
          <text x={left-8} y={y(v)+4} textAnchor="end">{v === 0 ? 0 : v/10000 + "만"}</text>
        </g>)}
      <line x1={left} y1={y(50000)} x2={right} y2={y(50000)} stroke="#e3e1d5" strokeDasharray="2 3" />
      <text x={left-8} y={y(50000)+4} textAnchor="end" style={{fill:"#f5f2ea"}}>5만</text>
      {ticks(start, end, right - left).map(t =>
        <text key={t} x={x(t)} textAnchor="middle" y={height-9}>{format(t)}</text>)}
      {[...tracks].reverse().map((t, i) => {
        const parts = projection == null ? [t.series] : [
          t.series.filter(p=>p.year <= projection), t.series.filter(p=>p.year >= projection),
        ];
        return <g key={i} fill={t.color}>
          {parts.map((part, index) => segments(part).map((chunk, j) => chunk.length === 1 ?
            <circle key={index+"-"+j} cx={x(chunk[0].year)} cy={y(chunk[0].value)} r="2.5" /> :
            <path pathLength={1} key={index+"-"+j} fill="none" stroke={t.color} strokeWidth={t.forecast ? 1.7 : 2.4}
              strokeDasharray={index === 1 ? "0.014 0.011" : undefined} strokeLinejoin="round"
              d={"M"+chunk.map(p => x(p.year) + " " + y(p.value)).join(" L")} />))}
        </g>;
      })}
      <line x1={x(time)} x2={x(time)} y1={plotTop} y2={plotBottom} stroke="#c2ccd4" strokeOpacity=".6" />
      {tracks.map((t, i) => {
        const point = selected(t);
        if (!point || (t.forecast && time === projection)) return null;
        return <circle key={i} cx={x(time)} cy={y(point.value)} r="5" fill={t.color} stroke="#0c141e" strokeWidth="2" />;
      })}
    </svg>
    <div className="lab-cursor">
      <button aria-label="이전 연도" disabled={time === start} onClick={()=>setCursor(time-1)}>←</button>
      <input type="range" aria-label="그래프 시점" min={start} max={end} value={time}
        aria-valuetext={format(time) + " " + label + " " + summary} onChange={e=>setCursor(+e.target.value)} />
      <button aria-label="다음 연도" disabled={time === end} onClick={()=>setCursor(time+1)}>→</button>
    </div>
  </div>;
}
