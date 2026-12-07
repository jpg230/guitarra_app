import { icono, esc, cabecera, puntos, rejilla } from '../ui.js';
import { acordesDeCancion, enlacesDe } from '../musica.js';
import { tarjetaAcorde, activarTarjetas } from './acordes.js';
import * as progreso from '../progreso.js';

const nombres = (datos, texto) => texto.split(' ').map((id) => esc(datos.acorde(id).nombre)).join(' · ');

export function listaCanciones(cont, datos) {
  cont.innerHTML = cabecera('Canciones', { sub: `${datos.canciones.length} canciones con acompañamiento. Los puntos indican la dificultad.` }) +
    datos.estilos.map((e) => `<section><h2>${esc(e.nombre)}</h2><ul class="lista">${datos.canciones.filter((c) => c.estilo === e.id).sort((a, b) => a.dificultad - b.dificultad).map((c) => `<li><a class="fila" href="#/cancion/${c.id}"><span class="fila-texto"><b>${esc(c.titulo)}</b><small>${esc(c.interprete)}</small><small class="fila-acordes">${acordesDeCancion(c).map((id) => esc(datos.acorde(id).nombre)).join(' · ')}</small></span>${puntos(c.dificultad)}${icono('adelante')}</a></li>`).join('')}</ul></section>`).join('');
}

export function unaCancion(cont, datos, id) {
  const c = datos.cancion(id);
  if (!c) return listaCanciones(cont, datos);
  const r = datos.ritmo(c.ritmo);
  const l = datos.leccion(c.leccion);
  const e = enlacesDe(c);
  const p = progreso.cancion(id);
  progreso.recordarUltimo({ ruta: `#/cancion/${id}`, titulo: c.titulo });

  cont.innerHTML = cabecera(esc(c.titulo), { volver: '#/canciones', sub: esc(c.interprete) }) + `
    <a class="boton principal enorme" href="#/tocar/${id}" id="tocar">${icono('tocar')}Tocar con acompañamiento</a>
    <dl class="ficha">
      <div><dt>Dificultad</dt><dd>${puntos(c.dificultad)}</dd></div>
      <div><dt>Tempo</dt><dd>${c.bpm} BPM</dd></div>
      <div><dt>Compás</dt><dd>${c.compas}/4</dd></div>
      <div><dt>Cejilla</dt><dd>${c.cejilla ? `traste ${c.cejilla}` : 'no hace falta'}</dd></div>
      ${p.veces ? `<div><dt>Tocada</dt><dd>${p.veces} ${p.veces === 1 ? 'vez' : 'veces'}</dd></div>` : ''}
    </dl>
    <p class="consejo">${esc(c.nota)}${progreso.leccionHecha(c.leccion) ? '' : ` Conviene haber hecho antes la <a href="#/leccion/${l.id}">lección ${datos.numeroLeccion(l.id)}: ${esc(l.titulo)}</a>.`}</p>
    <section><h2>Acordes</h2><div class="rejilla-acordes pequena">${acordesDeCancion(c).map((x) => tarjetaAcorde(datos.acorde(x))).join('')}</div></section>
    <section><h2>Rasgueo: <a href="#/ritmo/${r.id}">${esc(r.nombre)}</a></h2>${rejilla(r)}</section>
    <section><h2>Estructura</h2>
      <p class="etiquetas orden">${c.estructura.map((x) => `<span>${esc(c.secciones[x.seccion || x].nombre)}</span>`).join('')}</p>
      ${Object.values(c.secciones).map((s) => `<h3>${esc(s.nombre)}</h3><ol class="compases">${s.compases.map((x) => `<li>${nombres(datos, x)}</li>`).join('')}</ol>`).join('')}
    </section>
    ${c.tradicional ? `<section class="letra-entera"><h2>Letra</h2>${c.estructura.filter((x) => x.letra).map((x) => `<p>${x.letra.map(esc).join('<br>')}</p>`).join('')}</section>` : ''}
    <section><h2>Escúchala</h2><div class="botones"><a class="boton" href="${e.spotify}" target="_blank" rel="noopener">Buscar en Spotify</a><a class="boton" href="${e.youtube}" target="_blank" rel="noopener">Buscar en YouTube</a></div></section>`;
  activarTarjetas(cont, datos);
}
