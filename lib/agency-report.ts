import { query } from "./db";

export type Totals = { views: number; wa_clicks: number };
export type ReportRow = { slug: string; title: string; views: number; clicks: number; top_lang: string | null; top_country: string | null };
export type Report = { month: string; prev: string; next: string; totals: Totals; prevTotals: Totals; rows: ReportRow[] };

export const isMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export function currentMonth(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }).slice(0, 7);
}
export function shiftMonth(m: string, d: number): string {
  const [y, mo] = m.split("-").map(Number);
  const t = new Date(Date.UTC(y, mo - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function monthLabel(m: string): string {
  const [y, mo] = m.split("-").map(Number);
  return new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, mo - 1, 1)));
}

// El mes se mide en hora de Ciudad de México.
const START = `($2::date)::timestamp AT TIME ZONE 'America/Mexico_City'`;
const END = `(($2::date) + interval '1 month')::timestamp AT TIME ZONE 'America/Mexico_City'`;

async function totals(agencyId: number, month: string): Promise<Totals> {
  const [r] = await query<Totals>(
    `SELECT COUNT(*) FILTER (WHERE type='view')::int AS views, COUNT(*) FILTER (WHERE type='wa_click')::int AS wa_clicks
       FROM listing_events WHERE agency_id = $1 AND created_at >= ${START} AND created_at < ${END}`,
    [agencyId, `${month}-01`]);
  return r ?? { views: 0, wa_clicks: 0 };
}

export async function agencyReport(agencyId: number, month: string): Promise<Report> {
  const rows = await query<ReportRow>(
    `SELECT p.slug, p.title,
            COUNT(e.id) FILTER (WHERE e.type='view')::int AS views,
            COUNT(e.id) FILTER (WHERE e.type='wa_click')::int AS clicks,
            mode() WITHIN GROUP (ORDER BY e.lang) AS top_lang,
            mode() WITHIN GROUP (ORDER BY e.country) AS top_country
       FROM properties p
       LEFT JOIN listing_events e ON e.property_id = p.id AND e.agency_id = $1 AND e.created_at >= ${START} AND e.created_at < ${END}
      WHERE p.agency_id = $1 AND p.status <> 'archived'
      GROUP BY p.id, p.slug, p.title
      ORDER BY views DESC, p.id`,
    [agencyId, `${month}-01`]);
  const prev = shiftMonth(month, -1);
  return { month, prev, next: shiftMonth(month, 1), totals: await totals(agencyId, month), prevTotals: await totals(agencyId, prev), rows };
}

export const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(1)}%` : "—");
export function delta(now: number, before: number): string {
  if (before === 0) return now === 0 ? "sin cambio" : "nuevo";
  const d = ((now - before) / before) * 100;
  return `${d >= 0 ? "+" : ""}${d.toFixed(0)}%`;
}
