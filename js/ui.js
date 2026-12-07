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
  pausa: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
  punteo: '<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2.6" fill="currentColor"/><circle cx="14" cy="18" r="2.6" fill="currentColor"/><circle cx="18" cy="12" r="2.6" fill="currentColor"/>',
  editar: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
  borrar: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  guardar: '<path d="M12 4v11m-5-5 5 5 5-5M4 20h16"/>',
  abrir: '<path d="M12 16V5M7 10l5-5 5 5M4 20h16"/>',
  escenario: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  disco: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
  mano: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-4a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-11 3.4L4 13.5c1-1.2 2.4-1 4 1"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
  sonido: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
};
export const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n]}</svg>`;

const GESTOS = {
  abajo: 'abajo', arriba: 'arriba', golpe: 'golpe apagado', mute: 'abajo apagado (palm mute)', bajo: 'cuerda grave', bajo2: 'el otro bajo',
  cuerda: 'solo esa cuerda', remate: 'remate de dedos', '-': 'la mano pasa sin tocar',
};
const FLECHAS = {
  abajo: '<path d="M12 3v24M5 20l7 8 7-8"/>',
  arriba: '<path d="M12 29V5M5 12l7-8 7 8"/>',
  golpe: '<path d="M5 9l14 14M19 9L5 23"/>',
  mute: '<path d="M12 3v24M5 20l7 8 7-8" stroke-dasharray="4 3.5"/>',
  bajo: '<circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M12 12v15M7 22l5 6 5-6"/>',
  bajo2: '<circle cx="12" cy="8" r="4"/><path d="M12 12v15M7 22l5 6 5-6"/>',
  remate: '<path d="M4 4l5 22M10 3l3 24M16 3l1 24M22 4l-1 22"/>',
  '-': '<circle cx="12" cy="16" r="1.8" fill="currentColor" stroke="none"/>',
};
const dibujo = (g) => (/^a[1-6]/.test(g) ? `<text x="12" y="23" text-anchor="middle" font-size="${g.length > 2 ? 15 : 20}" font-weight="700" fill="currentColor" stroke="none">${g.slice(1)}</text>` : FLECHAS[g]);
const decir = (g) => (/^a[1-6]/.test(g) ? `cuerda ${[...g.slice(1)].join(' y ')}` : GESTOS[g]);

// La rejilla de un ritmo. Si dura dos compases, va en dos filas.
export function rejilla(ritmo) {
  const porCompas = ritmo.compas * ritmo.subdivision;
  const celdas = ritmo.pasos.map((p, i) => {
    const gesto = p.length > 1 ? p.replace('!', '') : p;
    const pulso = i % ritmo.subdivision === 0;
    const cuenta = pulso ? ((i % porCompas) / ritmo.subdivision) + 1 : 'y';
    const clase = gesto === '-' ? 'nada' : /^a[1-6]/.test(gesto) ? 'cuerda' : gesto;
    const acento = p.length > 1 && p.endsWith('!');
    return `<li class="paso g-${clase}${acento ? ' acento' : ''}${pulso ? ' pulso' : ''}" data-paso="${i}"><svg viewBox="0 0 24 32" aria-hidden="true">${dibujo(gesto)}</svg><span aria-hidden="true">${cuenta}</span><span class="oculto">${cuenta}: ${decir(gesto)}${acento ? ', acentuado' : ''}</span></li>`;
  });
  return `<ol class="rejilla" style="--pasos:${porCompas}" aria-label="Ritmo: ${esc(ritmo.nombre)}">${celdas.join('')}</ol>`;
}

export function leyendaRitmo(ritmos) {
  const usados = new Set(ritmos.flatMap((r) => r.pasos.map((p) => (/^a[1-6]/.test(p) ? 'cuerda' : p.length > 1 ? p.replace('!', '') : p))));
  return `<ul class="leyenda-ritmo">${Object.keys(GESTOS).filter((g) => usados.has(g)).map((g) => `<li><svg viewBox="0 0 24 32" aria-hidden="true">${dibujo(g === 'cuerda' ? 'a3' : g)}</svg>${GESTOS[g]}</li>`).join('')}</ul>`;
}

export const leyendaDedos = () => `<ul class="leyenda-dedos" aria-label="Color de cada dedo">${['Índice', 'Corazón', 'Anular', 'Meñique'].map((d, i) => `<li><b class="dedo-${i + 1}">${i + 1}</b>${d}</li>`).join('')}</ul>`;

export const puntos = (n) => `<span class="dificultad" role="img" aria-label="Dificultad ${n} de 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'si' : ''}"></i>`).join('')}</span>`;

export const cabecera = (titulo, { volver, sub } = {}) => `<header class="cabecera">${volver ? `<a class="boton-icono" href="${volver}" aria-label="Volver">${icono('volver')}</a>` : ''}<div><h1>${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;

export const nombreAcorde = (a) => `<span class="nombre-acorde"><b>${esc(a.nombre)}</b> <small>${esc(a.americano)}</small></span>`;

let reloj;
let fijo = null; // aviso que espera respuesta (versión nueva): vuelve a salir cuando pasa otro pasajero
export function avisar(texto, opciones = {}) {
  const { accion, alPulsar, ms = 4000 } = opciones;
  const c = document.getElementById('aviso');
  if (!ms) fijo = [texto, opciones];
  c.innerHTML = `<span>${esc(texto)}</span>${accion ? `<button type="button">${esc(accion)}</button>` : ''}`;
  c.hidden = false;
  clearTimeout(reloj);
  if (accion) c.querySelector('button').onclick = () => { c.hidden = true; if (!ms) fijo = null; alPulsar(); };
  if (ms) reloj = setTimeout(() => { c.hidden = true; if (fijo) avisar(...fijo); }, ms);
}

/** Ventana encima de la pantalla. Devuelve el elemento; se cierra con Escape, con la equis o tocando fuera. */
export function ventana(html, { clase = '', alCerrar } = {}) {
  const d = document.createElement('dialog');
  d.className = `ventana ${clase}`;
  d.innerHTML = `<button type="button" class="boton-icono cerrar" aria-label="Cerrar">${icono('cerrar')}</button>${html}`;
  document.body.append(d);
  d.addEventListener('close', () => { d.remove(); alCerrar?.(); });
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.cerrar')) d.close(); });
  window.addEventListener('hashchange', () => d.open && d.close(), { once: true });
  d.showModal();
  return d;
}

/** Pregunta de sí o no, con los botones dichos con palabras. */
export function preguntar(texto, { si = 'Sí', no = 'Cancelar' } = {}) {
  return new Promise((listo) => {
    let r = false;
    const d = ventana(`<p class="pregunta">${esc(texto)}</p><div class="botones"><button type="button" class="boton principal grande" data-r="si">${esc(si)}</button><button type="button" class="boton grande" data-r="no">${esc(no)}</button></div>`, { alCerrar: () => listo(r) });
    d.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { r = b.dataset.r === 'si'; d.close(); }; });
  });
}

export const interruptor = (id, rotulo, puesto) => `<label class="interruptor"><input type="checkbox" id="${id}"${puesto ? ' checked' : ''}>${rotulo}</label>`;
