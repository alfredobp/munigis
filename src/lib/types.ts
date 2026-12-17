export interface MunicipioIndexItem {
  cod: string;
  nombre: string;
  cpro: string;
  prov: string;
  ccaa: string;
  pob: number;
  varPob: number | null;
  renta: number | null;
  edadMedia: number | null;
  vivPrincipalesPct: number | null;
  tasaParo: number | null;
  densidad: number | null;
  rankPob: number;
  rankProv: number;
}

export interface SeriePoblacionItem {
  anio: number;
  total: number;
  hombres?: number;
  mujeres?: number;
}

export interface SerieRentaItem {
  anio: number;
  persona: number | null;
  hogar: number | null;
}

export interface PiramideItem {
  grupo: string;
  hombres: number;
  mujeres: number;
}

export interface ViviendasResumen {
  principales: number;
  secundarias: number;
  vacias: number;
  noPrincipales: number;
  totales: number;
  anio: number;
}

export interface SectorEstablecimientos {
  nombre: string;
  total: number;
}

export interface IecaResumen {
  superficieKm2: number | null;
  altitudM: number | null;
  distanciaCapitalKm: number | null;
  nucleos: number | null;
  tasaParo: number | null;
  paroHombres: number | null;
  paroMujeres: number | null;
  contratosIndefinidos: number | null;
  contratosTemporales: number | null;
  totalEstablecimientos: number | null;
  sectoresTop: SectorEstablecimientos[];
  transaccionesNueva: number | null;
  transaccionesSegundaMano: number | null;
  hoteles: number | null;
  plazasHoteles: number | null;
  ingresosPorHab: number | null;
  gastosPorHab: number | null;
  centrosSalud: number | null;
  consultorios: number | null;
  bibliotecas: number | null;
  nacimientos: number | null;
  defunciones: number | null;
  inmigraciones: number | null;
  emigraciones: number | null;
}

export interface MunicipioDetalle extends MunicipioIndexItem {
  rentaHogar: number | null;
  seriePoblacion: SeriePoblacionItem[];
  serieRenta: SerieRentaItem[];
  piramide: PiramideItem[];
  viviendas: ViviendasResumen | null;
  ieca: IecaResumen | null;
}

export type ProvinciaData = Record<string, MunicipioDetalle>;

export interface MediaTerritorial {
  cpro: string;
  nombre: string;
  municipios: number;
  pobTotal: number;
  pobMedia: number;
  varPob: number | null;
  renta: number | null;
  edadMedia: number | null;
  vivPrincipalesPct: number | null;
  tasaParo: number | null;
  densidad: number | null;
  anioPob: number;
  anioRenta: number;
  anioVivienda: number;
  anioParo: number;
}

export interface MediasReferencia {
  andalucia: MediaTerritorial;
  provincias: Record<string, MediaTerritorial>;
  espana: {
    pobMedia: number;
    varPob: number | null;
    renta: number | null;
    edadMedia: number | null;
    vivPrincipalesPct: number | null;
    tasaParo: number | null;
    densidad: number | null;
  };
  fuentes: string[];
  actualizado: string;
  modoDatos: "ine-real" | "sample";
}
