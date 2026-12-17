import type {
  MediasReferencia,
  MunicipioDetalle,
  MunicipioIndexItem,
} from "./types";
import { formatDec1, formatEur, formatInt, formatSignedPct } from "./format";

export interface ClaveAutomatica {
  etiqueta: string;
  titular: string;
  detalle: string;
  tono: "positivo" | "neutro" | "alerta";
}

export function generarClavesAutomaticas(
  muni: MunicipioDetalle,
  medias: MediasReferencia,
): ClaveAutomatica[] {
  const claves: ClaveAutomatica[] = [];

  // 1. Dinámica poblacional
  const serie = muni.seriePoblacion;
  if (serie.length >= 2) {
    const primero = serie[0];
    const ultimo = serie[serie.length - 1];
    const varPeriodo =
      primero.total > 0
        ? ((ultimo.total - primero.total) / primero.total) * 100
        : 0;
    const diffAbs = ultimo.total - primero.total;

    if (varPeriodo >= 2) {
      claves.push({
        etiqueta: "Demografía",
        titular: `Crece un ${formatDec1(varPeriodo, "%")} desde ${primero.anio}`,
        detalle: `Suma ${formatInt(Math.abs(diffAbs))} habitantes en el periodo y ocupa el puesto #${muni.rankPob} de la provincia de Cádiz.`,
        tono: "positivo",
      });
    } else if (varPeriodo <= -2) {
      claves.push({
        etiqueta: "Demografía",
        titular: `Pierde un ${formatDec1(Math.abs(varPeriodo), "%")} de población desde ${primero.anio}`,
        detalle: `Registra ${formatInt(Math.abs(diffAbs))} vecinos menos (${formatSignedPct(muni.varPob)} interanual).`,
        tono: "alerta",
      });
    } else {
      claves.push({
        etiqueta: "Demografía",
        titular: `Población estable desde ${primero.anio} (${formatSignedPct(varPeriodo)})`,
        detalle: `Se mantiene en ${formatInt(muni.pob)} habitantes, en el puesto #${muni.rankPob} provincial.`,
        tono: "neutro",
      });
    }
  } else {
    claves.push({
      etiqueta: "Demografía",
      titular: `${formatInt(muni.pob)} habitantes censados`,
      detalle: `Puesto #${muni.rankPob} por población entre los ${medias.provincia.municipios} municipios de Cádiz.`,
      tono: "neutro",
    });
  }

  // 2. Renta frente a media provincial
  if (muni.renta !== null && medias.provincia.renta !== null) {
    const diff = muni.renta - medias.provincia.renta;
    const pct = (diff / medias.provincia.renta) * 100;
    if (pct >= 5) {
      claves.push({
        etiqueta: "Renta",
        titular: `Renta neta un ${formatDec1(pct, "%")} superior a la media gaditana`,
        detalle: `Alcanza ${formatEur(muni.renta)} por persona frente a los ${formatEur(medias.provincia.renta)} de la provincia.`,
        tono: "positivo",
      });
    } else if (pct <= -5) {
      claves.push({
        etiqueta: "Renta",
        titular: `Renta neta un ${formatDec1(Math.abs(pct), "%")} por debajo de la media provincial`,
        detalle: `Se sitúa en ${formatEur(muni.renta)} por persona (${formatEur(medias.provincia.renta)} en Cádiz).`,
        tono: "alerta",
      });
    } else {
      claves.push({
        etiqueta: "Renta",
        titular: `Renta alineada con la media provincial`,
        detalle: `${formatEur(muni.renta)} por persona, muy próxima a la referencia de Cádiz (${formatEur(medias.provincia.renta)}).`,
        tono: "neutro",
      });
    }
  } else {
    claves.push({
      etiqueta: "Renta",
      titular: "Dato de renta sujeto a secreto estadístico",
      detalle:
        "El INE no publica renta municipal desagregada en tramos con población muy reducida.",
      tono: "neutro",
    });
  }

  // 3. Estructura de edad / parque de viviendas
  if (muni.edadMedia !== null && medias.provincia.edadMedia !== null) {
    const diffEdad = muni.edadMedia - medias.provincia.edadMedia;
    if (diffEdad <= -1.0) {
      claves.push({
        etiqueta: "Estructura de edad",
        titular: `Perfil más joven que la media provincial (${formatDec1(muni.edadMedia, " años")})`,
        detalle: `${formatDec1(Math.abs(diffEdad), " años")} por debajo de la media de Cádiz (${formatDec1(medias.provincia.edadMedia, " años")}).`,
        tono: "positivo",
      });
    } else if (diffEdad >= 1.5) {
      claves.push({
        etiqueta: "Estructura de edad",
        titular: `Mayor envejecimiento que el conjunto de Cádiz (${formatDec1(muni.edadMedia, " años")})`,
        detalle: `Supera en ${formatDec1(diffEdad, " años")} la edad media provincial (${formatDec1(medias.provincia.edadMedia, " años")}).`,
        tono: "alerta",
      });
    } else if (muni.vivPrincipalesPct !== null) {
      const noPrinc = 100 - muni.vivPrincipalesPct;
      claves.push({
        etiqueta: "Vivienda",
        titular:
          noPrinc >= 35
            ? `Alto peso de segunda residencia o vivienda vacía (${formatDec1(noPrinc, "%")})`
            : `${formatDec1(muni.vivPrincipalesPct, "%")} del parque son viviendas principales`,
        detalle: `Edad media de ${formatDec1(muni.edadMedia, " años")}, en línea con la provincia (${formatDec1(medias.provincia.edadMedia, " años")}).`,
        tono: "neutro",
      });
    } else {
      claves.push({
        etiqueta: "Estructura de edad",
        titular: `Edad media de ${formatDec1(muni.edadMedia, " años")}`,
        detalle: `En línea con la media provincial de Cádiz (${formatDec1(medias.provincia.edadMedia, " años")}).`,
        tono: "neutro",
      });
    }
  } else {
    claves.push({
      etiqueta: "Vivienda",
      titular: `Vivienda principal: ${formatDec1(muni.vivPrincipalesPct, "%")}`,
      detalle:
        "Indicador calculado a partir del Censo de Población y Viviendas del INE.",
      tono: "neutro",
    });
  }

  return claves.slice(0, 3);
}

export interface MunicipioGemelo {
  municipio: MunicipioIndexItem;
  similitudPct: number;
}

/**
 * Calcula los N municipios más parecidos dentro del índice mediante distancia
 * euclidiana normalizada (z-score / min-max) sobre indicadores numéricos disponibles.
 * Ignora automáticamente dimensiones nulas para no penalizar municipios con secreto estadístico.
 */
export function calcularMunicipiosGemelos(
  objetivo: MunicipioIndexItem,
  indice: MunicipioIndexItem[],
  limite = 3,
): MunicipioGemelo[] {
  const extractors: Array<{
    weight: number;
    get: (m: MunicipioIndexItem) => number | null;
  }> = [
    { weight: 1.4, get: (m) => (m.pob > 0 ? Math.log10(m.pob) : null) },
    { weight: 1.2, get: (m) => m.renta },
    { weight: 1.1, get: (m) => m.tasaParo },
    { weight: 1.0, get: (m) => m.edadMedia },
    {
      weight: 0.9,
      get: (m) =>
        m.densidad && m.densidad > 0 ? Math.log10(m.densidad) : null,
    },
    { weight: 0.8, get: (m) => m.vivPrincipalesPct },
    { weight: 0.7, get: (m) => m.varPob },
  ];

  const stats = extractors.map(({ get }) => {
    const vals = indice
      .map(get)
      .filter((v): v is number => v !== null && !Number.isNaN(v));
    const min = vals.length ? Math.min(...vals) : 0;
    const max = vals.length ? Math.max(...vals) : 1;
    return { min, range: max - min || 1 };
  });

  const candidatos: Array<{
    municipio: MunicipioIndexItem;
    distancia: number;
  }> = [];

  for (const otro of indice) {
    if (otro.cod === objetivo.cod) continue;

    let sumSq = 0;
    let sumWeight = 0;

    for (let i = 0; i < extractors.length; i++) {
      const vA = extractors[i].get(objetivo);
      const vB = extractors[i].get(otro);
      if (vA === null || vB === null) continue;

      const normA = (vA - stats[i].min) / stats[i].range;
      const normB = (vB - stats[i].min) / stats[i].range;
      const w = extractors[i].weight;
      sumSq += w * (normA - normB) ** 2;
      sumWeight += w;
    }

    if (sumWeight === 0) continue;
    const dist = Math.sqrt(sumSq / sumWeight);
    candidatos.push({ municipio: otro, distancia: dist });
  }

  candidatos.sort((a, b) => a.distancia - b.distancia);

  return candidatos.slice(0, limite).map(({ municipio, distancia }) => ({
    municipio,
    similitudPct: Math.max(
      0,
      Math.min(99, Math.round((1 - Math.min(distancia, 1)) * 100)),
    ),
  }));
}
