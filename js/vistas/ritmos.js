import { icono, esc, cabecera, rejilla, leyendaRitmo } from '../ui.js';
import { ritmosDeCancion } from '../musica.js';
import { practica } from './practica.js';

export function listaRitmos(cont, datos) {
  const fila = (r) => `<li><a class="fila fila-ritmo" href="#/ritmo/${r.id}"><span class="fila-texto"><b>${esc(r.nombre)}</b><small>${r.compas} tiempos</small></span>${icono('adelante')}${rejilla(r)}</a></li>`;
  cont.innerHTML = cabecera('Ritmos', { sub: 'La mano derecha: hacia dónde va en cada momento.' }) + `
    <a class="atajo" href="#/riffs">${icono('punteo')}<span><b>Punteos</b>Nota a nota, con tablatura</span></a>${leyendaRitmo(datos.ritmos)}` +
    datos.familias.map((f) => `<section><h2>${esc(f.nombre)}</h2><ul class="lista">${datos.ritmos.filter((r) => r.familia === f.id).map(fila).join('')}</ul></section>`).join('');
}

export function unRitmo(cont, datos, id) {
  const r = datos.ritmo(id);
  if (!r) return listaRitmos(cont, datos);
  const canciones = datos.canciones.filter((c) => ritmosDeCancion(c).includes(id));
  cont.innerHTML = cabecera(esc(r.nombre), { volver: '#/ritmos' }) + `<p>${esc(r.explicacion)}</p><div id="aqui"></div>${leyendaRitmo([r])}<p class="consejo">${esc(r.consejo)}</p>` +
    (canciones.length ? `<h2>Se usa en</h2><p class="etiquetas">${canciones.map((c) => `<a href="#/cancion/${c.id}">${esc(c.titulo)}</a>`).join('')}</p>` : '');
  return practica(cont.querySelector('#aqui'), datos, { compases: [r.acorde], ritmo: r, bpm: r.bpm, elegirAcorde: true });
}
