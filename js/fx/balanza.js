// Lo que se siente al pesar: el corte cae en el plato, los números bailan y se asientan, y el pedido sale envuelto.
// Va con Web Animations, sin librerías: tiene que responder desde el primer toque.
import { ANCHA } from "../hojas.js";
import { colones } from "../formato.js";

const SUAVE = "cubic-bezier(.2,.8,.2,1)";
const GRAVEDAD = "cubic-bezier(.5,0,.9,.55)";
// En el teléfono se espera a que suba la hoja; desde una bandeja, el corte vuela hasta el plato
const caida = (desdeBandeja) => (desdeBandeja ? { espera: 0, dura: 460 } : ANCHA.matches ? { espera: 0, dura: 340 } : { espera: 190, dura: 320 });

const num = (t) => (t.includes("-") ? null : +t.replaceAll(".", "").replace(",", "."));

/** Los números suben, se pasan un poquito y se quedan quietos, como en una balanza de verdad. */
export function pantallaViva() {
  let cuadro = 0;
  let visto = { peso: 0, total: 0 };
  return (l, lcd, motivo, llega) => {
    cancelAnimationFrame(cuadro);
    const meta = { peso: num(l.peso) ?? 0, total: num(l.total) ?? 0 };
    const fijar = () => { lcd.peso(l.peso); lcd.total(l.total); visto = meta; };
    const pintar = (peso, total) => {
      visto = { peso, total };
      lcd.peso(Math.max(0, peso).toFixed(3).replace(".", ","));
      lcd.total(colones(Math.max(0, total)).slice(1));
    };
    lcd.precio(l.precio);
    const dura = { poner: 680, ajuste: 230, vaciar: 150 }[motivo];
    if (!dura || num(l.total) === null) return fijar();

    const { espera, dura: cae } = caida(origen);
    const inicio = performance.now() + (motivo === "poner" ? (llega ?? espera + cae + 40) : 0);
    const de = motivo === "poner" ? { peso: 0, total: 0 } : visto;
    if (motivo === "poner") pintar(0, 0);
    let ultimo = 0;
    const paso = (ahora) => {
      const k = (ahora - inicio) / dura;
      if (k >= 1) return fijar();
      cuadro = requestAnimationFrame(paso);
      if (k < 0 || ahora - ultimo < 55) return; // los dígitos cambian de a saltos, no en cada cuadro
      ultimo = ahora;
      const r = 1 - Math.exp(-5 * k) * Math.cos(9 * k);
      pintar(de.peso + (meta.peso - de.peso) * r, de.total + (meta.total - de.total) * r);
    };
    cuadro = requestAnimationFrame(paso);
  };
}

// De qué bandeja salió el corte: en pantallas anchas vuela desde ahí hasta el plato
let origen = null;
document.addEventListener("click", (e) => {
  const img = e.target.closest?.(".bandeja")?.querySelector(".bd-img");
  origen = img && ANCHA.matches ? { caja: img.getBoundingClientRect(), src: img.currentSrc, cubre: getComputedStyle(img).objectFit === "cover" } : null;
}, true);

/** El corte cae en el plato, se aplasta un poco y el plato cede con el peso. */
export function caer(carne) {
  const o = origen;
  origen = null;
  queueMicrotask(() => soltar(carne, o)); // cuando termina el toque: la hoja del teléfono ya está abierta y se puede medir
}
function soltar(carne, o) {
  const plato = carne.parentElement.querySelector(".bz-plato");
  [carne, plato].forEach((x) => x?.getAnimations().forEach((a) => a.cancel()));
  const { espera, dura } = caida(o);
  const fin = carne.getBoundingClientRect();
  if (!fin.height) return;

  let desde = [{ translate: "0 -125%", opacity: 0, easing: GRAVEDAD }, { opacity: 1, offset: 0.35 }, { translate: "0 0", opacity: 1 }];
  if (o && fin.width) {
    // la foto de la bandeja ya está cargada: se usa la misma, para que no parpadee
    const foto = carne.querySelector("img");
    carne.querySelectorAll("img").forEach((i) => { i.removeAttribute("srcset"); i.src = o.src; });
    // del centro de la foto en la bandeja al centro de la foto en el plato (las dos van con object-fit)
    const ratio = foto.getAttribute("width") / foto.getAttribute("height");
    const alto = (c, cubre) => (cubre ? c.height : Math.min(c.height, c.width / ratio));
    const base = 11; // .bz-carne deja ese aire encima del plato
    const enPlato = alto({ width: fin.width, height: fin.height - base });
    const escala = Math.min(1.8, Math.max(0.6, alto(o.caja, o.cubre) / enPlato));
    const dx = o.caja.left + o.caja.width / 2 - (fin.left + fin.width / 2);
    const dy = o.caja.top + o.caja.height / 2 - (fin.bottom - (base + enPlato / 2) * escala);
    desde = [
      { translate: `${dx}px ${dy}px`, scale: escala, easing: "cubic-bezier(.35,0,.3,1)" },
      { translate: "0 -46px", scale: 1.04, offset: 0.74, easing: GRAVEDAD },
      { translate: "0 0", scale: 1 },
    ].map(({ scale, ...c }) => ({ ...c, transform: `scale(${scale})` }));
  }
  carne.animate(desde, { duration: dura, delay: espera, fill: "backwards", composite: "add" }); // en la fachada ya trae su propio translate
  const golpe = espera + dura;
  carne.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.045,.93)", offset: 0.22 }, { transform: "scale(.985,1.02)", offset: 0.55 }, { transform: "scale(1)" }],
    { duration: 360, delay: golpe, easing: "ease-out" },
  );
  plato?.animate([{ translate: "0 0" }, { translate: "0 5px", offset: 0.25 }, { translate: "0 -2px", offset: 0.6 }, { translate: "0 0" }], { duration: 380, delay: golpe, easing: "ease-out" });
}

/** "Póngamelo": el carnicero lo envuelve y el paquete se va para el pedido. */
export function envolver(desde, hacia) {
  const destino = hacia?.();
  const fin = destino?.getBoundingClientRect();
  if (!desde?.width || !fin?.width) return;
  const caja = document.createElement("div");
  caja.className = "envuelto";
  caja.setAttribute("aria-hidden", "true");
  caja.innerHTML = '<img src="assets/cut/paquete-a.webp" width="535" height="365" alt="">';
  const ancho = Math.min(190, desde.width * 0.72);
  Object.assign(caja.style, { width: `${ancho}px`, left: `${desde.left + (desde.width - ancho) / 2}px`, top: `${desde.bottom - ancho * 0.72}px` });
  document.body.append(caja);
  // en la capa de arriba, para que no lo tape la hoja que se está cerrando
  if ("popover" in caja) { caja.popover = "manual"; caja.showPopover(); }
  const a = caja.getBoundingClientRect();
  const dx = fin.left + Math.min(fin.width / 2, 120) - (a.left + a.width / 2);
  const dy = fin.top + fin.height / 2 - (a.top + a.height / 2);
  const vuelo = caja.animate([
    { transform: "scale(.72)", opacity: 0, easing: SUAVE },
    { transform: "scale(1.04)", opacity: 1, offset: 0.22 },
    { transform: "scale(1)", opacity: 1, offset: 0.34, easing: "cubic-bezier(.5,0,.35,1)" },
    { opacity: 1, offset: 0.9 },
    { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(8deg)`, opacity: 0 },
  ], { duration: 640, fill: "forwards" });
  vuelo.finished.then(() => {
    caja.remove();
    destino.animate([{ scale: 1 }, { scale: 1.035, offset: 0.35 }, { scale: 1 }], { duration: 240, easing: "ease-out" });
  }).catch(() => caja.remove());
}

/** Las líneas nuevas salen de a saltos, como el tiquete de la caja. */
export function imprimir(lineas, claves = []) {
  queueMicrotask(() => { // cuando la comanda ya se volvió a abrir
    const nuevas = [...lineas.children].filter((li) => claves.includes(li.dataset.clave) && li.offsetParent);
    nuevas.slice(0, 6).forEach((li, i) => li.animate(
      [{ clipPath: "inset(0 0 100% 0)", translate: "0 -14px" }, { clipPath: "inset(0 0 0 0)", translate: "0 0" }],
      { duration: 320, delay: 420 + i * 130, easing: "steps(6)", fill: "backwards" },
    ));
  });
}

/** Cambiar de pestaña: las bandejas entran desde el lado al que se fue. */
export function deslizar(bandejas, sentido) {
  [...bandejas.children].slice(0, 14).forEach((li, i) => li.animate(
    [{ opacity: 0, translate: `${sentido * 34}px 0` }, { opacity: 1, translate: "0 0" }],
    { duration: 260, delay: i * 14, easing: SUAVE, fill: "backwards" },
  ));
}

/** La receta: una hoja que se pega de nuevo en la pared. */
export function pegar(receta) {
  receta.animate([{ translate: "0 -20px", transform: "rotate(3deg) scale(1.03)" }, { translate: "0 0", transform: "rotate(0deg) scale(1)" }], { duration: 300, easing: SUAVE });
}

/** El cuchillo cruza la tabla; cada pieza se suelta cuando le pasa por encima. */
export function pasarCuchillo(tabla, corte) {
  if (corte !== "bistec" && corte !== "trocitos") return;
  const filo = (clase, cuadros, dura, espera = 0) => {
    const b = document.createElement("b");
    b.className = `acero ${clase}`;
    tabla.append(b);
    b.animate(cuadros, { duration: dura, delay: espera, easing: "cubic-bezier(.45,0,.55,1)", fill: "both" }).finished.then(() => b.remove()).catch(() => {});
  };
  filo("acero-pie", [{ left: "4%", opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.92 }, { left: "96%", opacity: 0 }], corte === "bistec" ? 480 : 300);
  if (corte === "trocitos") filo("acero-lado", [{ top: "12%", opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.9 }, { top: "88%", opacity: 0 }], 240, 300);
}
