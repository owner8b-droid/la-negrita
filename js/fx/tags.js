// Lo que cuelga se mece con la velocidad del scroll: las etiquetas, livianas; las piezas del riel, más lentas porque pesan.
export function mecer(gsap, ScrollTrigger) {
  const colgados = [];
  const ver = new IntersectionObserver((es) => es.forEach((e) => { const c = colgados.find((x) => x.el === e.target); if (c) c.seVe = e.isIntersecting; }), { rootMargin: "80px" });
  const colgar = (el, dura, tope, freno) => {
    const c = { el, tope, freno, seVe: false, giro: gsap.quickTo(el, "rotation", { duration: dura, ease: "elastic.out(1,0.35)" }) };
    colgados.push(c);
    ver.observe(el);
    // pasarles la mano también las mueve
    el.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      c.giro(e.clientX < r.left + r.width / 2 ? -tope * 0.55 : tope * 0.55);
      gsap.delayedCall(0.14, () => c.giro(0));
    });
    return c;
  };

  gsap.utils.toArray(".colgante").forEach((el) => colgar(el, 0.9, 12, 180));
  const piezas = gsap.utils.toArray(".pieza");
  const pesadas = piezas.map((el) => {
    // gira alrededor del gancho, no del centro de la foto
    const g = el.querySelector(".gancho").getBoundingClientRect();
    gsap.set(el, { transformOrigin: `${g.left + g.width / 2 - el.getBoundingClientRect().left}px 8px` });
    return colgar(el, 1.6, 4.5, 420);
  });

  let quietos;
  ScrollTrigger.create({
    start: 0, end: "max",
    onUpdate(s) {
      const v = s.getVelocity();
      colgados.forEach((c, i) => c.seVe && c.giro(gsap.utils.clamp(-c.tope, c.tope, v / c.freno) * (i % 2 ? -1 : 1)));
      quietos?.kill();
      quietos = gsap.delayedCall(0.15, () => colgados.forEach((c) => c.giro(0)));
    },
  });

  // Las piezas llegan corriendo por el riel, echadas hacia atrás, y se quedan meciéndose al frenar
  const riel = document.querySelector(".casa-riel");
  if (riel.getBoundingClientRect().top < innerHeight) return;
  gsap.from(piezas, {
    x: (i) => innerWidth * 0.55 + i * 90, duration: 1.15, ease: "power3.out", stagger: 0.085,
    scrollTrigger: {
      trigger: riel, start: "top 80%", once: true,
      onEnter: () => pesadas.forEach((c, i) => {
        gsap.delayedCall(i * 0.085, () => c.giro(-9));
        gsap.delayedCall(i * 0.085 + 0.5, () => c.giro(0));
      }),
    },
  });
}
