export function withBase(
  path: string,
  base: string = import.meta.env.BASE_URL,
): string {
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const cleanPath = path.startsWith("/") ? path.slice(1) : path;
  return `${normalizedBase}${cleanPath}`;
}

export function municipioUrl(codIne: string, base?: string): string {
  return withBase(`municipio/${codIne}/`, base);
}

export function compararUrl(
  codA?: string,
  codB?: string,
  base?: string,
): string {
  const root = withBase("comparar/", base);
  if (codA && codB) {
    return `${root}?a=${encodeURIComponent(codA)}&b=${encodeURIComponent(codB)}`;
  }
  if (codA) {
    return `${root}?a=${encodeURIComponent(codA)}`;
  }
  return root;
}

export function mapaUrl(
  params?: Record<string, string>,
  base?: string,
): string {
  const root = withBase("mapa/", base);
  if (!params || Object.keys(params).length === 0) return root;
  const qs = new URLSearchParams(params).toString();
  return `${root}?${qs}`;
}
