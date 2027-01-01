// Carnicería La Negrita: arranque. Carga el catálogo y conecta vitrina, balanza y comanda.
import { getCatalogo } from "./data/source.js";
import { crearPedido } from "./estado.js";
import { crearVitrina, precioTarjeta } from "./vitrina.js";
import { crearBalanza } from "./balanza.js";
import { crearComanda } from "./comanda.js";
import { crearMostrador } from "./mostrador.js";
import { crearCocina } from "./cocina.js";
import { crearCuchillo } from "./cuchillo.js";
import { cortesDeLaCasa, crearWipe, polaroids, verduleria, visita } from "./secciones.js";
import { ANCHA, crearHojas } from "./hojas.js";
import { avisar } from "./aviso.js";
import { colones } from "./formato.js";
import { enlaceWa } from "./pedido.js";
import { estado } from "./horario.js";

const raiz = document.documentElement;
const lado = document.getElementById("lado");

/** La topbar toma el tema de la sección que pasa por debajo. */
function temaTopbar() {
  const barra = document.querySelector(".topbar");
  const secciones = document.querySelectorAll("main [data-theme], .pie[data-theme]");
  let io;
  const mirar = () => {
    io?.disconnect();
    const y = Math.round(barra.offsetHeight / 2);
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) barra.dataset.theme = e.target.dataset.theme; }),
      { rootMargin: `-${y}px 0px -${Math.max(0, innerHeight - y - 1)}px 0px` });
    secciones.forEach((s) => io.observe(s));
  };
  mirar();
  addEventListener("resize", mirar, { passive: true });
}

/** Abierto o cerrado, en vivo y en hora de Costa Rica. */
function enVivo(config, alCambiar) {
  const pintar = () => {
    const e = estado(config);
    document.querySelectorAll("[data-estado]:not(.balanza)").forEach((p) => {
      p.dataset.estado = e.abierto ? "abierto" : "cerrado";
      const t = p.querySelector(".estado-texto");
      if (t.textContent !== e.texto) t.textContent = e.texto;
    });
    raiz.dataset.local = e.abierto ? "abierto" : "cerrado";
    document.querySelector(".cortina-letrero").textContent = e.abierto || !e.proxima ? "" : `Cerrado. Abrimos ${e.proxima.dia} a las ${e.proxima.hora}`;
    alCambiar?.(e);
  };
  pintar();
  setInterval(pintar, 30_000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pintar(); });
}

function enlacesWa(config) {
  document.querySelectorAll("[data-wa]").forEach((a) => { a.href = enlaceWa(config.whatsapp, a.dataset.wa); });
}

/** Precios sueltos en el HTML: siempre salen del catálogo. */
function precios(productos) {
  document.querySelectorAll("[data-precio]").forEach((el) => {
    const p = productos.get(el.dataset.precio);
    if (p) el.outerHTML = precioTarjeta(p);
  });
}

function sinCatalogo() {
  document.querySelector(".vit-mensaje").innerHTML = 'No pudimos cargar la lista. <button type="button" class="enlace">Intentar de nuevo</button> También puede llamar al <a href="tel:+50625510239">2551-0239</a> o escribir por <a href="https://wa.me/50688747436">WhatsApp</a>.';
  document.querySelector(".vit-mensaje button").addEventListener("click", () => location.reload());
}

async function iniciar() {
  raiz.classList.replace("no-js", "js");
  temaTopbar();

  let catalogo;
  try {
    catalogo = await getCatalogo();
  } catch (e) {
    console.error(e);
    return sinCatalogo();
  }
  const { config } = catalogo;
  enlacesWa(config);

  const pedido = crearPedido(catalogo);
  precios(pedido.productos);
  cortesDeLaCasa(pedido);
  polaroids(catalogo);
  visita(config);
  crearWipe();
  crearCuchillo();
  let vitrina;
  let ultimaBandeja = null;

  const soltar = () => { lado.dataset.modo = "pedido"; vitrina?.enBalanza(null); };
  const balanza = crearBalanza({
    pedido,
    alQuitar() { soltar(); hojas.cerrar("balanza"); if (ANCHA.matches) vitrina.enfocar(ultimaBandeja); },
    alPoner({ p, cambio }) {
      soltar();
      hojas.cerrar("balanza");
      const verPedido = ANCHA.matches ? null : { texto: "Ver pedido", hacer: () => hojas.abrir("comanda") };
      avisar(cambio ? "Listo, así queda." : "Listo. ¿Qué más le doy?", verPedido);
      vitrina.enfocar(p.id);
    },
  });
  const pesar = (id, previo, clave) => {
    ultimaBandeja = id;
    if (clave) balanza.editar(previo); else balanza.poner(id, previo);
    lado.dataset.modo = "pesando";
    vitrina.enBalanza(id);
    if (!hojas.abrir("balanza")) balanza.el.querySelector("#bz-nombre").focus({ preventScroll: true });
  };
  const comanda = crearComanda({ pedido, config, alCambiarLinea: (l) => pesar(l.it.id, l, l.clave) });
  const hojas = crearHojas({
    lado, balanza: balanza.el, comanda: comanda.el,
    alCerrarBalanza: () => { if (balanza.enPlato()) balanza.vaciar(); soltar(); },
  });
  vitrina = crearVitrina({ catalogo, pedido, config, alElegir: (id) => pesar(id) });
  soltar();

  // ---------- otras formas de llegar a la balanza ----------
  const listo = (texto = "Listo. ¿Qué más le doy?") => avisar(texto, { texto: "Ver pedido", hacer: () => verComanda() });
  crearMostrador({ pedido, catalogo, alPoner: () => listo() });
  crearCocina({ pedido, catalogo, alPoner: listo });
  verduleria({ pedido, comanda });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pesar]");
    if (!b) return;
    vitrina.mostrar(b.dataset.pesar);
    if (ANCHA.matches) document.getElementById("vitrina").scrollIntoView({ behavior: "smooth", block: "start" });
    pesar(b.dataset.pesar);
  });

  // ---------- accesos al pedido ----------
  const barra = document.querySelector(".barra-pedido");
  const botonTb = document.querySelector(".btn-tb-pedido");
  const verComanda = () => {
    if (hojas.abrir("comanda")) return;
    if (balanza.enPlato()) { balanza.vaciar(); soltar(); }
    document.getElementById("vitrina").scrollIntoView({ behavior: "smooth", block: "start" });
    comanda.el.querySelector("#cm-titulo").focus({ preventScroll: true });
  };
  document.querySelectorAll("[data-abrir-comanda]").forEach((b) => b.addEventListener("click", verComanda));
  document.addEventListener("pedido:abrir", verComanda);
  comanda.el.querySelector(".cm-cerrar").addEventListener("click", () => hojas.cerrar("comanda"));

  const accesos = () => {
    const n = pedido.lineas().length;
    const { total } = pedido.resumen();
    barra.hidden = botonTb.hidden = n === 0;
    document.querySelector(".topbar [data-wa]").hidden = n > 0;
    barra.querySelector(".bp-cuenta").textContent = `(${n})`;
    barra.querySelector(".bp-total").textContent = total ? `≈ ${colones(total)}` : "A cotizar";
    botonTb.querySelector(".tb-cuenta").textContent = n;
    raiz.style.setProperty("--barra-h", n && !ANCHA.matches ? "72px" : "0px");
  };
  pedido.alCambiar(accesos);
  ANCHA.addEventListener("change", accesos);
  accesos();

  enVivo(config, () => comanda.pintarDias());
}

iniciar();
