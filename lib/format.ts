// Funciones puras, seguras para usar también en el navegador (sin módulos de Node).

export function formatPrice(price: number | null, operation: string, lang: "es" | "en" = "es", currency: string = "MXN"): string {
  const cur = currency === "USD" ? "USD" : "MXN";
  if (lang === "en") {
    if (price == null) return "Price negotiable";
    const n = `$${new Intl.NumberFormat("en-US").format(price)} ${cur}`;
    return operation === "renta" ? `${n} /month` : operation === "hospedaje" ? `from ${n} /night` : n;
  }
  if (price == null) return "Precio a tratar";
  const n = cur === "USD"
    ? `US$${new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 }).format(price)} USD`
    : new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(price);
  return operation === "renta" ? `${n} /mes` : operation === "hospedaje" ? `desde ${n} /noche` : n;
}

export function formatDate(d: Date | string, lang: "es" | "en" = "es"): string {
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" }).format(new Date(d));
}

/** "hoy", "ayer", "hace 3 días", "hace 2 semanas", "hace 4 meses". */
export function timeAgo(d: Date | string, now: Date = new Date(), lang: "es" | "en" = "es"): string {
  const days = Math.max(0, Math.floor((now.getTime() - new Date(d).getTime()) / 86_400_000));
  if (lang === "en") {
    if (days === 0) return "today";
    if (days === 1) return "yesterday";
    if (days < 14) return `${days} days ago`;
    if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
    return `${Math.floor(days / 30)} months ago`;
  }
  if (days === 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 14) return `hace ${days} días`;
  if (days < 60) return `hace ${Math.floor(days / 7)} semanas`;
  return `hace ${Math.floor(days / 30)} meses`;
}

/** Precio por m² solo para ventas con superficie conocida (terreno usa m² de terreno; el resto, construcción). */
export function pricePerM2(p: { price: number | null; operation: string; type: string; land_m2: number | null; built_m2: number | null }): number | null {
  if (p.operation !== "venta" || !p.price) return null;
  const area = p.type === "terreno" ? p.land_m2 : p.built_m2;
  if (!area || area <= 0) return null;
  return Math.round(p.price / area);
}

/** Precio corto para pines de mapa: $6.5k, $1.2M. */
export function shortPrice(price: number | null, lang: "es" | "en" = "es", currency: string = "MXN"): string {
  if (price == null) return lang === "en" ? "Ask" : "Tratar";
  const c = currency === "USD" ? "US$" : "$";
  if (price >= 1_000_000) return `${c}${(price / 1_000_000).toFixed(price % 1_000_000 === 0 ? 0 : 1)}M`;
  if (price >= 1_000) return `${c}${(price / 1_000).toFixed(price % 1_000 === 0 ? 0 : 1)}k`;
  return `${c}${price}`;
}
