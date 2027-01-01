// La vitrina: bandejas por categoría y buscador. Tocar una bandeja pone el corte en la balanza.
import { cantidad, enlaceWa } from "./pedido.js";
import { colones, escapar, nombreCorto, sinTildes } from "./formato.js";
import { esRecorte, giro, imagen } from "./imagen.js";
import { quieto } from "./ir.js";

const ENCARGOS = { id: "encargos", nombre: "Por encargo" };
// bandejas que ocupan dos espacios porque la pieza es larga o alta
const FORMA = { tomahawk: "alta", "costilla-de-res": "alta", "lomo-entero": "ancha", "mano-de-piedra": "ancha", "cerdo-horneado": "ancha" };

export const precioTarjeta = (p) => {
  if (p.cotizar) return '<span class="tj-precio tj-texto">Se cotiza</span>';
  if (!p.precio) return '<span class="tj-precio tj-texto">Precio en tienda</span>';
  const [corta, larga] = p.unidad === "unidad" ? ["c/u", "cada uno"] : ["/kg", "por kilo"];
  return `<span class="tj-precio num">${colones(p.precio)}<small aria-hidden="true">${corta}</small><span class="visually-hidden"> ${larga}</span></span>`;
};
export const tarjeta = (p) => `<span class="tarjeta" style="--giro:${giro(p.id)}deg"><span class="tj-nombre">${escapar(nombreCorto(p))}</span>${precioTarjeta(p)}</span>`;

export function crearVitrina({ catalogo, pedido, config, alElegir }) {
  const todos = [...pedido.productos.values()];
  const categorias = [...catalogo.categorias, ENCARGOS];
  const lista = document.querySelector(".pestanas");
  const panel = document.getElementById("panel-vitrina");
  const bandejas = panel.querySelector(".bandejas");
  const mensaje = panel.querySelector(".vit-mensaje");
  const buscar = document.getElementById("buscar");
  const fx = { cambio: null };
  const enUrl = (c) => sinTildes(c.nombre).replaceAll(" ", "-"); // el nombre que se ve: …/?ver=pollo abre esa pestaña
  const pedida = new URLSearchParams(location.search).get("ver");
  let categoria = (categorias.find((c) => enUrl(c) === pedida) ?? categorias[0]).id;
  let enPlato = null;

  // Se busca por nombre, categoría, corte y plato: "olla de carne" encuentra la costilla
  const platosDe = (id) => catalogo.platos.filter((pl) => pl.lineas.some((l) => l.producto === id)).map((pl) => pl.nombre);
  const texto = new Map(todos.map((p) => [p.id, sinTildes(
    [p.nombre, categorias.find((c) => c.id === p.categoria)?.nombre, ...(p.opciones ?? []), ...platosDe(p.id)].join(" "),
  )]));

  const bandeja = (p) => {
    const clases = ["bandeja", esRecorte(p.foto) ? "con-recorte" : p.foto ? "con-foto" : "con-paquete"];
    return `<li class="${FORMA[p.id] ?? ""}"><button class="${clases.join(" ")}" type="button" data-id="${p.id}" aria-pressed="false">
      ${imagen(p, { clase: "bd-img", sizes: "(min-width: 1080px) 240px, (min-width: 600px) 30vw, 45vw" })}
      ${p.disponible ? "" : '<span class="bd-agotado">Agotado hoy · consulte</span>'}
      <span class="bd-lleva num" hidden></span>
      ${tarjeta(p)}
    </button></li>`;
  };

  function marcar() {
    bandejas.querySelectorAll(".bandeja").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.id === enPlato));
      const ya = pedido.enPedido(b.dataset.id);
      const nota = b.querySelector(".bd-lleva");
      nota.hidden = !ya.length;
      nota.innerHTML = ya.length ? `<svg class="ico" aria-hidden="true"><use href="#i-check"/></svg><span class="visually-hidden">Ya lleva </span>${ya.length > 1 ? `${ya.length} cortes` : cantidad(ya[0].it)}` : "";
    });
  }

  // La última bandeja es una nota del carnicero: ocupa lo que sobre en la fila, así la vitrina nunca queda con huecos
  const nota = `<li class="bd-nota"><a href="${enlaceWa(config.whatsapp, "¡Hola, Carnicería La Negrita! ¿Tienen ")}" target="_blank" rel="noopener"><span><b>¿No lo ve?</b><small>Pregúntenos por WhatsApp</small></span></a></li>`;
  function ajustarNota() {
    const li = bandejas.querySelector(".bd-nota");
    if (!li) return;
    const columnas = getComputedStyle(bandejas).gridTemplateColumns.split(" ").length;
    const celdas = [...bandejas.children].reduce((n, x) => n + (x === li ? 0 : x.className ? 2 : 1), 0);
    li.style.setProperty("--sobra", columnas - (celdas % columnas));
  }
  new ResizeObserver(ajustarNota).observe(bandejas);

  function pintar(productos, sentido = 0) {
    bandejas.innerHTML = productos.length ? productos.map(bandeja).join("") + nota : "";
    ajustarNota();
    marcar();
    if (sentido) fx.cambio?.(bandejas, sentido);
  }

  lista.innerHTML = categorias.map((c) =>
    `<button class="pestana" role="tab" type="button" id="pest-${c.id}" data-cat="${c.id}" aria-controls="panel-vitrina" aria-selected="false" tabindex="-1"><span>${c.nombre}</span></button>`).join("");
  const pestanas = [...lista.children];

  function elegir(id, { foco = false } = {}) {
    const lugar = (x) => categorias.findIndex((c) => c.id === x);
    const sentido = Math.sign(lugar(id) - lugar(categoria));
    categoria = id;
    buscar.value = "";
    mensaje.replaceChildren();
    for (const t of pestanas) {
      const es = t.dataset.cat === id;
      t.setAttribute("aria-selected", String(es));
      t.tabIndex = es ? 0 : -1;
      if (es) {
        panel.setAttribute("aria-labelledby", t.id);
        if (foco) t.focus();
        // solo mueve la fila de pestañas, nunca la página
        const x = t.offsetLeft - (lista.clientWidth - t.offsetWidth) / 2;
        lista.scrollTo({ left: x, behavior: quieto.matches ? "auto" : "smooth" });
      }
    }
    pintar(todos.filter((p) => p.categoria === id), sentido);
  }

  /** Cuando la persona cambia de pestaña, la dirección de la página la recuerda: sirve para recargar y para compartirla. */
  function escoger(t, op) {
    elegir(t.dataset.cat, op);
    history.replaceState(history.state, "", `?ver=${enUrl(categorias[pestanas.indexOf(t)])}#vitrina`);
  }

  function filtrar() {
    const q = buscar.value.trim();
    if (!q) return elegir(categoria);
    const palabras = sinTildes(q).split(/\s+/);
    const hallados = todos.filter((p) => palabras.every((w) => texto.get(p.id).includes(w)));
    pestanas.forEach((t) => t.setAttribute("aria-selected", "false"));
    panel.removeAttribute("aria-labelledby");
    panel.setAttribute("aria-label", "Resultados");
    pintar(hallados);
    if (hallados.length) {
      mensaje.textContent = `${hallados.length} ${hallados.length === 1 ? "corte" : "cortes"} para “${q}”`;
    } else {
      const a = document.createElement("a");
      a.href = enlaceWa(config.whatsapp, `¡Hola, Carnicería La Negrita! ¿Tienen ${q}?`);
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Pregúntenos por WhatsApp";
      mensaje.replaceChildren(`No tenemos “${q}” en la lista, pero puede que sí haya. `, a, ".");
    }
  }

  lista.addEventListener("click", (e) => {
    const t = e.target.closest("[role=tab]");
    if (t) escoger(t);
  });
  lista.addEventListener("keydown", (e) => {
    const i = pestanas.indexOf(e.target.closest("[role=tab]"));
    const a = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: pestanas.length - 1 }[e.key];
    if (i < 0 || a === undefined) return;
    e.preventDefault();
    escoger(pestanas[(a + pestanas.length) % pestanas.length], { foco: true });
  });
  let reloj;
  buscar.addEventListener("input", () => { clearTimeout(reloj); reloj = setTimeout(filtrar, 120); });
  buscar.addEventListener("keydown", (e) => { if (e.key === "Escape" && buscar.value) { e.preventDefault(); buscar.value = ""; filtrar(); } });
  bandejas.addEventListener("click", (e) => {
    const b = e.target.closest(".bandeja");
    if (b) alElegir(b.dataset.id, b);
  });

  pedido.alCambiar(marcar);
  elegir(categoria);
  return {
    fx,
    enBalanza(id) { enPlato = id; marcar(); },
    /** Lleva a la pestaña de un producto (desde otras secciones). */
    mostrar(id) {
      const p = pedido.productos.get(id);
      if (p && (p.categoria !== categoria || buscar.value)) elegir(p.categoria);
    },
    enfocar: (id) => bandejas.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }),
  };
}
