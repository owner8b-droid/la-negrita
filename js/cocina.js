// ¿Qué va a cocinar?: se elige el plato y cuántos comen, y sale la lista de cortes con su peso.
import { colones, escapar, kilos, nombreCorto } from "./formato.js";
import { calcular, personas } from "./pedido.js";
import { imagen } from "./imagen.js";

const COLUMNAS = matchMedia("(min-width: 900px)");

export function crearCocina({ pedido, catalogo, alPoner }) {
  const caja = document.querySelector(".coc");
  const lista = caja.querySelector(".coc-platos");
  const receta = document.getElementById("receta");
  const salida = receta.querySelector(".rc-gente output");
  const fx = { cambio: null };
  let gente = 4;
  let plato = null;

  lista.innerHTML = catalogo.platos.map((pl) =>
    `<button class="plato" type="button" data-plato="${pl.id}" aria-pressed="false" aria-controls="receta"><span>${escapar(pl.nombre)}</span><svg class="ico" aria-hidden="true"><use href="#i-flecha"/></svg></button>`).join("");
  const botones = [...lista.children];

  const lineas = () => plato.lineas.map((l) => {
    const p = pedido.productos.get(l.producto);
    const it = { id: p.id, modo: "personas", valor: gente, gramos: l.g, opcion: l.opcion ?? p.opciones?.[0] };
    return { p, it, ...calcular(p, it) };
  });

  function pintar() {
    if (!plato) return;
    const ls = lineas();
    receta.querySelector(".rc-nombre").textContent = plato.nombre;
    salida.textContent = `${gente} ${gente === 1 ? "persona" : "personas"}`;
    receta.querySelector('[data-gente="-1"]').disabled = gente <= 1;
    receta.querySelector(".rc-lineas").innerHTML = ls.map(({ p, it, kg }) => `<li>
      <span class="rc-foto">${imagen(p, { sizes: "74px" })}</span>
      <span class="rc-que"><strong>${escapar(nombreCorto(p))}</strong><small>${it.opcion ? `${it.opcion.toLowerCase()} · ` : ""}${colones(p.precio)}/kg</small></span>
      <span class="rc-cuanto num">${kilos(kg)}</span></li>`).join("");
    receta.querySelector(".rc-total").textContent = `≈ ${colones(ls.reduce((s, l) => s + l.total, 0))}`;
  }

  /** En columnas la receta queda a la par; en el teléfono se abre debajo del plato. */
  function acomodar() {
    const activo = botones.find((b) => b.dataset.plato === plato?.id);
    if (COLUMNAS.matches) caja.append(receta); else activo?.after(receta);
    receta.hidden = !plato;
  }
  function elegir(id) {
    plato = catalogo.platos.find((pl) => pl.id === id) ?? null;
    botones.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.plato === id)));
    pintar();
    acomodar();
    fx.cambio?.(receta);
  }

  lista.addEventListener("click", (e) => {
    const b = e.target.closest("[data-plato]");
    if (!b) return;
    const mismo = b.dataset.plato === plato?.id;
    elegir(mismo && !COLUMNAS.matches ? null : b.dataset.plato);
  });
  receta.addEventListener("click", (e) => {
    const b = e.target.closest("[data-gente]");
    if (b) { gente = Math.min(150, Math.max(1, gente + +b.dataset.gente)); pintar(); }
    if (e.target.closest(".rc-poner")) {
      pedido.agregar(...lineas().map((l) => l.it));
      alPoner(`Listo: ${plato.nombre.toLowerCase()} para ${personas(gente).replace(/ personas?$/, "")}. ¿Qué más le doy?`);
    }
  });
  COLUMNAS.addEventListener("change", () => { if (COLUMNAS.matches && !plato) elegir(catalogo.platos[0].id); else acomodar(); });

  if (COLUMNAS.matches) elegir(catalogo.platos[0].id);
  return { fx };
}
