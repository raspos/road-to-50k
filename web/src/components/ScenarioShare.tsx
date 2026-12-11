import { useEffect, useState } from "react";
import { fmtPct, fmtUsd } from "../math";
import { scenarioUrl, solutions, solveTarget, timeDifference, variables } from "../scenario";
import type { ModelView, SimConfig } from "../scenario";
import { resultNumber } from "./SimulatorModes";

interface Props {
  sim: SimConfig;
  view: ModelView;
  reach: number | null;
  baseline: number | null;
  baseFx: number | null;
  preset: string;
}

async function drawCard({ sim, view, reach, baseline, baseFx, preset }: Props, address: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const sans = '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  function line(y: number, color: string) {
    ctx!.fillStyle = color;
    ctx!.fillRect(74, y, 932, 2);
  }
  function write(value: string, size: number, x: number, y: number, color = "#1b2924", weight = "500", family = sans, width = 920) {
    ctx!.font = `${weight} ${size}px ${family}`;
    ctx!.fillStyle = color;
    ctx!.fillText(value, x, y, width);
  }
  ctx.fillStyle = "#f7f4ec";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const green = "#15583f", grey = "#525e54";
  write("ROAD TO $50K", 46, 74, 104, green, "700", "Georgia, serif");
  line(140, green);
  write("대한민국 국민소득 5만 달러 도달 시점", 48, 74, 232, undefined, "700");
  write(`${preset} 시나리오 · 입력한 다섯 가정`, 29, 76, 302, grey);
  write(reach === null ? "미도달" : reach + "년", reach === null ? 112 : 128, 68, 460, green, "700");
  write(timeDifference(reach, baseline, sim.max_horizon_year), 39, 77, 536, green);
  write(`기준 관측값  ${sim.base_year}년  ${fmtUsd(sim.base_values.gni_pc_usd)} / 명`, 28, 77, 599, grey);
  line(635, "#bdc8b9");
  variables.forEach((v, i) => {
    write(v.label, 32, 78, 702 + i * 69);
    ctx!.textAlign = "right";
    write(fmtPct(view.params[v.key], v.step < 0.1 ? 2 : 1, true), 38, 1000, 702 + i * 69, green, "700");
    ctx!.textAlign = "left";
  });
  if (view.mode === "reverse") {
    const result = solveTarget(sim, view.params, view.year, view.solve, baseFx);
    write(`${view.year}년 역산 · ${solutions[view.solve]}`, 26, 78, 1071, grey);
    write(result.ok ? resultNumber(result.value, view.solve) : result.message, 34, 78, 1119, green, "700");
  }
  line(1160, green);
  write("조건부 시뮬레이션  ·  자료 World Bank WDI" + (preset === "IMF 전망 반영" ? " · IMF WEO" : ""), 27, 76, 1221, grey);
  write(address, 25, 76, 1289, grey, "500", sans, 650);
  ctx.textAlign = "right";
  write("databrew", 46, 1004, 1290, green, "700", 'Outfit, Arial, sans-serif', 270);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("PNG unavailable")), "image/png"));
}

export function ScenarioShare(props: Props) {
  const { sim, view, reach, baseline, baseFx, preset } = props;
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<{ file: File; href: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  useEffect(() => {
    setStatus(""); setManualUrl(""); setImage(null); setFailed(false);
    if (!open) return;
    let mounted = true;
    let objectUrl: string | undefined;
    const url = new URL(window.location.href);
    const address = url.host + url.pathname.replace(/\/$/, "");
    drawCard({ sim, view, reach, baseline, baseFx, preset }, address).then(blob => {
      if (!mounted) return;
      objectUrl = URL.createObjectURL(blob);
      const file = new File([blob], "road-to-50k-scenario.png", { type: "image/png" });
      setImage({ file, href: objectUrl });
    }).catch(() => { if (mounted) setFailed(true); });
    return () => { mounted = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [open, sim, view, reach, baseline, baseFx, preset]);
  async function copyLink() {
    const url = scenarioUrl(window.location.href, view);
    try {
      await navigator.clipboard.writeText(url);
      setManualUrl(""); setStatus("시나리오 링크를 복사했습니다.");
    } catch {
      setManualUrl(url); setStatus("아래 주소를 선택해 복사하세요.");
    }
  }
  async function share() {
    const url = scenarioUrl(window.location.href, view);
    if (!navigator.share) { await copyLink(); return; }
    try {
      if (image && navigator.canShare?.({ files: [image.file] })) {
        await navigator.share({ files: [image.file], title: "ROAD TO $50K", text: `나의 국민소득 시나리오\n${url}` });
      } else {
        await navigator.share({ title: "ROAD TO $50K", text: "나의 국민소득 시나리오", url });
      }
      setStatus("시나리오를 공유했습니다.");
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setManualUrl(url); setStatus("공유창을 열 수 없습니다. 아래 링크를 복사하거나 이미지를 저장하세요.");
      }
    }
  }
  return <details className="income-disclosure income-sharing" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>내 시나리오 공유</summary>
    <div className="income-share-body">
      {image && <img src={image.href} width={1080} height={1350} alt="입력한 가정과 도달 시점을 담은 공유 카드 미리보기" />}
      <div><h3>내 결과 카드</h3>
        <p>현재 모드와 가정이 링크에 담깁니다. 결과 카드는 모바일 공유용 PNG로 저장할 수 있습니다.</p>
        <div className="income-actions">
          <button type="button" onClick={copyLink}>링크 복사</button>
          {image && <a href={image.href} download={image.file.name}>이미지 저장</a>}
          <button type="button" disabled={!image && !failed} onClick={share}>시나리오 공유</button>
        </div>
        {open && !image && <p>{failed ? "이 브라우저에서 이미지를 만들 수 없습니다. 시나리오 링크를 이용해 주세요." : "결과 카드를 만들고 있습니다."}</p>}
        <p role="status">{status}</p>
        {manualUrl && <input aria-label="복사할 시나리오 주소" readOnly value={manualUrl} onFocus={e => e.currentTarget.select()} />}
      </div>
    </div>
  </details>;
}
