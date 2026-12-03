"use client";
export default function PrintButton() {
  return <button type="button" className="btn btn-small btn-ghost" onClick={() => window.print()}>Imprimir / guardar PDF</button>;
}
