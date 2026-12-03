import { query } from "./db";
import { FRESH, PUBLIC_COLS, type Property } from "./properties";

export type Agency = {
  id: number; slug: string; name: string; logo_url: string | null; description_es: string; description_en: string;
  whatsapp: string | null; email: string | null; website: string | null; verified_at: string | null; plan: string; created_at: string;
};
const COLS = `id, slug, name, logo_url, description_es, description_en, whatsapp, email, website, verified_at, plan, created_at`;

export async function getAgencyById(id: number): Promise<Agency | null> {
  return (await query<Agency>(`SELECT ${COLS} FROM agencies WHERE id = $1`, [id]))[0] ?? null;
}
export async function getAgencyBySlug(slug: string): Promise<Agency | null> {
  return (await query<Agency>(`SELECT ${COLS} FROM agencies WHERE slug = $1`, [slug]))[0] ?? null;
}

export type AgencyWithCount = Agency & { active: number };
/** Inmobiliarias con su número de anuncios activos (los que hoy se muestran en el sitio). */
export async function listAgencies(): Promise<AgencyWithCount[]> {
  return query<AgencyWithCount>(
    `SELECT a.id, a.slug, a.name, a.logo_url, a.description_es, a.description_en, a.whatsapp, a.email, a.website, a.verified_at, a.plan, a.created_at,
            (SELECT COUNT(*)::int FROM properties p WHERE p.agency_id = a.id AND ${FRESH}) AS active
       FROM agencies a ORDER BY active DESC, a.name`);
}
export async function countActive(agencyId: number): Promise<number> {
  const [r] = await query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM properties WHERE agency_id = $1 AND ${FRESH}`, [agencyId]);
  return r?.n ?? 0;
}
export async function listAgencyProperties(agencyId: number, limit = 60): Promise<Property[]> {
  return query<Property>(`SELECT ${PUBLIC_COLS} FROM properties WHERE agency_id = $1 AND ${FRESH} ORDER BY approved_at DESC NULLS LAST, id DESC LIMIT $2`, [agencyId, limit]);
}
export async function listAgencySlugsForSitemap(): Promise<{ slug: string; updated_at: string }[]> {
  return query(
    `SELECT a.slug, GREATEST(a.created_at, COALESCE(MAX(COALESCE(p.updated_at, p.approved_at, p.created_at)), a.created_at)) AS updated_at
       FROM agencies a JOIN properties p ON p.agency_id = a.id AND ${FRESH}
      GROUP BY a.id, a.slug`);
}
