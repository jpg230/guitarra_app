// Tablaturas: leer ASCII, leer la notación propia, sugerir dedos. Funciones puras.
// Una nota es { t, d, c, tr, tec, dedo }: pulso en que empieza, duración en pulsos, cuerda (0 = sexta), traste y técnica.
// tec: h ligado · s deslizamiento · b estirar · v vibrato · x apagada · m palm mute
import { AFINACION } from './musica.js';

const ORDEN_NOMBRES = { e: 5, E: 0, B: 4, b: 4, G: 3, g: 3, D: 2, d: 2, A: 1, a: 1 };

function cuerpoDe(fila) {
  const m = /^\s*((?:[eEBbGgDdAa]#?|[1-6][ªa]?|[Mm][Ii]|[Ss][Ii]|[Ss][Oo][Ll]|[Rr][Ee]|[Ll][Aa]))?\s*[|:¦║]?/.exec(fila);
  return { nombre: m[1] || '', cuerpo: fila.slice(m[0].length) };
}

/** ¿Está la tablatura escrita con la sexta arriba? Casi nunca, pero pasa. */
function alReves(filas) {
  const n = filas.map((f) => cuerpoDe(f).nombre);
  return n.length === 6 && ORDEN_NOMBRES[n[1]] === 1 && ORDEN_NOMBRES[n[4]] === 4;
}

/**
 * Lee una tablatura ASCII. Las columnas se reparten a partes iguales dentro de cada compás (entre barras);
 * sin barras, cada cuatro columnas son un pulso.
 * @returns { notas, pulsos, compases: [pulso en que empieza cada uno] }
 */
export function leerTab(filas, { compas = 4 } = {}) {
  let cuerpos = filas.map((f) => cuerpoDe(f).cuerpo.replace(/[–—]/g, '-').replace(/[¦║]/g, '|'));
  if (alReves(filas)) cuerpos = cuerpos.reverse();
  const largo = Math.max(...cuerpos.map((c) => c.length));
  cuerpos = cuerpos.map((c) => c.padEnd(largo, '-'));
  const cuerdaDe = (f) => 5 - f; // la fila 0 es la primera cuerda

  // Columnas con barra de compás: las que la tienen en casi todas las filas.
  const esBarra = (x) => cuerpos.filter((c) => c[x] === '|').length >= Math.max(2, Math.ceil(cuerpos.length * 0.6));
  const tramos = [];
  let ini = 0;
  for (let x = 0; x <= largo; x++) {
    if (x < largo && !esBarra(x)) continue;
    if (cuerpos.some((c) => /[-\dx]/i.test(c.slice(ini, x)))) tramos.push([ini, x]);
    ini = x + 1;
  }
  const hayBarras = Array.from({ length: largo }, (_, x) => x).some((x) => x > 0 && x < largo - 1 && esBarra(x)) || tramos.some(([, b]) => b < largo && esBarra(b));

  const notas = [];
  const compases = [];
  let pulso = 0;
  for (const [a, b] of tramos) {
    const ancho = b - a;
    const primeras = cuerpos.map((c) => c.slice(a, b).search(/[\dx]/i)).filter((x) => x >= 0);
    // El guion de cortesía tras la barra no cuenta.
    const margen = ancho > 4 && primeras.length && Math.min(...primeras) >= 1 && cuerpos.every((c) => !/[\dx]/i.test(c[a] || '-')) ? 1 : 0;
    const pulsos = hayBarras ? compas : Math.max(1, Math.round((ancho - margen) / 4));
    const porCol = pulsos / Math.max(1, ancho - margen);
    compases.push(pulso);
    cuerpos.forEach((cuerpo, f) => {
      const trozo = cuerpo.slice(a, b);
      for (const m of trozo.matchAll(/([hpsb/\\tT^~(]*)(\d{1,2}|[xX])([~vb]?)/g)) {
        const antes = m[1];
        // Dos cifras seguidas solo son un traste si llegan como mucho al 24.
        const cifras = /^\d{2}$/.test(m[2]) && Number(m[2]) > 24 ? [...m[2]] : [m[2]];
        cifras.forEach((v, n) => {
          const col = m.index + antes.length + n;
          const previo = /[hpsb/\\^]\(?$/.exec(trozo.slice(0, col))?.[0]?.[0];
          let tec = '';
          if (/x/i.test(v)) tec = 'x';
          else if (previo === 'h' || previo === 'p' || previo === '^') tec = 'h';
          else if (previo === 's' || previo === '/' || previo === '\\') tec = 's';
          else if (previo === 'b') return; // el número tras la b dice hasta dónde se estira: no es otra nota
          else if (/b/.test(m[3]) || trozo[col + v.length] === 'b') tec = 'b';
          else if (/[~v]/.test(m[3])) tec = 'v';
          notas.push({ t: pulso + Math.max(0, col - margen) * porCol, c: cuerdaDe(f), tr: /x/i.test(v) ? 0 : Number(v), tec });
        });
      }
    });
    pulso += pulsos;
  }
  return { notas: cerrar(notas, pulso), pulsos: pulso, compases };
}

// Ordena, redondea los tiempos y da a cada nota la duración hasta la siguiente.
function cerrar(notas, fin) {
  notas.forEach((n) => { n.t = Math.round(n.t * 48) / 48; });
  notas.sort((a, b) => a.t - b.t || a.c - b.c);
  const tiempos = [...new Set(notas.map((n) => n.t))];
  notas.forEach((n) => {
    if (n.d) return;
    const sigMisma = notas.find((m) => m.c === n.c && m.t > n.t)?.t ?? fin;
    const sig = tiempos.find((t) => t > n.t) ?? fin;
    n.d = Math.max(0.1, Math.min(sigMisma, sig + 0.25, fin) - n.t);
  });
  notas.forEach((n) => {
    if (n.tec !== 's' && n.tec !== 'h') return;
    const previa = notas.filter((m) => m.c === n.c && m.t < n.t).at(-1);
    if (!previa) n.tec = '';
    else n.desde = previa.tr;
  });
  return notas;
}

/**
 * Notación propia, compás a compás: "6/0 6/3 5/0:2 -:1 6/0+5/2:2m".
 * cuerda/traste, ':' duración en unidades (1 si falta), '+' notas a la vez, '-' silencio, '~' sigue la nota anterior y al final la técnica.
 */
export function leerNotacion(compases, { unidad = 2, compas = 4 } = {}) {
  const notas = [];
  const inicios = [];
  let t = 0, ultimas = [];
  compases.forEach((texto, n) => {
    inicios.push(t);
    const antes = t;
    for (const p of texto.trim().split(/\s+/)) {
      const m = /^([^:]+?)(?::([\d.]+))?([hsbvxm]?)$/.exec(p);
      if (!m) throw new Error(`No entiendo «${p}» en el compás ${n + 1}`);
      const d = Number(m[2] || 1) / unidad;
      if (m[1] === '~') ultimas.forEach((x) => { x.d += d; });
      else if (m[1] !== '-') {
        ultimas = [];
        for (const x of m[1].split('+')) {
          const y = /^([1-6])\/(\d{1,2})$/.exec(x);
          if (!y) throw new Error(`No entiendo «${x}» en el compás ${n + 1}`);
          ultimas.push({ t, d, c: 6 - Number(y[1]), tr: Number(y[2]), tec: m[3] || '' });
          notas.push(ultimas.at(-1));
        }
      }
      t += d;
    }
    if (Math.abs(t - antes - compas) > 0.01) throw new Error(`El compás ${n + 1} dura ${t - antes} pulsos y no ${compas}`);
    t = antes + compas;
  });
  return { notas: sugerirDedos(cerrar(notas, t)), pulsos: t, compases: inicios };
}

/**
 * Con qué dedo pisar cada nota: un dedo por traste, moviendo la mano lo menos posible.
 * Programación dinámica sobre la posición del índice.
 */
export function sugerirDedos(notas) {
  const golpes = [...Map.groupBy ? Map.groupBy(notas, (n) => n.t).values() : agrupar(notas)];
  const POS = Array.from({ length: 18 }, (_, i) => i + 1);
  let estado = POS.map((p) => ({ coste: 0, camino: null, p }));
  const pila = [];
  for (const g of golpes) {
    const pisadas = g.filter((n) => n.tr > 0);
    const nuevo = POS.map((p) => {
      const fuera = pisadas.reduce((s, n) => s + (n.tr < p ? (p - n.tr) * 6 : n.tr > p + 3 ? (n.tr - p - 3) * 4 : n.tr >= 5 ? (n.tr - p) * 0.1 : 0), 0);
      let mejor = null;
      for (const e of estado) {
        const c = e.coste + (e.p === p ? 0 : 1.2 + Math.abs(e.p - p) * 0.25) + fuera + p * 0.01;
        if (!mejor || c < mejor.coste) mejor = { coste: c, camino: e, p };
      }
      return mejor;
    });
    estado = nuevo;
    pila.push(g);
  }
  let e = estado.reduce((a, b) => (b.coste < a.coste ? b : a));
  for (const g of pila.reverse()) {
    g.forEach((n) => { n.dedo = n.tr === 0 ? 0 : Math.min(4, Math.max(1, n.tr - e.p + 1)); });
    // Dos notas a la vez en el mismo traste: dedos distintos si se puede.
    const pisadas = g.filter((n) => n.tr > 0).sort((a, b) => a.tr - b.tr || a.c - b.c);
    for (let k = 1; k < pisadas.length; k++) {
      if (pisadas[k].dedo === pisadas[k - 1].dedo && pisadas[k].dedo < 4) pisadas[k].dedo++;
    }
    e = e.camino;
  }
  return notas;
}

function agrupar(notas) {
  const m = new Map();
  for (const n of notas) m.set(n.t, [...(m.get(n.t) || []), n]);
  return m.values();
}

export const midiDeNota = (n) => AFINACION[n.c] + n.tr;

/** Velocidad del entrenador tras completar vueltas: sube un 5 % por vuelta hasta el tempo real. */
export const velocidadEntrenador = (inicio, vueltas) => Math.min(1, Math.round((inicio + vueltas * 0.05) * 100) / 100);
