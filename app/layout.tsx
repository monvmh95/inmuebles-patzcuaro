import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";
import { CITY, SITE_NAME, SITE_URL, STATE } from "@/lib/config";
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { Logo } from "@/components/Art";
import { LangProvider } from "@/components/LangProvider";
import { getLang, getPublicPath, hf, tf } from "@/lib/lang";
import { switchPath } from "@/lib/i18n";
import { cookies } from "next/headers";
import NavMenu from "@/components/NavMenu";
import { SESSION_COOKIE } from "@/lib/account";

export async function generateMetadata(): Promise<Metadata> {
  const t = tf(await getLang());
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t(`${SITE_NAME} | Casas, terrenos y locales en renta y venta`, `${SITE_NAME} | Houses, land and commercial space for rent and sale`),
      template: `%s | ${SITE_NAME}`,
    },
    description: t(
      `Casas, departamentos, terrenos y locales en venta, renta y traspaso en ${CITY}, ${STATE}, de dueños e inmobiliarias. Publica gratis y escribe por WhatsApp a quien publica.`,
      `Houses, apartments, land and commercial space for sale, rent and transfer in ${CITY}, ${STATE}, Mexico, from owners and agencies. List for free and message the lister on WhatsApp.`,
    ),
    openGraph: { type: "website", locale: t("es_MX", "en_US"), siteName: SITE_NAME },
    twitter: { card: "summary_large_image" },
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = { themeColor: "#9c3a22", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const t = tf(lang);
  const h = hf(lang);
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  const other = switchPath(lang, await getPublicPath());
  return (
    <html lang={lang === "en" ? "en" : "es-MX"}>
      <body>
        <LangProvider lang={lang}>
          <header className="site-header">
            <div className="wrap header-row">
              <Link href={h("/")} className="logo">
                <Logo /> {SITE_NAME}
              </Link>
              <nav className="nav" aria-label={t("Principal", "Main")}>
                <Link href={h("/renta")} className="nav-sec">{t("Renta", "Rent")}</Link>
                <Link href={h("/venta")} className="nav-sec">{t("Venta", "Sale")}</Link>
                <Link href={h("/hospedaje")} className="nav-sec">{t("Hospedaje", "Lodging")}</Link>
                <Link href={h("/eventos")} className="nav-sec">{t("Eventos", "Events")}</Link>
                <Link href={h("/mapa")} className="nav-sec">{t("Mapa", "Map")}</Link>
                <Link href="/mis-anuncios" className="nav-sec">{signedIn ? "● " : ""}{t("Mis anuncios", "My listings")}</Link>
                <Link href={h("/favoritos")} className="nav-fav" aria-label={t("Mis favoritos", "My favorites")} title={t("Mis favoritos", "My favorites")}>♡<span className="nav-fav-t"> {t("Favoritos", "Favorites")}</span></Link>
                <a href={other} className="lang-switch nav-sec" hrefLang={lang === "en" ? "es-MX" : "en"} lang={lang === "en" ? "es" : "en"} aria-label={lang === "en" ? "Ver en español" : "View in English"}>{lang === "en" ? "ES" : "EN"}</a>
                <NavMenu otherLang={other} signedIn={signedIn} />
                <Link href={h("/publicar")} className="btn btn-small">{t("Publicar gratis", "List for free")}</Link>
              </nav>
            </div>
          </header>
          <div className="rebozo-bar" aria-hidden />
          <main className="wrap main">{children}</main>
          <footer className="site-footer">
            <div className="roof-divider" aria-hidden />
            <div className="wrap footer-grid">
              <div>
                <strong>{SITE_NAME}</strong>
                <p className="muted small">{t(`Tablón de propiedades de ${CITY}, ${STATE}. Casas, terrenos y locales de dueños e inmobiliarias.`, `Property board for ${CITY}, ${STATE}, Mexico. Homes, land and commercial space from owners and agencies.`)}</p>
              </div>
              <div className="small">
                <Link href={h("/guias/como-evitar-fraudes-al-rentar")}>{t("Cómo evitar fraudes al rentar", "How to avoid rental scams")}</Link><br />
                <Link href={h("/eventos")}>{t("Eventos en Pátzcuaro", "Events in Pátzcuaro")}</Link><br />
                <Link href={h("/guias")}>{t("Guías", "Guides")}</Link><br />
                <Link href={h("/guias/colonias")}>{t(`Colonias de ${CITY}`, `${CITY} neighborhoods`)}</Link><br />
                <Link href={h("/verificacion")}>{t("Qué es “Verificado”", "What “Verified” means")}</Link><br />
                <Link href="/mis-anuncios">{t("Mis anuncios", "My listings")}</Link><br />
                <Link href="/sugerencias">{t("Sugerencias", "Feedback")}</Link><br />
                <Link href="/terminos">{t("Términos", "Terms")}</Link> · <Link href="/privacidad">{t("Privacidad", "Privacy")}</Link>{lang === "en" && <span className="muted"> (Spanish)</span>}
              </div>
              <p className="muted small">
                {t(
                  `${SITE_NAME} es un portal de anuncios. No es una inmobiliaria, no intermedia operaciones y no cobra comisión. Antes de dar cualquier anticipo, visita la propiedad y verifica a quién le pagas.`,
                  `${SITE_NAME} is a listings portal. It is not a real estate agency, does not broker deals and charges no commission. Before paying any deposit, visit the property and verify who you are paying.`,
                )}
              </p>
            </div>
          </footer>
          <JsonLd data={organizationJsonLd(lang)} />
          <JsonLd data={websiteJsonLd(lang)} />
        </LangProvider>
        {process.env.NEXT_PUBLIC_GA_ID ? <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} /> : null}
      </body>
    </html>
  );
}
