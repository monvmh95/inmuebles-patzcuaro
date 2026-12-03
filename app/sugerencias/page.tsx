import type { Metadata } from "next";
import SuggestForm from "@/components/SuggestForm";

export const metadata: Metadata = { title: "Sugerencias y dudas", description: "Cuéntanos qué mejorar en Inmuebles Pátzcuaro o pregúntanos lo que necesites.", robots: { index: false, follow: true } };

export default async function Sugerencias({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams;
  const agency = tipo === "inmobiliaria";
  return (
    <div className="stack">
      <h1>{agency ? "Inmobiliarias y asesores" : "Sugerencias y dudas"}</h1>
      <p className="muted" style={{ maxWidth: 560 }}>{agency ? "Publicar es gratis para inmobiliarias y asesores. Cuéntanos cuántas propiedades tienes y te ayudamos a cargar tu inventario completo." : "Este sitio es nuevo y lo estamos construyendo con la comunidad de Pátzcuaro. Dinos qué te gustaría que hiciera, qué te estorba o qué no entendiste."}</p>
      <SuggestForm initialKind={agency ? "inmobiliaria" : "idea"} />
    </div>
  );
}
