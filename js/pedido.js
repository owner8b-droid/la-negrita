// Lógica del pedido, sin DOM: cuánto pesa, cuánto cuesta, cómo se dice y el mensaje de WhatsApp.
import { colones, enLetras, enMinuscula, kilos, kilosEnPalabras, nombreCorto, plataEnPalabras, plural } from "./formato.js";

// max = hasta dónde llega la barra de la balanza; tope = lo más que se acepta con el botón "más"
export const LIMITES = {
  kilos: { min: 0.5, max: 6, tope: 60, paso: 0.5, inicial: 1 },
  plata: { min: 2000, max: 30000, tope: 150000, paso: 1000, inicial: 5000 },
  personas: { min: 1, max: 20, tope: 150, paso: 1, inicial: 4 },
  piezas: { min: 1, max: 8, tope: 30, paso: 1, inicial: 1 },
  unidad: { min: 1, max: 20, tope: 100, paso: 1, inicial: 1 },
  encargo: { min: 1, max: 1, tope: 1, paso: 1, inicial: 1 },
};
export const GROSORES = ["Delgado", "Normal", "Grueso"]; // solo para "En bistec"

/** Formas de pedir que acepta un producto. La primera es la que sale por defecto. */
export function modos(p) {
  if (p.cotizar) return p.categoria === "encargos" ? ["personas"] : ["encargo"];
  if (p.pieza) return ["piezas"];
  if (p.unidad === "unidad") return ["unidad"];
  const m = ["kilos"];
  if (p.precio) m.push("plata");
  if (p.porcion_g) m.push("personas");
  return m;
}

export const sinPrecio = (p) => Boolean(p.cotizar || p.por_confirmar || !p.precio);

export function ajustar(modo, valor) {
  const l = LIMITES[modo];
  const v = Number.isFinite(+valor) ? +valor : l.inicial;
  const pasos = Math.round((v - l.min) / l.paso);
  return Math.min(l.tope, Math.max(l.min, Math.round((l.min + pasos * l.paso) * 1000) / 1000));
}

/** Corte que sale marcado: el que el propio nombre sugiere, o el primero de la lista. */
export function opcionInicial(p) {
  if (!p.opciones?.length) return null;
  const pista = [["bistec", "En bistec"], ["trocitos", "En trocitos"], ["trocitos", "En trozos"]]
    .find(([t, o]) => p.nombre.toLowerCase().includes(t) && p.opciones.includes(o));
  return pista ? pista[1] : p.opciones[0];
}

/** Peso para n personas: gramos por persona, hacia arriba de 50 en 50, mínimo medio kilo. */
export const pesoPara = (personas, gramos) => Math.max(0.5, (Math.ceil((personas * gramos) / 50 - 1e-9) * 50) / 1000);

/** { kg, total } de una línea. null = no aplica o se cotiza. */
export function calcular(p, it) {
  let kg = null;
  let total = null;
  if (it.modo === "kilos") kg = it.valor;
  else if (it.modo === "plata") { total = it.valor; kg = it.valor / p.precio; }
  else if (it.modo === "personas") kg = it.gramos || p.porcion_g ? pesoPara(it.valor, it.gramos || p.porcion_g) : null;
  else if (it.modo === "piezas") kg = (it.valor * (p.pieza.gramos[0] + p.pieza.gramos[1])) / 2000;
  else if (it.modo === "unidad") total = it.valor * p.precio;
  if (sinPrecio(p)) total = null;
  else if (total === null && kg !== null) total = kg * p.precio;
  return { kg, total };
}

export const personas = (n) => `${enLetras(n, true)} ${n === 1 ? "persona" : "personas"}`;

/** "en bistec grueso" */
export function corte(it) {
  if (!it.opcion) return "";
  const g = it.opcion === "En bistec" && it.grosor && it.grosor !== "Normal" ? ` ${it.grosor.toLowerCase()}` : "";
  return it.opcion.toLowerCase() + g;
}

/** Cómo lo diría el cliente en el mostrador. Partes sueltas para que la interfaz las pueda resaltar. */
export function frase(p, it) {
  const n = enMinuscula(nombreCorto(p));
  const c = corte(it);
  const cola = c ? `, ${c}` : "";
  switch (it.modo) {
    case "kilos": return { texto: `Deme ${kilosEnPalabras(it.valor)} de ${n}${cola}.`, cantidad: kilosEnPalabras(it.valor) };
    case "plata": return { texto: `Deme ${plataEnPalabras(it.valor)} de ${n}${cola}.`, cantidad: plataEnPalabras(it.valor) };
    case "personas": return { texto: `Deme ${n} para ${personas(it.valor)}${cola}.`, cantidad: `para ${personas(it.valor)}` };
    case "piezas":
    case "unidad": {
      const cant = enLetras(it.valor);
      return { texto: `Deme ${cant} ${it.valor === 1 ? n : plural(n)}${cola}.`, cantidad: cant };
    }
    default: return { texto: `Quiero cotizar ${n}.`, cantidad: "a cotizar" };
  }
}

/** Línea del mensaje: lo que lee el carnicero. Sin viñeta. */
export function linea(p, it) {
  const c = corte(it);
  const nombre = nombreCorto(p) + (c ? ` (${c})` : "");
  const { kg, total } = calcular(p, it);
  if (it.modo === "encargo") return `${nombre}: por encargo (a cotizar)`;
  if (it.modo === "personas" && kg === null) return `${nombre}: para ${it.valor} ${it.valor === 1 ? "persona" : "personas"}, por encargo (a cotizar)`;
  if (it.modo === "personas") return `${nombre}: para ${it.valor} ${it.valor === 1 ? "persona" : "personas"}, ${kilos(kg)}${total === null ? " (a cotizar)" : ` ≈ ${colones(total)}`}`;
  if (total === null) return `${nombre}: ${kilos(kg)} (a cotizar)`;
  if (it.modo === "plata") return `${nombre}: ${colones(total)} (≈ ${kilos(kg)})`;
  if (it.modo === "piezas") return `${nombre}: ${it.valor} ${it.valor === 1 ? "pieza" : "piezas"} (≈ ${kilos(kg)}) ≈ ${colones(total)}`;
  if (it.modo === "unidad") return `${nombre}: ${it.valor} u. = ${colones(total)}`;
  return `${nombre}: ${kilos(kg)} ≈ ${colones(total)}`;
}

/** Suma del pedido. `pendientes` = líneas que se cotizan aparte. */
export function resumen(lineas) {
  let total = 0;
  let pendientes = 0;
  for (const { p, it } of lineas) {
    const t = calcular(p, it).total;
    if (t === null) pendientes++;
    else total += t;
  }
  return { total, pendientes };
}

export function mensaje(lineas, f) {
  const { total, pendientes } = resumen(lineas);
  const verdura = f.verdura?.trim();
  const falta = pendientes + (verdura ? 1 : 0);
  return [
    "¡Hola, Carnicería La Negrita! Quiero hacer este pedido:",
    "",
    ...lineas.map(({ p, it }) => `• ${linea(p, it)}`),
    verdura ? `• De la verdulería: ${verdura} (a cotizar)` : null,
    "",
    total ? `Total estimado: ≈ ${colones(total)}${falta ? " (más lo que se cotiza)" : ""}` : "Total: a cotizar",
    "(El total final depende del peso real. Por favor confirmar disponibilidad.)",
    "",
    `Nombre: ${f.nombre.trim()}`,
    `${f.entrega === "domicilio" ? "Entrega" : "Retiro"}: ${f.cuandoTexto}`,
    f.entrega === "domicilio" && f.direccion?.trim() ? `Dirección: ${f.direccion.trim()}` : null,
    f.notas?.trim() ? `Notas: ${f.notas.trim()}` : null,
  ].filter((x) => x !== null).join("\n");
}

export const enlaceWa = (numero, texto) => `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;

/** Cantidad corta para una línea de la comanda: "1,5 kg", "₡5.000", "6 personas" */
export function cantidad(it) {
  switch (it.modo) {
    case "kilos": return kilos(it.valor);
    case "plata": return colones(it.valor);
    case "personas": return `${it.valor} ${it.valor === 1 ? "persona" : "personas"}`;
    case "piezas": return `${it.valor} ${it.valor === 1 ? "pieza" : "piezas"}`;
    case "unidad": return `${it.valor} ${it.valor === 1 ? "unidad" : "unidades"}`;
    default: return "A cotizar";
  }
}

/** Dos líneas se juntan si piden lo mismo de la misma forma. */
export const claveLinea = (it) => [it.id, it.modo, it.opcion || "", it.grosor || "", it.gramos || ""].join("|");
