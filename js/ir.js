// Ir a una parte de la página. Con Lenis cuando ya cargó; sin recorrido si la persona pidió menos movimiento.
export const quieto = matchMedia("(prefers-reduced-motion: reduce)");
let lenis = null;
export const usarLenis = (l) => { lenis = l; };

export function irA(el, { directo = false } = {}) {
  if (lenis && !quieto.matches) return lenis.scrollTo(el, { immediate: directo });
  el.scrollIntoView({ behavior: directo || quieto.matches ? "auto" : "smooth", block: "start" });
}

/** Un enlace directo (…/#visita) llega antes de que el catálogo llene la página: se acomoda al final, si la persona no se ha movido. */
export function llegarA(el) {
  const { type } = performance.getEntriesByType("navigation")[0] ?? {};
  if (type === "reload" || type === "back_forward") return; // el navegador ya sabe dónde iba
  const control = new AbortController();
  for (const t of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(t, () => control.abort(), { passive: true, signal: control.signal });
  const ir = () => { if (!control.signal.aborted) irA(el, { directo: true }); };
  ir();
  document.fonts.ready.then(ir);
  if (document.readyState !== "complete") addEventListener("load", ir, { once: true });
}

/** Los enlaces internos mueven también el foco, para seguir con el teclado desde ahí. */
export function enlacesInternos() {
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href^="#"]');
    const destino = a && document.getElementById(a.hash.slice(1));
    if (!destino) return;
    e.preventDefault();
    irA(destino, { directo: a.classList.contains("skip-link") });
    destino.tabIndex = -1;
    destino.focus({ preventScroll: true });
  });
}
