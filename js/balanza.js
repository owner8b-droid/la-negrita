// La balanza: un corte a la vez. Aquí se dice cuánto (kilos, plata o personas) y cómo se corta.
import { colones, enLetras, enMinuscula, junto, kilos, kilosEnPalabras, nombreCorto, partesNombre, plataEnPalabras } from "./formato.js";
import { ajustar, calcular, claveLinea, frase, GROSORES, LIMITES, modos, opcionInicial, personas, sinPrecio } from "./pedido.js";
import { crearLcd } from "./lcd.js";
import { imagen } from "./imagen.js";
import { quieto } from "./ir.js";

const MODO = { kilos: "Kilos", plata: "Plata", personas: "Personas", piezas: "Piezas", unidad: "Unidades" };
const ICONO = { Entero: "entero", "En bistec": "bistec", "En trocitos": "trocitos", Molido: "molido", "En trozos": "trozos", Deshuesado: "deshuesado" };
const EN_PLATO = { tomahawk: "tomahawk" }; // en el plato va acostado, no de pie como en la bandeja
const CERO = { peso: "0,000", precio: "0", total: "0" };
const NADA = { peso: "-----", precio: "-----", total: "------" };

export const opcionRadio = (nombre, valor, marcado, contenido, clase) =>
  `<label class="${clase}"><input type="radio" name="${nombre}" value="${valor}"${marcado ? " checked" : ""}>${contenido}</label>`;

/** Lo que muestra la pantalla para una línea. */
export function lecturas(p, it) {
  const { kg, total } = calcular(p, it);
  return {
    peso: kg === null ? (it.modo === "unidad" ? "0,000" : NADA.peso) : kg.toFixed(3).replace(".", ","),
    precio: sinPrecio(p) ? NADA.precio : colones(p.precio).slice(1),
    total: total === null ? NADA.total : colones(total).slice(1),
  };
}

export function crearBalanza({ pedido, alPoner, alQuitar }) {
  const el = document.getElementById("balanza");
  const $ = (s) => el.querySelector(s);
  const mando = $(".bz-mando");
  const carne = $(".bz-carne");
  const barra = $(".romana");
  const voz = $("#bz-voz");
  const lcd = Object.fromEntries([...el.querySelectorAll("[data-lcd]")].map((s) => [s.dataset.lcd, crearLcd(s)]));
  const fx = { pantalla: null, caer: null }; // los pone js/fx/balanza.js
  let actual = null; // { p, it, clave } — clave cuando se está cambiando una línea de la comanda
  let relojVoz;

  const mostrar = (l, motivo) => {
    if (fx.pantalla) fx.pantalla(l, lcd, motivo);
    else for (const k of Object.keys(lcd)) lcd[k](l[k]);
  };

  function poner(id, previo = {}, clave = null) {
    const p = pedido.productos.get(id);
    if (!p) return;
    const validos = modos(p);
    const modo = validos.includes(previo.modo) ? previo.modo : validos[0];
    const it = { id, modo, valor: ajustar(modo, previo.valor ?? LIMITES[modo].inicial), opcion: previo.opcion ?? opcionInicial(p) };
    if (it.opcion === "En bistec") it.grosor = previo.grosor ?? "Normal";
    if (previo.gramos) it.gramos = previo.gramos;
    actual = { p, it, clave };
    montar(validos);
    pintar("poner");
  }

  // Lo que depende solo del producto
  function montar(validos) {
    const { p, it, clave } = actual;
    const { detalle } = partesNombre(p.nombre);
    el.dataset.estado = "pesando";
    $(".bz-vacia").hidden = true;
    mando.hidden = false;
    $("#bz-nombre").textContent = nombreCorto(p);
    $(".bz-precio").textContent = sinPrecio(p) ? "" : `${colones(p.precio)} ${p.unidad === "unidad" ? "cada uno" : "el kilo"}`;

    const notas = [
      !p.disponible && "Agotado hoy. Puede pedirlo igual y lo consultamos por WhatsApp.",
      p.cotizar && "Por encargo. Le cotizamos por WhatsApp.",
      p.por_confirmar && "Precio en tienda: se lo confirmamos por WhatsApp.",
      p.pieza && `Cada pieza pesa de ${p.pieza.gramos[0]} a ${p.pieza.gramos[1]} g: entre ${colones((p.pieza.gramos[0] * p.precio) / 1000)} y ${colones((p.pieza.gramos[1] * p.precio) / 1000)}.`,
      detalle && !/bistec|trocitos/.test(detalle) && `${detalle[0].toUpperCase()}${detalle.slice(1)}.`,
      p.etiqueta && `${p.etiqueta}.`,
    ].filter(Boolean);
    $(".bz-detalle").textContent = junto(notas.join(" "));
    $(".bz-detalle").hidden = !notas.length;

    const m = $(".bz-modos");
    m.hidden = validos.length < 2;
    m.querySelectorAll("label").forEach((l) => l.remove());
    m.insertAdjacentHTML("beforeend", validos.map((v) => opcionRadio("modo", v, v === it.modo, `<span>${MODO[v] ?? ""}</span>`, "tecla")).join(""));

    $(".bz-cortes").hidden = !p.opciones;
    $(".bz-cortes .teclas").innerHTML = (p.opciones ?? []).map((o) =>
      opcionRadio("opcion", o, o === it.opcion, `<svg class="ico" aria-hidden="true"><use href="#i-${ICONO[o] ?? "entero"}"/></svg><span>${o}</span>`, "tecla tecla-corte")).join("");
    $(".bz-grosores").innerHTML = GROSORES.map((g) => opcionRadio("grosor", g, g === (it.grosor ?? "Normal"), `<i aria-hidden="true"></i><span>${g}</span>`, "tecla tecla-grosor")).join("");
    $(".bz-poner-texto").textContent = clave ? "Así está bien" : sinPrecio(p) ? "Póngamelo a cotizar" : "Póngamelo";
    carne.dataset.id = "";
  }

  // Lo que cambia con la cantidad y el corte
  function pintar(motivo = "ajuste") {
    const { p, it } = actual;
    const { kg, total } = calcular(p, it);
    const l = LIMITES[it.modo];
    const fijo = it.modo === "encargo";

    $(".bz-cantidad").hidden = fijo;
    Object.assign(barra, { min: l.min, max: l.max, step: l.paso });
    barra.value = it.valor;
    barra.style.setProperty("--avance", `${((Math.min(it.valor, l.max) - l.min) / (l.max - l.min || 1)) * 100}%`);
    barra.style.setProperty("--marcas", String(Math.round((l.max - l.min) / l.paso) || 1));
    const g = it.gramos ?? p.porcion_g;
    const [grande, chico, dicho] = {
      kilos: () => [kilos(it.valor), "", kilosEnPalabras(it.valor)],
      plata: () => [colones(it.valor), `≈ ${kilos(kg)}`, `${plataEnPalabras(it.valor)} colones`],
      personas: () => [`${it.valor} ${it.valor === 1 ? "persona" : "personas"}`, kg === null ? "" : `≈ ${kilos(kg)}, a unos ${g} g por persona`, personas(it.valor)],
      piezas: () => [`${it.valor} ${it.valor === 1 ? "pieza" : "piezas"}`, `≈ ${kilos(kg)}`, `${enLetras(it.valor, true)} ${it.valor === 1 ? "pieza" : "piezas"}`],
      unidad: () => [`${it.valor} ${it.valor === 1 ? "unidad" : "unidades"}`, "", enLetras(it.valor, true)],
      encargo: () => ["", "", ""],
    }[it.modo]();
    $(".bz-valor").innerHTML = junto(`<strong>${grande}</strong>${chico ? `<small>${chico}</small>` : ""}`);
    barra.setAttribute("aria-valuetext", dicho);
    $('[data-paso="-1"]').disabled = it.valor <= l.min;
    $('[data-paso="1"]').disabled = it.valor >= l.tope;

    $(".bz-grosores").hidden = it.opcion !== "En bistec";
    $(".bz-frase").textContent = frase(p, it).texto;
    $(".bz-poner-total").textContent = total === null ? "" : junto(`≈ ${colones(total)}`);

    // más kilos, más carne en el plato
    const copias = it.modo === "piezas" || it.modo === "unidad" ? Math.min(it.valor, 3) : 1;
    const firma = `${p.id}x${copias}`;
    if (carne.dataset.id !== firma) {
      carne.dataset.id = firma;
      carne.innerHTML = imagen({ ...p, foto: EN_PLATO[p.id] ?? p.foto }, { sizes: "(min-width: 1080px) 260px, 60vw" }).repeat(copias);
    }
    carne.style.setProperty("--tanto", String(Math.min(1, 0.74 + 0.11 * Math.log2(1 + (kg ?? 1.5)))));
    mostrar(lecturas(p, it), motivo);
    if (motivo === "poner") fx.caer?.(carne);

    clearTimeout(relojVoz);
    relojVoz = setTimeout(() => { voz.textContent = total === null ? "" : `${kg === null ? "" : `${kilos(kg)}, `}${colones(total)}`; }, 600);
  }

  // kilos ↔ plata ↔ personas: se conserva lo que ya estaba pesado
  function cambiarModo(modo) {
    const { p, it } = actual;
    const { kg } = calcular(p, it);
    const g = it.gramos ?? p.porcion_g;
    const valor = { kilos: kg, plata: kg * p.precio, personas: (kg * 1000) / g }[modo];
    actual.it = { ...it, modo, valor: ajustar(modo, valor) };
    pintar();
  }

  function vaciar() {
    actual = null;
    el.dataset.estado = "vacia";
    mando.hidden = true;
    $(".bz-vacia").hidden = false;
    carne.replaceChildren();
    carne.dataset.id = "";
    mostrar(CERO, "vaciar");
  }

  mando.addEventListener("input", (e) => {
    if (!actual) return;
    const { name, value } = e.target;
    if (name === "modo") return cambiarModo(value);
    if (name === "opcion") {
      actual.it.opcion = value;
      if (value === "En bistec") actual.it.grosor ??= "Normal"; else delete actual.it.grosor;
    } else if (name === "grosor") actual.it.grosor = value;
    else if (e.target === barra) actual.it.valor = ajustar(actual.it.modo, barra.value);
    pintar();
    if (value === "En bistec") $(".bz-grosores").scrollIntoView({ block: "nearest", behavior: quieto.matches ? "auto" : "smooth" });
  });
  mando.addEventListener("click", (e) => {
    const b = e.target.closest("[data-paso]");
    if (!b || !actual) return;
    const { modo, valor } = actual.it;
    actual.it.valor = ajustar(modo, valor + b.dataset.paso * LIMITES[modo].paso);
    pintar();
  });
  $(".bz-quitar").addEventListener("click", () => { vaciar(); alQuitar?.(); });
  mando.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!actual) return;
    const { p, it, clave } = actual;
    const nueva = clave ? pedido.reemplazar(clave, it) : pedido.agregar(it)[0];
    vaciar();
    alPoner?.({ p, it, clave: nueva, cambio: Boolean(clave) });
  });

  mostrar(CERO, "vaciar");
  return {
    el, fx, poner, vaciar,
    editar: (linea) => poner(linea.it.id, linea.it, linea.clave),
    enPlato: () => actual?.p.id ?? null,
    nombre: () => (actual ? enMinuscula(nombreCorto(actual.p)) : ""),
    claveActual: () => (actual ? claveLinea(actual.it) : null),
  };
}
