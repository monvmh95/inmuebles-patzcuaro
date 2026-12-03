import type { Metadata } from "next";
import { SITE_URL } from "./config";
import { localizePath, type Lang } from "./i18n";

/** Canonical propio de cada idioma + hreflang cruzado. `esPath` es la ruta en español, sin query. */
export function alternatesFor(lang: Lang, esPath: string): Metadata["alternates"] {
  const en = localizePath("en", esPath);
  // El inicio lleva "/" final en todos lados (canonical, hreflang, migas y sitemap).
  const abs = (p: string) => (p === "/" ? `${SITE_URL}/` : p);
  return {
    canonical: abs(lang === "en" ? en : esPath),
    languages: { "es-MX": abs(esPath), en: abs(en), "x-default": abs(esPath) },
  };
}
