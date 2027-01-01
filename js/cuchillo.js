// "Cortamos a su gusto": el mismo lomo entero, en bistec, en trocitos o molido.
const GROSOR = [
  { n: 15, dicho: "delgado", nota: "Delgado, para encebollar." },
  { n: 10, dicho: "de grosor normal", nota: "Normal, para la plancha." },
  { n: 6, dicho: "grueso", nota: "Grueso, para la parrilla." },
];
const NOTA = { entero: "Entero, para el horno.", trocitos: "En trocitos, para la olla.", molido: "Molido, para tortas y picadillo." };
// la pieza ocupa casi todo el recorte: los cortes van de 1 % a 99 %, inclinados como los hace el cuchillo
const SESGO = 2.4;

const pct = (n) => `${n.toFixed(2)}%`;
const poligono = (pts) => `polygon(${pts.map(([x, y]) => `${pct(x)} ${pct(y)}`).join(",")})`;
// pseudoaleatorio fijo: los trocitos caen siempre igual
const azar = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };

function tajadas(n) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 100 - (i ? 0 : 6);
    const b = ((i + 1) / n) * 100 + (i === n - 1 ? 6 : 0);
    const lugar = i - (n - 1) / 2;
    return { clip: [[a + SESGO, 0], [b + SESGO, 0], [b - SESGO, 100], [a - SESGO, 100]], x: lugar * (17 / n), y: 0, r: (i - (n - 1) / 2) * (9 / n) };
  });
}
function trocitos(c = 9, f = 3) {
  const salida = [];
  for (let j = 0; j < f; j++) for (let i = 0; i < c; i++) {
    const [a, b, t, l] = [(i / c) * 100, ((i + 1) / c) * 100, (j / f) * 100, ((j + 1) / f) * 100];
    const k = j * c + i;
    salida.push({
      clip: [[a, t], [b, t], [b, l], [a, l]], x: (i - (c - 1) / 2) * 2.1 + (azar(k) - 0.5) * 1.6, y: (j - (f - 1) / 2) * 7 + (azar(k + 50) - 0.5) * 7,
      r: (azar(k + 99) - 0.5) * 34, o: [(a + b) / 2, (t + l) / 2],
    });
  }
  return salida;
}

// milisegundos hasta que el cuchillo pasa por encima de cada pieza (js/fx/balanza.js)
const SALIDA = { bistec: (i, n) => 40 + (i / n) * 440, trocitos: (i) => 500 + azar(i + 7) * 90 };

export function crearCuchillo() {
  const sec = document.querySelector(".s-servicio");
  const tabla = sec.querySelector(".tabla");
  const barra = sec.querySelector("#srv-grosor");
  const zona = sec.querySelector(".srv-grosor");
  const nota = sec.querySelector(".srv-nota");
  const fx = { filo: null };
  let corte = "bistec";
  const retraso = (i, n) => Math.round(SALIDA[corte]?.(i, n) ?? 0);

  function cortar() {
    const g = GROSOR[+barra.value];
    const piezas = corte === "bistec" ? tajadas(g.n) : corte === "trocitos" ? trocitos() : [{ clip: [[-9, -9], [109, -9], [109, 109], [-9, 109]], x: 0, y: 0, r: 0 }];
    tabla.dataset.corte = corte;
    tabla.innerHTML = `<div class="tajada">${piezas.map((p, i) =>
      `<i style="clip-path:${poligono(p.clip)};--x:${pct(p.x)};--y:${pct(p.y)};--r:${p.r.toFixed(1)}deg;--d:${retraso(i, piezas.length)};transform-origin:${p.o ? `${pct(p.o[0])} ${pct(p.o[1])}` : `${pct((p.clip[0][0] + p.clip[1][0]) / 2)} 100%`}"></i>`).join("")}</div><div class="molida"></div>`;
    tabla.setAttribute("aria-label", corte === "bistec" ? `El lomo cortado en bistec ${g.dicho}` : corte === "trocitos" ? "El lomo cortado en trocitos" : corte === "molido" ? "Carne molida, en tortas" : "El lomo entero");
    zona.toggleAttribute("inert", corte !== "bistec");
    barra.style.setProperty("--avance", `${barra.value * 50}%`);
    barra.setAttribute("aria-valuetext", g.dicho);
    nota.textContent = corte === "bistec" ? g.nota : NOTA[corte];
    // un cuadro entero y luego se abre, siguiendo al cuchillo
    requestAnimationFrame(() => requestAnimationFrame(() => tabla.classList.add("abierta")));
    tabla.classList.remove("abierta");
    fx.filo?.(tabla, corte, piezas.length);
  }
  sec.addEventListener("input", (e) => {
    if (e.target.name === "demo") corte = e.target.value;
    cortar();
  });
  cortar();
  return { fx, cortar, juntar: () => tabla.classList.remove("abierta") };
}
