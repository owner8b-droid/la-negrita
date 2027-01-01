// Carnicería La Negrita: arranque. Carga el catálogo y conecta vitrina, balanza y comanda.
import { getCatalogo } from "./data/source.js";
import { crearPedido } from "./estado.js";
import { crearVitrina, precioTarjeta } from "./vitrina.js";
import { crearBalanza } from "./balanza.js";
import { crearComanda } from "./comanda.js";
import { crearMostrador } from "./mostrador.js";
import { crearCocina } from "./cocina.js";
import { crearCuchillo } from "./cuchillo.js";
import { bandas, cortesDeLaCasa, crearWipe, horario, polaroids, verduleria, visita } from "./secciones.js";
import { ANCHA, crearHojas } from "./hojas.js";
import { avisar } from "./aviso.js";
import { colones, junto } from "./formato.js";
import { enlaceWa } from "./pedido.js";
import { estado } from "./horario.js";
import { enlacesInternos, irA, llegarA, quieto } from "./ir.js";
import { caer, deslizar, envolver, imprimir, pantallaViva, pasarCuchillo, pegar } from "./fx/balanza.js";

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
    const texto = junto(e.texto);
    document.querySelectorAll("[data-estado]:not(.balanza)").forEach((p) => {
      p.dataset.estado = e.abierto ? "abierto" : "cerrado";
      const t = p.querySelector(".estado-texto");
      if (t.textContent !== texto) t.textContent = texto;
    });
    raiz.dataset.local = e.abierto ? "abierto" : "cerrado";
    document.querySelector(".cortina-letrero").textContent = e.abierto || !e.proxima ? "" : junto(`Cerrado. Abrimos ${e.proxima.dia} a las ${e.proxima.hora}`);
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

/** La cortina: dos jalones, el corte cae en el plato y los números se asientan. Una vez por sesión. */
async function levantar(mostrador) {
  if (!raiz.classList.contains("bajada")) return;
  const foto = document.querySelector(".hb-carne img");
  await Promise.race([foto.decode().catch(() => {}), new Promise((r) => setTimeout(r, 900))]);
  raiz.classList.replace("bajada", "abriendo");
  try { sessionStorage.setItem("lanegrita:abierto", "1"); } catch { /* sin almacenamiento, sube cada vez */ }
  mostrador.repesar(960);
  setTimeout(() => raiz.classList.remove("abriendo"), 3000);
}

function sinCatalogo() {
  raiz.classList.replace("bajada", "abriendo");
  document.querySelector(".vit-mensaje").innerHTML = 'No pudimos cargar la lista. <button type="button" class="enlace">Intentar de nuevo</button> También puede llamar al <a href="tel:+50625510239">2551-0239</a> o escribir por <a href="https://wa.me/50688747436">WhatsApp</a>.';
  document.querySelector(".vit-mensaje button").addEventListener("click", () => location.reload());
}

async function iniciar() {
  raiz.classList.remove("no-js");
  raiz.classList.add("js");
  temaTopbar();
  bandas();
  enlacesInternos();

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
  const wipe = crearWipe();
  const cuchillo = crearCuchillo();
  let vitrina;
  let ultimaBandeja = null;

  const soltar = () => { lado.dataset.modo = "pedido"; vitrina?.enBalanza(null); };
  const balanza = crearBalanza({
    pedido,
    alQuitar() { soltar(); hojas.cerrar("balanza"); if (ANCHA.matches) vitrina.enfocar(ultimaBandeja); },
    alPoner({ p, cambio, clave }) {
      const plato = balanza.el.querySelector(".bz-plato").getBoundingClientRect();
      soltar();
      hojas.cerrar("balanza");
      if (!cambio) alPedido(plato, clave);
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
  const caja = (s) => document.querySelector(s).getBoundingClientRect();
  const mostrador = crearMostrador({ pedido, catalogo, alPoner: () => { alPedido(caja(".hb .bz-plato")); listo(); } });
  const cocina = crearCocina({ pedido, catalogo, alPoner: (texto) => { alPedido(caja(".rc-lineas")); listo(texto); } });
  verduleria({ pedido, comanda });
  const seccionVitrina = document.getElementById("vitrina");
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pesar]");
    if (!b) return;
    vitrina.mostrar(b.dataset.pesar);
    if (ANCHA.matches) irA(seccionVitrina);
    pesar(b.dataset.pesar);
  });
  // …/?corte=tomahawk llega con ese corte ya en la balanza: para publicarlo en Facebook o mandarlo por WhatsApp
  const corte = new URLSearchParams(location.search).get("corte");
  if (pedido.productos.has(corte)) {
    vitrina.mostrar(corte);
    llegarA(seccionVitrina);
    pesar(corte);
  } else if (location.hash) {
    const destino = document.getElementById(location.hash.slice(1));
    if (destino) llegarA(destino);
  }

  // ---------- movimiento que acompaña cada acción ----------
  /** El paquete va a la línea nueva de la comanda si se está viendo; si no, al botón o a la barra del pedido. */
  function alPedido(desde, clave) {
    if (quieto.matches) return;
    envolver(desde, () => {
      if (!ANCHA.matches) return barra;
      const linea = clave && [...comanda.el.querySelectorAll(".cm-linea")].find((l) => l.dataset.clave === clave);
      const r = linea?.getBoundingClientRect();
      return r?.height && r.top > 0 && r.bottom < innerHeight ? linea : botonTb;
    });
  }
  const conMovimiento = () => {
    const si = !quieto.matches;
    for (const x of [balanza, mostrador]) Object.assign(x.fx, { pantalla: si ? pantallaViva() : null, caer: si ? caer : null });
    vitrina.fx.cambio = si ? deslizar : null;
    comanda.fx.imprimir = si ? imprimir : null;
    cocina.fx.cambio = si ? pegar : null;
    cuchillo.fx.filo = si ? pasarCuchillo : null;
  };
  conMovimiento();
  quieto.addEventListener("change", conMovimiento);

  // ---------- accesos al pedido ----------
  const barra = document.querySelector(".barra-pedido");
  const botonTb = document.querySelector(".btn-tb-pedido");
  const verComanda = () => {
    if (hojas.abrir("comanda")) return;
    if (balanza.enPlato()) { balanza.vaciar(); soltar(); }
    irA(seccionVitrina);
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

  enVivo(config, () => { comanda.alDia(); horario(config); });
  levantar(mostrador);

  // GSAP y Lenis entran cuando la página ya se puede usar
  const alRato = window.requestIdleCallback ?? ((f) => setTimeout(f, 300));
  const despues = () => alRato(() => {
    new Image().src = "assets/cut/paquete-a.webp";
    if (!quieto.matches) import("./fx/index.js").then((m) => m.animar({ cuchillo, wipe })).catch((e) => console.warn("Sin animaciones de scroll:", e));
  }, { timeout: 2000 });
  if (document.readyState === "complete") despues(); else addEventListener("load", despues, { once: true });
}

iniciar();
