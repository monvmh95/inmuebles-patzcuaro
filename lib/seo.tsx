import { CITY, OPERATIONS, SITE_NAME, SITE_URL, STATE, TYPES } from "./config";
import type { Property } from "./properties";
import { localizePath, opPlural, typeLabel, type Lang } from "./i18n";
import { featureLabel } from "./features";
import type { Agency } from "./agencies";
import { postalCodeFor, shortColonia } from "./colonia-meta";
import { evDescription, evTitle, type EventRow } from "./events";

export function propertyTitle(p: Pick<Property, "type" | "operation" | "colonia">, lang: Lang = "es") {
  if (p.operation === "hospedaje") return lang === "en" ? `${typeLabel(lang, p.type)} to stay in ${p.colonia}, ${CITY}` : `${TYPES[p.type].label} para hospedarse en ${p.colonia}, ${CITY}`;
  return lang === "en"
    ? `${typeLabel(lang, p.type)} ${opPlural(lang, p.operation)} in ${p.colonia}, ${CITY}`
    : `${TYPES[p.type].label} ${OPERATIONS[p.operation].plural} en ${p.colonia}, ${CITY}`;
}


const round3 = (n: number) => Number(n.toFixed(3));
const ABOUT_TYPE: Partial<Record<Property["type"], { type: string; extra?: [string, string] }>> = {
  casa: { type: "House" }, cabana: { type: "House" }, departamento: { type: "Apartment" }, cuarto: { type: "Room" },
  terreno: { type: "Place", extra: ["Terreno", "Land"] }, huerta: { type: "Place", extra: ["Huerta", "Orchard"] },
  bodega: { type: "Place", extra: ["Bodega", "Warehouse"] }, local: { type: "Place", extra: ["Local comercial", "Commercial space"] },
};

/** Título de la ficha para el <title>: tipo, operación, colonia, recámaras y precio. La marca la agrega el template del layout. */
export function propertyMetaTitle(p: Property, lang: Lang = "es"): string {
  const en = lang === "en";
  const lodging = p.operation === "hospedaje";
  const zone = shortColonia(p.colonia);
  const head = en
    ? `${typeLabel(lang, p.type)} ${lodging ? "to stay" : opPlural(lang, p.operation)} in ${zone}`
    : `${TYPES[p.type].label} ${lodging ? "para hospedarse" : OPERATIONS[p.operation].plural} en ${zone}`;
  const beds = p.bedrooms != null && p.type !== "terreno" ? (en ? `${p.bedrooms} bd` : `${p.bedrooms} rec`) : null;
  let price: string | null = null;
  if (p.price != null) {
    const m = p.price / 1_000_000;
    const n = p.price >= 1_000_000 ? `${Number(m.toFixed(2))}${en ? "M" : " M"}` : new Intl.NumberFormat(en ? "en-US" : "es-MX").format(p.price);
    price = `${p.currency === "USD" ? "US$" : "$"}${n} ${p.currency ?? "MXN"}${lodging ? (en ? "/night" : "/noche") : p.operation === "renta" ? (en ? "/mo" : "/mes") : ""}`;
  }
  const parts = [head, beds, price].filter(Boolean) as string[];
  for (let i = parts.length; i > 0; i--) {
    const t = parts.slice(0, i).join(" · ");
    if (t.length <= 60 || i === 1) return t.length > 60 ? t.slice(0, 59).trimEnd() + "…" : t;
  }
  return head;
}

function placeBits(p: Property, lang: Lang) {
  const contained = {
    "@type": "Place",
    name: `${p.colonia}, ${CITY}`,
    url: `${SITE_URL}${localizePath(lang, `/${p.operation}/${TYPES[p.type].slug}/${p.colonia_slug}`)}`,
  };
  const cp = postalCodeFor(p.colonia_slug, p.colonia);
  const address = { "@type": "PostalAddress", addressLocality: CITY, addressRegion: STATE, addressCountry: "MX", ...(cp ? { postalCode: cp } : {}) };
  const geo = p.lat != null && p.lng != null ? { "@type": "GeoCoordinates", latitude: round3(p.lat), longitude: round3(p.lng) } : null;
  return { contained, address, geo };
}

export function propertyJsonLd(p: Property, lang: Lang = "es", text?: { title: string; description: string }, agency?: Pick<Agency, "slug"> | null) {
  const url = `${SITE_URL}${localizePath(lang, `/propiedad/${p.slug}`)}`;
  const isRent = p.operation === "renta";
  if (p.operation === "hospedaje") return lodgingJsonLd(p, lang, text, url);
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: text?.title ?? p.title,
    description: (text?.description ?? p.description).slice(0, 500),
    url,
    datePosted: new Date(p.approved_at ?? p.created_at).toISOString(),
    dateModified: new Date(p.updated_at ?? p.approved_at ?? p.created_at).toISOString(),
    image: p.photos,
    inLanguage: lang === "en" ? "en" : "es-MX",
    about: (() => {
      const { contained, address, geo } = placeBits(p, lang);
      const en = lang === "en";
      const map = ABOUT_TYPE[p.type] ?? { type: "House" };
      const amen: { name: string; value: boolean | number }[] = [
        ...(p.features ?? []).map((k) => featureLabel(k, en ? "en" : "es")).filter((n): n is string => Boolean(n)).map((name) => ({ name, value: true })),
        ...(p.lake_view ? [{ name: en ? "Lake view" : "Vista al lago", value: true }] : []),
        ...(p.parking != null ? [{ name: en ? "Parking spaces" : "Estacionamientos", value: p.parking }] : []),
      ];
      return {
        "@type": map.type,
        ...(map.extra ? { additionalType: en ? map.extra[1] : map.extra[0] } : {}),
        address,
        containedInPlace: contained,
        ...(geo ? { geo } : {}),
        ...(p.bedrooms != null ? { numberOfBedrooms: p.bedrooms } : {}),
        ...(p.bathrooms != null ? { numberOfBathroomsTotal: p.bathrooms } : {}),
        ...(p.land_m2 != null ? { lotSize: { "@type": "QuantitativeValue", value: p.land_m2, unitCode: "MTK" } } : {}),
        ...(amen.length ? { amenityFeature: amen.map((a) => ({ "@type": "LocationFeatureSpecification", ...a })) } : {}),
        ...((p.features ?? []).includes("mascotas") ? { petsAllowed: true } : {}),
        ...(p.built_m2 != null ? { floorSize: { "@type": "QuantitativeValue", value: p.built_m2, unitCode: "MTK" } } : {}),
      };
    })(),
    ...(p.price != null && p.status !== "archived"
      ? {
          offers: {
            "@type": "Offer",
            price: p.price,
            priceCurrency: p.currency ?? "MXN",
            availability: p.status === "sold" || p.status === "rented" ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
            url,
            ...(agency ? { seller: { "@id": `${SITE_URL}/inmobiliarias/${agency.slug}#agent` } } : {}),
            ...(isRent ? { priceSpecification: { "@type": "UnitPriceSpecification", price: p.price, priceCurrency: p.currency ?? "MXN", unitText: "MONTH" } } : {}),
          },
        }
      : {}),
  };
}

function lodgingJsonLd(p: Property, lang: Lang, text: { title: string; description: string } | undefined, url: string) {
  const names = [...(p.features ?? []).map((k) => featureLabel(k, lang === "en" ? "en" : "es")), ...(p.custom_features ?? [])].filter((n): n is string => Boolean(n));
  return {
    "@context": "https://schema.org",
    "@type": p.type === "hotel" ? "Hotel" : p.type === "hostal" ? "Hostel" : p.type === "posada" ? "BedAndBreakfast" : "LodgingBusiness",
    name: text?.title ?? p.title,
    description: (text?.description ?? p.description).slice(0, 500),
    url,
    image: p.photos,
    inLanguage: lang === "en" ? "en" : "es-MX",
    address: placeBits(p, lang).address,
    containedInPlace: placeBits(p, lang).contained,
    ...(placeBits(p, lang).geo ? { geo: placeBits(p, lang).geo } : {}),
    ...(p.price != null ? { priceRange: lang === "en" ? `From $${p.price} MXN per night` : `Desde $${p.price} MXN por noche` } : {}),
    ...(p.checkin ? { checkinTime: p.checkin } : {}),
    ...(p.checkout ? { checkoutTime: p.checkout } : {}),
    ...((p.features ?? []).includes("h_mascotas") ? { petsAllowed: true } : {}),
    ...(p.lake_view ? { amenityFeature: [...names, lang === "en" ? "Lake view" : "Vista al lago"].map((name) => ({ "@type": "LocationFeatureSpecification", name, value: true })) } : names.length ? { amenityFeature: names.map((name) => ({ "@type": "LocationFeatureSpecification", name, value: true })) } : {}),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[], lang: Lang = "es") {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${SITE_URL}${localizePath(lang, it.path)}` })),
  };
}

export function itemListJsonLd(name: string, props: Pick<Property, "slug" | "title">[], lang: Lang = "es") {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: props.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}${localizePath(lang, `/propiedad/${p.slug}`)}`, name: p.title })),
  };
}

export const ORG_ID = `${SITE_URL}/#org`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export function organizationJsonLd(lang: Lang = "es") {
  const social = (process.env.NEXT_PUBLIC_SOCIAL_URLS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/logo.png`,
    description: lang === "en"
      ? "Listings portal for properties in Pátzcuaro and the surrounding area, from owners and real estate agencies. It is not a real estate agency and charges no commission."
      : "Portal de anuncios de propiedades en Pátzcuaro y alrededores, de dueños e inmobiliarias. No es una inmobiliaria ni cobra comisión.",
    areaServed: { "@type": "City", name: `${CITY}, ${STATE}` },
    ...(social.length ? { sameAs: social } : {}),
  };
}

export function websiteJsonLd(lang: Lang = "es") {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    url: lang === "en" ? `${SITE_URL}/en` : `${SITE_URL}/`,
    inLanguage: ["es-MX", "en"],
    publisher: { "@id": ORG_ID },
    description: lang === "en"
      ? `Houses, apartments, land and commercial space for sale, rent and transfer in ${CITY}, ${STATE}, Mexico, from owners and real estate agencies.`
      : `Casas, departamentos, terrenos y locales en venta, renta y traspaso en ${CITY}, ${STATE}, de dueños e inmobiliarias.`,
  };
}

export function articleJsonLd(o: { headline: string; path: string; published: string; updated: string }, lang: Lang = "es") {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: o.headline,
    inLanguage: lang === "en" ? "en" : "es-MX",
    datePublished: o.published,
    dateModified: o.updated,
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    mainEntityOfPage: `${SITE_URL}${localizePath(lang, o.path)}`,
  };
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function eventJsonLd(e: EventRow, lang: Lang = "es") {
  const url = `${SITE_URL}${localizePath(lang, `/eventos/${e.series}`)}`;
  const status = e.event_status === "cancelled" ? "EventCancelled" : e.event_status === "postponed" ? "EventPostponed" : "EventScheduled";
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: evTitle(e, lang),
    description: evDescription(e, lang).replace(/\s+/g, " ").slice(0, 500),
    url,
    startDate: e.starts_on,
    endDate: e.ends_on,
    eventStatus: `https://schema.org/${status}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    inLanguage: lang === "en" ? "en" : "es-MX",
    image: [`${SITE_URL}/eventos/${e.series}/opengraph-image`],
    location: {
      "@type": "Place",
      name: e.venue || e.city,
      address: { "@type": "PostalAddress", ...(e.address ? { streetAddress: e.address } : {}), addressLocality: e.city, addressRegion: STATE, addressCountry: "MX" },
    },
    ...(e.organizer ? { organizer: { "@type": "Organization", name: e.organizer } } : {}),
    ...(e.is_free === true ? { isAccessibleForFree: true } : {}),
  };
}

export function eventsListJsonLd(name: string, items: EventRow[], lang: Lang = "es") {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((e, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}${localizePath(lang, `/eventos/${e.series}`)}`, name: evTitle(e, lang) })),
  };
}

export function agencyJsonLd(a: Pick<Agency, "slug" | "name" | "logo_url" | "description_es" | "description_en" | "website">, lang: Lang = "es") {
  const url = `${SITE_URL}${localizePath(lang, `/inmobiliarias/${a.slug}`)}`;
  const desc = (lang === "en" ? a.description_en || a.description_es : a.description_es || a.description_en).replace(/\s+/g, " ").trim();
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": `${SITE_URL}/inmobiliarias/${a.slug}#agent`,
    name: a.name,
    url,
    ...(a.logo_url ? { logo: a.logo_url, image: a.logo_url } : {}),
    ...(desc ? { description: desc.slice(0, 500) } : {}),
    areaServed: { "@type": "City", name: `${CITY}, ${STATE}` },
    ...(a.website ? { sameAs: [a.website] } : {}),
  };
}
