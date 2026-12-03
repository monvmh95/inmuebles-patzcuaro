import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { recordListingEvent, trackContext, type EventType } from "@/lib/track";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const ctx = await trackContext(); // null: bot o admin
  if (!ctx) return NextResponse.json({ ok: true });
  const body = await req.json().catch(() => null);
  const slug = typeof body?.slug === "string" ? body.slug.slice(0, 120) : "";
  const type: EventType = body?.type === "phone_click" ? "phone_click" : "wa_click";
  if (!slug) return NextResponse.json({ ok: true });
  const rows = await query<{ id: number }>(
    type === "wa_click"
      ? `UPDATE properties SET wa_clicks = wa_clicks + 1 WHERE slug = $1 AND status = 'approved' RETURNING id`
      : `SELECT id FROM properties WHERE slug = $1 AND status = 'approved'`,
    [slug],
  );
  if (rows[0]) await recordListingEvent(rows[0].id, type, typeof body?.lang === "string" ? body.lang : "es", ctx).catch(() => {});
  return NextResponse.json({ ok: true });
}
