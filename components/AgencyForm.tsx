import { saveAgency } from "@/app/admin/actions";

export default function AgencyForm({ a }: { a?: { id: number; name: string; slug: string; logo_url: string | null; description_es: string; description_en: string; whatsapp: string | null; email: string | null; website: string | null; verified_at: string | null } }) {
  return (
    <form action={saveAgency} className="form" style={{ maxWidth: 560 }}>
      {a && <input type="hidden" name="id" value={a.id} />}
      <label>Nombre<input name="name" required maxLength={80} defaultValue={a?.name} /></label>
      <label>Slug (la dirección: /inmobiliarias/…)<input name="slug" maxLength={80} defaultValue={a?.slug} placeholder="se genera del nombre" /></label>
      <label>Logo (PNG, JPG o WebP, máx. 2 MB)<input name="logo" type="file" accept="image/png,image/jpeg,image/webp" /></label>
      <label>…o URL del logo<input name="logo_url" maxLength={300} defaultValue={a?.logo_url ?? ""} placeholder="https://…" /></label>
      <label>Descripción (español)<textarea name="description_es" rows={4} maxLength={1500} defaultValue={a?.description_es} /></label>
      <label>Descripción (inglés)<textarea name="description_en" rows={4} maxLength={1500} defaultValue={a?.description_en} /></label>
      <label>WhatsApp<input name="whatsapp" maxLength={25} defaultValue={a?.whatsapp ?? ""} inputMode="tel" /></label>
      <label>Correo (no se muestra)<input name="email" type="email" maxLength={120} defaultValue={a?.email ?? ""} /></label>
      <label>Sitio web<input name="website" maxLength={200} defaultValue={a?.website ?? ""} placeholder="https://…" /></label>
      <label className="check"><input name="verified" type="checkbox" defaultChecked={Boolean(a?.verified_at)} /><span>Verificada (muestra el sello)</span></label>
      <button className="btn">{a ? "Guardar cambios" : "Crear inmobiliaria"}</button>
    </form>
  );
}
