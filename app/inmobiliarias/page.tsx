import type { Metadata } from "next";
import L from "@/components/L";
import { alternatesFor } from "@/lib/alternates";
import { listAgencies } from "@/lib/agencies";
import { SITE_NAME } from "@/lib/config";
import { getLang, tf } from "@/lib/lang";
import { safe } from "@/lib/safe";
import { breadcrumbJsonLd, JsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const t = tf(lang);
  const list = (await safe(() => listAgencies(), [])).filter((a) => a.active > 0);
  return {
    title: t("Inmobiliarias en Pátzcuaro", "Real estate agencies in Pátzcuaro"),
    description: t("Inmobiliarias y asesores que publican sus propiedades en Pátzcuaro, con su perfil y todos sus anuncios activos.", "Real estate agencies and advisors listing properties in Pátzcuaro, with their profile and all their active listings."),
    alternates: alternatesFor(lang, "/inmobiliarias"),
    openGraph: { type: "website", siteName: SITE_NAME, locale: lang === "en" ? "en_US" : "es_MX" },
    robots: { index: list.length > 0, follow: true },
  };
}

export default async function Agencies() {
  const lang = await getLang();
  const t = tf(lang);
  const list = (await safe(() => listAgencies(), [])).filter((a) => a.active > 0);
  return (
    <div className="stack">
      <JsonLd data={breadcrumbJsonLd([{ name: t("Inicio", "Home"), path: "/" }, { name: t("Inmobiliarias", "Agencies"), path: "/inmobiliarias" }], lang)} />
      <h1>{t("Inmobiliarias en Pátzcuaro", "Real estate agencies in Pátzcuaro")}</h1>
      <p className="muted">{t("Inmobiliarias y asesores con perfil propio. Cada anuncio te conecta por WhatsApp con quien lo publicó.", "Agencies and advisors with their own profile. Each listing connects you on WhatsApp with whoever posted it.")}</p>
      {list.length === 0 ? (
        <p>{t("Pronto habrá inmobiliarias aquí.", "Agencies will appear here soon.")}</p>
      ) : (
        <div className="agency-grid">
          {list.map((a) => (
            <L key={a.id} href={`/inmobiliarias/${a.slug}`} className="agency-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {a.logo_url ? <img src={a.logo_url} alt="" width={52} height={52} loading="lazy" /> : null}
              <span><b>{a.name}</b>{a.verified_at ? <small> ✓ {t("Verificada", "Verified")}</small> : null}<br /><span className="muted small">{a.active} {a.active === 1 ? t("anuncio activo", "active listing") : t("anuncios activos", "active listings")}</span></span>
            </L>
          ))}
        </div>
      )}
      <p><L href="/sugerencias?tipo=inmobiliaria">{t("¿Eres inmobiliaria? Carga todo tu inventario", "Are you an agency? Upload your full inventory")}</L></p>
    </div>
  );
}
