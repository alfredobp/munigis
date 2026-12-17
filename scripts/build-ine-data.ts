import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type {
  IecaResumen,
  MediasReferencia,
  MediaTerritorial,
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
const GEO_DIR = path.join(OUT_DIR, "geo");
const CACHE_DIR = path.resolve(process.cwd(), ".cache");
const GISCO_URL =
  "https://gisco-services.ec.europa.eu/distribution/v2/lau/topojson/LAU_RG_01M_2024_4326.json";

const PROVINCIAS_ANDALUCIA = [
  {
    cpro: "04",
    nombre: "Almería",
    padron: 2857,
    renta: 30842,
    demo: 30850,
    piramide: 33645,
  },
  {
    cpro: "11",
    nombre: "Cádiz",
    padron: 2864,
    renta: 30944,
    demo: 30952,
    piramide: 33740,
  },
  {
    cpro: "14",
    nombre: "Córdoba",
    padron: 2901,
    renta: 30980,
    demo: 30988,
    piramide: 33764,
  },
  {
    cpro: "18",
    nombre: "Granada",
    padron: 2871,
    renta: 31025,
    demo: 31033,
    piramide: 33794,
  },
  {
    cpro: "21",
    nombre: "Huelva",
    padron: 2874,
    renta: 31043,
    demo: 31051,
    piramide: 33806,
  },
  {
    cpro: "23",
    nombre: "Jaén",
    padron: 2876,
    renta: 31061,
    demo: 31069,
    piramide: 33818,
  },
  {
    cpro: "29",
    nombre: "Málaga",
    padron: 2882,
    renta: 31106,
    demo: 31114,
    piramide: 33848,
  },
  {
    cpro: "41",
    nombre: "Sevilla",
    padron: 2895,
    renta: 31205,
    demo: 31213,
    piramide: 33914,
  },
] as const;

const CPRO_SET = new Set<string>(PROVINCIAS_ANDALUCIA.map((p) => p.cpro));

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
        ["-sS", "-L", "--max-time", "90", url],
        { maxBuffer: 200 * 1024 * 1024, encoding: "utf-8" },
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

function weightedAvg(
  items: MunicipioDetalle[],
  getter: (m: MunicipioDetalle) => number | null,
): number | null {
  let sumW = 0;
  let sumVal = 0;
  for (const m of items) {
    const v = getter(m);
    if (v === null || m.pob <= 0) continue;
    sumVal += v * m.pob;
    sumW += m.pob;
  }
  return sumW > 0 ? sumVal / sumW : null;
}

function buildMediaTerritorial(
  cpro: string,
  nombre: string,
  items: MunicipioDetalle[],
  pobTotalOverride: number | null,
  varPobOverride: number | null,
  anioPob: number,
  anioRenta: number,
  anioVivienda: number,
): MediaTerritorial {
  const sumPob = pobTotalOverride || items.reduce((a, m) => a + m.pob, 0);
  const sumSup = items.reduce((a, m) => a + (m.ieca?.superficieKm2 ?? 0), 0);
  const r = weightedAvg(items, (m) => m.renta);
  const e = weightedAvg(items, (m) => m.edadMedia);
  const v = weightedAvg(items, (m) => m.vivPrincipalesPct);
  const p = weightedAvg(items, (m) => m.tasaParo);
  const vp = varPobOverride ?? weightedAvg(items, (m) => m.varPob);

  return {
    cpro,
    nombre,
    municipios: items.length,
    pobTotal: sumPob,
    pobMedia: items.length ? Math.round(sumPob / items.length) : 0,
    varPob: vp !== null ? round1(vp) : null,
    renta: r !== null ? Math.round(r) : null,
    edadMedia: e !== null ? round1(e) : null,
    vivPrincipalesPct: v !== null ? round1(v) : null,
    tasaParo: p !== null ? round1(p) : null,
    densidad: sumSup > 0 ? round1(sumPob / sumSup) : null,
    anioPob,
    anioRenta,
    anioVivienda,
    anioParo: 2025,
  };
}

async function main() {
  fs.mkdirSync(PROV_DIR, { recursive: true });
  fs.mkdirSync(GEO_DIR, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  // 1. Descargar Censo de Viviendas (tabla 3456) una sola vez para toda España
  console.log("Descargando Censo de Viviendas municipal (INE tabla 3456)...");
  const t3456 = fetchJson<IneSeries[]>(
    "https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/3456?nult=1",
  );

  // Indexar 3456 por nombre normalizado (puede haber homónimos en España, pero en Andalucía casi ninguno; validamos al cruzar)
  const vivByNormName = new Map<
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
    const norm = normalizeName(rawMuni);
    if (!norm) continue;
    const pt = s.Data?.[0];
    if (!pt || pt.Valor === null || pt.Valor === undefined) continue;
    anioVivienda = pt.Anyo;
    const cur = vivByNormName.get(norm) ?? { anio: pt.Anyo };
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
    vivByNormName.set(norm, cur);
  }

  let anioPobGlobal = 2026;
  let anioRentaGlobal = 2024;
  const allDetalles: MunicipioDetalle[] = [];
  const provMetaStats = new Map<
    string,
    { pobTotal: number; varPob: number | null }
  >();

  // 2. Recorrer las 8 provincias de Andalucía
  for (const provCfg of PROVINCIAS_ANDALUCIA) {
    console.log(`\n=== Procesando ${provCfg.nombre} (${provCfg.cpro}) ===`);

    console.log(`  [1/4] Padrón (${provCfg.padron})...`);
    const tPadron = fetchJson<IneSeries[]>(
      `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/${provCfg.padron}?nult=10&tip=AM`,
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

    for (const s of tPadron) {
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
            if (last.Anyo > anioPobGlobal) anioPobGlobal = last.Anyo;
          }
          if (last?.Valor && prev?.Valor) {
            provVarPob = round1(((last.Valor - prev.Valor) / prev.Valor) * 100);
          }
        }
        continue;
      }

      const cod = String(muniMeta.Codigo ?? "").padStart(5, "0");
      if (!cod.startsWith(provCfg.cpro) || cod.length !== 5) continue;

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

    provMetaStats.set(provCfg.cpro, {
      pobTotal: provPobTotal,
      varPob: provVarPob,
    });
    const codByNormName = new Map<string, string>();
    for (const m of byCod.values()) codByNormName.set(m.normName, m.cod);
    console.log(`        -> ${byCod.size} municipios.`);

    console.log(`  [2/4] Atlas de Renta (${provCfg.renta})...`);
    const tRenta = fetchJson<IneSeries[]>(
      `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/${provCfg.renta}?nult=8`,
    );
    const rentaByCod = new Map<
      string,
      Map<number, { persona: number | null; hogar: number | null }>
    >();
    for (const s of tRenta) {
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
        if (pt.Anyo > anioRentaGlobal) anioRentaGlobal = pt.Anyo;
        const cur = yrMap.get(pt.Anyo) ?? { persona: null, hogar: null };
        if (isPersona) cur.persona = Math.round(pt.Valor);
        if (isHogar) cur.hogar = Math.round(pt.Valor);
        yrMap.set(pt.Anyo, cur);
      }
      rentaByCod.set(cod, yrMap);
    }

    console.log(`  [3/4] Edad media (${provCfg.demo})...`);
    const tDemo = fetchJson<IneSeries[]>(
      `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/${provCfg.demo}?nult=1`,
    );
    const edadByCod = new Map<string, number>();
    for (const s of tDemo) {
      if (/distrito|secci[oó]n/i.test(s.Nombre)) continue;
      if (!s.Nombre.includes("Edad media de la población")) continue;
      const rawMuni = s.Nombre.split(".")[0]?.trim() ?? "";
      const cod = codByNormName.get(normalizeName(rawMuni));
      const val = s.Data?.[0]?.Valor;
      if (cod && val !== null && val !== undefined) {
        edadByCod.set(cod, round1(val));
      }
    }

    console.log(`  [4/4] Pirámide quinquenal (${provCfg.piramide})...`);
    const tPir = fetchJson<IneSeries[]>(
      `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/${provCfg.piramide}?nult=1`,
    );
    const piramideByCod = new Map<
      string,
      Map<string, { hombres: number; mujeres: number }>
    >();
    for (const s of tPir) {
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

    // Ensamblar municipios de esta provincia
    const provDetalles: MunicipioDetalle[] = [];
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

      const vRaw = vivByNormName.get(m.normName);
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
        if (totales > 0)
          vivPrincipalesPct = round1((vRaw.principales / totales) * 100);
      }

      provDetalles.push({
        cod: m.cod,
        nombre: m.nombre,
        cpro: provCfg.cpro,
        prov: provCfg.nombre,
        ccaa: "Andalucía",
        pob: latestPob,
        varPob,
        renta: latestRenta?.persona ?? null,
        rentaHogar: latestRenta?.hogar ?? null,
        edadMedia: edadByCod.get(m.cod) ?? null,
        vivPrincipalesPct,
        tasaParo: null,
        densidad: null,
        rankPob: 0,
        rankProv: 0,
        seriePoblacion,
        serieRenta,
        piramide,
        viviendas,
        ieca: null,
      });
    }

    provDetalles.sort((a, b) => b.pob - a.pob);
    provDetalles.forEach((d, idx) => {
      d.rankProv = idx + 1;
    });
    allDetalles.push(...provDetalles);
  }

  // 3. Descargar fichas IECA SIMA para todos los municipios de Andalucía (con caché local)
  const simaCachePath = path.join(CACHE_DIR, "ieca-sima-andalucia.json");
  let iecaMap: Map<string, IecaResumen>;

  if (
    fs.existsSync(simaCachePath) &&
    !process.argv.includes("--refresh-sima")
  ) {
    const cached = JSON.parse(
      fs.readFileSync(simaCachePath, "utf-8"),
    ) as Record<string, IecaResumen>;
    iecaMap = new Map(Object.entries(cached));
    const missing = allDetalles
      .map((d) => d.cod)
      .filter((c) => !iecaMap.has(c));
    if (missing.length > 0) {
      console.log(`\nDescargando ${missing.length} fichas SIMA faltantes...`);
      const extra = await fetchIecaSimaBatch(missing, 14);
      for (const [k, v] of extra) iecaMap.set(k, v);
      fs.writeFileSync(
        simaCachePath,
        JSON.stringify(Object.fromEntries(iecaMap)),
        "utf-8",
      );
    } else {
      console.log(
        `\nReutilizando caché IECA SIMA (${iecaMap.size} municipios).`,
      );
    }
  } else {
    console.log(
      `\nDescargando fichas IECA SIMA para ${allDetalles.length} municipios de Andalucía...`,
    );
    iecaMap = await fetchIecaSimaBatch(
      allDetalles.map((d) => d.cod),
      16,
    );
    fs.writeFileSync(
      simaCachePath,
      JSON.stringify(Object.fromEntries(iecaMap)),
      "utf-8",
    );
    console.log(
      `   -> ${iecaMap.size}/${allDetalles.length} fichas SIMA descargadas.`,
    );
  }

  // Integrar IECA y calcular ranking regional
  allDetalles.sort((a, b) => b.pob - a.pob);
  allDetalles.forEach((d, idx) => {
    d.rankPob = idx + 1;
    const ieca = iecaMap.get(d.cod) ?? null;
    d.ieca = ieca;
    d.tasaParo = ieca?.tasaParo ?? null;
    d.densidad =
      ieca?.superficieKm2 && ieca.superficieKm2 > 0
        ? round1(d.pob / ieca.superficieKm2)
        : null;
  });

  // 4. Escribir provincias/{cpro}.json + index-municipios.json + medias-referencia.json
  const byProv = new Map<string, MunicipioDetalle[]>();
  for (const d of allDetalles) {
    const arr = byProv.get(d.cpro) ?? [];
    arr.push(d);
    byProv.set(d.cpro, arr);
  }

  const provinciasMedias: Record<string, MediaTerritorial> = {};
  for (const provCfg of PROVINCIAS_ANDALUCIA) {
    const list = byProv.get(provCfg.cpro) ?? [];
    const provObj: ProvinciaData = {};
    for (const d of list) provObj[d.cod] = d;
    fs.writeFileSync(
      path.join(PROV_DIR, `${provCfg.cpro}.json`),
      JSON.stringify(provObj),
      "utf-8",
    );

    const stats = provMetaStats.get(provCfg.cpro);
    provinciasMedias[provCfg.cpro] = buildMediaTerritorial(
      provCfg.cpro,
      provCfg.nombre,
      list,
      stats?.pobTotal ?? null,
      stats?.varPob ?? null,
      anioPobGlobal,
      anioRentaGlobal,
      anioVivienda,
    );
  }

  const index: MunicipioIndexItem[] = allDetalles.map((d) => ({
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
    rankProv: d.rankProv,
  }));

  const andaluciaMedia = buildMediaTerritorial(
    "01",
    "Andalucía",
    allDetalles,
    Object.values(provinciasMedias).reduce((a, p) => a + p.pobTotal, 0),
    null,
    anioPobGlobal,
    anioRentaGlobal,
    anioVivienda,
  );

  const medias: MediasReferencia = {
    andalucia: andaluciaMedia,
    provincias: provinciasMedias,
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
      `INE — Cifras Oficiales de Población (8 provincias andaluzas, hasta ${anioPobGlobal})`,
      `INE — Atlas de Distribución de Renta de los Hogares (ADRH, ${anioRentaGlobal})`,
      "INE — Estadística del Padrón Continuo por sexo y edad quinquenal",
      `INE — Censo de Viviendas por municipio (tabla 3456, ${anioVivienda})`,
      "IECA — Sistema de Información Multiterritorial de Andalucía (SIMA, 2024–2025)",
      "Eurostat GISCO — LAU 2024 (1:1M) para geometrías municipales",
    ],
    actualizado: new Date().toISOString().slice(0, 10),
    modoDatos: "ine-real",
  };

  fs.writeFileSync(
    path.join(OUT_DIR, "index-municipios.json"),
    JSON.stringify(index),
    "utf-8",
  );
  fs.writeFileSync(
    path.join(OUT_DIR, "medias-referencia.json"),
    JSON.stringify(medias, null, 2),
    "utf-8",
  );

  // 5. Generar 8 GeoJSON provinciales en public/data/geo/{cpro}.geojson
  const allGeoReady = PROVINCIAS_ANDALUCIA.every((p) =>
    fs.existsSync(path.join(GEO_DIR, `${p.cpro}.geojson`)),
  );
  let totalGeo = 0;

  if (!allGeoReady) {
    console.log(
      "\nDescargando geometrías municipales de Eurostat GISCO (LAU 2024)...",
    );
    const topo = fetchJson<Topology>(GISCO_URL);
    const objKey = Object.keys(topo.objects)[0];
    const fc = feature(topo, topo.objects[objKey] as GeometryCollection);
    const nameByCod = new Map(index.map((m) => [m.cod, m.nombre]));

    const featuresByProv = new Map<string, unknown[]>();
    for (const f of fc.features) {
      const props = (f.properties ?? {}) as Record<string, unknown>;
      const giscoId = String(props.GISCO_ID ?? "");
      if (!giscoId.startsWith("ES_")) continue;
      const codIne = giscoId.replace(/^ES_/, "").padStart(5, "0");
      const cpro = codIne.slice(0, 2);
      if (!CPRO_SET.has(cpro)) continue;

      const arr = featuresByProv.get(cpro) ?? [];
      arr.push({
        type: "Feature",
        properties: {
          codIne,
          name:
            nameByCod.get(codIne) ??
            formatDisplayName(String(props.LAU_NAME ?? codIne)),
        },
        geometry: {
          type: f.geometry.type,
          coordinates: roundCoords(
            (f.geometry as { coordinates: unknown }).coordinates,
          ),
        },
      });
      featuresByProv.set(cpro, arr);
    }

    for (const provCfg of PROVINCIAS_ANDALUCIA) {
      const feats = featuresByProv.get(provCfg.cpro) ?? [];
      totalGeo += feats.length;
      const outPath = path.join(GEO_DIR, `${provCfg.cpro}.geojson`);
      fs.writeFileSync(
        outPath,
        JSON.stringify({ type: "FeatureCollection", features: feats }),
        "utf-8",
      );
      console.log(
        `   -> geo/${provCfg.cpro}.geojson: ${feats.length} polígonos.`,
      );
    }
  } else {
    for (const provCfg of PROVINCIAS_ANDALUCIA) {
      const g = JSON.parse(
        fs.readFileSync(path.join(GEO_DIR, `${provCfg.cpro}.geojson`), "utf-8"),
      );
      totalGeo += g.features.length;
    }
    console.log(
      `\nReutilizando 8 GeoJSON provinciales (${totalGeo} polígonos).`,
    );
  }

  // Validación final
  const withRenta = index.filter((m) => m.renta !== null).length;
  const withEdad = index.filter((m) => m.edadMedia !== null).length;
  const withParo = index.filter((m) => m.tasaParo !== null).length;
  const withDens = index.filter((m) => m.densidad !== null).length;
  const withPir = allDetalles.filter((m) =>
    m.piramide.some((p) => p.hombres > 0 || p.mujeres > 0),
  ).length;

  console.log("\n=== Validación ETL DataMuni Andalucía ===");
  console.log(`Total municipios: ${index.length}`);
  for (const p of PROVINCIAS_ANDALUCIA) {
    console.log(
      `  - ${p.nombre} (${p.cpro}): ${byProv.get(p.cpro)?.length ?? 0} mun.`,
    );
  }
  console.log(`Cobertura Renta (INE): ${withRenta}/${index.length}`);
  console.log(`Cobertura Edad media (INE): ${withEdad}/${index.length}`);
  console.log(`Cobertura Pirámide (INE): ${withPir}/${index.length}`);
  console.log(`Cobertura Tasa Paro (IECA): ${withParo}/${index.length}`);
  console.log(`Cobertura Densidad (IECA): ${withDens}/${index.length}`);
  console.log(`Polígonos GeoJSON: ${totalGeo}/${index.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
