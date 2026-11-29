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
  GraphicComponent,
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
  GraphicComponent,
  SVGRenderer,
]);

export const PALETTE = {
  bg: "#F6F3EC",
  ink: "#111312",
  inkSecondary: "#3E423F",
  muted: "#6E726E",
  rule: "#CFC8B8",
  ruleLight: "#E5DFD2",
  greenDeep: "#084C33",
  greenAccent: "#0C6E4B",
  greenMuted: "#688F7E",
  crimson: "#B82222",
  amber: "#C06014",
  slate: "#4B524E",
  peerLine: "#9CA39E",
};

export default function Chart({
  option,
  height = 380,
  label,
  notMerge = true,
}: {
  option: echarts.EChartsCoreOption;
  height?: number;
  label: string;
  notMerge?: boolean;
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
    inst.current?.setOption(option, { notMerge });
  }, [option, notMerge]);

  return <div ref={ref} style={{ width: "100%", height }} role="img" aria-label={label} />;
}
