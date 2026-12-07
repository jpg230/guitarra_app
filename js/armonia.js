// Acordes: leer nombres, transponer, buscar digitaciones, simplificar y sugerir cejilla. Funciones puras.
import { AFINACION } from './musica.js';

const RAICES_ES = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };
const RAICES_US = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Intervalos de cada tipo de acorde, en semitonos desde la fundamental. El «7» (la quinta) se puede omitir en acordes de cuatro o más notas.
export const CALIDADES = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 69: [0, 4, 7, 9, 2],
  7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], mmaj7: [0, 3, 7, 11],
  dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], b5: [0, 4, 6],
  '7#5': [0, 4, 8, 10], '7b5': [0, 4, 6, 10], '7b9': [0, 4, 7, 10, 1], '7#9': [0, 4, 7, 10, 3],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], '9sus4': [0, 5, 7, 10, 2],
  add9: [0, 4, 7, 2], madd9: [0, 3, 7, 2], add11: [0, 4, 7, 5],
  9: [0, 4, 7, 10, 2], m9: [0, 3, 7, 10, 2], maj9: [0, 4, 7, 11, 2], m11: [0, 3, 7, 10, 5], 13: [0, 4, 7, 10, 9],
};

// Formas de escribir cada tipo, ya sin paréntesis ni espacios. Las claves con M mayúscula se miran antes de pasar a minúsculas.
const ALIAS_EXACTO = { M: '', M7: 'maj7', '7M': 'maj7', M9: 'maj9', M6: '6', mM7: 'mmaj7', m7M: 'mmaj7', M7M: 'maj7', 'm7+': 'mmaj7' };
const ALIAS = {
  maj: '', may: '', mayor: '', min: 'm', mi: 'm', menor: 'm', '-': 'm', mmin: 'm',
  ma7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', j7: 'maj7', '7maj': 'maj7', '7+': 'maj7', '7mayor': 'maj7',
  min7: 'm7', '-7': 'm7', mi7: 'm7', min6: 'm6', '-6': 'm6', min9: 'm9', '-9': 'm9', 'm7/9': 'm9', 'm9/7': 'm9',
  'mmaj': 'mmaj7', 'm/maj7': 'mmaj7', minmaj7: 'mmaj7',
  '°': 'dim', 'º': 'dim', o: 'dim', mb5: 'dim', 'm5-': 'dim', 'm-5': 'dim', '°7': 'dim7', 'º7': 'dim7', o7: 'dim7',
  'ø': 'm7b5', 'ø7': 'm7b5', 'm7-5': 'm7b5', 'm7/5-': 'm7b5', 'm5-/7': 'm7b5', 'm7/b5': 'm7b5', min7b5: 'm7b5', '-7b5': 'm7b5',
  '+': 'aug', '5+': 'aug', '#5': 'aug', '+5': 'aug', aum: 'aug', '5-': 'b5', '-5': 'b5',
  '+7': '7#5', '7+5': '7#5', '7/5+': '7#5', '7aug': '7#5', aug7: '7#5', '7/#5': '7#5', '7-5': '7b5', '7/5-': '7b5',
  '7-9': '7b9', '7/9-': '7b9', '7/b9': '7b9', '7+9': '7#9', '7/9+': '7#9', '7/#9': '7#9', '7#11': '7', 'maj7#11': 'maj7',
  sus: 'sus4', 4: 'sus4', 2: 'sus2', '7sus': '7sus4', '4/7': '7sus4', '7/4': '7sus4', 74: '7sus4', sus47: '7sus4', '9sus': '9sus4', 11: '9sus4',
  '/9': 'add9', add2: 'add9', madd2: 'madd9', 'm/9': 'madd9', add4: 'add11', '/11': 'add11',
  '7/9': '9', 79: '9', '9/7': '9', '6/9': '69', '7/6': '13', '7/13': '13', '13/7': '13', 'maj7/9': 'maj9', no3: '5', 'm7/11': 'm11',
};

function calidadDe(sufijo) {
  const s = sufijo.replace(/[()[\]\s]/g, '').replace(/♯/g, '#').replace(/♭/g, 'b');
  if (Object.hasOwn(CALIDADES, s)) return s;
  if (Object.hasOwn(ALIAS_EXACTO, s)) return ALIAS_EXACTO[s];
  const l = s.toLowerCase();
  if (Object.hasOwn(CALIDADES, l)) return l;
  return Object.hasOwn(ALIAS, l) ? ALIAS[l] : null;
}

const mod = (n) => ((n % 12) + 12) % 12;
const RE_ES = /^(DO|RE|MI|FA|SOL|LA|SI|Do|Re|Mi|Fa|Sol|La|Si)(#|♭|b(?!5))?/;
const RE_US = /^([A-G])(#|♭|b)?/;

function leerNota(texto, re = RE_ES.test(texto) ? RE_ES : RE_US) {
  const m = re.exec(texto);
  if (!m) return null;
  const es = m[1].length > 1;
  const base = es ? RAICES_ES[m[1].toLowerCase()] : RAICES_US[m[1]];
  const alter = (m[2] || '').replace('♭', 'b');
  return { nota: mod(base + (alter === '#' ? 1 : alter === 'b' ? -1 : 0)), alter, es, largo: m[0].length };
}

/**
 * Lee un acorde en notación americana o española. Devuelve null si no lo es.
 * { raiz 0-11, calidad, bajo 0-11 o null, alter '#'|'b'|'', es }
 */
export function leerAcorde(texto) {
  const t = String(texto).trim().replace(/♯/g, '#').replace(/^[([|]+(?=[A-Z])/, '').replace(/[*,;:.|]+$/, '');
  if (!t || t.length > 16) return null;
  // «Fadd9» empieza como un Fa, pero es un F: si en español no sale nada, se prueba en americano.
  return acordeCon(t, RE_ES) || acordeCon(t, RE_US);
}

function acordeCon(t, re) {
  const r = leerNota(t, re);
  if (!r) return null;
  let resto = t.slice(r.largo);
  // Un paréntesis que se quedó sin pareja al trocear la línea: «(Am» o «G)».
  if ((resto.match(/\(/g) || []).length < (resto.match(/\)/g) || []).length) resto = resto.replace(/\)$/, '');
  let bajo = null;
  const barra = resto.lastIndexOf('/');
  if (barra >= 0) {
    const b = leerNota(resto.slice(barra + 1));
    if (b && b.largo === resto.length - barra - 1) {
      bajo = b.nota;
      resto = resto.slice(0, barra);
    }
  }
  const calidad = calidadDe(resto);
  // «Solo» o «Mío» son palabras, no acordes disminuidos.
  if (calidad === null || (r.es && /^o7?$/.test(resto))) return null;
  return { raiz: r.nota, calidad, bajo: bajo === r.nota ? null : bajo, alter: r.alter, es: r.es };
}

const US = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const US_SOST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const US_BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const ES_DE_US = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const MENORES = new Set(['m', 'm6', 'm7', 'm9', 'm11', 'madd9', 'mmaj7', 'dim', 'dim7', 'm7b5']);

export const enEspanol = (us) => ES_DE_US[us[0]] + us.slice(1).replace('#', '♯').replace('b', '♭');

function nombreDeNota(n, { alter, menor } = {}) {
  if (alter === '#') return US_SOST[n];
  if (alter === 'b') return US_BEM[n];
  return menor && n === 8 ? 'G#' : US[n];
}

export function nombreAcorde(ac, notacion = 'es') {
  const menor = MENORES.has(ac.calidad);
  const poner = (n, o) => (notacion === 'es' ? enEspanol(nombreDeNota(n, o)) : nombreDeNota(n, o));
  let bajo = '';
  if (ac.bajo !== null) {
    // El bajo se escribe como corresponde a la tercera del acorde: D/F#, no D/Gb; Cm/Eb, no Cm/D#.
    const sostenido = !menor && mod(ac.bajo - ac.raiz) === 4 && ac.alter !== 'b' && ![5, 10, 3, 8].includes(ac.raiz);
    bajo = `/${poner(ac.bajo, { alter: sostenido ? '#' : ac.alter })}`;
  }
  return poner(ac.raiz, { alter: ac.alter, menor }) + (ac.calidad === 'b5' ? '(b5)' : ac.calidad) + bajo; // «Cb5» sería un Do bemol con quinta
}

export const claveAcorde = (ac) => `${ac.raiz}|${ac.calidad}|${ac.bajo ?? ''}`;

export function transponer(ac, n) {
  if (!mod(n)) return ac;
  return { ...ac, raiz: mod(ac.raiz + n), bajo: ac.bajo === null ? null : mod(ac.bajo + n), alter: '' };
}

export function clasesDe(ac) {
  const s = new Set(CALIDADES[ac.calidad].map((i) => mod(ac.raiz + i)));
  if (ac.bajo !== null) s.add(ac.bajo);
  return s;
}

// --- Digitaciones ------------------------------------------------------------

/** Reparte los dedos de la mano izquierda. Devuelve { dedos, cejilla } o null si no hay manera cómoda. */
export function digitar(trastes) {
  const pisados = trastes.map((t, i) => ({ t, i })).filter((x) => x.t > 0);
  const dedos = [0, 0, 0, 0, 0, 0];
  if (!pisados.length) return { dedos };
  const m = Math.min(...pisados.map((x) => x.t));
  if (Math.max(...pisados.map((x) => x.t)) - m > 3) return null;
  const orden = [...pisados].sort((a, b) => a.t - b.t || a.i - b.i);
  const enM = orden.filter((x) => x.t === m);
  const primera = enM[0].i, ultima = enM.at(-1).i;
  const cabeCejilla = enM.length >= 2 && trastes.slice(primera, ultima + 1).every((t) => t >= m);

  const repartir = (lista, desde) => {
    let d = desde - 1;
    for (let k = 0; k < lista.length; k++) {
      d = Math.max(d + 1, Math.min(lista[k].t - m + 1, 4 - (lista.length - 1 - k)));
      if (d > 4) return false;
      dedos[lista[k].i] = d;
    }
    return true;
  };

  const conCejilla = pisados.length > 4 || (cabeCejilla && pisados.length === 4 && orden.some((x) => x.t > m));
  if (!conCejilla) return repartir(orden, 1) ? { dedos } : null;
  if (!cabeCejilla) return null;
  enM.forEach((x) => { dedos[x.i] = 1; });
  if (!repartir(orden.filter((x) => x.t > m), 2)) return null;
  return { dedos, cejilla: { traste: m, desde: 6 - primera, hasta: 6 - ultima, dedo: 1 } };
}

/** Cuánto cuesta pisar una digitación: de 2 (Mim) a más de 10 (cejillas completas). */
export function dificultad({ trastes, dedos, cejilla }) {
  const pisados = trastes.filter((t) => t > 0);
  if (!pisados.length) return 0;
  const usados = new Set(dedos.filter((d) => d > 0)).size;
  const min = Math.min(...pisados), max = Math.max(...pisados);
  let d = usados + (usados === 4 ? 0.8 : 0) + Math.max(0, max - min - 1) * 0.7;
  if (max - min >= 3) d += 2.2; // abrir la mano cuatro trastes cansa más que una cejilla corta
  if (cejilla) d += cejilla.desde - cejilla.hasta >= 3 ? 4 : 2;
  if (min > 3) d += (min - 3) * 0.35;
  if (!cejilla && min >= 2 && max >= 4) d += 1;
  const suenan = trastes.filter((t) => t >= 0).length;
  const primera = trastes.findIndex((t) => t >= 0);
  d += primera * 0.15 + (suenan < 4 ? 0.6 : 0);
  if (trastes.slice(primera, primera + suenan).some((t) => t < 0)) d += 2.5;
  if (min > 4 && trastes.includes(0)) d += 2; // cuerdas al aire junto a notas muy altas: suena raro en un rasgueo
  return Math.round(d * 100) / 100;
}

/** Busca digitaciones tocables de cualquier acorde, de la más fácil a la más difícil. */
export function generar(ac, cuantas = 4) {
  const clases = clasesDe(ac);
  const bajo = ac.bajo ?? ac.raiz;
  const intervalos = CALIDADES[ac.calidad];
  const obligadas = new Set(clases);
  if (intervalos.length >= 4 && intervalos.includes(7)) obligadas.delete(mod(ac.raiz + 7));
  if (intervalos.length >= 5) obligadas.delete(ac.bajo === null ? -1 : ac.raiz);
  const quinta = ac.calidad === '5' && ac.bajo === null;
  const minimo = quinta ? 3 : 4;
  const vistas = new Map();

  const probar = (trastes, flexible) => {
    const primera = trastes.findIndex((t) => t >= 0);
    if (primera < 0) return;
    let ultima = 5;
    while (trastes[ultima] < 0) ultima--;
    const suenan = trastes.filter((t) => t >= 0).length;
    if (suenan < minimo || (quinta && suenan > 4)) return;
    if (!quinta && ultima < (flexible ? 4 : 5)) return;
    const huecos = ultima - primera + 1 - suenan;
    if (huecos > (flexible ? 1 : 0)) return;
    if (mod(AFINACION[primera] + trastes[primera]) !== bajo) return;
    const suena = new Set(trastes.map((t, i) => (t < 0 ? -1 : mod(AFINACION[i] + t))));
    for (const c of obligadas) if (!suena.has(c)) return;
    const k = trastes.join(',');
    if (vistas.has(k)) return;
    const dig = digitar(trastes);
    if (!dig) return;
    const p = { trastes: [...trastes], dedos: dig.dedos, ...(dig.cejilla && { cejilla: dig.cejilla }) };
    const falta = [...clases].filter((c) => !suena.has(c)).length;
    vistas.set(k, { ...p, dificultad: dificultad(p) + falta * 0.6 });
  };

  for (const flexible of [false, true]) {
    for (let base = 1; base <= 10; base++) {
      const opciones = AFINACION.map((al, i) => {
        const o = [-1];
        if (clases.has(mod(al))) o.push(0);
        for (let t = base; t <= Math.min(12, base + 3); t++) if (clases.has(mod(al + t))) o.push(t);
        return i < 4 || flexible || quinta ? o : o.filter((t) => t >= 0);
      });
      const trastes = [];
      (function rec(i) {
        if (i === 6) return probar(trastes, flexible);
        for (const t of opciones[i]) { trastes[i] = t; rec(i + 1); }
      })(0);
    }
    if (vistas.size) break;
  }

  // Las más fáciles, pero de sitios distintos del mástil: no cinco variantes de lo mismo.
  const elegidas = [];
  for (const p of [...vistas.values()].sort((a, b) => a.dificultad - b.dificultad)) {
    const sitio = Math.min(...p.trastes.filter((t) => t > 0), 99);
    if (elegidas.some((e) => Math.abs(e.sitio - sitio) < 2)) continue;
    elegidas.push({ ...p, sitio });
    if (elegidas.length === cuantas) break;
  }
  return elegidas.map(({ sitio, ...p }) => p);
}

// Formas que se deslizan por el mástil, como si el índice fuera la cejuela.
export const FORMAS = {
  mi: { nombre: 'Forma de Mi', cuerda: 0, calidades: { '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], sus4: [0, 2, 2, 2, 0, 0], '7sus4': [0, 2, 0, 2, 0, 0], 5: [0, 2, 2, -1, -1, -1] } },
  la: { nombre: 'Forma de La', cuerda: 1, calidades: { '': [-1, 0, 2, 2, 2, 0], m: [-1, 0, 2, 2, 1, 0], 7: [-1, 0, 2, 0, 2, 0], m7: [-1, 0, 2, 0, 1, 0], maj7: [-1, 0, 2, 1, 2, 0], sus2: [-1, 0, 2, 2, 0, 0], sus4: [-1, 0, 2, 2, 3, 0], 5: [-1, 0, 2, 2, -1, -1] } },
};

/** La forma de Mi o de La puesta en un traste: { acorde, trastes, dedos, cejilla }. */
export function conForma(forma, calidad, traste) {
  const f = FORMAS[forma];
  const trastes = f.calidades[calidad].map((t) => (t < 0 ? -1 : t + traste));
  const acorde = { raiz: mod(AFINACION[f.cuerda] + traste), calidad, bajo: null, alter: '' };
  return { acorde, trastes, ...digitar(trastes) };
}

// --- Biblioteca y búsqueda ---------------------------------------------------

/** Junta los acordes escritos a mano con los generados. `lista` son las entradas de acordes.json. */
export function crearBuscador(lista) {
  const porClave = new Map();
  for (const a of lista) {
    const leido = leerAcorde(a.americano);
    if (!leido) continue;
    const k = claveAcorde(leido);
    if (!porClave.has(k)) porClave.set(k, []);
    porClave.get(k).push({ id: a.id, trastes: a.trastes, dedos: a.dedos, ...(a.cejilla && { cejilla: a.cejilla }), dificultad: dificultad(a) });
  }
  const memoria = new Map();

  function posiciones(ac) {
    const k = claveAcorde(ac);
    if (memoria.has(k)) return memoria.get(k);
    const propias = porClave.get(k) || [];
    const ya = new Set(propias.map((p) => p.trastes.join()));
    const otras = generar(ac).filter((p) => !ya.has(p.trastes.join())).map((p) => ({ ...p, generado: true }));
    // Las escritas a mano se prefieren si empatan, pero manda la facilidad.
    const todas = [...propias, ...otras].sort((a, b) => (a.dificultad + (a.generado ? 3 : 0)) - (b.dificultad + (b.generado ? 3 : 0))).slice(0, 5);
    memoria.set(k, todas);
    return todas;
  }

  const costeDe = (ac) => posiciones(ac)[0]?.dificultad ?? 20;

  // Versión fácil equivalente: se cambia el color del acorde solo si se gana comodidad.
  const EQUIVALE = {
    '': ['maj7', '7'], m: ['m7'], 7: [], maj7: [''], 6: [''], 69: [''], add9: [''], maj9: [''], add11: [''], sus2: [''], sus4: [''], aug: [''], b5: [''],
    m7: ['m'], m6: ['m'], m9: ['m', 'm7'], m11: ['m', 'm7'], madd9: ['m'], mmaj7: ['m'],
    9: ['7'], 13: ['7'], '7sus4': ['7'], '9sus4': ['7'], '7b9': ['7'], '7#9': ['7'], '7#5': ['7'], '7b5': ['7'], m7b5: ['dim'], dim7: [], dim: [], 5: [],
  };
  const PENA = { 'maj7': 0.6, 7: 2, m7: 0.8 };
  function simplificar(ac) {
    // Los acordes abiertos de siempre ya son fáciles: no se tocan.
    const abierto = (x) => x.bajo === null && posiciones(x)[0]?.id && !posiciones(x)[0].cejilla;
    if (abierto(ac) && ['', 'm', '7'].includes(ac.calidad)) return ac;
    const opciones = [{ ac, coste: costeDe(ac) }];
    for (const bajo of ac.bajo === null ? [null] : [ac.bajo, null]) {
      for (const q of [ac.calidad, ...(EQUIVALE[ac.calidad] || [])]) {
        const x = { ...ac, calidad: q, bajo };
        const pena = (q === ac.calidad ? 0 : PENA[ac.calidad === '' || ac.calidad === 'm' ? q : ''] ?? 0.2) + (bajo !== ac.bajo ? 0.2 : 0);
        opciones.push({ ac: x, coste: costeDe(x) + pena });
      }
    }
    return opciones.reduce((a, b) => (b.coste < a.coste - 0.01 ? b : a)).ac;
  }

  /** Trastes de cejilla ordenados del que deja los acordes más fáciles al peor. `usos` = [{ acorde, veces }]. */
  function sugerirCejilla(usos, maximo = 7) {
    const total = usos.reduce((s, u) => s + u.veces, 0) || 1;
    return Array.from({ length: maximo + 1 }, (_, traste) => ({
      traste,
      coste: usos.reduce((s, u) => s + u.veces * costeDe(transponer(u.acorde, -traste)), 0) / total + traste * 0.12,
    })).sort((a, b) => a.coste - b.coste);
  }

  return { posiciones, simplificar, sugerirCejilla, costeDe };
}

/** Convierte un acorde leído y una posición en un objeto como los de acordes.json, listo para dibujar y sonar. */
export function comoAcorde(ac, pos) {
  return {
    id: pos.id || nombreAcorde(ac, 'us'), nombre: nombreAcorde(ac, 'es'), americano: nombreAcorde(ac, 'us'),
    trastes: pos.trastes, dedos: pos.dedos, ...(pos.cejilla && { cejilla: pos.cejilla }), ...(pos.generado && { generado: true }),
  };
}

/** Tono más probable de una canción: el que contiene más de sus acordes, con ventaja para el primero y el último. */
export function estimarTono(acordes) {
  if (!acordes.length) return null;
  const MAYOR = { 0: '', 2: 'm', 4: 'm', 5: '', 7: '', 9: 'm' };
  const puntos = (tonica, menor) => {
    const base = menor ? mod(tonica + 3) : tonica;
    let p = 0;
    for (const a of acordes) {
      const q = MAYOR[mod(a.raiz - base)];
      if (q === undefined) continue;
      const suMenor = MENORES.has(a.calidad);
      p += (q === 'm') === suMenor ? 1 : menor && mod(a.raiz - tonica) === 7 && !suMenor ? 1 : 0.3;
    }
    for (const a of [acordes[0], acordes.at(-1)]) if (a.raiz === tonica && MENORES.has(a.calidad) === menor) p += acordes.length * 0.12 + 0.5;
    return p;
  };
  let mejor = null;
  for (let t = 0; t < 12; t++) {
    for (const menor of [false, true]) {
      const p = puntos(t, menor);
      if (!mejor || p > mejor.p) mejor = { p, acorde: { raiz: t, calidad: menor ? 'm' : '', bajo: null, alter: '' } };
    }
  }
  return mejor.acorde;
}
