"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { sha256 } from "@/lib/util";
import { after } from "next/server";
import { prewarmTranslations } from "@/lib/ai";
import { redirect } from "next/navigation";
import { checkPassword, clearAdminCookie, isAdmin, setAdminCookie } from "@/lib/admin";
import { del, put } from "@vercel/blob";
import { startSession } from "@/lib/account";
import { query } from "@/lib/db";
import { normalizeMxPhone } from "@/lib/util";
import { scheduleKing } from "@/lib/king";
import { randomId, slugify } from "@/lib/util";
import { saveColoniaContent } from "@/lib/colonias";

async function guard() {
  if (!(await isAdmin())) redirect("/admin");
}
function id(fd: FormData) {
  const n = Number(fd.get("id"));
  if (!Number.isInteger(n) || n <= 0) throw new Error("id inválido");
  return n;
}
function refresh() {
  revalidatePath("/", "layout");
}

export async function login(fd: FormData) {
  await new Promise((r) => setTimeout(r, 700));
  const h = await headers();
  const ip = sha256(`${h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown"}|${process.env.SESSION_SECRET || "inm"}`);
  // Freno a la fuerza bruta: 5 fallos por IP cada 15 minutos (sin tope global, para que nadie pueda dejarte fuera a propósito).
  const [{ mine, all }] = await query<{ mine: number; all: number }>(
    `SELECT COUNT(*) FILTER (WHERE ip_hash = $1 AND created_at > now() - interval '15 minutes')::int AS mine, COUNT(*)::int AS all FROM admin_fails WHERE created_at > now() - interval '1 hour'`,
    [ip],
  ).catch(() => [{ mine: 0, all: 0 }]);
  if (mine >= 5) redirect("/admin?acceso=bloqueado");
  if (checkPassword(String(fd.get("password") ?? ""))) await setAdminCookie();
  else await query(`INSERT INTO admin_fails (ip_hash) VALUES ($1)`, [ip]).catch(() => {});
  redirect("/admin");
}
export async function logout() {
  await clearAdminCookie();
  redirect("/admin");
}
export async function approve(fd: FormData) {
  await guard();
  const pid = id(fd);
  await query(`UPDATE properties SET status='approved', approved_at=now(), confirmed_at=now() WHERE id=$1`, [pid]);
  // Deja lista la traducción al inglés (si hay IA configurada) sin hacer esperar al moderador.
  after(async () => {
    const r = await query<{ title: string; description: string }>(`SELECT title, description FROM properties WHERE id=$1`, [pid]).catch(() => []);
    if (r[0]) await prewarmTranslations(r[0].title, r[0].description).catch(() => {});
  });
  refresh();
}
export async function setPrice(fd: FormData) {
  await guard();
  const raw = String(fd.get("price") ?? "").replace(/[^\d]/g, "");
  const price = raw === "" ? null : Number(raw);
  if (price != null && (!Number.isInteger(price) || price < 0 || price > 2_000_000_000)) throw new Error("precio inválido");
  await query(`UPDATE properties SET price=$2 WHERE id=$1`, [id(fd), price]);
  refresh();
}
export async function savePublisher(fd: FormData) {
  await guard();
  const wa = String(fd.get("whatsapp") ?? "").replace(/\D/g, "");
  if (wa.length !== 10) throw new Error("whatsapp inválido");
  const rawLimit = String(fd.get("limit") ?? "").trim();
  const limit = rawLimit === "" ? null : Number(rawLimit);
  if (limit != null && (!Number.isInteger(limit) || limit < 0 || limit > 100_000)) throw new Error("límite inválido");
  const note = String(fd.get("note") ?? "").trim().slice(0, 300) || null;
  const blocked = fd.get("blocked") === "on";
  await query(
    `INSERT INTO publishers (whatsapp, listing_limit, blocked, note, updated_at) VALUES ($1,$2,$3,$4,now())
     ON CONFLICT (whatsapp) DO UPDATE SET listing_limit=$2, blocked=$3, note=$4, updated_at=now()`,
    [wa, limit, blocked, note],
  );
  // El mismo ajuste vale para los correos que esa persona ha usado.
  const mails = await query<{ e: string }>(`SELECT DISTINCT email_norm AS e FROM properties WHERE whatsapp = $1 AND email_norm IS NOT NULL`, [wa]);
  for (const { e } of mails) {
    await query(
      `INSERT INTO publishers (whatsapp, listing_limit, blocked, note, updated_at) VALUES ($1,$2,$3,$4,now())
       ON CONFLICT (whatsapp) DO UPDATE SET listing_limit=$2, blocked=$3, note=$4, updated_at=now()`,
      [e, limit, blocked, note],
    );
  }
  refresh();
}
export async function reject(fd: FormData) {
  await guard();
  await query(`UPDATE properties SET status='rejected' WHERE id=$1`, [id(fd)]);
  refresh();
}
export async function verify(fd: FormData) {
  await guard();
  await query(`UPDATE properties SET verified_at=now() WHERE id=$1`, [id(fd)]);
  refresh();
}
export async function unverify(fd: FormData) {
  await guard();
  await query(`UPDATE properties SET verified_at=NULL WHERE id=$1`, [id(fd)]);
  refresh();
}
export async function archive(fd: FormData) {
  await guard();
  await query(`UPDATE properties SET status='archived' WHERE id=$1`, [id(fd)]);
  refresh();
}
export async function resolveReport(fd: FormData) {
  await guard();
  await query(`UPDATE reports SET resolved=true WHERE id=$1`, [id(fd)]);
  refresh();
}
export async function handleSuggestion(fd: FormData) {
  await guard();
  await query(`UPDATE suggestions SET handled=true WHERE id=$1`, [id(fd)]);
  refresh();
}
/** Solo para pruebas internas: agenda un turno de Rey sin cobro. */
export async function grantKing(fd: FormData) {
  await guard();
  await scheduleKing(id(fd), `admin-${randomId(6)}`, "admin");
  refresh();
}

export async function saveColonia(fd: FormData) {
  await guard();
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  const intro = String(fd.get("intro") ?? "").trim().slice(0, 4000);
  const slug = slugify(String(fd.get("slug") || name));
  if (!name || !slug) return;
  await saveColoniaContent(slug, name, intro);
  refresh();
}

/** Borra TODOS los anuncios (y sus fotos). Pide escribir BORRAR. Conserva cuentas, sesiones, límites y sugerencias. */
export async function deleteAllListings(fd: FormData) {
  await guard();
  if (String(fd.get("confirm") ?? "").trim() !== "BORRAR") redirect("/admin?borrado=cancelado");
  const rows = await query<{ photos: string[] | null }>(`SELECT photos FROM properties`);
  const urls = rows.flatMap((r) => r.photos ?? []).filter((u) => typeof u === "string" && u.includes(".public.blob.vercel-storage.com/"));
  const deleted = await query<{ id: number }>(`DELETE FROM properties RETURNING id`);
  for (let i = 0; i < urls.length; i += 100) await del(urls.slice(i, i + 100)).catch((e) => console.error("blob del:", e));
  refresh();
  redirect(`/admin?borrado=${deleted.length}`);
}

/** Solo admin: abre en ESTE navegador una sesión de cuenta (como si hubiera verificado ese celular por SMS), sin gastar créditos. Para pruebas y soporte. */
export async function openTestSession(fd: FormData) {
  await guard();
  const phone = normalizeMxPhone(String(fd.get("phone") ?? ""));
  if (!phone) redirect("/admin?sesion=invalida");
  await startSession(phone, "sms");
  console.warn("admin: sesión de prueba abierta para", phone.slice(0, 3) + "****" + phone.slice(-2));
  redirect("/publicar");
}

export async function approveEvent(fd: FormData) {
  await guard();
  await query(`UPDATE events SET status='approved', approved_at=now(), updated_at=now() WHERE id=$1`, [id(fd)]);
  refresh();
}
export async function rejectEvent(fd: FormData) {
  await guard();
  // Se conserva la fila como "rejected" para que el evento no se vuelva a cargar solo.
  await query(`UPDATE events SET status='rejected', updated_at=now() WHERE id=$1`, [id(fd)]);
  refresh();
}
export async function setEventStatus(fd: FormData) {
  await guard();
  const st = String(fd.get("event_status"));
  if (!["scheduled", "cancelled", "postponed"].includes(st)) throw new Error("estado inválido");
  await query(`UPDATE events SET event_status=$2, updated_at=now() WHERE id=$1`, [id(fd), st]);
  refresh();
}

/* ---------- Inmobiliarias ---------- */

const safeBack = (fd: FormData) => { const b = String(fd.get("back") || ""); return b.startsWith("/admin/") ? b : "/admin/inmobiliarias"; };
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

export async function saveAgency(fd: FormData) {
  await guard();
  const name = clean(fd.get("name"), 80);
  const existing = Number(fd.get("id")) || 0;
  const slug = slugify(clean(fd.get("slug"), 80) || name);
  if (!name || !slug) return;
  let logo = clean(fd.get("logo_url"), 300) || null;
  const file = fd.get("logo");
  if (file instanceof File && file.size > 0 && process.env.BLOB_READ_WRITE_TOKEN && /^image\/(png|jpeg|webp)$/.test(file.type) && file.size <= 2_000_000) {
    const ext = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : "webp";
    logo = (await put(`agencias/${slug}.${ext}`, file, { access: "public", contentType: file.type, addRandomSuffix: true })).url;
  }
  const phone = clean(fd.get("whatsapp"), 25) ? normalizeMxPhone(clean(fd.get("whatsapp"), 25)) : null;
  const website = clean(fd.get("website"), 200);
  const vals = [name, slug, logo, clean(fd.get("description_es"), 1500), clean(fd.get("description_en"), 1500), phone, clean(fd.get("email"), 120) || null,
    /^https?:\/\//.test(website) ? website : null, fd.get("verified") === "on"];
  if (existing) {
    await query(
      `UPDATE agencies SET name=$2, slug=$3, logo_url=COALESCE($4, logo_url), description_es=$5, description_en=$6, whatsapp=$7, email=$8, website=$9,
              verified_at = CASE WHEN $10::boolean THEN COALESCE(verified_at, now()) ELSE NULL END WHERE id=$1`,
      [existing, ...vals]);
  } else {
    await query(
      `INSERT INTO agencies (name, slug, logo_url, description_es, description_en, whatsapp, email, website, verified_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8, CASE WHEN $9::boolean THEN now() ELSE NULL END)
       ON CONFLICT (slug) DO NOTHING`, vals);
  }
  refresh();
  redirect(`/admin/inmobiliarias/${slug}`);
}

async function assign(agencyId: number | null, ids: number[]) {
  if (!ids.length) return;
  await query(`UPDATE properties SET agency_id = $1, updated_at = now() WHERE id = ANY($2::bigint[])`, [agencyId, ids]);
  // El historial de visitas y clics pasa con el anuncio, para que el reporte del mes lo incluya.
  await query(`UPDATE listing_events SET agency_id = $1 WHERE property_id = ANY($2::bigint[])`, [agencyId, ids]);
}

/** Asigna (o quita) anuncios sueltos o en lote: ids marcados en la lista. */
export async function assignListings(fd: FormData) {
  await guard();
  const agencyId = Number(fd.get("agency_id"));
  const ids = fd.getAll("ids").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  await assign(fd.get("mode") === "remove" ? null : agencyId, ids);
  refresh();
  redirect(safeBack(fd));
}

/** Asigna a la inmobiliaria todos los anuncios publicados con un mismo WhatsApp. */
export async function assignByWhatsapp(fd: FormData) {
  await guard();
  const agencyId = Number(fd.get("agency_id"));
  const phone = normalizeMxPhone(clean(fd.get("whatsapp"), 25));
  if (!agencyId || !phone) redirect(safeBack(fd));
  const rows = await query<{ id: number }>(`SELECT id FROM properties WHERE whatsapp = $1 AND status <> 'archived'`, [phone]);
  await assign(agencyId, rows.map((r) => r.id));
  refresh();
  redirect(safeBack(fd));
}
