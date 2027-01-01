// Fotos del catálogo con srcset, o el paquete envuelto cuando no hay foto.
import { FOTOS } from "./data/fotos.js";

const PAQUETES = { a: ["paquete-a", 535, 365], b: ["paquete-b", 455, 388], rollo: ["paquete-rollo", 563, 230] };
const ENROLLADOS = ["embutidos", "pescados"];

const giroDe = (id) => [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);
/** Inclinación estable por producto, entre -2° y 2°, para las tarjetas. */
export const giro = (id) => ((giroDe(id) % 9) - 4) / 2;

export const esRecorte = (clave) => FOTOS[clave]?.dir === "cut";

/** <img> de una foto del catálogo. `sizes` es obligatorio: las fotos vienen en dos anchos. */
export function foto(clave, { sizes, alt = "", clase = "", urgente = false } = {}) {
  const f = FOTOS[clave];
  if (!f) return "";
  const url = (w) => `assets/${f.dir}/${clave}-${w}.webp`;
  return `<img class="${clase}" src="${url(f.anchos.at(-1))}" srcset="${f.anchos.map((w) => `${url(w)} ${w}w`).join(", ")}" sizes="${sizes}" width="${f.w}" height="${f.h}" alt="${alt}" decoding="async"${urgente ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
}

export function paquete(p, clase = "") {
  const tipo = ENROLLADOS.includes(p.categoria) ? "rollo" : giroDe(p.id) % 2 ? "a" : "b";
  const [archivo, w, h] = PAQUETES[tipo];
  return `<img class="${clase} es-paquete" src="assets/cut/${archivo}.webp" width="${w}" height="${h}" alt="" loading="lazy" decoding="async" style="--g:${(giroDe(p.id) % 11) - 5}deg">`;
}

/** Lo que va en la bandeja o en el plato. */
export const imagen = (p, op = {}) => (p.foto && FOTOS[p.foto] ? foto(p.foto, op) : paquete(p, op.clase));
