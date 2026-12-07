// Marcas de tiempo de una canción original. Funciones puras.
// Una marca es { t, i }: en el segundo t de la grabación suena el cambio número i de la hoja.
// t es siempre tiempo de la canción, así que cambiar la velocidad no descuadra nada.

const JUNTAS = 0.12; // dos toques más cercanos que esto son el mismo

/** Índice de la última marca que ya ha sonado, o -1. */
export function indiceEn(marcas, t) {
  let a = 0, b = marcas.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (marcas[m].t <= t) a = m + 1; else b = m;
  }
  return a - 1;
}

export function ponerMarca(marcas, t, i) {
  const r = marcas.filter((m) => Math.abs(m.t - t) >= JUNTAS);
  r.push({ t: Math.max(0, redondear(t)), i });
  return r.sort((x, y) => x.t - y.t);
}

const redondear = (t) => Math.round(t * 1000) / 1000;

/** Mueve una marca sin dejar que adelante a sus vecinas. */
export function moverMarca(marcas, k, t) {
  const min = k > 0 ? marcas[k - 1].t + 0.05 : 0;
  const max = k + 1 < marcas.length ? marcas[k + 1].t - 0.05 : Infinity;
  return marcas.map((m, n) => (n === k ? { ...m, t: redondear(Math.min(max, Math.max(min, t))) } : m));
}

export const cambiarAcorde = (marcas, k, i) => marcas.map((m, n) => (n === k ? { ...m, i } : m));
export const quitarMarca = (marcas, k) => marcas.filter((_, n) => n !== k);

/** Adelanta o retrasa todas a la vez (por ejemplo, al cambiar de vídeo). */
export function desplazarTodas(marcas, dt) {
  const tope = marcas.length ? Math.max(dt, -marcas[0].t) : 0;
  return marcas.map((m) => ({ ...m, t: redondear(m.t + tope) }));
}

/** El cambio que toca marcar después de la última marca. Al acabarse la hoja, vuelve al principio. */
export function siguienteCambio(marcas, total) {
  if (!marcas.length || !total) return 0;
  return (marcas.at(-1).i + 1) % total;
}

/** Entradas de sección a lo largo de la grabación, también cuando se repiten. */
export function seccionesEnTiempo(marcas, cambios) {
  const r = [];
  marcas.forEach((m, k) => {
    const c = cambios[m.i];
    if (!c) return;
    const previo = k > 0 ? cambios[marcas[k - 1].i] : null;
    if (!previo || previo.tramo !== c.tramo || m.i <= marcas[k - 1].i) r.push({ t: m.t, k, nombre: c.seccion || 'Principio' });
  });
  return r;
}

/** Sección anterior (-1) o siguiente (+1) al instante t. Al retroceder, primero vuelve al inicio de la actual. */
export function saltoDeSeccion(secciones, t, sentido) {
  if (sentido > 0) return secciones.find((s) => s.t > t + 0.2)?.t ?? null;
  const previas = secciones.filter((s) => s.t < t - 1.5);
  return previas.length ? previas.at(-1).t : 0;
}

/** Rellena los cambios que faltan por marcar: con los pulsos conocidos de cada acorde o, si no, al ritmo de lo ya marcado. */
export function completar(marcas, cambios, bpm, fin = Infinity) {
  if (!marcas.length) return marcas;
  const saltos = marcas.slice(1).map((m, k) => m.t - marcas[k].t).sort((a, b) => a - b);
  const medio = saltos.length ? saltos[saltos.length >> 1] : 2;
  const r = [...marcas];
  for (let i = r.at(-1).i; i + 1 < cambios.length; i++) {
    const t = r.at(-1).t + (cambios[i].pulsos ? (cambios[i].pulsos * 60) / bpm : medio);
    if (t >= fin) break;
    r.push({ t: redondear(t), i: i + 1 });
  }
  return r;
}

/**
 * Compases para el acompañamiento sintetizado siguiendo las marcas. Cada acorde dura lo mismo que en la grabación:
 * se reparte en compases enteros y, si sobra, en uno más corto.
 * @returns [{ acorde: i, marca: k, pulsos, duracion }]
 */
export function compasesDeMarcas(marcas, { bpm, compas, fin }) {
  const pulso = 60 / bpm;
  const r = [];
  marcas.forEach((m, k) => {
    const hasta = marcas[k + 1]?.t ?? Math.max(m.t + pulso * compas, Math.min(fin ?? Infinity, m.t + pulso * compas * 2));
    const dura = hasta - m.t;
    let quedan = Math.max(1, Math.round(dura / pulso));
    const cada = dura / quedan;
    while (quedan > 0) {
      const pulsos = Math.min(compas, quedan);
      r.push({ acorde: m.i, marca: k, pulsos, duracion: pulsos * cada });
      quedan -= pulsos;
    }
  });
  return r;
}

/** Bucle A-B: si t se pasa de B (o cae antes de A), devuelve adónde volver; si no, null. */
export function vueltaDeBucle({ a, b } = {}, t) {
  if (a == null || b == null || b <= a) return null;
  return t >= b || t < a - 0.3 ? a : null;
}

export const reloj = (t) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;

/** Identificador de un vídeo a partir de cualquier forma de enlace de YouTube, o null. */
export function videoDe(enlace) {
  const s = String(enlace).trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  let u;
  try { u = new URL(/^https?:/i.test(s) ? s : `https://${s}`); } catch { return null; }
  const h = u.hostname.replace(/^(?:www|m|music)\./, '');
  let id = null;
  if (h === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else id = /^\/(?:embed|shorts|live|v)\/([\w-]{11})/.exec(u.pathname)?.[1] ?? null;
  }
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}
