// Aviso corto del carnicero ("Listo. ¿Qué más le doy?"), con una acción opcional.
const caja = document.getElementById("aviso");
let reloj;

export function avisar(texto, accion) {
  clearTimeout(reloj);
  const p = document.createElement("p");
  p.textContent = texto;
  const hijos = [p];
  if (accion) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = accion.texto;
    b.addEventListener("click", () => { cerrar(); accion.hacer(); });
    hijos.push(b);
  }
  // dentro de un <dialog> abierto el aviso tiene que vivir en la misma capa
  const destino = document.querySelector("dialog[open]") ?? document.body;
  if (caja.parentElement !== destino) destino.append(caja);
  caja.replaceChildren(...hijos);
  caja.classList.add("visible");
  reloj = setTimeout(cerrar, accion ? 7000 : 4000);
}

export function cerrar() {
  clearTimeout(reloj);
  caja.classList.remove("visible");
}

/** Al cerrarse una hoja, el aviso que estaba adentro vuelve a la página. */
export function rescatar(hoja) {
  if (hoja.contains(caja)) document.body.append(caja);
}
