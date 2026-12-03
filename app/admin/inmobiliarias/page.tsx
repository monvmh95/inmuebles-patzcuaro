import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { listAgencies } from "@/lib/agencies";
import AgencyForm from "@/components/AgencyForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inmobiliarias (admin)", robots: { index: false } };

export default async function AdminAgencies() {
  if (!(await isAdmin())) redirect("/admin");
  const list = await listAgencies();
  return (
    <div className="stack">
      <p className="small"><a href="/admin">← Administración</a></p>
      <h1>Inmobiliarias</h1>
      {list.length === 0 ? <p className="muted">Aún no hay inmobiliarias.</p> : (
        <table className="table">
          <thead><tr><th>Nombre</th><th>Anuncios activos</th><th>Verificada</th><th></th></tr></thead>
          <tbody>{list.map((a) => (
            <tr key={a.id}>
              <td data-label="Nombre">{a.name}</td><td data-label="Anuncios activos">{a.active}</td><td data-label="Verificada">{a.verified_at ? "Sí" : "No"}</td>
              <td><a className="btn btn-small btn-ghost" href={`/admin/inmobiliarias/${a.slug}`}>Editar y asignar</a>{" "}<a className="btn btn-small btn-ghost" href={`/admin/inmobiliarias/${a.slug}/reporte`}>Reporte</a></td>
            </tr>
          ))}</tbody>
        </table>
      )}
      <h2>Nueva inmobiliaria</h2>
      <AgencyForm />
    </div>
  );
}
