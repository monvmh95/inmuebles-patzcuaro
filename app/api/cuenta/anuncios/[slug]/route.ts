import { NextResponse } from "next/server";
import { after } from "next/server";
import { notifyAdmin } from "@/lib/notify";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/account";
import { query } from "@/lib/db";
import { normalizeMxPhone } from "@/lib/util";
import { MAX_PHOTOS } from "@/lib/config";
import { del } from "@vercel/blob";

export const runtime = "nodejs";

const edit = z.object({
  title: z.string().trim().min(8, "El título es muy corto").max(90),
  description: z.string().trim().min(30, "Describe la propiedad con al menos 30 caracteres").max(3000),
  price: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(0).max(2_000_000_000).nullable()),
  currency: z.enum(["MXN", "USD"]).optional(),
  whatsapp: z.string().trim().min(8).max(25),
  photos: z.array(z.string().url().max(300)).max(MAX_PHOTOS)
    .refine((a) => a.every((u) => /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//.test(u)), "Foto inválida").optional(),
});

type Ctx = { params: Promise<{ slug: string }> };

/** Editar mis datos. Un anuncio "No aprobado" vuelve a revisión al corregirlo. */
export async function PATCH(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Tu sesión venció. Entra de nuevo con tu correo." }, { status: 401 });
  const { slug } = await ctx.params;
  const parsed = edit.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  const d = parsed.data;
  const phone = normalizeMxPhone(d.whatsapp);
  if (!phone) return NextResponse.json({ error: "El WhatsApp debe tener 10 dígitos (ej. 434 123 4567)." }, { status: 400 });
  const cur = await query<{ photos: string[] }>(`SELECT photos FROM properties WHERE slug=$1 AND email_norm=$2 AND status <> 'archived'`, [slug, s.email_norm]);
  if (!cur.length) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const before = cur[0].photos ?? [];
  const next = d.photos ? [...new Set(d.photos)] : before;
  // Solo se vuelve a revisar si entran fotos nuevas; quitar o reordenar no necesita revisión.
  const addedPhotos = next.some((u) => !before.includes(u));
  const r = await query(
    `UPDATE properties SET title=$3, description=$4, price=$5, whatsapp=$6, photos=$7::jsonb, edited_at=now(), updated_at=now(), currency=COALESCE($9, currency),
            status = CASE WHEN status='rejected' OR (status='approved' AND (title <> $3 OR description <> $4 OR whatsapp <> $6 OR $8::boolean)) THEN 'pending' ELSE status END
      WHERE slug=$1 AND email_norm=$2 AND status <> 'archived' RETURNING id, status`,
    [slug, s.email_norm, d.title, d.description, d.price, phone, JSON.stringify(next), addedPhotos, d.currency ?? null],
  );
  if (!r.length) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if ((r[0] as { status?: string }).status === "pending") after(() => notifyAdmin("Anuncio editado: por aprobar de nuevo", d.title));
  // Las fotos quitadas se borran del almacenamiento (si falla, no afecta al usuario).
  const removed = before.filter((u) => !next.includes(u));
  if (removed.length && process.env.BLOB_READ_WRITE_TOKEN) {
    // Nunca se borra una foto que otro anuncio también use.
    const shared = await query<{ u: string }>(`SELECT DISTINCT u FROM properties p, jsonb_array_elements_text(p.photos) u WHERE p.slug <> $1 AND u = ANY($2::text[])`, [slug, removed]).catch(() => []);
    const gone = removed.filter((u) => !shared.some((x) => x.u === u));
    if (gone.length) after(() => del(gone).catch(() => {}));
  }
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Tu sesión venció. Entra de nuevo con tu correo." }, { status: 401 });
  const { slug } = await ctx.params;
  const action = (await req.json().catch(() => null))?.action;
  let r: unknown[] = [];
  if (action === "renew") r = await query(`UPDATE properties SET confirmed_at = now() WHERE slug=$1 AND email_norm=$2 AND status IN ('approved','pending') RETURNING id`, [slug, s.email_norm]);
  else if (action === "sold" || action === "rented") r = await query(`UPDATE properties SET status=$3, closed_at=now(), updated_at=now() WHERE slug=$1 AND email_norm=$2 AND status='approved' RETURNING id`, [slug, s.email_norm, action]);
  else if (action === "reopen") r = await query(`UPDATE properties SET status='approved', closed_at=NULL, confirmed_at=now(), updated_at=now() WHERE slug=$1 AND email_norm=$2 AND status IN ('sold','rented') RETURNING id`, [slug, s.email_norm]);
  else if (action === "archive") r = await query(`UPDATE properties SET status='archived', updated_at=now() WHERE slug=$1 AND email_norm=$2 AND status <> 'archived' RETURNING id`, [slug, s.email_norm]);
  else return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  if (!r.length) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
