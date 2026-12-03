import L from "@/components/L";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import type { Metadata } from "next";
import ReportButton from "@/components/ReportButton";
import WhatsAppButton from "@/components/WhatsAppButton";
import PropertyCard from "@/components/PropertyCard";
import Gallery from "@/components/Gallery";
import ShareButtons from "@/components/ShareButtons";
import VerifiedBadge from "@/components/VerifiedBadge";
import ZoneMap from "@/components/ZoneMap";
import LodgingBooking from "@/components/LodgingBooking";
import FavoriteButton from "@/components/FavoriteButton";
import { CITY, SITE_NAME, SITE_URL, TYPES } from "@/lib/config";
import { getLang, tf, opLabel, typeLabel, typePlural } from "@/lib/lang";
import { localizePath } from "@/lib/i18n";
import { alternatesFor } from "@/lib/alternates";
import { translateText, localizeTitles } from "@/lib/ai";
import { query } from "@/lib/db";
import { featureLabel } from "@/lib/features";
import { getBlockedDates, getBySlug, getExpiredClosed, listProperties } from "@/lib/properties";
import { getAgencyById } from "@/lib/agencies";
import { recordListingEvent, trackContext } from "@/lib/track";
import { agencyJsonLd, breadcrumbJsonLd, JsonLd, propertyJsonLd, propertyMetaTitle, propertyTitle } from "@/lib/seo";
import { safe } from "@/lib/safe";
import { formatDate, formatPrice, pricePerM2, timeAgo, whatsappUrl } from "@/lib/util";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const t = tf(lang);
  const p = await safe(() => getBySlug(slug), null);
  if (!p) return { title: t("Propiedad no disponible", "Property not available"), robots: { index: false } };
  const tx = lang === "en" ? { title: (await translateText(p.title, "en", "title")).text, description: (await translateText(p.description, "en", "description")).text } : { title: p.title, description: p.description };
  const flat = tx.description.replace(/\s+/g, " ").trim();
  const first = (flat.match(/^.{20,}?[.!?](?=\s|$)/)?.[0] ?? flat).slice(0, 155);
  const desc = `${formatPrice(p.price, p.operation, lang, p.currency)}. ${first}${first.length < flat.length && !/[.!?]$/.test(first) ? "…" : ""}`.slice(0, 200);
  return {
    title: propertyMetaTitle(p, lang),
    description: desc,
    alternates: alternatesFor(lang, `/propiedad/${p.slug}`),
    openGraph: { title: tx.title, description: desc, type: "article", siteName: SITE_NAME, locale: lang === "en" ? "en_US" : "es_MX" },
  };
}

export default async function PropertyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = await getLang();
  const t = tf(lang);
  const p = await safe(() => getBySlug(slug), null);
  if (!p) {
    // Vendida o rentada hace más de 90 días: redirección permanente a la página de la zona.
    const gone = await safe(() => getExpiredClosed(slug), null);
    if (gone) permanentRedirect(localizePath(lang, `/${gone.operation}/${TYPES[gone.type as keyof typeof TYPES]?.slug ?? "casas"}/${gone.colonia_slug}`));
    notFound();
  }
  const agency = p.agency_id ? await safe(() => getAgencyById(p.agency_id as number), null) : null;
  const closed = p.status === "sold" || p.status === "rented";
  const [trTitle, trDesc] = lang === "en" ? await Promise.all([translateText(p.title, "en", "title"), translateText(p.description, "en", "description")]) : [{ text: p.title, translated: false }, { text: p.description, translated: false }];
  const tx = { title: trTitle.text, description: trDesc.text };
  const machine = trTitle.translated || trDesc.translated;

  const tctx = await trackContext();
  if (tctx) after(async () => {
    await query(`UPDATE properties SET views = views + 1 WHERE id = $1`, [p.id]).catch(() => {});
    await recordListingEvent(p.id, "view", lang, tctx).catch(() => {});
  });

  const similar = await localizeTitles((await safe(() => listProperties({ operation: p.operation, colonia_slug: p.colonia_slug, limit: 4 }), [])).filter((x) => x.id !== p.id).slice(0, 3), lang);
  const ga = { listing_id: p.slug, publisher: agency ? agency.slug : p.owner_kind === "dueno" ? "dueno" : "agente", operation: p.operation, property_type: p.type, colonia_slug: p.colonia_slug };
  const wa = whatsappUrl(p.whatsapp, `Hola, vi tu anuncio "${p.title}" en Inmuebles Pátzcuaro y me interesa. ¿Sigue disponible?${lang === "en" ? " (Message sent from the English site; I may write in English.)" : ""}`);
  const closedLabel = p.status === "sold" ? t("Vendida", "Sold") : t("Rentada", "Rented");
  const typeSlug = TYPES[p.type].slug;
  const lodging = p.operation === "hospedaje";
  const blocked = lodging ? await safe(() => getBlockedDates(p.id), []) : [];

  return (
    <>
      <style>{`.main{padding-bottom:110px}@media(min-width:900px){.main{padding-bottom:56px}}`}</style>
      <div className="sticky-cta">
        <span className="sticky-price">{formatPrice(p.price, p.operation, lang, p.currency)}</span>
        {closed ? <span className="btn btn-ghost" aria-disabled="true">{closedLabel}</span> : <WhatsAppButton slug={p.slug} href={wa} ga={ga} />}
      </div>
      <nav className="crumbs" aria-label={t("Migas de pan", "Breadcrumb")}>
        <L href="/">{t("Inicio", "Home")}</L> › <L href={`/${p.operation}`}>{opLabel(lang, p.operation)}</L> ›{" "}
        <L href={`/${p.operation}/${typeSlug}`}>{typePlural(lang, p.type)}</L> ›{" "}
        <L href={`/${p.operation}/${typeSlug}/${p.colonia_slug}`}>{p.colonia}</L>
      </nav>

      <div className="detail">
        <div>
          <Gallery photos={p.photos} title={tx.title} label={propertyTitle(p, lang)} />

          <div className="row" style={{ marginTop: 20, justifyContent: "space-between", flexWrap: "nowrap", alignItems: "flex-start" }}>
            <h1 style={{ margin: 0 }}>{closed && <span className="closed-tag">{closedLabel}</span>}{tx.title}</h1>
            <FavoriteButton slug={p.slug} className="fav-inline" />
          </div>
          <p className="muted">{propertyTitle(p, lang)}</p>
          <div className="prose">{tx.description}</div>
          {((p.features ?? []).length > 0 || (p.custom_features ?? []).length > 0) && (
            <>
              <h2 className="h3" style={{ marginTop: 22 }}>{t("Características", "Features")}</h2>
              <ul className="prop-feats">
                {(p.features ?? []).map((k) => { const l = featureLabel(k, lang); return l ? <li key={k}>{l}</li> : null; })}
                {(p.custom_features ?? []).map((c) => <li key={`c-${c}`}>{c}</li>)}
              </ul>
            </>
          )}
          {lodging && p.house_rules && (
            <>
              <h2 className="h3" style={{ marginTop: 22 }}>{t("Reglas y políticas", "House rules and policies")}</h2>
              <div className="prose">{p.house_rules}</div>
            </>
          )}
          {lang === "en" && <p className="muted small">{machine ? "Automatic English translation of the listing written in Spanish by whoever posted it. Check details when you contact them." : "This listing was written in Spanish by the owner or agent. Automatic translation is not available for it right now."}</p>}
          {p.lake_view && <p><span className="verified" style={{ color: "var(--rebozo)", borderColor: "var(--rebozo)" }}>{t("Vista al lago", "Lake view")}</span></p>}
          {p.lat != null && p.lng != null && (
            <section aria-label={t("Zona aproximada", "Approximate area")}>
              <h2 style={{ marginTop: 24 }}>{t("Zona aproximada", "Approximate area")}</h2>
              <ZoneMap lat={p.lat} lng={p.lng} />
              <p className="muted small">{t("El área marcada es aproximada. Pide la dirección exacta al contactar al anunciante.", "The marked area is approximate. Ask for the exact address when you contact the advertiser.")}</p>
            </section>
          )}
        </div>

        <aside className="aside">
          <div className="panel">
            <p className="price-big">{formatPrice(p.price, p.operation, lang, p.currency)}</p>
            {pricePerM2(p) != null && <p className="price-sub">≈ {formatPrice(pricePerM2(p), "venta", lang, p.currency)} {t("por m²", "per m²")}</p>}
            <div className="trust">
              {p.verified_at && <div className="trust-line"><VerifiedBadge link lang={lang} /> <span className="muted">{t("Revisado por el sitio el", "Reviewed by the site on")} {formatDate(p.verified_at, lang)}</span></div>}
              <div className="trust-line"><span aria-hidden>🕒</span> {t("Confirmado", "Confirmed")} {timeAgo(p.confirmed_at, new Date(), lang)} {t("por quien publica", "by the advertiser")}</div>
            </div>
            <ul className="facts">
              <li><b>{typeLabel(lang, p.type)}</b>{t("Tipo", "Type")}</li>
              <li><b>{opLabel(lang, p.operation)}</b>{t("Operación", "Operation")}</li>
              {lodging && p.max_guests != null && <li><b>{p.max_guests}</b>{t("Huéspedes (máx.)", "Guests (max)")}</li>}
              {lodging && p.beds != null && <li><b>{p.beds}</b>{t("Camas", "Beds")}</li>}
              {lodging && p.min_nights != null && <li><b>{p.min_nights}</b>{t("Noches mínimas", "Minimum nights")}</li>}
              {lodging && p.checkin && <li><b>{p.checkin}</b>{t("Entrada desde", "Check-in from")}</li>}
              {lodging && p.checkout && <li><b>{p.checkout}</b>{t("Salida hasta", "Check-out by")}</li>}
              {p.bedrooms != null && <li><b>{p.bedrooms}</b>{t("Recámaras", "Bedrooms")}</li>}
              {p.bathrooms != null && <li><b>{p.bathrooms}</b>{t("Baños", "Bathrooms")}</li>}
              {p.parking != null && <li><b>{p.parking}</b>{t("Estacionamientos", "Parking spaces")}</li>}
              {p.built_m2 != null && <li><b>{p.built_m2} m²</b>{t("Construcción", "Built area")}</li>}
              {p.land_m2 != null && <li><b>{p.land_m2} m²</b>{t("Terreno", "Lot size")}{p.land_dims ? <small> ({p.land_dims} m)</small> : null}</li>}
              <li><b>{p.colonia}</b>{t("Zona", "Area")}</li>
              <li><b>{agency ? <L href={`/inmobiliarias/${agency.slug}`}>{agency.name}</L> : p.owner_kind === "dueno" ? t("Dueño", "Owner") : t("Inmobiliaria / asesor", "Real-estate professional")}</b>{t("Publica", "Posted by")}</li>
            </ul>
            {agency && (
              <L href={`/inmobiliarias/${agency.slug}`} className="agency-chip">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {agency.logo_url ? <img src={agency.logo_url} alt="" width={40} height={40} /> : null}
                <span><small>{t("Publica:", "Posted by:")}</small> <b>{agency.name}</b>{agency.verified_at ? <em> ✓ {t("Verificada", "Verified")}</em> : null}</span>
              </L>
            )}
            {closed
              ? <p className="notice" style={{ margin: "10px 0" }}>{p.status === "sold" ? t("Esta propiedad ya se vendió.", "This property has been sold.") : t("Esta propiedad ya se rentó.", "This property has been rented.")} {t("Mira las similares abajo.", "See similar ones below.")}</p>
              : lodging
              ? <LodgingBooking slug={p.slug} title={tx.title} phone={p.whatsapp} blocked={blocked} maxGuests={p.max_guests ?? null} minNights={p.min_nights ?? null} lang={lang} />
              : <WhatsAppButton slug={p.slug} href={wa} ga={ga} />}
            <div className="tip">
              <strong>{t("Antes de pagar:", "Before paying:")}</strong> {lodging
                ? t("confirma por llamada o videollamada que el lugar existe y que quien te atiende es el anfitrión, revisa fotos recientes y no hagas anticipos a desconocidos. Acuerda por escrito precio, fechas y política de cancelación.", "confirm by call or video call that the place exists and that the person answering is the host, check recent photos, and do not send deposits to strangers. Agree on price, dates and the cancellation policy in writing.")
                : t("visita la propiedad, confirma que quien te la muestra es el dueño o su representante y no hagas anticipos a desconocidos.", "visit the property, confirm that the person showing it is the owner or their representative, and do not send deposits to strangers.")}{" "}
              <L href="/guias/como-evitar-fraudes-al-rentar">{t("Ver guía", "Read the guide")}</L>
            </div>
            <div className="share"><ShareButtons url={`${SITE_URL}${localizePath(lang, `/propiedad/${p.slug}`)}`} title={tx.title} /></div>
            <p className="muted small" style={{ marginTop: 12 }}>{t("Publicado el", "Posted on")} {formatDate(p.approved_at ?? p.created_at, lang)}</p>
            <ReportButton slug={p.slug} />
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="section">
          <h2>{t(`Más en ${p.colonia}`, `More in ${p.colonia}`)}</h2>
          <div className="grid">{similar.map((x) => <PropertyCard key={x.id} p={x} lang={lang} />)}</div>
        </section>
      )}

      <JsonLd data={propertyJsonLd(p, lang, tx, agency)} />
      {agency && <JsonLd data={agencyJsonLd(agency, lang)} />}
      <JsonLd data={breadcrumbJsonLd([
        { name: t("Inicio", "Home"), path: "/" },
        { name: opLabel(lang, p.operation), path: `/${p.operation}` },
        { name: typePlural(lang, p.type), path: `/${p.operation}/${typeSlug}` },
        { name: p.colonia, path: `/${p.operation}/${typeSlug}/${p.colonia_slug}` },
        { name: tx.title, path: `/propiedad/${p.slug}` },
      ], lang)} />
      <p className="muted small">{t("Ubicación", "Location")}: {p.colonia}, {CITY}.</p>
    </>
  );
}
