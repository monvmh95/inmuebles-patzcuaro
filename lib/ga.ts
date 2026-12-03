"use client";
import { sendGAEvent } from "@next/third-parties/google";

/** Evento de GA4. No mandar nunca el número de WhatsApp ni la URL wa.me: solo parámetros de segmentación. */
export function ga(name: string, params: Record<string, string | number | boolean | null | undefined> = {}) {
  if (!process.env.NEXT_PUBLIC_GA_ID) return;
  try { sendGAEvent("event", name, params); } catch {}
}
