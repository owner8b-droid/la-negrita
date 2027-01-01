// Estado del pedido: líneas y datos del cliente. Se guarda en el teléfono y avisa a quien escuche.
import { ajustar, calcular, claveLinea, GROSORES, modos, opcionInicial, resumen } from "./pedido.js";

const K_PEDIDO = "lanegrita:pedido:v1";
const K_SIEMPRE = "lanegrita:siempre:v1";

const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navegación privada: queda en memoria */ } };

/** id → producto, con los encargos incluidos como una categoría más. */
export const indice = (catalogo) => new Map(
  [...catalogo.productos, ...catalogo.encargos.map((e) => ({ unidad: "kg", ...e, categoria: "encargos" }))].map((p) => [p.id, p]),
);

export function crearPedido(catalogo) {
  const productos = indice(catalogo);
  const oyentes = new Set();

  // Lo guardado puede venir de un catálogo viejo: se revisa cada línea contra el actual
  const limpiar = (it) => {
    const p = productos.get(it?.id);
    if (!p) return null;
    const validos = modos(p);
    const modo = validos.includes(it.modo) ? it.modo : validos[0];
    const opcion = p.opciones ? (p.opciones.includes(it.opcion) ? it.opcion : opcionInicial(p)) : null;
    const l = { id: p.id, modo, valor: ajustar(modo, it.modo === modo ? it.valor : NaN), opcion };
    if (opcion === "En bistec") l.grosor = GROSORES.includes(it.grosor) ? it.grosor : "Normal";
    if (modo === "personas" && Number.isFinite(it.gramos) && it.gramos > 0) l.gramos = it.gramos;
    return l;
  };
  const limpiarTodas = (ls) => (Array.isArray(ls) ? ls : []).map(limpiar).filter(Boolean);

  const guardado = leer(K_PEDIDO) ?? {};
  let lineas = limpiarTodas(guardado.lineas);
  const datos = { nombre: "", verdura: "", notas: "", entrega: "retiro", direccion: "" };
  for (const k of Object.keys(datos)) if (typeof guardado.datos?.[k] === "string") datos[k] = guardado.datos[k];

  const avisar = (que) => {
    escribir(K_PEDIDO, { lineas, datos });
    oyentes.forEach((f) => f(que));
  };
  const resolver = (ls) => ls.map((it) => ({ p: productos.get(it.id), it, clave: claveLinea(it), ...calcular(productos.get(it.id), it) }));
  const meter = (it) => {
    const l = limpiar(it);
    if (!l) return null;
    const igual = lineas.find((x) => claveLinea(x) === claveLinea(l));
    if (igual) igual.valor = ajustar(igual.modo, igual.valor + l.valor);
    else lineas.push(l);
    return claveLinea(l);
  };

  return {
    productos,
    datos,
    alCambiar: (f) => { oyentes.add(f); },
    lineas: () => resolver(lineas),
    resumen: () => resumen(resolver(lineas)),
    vacio: () => lineas.length === 0,
    enPedido: (id) => resolver(lineas.filter((l) => l.id === id)),

    agregar(...its) {
      const claves = its.map(meter).filter(Boolean);
      avisar({ tipo: "agregar", claves });
      return claves;
    },
    /** Cambia una línea por otra, en el mismo lugar. */
    reemplazar(clave, it) {
      const i = lineas.findIndex((l) => claveLinea(l) === clave);
      if (i < 0) return this.agregar(it)[0];
      const nueva = limpiar(it);
      const gemela = lineas.findIndex((l, j) => j !== i && claveLinea(l) === claveLinea(nueva));
      if (gemela >= 0) {
        lineas[gemela].valor = ajustar(nueva.modo, lineas[gemela].valor + nueva.valor);
        lineas.splice(i, 1);
      } else lineas[i] = nueva;
      avisar({ tipo: "cambiar", claves: [claveLinea(nueva)] });
      return claveLinea(nueva);
    },
    mover(clave, valor) {
      const l = lineas.find((x) => claveLinea(x) === clave);
      if (!l) return;
      l.valor = ajustar(l.modo, valor);
      avisar({ tipo: "cambiar", claves: [clave] });
    },
    /** Quita una línea y devuelve cómo deshacerlo. */
    quitar(clave) {
      const i = lineas.findIndex((l) => claveLinea(l) === clave);
      if (i < 0) return () => {};
      const [fuera] = lineas.splice(i, 1);
      avisar({ tipo: "quitar", claves: [clave] });
      return () => {
        // si mientras tanto volvió a pedir lo mismo, se suma en vez de quedar dos líneas iguales
        const igual = lineas.find((l) => claveLinea(l) === clave);
        if (igual) igual.valor = ajustar(igual.modo, igual.valor + fuera.valor); else lineas.splice(i, 0, fuera);
        avisar({ tipo: "agregar", claves: [clave] });
      };
    },
    anotar(campo, valor) {
      datos[campo] = valor;
      escribir(K_PEDIDO, { lineas, datos });
    },

    siempre: () => resolver(limpiarTodas(leer(K_SIEMPRE)?.lineas)),
    pedirLoDeSiempre() {
      lineas = limpiarTodas(leer(K_SIEMPRE)?.lineas);
      avisar({ tipo: "agregar", claves: lineas.map(claveLinea) });
    },
    /** El cliente confirmó que lo envió: queda como "lo de siempre" y la comanda se limpia. */
    enviado() {
      escribir(K_SIEMPRE, { lineas });
      lineas = [];
      datos.verdura = "";
      datos.notas = "";
      avisar({ tipo: "enviado", claves: [] });
    },
  };
}
