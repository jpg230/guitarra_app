// Entiende el texto copiado de un cancionero: acordes sobre letra, ChordPro y tablatura. Funciones puras.
import { leerAcorde, claveAcorde } from './armonia.js';

export const TIPOS = { acordes: 'Acordes', letra: 'Letra', seccion: 'Sección', tab: 'Tablatura', meta: 'Datos', ignorar: 'No mostrar' };

const PALABRAS = 'intro(?:duccion|ducción|dução)?|estrofa|verso|verse|estribillo|coro|chorus|refr[aá]n|refr[aã]o|(?:pre|post)[- ]?(?:coro|estribillo|chorus|verse|refr[aã]o)|puente|bridge|ponte|solo|instrumental|interludio|interlude|outro|final|coda|ending|rueda|punteo|riff|falseta|arpegio|parte|(?:primera|segunda|tercera|primeira|terceira) parte|hook|break|copla|dedilhado|salida|entrada|melod[ií]a|vuelta|remate';
const COLA = String.raw`(?:\s*[-–:.]?\s*(?:\d{1,2}|[ivxIVX]{1,4}|[A-D]|x\s?\d|\d\s?x|\(\s*(?:x\s?\d|\d\s?x|bis|\d)\s*\)|final|corto|instrumental|de guitarra|bis|ª|º))*`;
const RE_SECCION = new RegExp(String.raw`^[\s\[({*#=~-]*(${PALABRAS})(${COLA})[\s\])}*#=~-]*(?:[:.-]\s*(.*))?$`, 'i');
const RE_TAB = /^\s*(?:[eEBbGgDdAa]#?|[1-6][ªa]?|mi|si|sol|re|la|MI|SI|SOL|RE|LA|Mi|Si|Sol|Re|La)?\s*[|:¦║]?\s*(?=.*-{2})[-–—0-9hpbrsxXtTvVoOPML/\\~|¦║()[\]<>^.*=:+\s]+$/;
const RE_RUIDO = /^\s*(?:https?:\/\/|www\.)|lacuerda\.net|cifraclub|ultimate-?guitar|^\s*(?:difficulty|dificultad|author|autor del arreglo|submitted|enviad[oa] por|last (?:edit|update)|page \d|p[aá]gina \d|report bad tab|strumming|views?|votes?|rating|enviar correcci[oó]n)\b/i;
const ROMANOS = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };
const ORDINALES = { primer: 1, primero: 1, segundo: 2, tercer: 3, tercero: 3, cuarto: 4, quinto: 5, sexto: 6, 'séptimo': 7, septimo: 7 };
const RELLENO = /^(?:\(?x\s?\d{1,2}\)?|\(?\d{1,2}\s?x\)?|\|+:?|:?\|+|[-–—/%,~*>.…]+|n\.?\s?c\.?|\(?bis\)?|\(|\)|→|x\d)$/i;

export function normalizar(texto) {
  return String(texto).replace(/\r\n?/g, '\n').replace(/[​-‍﻿]/g, '').replace(/[   ]/g, ' ')
    .replace(/\[\/?(?:ch|tab)\]/gi, '')
    .split('\n').map((l) => {
      let s = '';
      for (const c of l) s += c === '\t' ? ' '.repeat(8 - (s.length % 8)) : c;
      return s.trimEnd();
    });
}

/** Los acordes de una línea con su columna, o null si la línea no es solo de acordes. */
export function acordesDeLinea(linea) {
  const acordes = [];
  let raros = 0, veces = 1;
  for (const m of linea.matchAll(/[^\s|]+/g)) {
    const bruto = m[0];
    const x = /^\(?x\s?(\d)\)?$|^\(?(\d)\s?x\)?$/i.exec(bruto);
    if (x) { veces = Number(x[1] || x[2]); continue; }
    if (RELLENO.test(bruto)) continue;
    const limpio = bruto.replace(/^[[(]+/, '').replace(/[\]),]+$/, (f) => (bruto.includes('(') && !bruto.startsWith('(') && f.includes(')') ? ')' : ''));
    const corrido = bruto.length - bruto.replace(/^[[(]+/, '').length;
    const ac = leerAcorde(limpio);
    if (ac) { acordes.push({ col: m.index + corrido, texto: limpio, ac }); continue; }
    // «Lam-Sol-Fa-Mi» o «C>G»: varios acordes pegados.
    const partes = [...limpio.matchAll(/[^-–>,]+/g)].map((p) => ({ col: m.index + corrido + p.index, texto: p[0], ac: leerAcorde(p[0]) }));
    if (partes.length > 1 && partes.every((p) => p.ac)) { acordes.push(...partes); continue; }
    if (/^(?:[A-G]|Do|Re|Mi|Fa|Sol|La|Si)[#b]?[\w#+°()/-]*$/.test(limpio) && /[\d#+°/]/.test(limpio) && limpio.length <= 10) {
      raros++;
      acordes.push({ col: m.index, texto: limpio, ac: null });
      continue;
    }
    return null;
  }
  const buenos = acordes.length - raros;
  if (!buenos || raros > buenos / 2) return null;
  return { acordes, veces };
}

const esTab = (l) => RE_TAB.test(l) && (l.match(/[-–—]/g) || []).length >= Math.max(4, l.trim().length * 0.35);
const esChordPro = (l) => [...l.matchAll(/\[([^\]]+)\]/g)].some((m) => leerAcorde(m[1]) || m[1].trim().split(/\s+/).every((x) => leerAcorde(x)));

function leerSeccion(l) {
  const t = l.trim();
  if (!t || t.length > 60) return null;
  const c = /^[[{(<]\s*([^\][{}()<>]{2,40}?)\s*[\]})>]\s*:?\s*(.*)$/.exec(t);
  const m = RE_SECCION.exec(t);
  if (m && (!m[3] || acordesDeLinea(m[3]) || /^\s*[[({]/.test(m[3]))) return { nombre: limpiarNombre(m[1] + m[2]), resto: m[3] || '' };
  if (c && t[0] === '[' && !leerAcorde(c[1]) && !acordesDeLinea(c[1])) {
    if (!c[2] || acordesDeLinea(c[2]) || RELLENO.test(c[2])) return { nombre: limpiarNombre(c[1]), resto: RELLENO.test(c[2]) ? '' : c[2] };
  }
  const d = /^([\p{L}\d][\p{L}\d .ºª()-]{1,28}):\s*(.*)$/u.exec(t);
  if (d && d[1].split(/\s+/).length <= 3 && (acordesDeLinea(d[2]) || (!d[2] && d[1] === d[1].toUpperCase()))) return { nombre: limpiarNombre(d[1]), resto: d[2] };
  return null;
}

function limpiarNombre(n) {
  const t = n.replace(/[\s:.-]+$/, '').replace(/\s+/g, ' ').trim();
  const s = t === t.toUpperCase() && t.length > 2 ? t.toLowerCase() : t;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function leerCejilla(l) {
  if (l.length > 70 || !/\b(?:cejilla|cejuela|capo(?:traste|tasto|daster)?)\b/i.test(l)) return null;
  if (/\b(?:sin|no)\s+(?:cejilla|capo)|(?:cejilla|capo)\s*[:=]?\s*(?:no|ninguna|none)\b/i.test(l)) return 0;
  const n = /(\d{1,2})/.exec(l);
  if (n && Number(n[1]) <= 12) return Number(n[1]);
  for (const p of l.toLowerCase().match(/[a-zé]+/g) || []) {
    if (ORDINALES[p]) return ORDINALES[p];
    if (ROMANOS[p] && p !== 'a') return ROMANOS[p];
  }
  return null;
}

function leerMeta(l, meta) {
  const t = l.trim();
  let m;
  if ((m = /^\{\s*(title|t|subtitle|st|artist|key|capo|tempo|time)\s*:\s*(.*?)\s*\}$/i.exec(t))) {
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'title' || k === 't') meta.titulo = v;
    else if (k === 'artist' || ((k === 'subtitle' || k === 'st') && !meta.artista)) meta.artista = v;
    else if (k === 'key') meta.tono = v;
    else if (k === 'capo') meta.cejilla = Number(v) || 0;
    else if (k === 'tempo') meta.bpm = Number(v) || undefined;
    else if (k === 'time' && /^\d/.test(v)) meta.compas = Number(v[0]);
    return true;
  }
  if ((m = /^(?:tono|tonalidad|tom|key)\b[^:]{0,18}:\s*(\S+)/i.exec(t)) && leerAcorde(m[1])) { meta.tono = m[1]; return true; }
  const cej = leerCejilla(t);
  if (cej !== null) { meta.cejilla = cej; return true; }
  if ((m = /^(?:afinaci[oó]n|afina[cç][aã]o|tuning)\s*:\s*(.+)$/i.exec(t))) {
    if (!/^(?:e\s*a\s*d\s*g\s*b\s*e|est[aá]ndar|standard|normal|mi\W*la\W*re\W*sol\W*si\W*mi)\b/i.test(m[1])) meta.afinacion = m[1];
    return true;
  }
  if (t.length < 40 && ((m = /\b(\d{2,3})\s*bpm\b/i.exec(t)) || (m = /^tempo\s*[:=]\s*(\d{2,3})/i.exec(t)))) { meta.bpm = Number(m[1]); return true; }
  if ((m = /^(?:comp[aá]s|time)\s*:?\s*([2-9])\s*\/\s*[48]$/i.exec(t))) { meta.compas = Number(m[1]); return true; }
  if ((m = /^(?:t[ií]tulo|canci[oó]n|title|song)\s*:\s*(.+)$/i.exec(t))) { meta.titulo = m[1]; return true; }
  if ((m = /^(?:artista|int[eé]rprete|grupo|autor|artist|band)\s*:\s*(.+)$/i.exec(t))) { meta.artista = m[1]; return true; }
  if ((m = /^(.{2,60}?)\s+(?:chords|tab|tabs|acordes|cifra)\b.*?\s(?:by|de|por)\s+(.{2,60})$/i.exec(t))) { meta.titulo ??= m[1]; meta.artista ??= m[2].replace(/\s+@.*$/, ''); return true; }
  return false;
}

// --- Construcción de los versos ----------------------------------------------

function versoDeColumnas(acordes, letra) {
  const l = letra ?? '';
  const ajustada = acordes.map((a) => {
    // Un acorde puesto justo en el hueco anterior a la palabra es de la palabra.
    const col = l[a.col] === ' ' && l[a.col + 1] && l[a.col + 1] !== ' ' ? a.col + 1 : a.col;
    return { ...a, col };
  });
  const sangria = l.trim() ? Math.min(l.length - l.trimStart().length, ajustada[0]?.col ?? 0) : 0;
  const trozos = [];
  if (ajustada[0].col > sangria && l.slice(sangria, ajustada[0].col).trim()) trozos.push({ acorde: null, texto: l.slice(sangria, ajustada[0].col) });
  ajustada.forEach((a, k) => {
    const hasta = ajustada[k + 1]?.col ?? Math.max(l.length, a.col);
    trozos.push({ acorde: { texto: a.texto, ac: a.ac }, texto: l.slice(a.col, Math.max(a.col, hasta)) });
  });
  return trozos;
}

export function versoDeChordPro(linea) {
  const trozos = [];
  let fin = 0, pendiente = null;
  const cerrar = (hasta) => {
    const texto = linea.slice(fin, hasta);
    if (pendiente || texto) trozos.push({ acorde: pendiente, texto });
  };
  for (const m of linea.matchAll(/\[([^\]]+)\]/g)) {
    const lista = m[1].trim().split(/\s+/).map((x) => ({ texto: x, ac: leerAcorde(x) }));
    if (!lista.every((x) => x.ac)) continue;
    cerrar(m.index);
    lista.slice(0, -1).forEach((x) => trozos.push({ acorde: x, texto: '' }));
    pendiente = lista.at(-1);
    fin = m.index + m[0].length;
  }
  cerrar(linea.length);
  return trozos;
}

// --- Interpretación completa -------------------------------------------------

/**
 * @param texto  lo pegado
 * @param tipos  correcciones a mano: { número de línea: tipo }
 * @returns { meta, lineas: [{ n, texto, tipo }], bloques, cambios, usos, avisos }
 */
export function interpretar(texto, tipos = {}) {
  const crudas = normalizar(texto);
  const meta = {};
  const lineas = crudas.map((l, n) => ({ n, texto: l, tipo: 'letra' }));

  for (const x of lineas) {
    const l = x.texto;
    if (!l.trim()) x.tipo = 'vacia';
    else if (esTab(l)) x.tipo = 'tab';
    else if (/^\{[^}]*\}$/.test(l.trim())) x.tipo = leerMeta(l, meta) ? 'meta' : 'directiva';
    else if (RE_RUIDO.test(l)) x.tipo = 'ignorar';
    else if (/^[^[(]*:|cejilla|cejuela|capo|bpm/i.test(l) && leerMeta(l, meta)) x.tipo = 'meta';
    else if (leerSeccion(l)) x.tipo = 'seccion';
    else if (esChordPro(l)) x.tipo = 'letra';
    else if (acordesDeLinea(l)) x.tipo = 'acordes';
    else if (leerMeta(l, meta)) x.tipo = 'meta';
  }

  // Título y artista al principio, si nadie los ha dicho: una o dos líneas sueltas antes de la música.
  const primera = lineas.findIndex((x) => ['acordes', 'seccion', 'tab'].includes(x.tipo) || (x.tipo === 'letra' && esChordPro(x.texto)));
  const cabeza = lineas.slice(0, Math.max(0, primera)).filter((x) => x.tipo === 'letra');
  if (!meta.titulo && cabeza.length && cabeza.length <= 3 && cabeza.every((x) => x.texto.trim().length <= 60)) {
    const guion = /^(.+?)\s+[-–—]\s+(.+)$/.exec(cabeza[0].texto.trim());
    if (guion) { meta.artista ??= guion[1]; meta.titulo = guion[2]; } else {
      meta.titulo = cabeza[0].texto.trim();
      if (cabeza[1]) meta.artista ??= cabeza[1].texto.trim();
    }
    cabeza.slice(0, guion ? 1 : 2).forEach((x) => { x.tipo = 'meta'; });
  }
  for (const x of lineas) if (tipos[x.n] && x.tipo !== 'vacia') x.tipo = tipos[x.n];

  const bloques = [];
  let seccion = '';
  const poner = (b) => bloques.push({ seccion, ...b });
  const ponerAcordes = (linea, n, letra) => {
    const r = acordesDeLinea(linea);
    const acordes = r ? r.acordes : [...linea.matchAll(/\S+/g)].map((m) => ({ col: m.index, texto: m[0], ac: leerAcorde(m[0]) }));
    if (acordes.length) poner({ tipo: 'verso', trozos: versoDeColumnas(acordes, letra), linea: n, veces: letra === undefined && r ? r.veces : 1 });
  };

  for (let i = 0; i < lineas.length; i++) {
    const x = lineas[i];
    if (x.tipo === 'vacia') {
      if (bloques.length && bloques.at(-1).tipo !== 'espacio') poner({ tipo: 'espacio' });
    } else if (x.tipo === 'seccion') {
      const s = leerSeccion(x.texto) || { nombre: limpiarNombre(x.texto.replace(/[[\]{}():]/g, '')), resto: '' };
      seccion = s.nombre;
      poner({ tipo: 'seccion', nombre: s.nombre, linea: x.n });
      if (s.resto.trim()) {
        if (esChordPro(s.resto)) poner({ tipo: 'verso', trozos: versoDeChordPro(s.resto), linea: x.n, veces: 1 });
        else ponerAcordes(s.resto, x.n);
      }
    } else if (x.tipo === 'directiva') {
      const d = /^\{\s*(\w+)\s*:?\s*(.*?)\s*\}$/.exec(x.texto.trim());
      const inicio = { soc: 'Estribillo', start_of_chorus: 'Estribillo', chorus: 'Estribillo', sov: 'Estrofa', start_of_verse: 'Estrofa', sob: 'Puente', start_of_bridge: 'Puente' };
      const k = d?.[1].toLowerCase();
      if (inicio[k] || k === 'comment' || k === 'c' || k === 'ci') {
        const nombre = d[2] ? limpiarNombre(d[2].replace(/^label=["']?|["']$/g, '')) : inicio[k];
        if (nombre) { seccion = nombre; poner({ tipo: 'seccion', nombre, linea: x.n }); }
      }
    } else if (x.tipo === 'acordes') {
      const sig = lineas[i + 1];
      if (sig?.tipo === 'letra' && !esChordPro(sig.texto)) { ponerAcordes(x.texto, x.n, sig.texto); i++; } else if (esChordPro(x.texto)) poner({ tipo: 'verso', trozos: versoDeChordPro(x.texto), linea: x.n, veces: 1 });
      else ponerAcordes(x.texto, x.n);
    } else if (x.tipo === 'letra') {
      poner({ tipo: 'verso', trozos: esChordPro(x.texto) ? versoDeChordPro(x.texto) : [{ acorde: null, texto: x.texto.trim() }], linea: x.n, veces: 1 });
    } else if (x.tipo === 'tab') {
      const filas = [];
      const n = x.n;
      while (lineas[i]?.tipo === 'tab') filas.push(lineas[i++].texto);
      i--;
      const trozos = filas.length % 6 === 0 ? filas.length / 6 : 1;
      for (let k = 0; k < trozos; k++) poner({ tipo: 'tab', filas: trozos > 1 ? filas.slice(k * 6, k * 6 + 6) : filas, linea: n + k * 6 });
    }
  }
  while (bloques.at(-1)?.tipo === 'espacio') bloques.pop();

  return { meta, lineas, ...contarCambios(bloques), avisos: avisosDe(bloques, meta) };
}

/** Numera cada aparición de un acorde: son los cambios que se marcan, se resaltan y se acompañan. */
export function contarCambios(bloques) {
  const cambios = [];
  const usos = new Map();
  let tramo = 0;
  bloques.forEach((b, bloque) => {
    if (b.tipo === 'seccion') tramo++;
    if (b.tipo !== 'verso') return;
    for (const t of b.trozos) {
      if (!t.acorde?.ac) continue;
      t.cambio = cambios.length;
      cambios.push({ ac: t.acorde.ac, bloque, seccion: b.seccion, tramo });
      const k = claveAcorde(t.acorde.ac);
      if (usos.has(k)) usos.get(k).veces++;
      else usos.set(k, { acorde: t.acorde.ac, veces: 1 });
    }
  });
  return { bloques, cambios, usos: [...usos.values()] };
}

function avisosDe(bloques, meta) {
  const avisos = [];
  const raros = new Set(bloques.flatMap((b) => (b.tipo === 'verso' ? b.trozos.filter((t) => t.acorde && !t.acorde.ac).map((t) => t.acorde.texto) : [])));
  if (raros.size) avisos.push(`No reconozco estos acordes: ${[...raros].join(', ')}. Se verán, pero sin diagrama ni sonido.`);
  if (meta.afinacion) avisos.push(`El texto pide otra afinación (${meta.afinacion}). Los diagramas y el sonido son para la afinación normal.`);
  if (!bloques.some((b) => b.tipo === 'verso' && b.trozos.some((t) => t.acorde)) && !bloques.some((b) => b.tipo === 'tab')) avisos.push('No he encontrado acordes ni tablatura. Comprueba que has copiado también las líneas de acordes.');
  const cojas = bloques.filter((b) => b.tipo === 'tab' && b.filas.length !== 6).length;
  if (cojas) avisos.push('Hay una tablatura que no tiene seis líneas: puede que se lea mal.');
  return avisos;
}

/** Hoja hecha con versos en ChordPro, para las canciones tradicionales incluidas. */
export function hojaDeVersos(tramos) {
  const bloques = [];
  for (const t of tramos) {
    bloques.push({ tipo: 'seccion', nombre: t.nombre, seccion: t.nombre });
    for (const v of t.versos || []) bloques.push({ tipo: 'verso', seccion: t.nombre, trozos: versoDeChordPro(v), veces: 1 });
  }
  return contarCambios(bloques);
}
