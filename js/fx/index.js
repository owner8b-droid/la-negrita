// Movimiento atado al scroll. Se carga cuando la página ya se puede usar; si algo falla, todo queda quieto y visible.
import { usarLenis } from "../ir.js";
import { mecer } from "./tags.js";
import { cortes } from "./corte.js";
import { correrBandas } from "./marquee.js";
import { entradas, titulos } from "./reveal.js";
import { hornear } from "./wipe.js";

const VENDOR = ["gsap/gsap", "gsap/ScrollTrigger", "gsap/SplitText", "gsap/CustomEase", "lenis/lenis"];
const cargar = (ruta) => new Promise((si, no) => {
  const s = document.createElement("script");
  s.src = `vendor/${ruta}.min.js`;
  s.async = false; // en orden: los plugins necesitan gsap
  s.onload = si;
  s.onerror = no;
  document.head.append(s);
});
const respiro = () => window.scheduler?.yield?.() ?? new Promise((r) => setTimeout(r, 0));

export async function animar({ cuchillo, wipe }) {
  await Promise.all(VENDOR.map(cargar));
  const { gsap, ScrollTrigger, SplitText, CustomEase, Lenis } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
  CustomEase.create("negrita", ".2,.8,.2,1");
  gsap.defaults({ ease: "negrita", duration: 0.9 });
  ScrollTrigger.config({ ignoreMobileResize: true });

  const lenis = new Lenis({ lerp: 0.12 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  usarLenis(lenis);

  // Si la persona cambia la preferencia con la página abierta, gsap devuelve todo a su lugar
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", (ctx) => {
    const pasos = [
      () => mecer(gsap, ScrollTrigger),
      () => cortes(gsap),
      () => correrBandas(gsap),
      () => titulos(gsap, SplitText),
      () => entradas(gsap),
      () => hornear(gsap, wipe),
      () => {
        // la luz de la vitrina prende cuando se llega a ella
        ScrollTrigger.create({ trigger: ".vit-caja", start: "top 82%", once: true, onEnter: () => document.querySelector(".vit-caja").classList.add("prendida") });
        // y el lomo se corta cuando ya se está viendo
        const tabla = document.querySelector(".tabla");
        if (tabla.getBoundingClientRect().top > innerHeight) {
          cuchillo.juntar();
          ScrollTrigger.create({ trigger: tabla, start: "top 66%", once: true, onEnter: cuchillo.cortar });
        }
        // al final, el local cierra
        gsap.fromTo(".pc-hoja", { yPercent: -92 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".pie", start: "top bottom", end: "bottom bottom", scrub: true } });
      },
    ];
    (async () => {
      for (const paso of pasos) { ctx.add(paso); await respiro(); }
      ScrollTrigger.refresh();
    })();
  });

  // Cambiar de pestaña o abrir una receta mueve todo lo de abajo
  let reloj;
  new ResizeObserver(() => { clearTimeout(reloj); reloj = setTimeout(() => ScrollTrigger.refresh(), 180); }).observe(document.getElementById("contenido"));
}
