import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { LineChart, BarChart, ScatterChart, CustomChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  MarkPointComponent,
  MarkAreaComponent,
  LegendComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";

echarts.use([
  LineChart,
  BarChart,
  ScatterChart,
  CustomChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  MarkPointComponent,
  MarkAreaComponent,
  LegendComponent,
  SVGRenderer,
]);

export const PALETTE = {
  bg: "#F9F6F0",
  ink: "#121212",
  inkSecondary: "#4A4843",
  muted: "#7D7970",
  rule: "#D8D2C5",
  ruleLight: "#EAE4D8",
  greenDeep: "#0B4F36",
  greenAccent: "#12734E",
  greenMuted: "#688F7E",
  crimson: "#A62626",
  amber: "#9C6514",
  slate: "#4E6172",
  peerLine: "#ABA59A",
};

export default function Chart({
  option,
  height = 380,
  label,
}: {
  option: echarts.EChartsCoreOption;
  height?: number;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    inst.current = echarts.init(ref.current, undefined, { renderer: "svg" });
    const ro = new ResizeObserver(() => inst.current?.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      inst.current?.dispose();
    };
  }, []);

  useEffect(() => {
    inst.current?.setOption(option, { notMerge: true });
  }, [option]);

  return <div ref={ref} style={{ width: "100%", height }} role="img" aria-label={label} />;
}
