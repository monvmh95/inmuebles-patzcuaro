import type { Metadata } from "next";
import { notFound } from "next/navigation";
import L from "@/components/L";
import PropertyCard from "@/components/PropertyCard";
import { alternatesFor } from "@/lib/alternates";
import { getAgencyBySlug, listAgencyProperties } from "@/lib/agencies";
import { CITY, SITE_NAME } from "@/lib/config";
import { getLang, tf } from "@/lib/lang";
import { safe } from "@/lib/safe";
import { agencyJsonLd, breadcrumbJsonLd, JsonLd } from "@/lib/seo";
import { whatsappUrl } from "@/lib/util";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const agency = await safe(() => getAgencyBySlug(slug), null);
  const props = agency ? await safe(() => listAgencyProperties(agency.id), []) : [];
  return { agency, props };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const t = tf(lang);
  const { agency, props } = await load(slug);
  if (!agency) return { title: t("Inmobiliaria no encontrada", "Agency not found"), robots: { index: false } };
  const desc = ((lang === "en" ? agency.description_en || agency.description_es : agency.description_es || agency.description_en) ||
    t(`${agency.name}: propiedades en venta y renta en ${CITY}.`, `${agency.name}: properties for sale and rent in ${CITY}.`)).replace(/\s+/g, " ").slice(0, 155);
  return {
    title: t(`${agency.name} — inmobiliaria en ${CITY}`, `${agency.name} — real estate agency in ${CITY}`),
    description: desc,
    alternates: alternatesFor(lang, `/inmobiliarias/${agency.slug}`),
    openGraph: { type: "website", siteName: SITE_NAME, locale: lang === "en" ? "en_US" : "es_MX", ...(agency.logo_url ? { images: [agency.logo_url] } : {}) },
    robots: { index: props.length > 0, follow: true },
  };
}

export default async function AgencyPage({ params }: P) {
  const { slug } = await params;
  const lang = await getLang();
  const t = tf(lang);
  const { agency, props } = await load(slug);
  if (!agency) notFound();
  const desc = lang === "en" ? agency.description_en || agency.description_es : agency.description_es || agency.description_en;
  const wa = agency.whatsapp ? whatsappUrl(agency.whatsapp, t(`Hola, vi su perfil en ${SITE_NAME} y me gustaría información.`, `Hello, I saw your profile on ${SITE_NAME} and would like some information.`)) : null;
  return (
    <div className="stack">
      <JsonLd data={agencyJsonLd(agency, lang)} />
      <JsonLd data={breadcrumbJsonLd([{ name: t("Inicio", "Home"), path: "/" }, { name: t("Inmobiliarias", "Agencies"), path: "/inmobiliarias" }, { name: agency.name, path: `/inmobiliarias/${agency.slug}` }], lang)} />
      <p className="small muted" style={{ margin: 0 }}><L href="/inmobiliarias">← {t("Todas las inmobiliarias", "All agencies")}</L></p>
      <div className="agency-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {agency.logo_url ? <img src={agency.logo_url} alt={agency.name} width={84} height={84} /> : null}
        <div>
          <h1 style={{ margin: 0 }}>{agency.name}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {t(`Inmobiliaria en ${CITY}`, `Real estate agency in ${CITY}`)}
            {agency.verified_at ? <> · <span className="verified">✓ {t("Verificada", "Verified")}</span></> : null}
          </p>
        </div>
      </div>
      {desc && <div className="prose">{desc}</div>}
      {wa && <p><a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer nofollow">{t("Escribir por WhatsApp", "Message on WhatsApp")}</a></p>}
      <h2>{t("Anuncios activos", "Active listings")} ({props.length})</h2>
      {props.length === 0
        ? <p className="muted">{t("Por ahora no tiene anuncios activos.", "It has no active listings right now.")}</p>
        : <div className="grid">{props.map((p) => <PropertyCard key={p.id} p={p} lang={lang} />)}</div>}
    </div>
  );
}
