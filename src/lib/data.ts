import fs from "node:fs";
import path from "node:path";
import type {
  MediasReferencia,
  MunicipioDetalle,
  MunicipioIndexItem,
  ProvinciaData,
} from "./types";

const DATA_DIR = path.resolve(process.cwd(), "public/data");
const IS_PROD = import.meta.env.PROD;

const CPROS_ANDALUCIA = [
  "04",
  "11",
  "14",
  "18",
  "21",
  "23",
  "29",
  "41",
] as const;

let cachedIndex: MunicipioIndexItem[] | null = null;
let cachedMedias: MediasReferencia | null = null;
const cachedProvincias = new Map<string, ProvinciaData>();

export function loadIndexMunicipios(): MunicipioIndexItem[] {
  if (!IS_PROD || !cachedIndex) {
    const raw = fs.readFileSync(
      path.join(DATA_DIR, "index-municipios.json"),
      "utf-8",
    );
    cachedIndex = JSON.parse(raw) as MunicipioIndexItem[];
  }
  return cachedIndex;
}

export function loadMediasReferencia(): MediasReferencia {
  if (!IS_PROD || !cachedMedias) {
    const raw = fs.readFileSync(
      path.join(DATA_DIR, "medias-referencia.json"),
      "utf-8",
    );
    cachedMedias = JSON.parse(raw) as MediasReferencia;
  }
  return cachedMedias;
}

export function loadProvincia(cpro: string): ProvinciaData {
  if (!IS_PROD || !cachedProvincias.has(cpro)) {
    const filePath = path.join(DATA_DIR, `provincias/${cpro}.json`);
    if (!fs.existsSync(filePath)) return {};
    const raw = fs.readFileSync(filePath, "utf-8");
    cachedProvincias.set(cpro, JSON.parse(raw) as ProvinciaData);
  }
  return cachedProvincias.get(cpro)!;
}

export function loadAllMunicipios(): MunicipioDetalle[] {
  const all: MunicipioDetalle[] = [];
  for (const cpro of CPROS_ANDALUCIA) {
    const pData = loadProvincia(cpro);
    all.push(...Object.values(pData));
  }
  return all;
}

export function loadMunicipioByCod(
  codIne: string,
): MunicipioDetalle | undefined {
  const cpro = codIne.slice(0, 2);
  return loadProvincia(cpro)[codIne];
}
