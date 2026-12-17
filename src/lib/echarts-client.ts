import * as echarts from "echarts/core";
import { BarChart, LineChart, MapChart, PieChart } from "echarts/charts";
import {
  GraphicComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  MapChart,
  GraphicComponent,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

export function observeResize(el: HTMLElement, chart: echarts.ECharts): void {
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
  } else {
    window.addEventListener("resize", () => chart.resize());
  }
}

export { echarts };
