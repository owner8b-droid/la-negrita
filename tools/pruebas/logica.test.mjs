// node --test "tools/pruebas/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as F from "../../js/formato.js";
import * as P from "../../js/pedido.js";
import * as H from "../../js/horario.js";
import { crearPedido } from "../../js/estado.js";

const real = JSON.parse(fs.readFileSync(new URL("../../data/catalogo.json", import.meta.url)));
const porId = (c) => Object.fromEntries([...c.productos, ...c.encargos.map((e) => ({ ...e, categoria: "encargos" }))].map((p) => [p.id, p]));

// Las cuentas se prueban con precios, horario y cierres fijos: así, cambiar data/catalogo.json no rompe ninguna prueba.
// El catálogo de verdad se revisa al final.
const FIJOS = {
  "posta-de-res-bistec-o-trocitos": { precio: 5800 }, "carne-molida": { precio: 4800 }, "consome-de-pollo": { precio: 300 }, churrasco: { precio: 7800 },
  tomahawk: { precio: 8900, pieza: { gramos: [600, 700] } }, alvacio: { precio: null, por_confirmar: true }, "mano-de-piedra": { precio: null, por_confirmar: true },
};
const dia = ["08:00", "18:00"];
const cat = structuredClone(real);
cat.productos.forEach((p) => Object.assign(p, FIJOS[p.id]));
Object.assign(cat.config, { whatsapp: "50688747436", horario: { lun: dia, mar: dia, mie: dia, jue: dia, vie: dia, sab: dia, dom: null }, cierres_especiales: [] });
const prod = porId(cat);
const cr = (t) => new Date(`${t}:00-06:00`); // hora de pared en Costa Rica

test("precios y pesos", () => {
  assert.equal(F.colones(32470), "₡32.470");
  assert.equal(F.colones(900), "₡900");
  assert.equal(F.colones(1234567), "₡1.234.567");
  assert.equal(F.kilos(1.5), "1,5 kg");
  assert.equal(F.kilos(1.0416), "1,04 kg");
});

test("cantidades en palabras", () => {
  const k = { 0.5: "medio kilo", 1: "un kilo", 1.5: "kilo y medio", 2: "dos kilos", 2.5: "dos kilos y medio", 10: "diez kilos", 1.25: "kilo y cuarto", 0.75: "tres cuartos de kilo", 1.2: "1,2 kg" };
  for (const [n, t] of Object.entries(k)) assert.equal(F.kilosEnPalabras(+n), t);
  const c = { 1000: "mil", 2000: "dos mil", 2500: "dos mil quinientos", 5000: "cinco mil", 21000: "veintiún mil", 30000: "treinta mil" };
  for (const [n, t] of Object.entries(c)) assert.equal(F.plataEnPalabras(+n), t);
  assert.equal(P.personas(1), "una persona");
  assert.equal(P.personas(21), "veintiuna personas");
  assert.equal(P.personas(12), "doce personas");
  assert.equal(F.plural("tomahawk"), "tomahawks");
  assert.equal(F.plural("consomé de pollo"), "consomés de pollo");
});

test("tres formas de pedir el mismo corte", () => {
  const p = prod["posta-de-res-bistec-o-trocitos"];
  assert.deepEqual(P.modos(p), ["kilos", "plata", "personas"]);
  assert.deepEqual(P.calcular(p, { modo: "kilos", valor: 1.5 }), { kg: 1.5, total: 8700 });
  const plata = P.calcular(prod["carne-molida"], { modo: "plata", valor: 5000 });
  assert.equal(plata.total, 5000);
  assert.ok(Math.abs(plata.kg - 1.0417) < 1e-3);
  assert.deepEqual(P.calcular(p, { modo: "personas", valor: 6 }), { kg: 1.2, total: 6960 });
  assert.equal(P.pesoPara(1, 150), 0.5, "nunca menos de medio kilo");
  assert.equal(P.pesoPara(7, 250), 1.75);
});

test("tomahawk por pieza, consomé por unidad, cotizar y por confirmar", () => {
  const t = prod.tomahawk;
  assert.deepEqual(P.modos(t), ["piezas"]);
  assert.deepEqual(P.calcular(t, { modo: "piezas", valor: 2 }), { kg: 1.3, total: 11570 });
  assert.deepEqual([t.pieza.gramos[0] * t.precio / 1000, t.pieza.gramos[1] * t.precio / 1000], [5340, 6230], "rango por pieza del brief");
  assert.equal(P.calcular(prod["consome-de-pollo"], { modo: "unidad", valor: 3 }).total, 900);
  assert.deepEqual(P.modos(prod.alvacio), ["kilos", "personas"], "sin precio no se puede pedir por plata");
  assert.equal(P.calcular(prod.alvacio, { modo: "kilos", valor: 2 }).total, null);
  assert.deepEqual(P.modos(prod["cerdo-en-canal-o-medio-canal"]), ["encargo"]);
  assert.deepEqual(P.modos(prod["cerdo-horneado"]), ["personas"]);
});

test("frases del mostrador", () => {
  const d = (id, it) => P.frase(prod[id], it).texto;
  assert.equal(d("posta-de-res-bistec-o-trocitos", { modo: "kilos", valor: 1.5, opcion: "En bistec", grosor: "Grueso" }), "Deme kilo y medio de posta de res, en bistec grueso.");
  assert.equal(d("carne-molida", { modo: "plata", valor: 5000 }), "Deme cinco mil de carne molida.");
  assert.equal(d("pechuga-deshuesada", { modo: "personas", valor: 6, opcion: "En trozos" }), "Deme pechuga deshuesada para seis personas, en trozos.");
  assert.equal(d("tomahawk", { modo: "piezas", valor: 1 }), "Deme un tomahawk.");
  assert.equal(d("tomahawk", { modo: "piezas", valor: 2 }), "Deme dos tomahawks.");
});

test("mensaje de WhatsApp", () => {
  const L = (id, it) => ({ p: prod[id], it: { id, ...it } });
  const lineas = [
    L("posta-de-res-bistec-o-trocitos", { modo: "kilos", valor: 1.5, opcion: "En bistec", grosor: "Grueso" }),
    L("carne-molida", { modo: "plata", valor: 5000 }),
    L("tomahawk", { modo: "piezas", valor: 2 }),
    L("consome-de-pollo", { modo: "unidad", valor: 3 }),
    L("mano-de-piedra", { modo: "kilos", valor: 2, opcion: "Entero" }),
    L("cerdo-horneado", { modo: "personas", valor: 20 }),
    L("cerdo-en-canal-o-medio-canal", { modo: "encargo", valor: 1 }),
  ];
  const m = P.mensaje(lineas, { nombre: " Ana ", cuandoTexto: "sábado 2 de enero, 10:30 a.m.", verdura: "cebolla y culantro", notas: "" });
  assert.equal(m, [
    "¡Hola, Carnicería La Negrita! Quiero hacer este pedido:", "",
    "• Posta de res (en bistec grueso): 1,5 kg ≈ ₡8.700",
    "• Carne molida: ₡5.000 (≈ 1,04 kg)",
    "• Tomahawk: 2 piezas (≈ 1,3 kg) ≈ ₡11.570",
    "• Consomé de pollo: 3 u. = ₡900",
    "• Mano de piedra (entero): 2 kg (a cotizar)",
    "• Cerdo horneado: para 20 personas, por encargo (a cotizar)",
    "• Cerdo en canal o medio canal: por encargo (a cotizar)",
    "• De la verdulería: cebolla y culantro (a cotizar)", "",
    "Total estimado: ≈ ₡26.170 (más lo que se cotiza)",
    "(El total final depende del peso real. Por favor confirmar disponibilidad.)", "",
    "Nombre: Ana", "Retiro: sábado 2 de enero, 10:30 a.m.",
  ].join("\n"));
  const d = P.mensaje(lineas, { nombre: "Ana", cuandoTexto: "hoy", entrega: "domicilio", direccion: " Del parque, 100 m norte ", notas: "sin grasa" });
  assert.ok(d.endsWith("Nombre: Ana\nEntrega: hoy\nDirección: Del parque, 100 m norte\nNotas: sin grasa"));
  assert.doesNotMatch(P.mensaje(lineas, { nombre: "Ana", cuandoTexto: "hoy", entrega: "retiro", direccion: "x" }), /Dirección/, "si pasa por él, la dirección guardada no va");
  const url = new URL(P.enlaceWa(cat.config.whatsapp, m));
  assert.equal(url.origin + url.pathname, "https://wa.me/50688747436");
  assert.equal(url.searchParams.get("text"), m, "el mensaje sobrevive a la codificación");
});

test("catálogo: todos los productos se pueden pedir en todos sus modos", () => {
  for (const p of Object.values(porId(real))) for (const modo of P.modos(p)) {
    const it = { id: p.id, modo, valor: P.LIMITES[modo].inicial, opcion: p.opciones?.[0] };
    const t = P.linea(p, it) + P.frase(p, it).texto;
    assert.doesNotMatch(t, /undefined|NaN|null/, `${p.id} / ${modo}`);
    assert.equal(P.sinPrecio(p), P.calcular(p, it).total === null, p.id);
  }
});

test("catálogo: los platos apuntan a productos con precio", () => {
  const p = porId(real);
  for (const pl of real.platos) for (const l of pl.lineas) {
    assert.ok(p[l.producto]?.precio, `${pl.id} → ${l.producto}`);
    if (l.opcion) assert.ok(p[l.producto].opciones.includes(l.opcion), `${pl.id} → ${l.opcion}`);
  }
});

test("catálogo: datos bien escritos", () => {
  const ids = [...real.productos, ...real.encargos].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, "ningún id repetido");
  for (const p of [...real.productos, ...real.encargos]) {
    assert.ok(p.precio == null || (Number.isInteger(p.precio) && p.precio > 0), `${p.id}: el precio va en colones, entero y sin puntos`);
    assert.equal(typeof p.disponible, "boolean", p.id);
  }
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const [d, h] of Object.entries(real.config.horario)) assert.ok(h === null || (h.length === 2 && h.every((x) => hora.test(x)) && h[0] < h[1]), `horario de ${d}`);
  for (const f of real.config.cierres_especiales) assert.match(f, /^\d{4}-\d{2}-\d{2}$/, "los cierres van como AAAA-MM-DD");
});

test("estado en vivo", () => {
  const e = (t) => H.estado(cat.config, cr(t)).texto;
  assert.equal(e("2027-01-04T07:59"), "Cerrado · abre hoy 8:00 a.m.");
  assert.equal(e("2027-01-04T08:00"), "Abierto · cierra a las 6:00 p.m.");
  assert.equal(e("2027-01-04T17:45"), "Abierto · cierra en 15 min");
  assert.equal(e("2027-01-04T18:00"), "Cerrado · abre mañana 8:00 a.m.");
  assert.equal(e("2027-01-04T18:01"), "Cerrado · abre mañana 8:00 a.m.");
  assert.equal(e("2027-01-02T18:01"), "Cerrado · abre lunes 8:00 a.m.", "sábado de noche");
  assert.equal(e("2027-01-03T10:00"), "Cerrado · abre mañana 8:00 a.m.", "domingo");
  const feriado = { ...cat.config, cierres_especiales: ["2027-01-04"] };
  assert.equal(H.estado(feriado, cr("2027-01-04T10:00")).abierto, false);
  assert.equal(H.estado(feriado, cr("2027-01-03T10:00")).texto, "Cerrado · abre martes 8:00 a.m.");
});

test("bloques de retiro", () => {
  const b = (t) => H.bloques(cat.config, cr(t));
  let d = b("2027-01-04T07:00");
  assert.equal(d[0].horas[0].valor, "08:30", "a las 7:00 el bloque de las 8:00 queda a 60 min justos: no entra");
  assert.equal(d[0].horas.at(-1).valor, "17:30");
  assert.equal(d.length, 6, "siete días menos el domingo");
  d = b("2027-01-04T16:45");
  assert.equal(d[0].iso, "2027-01-05", "a las 4:45 p.m. ya no queda bloque para hoy");
  d = b("2027-01-04T16:20");
  assert.deepEqual(d[0].horas.map((h) => h.valor), ["17:30"]);
  d = b("2027-01-03T10:00");
  assert.equal(d[0].texto, "Mañana, lunes 4");
  assert.equal(d[0].largo, "lunes 4 de enero");
  assert.ok(d.every((x) => new Date(`${x.iso}T12:00Z`).getUTCDay() !== 0), "nunca domingo");
});

test("tabla del horario", () => {
  const s = (config, t) => H.semana(config, cr(t));
  const normal = s(cat.config, "2027-01-06T10:00");
  assert.deepEqual(normal.map((d) => d.dia), ["lun", "mar", "mie", "jue", "vie", "sab", "dom"]);
  assert.deepEqual(normal.filter((d) => d.hoy).map((d) => d.dia), ["mie"]);
  assert.equal(normal[0].texto, "8:00 a.m. a 6:00 p.m.");
  assert.equal(normal[6].texto, "Cerrado");
  const feriado = { ...cat.config, cierres_especiales: ["2027-01-08", "2027-01-20"] };
  const f = s(feriado, "2027-01-06T10:00");
  assert.equal(f[4].texto, "Cerrado el 8 de enero", "el cierre de esta semana se dice en su fila");
  assert.equal(f[2].texto, "8:00 a.m. a 6:00 p.m.", "el de dentro de dos semanas todavía no");
  assert.equal(s(feriado, "2027-01-08T10:00")[4].hoy, true);
});

test("el pedido: juntar, quitar y deshacer", () => {
  const pedido = crearPedido(cat);
  const [clave] = pedido.agregar({ id: "churrasco", modo: "kilos", valor: 1, opcion: "En bistec" });
  pedido.agregar({ id: "churrasco", modo: "kilos", valor: 0.5, opcion: "En bistec" });
  assert.equal(pedido.lineas().length, 1);
  assert.equal(pedido.lineas()[0].it.valor, 1.5);
  const deshacer = pedido.quitar(clave);
  assert.equal(pedido.vacio(), true);
  pedido.agregar({ id: "churrasco", modo: "kilos", valor: 2, opcion: "En bistec" });
  deshacer();
  assert.equal(pedido.lineas().length, 1, "deshacer no deja dos líneas iguales");
  assert.equal(pedido.lineas()[0].it.valor, 3.5);
});

test("número y unidad no se separan", () => {
  assert.equal(F.junto("≈ 1,5 kg, a unos 250 g por persona"), "≈\u00a01,5\u00a0kg, a unos 250\u00a0g por persona");
  assert.equal(F.junto("Abierto · cierra a las 6:00 p.m."), "Abierto · cierra a las 6:00\u00a0p.m.");
  assert.equal(F.junto("4 gruesos"), "4 gruesos");
});
