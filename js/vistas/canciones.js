import { icono, esc, cabecera, puntos, rejilla, avisar, preguntar } from '../ui.js';
import { acordesDeCancion, ritmosDeCancion, enlacesDe } from '../musica.js';
import { obraSinFicha } from '../obra.js';
import { tarjetaAcorde, activarTarjetas, ventanaAcorde } from './acordes.js';
import { hojaDeAcordes, letraHTML } from './hoja.js';
import * as progreso from '../progreso.js';
import * as biblioteca from '../biblioteca.js';

export function listaCanciones(cont, datos) {
  cont.innerHTML = cabecera('Canciones', { sub: 'Las tuyas y unas cuantas para empezar.' }) + `
    <section class="mis-canciones"><h2>Mis canciones</h2><div id="propias"><p class="nota">Abriendo tu biblioteca…</p></div>
      <div class="botones"><a class="boton principal grande" href="#/importar">${icono('mas')}Añadir una canción</a></div>
      <details class="opciones"><summary>${icono('ajustes')}Pasar la biblioteca a otro dispositivo</summary>
        <p class="nota">Guarda un fichero con todas tus canciones, sus marcas y sus enlaces, y ábrelo en el otro dispositivo. Los archivos de audio no van dentro: se vuelven a abrir allí.</p>
        <div class="botones"><button type="button" class="boton" id="exportar">${icono('guardar')}Guardar en un fichero</button><label class="boton">${icono('abrir')}Abrir un fichero<input type="file" id="importar" accept=".json,application/json" class="oculto"></label></div>
      </details>
    </section>` +
    datos.estilos.map((e) => `<section><h2>${esc(e.nombre)}</h2><ul class="lista">${datos.canciones.filter((c) => c.estilo === e.id).sort((a, b) => a.dificultad - b.dificultad).map((c) => `<li><a class="fila" href="#/cancion/${c.id}"><span class="fila-texto"><b>${esc(c.titulo)}</b><small>${esc(c.interprete)}</small><small class="fila-acordes">${acordesDeCancion(c).map((id) => esc(datos.acorde(id).nombre)).join(' · ')}</small></span>${puntos(c.dificultad)}${icono('adelante')}</a></li>`).join('')}</ul></section>`).join('');

  const caja = cont.querySelector('#propias');
  const pintar = async () => {
    const l = await biblioteca.propias();
    if (!caja.isConnected) return;
    caja.innerHTML = l.length
      ? `<ul class="lista">${l.map((f) => `<li><a class="fila" href="#/cancionero/${f.id}"><span class="fila-texto"><b>${esc(f.titulo)}</b><small>${esc(f.artista || 'Sin artista')}</small></span>${f.fuente ? `<span title="Con la canción original">${icono('disco')}<span class="oculto">Con la canción original</span></span>` : ''}${icono('adelante')}</a></li>`).join('')}</ul>`
      : '<p class="nota">Copia la letra con acordes o la tablatura de cualquier cancionero, pégala aquí y la tendrás siempre a mano, también sin conexión. Solo se guarda en este dispositivo.</p>';
    if (biblioteca.enMemoria()) caja.insertAdjacentHTML('beforeend', '<p class="consejo">Este navegador no deja guardar datos, así que lo que añadas se perderá al cerrar. Exporta la biblioteca para conservarla.</p>');
  };
  pintar();

  cont.querySelector('#exportar').onclick = async () => {
    const url = URL.createObjectURL(new Blob([await biblioteca.exportar()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `guitarra-biblioteca-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  cont.querySelector('#importar').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const r = await biblioteca.importar(await f.text());
      const p = [`${r.nuevas} ${r.nuevas === 1 ? 'nueva' : 'nuevas'}`, `${r.actualizadas} ${r.actualizadas === 1 ? 'actualizada' : 'actualizadas'}`];
      if (r.iguales) p.push(`${r.iguales} sin cambios`);
      if (r.rechazadas) p.push(`${r.rechazadas} que no he podido leer`);
      avisar(`Biblioteca abierta: ${p.join(', ')}.`, { ms: 7000 });
      pintar();
    } catch (err) {
      avisar(err.message, { ms: 7000 });
    }
  };
}

export function unaCancion(cont, datos, id) {
  const c = datos.cancion(id);
  if (!c) return listaCanciones(cont, datos);
  const obra = obraSinFicha(datos, id);
  const montada = obra.montar();
  const hay = (modo) => montada.compases.some((x) => x.ranuras.some((r) => r.modo === modo));
  const l = datos.leccion(c.leccion);
  const e = enlacesDe(c);
  const p = progreso.cancion(id);
  progreso.recordarUltimo({ ruta: `#/cancion/${id}`, titulo: c.titulo });

  cont.innerHTML = cabecera(esc(c.titulo), { volver: '#/canciones', sub: esc(c.interprete) }) + `
    <a class="boton principal enorme" href="#/tocar/${id}" id="tocar">${icono('tocar')}Tocar con acompañamiento</a>
    <a class="boton grande ancho" href="#/original/${id}" id="original">${icono('disco')}Tocar con la canción original</a>
    ${datos.riffs.filter((r) => r.cancion === id).map((r) => `<a class="boton grande ancho" href="#/riff/${r.id}">${icono('punteo')}Aprender la melodía</a>`).join('')}
    <dl class="ficha">
      <div><dt>Dificultad</dt><dd>${puntos(c.dificultad)}</dd></div>
      <div><dt>Tempo</dt><dd>${c.bpm} BPM</dd></div>
      <div><dt>Compás</dt><dd>${c.compas}/4</dd></div>
      <div><dt>Cejilla</dt><dd>${c.cejilla ? `traste ${c.cejilla}` : 'no hace falta'}</dd></div>
      ${p.veces ? `<div><dt>Tocada</dt><dd>${p.veces} ${p.veces === 1 ? 'vez' : 'veces'}</dd></div>` : ''}
    </dl>
    <p class="consejo">${esc(c.nota)}${progreso.leccionHecha(c.leccion) ? '' : ` Conviene haber hecho antes la <a href="#/leccion/${l.id}">lección ${datos.numeroLeccion(l.id)}: ${esc(l.titulo)}</a>.`}</p>
    <section><h2>Acordes</h2><div class="rejilla-acordes pequena">${acordesDeCancion(c).map((x) => tarjetaAcorde(datos.acorde(x))).join('')}</div></section>
    ${obra.hoja ? `<section><h2>Letra y acordes</h2><div class="letra-entera" id="letra">${letraHTML(obra.hoja.bloques, obra.escribir)}</div></section>` : ''}
    <section><h2>Hoja de acordes</h2><p class="nota">Cada casilla es un compás y cada punto, un pulso. El acorde está escrito donde entra.${hay('golpe') ? ' Un rombo es un solo golpe que se deja sonar.' : ''}${hay('corte') ? ' Una raya es un silencio.' : ''}${hay('mudo') ? ' Una equis es un golpe apagado.' : ''}${montada.compases.some((x) => x.ranuras[0].ligado) ? ' La curva indica que el acorde viene del compás anterior.' : ''}</p>
      <p class="etiquetas orden">${montada.tramos.map((t) => `<span>${esc(t.nombre)}</span>`).join('')}</p>
      ${hojaDeAcordes(c, montada, obra.nombre)}
    </section>
    <section><h2>La mano derecha</h2>${ritmosDeCancion(c).map((x) => datos.ritmo(x)).map((r) => `<h3><a href="#/ritmo/${r.id}">${esc(r.nombre)}</a></h3>${rejilla(r)}`).join('')}</section>
    <section><h2>Escúchala</h2><div class="botones"><a class="boton" href="${e.spotify}" target="_blank" rel="noopener">Buscar en Spotify</a><a class="boton" href="${e.youtube}" target="_blank" rel="noopener">Buscar en YouTube</a></div></section>`;
  activarTarjetas(cont, datos);
  cont.querySelector('#letra')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-cambio]');
    if (!b) return;
    const i = Number(b.dataset.cambio);
    ventanaAcorde(datos, obra.leido(montada.cambios[i].acorde), { sig: montada.cambios[i + 1] && obra.leido(montada.cambios[i + 1].acorde) });
  });
}

export async function borrarCancion(ficha) {
  if (!await preguntar(`¿Borrar «${ficha.titulo}» de este dispositivo? No se puede deshacer.`, { si: 'Borrar' })) return false;
  await biblioteca.borrar(ficha.id);
  return true;
}
