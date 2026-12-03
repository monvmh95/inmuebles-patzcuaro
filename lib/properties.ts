import { query } from "./db";
import type { Operation, PropType } from "./config";

// Un anuncio se oculta solo si el dueño no confirma que sigue disponible en 90 días.
export const FRESH = "status = 'approved' AND confirmed_at > now() - interval '90 days'";

export type Property = {
  id: number;
  slug: string;
  operation: Operation;
  type: PropType;
  title: string;
  description: string;
  price: number | null;
  colonia: string;
  colonia_slug: string;
  bedrooms: number | null;
  bathrooms: number | null;
  land_m2: number | null;
  land_dims?: string | null;
  features?: string[];
  built_m2: number | null;
  owner_kind: "dueno" | "agente";
  whatsapp: string;
  photos: string[];
  status: "pending" | "approved" | "rejected" | "archived" | "sold" | "rented";
  views: number;
  wa_clicks: number;
  created_at: string;
  approved_at: string | null;
  confirmed_at: string;
  verified_at: string | null;
  lat: number | null;
  lng: number | null;
  lake_view: boolean;
  max_guests?: number | null;
  beds?: number | null;
  min_nights?: number | null;
  checkin?: string | null;
  checkout?: string | null;
  house_rules?: string | null;
  custom_features?: string[];
  currency: "MXN" | "USD";
  updated_at: string | null;
  closed_at: string | null;
  parking: number | null;
  agency_id: number | null;
};

export const PUBLIC_COLS = `id, slug, operation, type, title, description, price, colonia, colonia_slug, bedrooms, bathrooms,
  land_m2, built_m2, owner_kind, whatsapp, photos, status, views, wa_clicks, created_at, approved_at, confirmed_at, verified_at, lat, lng, lake_view, land_dims, features,
  max_guests, beds, min_nights, checkin, checkout, house_rules, custom_features, currency, updated_at, closed_at, parking, agency_id`;

export type Filters = {
  operation?: Operation;
  type?: PropType;
  colonia_slug?: string;
  minPrice?: number;
  maxPrice?: number;
  q?: string;
  lake?: boolean;
  limit?: number;
  offset?: number;
};

export async function listProperties(f: Filters = {}): Promise<Property[]> {
  const where = [FRESH];
  const params: unknown[] = [];
  const add = (cond: string, v: unknown) => {
    params.push(v);
    where.push(cond.replace("$$", `$${params.length}`));
  };
  if (f.operation) add("operation = $$", f.operation);
  if (f.type) add("type = $$", f.type);
  if (f.colonia_slug) add("colonia_slug = $$", f.colonia_slug);
  if (f.minPrice != null) add("price >= $$", f.minPrice);
  if (f.maxPrice != null) add("price <= $$", f.maxPrice);
  if (f.lake) where.push("lake_view = true");
  if (f.q) {
    params.push(`%${f.q.replace(/[%_\\]/g, "")}%`);
    const n = params.length;
    where.push(`(title ILIKE $${n} OR description ILIKE $${n} OR colonia ILIKE $${n})`);
  }
  params.push(Math.min(f.limit ?? 24, 60), f.offset ?? 0);
  const sqlText = `SELECT ${PUBLIC_COLS} FROM properties WHERE ${where.join(" AND ")}
    ORDER BY approved_at DESC NULLS LAST, id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;
  return query<Property>(sqlText, params);
}

/** Vendidas y rentadas siguen visibles 90 días con su etiqueta; después la ficha redirige a la zona. */
const CLOSED = "status IN ('sold','rented') AND closed_at > now() - interval '90 days'";

export async function getBySlug(slug: string): Promise<Property | null> {
  const rows = await query<Property>(`SELECT ${PUBLIC_COLS} FROM properties WHERE slug = $1 AND (${FRESH} OR ${CLOSED})`, [slug]);
  return rows[0] ?? null;
}

/** Ficha vendida o rentada hace más de 90 días: devuelve su zona para redirigir. */
export async function getExpiredClosed(slug: string): Promise<{ operation: string; type: string; colonia_slug: string } | null> {
  const rows = await query<{ operation: string; type: string; colonia_slug: string }>(
    `SELECT operation, type, colonia_slug FROM properties WHERE slug = $1 AND status IN ('sold','rented') AND closed_at <= now() - interval '90 days'`, [slug]);
  return rows[0] ?? null;
}

export async function listColonias(): Promise<{ colonia: string; colonia_slug: string; total: number }[]> {
  return query(
    `SELECT MIN(colonia) AS colonia, colonia_slug, COUNT(*)::int AS total
     FROM properties WHERE ${FRESH} GROUP BY colonia_slug ORDER BY total DESC, colonia_slug`,
  );
}

export async function countsByOperation(): Promise<Record<string, number>> {
  const rows = await query<{ operation: string; total: number }>(
    `SELECT operation, COUNT(*)::int AS total FROM properties WHERE ${FRESH} GROUP BY operation`,
  );
  return Object.fromEntries(rows.map((r) => [r.operation, r.total]));
}

export async function listAllSlugs(): Promise<{ slug: string; updated: string }[]> {
  return query(`SELECT slug, COALESCE(updated_at, edited_at, approved_at, created_at) AS updated FROM properties WHERE ${FRESH} ORDER BY id DESC LIMIT 5000`);
}

export async function listLandingCombos(): Promise<{ operation: string; type: string; colonia_slug: string }[]> {
  return query(`SELECT DISTINCT operation, type, colonia_slug FROM properties WHERE ${FRESH}`);
}

export type MapPoint = Pick<Property, "slug" | "operation" | "type" | "title" | "price" | "colonia" | "photos" | "lat" | "lng" | "currency">;

export async function listMapPoints(f: { operation?: Operation; type?: PropType; lake?: boolean } = {}): Promise<MapPoint[]> {
  const where = [FRESH, "lat IS NOT NULL", "lng IS NOT NULL"];
  const params: unknown[] = [];
  if (f.operation) { params.push(f.operation); where.push(`operation = $${params.length}`); }
  if (f.type) { params.push(f.type); where.push(`type = $${params.length}`); }
  if (f.lake) where.push("lake_view = true");
  return query<MapPoint>(
    `SELECT slug, operation, type, title, price, colonia, photos, lat, lng, currency FROM properties WHERE ${where.join(" AND ")}
     ORDER BY approved_at DESC NULLS LAST LIMIT 300`, params);
}

export async function listBySlugs(slugs: string[]): Promise<Property[]> {
  if (!slugs.length) return [];
  return query<Property>(`SELECT ${PUBLIC_COLS} FROM properties WHERE slug = ANY($1::text[]) AND ${FRESH}`, [slugs.slice(0, 60)]);
}

/** Fechas ocupadas de un anuncio de hospedaje, de hoy en adelante (hora de Pátzcuaro), como "YYYY-MM-DD". */
export async function getBlockedDates(propertyId: number): Promise<string[]> {
  const rows = await query<{ d: string }>(
    `SELECT to_char(day, 'YYYY-MM-DD') AS d FROM blocked_dates
      WHERE property_id = $1 AND day >= (now() AT TIME ZONE 'America/Mexico_City')::date ORDER BY day`, [propertyId]);
  return rows.map((r) => r.d);
}
