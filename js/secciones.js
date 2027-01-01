// Secciones que salen del catálogo: cortes de la casa, preparados, horno, verdura y visita.
import { colones, escapar, junto } from "./formato.js";
import { COMPLETAS, FOTOS } from "./data/fotos.js";
import { foto, giro } from "./imagen.js";
import { tarjeta } from "./vitrina.js";
import { semana } from "./horario.js";
import { avisar } from "./aviso.js";

const GANCHO = `<svg class="gancho" viewBox="0 0 44 78" aria-hidden="true"><path stroke="#7d858c" d="M31 13C31 2 14 2 14 13c0 16 18 21 18 40 0 17-22 17-23 3"/><path stroke="#eef0f1" stroke-width="2" d="M29.5 12.5C29 4.5 16 4.5 15.5 13c0 15 18 21 18 39"/></svg>`;

// dónde agarra el gancho (a qué % del ancho de la foto) y qué tanto cuelga cada pieza
const COLGADO = { tomahawk: [15, 1], lomito: [68, 0.8], "lomo-entero": [36, 1.14], churrasco: [46, 0.72], delmonico: [56, 0.84] };

export function cortesDeLaCasa(pedido) {
  const fila = document.querySelector(".casa-fila");
  fila.innerHTML = [...pedido.productos.values()].filter((p) => p.destacado).map((p) => {
    const clave = FOTOS[`${p.foto}-colgado`] ? `${p.foto}-colgado` : p.foto;
    const rango = p.pieza ? junto(` Pieza de ${p.pieza.gramos[0]} a ${p.pieza.gramos[1]} g: de ${colones((p.pieza.gramos[0] * p.precio) / 1000)} a ${colones((p.pieza.gramos[1] * p.precio) / 1000)}.`) : "";
    return `<li>
      <div class="pieza" style="--ancla:${COLGADO[p.id]?.[0] ?? 50}%;--largo:${COLGADO[p.id]?.[1] ?? 1}"><div class="colgada">${GANCHO}${foto(clave, { sizes: "(min-width: 1000px) 18vw, 62vw" })}</div>${tarjeta(p)}</div>
      <div class="casa-dato"><p><strong>Ideal para:</strong> ${escapar(p.ideal ?? "").replace(/^./, (c) => c.toLowerCase())}${rango}</p>
      <button class="btn btn-rojo" type="button" data-pesar="${p.id}">Pésemelo<span class="visually-hidden">: ${escapar(p.nombre)}</span></button></div>
    </li>`;
  }).join("");
}

export function polaroids(catalogo) {
  document.querySelector(".polaroids").innerHTML = catalogo.encargos.filter((e) => e.id !== "cerdo-horneado").map((e) => {
    const f = COMPLETAS[e.foto] ?? FOTOS[e.foto];
    const url = (w) => `assets/${f.dir}/${e.foto}-${w}.webp`;
    return `<li class="polaroid" style="--giro:${giro(e.id) || 1.5}deg">
      <img src="${url(f.anchos[0])}" srcset="${f.anchos.map((w) => `${url(w)} ${w}w`).join(", ")}" sizes="(min-width: 1000px) 18vw, 62vw" width="${f.w}" height="${f.h}" alt="${escapar(e.nombre)}" loading="lazy" decoding="async">
      <h3 class="marcador">${escapar(e.nombre)}</h3>
      <button class="btn btn-rojo" type="button" data-pesar="${e.id}">Cotizar<span class="visually-hidden">: ${escapar(e.nombre)}</span></button>
    </li>`;
  }).join("");
}

/** El texto de las bandas se repite hasta cubrir la pantalla más ancha y lo que recorren con el scroll. */
export function bandas() {
  document.querySelectorAll(".banda-fila").forEach((fila) => {
    const copia = `<span class="banda-copia" aria-hidden="true">${fila.innerHTML}</span>`;
    fila.insertAdjacentHTML("beforeend", copia.repeat(Math.min(14, Math.ceil((Math.max(innerWidth, 1440) * 1.9) / fila.offsetWidth))));
  });
}

export function crearWipe() {
  const w = document.querySelector(".wipe");
  const barra = w.querySelector("input");
  const poner = (v) => {
    w.style.setProperty("--w", `${v}%`);
    barra.value = v;
    barra.setAttribute("aria-valuetext", `${Math.round(100 - v)} % horneado`);
  };
  barra.addEventListener("input", () => { w.dataset.tocado = ""; poner(+barra.value); });
  return { el: w, poner, tocado: () => "tocado" in w.dataset };
}

export function verduleria({ pedido, comanda }) {
  const f = document.querySelector(".ver-lista");
  const t = f.querySelector("textarea");
  const campo = document.getElementById("cm-verdura");
  const enUnaLinea = () => t.value.trim().replace(/\s*\n\s*/g, ", ");
  // la libreta y el campo de la comanda dicen siempre lo mismo
  t.value = pedido.datos.verdura;
  t.addEventListener("change", () => comanda.anotarVerdura(enUnaLinea()));
  campo.addEventListener("input", () => { t.value = campo.value; });
  pedido.alCambiar((que) => { if (que.tipo === "enviado") t.value = ""; });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const texto = enUnaLinea();
    if (!texto) return t.focus();
    comanda.anotarVerdura(texto);
    avisar(pedido.vacio() ? "Apuntado. Elija la carne y va todo junto." : "Apuntado. Va con su pedido.");
  });
}

/** La tabla del horario, con el día de hoy marcado. Se repinta sola: la página puede quedar abierta de un día para otro. */
export function horario(config) {
  for (const { dia, texto, hoy } of semana(config)) {
    const tr = document.querySelector(`.horario [data-dia="${dia}"]`);
    tr.querySelector("td").textContent = junto(texto);
    tr.classList.toggle("hoy", hoy);
    if (hoy) tr.setAttribute("aria-current", "date"); else tr.removeAttribute("aria-current");
  }
}

export function visita(config) {
  // Cuando el dueño confirme la dirección, basta con llenar config.direccion (y config.mapa) en el catálogo
  if (!config.direccion) return;
  const li = document.querySelector("[data-direccion]");
  const p = document.createElement("p");
  p.append(li.querySelector("svg"), config.direccion);
  li.replaceChildren(p);
  if (config.mapa) {
    const m = document.createElement("iframe");
    Object.assign(m, { src: config.mapa, title: "Mapa de la carnicería", className: "mapa", loading: "lazy" });
    li.append(m);
  }
}
