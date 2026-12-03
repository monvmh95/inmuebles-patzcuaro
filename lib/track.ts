import { headers } from "next/headers";
import { query } from "./db";
import { isAdmin } from "./admin";
import { isBot } from "./util";

export type EventType = "view" | "wa_click" | "phone_click";

/** Contexto de la petición, leído una vez (antes de `after`). null si es un bot o el admin. */
export async function trackContext(): Promise<{ country: string | null; referrer_host: string | null } | null> {
  const h = await headers();
  if (isBot(h.get("user-agent")) || (await isAdmin())) return null;
  const country = (h.get("x-vercel-ip-country") || "").slice(0, 2).toUpperCase() || null;
  let referrer_host: string | null = null;
  try {
    const ref = h.get("referer");
    if (ref) {
      const host = new URL(ref).hostname.replace(/^www\./, "");
      if (host && host !== (h.get("host") || "").replace(/^www\./, "").split(":")[0]) referrer_host = host.slice(0, 120);
    }
  } catch {}
  return { country, referrer_host };
}

/** Registra un evento de una ficha en `listing_events` (la fuente de los reportes por mes). */
export async function recordListingEvent(propertyId: number, type: EventType, lang: string, ctx: { country: string | null; referrer_host: string | null }) {
  await query(
    `INSERT INTO listing_events (property_id, agency_id, type, lang, country, referrer_host)
     SELECT id, agency_id, $2, $3, $4, $5 FROM properties WHERE id = $1`,
    [propertyId, type, lang === "en" ? "en" : "es", ctx.country, ctx.referrer_host],
  );
}
