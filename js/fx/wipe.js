// El cerdo se dora mientras se baja. Apenas la persona agarra el divisor, manda ella.
export function hornear(gsap, wipe) {
  if (wipe.tocado() || wipe.el.getBoundingClientRect().top < innerHeight) return;
  const punto = { v: 97 };
  wipe.poner(punto.v);
  const t = gsap.to(punto, {
    v: 38, ease: "none", onUpdate: () => (wipe.tocado() ? t.scrollTrigger?.kill() : wipe.poner(punto.v)),
    scrollTrigger: { trigger: wipe.el, start: "top 78%", end: "center 44%", scrub: 0.5 },
  });
}
