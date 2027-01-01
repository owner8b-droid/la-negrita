// La ÚNICA puerta a los datos. Cuando exista el sistema del cliente, solo cambia esta función.
export async function getCatalogo() {
  const res = await fetch("data/catalogo.json", { cache: "no-store" });
  if (!res.ok) throw new Error("catálogo no disponible");
  return res.json();
}
