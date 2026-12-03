import { isAdmin } from "@/lib/admin";
import { getAgencyBySlug } from "@/lib/agencies";
import { agencyReport, currentMonth, isMonth, pct } from "@/lib/agency-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cell = (v: string | number | null) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // evita fórmulas al abrir en Excel
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  if (!(await isAdmin())) return new Response("No autorizado", { status: 401 });
  const { slug } = await ctx.params;
  const a = await getAgencyBySlug(slug);
  if (!a) return new Response("No encontrada", { status: 404 });
  const m = new URL(req.url).searchParams.get("mes") ?? "";
  const month = isMonth(m) ? m : currentMonth();
  const r = await agencyReport(a.id, month);
  const lines = [
    ["Anuncio", "Visitas", "Clics WhatsApp", "% clics", "Idioma principal", "País principal"].map(cell).join(","),
    ...r.rows.map((x) => [x.title, x.views, x.clicks, pct(x.clicks, x.views), x.top_lang ?? "", x.top_country ?? ""].map(cell).join(",")),
    ["TOTAL", r.totals.views, r.totals.wa_clicks, pct(r.totals.wa_clicks, r.totals.views), "", ""].map(cell).join(","),
  ];
  return new Response("﻿" + lines.join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="reporte-${a.slug}-${month}.csv"` },
  });
}
