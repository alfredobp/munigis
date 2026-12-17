import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { IecaResumen, SectorEstablecimientos } from "../../src/lib/types";

const execFileAsync = promisify(execFile);

const HTML_ENTITIES: Record<string, string> = {
  "&aacute;": "á",
  "&eacute;": "é",
  "&iacute;": "í",
  "&oacute;": "ó",
  "&uacute;": "ú",
  "&ntilde;": "ñ",
  "&uuml;": "ü",
  "&Aacute;": "Á",
  "&Eacute;": "É",
  "&Iacute;": "Í",
  "&Oacute;": "Ó",
  "&Uacute;": "Ú",
  "&Ntilde;": "Ñ",
  "&ordm;": "º",
  "&ordf;": "ª",
  "&nbsp;": " ",
  "&amp;": "&",
  "&quot;": '"',
};

function decodeHtml(str: string): string {
  return str
    .replace(/&[a-zA-Z]+;/g, (m) => HTML_ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function parseEsNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned === "*" || cleaned === "-" || cleaned === "..")
    return null;
  // Formato español: "67.664,61" o "23,6" o "5.028"
  const normalized = cleaned.replace(/\./g, "").replace(",", ".");
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function shortenSectorLabel(rawLabel: string): string {
  const withoutPrefix = rawLabel.replace(/^Sección\s+[A-Z]\.\s*/i, "").trim();
  if (/comercio/i.test(withoutPrefix)) return "Comercio";
  if (/agricultura/i.test(withoutPrefix)) return "Agricultura y pesca";
  if (/construcci[oó]n/i.test(withoutPrefix)) return "Construcción";
  if (/hosteler[ií]a/i.test(withoutPrefix)) return "Hostelería";
  if (/profesionales/i.test(withoutPrefix)) return "Act. profesionales";
  if (/industria manufacturera/i.test(withoutPrefix)) return "Industria";
  if (/transporte/i.test(withoutPrefix)) return "Transporte y almac.";
  if (/sanitarias/i.test(withoutPrefix)) return "Sanidad y serv. soc.";
  if (/educaci[oó]n/i.test(withoutPrefix)) return "Educación";
  if (/inmobiliarias/i.test(withoutPrefix)) return "Act. inmobiliarias";
  if (/administrativas/i.test(withoutPrefix)) return "Serv. administrativos";
  if (/art[ií]sticas|recreativas/i.test(withoutPrefix)) return "Ocio y cultura";
  if (/otros servicios/i.test(withoutPrefix)) return "Otros servicios";
  return withoutPrefix.length > 26
    ? `${withoutPrefix.slice(0, 24)}…`
    : withoutPrefix;
}

async function fetchHtml(url: string, retries = 3): Promise<string> {
  const curlBin = process.platform === "win32" ? "curl.exe" : "curl";
  let lastErr: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const { stdout } = await execFileAsync(
        curlBin,
        ["-sS", "-L", "--max-time", "25", url],
        { maxBuffer: 10 * 1024 * 1024, encoding: "utf-8" },
      );
      return stdout;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function parseSimaHtml(html: string): IecaResumen {
  const rows: Array<{ label: string; value: string }> = [];
  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;

  while ((trMatch = trRegex.exec(html)) !== null) {
    const cells: string[] = [];
    const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(trMatch[1])) !== null) {
      const text = decodeHtml(cellMatch[1].replace(/<[^>]+>/g, " "));
      cells.push(text);
    }
    if (cells.length >= 2) {
      rows.push({ label: cells[0], value: cells[cells.length - 1] });
    }
  }

  const findVal = (pattern: RegExp): number | null => {
    const hit = rows.find((r) => pattern.test(r.label));
    return hit ? parseEsNumber(hit.value) : null;
  };

  const sectoresTop: SectorEstablecimientos[] = [];
  for (const r of rows) {
    if (/^Sección\s+[A-Z]\./i.test(r.label)) {
      const total = parseEsNumber(r.value);
      if (total !== null && total > 0) {
        sectoresTop.push({
          nombre: shortenSectorLabel(r.label),
          total: Math.round(total),
        });
      }
    }
  }

  return {
    superficieKm2: findVal(/^Extensión superficial \(Km2\)/i),
    altitudM: findVal(/^Altitud sobre el nivel del mar/i),
    distanciaCapitalKm: findVal(/^Distancia a la capital/i),
    nucleos: findVal(/^Número de núcleos que componen el municipio/i),
    tasaParo: findVal(/^Tasa municipal de desempleo/i),
    paroHombres: findVal(/^Paro registrado\.\s*Hombres/i),
    paroMujeres: findVal(/^Paro registrado\.\s*Mujeres/i),
    contratosIndefinidos: findVal(/^Contratos registrados\.\s*Indefinidos/i),
    contratosTemporales: findVal(/^Contratos registrados\.\s*Temporales/i),
    totalEstablecimientos: findVal(/^Total establecimientos/i),
    sectoresTop: sectoresTop.slice(0, 5),
    transaccionesNueva: findVal(
      /^Transacciones inmobiliarias\.\s*Vivienda nueva/i,
    ),
    transaccionesSegundaMano: findVal(
      /^Transacciones inmobiliarias\.\s*Vivienda segunda mano/i,
    ),
    hoteles: findVal(/^Hoteles\./i),
    plazasHoteles: findVal(/^Plazas en hoteles\./i),
    ingresosPorHab: findVal(/^Ingresos por habitante/i),
    gastosPorHab: findVal(/^Gastos por habitante/i),
    centrosSalud: findVal(/^Centros de salud\./i),
    consultorios: findVal(/^Consultorios\./i),
    bibliotecas: findVal(/^Bibliotecas públicas\./i),
    nacimientos: findVal(/^Nacimientos\./i),
    defunciones: findVal(/^Defunciones\./i),
    inmigraciones: findVal(/^Inmigraciones\./i),
    emigraciones: findVal(/^Emigraciones\./i),
  };
}

export async function fetchIecaSimaBatch(
  codigos: string[],
  concurrency = 6,
): Promise<Map<string, IecaResumen>> {
  const results = new Map<string, IecaResumen>();
  const queue = [...codigos];

  async function worker() {
    while (queue.length > 0) {
      const cod = queue.shift();
      if (!cod) break;
      const url = `https://www.juntadeandalucia.es/institutodeestadisticaycartografia/sima/ficha.htm?mun=${cod}`;
      try {
        const html = await fetchHtml(url);
        results.set(cod, parseSimaHtml(html));
      } catch (err) {
        console.warn(
          `  [IECA SIMA] No se pudo descargar ficha ${cod}:`,
          err instanceof Error ? err.message : err,
        );
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}
