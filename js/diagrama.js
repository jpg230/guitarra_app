// Dibuja un acorde en SVG a partir de sus datos. Devuelve texto, sin tocar el documento.
import { trasteInicial, notasDeAcorde, nombreNota, NOMBRE_CUERDA } from './musica.js';

const X0 = 34, DX = 28, Y0 = 46, DY = 38;
export const MEDIDAS = { X0, DX, Y0, DY };
const x = (i) => X0 + i * DX;

export const DEDOS = [null, 'índice', 'corazón', 'anular', 'meñique'];

/**
 * @param o.interactivo  cada cuerda se puede tocar
 * @param o.notas        escribe debajo qué nota suena en cada cuerda
 * @param o.ini, filas   traste por el que empieza y cuántos se ven
 * @param o.encima       SVG propio en lugar de los dedos (para las transiciones)
 */
export function diagrama(acorde, { interactivo = false, notas = false, ini = trasteInicial(acorde), filas = 4, encima = null } = {}) {
  const FILAS = filas;
  const alto = Y0 + FILAS * DY + (notas ? 34 : 14);
  const fila = (t) => Y0 + (t - ini) * DY + DY / 2;
  const fin = Y0 + FILAS * DY;
  const midi = notasDeAcorde(acorde);
  const p = [];

  for (let f = 1; f <= FILAS; f++) p.push(`<line class="d-traste" x1="${x(0)}" x2="${x(5)}" y1="${Y0 + f * DY}" y2="${Y0 + f * DY}"/>`);
  for (let i = 0; i < 6; i++) p.push(`<line class="d-cuerda" data-linea="${i}" x1="${x(i)}" x2="${x(i)}" y1="${Y0}" y2="${fin}" stroke-width="${(3.2 - i * 0.4).toFixed(1)}"/>`);
  if (ini === 1) p.push(`<rect class="d-cejuela" x="${x(0) - 2}" y="${Y0 - 7}" width="${5 * DX + 4}" height="8" rx="2"/>`);
  else p.push(`<line class="d-traste" x1="${x(0)}" x2="${x(5)}" y1="${Y0}" y2="${Y0}"/><text class="d-inicial" x="${x(0) - 24}" y="${fila(ini) + 6}">${ini}</text>`);

  acorde.trastes.forEach((t, i) => {
    if (t === 0) p.push(`<circle class="d-aire" cx="${x(i)}" cy="${Y0 - 22}" r="7"/>`);
    if (t < 0) p.push(`<path class="d-muda" d="M${x(i) - 6} ${Y0 - 28}l12 12m0-12l-12 12"/>`);
  });

  if (encima !== null) return `<svg class="diagrama" viewBox="0 0 ${X0 * 2 + 5 * DX} ${alto}" aria-hidden="true">${p.join('')}${encima}</svg>`;

  const c = acorde.cejilla;
  const enCejilla = (i) => c && acorde.trastes[i] === c.traste && i >= 6 - c.desde && i <= 6 - c.hasta;
  if (c) {
    const a = x(6 - c.desde), b = x(6 - c.hasta), y = fila(c.traste);
    p.push(`<rect class="d-cejilla dedo-${c.dedo}" x="${a - 11}" y="${y - 11}" width="${b - a + 22}" height="22" rx="11"/>`);
    p.push(`<text class="d-num" x="${a}" y="${y + 6}">${c.dedo}</text>`);
  }
  acorde.trastes.forEach((t, i) => {
    if (t <= 0 || enCejilla(i)) return;
    p.push(`<circle class="d-punto dedo-${acorde.dedos[i]}" cx="${x(i)}" cy="${fila(t)}" r="13"/>`);
    p.push(`<text class="d-num" x="${x(i)}" y="${fila(t) + 6}">${acorde.dedos[i]}</text>`);
  });

  if (notas) midi.forEach((m, i) => p.push(`<text class="d-nota" x="${x(i)}" y="${fin + 24}">${m === null ? '–' : nombreNota(m)}</text>`));

  if (interactivo) {
    for (let i = 0; i < 6; i++) {
      const que = midi[i] === null ? 'no se toca' : `suena ${nombreNota(midi[i])}`;
      p.push(`<rect class="d-zona" data-cuerda="${i}" role="button" tabindex="0" aria-label="${6 - i}.ª cuerda (${NOMBRE_CUERDA[i]}): ${que}" x="${x(i) - DX / 2}" y="0" width="${DX}" height="${alto}"/>`);
    }
  }
  const rol = interactivo ? 'role="group"' : 'role="img"';
  return `<svg class="diagrama" viewBox="0 0 ${X0 * 2 + 5 * DX} ${alto}" ${rol} aria-label="Diagrama de ${acorde.nombre}: ${describir(acorde)}">${p.join('')}</svg>`;
}

function describir(a) {
  return a.trastes.map((t, i) => {
    const cuerda = `${6 - i}.ª`;
    if (t < 0) return `${cuerda} no se toca`;
    if (t === 0) return `${cuerda} al aire`;
    return `${cuerda} traste ${t} ${DEDOS[a.dedos[i]]}`;
  }).join(', ');
}
