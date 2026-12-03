import { slugify } from "./util";

/**
 * Datos fijos por colonia: código postal (SEPOMEX) y nombre corto para los titles.
 * Solo están las colonias con un único código postal; si falta, el JSON-LD simplemente no lleva `postalCode`.
 * Fuente de códigos: https://www.micodigopostal.org/michoacan-de-ocampo/patzcuaro/
 */
const CP: Record<string, string> = {
  centro: "61600", "patzcuaro-centro": "61600", "el-cipres": "61600", "vida-purembe": "61600",
  "los-encinos": "61605", "san-lazaro": "61605", jamuquen: "61605", "las-palmas": "61605", "la-concepcion": "61605", "la-ilusion": "61605", magisterial: "61605",
  "habitacional-2000": "61605", "agua-escondida": "61605", "san-miguel": "61605", "villas-de-la-esperanza": "61605", "paz-del-progreso": "61605", "llano-de-la-virgen": "61605", "juventino-rosas": "61605", "marcos-m-jimenez": "61605",
  "los-cedros": "61606", "ampliacion-los-cedros": "61606", colimillas: "61606", jacarandas: "61606", "los-reyes": "61606", "santa-teresita": "61606", "vista-del-lago": "61606", "huertas-del-mirador": "61606", "mirador-del-paraiso": "61606",
  "5-de-mayo": "61607", camelinas: "61607", "el-calvario": "61607", "emiliano-zapata": "61607", independencia: "61607", "la-joya": "61607", "la-salud": "61607", "la-valenciana": "61607", "la-virgen": "61607", "los-fresnos": "61607", "melchor-ocampo": "61607", "ninos-heroes": "61607", "santo-tomas": "61607", "maestros-asociados": "61607", "rinconada-curatame": "61607",
  "el-mirador": "61608", "el-cristo": "61608", "ignacio-zaragoza": "61608", "linda-vista": "61608", "los-nogales": "61608", "las-americas": "61608", "la-querenda": "61608", "la-aurora": "61608", "bosques-de-patzcuaro": "61608", "cerro-blanco": "61608", "vasco-de-quiroga": "61608", "villas-del-sol": "61608", "primero-de-mayo": "61608", "rincon-de-los-pinos": "61608", "rincon-de-los-nogales": "61608", zitunero: "61608", tanganxuan: "61608",
  ibarra: "61609", morelos: "61609", "san-jose": "61609", viveros: "61609", "revolucion-mexicana": "61609", "residencial-la-estacion": "61609",
  "gertrudis-bocanegra": "61604", "joya-de-los-molinos": "61604", "la-era": "61604", "la-pilita": "61604", "lazaro-cardenas": "61604", "loma-bonita": "61604", "el-pedregal": "61604", "popular-vasco-de-quiroga": "61604", "vista-bella": "61604", monarcas: "61604", kercus: "61604",
};

const PREFIX = /^(fraccionamiento|fracc\.?|colonia|col\.?|barrio|residencial|unidad habitacional)\s+/i;
/** "Fraccionamiento los Encinos" → "Los Encinos". */
export function shortColonia(name: string): string {
  const s = name.trim().replace(PREFIX, "");
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : name;
}
export function postalCodeFor(coloniaSlug: string, name?: string): string | undefined {
  return CP[coloniaSlug] ?? (name ? CP[slugify(shortColonia(name))] : undefined);
}
