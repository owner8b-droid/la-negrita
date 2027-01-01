// El mostrador de la fachada: "Deme [kilo y medio] de [posta de res] [en bistec]". Cada palabra roja es un <select>.
import { colones, enLetras, enMinuscula, escapar, kilosEnPalabras, nombreCorto, plataEnPalabras, plural } from "./formato.js";
import { calcular, modos, opcionInicial, sinPrecio } from "./pedido.js";
import { crearLcd } from "./lcd.js";
import { imagen } from "./imagen.js";
import { lecturas } from "./balanza.js";

const POR_KILO = [
  ["Por kilos", "kilos", [0.5, 1, 1.5, 2, 2.5, 3, 4, 5], (v) => kilosEnPalabras(v)],
  ["Por plata", "plata", [2000, 3000, 5000, 7000, 10000, 15000, 20000], (v) => plataEnPalabras(v)],
];
const CUANTO = {
  kilos: POR_KILO,
  piezas: [["Piezas", "piezas", [1, 2, 3, 4, 5, 6], (v) => enLetras(v)]],
  unidad: [["Unidades", "unidad", [1, 2, 3, 4, 5, 6, 8, 10, 12], (v) => enLetras(v)]],
};
const mayuscula = (t) => t[0].toLocaleUpperCase("es") + t.slice(1);

export function crearMostrador({ pedido, catalogo, alPoner }) {
  const f = document.querySelector(".mostrador");
  const ventana = document.querySelector(".ventana");
  const carne = ventana.querySelector(".hb-carne");
  const lcd = Object.fromEntries([...ventana.querySelectorAll("[data-hero-lcd]")].map((s) => [s.dataset.heroLcd, crearLcd(s)]));
  const hueco = (k) => f.querySelector(`[data-hueco="${k}"]`);
  const estatica = carne.innerHTML; // el tomahawk de la primera carga
  const fx = { pantalla: null, caer: null };
  let it = { id: "tomahawk", modo: "piezas", valor: 1, opcion: null };

  const grupos = catalogo.categorias.map((c) => [c.nombre, catalogo.productos.filter((p) => p.categoria === c.id && !sinPrecio(p))]).filter(([, ps]) => ps.length);
  f.que.innerHTML = grupos.map(([n, ps]) => `<optgroup label="${n}">${ps.map((p) => `<option value="${p.id}">${escapar(nombreCorto(p))}</option>`).join("")}</optgroup>`).join("");

  function montar() {
    const p = pedido.productos.get(it.id);
    f.que.value = it.id;
    f.cuanto.innerHTML = CUANTO[modos(p)[0]].map(([n, modo, vs, decir]) =>
      `<optgroup label="${n}">${vs.map((v) => `<option value="${modo}:${v}">${mayuscula(decir(v))}${modo === "plata" ? ` (${colones(v)})` : ""}</option>`).join("")}</optgroup>`).join("");
    f.cuanto.value = `${it.modo}:${it.valor}`;
    f.como.innerHTML = (p.opciones ?? []).map((o) => `<option>${o}</option>`).join("");
    f.como.value = it.opcion ?? "";
    f.querySelector("[data-como]").hidden = !p.opciones;
  }

  function pintar(motivo) {
    const p = pedido.productos.get(it.id);
    const { total } = calcular(p, it);
    const nombre = enMinuscula(nombreCorto(p));
    const contado = it.modo === "piezas" || it.modo === "unidad";
    hueco("cuanto").textContent = contado ? enLetras(it.valor) : it.modo === "plata" ? plataEnPalabras(it.valor) : kilosEnPalabras(it.valor);
    hueco("que").textContent = contado && it.valor > 1 ? plural(nombre) : nombre;
    hueco("como").textContent = (it.opcion ?? "").toLowerCase();
    f.querySelector(".deme-de").hidden = contado;
    f.querySelector("[data-hero-total]").textContent = `≈ ${colones(total)}`;
    const l = lecturas(p, it);
    if (fx.pantalla) fx.pantalla(l, lcd, motivo); else for (const k of Object.keys(lcd)) lcd[k](l[k]);
  }

  function poner(id) {
    const p = pedido.productos.get(id);
    const modo = modos(p)[0];
    it = { id, modo, valor: 1, opcion: opcionInicial(p) };
    carne.innerHTML = id === "tomahawk" ? estatica : imagen(p, { sizes: "(min-width: 900px) 480px, 70vw" }).replace('loading="lazy"', "");
    carne.classList.toggle("es-chica", !p.foto);
    montar();
    pintar("poner");
    fx.caer?.(carne);
  }

  f.addEventListener("change", (e) => {
    const { name, value } = e.target;
    if (name === "que") return poner(value);
    if (name === "cuanto") { const [modo, v] = value.split(":"); it = { ...it, modo, valor: +v }; }
    if (name === "como") it.opcion = value;
    pintar("ajuste");
  });
  ventana.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mostrador]");
    if (b) poner(b.dataset.mostrador);
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    pedido.agregar(it);
    alPoner();
  });

  montar();
  pintar("inicio");
  return { fx, ventana, repesar: (llega) => fx.pantalla?.(lecturas(pedido.productos.get(it.id), it), lcd, "poner", llega) };
}
