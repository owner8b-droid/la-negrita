// El corte: la sección de arriba se retira en diagonal, con el filo de acero en el borde, y descubre la que sigue.
export function cortes(gsap) {
  gsap.utils.toArray(".corte").forEach((s) => {
    const filo = document.createElement("i");
    filo.className = "filo";
    filo.setAttribute("aria-hidden", "true");
    s.append(filo);
    s.classList.add("con-filo"); // de aquí en adelante la diagonal la dibuja la hoja, no el clip-path
    // el ángulo final es el de la diagonal fija de la sección (margin-top es -var(--corte))
    const final = () => (-Math.atan(-parseFloat(getComputedStyle(s).marginTop) / s.offsetWidth) * 180) / Math.PI;
    gsap.fromTo(filo, { skewY: () => final() - 7.5 }, {
      skewY: final, ease: "none",
      scrollTrigger: { trigger: s, start: "top bottom", end: "top 55%", scrub: true, invalidateOnRefresh: true },
    });
  });
}
