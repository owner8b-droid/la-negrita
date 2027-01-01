// Las bandas corren en direcciones opuestas y solo mientras se hace scroll: la velocidad es la de la mano.
// Así no hace falta un botón de pausa, y si nadie toca la página nada se mueve.
export function correrBandas(gsap) {
  gsap.utils.toArray(".banda-fila").forEach((fila, i) => {
    const largo = () => -Math.min(innerWidth * 0.75, fila.offsetWidth - innerWidth - 60);
    gsap.fromTo(fila, { x: () => (i ? largo() : 0) }, {
      x: () => (i ? 0 : largo()), ease: "none",
      scrollTrigger: { trigger: ".s-marquee", start: "top bottom", end: "bottom top", scrub: 0.7, invalidateOnRefresh: true },
    });
  });
}
