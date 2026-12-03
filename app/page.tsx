import L from "@/components/L";
import type { Metadata } from "next";
import PropertyCard from "@/components/PropertyCard";
import SearchBar from "@/components/SearchBar";
import { PortalesHero } from "@/components/Art";
import Countdown from "@/components/Countdown";
import { CITY, KING_ENABLED, SITE_NAME, SITE_URL, STATE, TYPES, isOperation, typeFromSlug, type Operation, type PropType } from "@/lib/config";
import { getLang, tf } from "@/lib/lang";
import { localizeTitles } from "@/lib/ai";
import { hasDb } from "@/lib/db";
import { getCurrentKing } from "@/lib/king";
import { countsByOperation, listColonias, listProperties } from "@/lib/properties";
import { itemListJsonLd, JsonLd } from "@/lib/seo";
import { safe } from "@/lib/safe";

export const dynamic = "force-dynamic";

const HOME_DESC = {
  es: "Casas, departamentos y terrenos en venta y renta en Pátzcuaro, de dueños e inmobiliarias. Contacto directo por WhatsApp. Publicar es gratis.",
  en: "Homes, apartments and land for sale and rent in Pátzcuaro, Mexico, from owners and agencies. Contact the lister on WhatsApp. Listing is free.",
};
const HOME_TITLE = {
  es: `Propiedades en renta y venta en ${CITY}, ${STATE} | Inmuebles Pátzcuaro`,
  en: `Properties for rent and sale in ${CITY}, ${STATE} | Inmuebles Pátzcuaro`,
};

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const t = tf(lang);
  return {
    title: { absolute: t(`Propiedades en renta y venta en ${CITY}, ${STATE} | Inmuebles Pátzcuaro`, `Properties for rent and sale in ${CITY}, ${STATE} | Inmuebles Pátzcuaro`) },
    description: HOME_DESC[lang],
    openGraph: { type: "website", siteName: SITE_NAME, locale: t("es_MX", "en_US"), title: HOME_TITLE[lang], description: HOME_DESC[lang] },
    twitter: { card: "summary_large_image", title: HOME_TITLE[lang], description: HOME_DESC[lang] },
  };
}

type SP = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const FAQ = {
  es: [
    { q: "¿Publicar una propiedad cuesta algo?", a: "No. Publicar es gratis. Solo necesitas fotos, una descripción y tu WhatsApp." },
    { q: "¿Cómo contacto a quien publica?", a: "El sitio no cobra comisión por ninguna operación. Cada anuncio te conecta por WhatsApp con quien lo publicó: el dueño o la inmobiliaria que lo representa." },
    { q: "¿Soy inmobiliaria o asesor, puedo publicar?", a: "Sí. Publicar es gratis para dueños, inmobiliarias y asesores. Si tienes muchas propiedades, escríbenos y te ayudamos a cargar tu inventario completo." },
    { q: "¿Cómo evito fraudes al rentar?", a: "Visita la propiedad antes de pagar, verifica que quien te la muestra sea el dueño o su representante y no hagas depósitos por adelantado a desconocidos. Lee nuestra guía para más recomendaciones." },
    { q: "¿Qué zonas cubre el sitio?", a: `Por ahora ${CITY}, ${STATE} y sus colonias.` },
  ],
  en: [
    { q: "Does it cost anything to list a property?", a: "No. Listing is free. You only need photos, a description and your WhatsApp number." },
    { q: "How do I contact whoever listed a property?", a: "The site charges no commission on any deal. Each listing connects you on WhatsApp with whoever posted it: the owner or the agency representing it." },
    { q: "I'm a real estate agent or agency. Can I list?", a: "Yes. Listing is free for owners, agencies and agents. If you have many properties, contact us and we'll help you upload your full inventory." },
    { q: "How do I avoid rental scams?", a: "Visit the property before paying, make sure the person showing it is the owner or their representative, and never send deposits in advance to strangers. Read our guide for more tips." },
    { q: "What areas does the site cover?", a: `For now ${CITY}, ${STATE} and its neighborhoods.` },
  ],
};

export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  const lang = await getLang();
  const t = tf(lang);
  const faq = FAQ[lang];
  const sp = await searchParams;
  const op = first(sp.op), type = first(sp.type), colonia = first(sp.colonia), q = first(sp.q).slice(0, 60);
  const max = Number(first(sp.max)) || undefined;
  const min = Number(first(sp.min)) || undefined;
  const lake = first(sp.lake) === "1";
  const filtering = Boolean(op || type || colonia || q || max || min || lake);

  const [list, colonias, counts, king] = await Promise.all([
    safe(() => listProperties({
      operation: isOperation(op) ? (op as Operation) : undefined,
      type: (typeFromSlug(type) ?? (type in TYPES ? (type as PropType) : undefined)) || undefined,
      colonia_slug: colonia || undefined,
      minPrice: min,
      maxPrice: max,
      q: q || undefined,
      lake: lake || undefined,
      limit: filtering ? 48 : 12,
    }), []),
    safe(() => listColonias(), []),
    safe(() => countsByOperation(), {} as Record<string, number>),
    KING_ENABLED ? safe(() => getCurrentKing(), null) : Promise.resolve(null),
  ]);

  const list2 = await safe(() => localizeTitles(king ? list.filter((p) => p.id !== king.property.id) : list, lang), king ? list.filter((p) => p.id !== king.property.id) : list);

  // Next quita la "/" final del inicio en canonical/hreflang; se emiten a mano (React los sube al <head>) para que coincidan con migas y sitemap.
  const homeLinks = (
    <>
      <link rel="canonical" href={lang === "en" ? `${SITE_URL}/en` : `${SITE_URL}/`} />
      <link rel="alternate" hrefLang="es-MX" href={`${SITE_URL}/`} />
      <link rel="alternate" hrefLang="en" href={`${SITE_URL}/en`} />
      <link rel="alternate" hrefLang="x-default" href={`${SITE_URL}/`} />
    </>
  );
  return (
    <>
      {homeLinks}
      <section className="hero">
        <div>
          <span className="eyebrow">{t("Pueblo Mágico · Michoacán", "Pueblo Mágico · Michoacán, Mexico")}</span>
          <h1>{t("Todas las propiedades de ", "Every property in ")}<em>{CITY}</em>{t(" en un solo lugar", ", in one place")}</h1>
          <p className="hero-lede">{t("Casas, departamentos y terrenos en venta y renta, de dueños e inmobiliarias. Escribe por WhatsApp directo a quien publica.", "Homes, apartments and land for sale and rent, from owners and real estate agencies. Message the lister directly on WhatsApp.")}</p>
          <SearchBar op={op} type={type} colonia={colonia} max={max} min={min} lake={lake} colonias={colonias} />
          <div className="chips">
            <L className="chip" href="/renta/casas">{t("Casas en renta", "Houses for rent")}</L>
            <L className="chip" href="/hospedaje">{t("Hospedaje", "Lodging")}</L>
            <L className="chip" href="/venta/terrenos">{t("Terrenos en venta", "Land for sale")}</L>
            <L className="chip" href="/renta/departamentos">{t("Departamentos en renta", "Apartments for rent")}</L>
            <L className="chip" href="/renta/locales">{t("Locales en renta", "Commercial space for rent")}</L>
            <L className="chip" href="/?lake=1">{t("Con vista al lago", "Lake view")}</L>
            <L className="chip" href="/mapa">{t("🗺 Ver en mapa", "🗺 View on map")}</L>
          </div>
        </div>
        <div className="hero-art" aria-hidden="false"><div className="arch-frame"><PortalesHero lang={lang} /></div></div>
      </section>

      {!hasDb() && (
        <div className="notice" role="status">
          <strong>{t("Modo configuración:", "Setup mode:")}</strong> {t("la base de datos aún no está conectada. Agrega la integración de Neon en Vercel y vuelve a desplegar.", "the database is not connected yet. Add the Neon integration in Vercel and redeploy.")}
        </div>
      )}

      {king && !filtering && (
        <section className="section" aria-labelledby="rey"><div className="king">
          <div className="king-head">
            <span className="king-tag">{t("Destacada", "Featured")}</span>
            <h2 id="rey">{t("Casa del día", "Property of the day")}</h2>
            <span className="small muted">{t("Termina en", "Ends in")} <Countdown endsAt={new Date(king.ends_at).toISOString()} /></span>
          </div>
          <div className="grid"><PropertyCard p={king.property} featured lang={lang} /></div>
        </div></section>
      )}

      <section className="section">
        <div className="section-head">
          <h2>{filtering ? t(`Resultados (${list2.length})`, `Results (${list2.length})`) : t("Publicadas recientemente", "Recently listed")}</h2>
          {!filtering && (
            <span className="muted small">
              {counts.renta ?? 0} {t("en renta", "for rent")} · {counts.venta ?? 0} {t("en venta", "for sale")} · {counts.traspaso ?? 0} {t("en traspaso", "for transfer")} · {counts.hospedaje ?? 0} {t("de hospedaje", "lodging")}
            </span>
          )}
        </div>
        {list2.length ? (
          <div className="grid">{list2.map((p) => <PropertyCard key={p.id} p={p} lang={lang} />)}</div>
        ) : (
          <div className="empty">
            <p><strong>{filtering ? t("No encontramos propiedades con esos filtros.", "No properties match those filters.") : t("Aún no hay propiedades publicadas.", "No properties listed yet.")}</strong></p>
            <p>{t("¿Tienes una casa, terreno o local? Sé el primero en publicarlo, es gratis.", "Do you have a house, land or commercial space? Be the first to list it, it is free.")}</p>
            <L href="/publicar" className="btn">{t("Publicar mi propiedad", "List my property")}</L>
          </div>
        )}
      </section>

      <section className="cta-band">
        <div>
          <h2>{t(`¿Tienes una propiedad en ${CITY}?`, `Do you have a property in ${CITY}?`)}</h2>
          <p>{t("Publícala gratis en minutos y recibe contactos por WhatsApp.", "List it for free in minutes and get contacts on WhatsApp.")}</p>
          <p className="small" style={{ margin: "6px 0 0" }}><L href="/sugerencias?tipo=inmobiliaria">{t("¿Eres inmobiliaria? Carga todo tu inventario", "Are you an agency? Upload your full inventory")}</L></p>
        </div>
        <L href="/publicar" className="btn">{t("Publicar gratis", "List for free")}</L>
      </section>

      <section className="section faq">
        <h2>{t("Preguntas frecuentes", "Frequently asked questions")}</h2>
        {faq.map((f) => (
          <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
        ))}
      </section>

      {list2.length > 0 && <JsonLd data={itemListJsonLd(t(`Propiedades en ${CITY}`, `Properties in ${CITY}`), list2, lang)} />}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
    </>
  );
}
