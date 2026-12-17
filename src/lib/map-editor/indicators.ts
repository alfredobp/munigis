import type { MunicipioDetalle, MunicipioIndexItem } from "../types";

export type PaletteId =
  "brand" | "emerald" | "amber" | "crimson" | "diverging" | "viridis";
export type ScaleMode =
  "quantile" | "p5p95" | "continuous" | "equal" | "diverging";
export type IndicatorGroup =
  "Demografía y renta" | "Economía y territorio (IECA)" | "Índices compuestos";
export type IndicatorSource = "index" | "ieca" | "composite";

export interface IndicatorDef {
  id: string;
  label: string;
  shortLabel: string;
  group: IndicatorGroup;
  source: IndicatorSource;
  description: string;
  defaultPalette: PaletteId;
  defaultScale: ScaleMode;
  format: (v: number) => string;
  extract: (m: MunicipioIndexItem, det?: MunicipioDetalle) => number | null;
}

export const PROVINCIAS_OPTIONS: Array<{ code: string; label: string }> = [
  { code: "andalucia", label: "Toda Andalucía (785 mun.)" },
  { code: "04", label: "Almería (103 mun.)" },
  { code: "11", label: "Cádiz (45 mun.)" },
  { code: "14", label: "Córdoba (77 mun.)" },
  { code: "18", label: "Granada (174 mun.)" },
  { code: "21", label: "Huelva (80 mun.)" },
  { code: "23", label: "Jaén (97 mun.)" },
  { code: "29", label: "Málaga (103 mun.)" },
  { code: "41", label: "Sevilla (106 mun.)" },
];

const intFormatter = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 0,
});
const dec1Formatter = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function fmtInt(v: number): string {
  return intFormatter.format(Math.round(v));
}

export function fmtDec1(v: number): string {
  return dec1Formatter.format(v);
}

export const INDICATORS: IndicatorDef[] = [
  // 1. Demografía y renta
  {
    id: "renta",
    label: "Renta neta media por persona (€)",
    shortLabel: "Renta neta / pers.",
    group: "Demografía y renta",
    source: "index",
    description: "Atlas de Distribución de Renta de los Hogares (INE, 2024).",
    defaultPalette: "brand",
    defaultScale: "quantile",
    format: (v) => `${fmtInt(v)} €`,
    extract: (m) => m.renta,
  },
  {
    id: "pob",
    label: "Población total (hab.)",
    shortLabel: "Población",
    group: "Demografía y renta",
    source: "index",
    description:
      "Cifras Oficiales de Población del Padrón Municipal (INE, 2026).",
    defaultPalette: "brand",
    defaultScale: "quantile",
    format: (v) => `${fmtInt(v)} hab.`,
    extract: (m) => m.pob,
  },
  {
    id: "varPob",
    label: "Variación poblacional anual (%)",
    shortLabel: "Var. población",
    group: "Demografía y renta",
    source: "index",
    description: "Cambio porcentual interanual de población (INE).",
    defaultPalette: "diverging",
    defaultScale: "diverging",
    format: (v) => `${v > 0 ? "+" : ""}${fmtDec1(v)}%`,
    extract: (m) => m.varPob,
  },
  {
    id: "edadMedia",
    label: "Edad media de la población (años)",
    shortLabel: "Edad media",
    group: "Demografía y renta",
    source: "index",
    description:
      "Edad media municipal según indicadores demográficos del INE (2024).",
    defaultPalette: "amber",
    defaultScale: "quantile",
    format: (v) => `${fmtDec1(v)} años`,
    extract: (m) => m.edadMedia,
  },
  {
    id: "vivPrincipalesPct",
    label: "Viviendas principales (%)",
    shortLabel: "Viv. principales",
    group: "Demografía y renta",
    source: "index",
    description:
      "Porcentaje de viviendas principales sobre el parque total (Censo INE).",
    defaultPalette: "emerald",
    defaultScale: "quantile",
    format: (v) => `${fmtDec1(v)}%`,
    extract: (m) => m.vivPrincipalesPct,
  },

  // 2. Economía y territorio (IECA)
  {
    id: "tasaParo",
    label: "Tasa municipal de desempleo (%)",
    shortLabel: "Tasa de paro",
    group: "Economía y territorio (IECA)",
    source: "index",
    description: "Tasa municipal de desempleo registrado (IECA · SIMA, 2025).",
    defaultPalette: "crimson",
    defaultScale: "quantile",
    format: (v) => `${fmtDec1(v)}%`,
    extract: (m) => m.tasaParo,
  },
  {
    id: "densidad",
    label: "Densidad de población (hab/km²)",
    shortLabel: "Densidad",
    group: "Economía y territorio (IECA)",
    source: "index",
    description:
      "Habitantes por kilómetro cuadrado combinando Padrón INE y superficie IECA.",
    defaultPalette: "viridis",
    defaultScale: "quantile",
    format: (v) => `${fmtDec1(v)} hab/km²`,
    extract: (m) => m.densidad,
  },
  {
    id: "ingresosPorHab",
    label: "Ingresos municipales por habitante (€)",
    shortLabel: "Ingresos / hab.",
    group: "Economía y territorio (IECA)",
    source: "ieca",
    description:
      "Presupuesto liquidado de ingresos por habitante (IECA · SIMA, 2024).",
    defaultPalette: "emerald",
    defaultScale: "p5p95",
    format: (v) => `${fmtInt(v)} €`,
    extract: (_m, det) => det?.ieca?.ingresosPorHab ?? null,
  },
  {
    id: "gastosPorHab",
    label: "Gastos municipales por habitante (€)",
    shortLabel: "Gastos / hab.",
    group: "Economía y territorio (IECA)",
    source: "ieca",
    description:
      "Presupuesto liquidado de gastos por habitante (IECA · SIMA, 2024).",
    defaultPalette: "amber",
    defaultScale: "p5p95",
    format: (v) => `${fmtInt(v)} €`,
    extract: (_m, det) => det?.ieca?.gastosPorHab ?? null,
  },
  {
    id: "establecimientosPer1k",
    label: "Establecimientos por cada 1.000 hab.",
    shortLabel: "Densidad empresarial",
    group: "Economía y territorio (IECA)",
    source: "ieca",
    description:
      "Total de establecimientos económicos por cada 1.000 habitantes (IECA · SIMA).",
    defaultPalette: "brand",
    defaultScale: "p5p95",
    format: (v) => `${fmtDec1(v)} / 1k hab.`,
    extract: (m, det) => {
      const est = det?.ieca?.totalEstablecimientos;
      if (est == null || m.pob <= 0) return null;
      return Math.round((est / m.pob) * 10000) / 10;
    },
  },
  {
    id: "plazasHoteles",
    label: "Plazas hoteleras",
    shortLabel: "Plazas hoteleras",
    group: "Economía y territorio (IECA)",
    source: "ieca",
    description:
      "Número de plazas en establecimientos hoteleros censados (IECA · SIMA, 2025).",
    defaultPalette: "amber",
    defaultScale: "quantile",
    format: (v) => `${fmtInt(v)} plazas`,
    extract: (_m, det) => det?.ieca?.plazasHoteles ?? null,
  },
  {
    id: "transaccionesPer1k",
    label: "Compraventas de vivienda / 1.000 hab.",
    shortLabel: "Actividad inmobiliaria",
    group: "Economía y territorio (IECA)",
    source: "ieca",
    description:
      "Transacciones inmobiliarias totales por cada 1.000 habitantes (IECA · SIMA, 2025).",
    defaultPalette: "viridis",
    defaultScale: "p5p95",
    format: (v) => `${fmtDec1(v)} / 1k hab.`,
    extract: (m, det) => {
      const n = det?.ieca?.transaccionesNueva;
      const s = det?.ieca?.transaccionesSegundaMano;
      if ((n == null && s == null) || m.pob <= 0) return null;
      return Math.round((((n ?? 0) + (s ?? 0)) / m.pob) * 10000) / 10;
    },
  },

  // 3. Índices compuestos
  {
    id: "dinamismo",
    label: "Índice de dinamismo socioeconómico",
    shortLabel: "Dinamismo (0–100)",
    group: "Índices compuestos",
    source: "composite",
    description:
      "Combina renta alta, menor paro y crecimiento poblacional normalizados en escala 0–100 (mayor = más dinamismo).",
    defaultPalette: "emerald",
    defaultScale: "quantile",
    format: (v) => `${fmtDec1(v)} / 100`,
    extract: () => null,
  },
  {
    id: "retoDemografico",
    label: "Índice de vulnerabilidad demográfica",
    shortLabel: "Reto demográfico (0–100)",
    group: "Índices compuestos",
    source: "composite",
    description:
      "Combina mayor edad media, pérdida poblacional y baja densidad en escala 0–100 (mayor = mayor reto demográfico).",
    defaultPalette: "crimson",
    defaultScale: "quantile",
    format: (v) => `${fmtDec1(v)} / 100`,
    extract: () => null,
  },
];

export function getIndicatorById(id: string): IndicatorDef {
  return INDICATORS.find((i) => i.id === id) ?? INDICATORS[0];
}

function normalizeSeries(
  items: MunicipioIndexItem[],
  getter: (m: MunicipioIndexItem) => number | null,
  invert = false,
): Map<string, number | null> {
  const vals = items
    .map(getter)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const min = vals.length ? Math.min(...vals) : 0;
  const max = vals.length ? Math.max(...vals) : 1;
  const span = max - min || 1;
  const out = new Map<string, number | null>();
  for (const m of items) {
    const v = getter(m);
    if (v === null || !Number.isFinite(v)) {
      out.set(m.cod, null);
    } else {
      const norm = (v - min) / span;
      out.set(m.cod, invert ? 1 - norm : norm);
    }
  }
  return out;
}

export function computeCompositeValues(
  id: string,
  items: MunicipioIndexItem[],
): Map<string, number | null> {
  const out = new Map<string, number | null>();

  if (id === "dinamismo") {
    const rNorm = normalizeSeries(items, (m) => m.renta, false);
    const pNorm = normalizeSeries(items, (m) => m.tasaParo, true);
    const vNorm = normalizeSeries(items, (m) => m.varPob, false);

    for (const m of items) {
      const parts: Array<[number | null, number]> = [
        [rNorm.get(m.cod) ?? null, 0.4],
        [pNorm.get(m.cod) ?? null, 0.35],
        [vNorm.get(m.cod) ?? null, 0.25],
      ];
      let sum = 0;
      let wSum = 0;
      for (const [val, w] of parts) {
        if (val !== null) {
          sum += val * w;
          wSum += w;
        }
      }
      out.set(m.cod, wSum > 0 ? Math.round((sum / wSum) * 1000) / 10 : null);
    }
    return out;
  }

  if (id === "retoDemografico") {
    const eNorm = normalizeSeries(items, (m) => m.edadMedia, false);
    const vNorm = normalizeSeries(items, (m) => m.varPob, true);
    const dNorm = normalizeSeries(
      items,
      (m) => (m.densidad && m.densidad > 0 ? Math.log10(m.densidad) : null),
      true,
    );

    for (const m of items) {
      const parts: Array<[number | null, number]> = [
        [eNorm.get(m.cod) ?? null, 0.45],
        [vNorm.get(m.cod) ?? null, 0.3],
        [dNorm.get(m.cod) ?? null, 0.25],
      ];
      let sum = 0;
      let wSum = 0;
      for (const [val, w] of parts) {
        if (val !== null) {
          sum += val * w;
          wSum += w;
        }
      }
      out.set(m.cod, wSum > 0 ? Math.round((sum / wSum) * 1000) / 10 : null);
    }
    return out;
  }

  return out;
}

function normStr(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function parseCustomCsv(
  rawText: string,
  index: MunicipioIndexItem[],
): { values: Map<string, number>; matched: number; unmatched: number } {
  const byCod = new Set(index.map((m) => m.cod));
  const codByName = new Map(index.map((m) => [normStr(m.nombre), m.cod]));
  const values = new Map<string, number>();
  let unmatched = 0;

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    const parts = line.split(/[;\t,]/).map((p) => p.trim());
    if (parts.length < 2) continue;
    const rawKey = parts[0];
    const rawVal = parts[parts.length - 1].replace(/\s+/g, "");
    const num = Number(
      rawVal.includes(",") && !rawVal.includes(".")
        ? rawVal.replace(",", ".")
        : rawVal,
    );
    if (!Number.isFinite(num)) continue;

    const padded = rawKey.padStart(5, "0");
    if (byCod.has(padded)) {
      values.set(padded, num);
    } else {
      const hit = codByName.get(normStr(rawKey));
      if (hit) values.set(hit, num);
      else unmatched++;
    }
  }

  return { values, matched: values.size, unmatched };
}
