// Entradas. El contenido es visible por defecto: solo se esconde lo que todavía está debajo de la pantalla.
const debajo = (el) => el.getBoundingClientRect().top > innerHeight;

/** Títulos: cada renglón sube desde detrás de una máscara, con la inclinación del corte. */
export function titulos(gsap, SplitText) {
  gsap.utils.toArray(".seccion h2.display").filter(debajo).forEach((h) => SplitText.create(h, {
    type: "lines", mask: "lines", autoSplit: true,
    onSplit(t) {
      // la máscara deja aire arriba para las tildes y abajo para el pie del ¿
      t.masks.forEach((m) => { m.style.padding = ".2em .05em .28em"; m.style.margin = "-.2em -.05em -.28em"; });
      return gsap.from(t.lines, { yPercent: 142, rotation: 3, transformOrigin: "0 100%", stagger: 0.08, scrollTrigger: { trigger: h, start: "top 84%", once: true } });
    },
  }));
}

/** data-entra: el elemento. data-entra="hijos": sus hijos, en fila. */
export function entradas(gsap) {
  const ancha = matchMedia("(min-width: 900px)").matches; // el desenfoque le pesa al teléfono
  gsap.utils.toArray("[data-entra]").filter(debajo).forEach((el) => {
    const que = el.dataset.entra === "hijos" ? [...el.children] : [el];
    const t = gsap.from(que, {
      opacity: 0, y: 40, scale: 0.96, ...(ancha && { filter: "blur(8px)" }), stagger: 0.07, clearProps: "filter,transform,opacity",
      scrollTrigger: { trigger: el, start: "top 84%", once: true },
    });
    // si se llega con el teclado antes que con el scroll, aparece de una vez
    el.addEventListener("focusin", () => t.progress(1), { once: true });
  });
}
