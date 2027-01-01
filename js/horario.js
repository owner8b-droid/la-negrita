// Horario en vivo y bloques de retiro, siempre en hora de Costa Rica (UTC−6), sin importar dónde esté el visitante.
const DIAS = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
const NOMBRES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const ANTICIPACION = 60; // minutos mínimos entre pedir y retirar el mismo día
const BLOQUE = 30;

const FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Costa_Rica", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

/** Reloj de pared en Costa Rica: { iso: "2027-01-01", dia: 5, min: 485 } */
export function relojCR(fecha = new Date()) {
  const p = Object.fromEntries(FMT.formatToParts(fecha).map((x) => [x.type, x.value]));
  const iso = `${p.year}-${p.month}-${p.day}`;
  return { iso, dia: diaDe(iso), min: +p.hour * 60 + +p.minute };
}

// Aritmética de fechas en UTC: no depende de la zona del visitante
const diaDe = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const sumar = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const aMin = (t) => { const [h, m] = t.split(":"); return +h * 60 + +m; };
const aTexto = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** 17:30 → "5:30 p.m." */
export function fmtHora(min) {
  const h = Math.floor(min / 60);
  return `${h % 12 || 12}:${String(min % 60).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`;
}
export function fmtDia(iso) {
  const [, m, d] = iso.split("-");
  return `${NOMBRES[diaDe(iso)]} ${+d} de ${MESES[+m - 1]}`;
}

/** Horas de un día en minutos, o null si no abren (domingo o cierre especial). */
export function turno(config, iso) {
  if (config.cierres_especiales?.includes(iso)) return null;
  const h = config.horario[DIAS[diaDe(iso)]];
  return h ? { abre: aMin(h[0]), cierra: aMin(h[1]) } : null;
}

export function proximaApertura(config, r) {
  for (let i = 0; i < 15; i++) {
    const iso = sumar(r.iso, i);
    const t = turno(config, iso);
    if (!t || (i === 0 && r.min >= t.abre)) continue;
    const cuando = i === 0 ? "hoy" : i === 1 ? "mañana" : NOMBRES[diaDe(iso)];
    return { iso, dia: cuando, hora: fmtHora(t.abre) };
  }
  return null;
}

/** { abierto, corto, texto, proxima } */
export function estado(config, ahora = new Date()) {
  const r = relojCR(ahora);
  const t = turno(config, r.iso);
  if (t && r.min >= t.abre && r.min < t.cierra) {
    const faltan = t.cierra - r.min;
    return { abierto: true, corto: "Abierto", texto: `Abierto · ${faltan <= 30 ? `cierra en ${faltan} min` : `cierra a las ${fmtHora(t.cierra)}`}`, proxima: null };
  }
  const p = proximaApertura(config, r);
  return { abierto: false, corto: "Cerrado", texto: p ? `Cerrado · abre ${p.dia} ${p.hora}` : "Cerrado", proxima: p };
}

/** La tabla del horario, de lunes a domingo. Un cierre especial que cae en los próximos siete días se dice en su fila. */
export function semana(config, ahora = new Date()) {
  const r = relojCR(ahora);
  return [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const iso = sumar(r.iso, (d - r.dia + 7) % 7);
    const h = config.horario[DIAS[d]];
    const especial = h && config.cierres_especiales?.includes(iso);
    const texto = !h ? "Cerrado" : especial ? `Cerrado el ${fmtDia(iso).split(" ").slice(1).join(" ")}` : `${fmtHora(aMin(h[0]))} a ${fmtHora(aMin(h[1]))}`;
    return { dia: DIAS[d], texto, hoy: d === r.dia };
  });
}

/** Días y horas para retirar. Hoy, solo los bloques que empiezan en más de 60 minutos. */
export function bloques(config, ahora = new Date(), dias = 7) {
  const r = relojCR(ahora);
  const salida = [];
  for (let i = 0; i < dias; i++) {
    const iso = sumar(r.iso, i);
    const t = turno(config, iso);
    if (!t) continue;
    const horas = [];
    for (let m = t.abre; m <= t.cierra - BLOQUE; m += BLOQUE) {
      if (i === 0 && m - r.min <= ANTICIPACION) continue;
      horas.push({ valor: aTexto(m), texto: fmtHora(m) });
    }
    if (!horas.length) continue;
    // en la lista basta "Miércoles 6": son siete días. El mensaje lleva la fecha completa.
    const corto = `${NOMBRES[diaDe(iso)]} ${+iso.slice(8)}`;
    salida.push({ iso, texto: i === 0 ? `Hoy, ${corto}` : i === 1 ? `Mañana, ${corto}` : corto.charAt(0).toUpperCase() + corto.slice(1), largo: fmtDia(iso), horas });
  }
  return salida;
}
