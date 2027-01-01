#!/usr/bin/env node
// Marca un producto como hay / agotado en data/catalogo.json. Es informativo: nunca bloquea el pedido.
//
//   node tools/disponible.mjs                  lista todo con su estado
//   node tools/disponible.mjs lomito off       agotado
//   node tools/disponible.mjs lomito on        hay
//
// Después: git commit -am "Disponibilidad" && git push. GitHub Pages tarda un par de minutos.
import fs from "node:fs";

const RUTA = new URL("../data/catalogo.json", import.meta.url);
const texto = fs.readFileSync(RUTA, "utf8");
const { productos, encargos } = JSON.parse(texto);
const todos = [...productos, ...encargos];
const [buscado, estado] = process.argv.slice(2);
const plano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

if (!buscado) {
  for (const p of todos) console.log(p.disponible ? "hay     " : "AGOTADO ", p.id);
  process.exit();
}
if (!["on", "off"].includes(estado)) {
  console.error("Uso: node tools/disponible.mjs <producto> on|off");
  process.exit(1);
}
const q = plano(buscado);
const exacto = todos.filter((p) => p.id === q);
const halla = exacto.length ? exacto : todos.filter((p) => plano(`${p.id} ${p.nombre}`).includes(q));
if (halla.length !== 1) {
  console.error(halla.length ? `“${buscado}” calza con varios. Use el id completo:` : `No hay ningún producto “${buscado}”. Estos son los id:`);
  for (const p of halla.length ? halla : todos) console.error("  ", p.id);
  process.exit(1);
}

// Se cambia solo esa línea: el resto del archivo queda byte por byte igual
const [p] = halla;
const desde = texto.indexOf(`"id": "${p.id}"`);
const campo = /"disponible":\s*(true|false)/g;
campo.lastIndex = desde;
const m = campo.exec(texto);
const nuevo = `${texto.slice(0, m.index)}"disponible": ${estado === "on"}${texto.slice(m.index + m[0].length)}`;
const leido = JSON.parse(nuevo);
if ([...leido.productos, ...leido.encargos].find((x) => x.id === p.id).disponible !== (estado === "on")) throw new Error("no se pudo cambiar: revise el archivo a mano");
fs.writeFileSync(RUTA, nuevo);
console.log(`${p.nombre}: ${estado === "on" ? "hay" : "agotado"}`);
