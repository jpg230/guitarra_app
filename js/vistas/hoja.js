// Dibuja hojas: letra con los acordes encima de su sílaba, y rejillas de compases.
import { esc } from '../ui.js';
import { celdasDeCompas } from '../musica.js';

// --- Letra con acordes -------------------------------------------------------

// Ancho aproximado de un texto, en em. Se queda algo corto: si hay duda, se reserva más sitio.
const ancho = (t) => [...t.replace(/\s+/g, ' ')].reduce((s, c) => s + (c === ' ' ? 0.22 : /[iíjlfrtIJ.,;:'!¡|()-]/.test(c) ? 0.26 : /[mwMWA-ZÁÉÍÓÚÑ]/.test(c) ? 0.6 : 0.48), 0);

/**
 * Un verso. Cada palabra es una pieza que no se parte, y el acorde va dentro de su palabra: al cambiar el tamaño
 * o girar el móvil, la línea se rompe entre palabras y cada acorde viaja con su sílaba.
 */
function verso(b, nombre) {
  const conAcordes = b.trozos.some((t) => t.acorde);
  const piezas = []; // { silabas: [{ acorde, cambio, texto }] } o un espacio
  let palabra = null;
  const cerrar = () => { palabra = null; };
  const enPalabra = () => {
    if (!palabra) { palabra = { silabas: [] }; piezas.push(palabra); }
    return palabra;
  };
  for (const t of b.trozos) {
    let acorde = t.acorde ? { nombre: nombre(t.acorde), cambio: t.cambio, sitio: ancho(t.texto) } : null;
    const partes = t.texto.match(/\s+|\S+/g) || [];
    if (acorde && (!partes.length || /^\s/.test(partes[0]))) {
      enPalabra().silabas.push({ acorde, texto: '' }); // acorde sin sílaba: al final de la palabra o suelto
      acorde = null;
      cerrar();
      if (!partes.length) piezas.push(' ');
    }
    for (const p of partes) {
      if (/^\s/.test(p)) { cerrar(); piezas.push(' '); continue; }
      enPalabra().silabas.push({ acorde, texto: p });
      acorde = null;
    }
  }
  // Si el nombre del acorde es más largo que su palabra, la siguiente va pegada; si no puede ser, se reserva el hueco.
  // Así, al final de una línea, el nombre no se sale de la pantalla.
  piezas.forEach((p, k) => {
    const n = p.silabas ? p.silabas.findLastIndex((s) => s.acorde) : -1;
    if (n < 0) return;
    const falta = () => p.silabas[n].acorde.nombre.length * 0.62 > p.silabas.slice(n).reduce((s, x) => s + ancho(x.texto), 0);
    while (falta() && piezas[k + 1] === ' ' && piezas[k + 2]?.silabas && !piezas[k + 2].silabas.some((s) => s.acorde)) {
      p.silabas.push({ texto: ' ' }, ...piezas[k + 2].silabas);
      piezas.splice(k + 1, 2);
    }
    if (falta()) p.silabas[n].acorde.sitio = ancho(p.silabas[n].texto);
  });
  const pintar = (s) => {
    if (!s.acorde) return esc(s.texto);
    const a = s.acorde;
    // Si lo que hay hasta el acorde siguiente es más corto que el nombre, se reserva sitio para que no se pisen.
    const necesita = a.nombre.length * 0.62 + 0.5, hay = a.sitio;
    const hueco = hay < necesita ? ` style="min-width:${(necesita - Math.max(0, a.sitio - ancho(s.texto))).toFixed(2)}em"` : '';
    const boton = a.cambio === undefined ? `<span class="ac raro">${esc(a.nombre)}</span>` : `<button type="button" class="ac" data-cambio="${a.cambio}">${esc(a.nombre)}</button>`;
    return `<span class="sil"${hueco}>${boton}${s.texto ? esc(s.texto) : '&#8203;'}</span>`;
  };
  const html = piezas.map((p) => (p === ' ' ? ' ' : p.silabas.some((s) => s.acorde) ? `<span class="pal">${p.silabas.map(pintar).join('')}</span>` : p.silabas.map(pintar).join(''))).join('');
  const soloAcordes = conAcordes && b.trozos.every((t) => !t.texto.trim());
  return `<p class="verso${conAcordes ? ' con-acordes' : ''}${soloAcordes ? ' solo-acordes' : ''}">${html}${b.veces > 1 ? ` <span class="veces">×${b.veces}</span>` : ''}</p>`;
}

/**
 * @param nombre  (acorde del texto, { texto, ac }) -> cómo se escribe
 * @param tab     (bloque, número de tablatura) -> HTML; si falta, se pinta el texto tal cual
 */
export function letraHTML(bloques, nombre, { tab } = {}) {
  let n = 0, s = 0;
  return bloques.map((b) => {
    if (b.tipo === 'seccion') return `<h2 class="hoja-seccion" data-seccion="${s++}">${esc(b.nombre)}</h2>`;
    if (b.tipo === 'verso') return verso(b, nombre);
    if (b.tipo === 'tab') return tab ? tab(b, n++) : `<pre class="tab-cruda" tabindex="0">${esc(b.filas.join('\n'))}</pre>`;
    return '<div class="hoja-hueco"></div>';
  }).join('');
}

// --- Rejilla de compases -----------------------------------------------------

const corto = (n) => n.replace(/ fácil$/, '');

/** Un compás: el nombre de cada acorde sobre el pulso en que entra, y un punto por pulso. */
export function compasHTML(c, nombre, { indice = null } = {}) {
  const celdas = celdasDeCompas(c);
  const entradas = [];
  celdas.forEach((x, n) => {
    if (x.pulso) entradas.push({ col: n * 2 + 1, ...x.pulso });
    if (x.contra) entradas.push({ col: n * 2 + 2, ...x.contra, contra: true });
  });
  if (!entradas.length || entradas[0].col > 1) entradas.unshift({ col: 1, acorde: celdas[0].acorde, modo: celdas[0].modo, sigue: true });
  const fin = c.pulsos * 2 + 1;
  const rotulos = entradas.map((e, k) => {
    const hasta = entradas[k + 1]?.col ?? fin;
    const texto = e.modo === 'corte' ? '—' : e.modo === 'mudo' ? '✕' : e.sigue ? '‿' : corto(nombre(e.acorde));
    const decir = e.modo === 'corte' ? 'silencio' : e.modo === 'mudo' ? 'golpe apagado' : e.modo === 'golpe' ? `${texto}, un golpe y dejar sonar` : texto;
    return `<b class="hc-acorde m-${e.modo}${e.contra ? ' contra' : ''}${e.sigue ? ' sigue' : ''}" style="grid-column:${e.col}/${hasta}"><span aria-hidden="true">${esc(texto)}</span><span class="oculto">${esc(decir)}</span></b>`;
  }).join('');
  const puntos = celdas.map((x, n) => `<i data-pulso="${n}" style="grid-column:${n * 2 + 1}/span 2"></i>`).join('');
  const dentro = `<span class="hc" style="--medios:${c.pulsos * 2}">${rotulos}${puntos}</span>`;
  return indice === null ? `<li>${dentro}</li>` : `<li><button type="button" data-compas="${indice}">${dentro}</button></li>`;
}

export const compasesHTML = (lista, nombre, desde = null) => `<ol class="hoja-compases">${lista.map((c, i) => compasHTML(c, nombre, { indice: desde === null ? null : desde + i })).join('')}</ol>`;

const FUERZA = (d) => (d <= 0.6 ? 'muy suave' : d < 0.85 ? 'suave' : d > 1.08 ? 'fuerte' : '');

/** Hoja de acordes de una canción incluida: cada sección una vez, con cuántas veces suena. */
export function hojaDeAcordes(cancion, montada, nombre) {
  const vistas = new Map();
  for (const t of montada.tramos) {
    if (vistas.has(t.id)) vistas.get(t.id).veces++;
    else vistas.set(t.id, { t, veces: 1 });
  }
  return [...vistas.values()].map(({ t, veces }) => {
    const s = cancion.secciones[t.id];
    const detalles = [veces > 1 ? `suena ${veces} veces` : '', t.ritmo.nombre.toLowerCase(), FUERZA(s.dinamica ?? 1)].filter(Boolean).join(' · ');
    return `<section class="hoja-bloque"><h3>${esc(s.nombre)} <small>${esc(detalles)}</small></h3>${compasesHTML(montada.compases.slice(t.desde, t.hasta + 1), nombre)}</section>`;
  }).join('');
}
