// Piezas de interfaz compartidas.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const TRAZOS = {
  inicio: '<path d="M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-6h4v6"/>',
  lecciones: '<path d="M12 6.5C10 5 7 4.5 3.5 4.7v13.8c3.5-.2 6.5.3 8.5 1.8 2-1.5 5-2 8.5-1.8V4.7C17 4.5 14 5 12 6.5zm0 0v13.8"/>',
  acordes: '<path d="M4 4h16M6 4v16M12 4v16M18 4v16M4 12h16M4 20h16"/><circle cx="6" cy="8" r="2" fill="currentColor"/><circle cx="12" cy="16" r="2" fill="currentColor"/>',
  ritmos: '<path d="M6 4v14m-3-3 3 3 3-3M18 20V6m-3 3 3-3 3 3"/>',
  canciones: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  afinador: '<path d="M8 3v7a4 4 0 0 0 8 0V3M12 14v7"/>',
  tocar: '<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>',
  parar: '<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/>',
  volver: '<path d="m15 5-7 7 7 7"/>',
  adelante: '<path d="m9 5 7 7-7 7"/>',
  bucle: '<path d="M4 11V9a3 3 0 0 1 3-3h12m-3-3 3 3-3 3M20 13v2a3 3 0 0 1-3 3H5m3 3-3-3 3-3"/>',
  hecho: '<path d="m4.5 12.5 5 5 10-11"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  ajustes: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  sonido: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
};
export const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n]}</svg>`;

export const GESTOS = { abajo: 'abajo', arriba: 'arriba', golpe: 'golpe apagado', mute: 'abajo apagado (palm mute)', bajo: 'cuerda grave', '-': 'la mano pasa sin tocar' };
const FLECHAS = {
  abajo: '<path d="M12 3v24M5 20l7 8 7-8"/>',
  arriba: '<path d="M12 29V5M5 12l7-8 7 8"/>',
  golpe: '<path d="M5 9l14 14M19 9L5 23"/>',
  mute: '<path d="M12 3v24M5 20l7 8 7-8" stroke-dasharray="4 3.5"/>',
  bajo: '<circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M12 12v15M7 22l5 6 5-6"/>',
  '-': '<circle cx="12" cy="16" r="1.8" fill="currentColor" stroke="none"/>',
};

export function rejilla(ritmo) {
  const celdas = ritmo.pasos.map((p, i) => {
    const gesto = p.replace('!', '');
    const pulso = i % ritmo.subdivision === 0;
    const cuenta = pulso ? i / ritmo.subdivision + 1 : 'y';
    return `<li class="paso g-${gesto === '-' ? 'nada' : gesto}${p.endsWith('!') ? ' acento' : ''}${pulso ? ' pulso' : ''}" data-paso="${i}" aria-label="${cuenta}: ${GESTOS[gesto]}${p.endsWith('!') ? ', acentuado' : ''}"><svg viewBox="0 0 24 32" aria-hidden="true">${FLECHAS[gesto]}</svg><span>${cuenta}</span></li>`;
  });
  return `<ol class="rejilla" style="--pasos:${ritmo.pasos.length}" aria-label="Rasgueo: ${esc(ritmo.nombre)}">${celdas.join('')}</ol>`;
}

export function leyendaRitmo(ritmos) {
  const usados = new Set(ritmos.flatMap((r) => r.pasos.map((p) => p.replace('!', ''))));
  return `<ul class="leyenda-ritmo">${Object.keys(GESTOS).filter((g) => usados.has(g)).map((g) => `<li><svg viewBox="0 0 24 32" aria-hidden="true">${FLECHAS[g]}</svg>${GESTOS[g]}</li>`).join('')}</ul>`;
}

export const leyendaDedos = () => `<ul class="leyenda-dedos" aria-label="Color de cada dedo">${['Índice', 'Corazón', 'Anular', 'Meñique'].map((d, i) => `<li><b class="dedo-${i + 1}">${i + 1}</b>${d}</li>`).join('')}</ul>`;

export const puntos = (n) => `<span class="dificultad" role="img" aria-label="Dificultad ${n} de 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'si' : ''}"></i>`).join('')}</span>`;

export const cabecera = (titulo, { volver, sub } = {}) => `<header class="cabecera">${volver ? `<a class="boton-icono" href="${volver}" aria-label="Volver">${icono('volver')}</a>` : ''}<div><h1>${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;

export const nombreAcorde = (a) => `<span class="nombre-acorde"><b>${esc(a.nombre)}</b> <small>${esc(a.americano)}</small></span>`;

let reloj;
export function avisar(texto, { accion, alPulsar, ms = 4000 } = {}) {
  const c = document.getElementById('aviso');
  c.innerHTML = `<span>${esc(texto)}</span>${accion ? `<button type="button">${esc(accion)}</button>` : ''}`;
  c.hidden = false;
  clearTimeout(reloj);
  if (accion) c.querySelector('button').onclick = () => { c.hidden = true; alPulsar(); };
  if (ms) reloj = setTimeout(() => { c.hidden = true; }, ms);
}
