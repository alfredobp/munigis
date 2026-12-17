import type { PaletteId, ScaleMode } from "./indicators";

export interface PaletteDef {
  id: PaletteId;
  label: string;
  colors: string[];
}

export const PALETTES: PaletteDef[] = [
  {
    id: "brand",
    label: "Azul DataMuni",
    colors: ["#DCE1FF", "#B7C4FF", "#91A7FF", "#436CF5", "#1D4ED8"],
  },
  {
    id: "emerald",
    label: "Esmeralda",
    colors: ["#D1FAE5", "#6EE7B7", "#34D399", "#059669", "#065F46"],
  },
  {
    id: "amber",
    label: "Ámbar",
    colors: ["#FEF3C7", "#FDE68A", "#FBBF24", "#D97706", "#92400E"],
  },
  {
    id: "crimson",
    label: "Carmesí",
    colors: ["#FEE2E2", "#FCA5A5", "#F87171", "#DC2626", "#991B1B"],
  },
  {
    id: "diverging",
    label: "Divergente",
    colors: ["#B91C1C", "#F87171", "#F1F5F9", "#60A5FA", "#1D4ED8"],
  },
  {
    id: "viridis",
    label: "Viridis",
    colors: ["#440154", "#3B528B", "#21918C", "#5EC962", "#FDE725"],
  },
];

export function getPaletteColors(id: PaletteId, reverse = false): string[] {
  const pal = PALETTES.find((p) => p.id === id) ?? PALETTES[0];
  return reverse ? [...pal.colors].reverse() : [...pal.colors];
}

export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export interface RankedEntry {
  cod: string;
  nombre: string;
  prov: string;
  value: number;
}

export interface MapStats {
  total: number;
  withData: number;
  missing: number;
  min: number | null;
  p25: number | null;
  median: number | null;
  mean: number | null;
  p75: number | null;
  max: number | null;
  top5: RankedEntry[];
  bottom5: RankedEntry[];
}

export function computeStats(
  entries: Array<
    | RankedEntry
    | { cod: string; nombre: string; prov: string; value: number | null }
  >,
): MapStats {
  const valid: RankedEntry[] = entries.filter(
    (e): e is RankedEntry => e.value !== null && Number.isFinite(e.value),
  );
  const sortedVals = valid.map((e) => e.value).sort((a, b) => a - b);
  const byDesc = [...valid].sort((a, b) => b.value - a.value);
  const byAsc = [...valid].sort((a, b) => a.value - b.value);

  const mean = sortedVals.length
    ? sortedVals.reduce((acc, v) => acc + v, 0) / sortedVals.length
    : null;

  return {
    total: entries.length,
    withData: valid.length,
    missing: entries.length - valid.length,
    min: sortedVals.length ? sortedVals[0] : null,
    p25: sortedVals.length ? percentile(sortedVals, 0.25) : null,
    median: sortedVals.length ? percentile(sortedVals, 0.5) : null,
    mean,
    p75: sortedVals.length ? percentile(sortedVals, 0.75) : null,
    max: sortedVals.length ? sortedVals[sortedVals.length - 1] : null,
    top5: byDesc.slice(0, 5),
    bottom5: byAsc.slice(0, 5),
  };
}

export function buildVisualMapConfig(
  values: number[],
  scale: ScaleMode,
  colors: string[],
  formatter: (v: number) => string,
  ndColor: string,
): Record<string, unknown> {
  const sorted = [...values]
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => a - b);
  const baseStyle = {
    left: 16,
    bottom: 16,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    padding: [8, 12],
    textStyle: {
      fontSize: 11,
      color: "#334155",
      fontFamily: "Inter, sans-serif",
    },
  };

  if (sorted.length < 2) {
    return {
      ...baseStyle,
      type: "continuous",
      min: 0,
      max: 100,
      orient: "horizontal",
      inRange: { color: colors },
      outOfRange: { color: ndColor },
    };
  }

  const minVal = sorted[0];
  const maxVal = sorted[sorted.length - 1];

  if (scale === "continuous" || scale === "p5p95") {
    const lo = scale === "p5p95" ? percentile(sorted, 0.05) : minVal;
    const hi = scale === "p5p95" ? percentile(sorted, 0.95) : maxVal;
    return {
      ...baseStyle,
      type: "continuous",
      min: lo,
      max: hi === lo ? lo + 1 : hi,
      orient: "horizontal",
      itemWidth: 12,
      itemHeight: 120,
      calculable: true,
      formatter: (v: number) => formatter(v),
      inRange: { color: colors },
      outOfRange: { color: ndColor },
    };
  }

  if (scale === "diverging") {
    const absMax = Math.max(
      Math.abs(percentile(sorted, 0.05)),
      Math.abs(percentile(sorted, 0.95)),
      0.1,
    );
    return {
      ...baseStyle,
      type: "continuous",
      min: -absMax,
      max: absMax,
      orient: "horizontal",
      itemWidth: 12,
      itemHeight: 120,
      calculable: true,
      formatter: (v: number) => formatter(v),
      inRange: { color: colors },
      outOfRange: { color: ndColor },
    };
  }

  const k = colors.length;
  const cuts: number[] = [];
  if (scale === "quantile") {
    for (let i = 0; i <= k; i++) cuts.push(percentile(sorted, i / k));
  } else {
    const step = (maxVal - minVal) / k || 1;
    for (let i = 0; i <= k; i++) cuts.push(minVal + step * i);
  }

  const pieces = [];
  for (let i = 0; i < k; i++) {
    const lo = cuts[i];
    const hi = cuts[i + 1];
    pieces.push({
      min: i === 0 ? -Infinity : lo,
      max: i === k - 1 ? Infinity : hi,
      label:
        i === 0
          ? `≤ ${formatter(hi)}`
          : i === k - 1
            ? `> ${formatter(lo)}`
            : `${formatter(lo)} – ${formatter(hi)}`,
      color: colors[i],
    });
  }

  return {
    ...baseStyle,
    type: "piecewise",
    orient: "vertical",
    itemWidth: 12,
    itemHeight: 10,
    itemGap: 6,
    pieces,
    outOfRange: { color: ndColor },
  };
}
