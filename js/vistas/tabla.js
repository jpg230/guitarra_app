// Dibujos del punteo: la tablatura y el diapasón. Devuelven SVG como texto.
import { DEDOS } from '../diagrama.js';

const GAP = 17, ARRIBA = 20, IZQ = 26, MARGEN = 12;
export const ALTO_FILA = ARRIBA + GAP * 5 + 30;
const y = (c) => ARRIBA + (5 - c) * GAP; // la primera cuerda, arriba

/** Reparte los compases en filas según el ancho disponible. Cada compás: { desde, hasta, n }. */
export function repartir({ notas, pulsos, compases }, ancho) {
  const lista = compases.map((desde, n) => ({ n, desde, hasta: compases[n + 1] ?? pulsos }));
  const util = ancho - IZQ - 4;
  for (const c of lista) {
    const t = [...new Set(notas.filter((x) => x.t >= c.desde && x.t < c.hasta).map((x) => x.t)), c.hasta].sort((a, b) => a - b);
    const menor = Math.max(1 / 6, Math.min(1, ...t.slice(1).map((x, i) => x - t[i])));
    c.pide = Math.min(util, (c.hasta - c.desde) * Math.max(22 / menor, 30) + MARGEN);
  }
  const filas = [];
  for (const c of lista) {
    const f = filas.at(-1);
    if (f && f.ancho + c.pide <= util && f.compases.length < 4) { f.compases.push(c); f.ancho += c.pide; } else filas.push({ compases: [c], ancho: c.pide });
  }
  for (const f of filas) {
    const k = util / f.ancho > 1.8 && filas.length > 1 && f === filas.at(-1) ? 1.3 : util / f.ancho;
    let x = IZQ;
    for (const c of f.compases) { c.x = x; c.w = c.pide * k; x += c.w; }
    f.fin = x;
  }
  return filas;
}

/** Posición horizontal de un pulso dentro de su compás. */
export const xDe = (c, t) => c.x + MARGEN + ((t - c.desde) / (c.hasta - c.desde)) * (c.w - MARGEN);

export function filaSVG(f, notas, ancho) {
  const p = [];
  const fin = f.fin;
  for (let c = 0; c < 6; c++) p.push(`<line class="t-cuerda" x1="${IZQ}" x2="${fin}" y1="${y(c)}" y2="${y(c)}"/><text class="t-nombre" x="${IZQ - 9}" y="${y(c) + 4}">${6 - c}</text>`);
  for (const m of f.compases) {
    p.push(`<rect class="t-compas" data-compas="${m.n}" x="${m.x}" y="${ARRIBA - 8}" width="${m.w}" height="${GAP * 5 + 16}"/>`);
    p.push(`<line class="t-barra" x1="${m.x}" x2="${m.x}" y1="${y(5)}" y2="${y(0)}"/><text class="t-num" x="${m.x + 3}" y="${ARRIBA - 9}">${m.n + 1}</text>`);
  }
  p.push(`<line class="t-barra" x1="${fin}" x2="${fin}" y1="${y(5)}" y2="${y(0)}"/>`);
  const en = (t) => f.compases.find((m) => t >= m.desde - 1e-6 && t < m.hasta - 1e-6);
  notas.forEach((n, k) => {
    const m = en(n.t);
    if (!m) return;
    const x = xDe(m, n.t), yy = y(n.c);
    if (n.tec === 'h' || n.tec === 's') {
      const previa = notas.slice(0, k).findLast((q) => q.c === n.c);
      const mp = previa && en(previa.t);
      if (mp) {
        const xa = xDe(mp, previa.t) + 7, xb = x - 7;
        p.push(n.tec === 'h' ? `<path class="t-arco" d="M${xa.toFixed(1)} ${yy - 9}Q${((xa + xb) / 2).toFixed(1)} ${yy - 18} ${xb.toFixed(1)} ${yy - 9}"/>` : `<line class="t-arco" x1="${xa.toFixed(1)}" x2="${xb.toFixed(1)}" y1="${yy + (previa.tr < n.tr ? 5 : -5)}" y2="${yy + (previa.tr < n.tr ? -5 : 5)}"/>`);
      }
    }
    const texto = n.tec === 'x' ? '✕' : n.tr;
    const w = String(texto).length > 1 ? 22 : 16;
    p.push(`<g class="t-nota" data-k="${k}"><rect x="${(x - w / 2).toFixed(1)}" y="${yy - 9}" width="${w}" height="18" rx="6"/><text x="${x.toFixed(1)}" y="${yy + 5}">${texto}</text>${n.tec === 'b' ? `<path class="t-adorno" d="M${x + 9} ${yy}q7 0 7 -11m-3 3 3-4 3 4"/>` : ''}${n.tec === 'v' ? `<path class="t-adorno" d="M${x + 10} ${yy - 10}q3-4 6 0t6 0t6 0"/>` : ''}${n.tec === 'm' && (k === 0 || notas[k - 1].t !== n.t) ? `<text class="t-mute" x="${x.toFixed(1)}" y="${y(0) + 20}">m</text>` : ''}</g>`);
  });
  p.push(`<line class="t-cursor" x1="0" x2="0" y1="${ARRIBA - 10}" y2="${y(0) + 10}" hidden/>`);
  return `<svg class="t-fila" viewBox="0 0 ${ancho} ${ALTO_FILA}" width="${ancho}" height="${ALTO_FILA}" aria-hidden="true">${p.join('')}</svg>`;
}

/** Diapasón tumbado, como se ve al mirar hacia abajo con la primera cuerda arriba, igual que en la tablatura. */
export function diapason(notas) {
  const pisados = notas.filter((n) => n.tr > 0 && n.tec !== 'x').map((n) => n.tr);
  const max = Math.max(4, ...pisados), min = pisados.length ? Math.min(...pisados) : 1;
  const ini = max <= 5 ? 1 : Math.max(1, Math.min(min, max - 4));
  const n = Math.max(5, max - ini + 1);
  const X0 = 46, W = 600, dx = (W - X0 - 10) / n, dy = 24, Y0 = 18;
  const cy = (c) => Y0 + (5 - c) * dy;
  const cx = (tr) => (tr === 0 ? X0 - 24 : X0 + (tr - ini + 0.5) * dx);
  const p = [`<rect class="n-madera" x="${X0}" y="${Y0 - 10}" width="${W - X0 - 10}" height="${dy * 5 + 20}" rx="4"/>`];
  for (let t = ini; t < ini + n; t++) {
    const x = X0 + (t - ini + 1) * dx;
    p.push(`<line class="n-traste" x1="${x}" x2="${x}" y1="${Y0 - 10}" y2="${Y0 + dy * 5 + 10}"/><text class="n-num" x="${cx(t)}" y="${Y0 + dy * 5 + 30}">${t}</text>`);
    if ([3, 5, 7, 9, 15, 17].includes(t)) p.push(`<circle class="n-punto" cx="${cx(t)}" cy="${Y0 + dy * 2.5}" r="6"/>`);
    if (t === 12) p.push(`<circle class="n-punto" cx="${cx(t)}" cy="${Y0 + dy * 1.5}" r="6"/><circle class="n-punto" cx="${cx(t)}" cy="${Y0 + dy * 3.5}" r="6"/>`);
  }
  if (ini === 1) p.push(`<rect class="n-cejuela" x="${X0 - 4}" y="${Y0 - 10}" width="6" height="${dy * 5 + 20}"/>`);
  for (let c = 0; c < 6; c++) p.push(`<line class="n-cuerda" x1="${ini === 1 ? X0 : X0 - 8}" x2="${W - 10}" y1="${cy(c)}" y2="${cy(c)}" stroke-width="${(3.4 - c * 0.4).toFixed(1)}"/>`);
  return {
    svg: `<svg class="diapason" viewBox="0 0 ${W} ${Y0 + dy * 5 + 38}" aria-hidden="true">${p.join('')}<g class="n-sig"></g><g class="n-ya"></g></svg>`,
    marcas: (lista, siguiente) => lista.map((x) => {
      const a = cx(x.tr), b = cy(x.c);
      if (siguiente) return `<circle class="n-futura" cx="${a}" cy="${b}" r="11"/>`;
      if (x.tr === 0) return `<circle class="n-aire" cx="${a}" cy="${b}" r="10"/>`;
      return `<circle class="d-punto dedo-${x.dedo || 1}" cx="${a}" cy="${b}" r="12"/><text class="d-num" x="${a}" y="${b + 6}">${x.tec === 'x' ? '✕' : x.dedo}</text>`;
    }).join(''),
  };
}

const ORD = (c) => `${6 - c}.ª cuerda`;
export function decirNotas(lista) {
  return lista.map((n) => (n.tec === 'x' ? `${ORD(n.c)} apagada` : n.tr === 0 ? `${ORD(n.c)} al aire` : `${DEDOS[n.dedo]} en el traste ${n.tr}, ${ORD(n.c)}`)).join(' y ');
}
