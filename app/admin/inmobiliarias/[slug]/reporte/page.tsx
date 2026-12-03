import { notFound, redirect } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { isAdmin } from "@/lib/admin";
import { getAgencyBySlug } from "@/lib/agencies";
import { agencyReport, currentMonth, delta, isMonth, monthLabel, pct } from "@/lib/agency-report";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reporte mensual (admin)", robots: { index: false } };

export default async function AgencyReportPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mes?: string }> }) {
  if (!(await isAdmin())) redirect("/admin");
  const { slug } = await params;
  const sp = await searchParams;
  const a = await getAgencyBySlug(slug);
  if (!a) notFound();
  const month = sp.mes && isMonth(sp.mes) ? sp.mes : currentMonth();
  const r = await agencyReport(a.id, month);
  const base = `/admin/inmobiliarias/${a.slug}/reporte`;
  return (
    <div className="stack">
      <p className="small no-print"><a href={`/admin/inmobiliarias/${a.slug}`}>← {a.name}</a></p>
      <h1>Reporte de {monthLabel(month)}: {a.name}</h1>
      <p className="muted small">Inmuebles Pátzcuaro · visitas a la ficha y clics al botón de WhatsApp. No cuenta robots ni visitas del administrador.</p>
      <p className="row no-print">
        <a className="btn btn-small btn-ghost" href={`${base}?mes=${r.prev}`}>← {monthLabel(r.prev)}</a>
        <a className="btn btn-small btn-ghost" href={`${base}?mes=${r.next}`}>{monthLabel(r.next)} →</a>
        <a className="btn btn-small" href={`${base}/csv?mes=${month}`}>Descargar CSV</a>
        <PrintButton />
      </p>
      <div className="stats">
        <div className="stat"><b>{r.totals.views}</b>visitas <small className="muted">({delta(r.totals.views, r.prevTotals.views)} vs. {monthLabel(r.prev)}: {r.prevTotals.views})</small></div>
        <div className="stat"><b>{r.totals.wa_clicks}</b>clics a WhatsApp <small className="muted">({delta(r.totals.wa_clicks, r.prevTotals.wa_clicks)} vs. {monthLabel(r.prev)}: {r.prevTotals.wa_clicks})</small></div>
        <div className="stat"><b>{pct(r.totals.wa_clicks, r.totals.views)}</b>clics por visita</div>
      </div>
      <table className="table">
        <thead><tr><th>Anuncio</th><th>Visitas</th><th>Clics WhatsApp</th><th>% clics</th><th>Idioma principal</th><th>País principal</th></tr></thead>
        <tbody>
          {r.rows.map((x) => (
            <tr key={x.slug}>
              <td data-label="Anuncio">{x.title}</td><td data-label="Visitas">{x.views}</td><td data-label="Clics WhatsApp">{x.clicks}</td>
              <td data-label="% clics">{pct(x.clicks, x.views)}</td><td data-label="Idioma">{x.top_lang === "en" ? "Inglés" : x.top_lang === "es" ? "Español" : "—"}</td><td data-label="País">{x.top_country ?? "—"}</td>
            </tr>
          ))}
          {r.rows.length === 0 && <tr><td colSpan={6} className="muted">Esta inmobiliaria aún no tiene anuncios asignados.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
