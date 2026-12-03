"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Calendar from "./Calendar";
import { compressPhoto } from "@/lib/compress";
import { MAX_PHOTOS } from "@/lib/config";

export type MyItem = {
  slug: string; title: string; description: string; price: number | null; currency: string; whatsapp: string; status: string; operation: string;
  views: number; wa_clicks: number; photo: string | null; photos: string[]; expires: string; edited: boolean; blocked: string[];
};
const STATUS: Record<string, string> = { pending: "En revisión", approved: "Publicado", rejected: "No aprobado", archived: "Dado de baja", sold: "Vendido", rented: "Rentado" };
const money = (n: number | null, op: string, cur = "MXN") => (n == null ? "Precio a tratar" : `$${n.toLocaleString("en-US")} ${cur}${op === "renta" ? " /mes" : op === "hospedaje" ? " /noche" : ""}`);

function Card({ it }: { it: MyItem }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [title, setTitle] = useState(it.title);
  const [desc, setDesc] = useState(it.description);
  const [price, setPrice] = useState(it.price == null ? "" : String(it.price));
  const [wa, setWa] = useState(it.whatsapp);
  const [cur, setCur] = useState(it.currency === "USD" ? "USD" : "MXN");
  const [photos, setPhotos] = useState<string[]>(it.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const photosChanged = JSON.stringify(photos) !== JSON.stringify(it.photos ?? []);
  async function addPhotos(files: FileList | null) {
    if (!files) return;
    setMsg(""); setUploading(true);
    try {
      for (const f of Array.from(files)) {
        if (photos.length >= MAX_PHOTOS) break;
        const blob = await compressPhoto(f);
        const fd = new FormData();
        fd.append("file", new File([blob], "foto.jpg", { type: "image/jpeg" }));
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.error || "No se pudo subir la foto");
        setPhotos((prev) => (prev.length < MAX_PHOTOS ? [...prev, j.url] : prev));
      }
    } catch (e) { setMsg(e instanceof Error ? e.message : "Error al subir la foto"); }
    finally { setUploading(false); }
  }
  const makeMain = (i: number) => setPhotos((p) => [p[i], ...p.filter((_, k) => k !== i)]);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    const res = await fetch(`/api/cuenta/anuncios/${it.slug}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, description: desc, price, currency: cur, whatsapp: wa, photos }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(j.error || "No se pudo guardar.");
    const added = photos.some((u) => !(it.photos ?? []).includes(u));
    setEditing(false); setMsg(it.status === "rejected" ? "Listo, lo mandamos a revisión otra vez." : added && it.status === "approved" ? "Cambios guardados. Como agregaste fotos nuevas, las revisamos antes de mostrar el anuncio otra vez." : "Cambios guardados."); router.refresh();
  }
  async function act(action: "renew" | "archive" | "sold" | "rented" | "reopen") {
    if (action === "archive" && !confirm("¿Dar de baja este anuncio? Dejará de mostrarse.")) return;
    setBusy(true); setMsg("");
    const res = await fetch(`/api/cuenta/anuncios/${it.slug}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    setBusy(false);
    if (!res.ok) return setMsg("No se pudo completar la acción.");
    setMsg(action === "renew" ? "Listo: seguirá visible 90 días más." : action === "sold" ? "Marcado como vendido. La ficha sigue visible 90 días con su etiqueta." : action === "rented" ? "Marcado como rentado. La ficha sigue visible 90 días con su etiqueta." : action === "reopen" ? "Volvió a publicarse." : "Anuncio dado de baja."); router.refresh();
  }
  async function copyLink() {
    const url = `${window.location.origin}/propiedad/${it.slug}`;
    try {
      if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ title: it.title, url }); return; }
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea"); ta.value = url; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch { /* sin portapapeles */ }
      ta.remove();
    }
    setMsg("Enlace copiado. Pégalo en tu publicación de Facebook o donde quieras.");
  }
  const [calOpen, setCalOpen] = useState(false);
  const [calBlocked, setCalBlocked] = useState<string[]>(it.blocked ?? []);
  const [calSaved, setCalSaved] = useState<string[]>(it.blocked ?? []);
  async function saveCalendar() {
    const cur = new Set(calBlocked), prev = new Set(calSaved);
    const block = calBlocked.filter((d) => !prev.has(d)), unblock = calSaved.filter((d) => !cur.has(d));
    setBusy(true); setMsg("");
    const res = await fetch(`/api/cuenta/anuncios/${it.slug}/calendario`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ block, unblock }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(j.error || "No se pudo guardar el calendario.");
    setCalBlocked(j.blocked); setCalSaved(j.blocked); setMsg("Calendario guardado. Los huéspedes ya ven tus fechas ocupadas.");
  }
  const live = it.status === "approved" || it.status === "pending";

  return (
    <div className="my-card">
      <div className="my-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {it.photo ? <img src={it.photo} alt="" loading="lazy" /> : <div className="my-noimg">Sin foto</div>}
        <div className="stack" style={{ gap: 4 }}>
          <strong>{it.title}</strong>
          <span className={`my-status my-${it.status}`}>{STATUS[it.status] ?? it.status}</span>
          <span className="muted small">{money(it.price, it.operation, it.currency)}</span>
        </div>
      </div>
      <div className="stats my-stats">
        <div className="stat"><b>{it.views}</b>visitas</div>
        <div className="stat"><b>{it.wa_clicks}</b>clics a WhatsApp</div>
      </div>
      {it.status === "approved" && <p className="muted small" style={{ margin: 0 }}>Visible hasta el {it.expires}. {it.edited && "Editado recientemente."}</p>}
      {it.status === "pending" && <p className="muted small" style={{ margin: 0 }}>Lo estamos revisando. Normalmente lo aprobamos el mismo día; cuando se publique podrás copiar su enlace aquí para compartirlo.</p>}
      {it.status === "rejected" && <p className="muted small" style={{ margin: 0 }}>No cumplió nuestras reglas. Corrígelo con “Editar” y lo revisamos otra vez.</p>}
      <div className="row">
        {it.status === "approved" && <button className="btn btn-small" onClick={copyLink}>Copiar enlace para compartir</button>}
        {it.status === "approved" && <a className="btn btn-small btn-ghost" href={`/propiedad/${it.slug}`}>Ver anuncio</a>}
        {live && <button className="btn btn-small" disabled={busy} onClick={() => act("renew")}>Sigue disponible</button>}
        {it.status === "approved" && it.operation !== "hospedaje" && <button className="btn btn-small btn-ghost" disabled={busy} onClick={() => act(it.operation === "renta" ? "rented" : "sold")}>{it.operation === "renta" ? "Ya se rentó" : "Ya se vendió"}</button>}
        {(it.status === "sold" || it.status === "rented") && <button className="btn btn-small" disabled={busy} onClick={() => act("reopen")}>Volver a publicar</button>}
        {it.operation === "hospedaje" && it.status !== "archived" && <button className="btn btn-small btn-ghost" disabled={busy} onClick={() => setCalOpen((v) => !v)}>{calOpen ? "Cerrar calendario" : "Calendario"}</button>}
        {it.status !== "archived" && <button className="btn btn-small btn-ghost" disabled={busy} onClick={() => setEditing((v) => !v)}>{editing ? "Cerrar" : "Editar"}</button>}
        {live && <button className="btn btn-small btn-ghost" disabled={busy} onClick={() => act("archive")}>Ya se rentó / vendió</button>}
      </div>
      {calOpen && (
        <div className="stack">
          <p className="muted small" style={{ margin: 0 }}>Marca las noches en que ya no tienes lugar. Los visitantes verán esas fechas como ocupadas.</p>
          <Calendar mode="edit" blocked={calBlocked} onChange={setCalBlocked} />
          <div className="row"><button className="btn btn-small" disabled={busy} onClick={saveCalendar}>{busy ? "Guardando…" : "Guardar calendario"}</button>
            {JSON.stringify(calBlocked) !== JSON.stringify(calSaved) && <span className="muted small">Hay cambios sin guardar.</span>}</div>
        </div>
      )}
      {editing && (
        <form onSubmit={save} className="form stack my-edit">
          <label>Título<input value={title} onChange={(e) => setTitle(e.target.value)} minLength={8} maxLength={90} required /></label>
          <label>Precio <select value={cur} onChange={(e) => setCur(e.target.value)} aria-label="Moneda"><option value="MXN">MXN</option><option value="USD">USD</option></select><input inputMode="numeric" value={price ? Number(price).toLocaleString("en-US") : ""} onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10))} placeholder="Vacío = a tratar" />
            <small className="muted">{price ? `= $${Number(price).toLocaleString("en-US")} ${cur}` : "Aparecerá como “Precio a tratar”."}</small></label>
          <label>WhatsApp<input value={wa} onChange={(e) => setWa(e.target.value)} inputMode="tel" required /></label>
          <fieldset className="photo-edit">
            <legend>Fotos ({photos.length} de {MAX_PHOTOS})</legend>
            <div className="thumbs">
              {photos.map((u, idx) => (
                <div key={u} className="thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt={`Foto ${idx + 1}`} draggable={false} />
                  {idx === 0 && <span className="thumb-main">Principal</span>}
                  {idx > 0 && <button type="button" className="thumb-star" title="Hacer principal" aria-label={`Hacer principal la foto ${idx + 1}`} onClick={() => makeMain(idx)}>★</button>}
                  <button type="button" aria-label={`Quitar foto ${idx + 1}`} onClick={() => setPhotos((p) => p.filter((x) => x !== u))}>×</button>
                </div>
              ))}
            </div>
            {photos.length === 0 && <p className="muted small" style={{ margin: "0 0 8px" }}>Este anuncio no tiene fotos. Los anuncios con fotos reciben muchas más visitas.</p>}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading || photos.length >= MAX_PHOTOS} onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} aria-label="Agregar fotos" />
            <small className="muted">{uploading ? "Subiendo fotos…" : "Toca ★ para elegir la principal y × para quitar una foto. Los cambios se guardan con el botón de abajo. Si agregas fotos nuevas, las revisamos otra vez."}</small>
          </fieldset>
          <label>Descripción<textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={8} minLength={30} maxLength={3000} required /></label>
          <button className="btn btn-small" disabled={busy || uploading}>{busy ? "Guardando…" : photosChanged ? "Guardar cambios y fotos" : "Guardar cambios"}</button>
        </form>
      )}
      {msg && <p className="ok small" role="status" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}

export default function MyListings({ items, email }: { items: MyItem[]; email: string }) {
  const router = useRouter();
  async function logout() { await fetch("/api/cuenta/salir", { method: "POST" }); router.refresh(); }
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Mis anuncios</h1>
        <a className="btn btn-small" href="/publicar">Publicar otro</a>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Sesión de <strong>{email}</strong> · este dispositivo te recuerda. <button type="button" className="linklike small" onClick={() => { if (confirm("Si sales, la próxima vez te pediremos un código por SMS. ¿Salir de este dispositivo?")) logout(); }}>Salir</button></p>
      {items.length === 0 && <p className="muted">Todavía no tienes anuncios con este correo.</p>}
      {items.map((it) => <Card key={it.slug} it={it} />)}
    </div>
  );
}
