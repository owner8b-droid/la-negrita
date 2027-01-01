// Hojas (<dialog>) para pantallas angostas. La balanza y la comanda existen una vez y se mudan de la columna a la hoja.
import { rescatar } from "./aviso.js";

export const ANCHA = matchMedia("(min-width: 1080px)");

export function crearHojas({ lado, balanza, comanda, alCerrarBalanza }) {
  const hojas = { balanza: document.getElementById("hoja-balanza"), comanda: document.getElementById("hoja-comanda") };
  const piezas = { balanza, comanda };

  function acomodar() {
    for (const k of Object.keys(hojas)) {
      const destino = ANCHA.matches ? lado : hojas[k].firstElementChild;
      if (ANCHA.matches && hojas[k].open) hojas[k].close();
      if (piezas[k].parentElement !== destino) destino.append(piezas[k]);
    }
  }
  acomodar();
  ANCHA.addEventListener("change", acomodar);

  for (const [k, d] of Object.entries(hojas)) {
    // tocar fuera de la hoja la cierra
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    d.addEventListener("close", () => { rescatar(d); if (k === "balanza") alCerrarBalanza(); });
  }

  return {
    hojas,
    abrir(k) {
      if (ANCHA.matches) return false;
      for (const d of Object.values(hojas)) if (d !== hojas[k] && d.open) d.close();
      if (!hojas[k].open) hojas[k].showModal();
      return true;
    },
    cerrar(k) { if (hojas[k].open) hojas[k].close(); },
  };
}
