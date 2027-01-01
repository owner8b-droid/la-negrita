// Formato de precios, pesos y cantidades en palabras ("kilo y medio", "cinco mil").
export const colones = (n) => "₡" + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
/** Un número no se separa de su unidad al final del renglón. Solo para la pantalla: el mensaje de WhatsApp va con espacios normales. */
export const junto = (t) => t.replace(/≈ /g, "≈\u00a0").replace(/(\d) (kg\b|g\b|a\.m\.|p\.m\.)/g, "$1\u00a0$2");
export const kilos = (n) => n.toLocaleString("es-CR", { maximumFractionDigits: 2 }) + " kg"; // 1,5 kg

const HASTA_29 = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince",
  "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiún", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis",
  "veintisiete", "veintiocho", "veintinueve"];
const DECENAS = { 3: "treinta", 4: "cuarenta", 5: "cincuenta", 6: "sesenta", 7: "setenta", 8: "ochenta", 9: "noventa" };

/** Número de 0 a 99 en letras, listo para ir antes de un sustantivo. */
export function enLetras(n, femenino = false) {
  let t;
  if (n < 30) t = HASTA_29[n];
  else {
    const u = n % 10;
    t = DECENAS[Math.floor(n / 10)] + (u ? ` y ${HASTA_29[u]}` : "");
  }
  return femenino ? t.replace(/ún$/, "una").replace(/\bun$/, "una") : t;
}

const PARTES = { 0.25: "cuarto", 0.5: "medio", 0.75: "tres cuartos" };

export function kilosEnPalabras(kg) {
  const e = Math.floor(kg + 1e-9);
  const f = Math.round((kg - e) * 1000) / 1000;
  if (f === 0) return e === 1 ? "un kilo" : `${enLetras(e)} kilos`;
  const parte = PARTES[f];
  if (!parte) return kilos(kg);
  if (e === 0) return f === 0.5 ? "medio kilo" : `${f === 0.25 ? "un cuarto" : "tres cuartos"} de kilo`;
  return e === 1 ? `kilo y ${parte}` : `${enLetras(e)} kilos y ${parte}`;
}

/** 5000 → "cinco mil", 2500 → "dos mil quinientos". */
export function plataEnPalabras(c) {
  const mil = Math.floor(c / 1000);
  const resto = c % 1000;
  const a = mil === 0 ? "" : mil === 1 ? "mil" : `${enLetras(mil)} mil`;
  const b = resto === 0 ? "" : resto === 500 ? "quinientos" : String(resto);
  return `${a} ${b}`.trim();
}

/** "Posta de res (bistec o trocitos)" → { corto: "Posta de res", detalle: "bistec o trocitos" } */
export function partesNombre(nombre) {
  const m = nombre.match(/^(.*?)\s*\((.*)\)\s*$/);
  return m ? { corto: m[1], detalle: m[2] } : { corto: nombre, detalle: "" };
}
export const nombreCorto = (p) => partesNombre(p.nombre).corto;
export const enMinuscula = (t) => t.charAt(0).toLocaleLowerCase("es") + t.slice(1);

/** Plural de la primera palabra: "consomé de pollo" → "consomés de pollo". */
export function plural(nombre) {
  const [a, ...resto] = nombre.split(" ");
  const fin = a.slice(-1);
  const s = /[aeiouáéók]/i.test(fin) ? "s" : "es";
  return [a + s, ...resto].join(" ");
}

export const sinTildes = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
