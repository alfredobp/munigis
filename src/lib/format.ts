const intFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const dec1Fmt = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const eurFmt = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value))
    return "N/D";
  return intFmt.format(Math.round(value));
}

export function formatDec1(
  value: number | null | undefined,
  suffix = "",
): string {
  if (value === null || value === undefined || Number.isNaN(value))
    return "N/D";
  return `${dec1Fmt.format(value)}${suffix}`;
}

export function formatEur(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value))
    return "N/D";
  return eurFmt.format(Math.round(value));
}

export function formatSignedPct(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value))
    return "N/D";
  const sign = value > 0 ? "+" : "";
  return `${sign}${dec1Fmt.format(value)}%`;
}

export function formatDelta(
  value: number | null | undefined,
  ref: number | null | undefined,
  unit: "pct" | "eur" | "anios" | "pp" = "pct",
): { text: string; tone: "positive" | "negative" | "neutral" } {
  if (
    value === null ||
    value === undefined ||
    ref === null ||
    ref === undefined ||
    Number.isNaN(value) ||
    Number.isNaN(ref)
  ) {
    return { text: "Sin referencia", tone: "neutral" };
  }

  const diff = value - ref;
  const sign = diff > 0 ? "+" : "";

  if (unit === "eur") {
    return {
      text: `${sign}${intFmt.format(Math.round(diff))} €`,
      tone: diff > 150 ? "positive" : diff < -150 ? "negative" : "neutral",
    };
  }
  if (unit === "anios") {
    return {
      text: `${sign}${dec1Fmt.format(diff)} años`,
      tone: diff < -0.5 ? "positive" : diff > 0.5 ? "negative" : "neutral",
    };
  }
  if (unit === "pp") {
    return {
      text: `${sign}${dec1Fmt.format(diff)} pp`,
      tone:
        Math.abs(diff) < 0.5 ? "neutral" : diff > 0 ? "positive" : "negative",
    };
  }
  const pct = ref !== 0 ? (diff / Math.abs(ref)) * 100 : 0;
  return {
    text: `${pct > 0 ? "+" : ""}${dec1Fmt.format(pct)}%`,
    tone: pct > 0.5 ? "positive" : pct < -0.5 ? "negative" : "neutral",
  };
}
