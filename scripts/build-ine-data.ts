import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type {
  MediasReferencia,
  MunicipioDetalle,
  MunicipioIndexItem,
  PiramideItem,
  ProvinciaData,
  SeriePoblacionItem,
  SerieRentaItem,
  ViviendasResumen,
} from "../src/lib/types";
import { fetchIecaSimaBatch } from "./sources/ieca-sima";

const OUT_DIR = path.resolve(process.cwd(), "public/data");
const PROV_DIR = path.join(OUT_DIR, "provincias");
const GISCO_URL =
  "https://gisco-services.ec.europa.eu/distribution/v2/lau/topojson/LAU_RG_01M_2024_4326.json";

const IS_SAMPLE = process.argv.includes("--sample");

interface IneDataPoint {
  Anyo: number;
  Valor: number | null;
  Secreto?: boolean;
}

interface IneMeta {
  T3_Variable?: string;
  Nombre?: string;
  Codigo?: string;
}

interface IneSeries {
  COD?: string;
  Nombre: string;
  MetaData?: IneMeta[];
  Data?: IneDataPoint[];
}

function fetchJson<T>(url: string, retries = 3): T {
  const curlBin = process.platform === "win32" ? "curl.exe" : "curl";
  let lastErr: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const raw = execFileSync(
        curlBin,
        ["-sS", "-L", "--max-time", "60", url],
        { maxBuffer: 150 * 1024 * 1024, encoding: "utf-8" },
      );
      return JSON.parse(raw) as T;
    } catch (err) {
      lastErr = err;
      console.warn(`  [reintento ${attempt}/${retries}] Error en ${url}`);
    }
  }
  throw lastErr;
}

function normalizeName(name: string): string {
  let s = name.trim();
  const commaMatch = s.match(/^(.+),\s*(El|La|Los|Las)$/i);
  if (commaMatch) {
    s = `${commaMatch[2]} ${commaMatch[1]}`;
  }
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function formatDisplayName(ineName: string): string {
  const s = ineName.trim();
  const commaMatch = s.match(/^(.+),\s*(El|La|Los|Las)$/i);
  if (commaMatch) {
    return `${commaMatch[2]} ${commaMatch[1]}`;
  }
  return s;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function roundCoords(coords: unknown): unknown {
  if (Array.isArray(coords)) {
    if (typeof coords[0] === "number" && typeof coords[1] === "number") {
      return [
        Math.round(coords[0] * 10000) / 10000,
        Math.round(coords[1] * 10000) / 10000,
      ];
    }
    return coords.map(roundCoords);
  }
  return coords;
}

const AGE_BUCKETS: Array<{ label: string; match: RegExp }> = [
  { label: "0-4", match: /^De 0 a 4 a/i },
  { label: "5-9", match: /^De 5 a 9 a/i },
  { label: "10-14", match: /^De 10 a 14 a/i },
  { label: "15-19", match: /^De 15 a 19 a/i },
  { label: "20-24", match: /^De 20 a 24 a/i },
  { label: "25-29", match: /^De 25 a 29 a/i },
  { label: "30-34", match: /^De 30 a 34 a/i },
  { label: "35-39", match: /^De 35 a 39 a/i },
  { label: "40-44", match: /^De 40 a 44 a/i },
  { label: "45-49", match: /^De 45 a 49 a/i },
  { label: "50-54", match: /^De 50 a 54 a/i },
  { label: "55-59", match: /^De 55 a 59 a/i },
  { label: "60-64", match: /^De 60 a 64 a/i },
  { label: "65-69", match: /^De 65 a 69 a/i },
  { label: "70-74", match: /^De 70 a 74 a/i },
  { label: "75-79", match: /^De 75 a 79 a/i },
  { label: "80-84", match: /^De 80 a 84 a/i },
  {
    label: "85+",
    match: /^(De 85 a 89|De 90 a 94|De 95 a 99|100 y m|85 y m)/i,
  },
];

function buildSampleData(): {
  index: MunicipioIndexItem[];
  provincia: ProvinciaData;
  medias: MediasReferencia;
} {
  const sampleBase = [
    {
      cod: "11020",
      nombre: "Jerez de la Frontera",
      pob: 213231,
      renta: 12950,
      edad: 42.1,
      viv: 79.4,
      varPob: 0.4,
      paro: 21.8,
      sup: 1188.2,
    },
    {
      cod: "11004",
      nombre: "Algeciras",
      pob: 123639,
      renta: 12640,
      edad: 41.3,
      viv: 81.2,
      varPob: 0.3,
      paro: 20.4,
      sup: 85.8,
    },
    {
      cod: "11012",
      nombre: "Cádiz",
      pob: 111811,
      renta: 15280,
      edad: 46.8,
      viv: 78.6,
      varPob: -0.7,
      paro: 19.6,
      sup: 12.3,
    },
    {
      cod: "11031",
      nombre: "San Fernando",
      pob: 94120,
      renta: 13810,
      edad: 43.2,
      viv: 84.1,
      varPob: -0.1,
      paro: 21.1,
      sup: 30.7,
    },
    {
      cod: "11027",
      nombre: "El Puerto de Santa María",
      pob: 89813,
      renta: 14650,
      edad: 43.0,
      viv: 65.4,
      varPob: 0.6,
      paro: 18.9,
      sup: 159.3,
    },
    {
      cod: "11015",
      nombre: "Chiclana de la Frontera",
      pob: 88709,
      renta: 12390,
      edad: 41.5,
      viv: 60.2,
      varPob: 1.5,
      paro: 22.0,
      sup: 205.5,
    },
    {
      cod: "11032",
      nombre: "Sanlúcar de Barrameda",
      pob: 69727,
      renta: 11420,
      edad: 41.8,
      viv: 66.8,
      varPob: 0.5,
      paro: 23.6,
      sup: 170.5,
    },
  ];

  const provincia: ProvinciaData = {};
  const index: MunicipioIndexItem[] = [];

  sampleBase.forEach((m, idx) => {
    const seriePoblacion: SeriePoblacionItem[] = Array.from(
      { length: 10 },
      (_, k) => {
        const anio = 2017 + k;
        const total = Math.round(m.pob * (1 - (9 - k) * (m.varPob / 100)));
        return {
          anio,
          total,
          hombres: Math.round(total * 0.49),
          mujeres: Math.round(total * 0.51),
        };
      },
    );
    const serieRenta: SerieRentaItem[] = [
      2019, 2020, 2021, 2022, 2023, 2024,
    ].map((anio, k) => ({
      anio,
      persona: Math.round(m.renta * (0.86 + k * 0.028)),
      hogar: Math.round(m.renta * 2.55 * (0.86 + k * 0.028)),
    }));
    const piramide: PiramideItem[] = AGE_BUCKETS.map((b, i) => {
      const base = Math.round((m.pob * Math.exp(-((i - 8) ** 2) / 30)) / 17);
      return {
        grupo: b.label,
        hombres: Math.round(base * 0.49),
        mujeres: Math.round(base * 0.51),
      };
    });
    const vivTot = Math.round(m.pob / 1.9);
    const vivPrinc = Math.round(vivTot * (m.viv / 100));
    const vivNoPrinc = vivTot - vivPrinc;
    const vivSec = Math.round(vivNoPrinc * 0.6);

    const item: MunicipioIndexItem = {
      cod: m.cod,
      nombre: m.nombre,
      cpro: "11",
      prov: "Cádiz",
      ccaa: "Andalucía",
      pob: m.pob,
      varPob: m.varPob,
      renta: m.renta,
      edadMedia: m.edad,
      vivPrincipalesPct: m.viv,
      tasaParo: m.paro,
      densidad: round1(m.pob / m.sup),
      rankPob: idx + 1,
    };
    index.push(item);
    provincia[m.cod] = {
      ...item,
      rentaHogar: Math.round(m.renta * 2.55),
      seriePoblacion,
      serieRenta,
      piramide,
      viviendas: {
        principales: vivPrinc,
        secundarias: vivSec,
        vacias: vivNoPrinc - vivSec,
        noPrincipales: vivNoPrinc,
        totales: vivTot,
        anio: 2011,
      },
      ieca: null,
    };
  });

  const medias: MediasReferencia = {
    provincia: {
      cpro: "11",
      nombre: "Cádiz",
      municipios: index.length,
      pobTotal: index.reduce((acc, m) => acc + m.pob, 0),
      pobMedia: Math.round(
        index.reduce((acc, m) => acc + m.pob, 0) / index.length,
      ),
      varPob: 0.4,
      renta: 12980,
      edadMedia: 42.9,
      vivPrincipalesPct: 73.2,
      tasaParo: 20.8,
      densidad: 169.5,
      anioPob: 2026,
      anioRenta: 2024,
      anioVivienda: 2011,
      anioParo: 2025,
    },
    espana: {
      pobMedia: 5980,
      varPob: 0.9,
      renta: 14790,
      edadMedia: 44.3,
      vivPrincipalesPct: 71.5,
      tasaParo: 11.3,
      densidad: 96.2,
    },
    fuentes: ["Datos de muestra (modo --sample)"],
    actualizado: new Date().toISOString().slice(0, 10),
    modoDatos: "sample",
  };

  return { index, provincia, medias };
}

async function buildRealData(): Promise<{
  index: MunicipioIndexItem[];
  provincia: ProvinciaData;
  medias: MediasReferencia;
}> {
  console.log("1/6 Descargando Padrón municipal de Cádiz (INE tabla 2864)...");
  const t2864 = fetchJson<IneSeries[]>(
    "https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/2864?nult=10&tip=AM",
  );

  const byCod = new Map<
    string,
    {
      cod: string;
      nombre: string;
      normName: string;
      pobByYear: Map<
        number,
        { total?: number; hombres?: number; mujeres?: number }
      >;
    }
  >();

  let provPobTotal = 0;
  let provVarPob: number | null = null;
  let anioPobMax = 2025;

  for (const s of t2864) {
    const meta = s.MetaData ?? [];
    const muniMeta = meta.find((m) => m.T3_Variable === "Municipios");
    const sexoMeta = meta.find((m) => m.T3_Variable === "Sexo");
    const sexo = sexoMeta?.Nombre ?? "";

    if (!muniMeta) {
      if (sexo === "Total" && s.Data?.length) {
        const sorted = [...s.Data]
          .filter((d) => d.Valor !== null)
          .sort((a, b) => a.Anyo - b.Anyo);
        const last = sorted[sorted.length - 1];
        const prev = sorted[sorted.length - 2];
        if (last?.Valor) {
          provPobTotal = Math.round(last.Valor);
          anioPobMax = last.Anyo;
        }
        if (last?.Valor && prev?.Valor) {
          provVarPob = round1(((last.Valor - prev.Valor) / prev.Valor) * 100);
        }
      }
      continue;
    }

    const cod = String(muniMeta.Codigo ?? "").padStart(5, "0");
    if (!cod.startsWith("11") || cod.length !== 5) continue;

    const rawName = muniMeta.Nombre ?? "";
    let entry = byCod.get(cod);
    if (!entry) {
      entry = {
        cod,
        nombre: formatDisplayName(rawName),
        normName: normalizeName(rawName),
        pobByYear: new Map(),
      };
      byCod.set(cod, entry);
    }

    for (const pt of s.Data ?? []) {
      if (pt.Valor === null || pt.Valor === undefined) continue;
      const yr = entry.pobByYear.get(pt.Anyo) ?? {};
      if (sexo === "Total") yr.total = Math.round(pt.Valor);
      else if (sexo === "Hombres") yr.hombres = Math.round(pt.Valor);
      else if (sexo === "Mujeres") yr.mujeres = Math.round(pt.Valor);
      entry.pobByYear.set(pt.Anyo, yr);
    }
  }

  const codByNormName = new Map<string, string>();
  for (const m of byCod.values()) {
    codByNormName.set(m.normName, m.cod);
  }
  console.log(
    `   -> ${byCod.size} municipios de Cádiz identificados (último año: ${anioPobMax}).`,
  );

  console.log("2/6 Descargando Atlas de Renta de Cádiz (INE tabla 30944)...");
  const t30944 = fetchJson<IneSeries[]>(
    "https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/30944?nult=8",
  );

  const rentaByCod = new Map<
    string,
    Map<number, { persona: number | null; hogar: number | null }>
  >();
  let anioRentaMax = 2024;

  for (const s of t30944) {
    if (/distrito|secci[oó]n/i.test(s.Nombre)) continue;
    const isPersona = s.Nombre.includes("Renta neta media por persona");
    const isHogar = s.Nombre.includes("Renta neta media por hogar");
    if (!isPersona && !isHogar) continue;

    const rawMuni = s.Nombre.split(".")[0]?.trim() ?? "";
    const cod = codByNormName.get(normalizeName(rawMuni));
    if (!cod) continue;

    const yrMap =
      rentaByCod.get(cod) ??
      new Map<number, { persona: number | null; hogar: number | null }>();
    for (const pt of s.Data ?? []) {
      if (pt.Valor === null || pt.Valor === undefined || pt.Secreto) continue;
      if (pt.Anyo > anioRentaMax) anioRentaMax = pt.Anyo;
      const cur = yrMap.get(pt.Anyo) ?? { persona: null, hogar: null };
      if (isPersona) cur.persona = Math.round(pt.Valor);
      if (isHogar) cur.hogar = Math.round(pt.Valor);
      yrMap.set(pt.Anyo, cur);
    }
    rentaByCod.set(cod, yrMap);
  }

  console.log(
    "3/6 Descargando Indicadores demográficos de Cádiz (INE tabla 30952)...",
  );
  const t30952 = fetchJson<IneSeries[]>(
    "https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/30952?nult=1",
  );

  const edadByCod = new Map<string, number>();
  for (const s of t30952) {
    if (/distrito|secci[oó]n/i.test(s.Nombre)) continue;
    if (!s.Nombre.includes("Edad media de la población")) continue;
    const rawMuni = s.Nombre.split(".")[0]?.trim() ?? "";
    const cod = codByNormName.get(normalizeName(rawMuni));
    const val = s.Data?.[0]?.Valor;
    if (cod && val !== null && val !== undefined) {
      edadByCod.set(cod, round1(val));
    }
  }

  console.log(
    "4/6 Descargando Pirámide quinquenal de Cádiz (INE tabla 33740)...",
  );
  const t33740 = fetchJson<IneSeries[]>(
    "https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/33740?nult=1",
  );

  const piramideByCod = new Map<
    string,
    Map<string, { hombres: number; mujeres: number }>
  >();
  for (const s of t33740) {
    const parts = s.Nombre.split(".")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length < 4) continue;
    if (parts.some((p) => p === "Española" || p === "Extranjera")) continue;

    const sexoStr = parts.find((p) => p === "Hombres" || p === "Mujeres");
    if (!sexoStr) continue;

    const edadPart = parts.find((p) =>
      AGE_BUCKETS.some((b) => b.match.test(p)),
    );
    if (!edadPart) continue;
    const bucket = AGE_BUCKETS.find((b) => b.match.test(edadPart))!;

    let cod: string | undefined;
    for (const p of parts) {
      const hit = codByNormName.get(normalizeName(p));
      if (hit) {
        cod = hit;
        break;
      }
    }
    if (!cod) continue;

    const val = s.Data?.[0]?.Valor ?? 0;
    const bMap =
      piramideByCod.get(cod) ??
      new Map<string, { hombres: number; mujeres: number }>();
    const cur = bMap.get(bucket.label) ?? { hombres: 0, mujeres: 0 };
    if (sexoStr === "Hombres") cur.hombres += Math.round(val);
    else cur.mujeres += Math.round(val);
    bMap.set(bucket.label, cur);
    piramideByCod.set(cod, bMap);
  }

  console.log(
    "5/6 Descargando Censo de Viviendas por municipios (INE tabla 3456)...",
  );
  const t3456 = fetchJson<IneSeries[]>(
    "https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/3456?nult=1",
  );

  const vivByCod = new Map<
    string,
    {
      principales?: number;
      secundarias?: number;
      vacias?: number;
      noPrincipales?: number;
      totales?: number;
      anio: number;
    }
  >();
  let anioVivienda = 2011;

  for (const s of t3456) {
    const rawMuni = s.Nombre.split(".")[0]?.trim() ?? "";
    const cod = codByNormName.get(normalizeName(rawMuni));
    if (!cod) continue;

    const pt = s.Data?.[0];
    if (!pt || pt.Valor === null || pt.Valor === undefined) continue;
    anioVivienda = pt.Anyo;

    const cur = vivByCod.get(cod) ?? { anio: pt.Anyo };
    if (s.Nombre.includes("Vivienda principal."))
      cur.principales = Math.round(pt.Valor);
    else if (s.Nombre.includes("Vivienda secundaria."))
      cur.secundarias = Math.round(pt.Valor);
    else if (s.Nombre.includes("Vivienda vacía."))
      cur.vacias = Math.round(pt.Valor);
    else if (s.Nombre.includes("Vivienda no principal."))
      cur.noPrincipales = Math.round(pt.Valor);
    else if (s.Nombre.includes("Total viviendas."))
      cur.totales = Math.round(pt.Valor);
    vivByCod.set(cod, cur);
  }

  console.log(
    "6/6 Descargando fichas municipales del IECA (SIMA) para los 45 municipios...",
  );
  const iecaByCod = await fetchIecaSimaBatch([...byCod.keys()], 6);
  console.log(`   -> ${iecaByCod.size}/${byCod.size} fichas SIMA procesadas.`);

  // Ensamblar detalle e índice
  const detalles: MunicipioDetalle[] = [];

  for (const m of byCod.values()) {
    const seriePoblacion: SeriePoblacionItem[] = [...m.pobByYear.entries()]
      .filter(([, v]) => v.total !== undefined)
      .sort((a, b) => a[0] - b[0])
      .map(([anio, v]) => ({
        anio,
        total: v.total!,
        hombres: v.hombres,
        mujeres: v.mujeres,
      }));

    const latestPob = seriePoblacion[seriePoblacion.length - 1]?.total ?? 0;
    const prevPob = seriePoblacion[seriePoblacion.length - 2]?.total;
    const varPob =
      prevPob && prevPob > 0
        ? round1(((latestPob - prevPob) / prevPob) * 100)
        : null;

    const rMap = rentaByCod.get(m.cod);
    const serieRenta: SerieRentaItem[] = rMap
      ? [...rMap.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([anio, v]) => ({ anio, persona: v.persona, hogar: v.hogar }))
      : [];
    const latestRenta = [...serieRenta]
      .reverse()
      .find((r) => r.persona !== null);

    const pMap = piramideByCod.get(m.cod);
    const piramide: PiramideItem[] = AGE_BUCKETS.map((b) => {
      const v = pMap?.get(b.label);
      return {
        grupo: b.label,
        hombres: v?.hombres ?? 0,
        mujeres: v?.mujeres ?? 0,
      };
    });

    const vRaw = vivByCod.get(m.cod);
    let viviendas: ViviendasResumen | null = null;
    let vivPrincipalesPct: number | null = null;
    if (
      vRaw &&
      vRaw.principales !== undefined &&
      vRaw.noPrincipales !== undefined
    ) {
      const totales = vRaw.totales ?? vRaw.principales + vRaw.noPrincipales;
      const secundarias = vRaw.secundarias ?? 0;
      const vacias =
        vRaw.vacias ?? Math.max(0, vRaw.noPrincipales - secundarias);
      viviendas = {
        principales: vRaw.principales,
        secundarias,
        vacias,
        noPrincipales: vRaw.noPrincipales,
        totales,
        anio: vRaw.anio,
      };
      if (totales > 0) {
        vivPrincipalesPct = round1((vRaw.principales / totales) * 100);
      }
    }

    const ieca = iecaByCod.get(m.cod) ?? null;
    const tasaParo = ieca?.tasaParo ?? null;
    const densidad =
      ieca?.superficieKm2 && ieca.superficieKm2 > 0
        ? round1(latestPob / ieca.superficieKm2)
        : null;

    detalles.push({
      cod: m.cod,
      nombre: m.nombre,
      cpro: "11",
      prov: "Cádiz",
      ccaa: "Andalucía",
      pob: latestPob,
      varPob,
      renta: latestRenta?.persona ?? null,
      rentaHogar: latestRenta?.hogar ?? null,
      edadMedia: edadByCod.get(m.cod) ?? null,
      vivPrincipalesPct,
      tasaParo,
      densidad,
      rankPob: 0,
      seriePoblacion,
      serieRenta,
      piramide,
      viviendas,
      ieca,
    });
  }

  detalles.sort((a, b) => b.pob - a.pob);
  detalles.forEach((d, idx) => {
    d.rankPob = idx + 1;
  });

  const provincia: ProvinciaData = {};
  const index: MunicipioIndexItem[] = [];
  for (const d of detalles) {
    provincia[d.cod] = d;
    index.push({
      cod: d.cod,
      nombre: d.nombre,
      cpro: d.cpro,
      prov: d.prov,
      ccaa: d.ccaa,
      pob: d.pob,
      varPob: d.varPob,
      renta: d.renta,
      edadMedia: d.edadMedia,
      vivPrincipalesPct: d.vivPrincipalesPct,
      tasaParo: d.tasaParo,
      densidad: d.densidad,
      rankPob: d.rankPob,
    });
  }

  const weightedAvg = (
    getter: (m: MunicipioIndexItem) => number | null,
  ): number | null => {
    let sumW = 0;
    let sumVal = 0;
    for (const m of index) {
      const v = getter(m);
      if (v === null || m.pob <= 0) continue;
      sumVal += v * m.pob;
      sumW += m.pob;
    }
    return sumW > 0 ? sumVal / sumW : null;
  };

  const sumPob = provPobTotal || index.reduce((acc, m) => acc + m.pob, 0);
  const sumSup = detalles.reduce(
    (acc, d) => acc + (d.ieca?.superficieKm2 ?? 0),
    0,
  );
  const provRenta = weightedAvg((m) => m.renta);
  const provEdad = weightedAvg((m) => m.edadMedia);
  const provViv = weightedAvg((m) => m.vivPrincipalesPct);
  const provParo = weightedAvg((m) => m.tasaParo);

  const medias: MediasReferencia = {
    provincia: {
      cpro: "11",
      nombre: "Cádiz",
      municipios: index.length,
      pobTotal: sumPob,
      pobMedia: Math.round(sumPob / index.length),
      varPob: provVarPob,
      renta: provRenta !== null ? Math.round(provRenta) : null,
      edadMedia: provEdad !== null ? round1(provEdad) : null,
      vivPrincipalesPct: provViv !== null ? round1(provViv) : null,
      tasaParo: provParo !== null ? round1(provParo) : null,
      densidad: sumSup > 0 ? round1(sumPob / sumSup) : null,
      anioPob: anioPobMax,
      anioRenta: anioRentaMax,
      anioVivienda,
      anioParo: 2025,
    },
    espana: {
      pobMedia: 5980,
      varPob: 0.9,
      renta: 14790,
      edadMedia: 44.3,
      vivPrincipalesPct: 71.5,
      tasaParo: 11.3,
      densidad: 96.2,
    },
    fuentes: [
      `INE — Cifras Oficiales de Población (tabla 2864, hasta ${anioPobMax})`,
      `INE — Atlas de Distribución de Renta de los Hogares (tablas 30944 y 30952, ${anioRentaMax})`,
      "INE — Estadística del Padrón Continuo por sexo y edad (tabla 33740)",
      `INE — Censo de Viviendas por municipio (tabla 3456, ${anioVivienda})`,
      "IECA — Sistema de Información Multiterritorial de Andalucía (SIMA, 2024–2025)",
      "Eurostat GISCO — LAU 2024 (1:1M) para geometrías municipales",
    ],
    actualizado: new Date().toISOString().slice(0, 10),
    modoDatos: "ine-real",
  };

  return { index, provincia, medias };
}

function buildCadizGeoJson(index: MunicipioIndexItem[]): number {
  const geoOutPath = path.join(OUT_DIR, "cadiz-municipios.geojson");
  if (fs.existsSync(geoOutPath)) {
    const existing = JSON.parse(fs.readFileSync(geoOutPath, "utf-8"));
    if (Array.isArray(existing.features) && existing.features.length >= 45) {
      console.log(
        `Reutilizando cadiz-municipios.geojson (${existing.features.length} polígonos).`,
      );
      return existing.features.length;
    }
  }

  console.log(
    "Descargando geometrías municipales de Eurostat GISCO (LAU 2024)...",
  );
  const topo = fetchJson<Topology>(GISCO_URL);
  const objKey = Object.keys(topo.objects)[0];
  const fc = feature(topo, topo.objects[objKey] as GeometryCollection);

  const nameByCod = new Map(index.map((m) => [m.cod, m.nombre]));

  const cadizFeatures = fc.features
    .filter((f) => {
      const props = (f.properties ?? {}) as Record<string, unknown>;
      const giscoId = String(props.GISCO_ID ?? "");
      const lauId = String(props.LAU_ID ?? "");
      return (
        giscoId.startsWith("ES_11") ||
        (String(props.CNTR_CODE ?? "") === "ES" && lauId.startsWith("11"))
      );
    })
    .map((f) => {
      const props = (f.properties ?? {}) as Record<string, unknown>;
      const rawCod = props.GISCO_ID
        ? String(props.GISCO_ID).replace(/^ES_/, "")
        : String(props.LAU_ID ?? "");
      const codIne = rawCod.padStart(5, "0");
      const displayName =
        nameByCod.get(codIne) ??
        formatDisplayName(String(props.LAU_NAME ?? codIne));
      return {
        type: "Feature",
        properties: { codIne, name: displayName },
        geometry: {
          type: f.geometry.type,
          coordinates: roundCoords(
            (f.geometry as { coordinates: unknown }).coordinates,
          ),
        },
      };
    });

  fs.writeFileSync(
    geoOutPath,
    JSON.stringify({ type: "FeatureCollection", features: cadizFeatures }),
    "utf-8",
  );
  const kb = (fs.statSync(geoOutPath).size / 1024).toFixed(1);
  console.log(`   -> ${cadizFeatures.length} polígonos guardados (${kb} KB).`);
  return cadizFeatures.length;
}

async function main() {
  fs.mkdirSync(PROV_DIR, { recursive: true });

  const { index, provincia, medias } = IS_SAMPLE
    ? buildSampleData()
    : await buildRealData();

  fs.writeFileSync(
    path.join(OUT_DIR, "index-municipios.json"),
    JSON.stringify(index, null, 2),
    "utf-8",
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "medias-referencia.json"),
    JSON.stringify(medias, null, 2),
    "utf-8",
  );
  fs.writeFileSync(
    path.join(PROV_DIR, "11.json"),
    JSON.stringify(provincia),
    "utf-8",
  );

  let geoCount = 0;
  try {
    geoCount = buildCadizGeoJson(index);
  } catch (err) {
    console.error(
      "Aviso: no se pudo descargar el GeoJSON de Eurostat GISCO:",
      err,
    );
  }

  const validCodes = index.every((m) => /^11\d{3}$/.test(m.cod));
  const withRenta = index.filter((m) => m.renta !== null).length;
  const withEdad = index.filter((m) => m.edadMedia !== null).length;
  const withViv = index.filter((m) => m.vivPrincipalesPct !== null).length;
  const withParo = index.filter((m) => m.tasaParo !== null).length;
  const withDens = index.filter((m) => m.densidad !== null).length;
  const withPiramide = Object.values(provincia).filter((m) =>
    m.piramide.some((p) => p.hombres > 0 || p.mujeres > 0),
  ).length;
  const withSectores = Object.values(provincia).filter(
    (m) => (m.ieca?.sectoresTop.length ?? 0) > 0,
  ).length;

  console.log("\n=== Validación ETL DataMuni Cádiz (INE + IECA SIMA) ===");
  console.log(`Modo: ${medias.modoDatos}`);
  console.log(`Municipios generados: ${index.length}`);
  console.log(`Códigos INE 5 dígitos (11XXX): ${validCodes ? "OK" : "ERROR"}`);
  console.log(`Cobertura Renta (INE): ${withRenta}/${index.length}`);
  console.log(`Cobertura Edad media (INE): ${withEdad}/${index.length}`);
  console.log(`Cobertura Pirámide (INE): ${withPiramide}/${index.length}`);
  console.log(`Cobertura Viviendas (INE): ${withViv}/${index.length}`);
  console.log(`Cobertura Tasa Paro (IECA): ${withParo}/${index.length}`);
  console.log(`Cobertura Densidad (IECA): ${withDens}/${index.length}`);
  console.log(
    `Cobertura Sectores empresas (IECA): ${withSectores}/${index.length}`,
  );
  console.log(`Polígonos GeoJSON: ${geoCount}/${index.length}`);

  if (!validCodes || index.length === 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
