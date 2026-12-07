// Teoría musical y montaje de canciones. Funciones puras: las usan la aplicación y los tests.

export const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOMBRES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];

// Cuerdas al aire en MIDI, de la sexta (grave) a la primera (aguda).
export const AFINACION = [40, 45, 50, 55, 59, 64];
export const NOMBRE_CUERDA = ['Mi', 'La', 'Re', 'Sol', 'Si', 'Mi'];

export const frecuencia = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const midiDe = (hz) => 69 + 12 * Math.log2(hz / 440);
export const claseDe = (midi) => NOTAS[((midi % 12) + 12) % 12];
export const nombreNota = (midi) => NOMBRES[((midi % 12) + 12) % 12];

// Nota MIDI de cada cuerda del acorde, o null si esa cuerda no se toca.
export function notasDeAcorde(acorde, cejilla = 0) {
  return acorde.trastes.map((t, i) => (t < 0 ? null : AFINACION[i] + t + cejilla));
}

// Traste por el que empieza el diagrama.
export function trasteInicial(acorde) {
  const pisados = acorde.trastes.filter((t) => t > 0);
  return Math.max(0, ...pisados) <= 4 ? 1 : Math.min(...pisados);
}

// --- Compases ----------------------------------------------------------------

/**
 * Lee un compás escrito como texto y lo reparte en corcheas. Cada palabra ocupa lo mismo:
 *   "sol"            todo el compás
 *   "do re"          medio compás cada uno
 *   "sol . . re"     re entra en el cuarto pulso (el punto mantiene lo anterior)
 *   "sol . . . . . . re"   re se adelanta una corchea
 *   "mi!"            un solo golpe de toda la banda que se deja sonar
 *   "x"              corte: silencio
 *   "m"              golpe apagado: las cuerdas mueren y la batería sigue
 * Un punto al principio mantiene el acorde del compás anterior sin volver a atacarlo.
 */
export function leerCompas(texto, compas) {
  const palabras = texto.trim().split(/\s+/);
  const total = compas * 2;
  if (!palabras[0] || total % palabras.length) throw new Error(`«${texto}» no se reparte en ${compas} pulsos`);
  const cada = total / palabras.length;
  const ranuras = [];
  palabras.forEach((p, n) => {
    for (let k = 0; k < cada; k++) {
      const inicio = k === 0 && p !== '.';
      if (p === '.') ranuras.push(n === 0 && !ranuras.length ? { liga: true } : { ...ranuras.at(-1), inicio: false });
      else if (p === 'x') ranuras.push({ acorde: null, modo: 'corte', inicio });
      else if (p === 'm') ranuras.push({ acorde: ranuras.at(-1)?.acorde ?? null, modo: 'mudo', inicio });
      else if (p.endsWith('!')) ranuras.push({ acorde: p.slice(0, -1), modo: 'golpe', inicio });
      else ranuras.push({ acorde: p, modo: 'patron', inicio });
    }
  });
  return ranuras;
}

// Los acordes que aparecen en un compás escrito.
export const acordesDeCompas = (texto) => texto.trim().split(/\s+/).filter((p) => !['.', 'x', 'm'].includes(p)).map((p) => p.replace(/!$/, ''));

// Rellena los compases que empiezan ligados al anterior.
function resolver(compases) {
  let previa = null;
  for (const c of compases) {
    c.ranuras = c.ranuras.map((r, i) => (r.liga ? { acorde: previa?.acorde ?? null, modo: previa?.modo ?? 'patron', inicio: false, ligado: i === 0 || undefined } : r));
    for (const r of c.ranuras) if (r.modo === 'mudo' && !r.acorde) r.acorde = previa?.acorde ?? null;
    previa = c.ranuras.at(-1);
  }
  return compases;
}

/** Compases sueltos con el mismo ritmo, para las prácticas. */
export function compasesSueltos(textos, ritmo, percusion = null) {
  return resolver(textos.map((t, i) => ({ ranuras: leerCompas(t, ritmo.compas), pulsos: ritmo.compas, ritmo, percusion, vuelta: i, dinamica: 1 })));
}

/**
 * Convierte una canción en la lista plana de compases que toca el reproductor.
 * @param o.ritmo, o.percusion  funciones id -> datos
 * @param o.cambiar             id de acorde -> id de acorde (versiones fáciles o con cejilla)
 * @param o.forzar              ritmo que sustituye al de todas las secciones
 */
export function montarCancion(cancion, { ritmo, percusion, cambiar = (id) => id, forzar = null }) {
  const compases = [];
  const tramos = [];
  cancion.estructura.forEach((entrada, i) => {
    const id = typeof entrada === 'string' ? entrada : entrada.seccion;
    const s = cancion.secciones[id];
    if (!s) throw new Error(`${cancion.id}: no existe la sección «${id}»`);
    const desde = compases.length;
    const r = forzar || ritmo(s.ritmo || cancion.ritmo);
    const p = s.percusion === '' ? null : percusion(s.percusion || cancion.percusion || r.percusion);
    s.compases.forEach((texto, n) => {
      const ultimo = n === s.compases.length - 1;
      compases.push({
        tramo: i, texto, pulsos: cancion.compas, ritmo: r, percusion: p, vuelta: n, dinamica: s.dinamica ?? 1,
        redoble: ultimo && s.redoble !== false && i < cancion.estructura.length - 1,
        plato: n === 0 && i > 0 && Boolean(s.plato),
        ranuras: leerCompas(texto, cancion.compas).map((x) => (x.acorde ? { ...x, acorde: cambiar(x.acorde) } : x)),
      });
    });
    tramos.push({ id, nombre: entrada.nombre || s.nombre, desde, hasta: compases.length - 1, letra: entrada.letra || null, versos: entrada.versos || null, ritmo: r });
  });
  return { compases: resolver(compases), tramos };
}

const separar = (p) => ({ gesto: String(p).replace(/[!-]$/, '') || '-', acento: String(p).endsWith('!'), suave: String(p).length > 1 && String(p).endsWith('-') });

/**
 * Lo que suena en un compás, ordenado por pulso (b).
 * tipos: pulso (metrónomo), paso (pantalla), rasgueo, corte, percusion.
 */
export function eventosDeCompas(c) {
  const { ritmo, ranuras, pulsos, dinamica = 1 } = c;
  const ev = [];
  const sub = ritmo.subdivision;
  const porCompas = pulsos * sub;
  const base = ritmo.pasos.length > porCompas ? (c.vuelta % Math.round(ritmo.pasos.length / porCompas)) * porCompas : 0;
  const swing = (b) => (ritmo.swing && Math.abs((b % 1) - 0.5) < 0.01 ? b + ritmo.swing / 6 : b);
  const ranuraEn = (b) => ranuras[Math.min(ranuras.length - 1, Math.floor(b * 2 + 1e-6))];

  for (let n = 0; n < pulsos; n++) ev.push({ b: n, tipo: 'pulso', n });

  for (let k = 0; k < porCompas; k++) {
    const b = k / sub;
    const r = ranuraEn(b);
    const { gesto, acento } = separar(ritmo.pasos[(base + k) % ritmo.pasos.length]);
    ev.push({ b: swing(b), tipo: 'paso', paso: base + k, pulso: Math.floor(b + 1e-6), acorde: r.acorde });
    const entra = r.inicio && Math.abs(b * 2 - Math.round(b * 2)) < 1e-6;
    if (entra && r.modo === 'corte') ev.push({ b: swing(b), tipo: 'corte' });
    else if (entra && r.modo === 'mudo') ev.push({ b: swing(b), tipo: 'rasgueo', gesto: 'golpe', acorde: r.acorde, nivel: dinamica });
    else if (entra && r.modo === 'golpe') ev.push({ b: swing(b), tipo: 'rasgueo', gesto: 'abajo', acento: true, acorde: r.acorde, nivel: dinamica });
    else if (r.modo === 'patron' && r.acorde) {
      if (r.ligado && k === 0) continue;
      if (gesto !== '-') ev.push({ b: swing(b), tipo: 'rasgueo', gesto, acento, acorde: r.acorde, nivel: dinamica });
      // Un cambio que cae donde el patrón calla se oye igual.
      else if (entra) ev.push({ b: swing(b), tipo: 'rasgueo', gesto: b % 1 ? 'arriba' : 'abajo', acento: true, acorde: r.acorde, nivel: dinamica });
    }
  }

  const p = c.percusion;
  if (p) {
    const desde = c.redoble && p.redoble ? p.redobleDesde ?? pulsos - 2 : Infinity;
    const poner = (golpes, vale) => {
      for (const [instrumento, pasos] of Object.entries(golpes)) {
        for (const x of pasos) {
          const { gesto, acento, suave } = separar(x);
          const b = Number(gesto) / (p.subdivision || 4);
          if (b >= pulsos || !vale(b) || !['patron', 'mudo'].includes(ranuraEn(b).modo)) continue;
          ev.push({ b: swing(b), tipo: 'percusion', instrumento, nivel: (acento ? 1.2 : suave ? 0.45 : 0.85) * (0.4 + 0.6 * dinamica) });
        }
      }
    };
    poner(p.golpes, (b) => b < desde);
    if (desde < Infinity) poner(p.redoble, (b) => b >= desde);
    if (c.plato && p.plato) ev.push({ b: 0, tipo: 'percusion', instrumento: p.plato, nivel: dinamica });
    ranuras.forEach((r, i) => {
      if (r.modo === 'golpe' && r.inicio) for (const instrumento of p.golpeFinal || []) ev.push({ b: i / 2, tipo: 'percusion', instrumento, nivel: dinamica });
    });
  }
  return ev.sort((x, y) => x.b - y.b);
}

/** El acorde que suena en cada pulso de un compás ya montado, para la hoja de acordes. */
export function celdasDeCompas(c) {
  const celdas = [];
  for (let n = 0; n < c.pulsos; n++) {
    const a = c.ranuras[n * 2], b = c.ranuras[n * 2 + 1];
    const ver = (r) => (r.inicio ? { acorde: r.acorde, modo: r.modo } : null);
    celdas.push({ pulso: ver(a), contra: ver(b), acorde: a.acorde, modo: a.modo, liga: Boolean(a.ligado) });
  }
  return celdas;
}

export function acordesDeCancion(cancion) {
  const ids = new Set();
  for (const s of Object.values(cancion.secciones)) for (const c of s.compases) acordesDeCompas(c).forEach((a) => ids.add(a));
  return [...ids];
}

export function ritmosDeCancion(cancion) {
  return [...new Set([cancion.ritmo, ...Object.values(cancion.secciones).map((s) => s.ritmo || cancion.ritmo)])].filter((id) => Object.values(cancion.secciones).some((s) => (s.ritmo || cancion.ritmo) === id));
}

export function enlacesDe(cancion) {
  const artista = cancion.tradicional || !cancion.interprete ? '' : ` ${cancion.interprete}`;
  const q = `${cancion.titulo}${artista}`;
  return {
    spotify: `https://open.spotify.com/search/${encodeURIComponent(q)}`,
    youtube: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  };
}
