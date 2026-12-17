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

let cachedIndex: MunicipioIndexItem[] | null = null;
let cachedMedias: MediasReferencia | null = null;
let cachedProvincia11: ProvinciaData | null = null;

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

export function loadProvinciaCadiz(): ProvinciaData {
  if (!IS_PROD || !cachedProvincia11) {
    const raw = fs.readFileSync(
      path.join(DATA_DIR, "provincias/11.json"),
      "utf-8",
    );
    cachedProvincia11 = JSON.parse(raw) as ProvinciaData;
  }
  return cachedProvincia11;
}

export function loadMunicipioByCod(
  codIne: string,
): MunicipioDetalle | undefined {
  return loadProvinciaCadiz()[codIne];
}
