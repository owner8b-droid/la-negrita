// La comanda: líneas, total, datos del retiro y el mensaje de WhatsApp.
import { colones, escapar, kilos, nombreCorto } from "./formato.js";
import { cantidad, corte, enlaceWa, LIMITES, mensaje } from "./pedido.js";
import { bloques } from "./horario.js";
import { opcionRadio } from "./balanza.js";
import { avisar } from "./aviso.js";

export function crearComanda({ pedido, config, alCambiarLinea }) {
  const el = document.getElementById("comanda");
  const $ = (s) => el.querySelector(s);
  const form = $("#cm-form");
  const lineas = $(".cm-lineas");
  const enviar = $(".cm-enviar");
  const falta = $(".cm-falta");
  const fx = { imprimir: null };
  let dias = [];
  let intento = false; // ya tocó "enviar": se muestran los faltantes

  const fila = ({ p, it, clave, kg, total }) => {
    const c = corte(it);
    const l = LIMITES[it.modo];
    const nombre = escapar(nombreCorto(p));
    const peso = it.modo === "plata" || it.modo === "personas" || it.modo === "piezas" ? (kg === null ? "" : `≈ ${kilos(kg)}`) : "";
    const detalle = escapar([c, peso].filter(Boolean).join(" · "));
    return `<li class="cm-linea" data-clave="${escapar(clave)}">
      <button class="cm-nombre" type="button" data-hacer="editar"><span>${nombre}</span><small>${detalle ? `${detalle}<br>` : ""}<u>Cambiar</u></small></button>
      <p class="cm-precio num">${total === null ? "A cotizar" : `≈ ${colones(total)}`}</p>
      ${it.modo === "encargo" ? "" : `<div class="cm-pasos" role="group" aria-label="Cantidad de ${nombre}">
        <button type="button" data-hacer="menos" aria-label="Menos ${nombre}"${it.valor <= l.min ? " disabled" : ""}><svg class="ico" aria-hidden="true"><use href="#i-menos"/></svg></button>
        <output class="num">${cantidad(it)}</output>
        <button type="button" data-hacer="mas" aria-label="Más ${nombre}"${it.valor >= l.tope ? " disabled" : ""}><svg class="ico" aria-hidden="true"><use href="#i-mas"/></svg></button>
      </div>`}
      <button class="cm-quitar" type="button" data-hacer="quitar" aria-label="Quitar ${nombre}"><svg class="ico" aria-hidden="true"><use href="#i-x"/></svg></button>
    </li>`;
  };

  function pintar(que = {}) {
    const ls = pedido.lineas();
    const { total, pendientes } = pedido.resumen();
    const hay = ls.length > 0;
    // no perder el foco del botón que se acaba de tocar
    const activo = document.activeElement?.closest?.(".cm-linea") && { clave: document.activeElement.closest(".cm-linea").dataset.clave, hacer: document.activeElement.dataset.hacer };
    lineas.innerHTML = ls.map(fila).join("");
    if (activo) {
      const li = [...lineas.children].find((x) => x.dataset.clave === activo.clave);
      const b = li?.querySelector(`[data-hacer="${activo.hacer}"]`);
      (b && !b.disabled ? b : li?.querySelector('[data-hacer="editar"]') ?? $("#cm-titulo")).focus({ preventScroll: true });
    }
    el.classList.toggle("con-lineas", hay);
    $(".cm-vacia").hidden = hay;
    form.hidden = !hay;
    $(".cm-pie").hidden = !hay;
    $(".cm-resumen").textContent = hay ? `${ls.length} ${ls.length === 1 ? "corte" : "cortes"}` : "";
    $("#cm-total").textContent = total ? `≈ ${colones(total)}${pendientes ? " + lo que se cotiza" : ""}` : "A cotizar";
    if (que.tipo !== "enviado" && el.dataset.paso !== "compra") paso("compra");
    enlazar();
    document.querySelectorAll("[data-siempre]").forEach(siempre);
    if (que.tipo === "agregar") fx.imprimir?.(lineas, que.claves);
  }

  function siempre(boton) {
    const ls = pedido.siempre();
    boton.hidden = !ls.length || !pedido.vacio();
    if (!ls.length) return;
    const t = ls.reduce((s, l) => s + (l.total ?? 0), 0);
    const nombres = ls.slice(0, 3).map((l) => nombreCorto(l.p).toLowerCase()).join(", ");
    const nota = boton.querySelector("[data-siempre-texto]");
    if (nota) nota.textContent = `${nombres}${ls.length > 3 ? ` y ${ls.length - 3} más` : ""}${t ? ` · ≈ ${colones(t)}` : ""}`;
  }

  // ---------- retiro ----------
  function pintarDias() {
    const dia = form.dia.value;
    const hora = form.hora.value;
    dias = bloques(config);
    form.dia.innerHTML = dias.map((d) => `<option value="${d.iso}">${d.texto}</option>`).join("");
    if (dias.some((d) => d.iso === dia)) form.dia.value = dia;
    pintarHoras(hora);
  }
  function pintarHoras(previa) {
    const d = dias.find((x) => x.iso === form.dia.value) ?? dias[0];
    form.hora.innerHTML = (d?.horas ?? []).map((h) => `<option value="${h.valor}">${h.texto}</option>`).join("");
    if (d?.horas.some((h) => h.valor === previa)) form.hora.value = previa;
  }
  const cuando = () => {
    const d = dias.find((x) => x.iso === form.dia.value);
    const h = d?.horas.find((x) => x.valor === form.hora.value);
    return d && h ? `${d.largo}, ${h.texto}` : "por confirmar";
  };

  // ---------- enviar ----------
  const faltantes = () => [pedido.vacio() && "un corte", !pedido.datos.nombre.trim() && "su nombre"].filter(Boolean);
  function enlazar() {
    const f = faltantes();
    enviar.setAttribute("aria-disabled", String(f.length > 0));
    if (f.length) enviar.setAttribute("aria-describedby", "cm-falta"); else enviar.removeAttribute("aria-describedby");
    falta.textContent = f.length ? `Falta ${f.join(" y ")} para enviarlo.` : "";
    enviar.href = enlaceWa(config.whatsapp, f.length ? "" : mensaje(pedido.lineas(), { ...pedido.datos, cuandoTexto: cuando() }));
    const mal = intento && !pedido.datos.nombre.trim();
    form.nombre.setAttribute("aria-invalid", String(mal));
    $("#cm-nombre-error").hidden = !mal;
  }
  enviar.addEventListener("click", (e) => {
    pintarDias(); // por si la página quedó abierta un rato y ese bloque ya pasó
    enlazar();
    if (faltantes().length) {
      e.preventDefault();
      intento = true;
      enlazar();
      if (!pedido.vacio()) { form.nombre.focus(); form.nombre.scrollIntoView({ block: "nearest" }); }
      return;
    }
    setTimeout(() => paso("enviado"), 400); // WhatsApp se abre en otra pestaña; al volver, pregunta si se envió
  });

  function paso(cual) {
    el.dataset.paso = cual;
    $(".cm-enviado").hidden = cual !== "enviado";
    $(".cm-listo").hidden = cual !== "listo";
    if (cual !== "compra") $("#cm-titulo").focus({ preventScroll: true });
    if (cual !== "compra") $(".cm-cuerpo").scrollTop = 0;
  }
  el.addEventListener("click", (e) => {
    const r = e.target.closest("[data-enviado]")?.dataset.enviado;
    if (r === "no") paso("compra");
    if (r === "si") { intento = false; pedido.enviado(); paso("listo"); }
  });

  // ---------- líneas ----------
  lineas.addEventListener("click", (e) => {
    const b = e.target.closest("[data-hacer]");
    if (!b) return;
    const clave = b.closest(".cm-linea").dataset.clave;
    const linea = pedido.lineas().find((l) => l.clave === clave);
    const salto = LIMITES[linea.it.modo].paso;
    if (b.dataset.hacer === "mas") pedido.mover(clave, linea.it.valor + salto);
    if (b.dataset.hacer === "menos") pedido.mover(clave, linea.it.valor - salto);
    if (b.dataset.hacer === "editar") alCambiarLinea(linea);
    if (b.dataset.hacer === "quitar") {
      const deshacer = pedido.quitar(clave);
      avisar(`Le quité ${nombreCorto(linea.p).toLowerCase()}.`, { texto: "Deshacer", hacer: deshacer });
    }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-siempre]")) return;
    pedido.pedirLoDeSiempre();
    document.dispatchEvent(new CustomEvent("pedido:abrir"));
  });

  // ---------- formulario ----------
  form.addEventListener("submit", (e) => { e.preventDefault(); enviar.click(); });
  form.addEventListener("input", (e) => {
    const { name, value } = e.target;
    if (name in pedido.datos) pedido.anotar(name, value);
    if (name === "dia") pintarHoras(form.hora.value);
    enlazar();
  });
  if (config.entrega_a_domicilio) {
    $(".cm-entrega").hidden = false;
    $(".cm-entrega .chips").innerHTML = [["retiro", "Paso por él"], ["domicilio", "Entrega a domicilio"]]
      .map(([v, t]) => opcionRadio("entrega", v, v === pedido.datos.entrega, `<span>${t}</span>`, "chip")).join("");
    const nota = document.querySelector("[data-entrega-nota]");
    nota.textContent = typeof config.entrega_a_domicilio === "string" ? config.entrega_a_domicilio : "";
  } else pedido.datos.entrega = "retiro";
  for (const k of ["nombre", "verdura", "notas"]) form[k].value = pedido.datos[k];

  pedido.alCambiar(pintar);
  pintarDias();
  pintar();
  return {
    el, fx, pintarDias,
    anotarVerdura(texto) { form.verdura.value = texto; pedido.anotar("verdura", texto); enlazar(); },
  };
}
