import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { getAgencyBySlug } from "@/lib/agencies";
import { query } from "@/lib/db";
import { assignByWhatsapp, assignListings } from "../../actions";
import AgencyForm from "@/components/AgencyForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inmobiliaria (admin)", robots: { index: false } };

type Row = { id: number; title: string; operation: string; colonia: string; status: string; whatsapp: string; agency_id: number | null };

export default async function AdminAgency({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await isAdmin())) redirect("/admin");
  const { slug } = await params;
  const a = await getAgencyBySlug(slug);
  if (!a) notFound();
  const rows = await query<Row>(`SELECT id, title, operation, colonia, status, whatsapp, agency_id FROM properties WHERE status <> 'archived' ORDER BY (agency_id = $1) DESC NULLS LAST, id DESC LIMIT 300`, [a.id]);
  const back = `/admin/inmobiliarias/${a.slug}`;
  return (
    <div className="stack">
      <p className="small"><a href="/admin/inmobiliarias">← Inmobiliarias</a> · <a href={`/inmobiliarias/${a.slug}`}>Ver perfil público</a> · <a href={`/admin/inmobiliarias/${a.slug}/reporte`}>Reporte mensual</a></p>
      <h1>{a.name}</h1>
      <AgencyForm a={a} />

      <h2>Asignar anuncios</h2>
      <form action={assignByWhatsapp} className="form" style={{ maxWidth: 560 }}>
        <input type="hidden" name="agency_id" value={a.id} /><input type="hidden" name="back" value={back} />
        <label>Asignar todos los anuncios de un WhatsApp<input name="whatsapp" inputMode="tel" placeholder="434 123 4567" required /></label>
        <button className="btn btn-small">Asignar por WhatsApp</button>
      </form>
      <form action={assignListings} className="form">
        <input type="hidden" name="agency_id" value={a.id} /><input type="hidden" name="back" value={back} />
        <p className="muted small">Marca los anuncios y elige la acción. Los de esta inmobiliaria salen primero.</p>
        <div style={{ maxHeight: 420, overflow: "auto", border: "1px solid var(--line)", borderRadius: 10, padding: 8 }}>
          {rows.map((r) => (
            <label key={r.id} className="check" style={{ padding: "4px 0" }}>
              <input type="checkbox" name="ids" value={r.id} />
              <span>{r.agency_id === a.id ? "✓ " : r.agency_id ? "(otra) " : ""}{r.title} <span className="muted small">· {r.operation} · {r.colonia} · {r.status}</span></span>
            </label>
          ))}
        </div>
        <div className="row">
          <button className="btn btn-small" name="mode" value="add">Asignar marcados a {a.name}</button>
          <button className="btn btn-small btn-ghost" name="mode" value="remove">Quitar marcados de su inmobiliaria</button>
        </div>
      </form>
    </div>
  );
}
