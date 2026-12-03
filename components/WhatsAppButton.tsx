"use client";
import { useLang, useT } from "./LangProvider";
import { ga } from "@/lib/ga";

type GaParams = { listing_id: string; publisher: string; operation: string; property_type: string; colonia_slug: string };

export default function WhatsAppButton({ slug, href, label, ga: gaParams }: { slug: string; href: string; label?: string; ga?: GaParams }) {
  const t = useT();
  const lang = useLang();
  function track() {
    ga("whatsapp_click", { ...gaParams, lang });
    try {
      const data = JSON.stringify({ slug, type: "wa_click", lang });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([data], { type: "application/json" }));
      else fetch("/api/track", { method: "POST", body: data, keepalive: true, headers: { "content-type": "application/json" } });
    } catch {}
  }
  return (
    <a className="btn btn-wa" href={href} target="_blank" rel="noopener noreferrer nofollow" onClick={track}>
      {label ?? t("Escribir por WhatsApp", "Message on WhatsApp")}
    </a>
  );
}
