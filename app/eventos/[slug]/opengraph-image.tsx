import { ImageResponse } from "next/og";
import { evTitle, fmtRange, listEditions, pickEdition } from "@/lib/events";
import { getLang } from "@/lib/lang";

export const alt = "Evento en Pátzcuaro";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = await getLang();
  const ev = pickEdition(await listEditions(slug).catch(() => []));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f7f0e3", padding: 64, borderBottom: "24px solid #9c3a22" }}>
        <div style={{ display: "flex", fontSize: 34, color: "#9c3a22", fontWeight: 700 }}>{ev ? `${ev.city} · Michoacán` : "Pátzcuaro · Michoacán"}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 76, color: "#2b1f19", fontWeight: 800, lineHeight: 1.08 }}>{(ev ? evTitle(ev, lang) : "Eventos en Pátzcuaro").slice(0, 80)}</div>
          <div style={{ display: "flex", fontSize: 40, color: "#655548", marginTop: 20 }}>{ev ? fmtRange(ev.starts_on, ev.ends_on, lang) : ""}</div>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#655548" }}>Inmuebles Pátzcuaro</div>
      </div>
    ),
    size,
  );
}
