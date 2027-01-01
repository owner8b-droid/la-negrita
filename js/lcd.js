// Pantalla de la balanza: dígitos de siete segmentos en dos trazos SVG, el apagado y el encendido.
const SEG = {
  a: "1.6 .4 10.4 .4 8.6 2.4 3.4 2.4", b: "11 .9 11 9.2 10.2 9.8 9 8.8 9 2.9", c: "11 10.8 11 19.1 9 17.1 9 11.2 10.2 10.2",
  d: "1.6 19.6 10.4 19.6 8.6 17.6 3.4 17.6", e: "1 10.8 1.8 10.2 3 11.2 3 17.1 1 19.1", f: "1 .9 3 2.9 3 8.8 1.8 9.8 1 9.2", g: "2.4 10 3.6 9 8.4 9 9.6 10 8.4 11 3.6 11",
};
const DIGITO = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g", " ": "" };
const PASO = 15.4;
const NS = "http://www.w3.org/2000/svg";

const segmento = (s, x) => {
  const n = SEG[s].split(" ").map(Number);
  let d = "";
  for (let i = 0; i < n.length; i += 2) d += `${i ? "L" : "M"}${+(n[i] + x).toFixed(1)} ${n[i + 1]}`;
  return `${d}Z`;
};
const celda = (c, x) => [...(DIGITO[c] ?? "")].map((s) => segmento(s, x)).join("");

/** Prepara un <svg data-celdas="5"> y devuelve una función que pinta un texto ("1,500"). */
export function crearLcd(svg) {
  const n = +svg.dataset.celdas;
  const ancho = n * PASO + 3;
  svg.setAttribute("viewBox", `0 0 ${ancho.toFixed(1)} 21`);
  const g = document.createElementNS(NS, "g");
  g.setAttribute("transform", "translate(2 0) skewX(-5)");
  const [apagado, prendido] = ["lcd-apagado", "lcd-prendido"].map((clase) => {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("class", clase);
    g.append(p);
    return p;
  });
  apagado.setAttribute("d", Array.from({ length: n }, (_, i) => celda(8, i * PASO)).join(""));
  svg.replaceChildren(g);
  let ultimo = null;
  return (texto) => {
    if (texto === ultimo) return;
    ultimo = texto;
    let d = "";
    let i = n - 1;
    for (const c of [...texto].reverse()) {
      if (c === "." || c === ",") {
        const x = i * PASO + 12.3;
        d += `M${x} 17.7h2v2${c === "," ? "l-1.1 1.3h-.9l.5-1.3" : ""}h-${c === "," ? ".5" : "2"}Z`;
      } else if (i >= 0) d += celda(c, i-- * PASO);
    }
    prendido.setAttribute("d", d);
  };
}
