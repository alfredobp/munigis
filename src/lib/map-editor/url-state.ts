import type { PaletteId, ScaleMode } from "./indicators";

export interface MapEditorState {
  scope: string;
  metric: string;
  scale: ScaleMode;
  palette: PaletteId;
  reverse: boolean;
  diffMode: boolean;
  minPob: number;
  title: string;
  subtitle: string;
  borderWidth: number;
  ndColor: string;
  embed: boolean;
}

const VALID_SCALES = new Set<ScaleMode>([
  "quantile",
  "p5p95",
  "continuous",
  "equal",
  "diverging",
]);
const VALID_PALETTES = new Set<PaletteId>([
  "brand",
  "emerald",
  "amber",
  "crimson",
  "diverging",
  "viridis",
]);

export function parseStateFromSearch(search: string): MapEditorState {
  const params = new URLSearchParams(search);
  const scaleRaw = params.get("scale") as ScaleMode | null;
  const palRaw = params.get("palette") as PaletteId | null;
  const bwRaw = Number(params.get("bw"));
  const minPobRaw = Number(params.get("minPob"));

  return {
    scope: params.get("scope") || "andalucia",
    metric: params.get("metric") || "renta",
    scale: scaleRaw && VALID_SCALES.has(scaleRaw) ? scaleRaw : "quantile",
    palette: palRaw && VALID_PALETTES.has(palRaw) ? palRaw : "brand",
    reverse: params.get("rev") === "1",
    diffMode: params.get("diff") === "1",
    minPob: Number.isFinite(minPobRaw) && minPobRaw >= 0 ? minPobRaw : 0,
    title: params.get("title") || "",
    subtitle: params.get("subtitle") || "",
    borderWidth:
      Number.isFinite(bwRaw) && bwRaw >= 0 && bwRaw <= 3 ? bwRaw : 0.6,
    ndColor: params.get("nd") || "#E2E8F0",
    embed: params.get("embed") === "1",
  };
}

export function serializeStateToUrl(
  state: MapEditorState,
  forceEmbed?: boolean,
): string {
  const url = new URL(window.location.href);
  const p = new URLSearchParams();
  if (state.scope !== "andalucia") p.set("scope", state.scope);
  if (state.metric !== "renta") p.set("metric", state.metric);
  if (state.scale !== "quantile") p.set("scale", state.scale);
  if (state.palette !== "brand") p.set("palette", state.palette);
  if (state.reverse) p.set("rev", "1");
  if (state.diffMode) p.set("diff", "1");
  if (state.minPob > 0) p.set("minPob", String(state.minPob));
  if (state.title.trim()) p.set("title", state.title.trim());
  if (state.subtitle.trim()) p.set("subtitle", state.subtitle.trim());
  if (state.borderWidth !== 0.6) p.set("bw", String(state.borderWidth));
  if (forceEmbed || state.embed) p.set("embed", "1");

  url.search = p.toString();
  return url.toString();
}
