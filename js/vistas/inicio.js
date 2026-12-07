import { icono, esc, puntos, preguntar } from '../ui.js';
import { roseton } from '../ilustraciones.js';
import * as progreso from '../progreso.js';

export default function inicio(cont, datos) {
  const hechas = datos.lecciones.filter((l) => progreso.leccionHecha(l.id)).length;
  const siguiente = datos.lecciones.find((l) => !progreso.leccionHecha(l.id));
  const ultimo = progreso.ultimo();
  const nuevo = !ultimo && hechas === 0;

  let destino, rotulo, titulo;
  if (ultimo) [destino, rotulo, titulo] = [ultimo.ruta, 'Seguir donde lo dejé', ultimo.titulo];
  else if (siguiente) [destino, rotulo, titulo] = [`#/leccion/${siguiente.id}`, nuevo ? 'Empezar' : 'Siguiente lección', siguiente.titulo];
  else [destino, rotulo, titulo] = ['#/canciones', 'Tocar una canción', 'Ya has hecho todas las lecciones'];

  // Canciones cuya lección recomendada ya está hecha; si no hay, las más fáciles.
  const listas = datos.canciones.filter((c) => progreso.leccionHecha(c.leccion));
  const sugeridas = [...(listas.length ? listas : datos.canciones)].sort((a, b) => a.dificultad - b.dificultad).slice(0, 3);

  cont.innerHTML = `
    <h1 class="oculto">Inicio</h1>
    <a class="portada" href="${esc(destino)}" id="seguir">
      ${roseton()}
      <span class="portada-texto"><small>${rotulo}</small><strong>${esc(titulo)}</strong><span class="portada-boton">${icono('tocar')} Vamos</span></span>
    </a>
    <section class="avance" aria-label="Tu progreso">
      <div><strong>${hechas}</strong> de ${datos.lecciones.length} lecciones</div>
      <ol class="avance-barra">${datos.lecciones.map((l, i) => `<li><a href="#/leccion/${l.id}" class="${progreso.leccionHecha(l.id) ? 'hecha' : l === siguiente ? 'toca' : ''}" aria-label="Lección ${i + 1}: ${esc(l.titulo)}${progreso.leccionHecha(l.id) ? ' (hecha)' : ''}">${i + 1}</a></li>`).join('')}</ol>
    </section>
    <div class="atajos">
      <a class="atajo" href="#/afinador">${icono('afinador')}<span><b>Afinar</b>Antes de empezar</span></a>
      <a class="atajo" href="#/cambios">${icono('reloj')}<span><b>Un minuto de cambios</b>Bate tu récord</span></a>
      <a class="atajo" href="#/riffs">${icono('punteo')}<span><b>Punteos</b>Melodías, riffs y falsetas</span></a>
      <a class="atajo" href="#/importar">${icono('mas')}<span><b>Añadir una canción</b>Pega su letra y sus acordes</span></a>
    </div>
    <section>
      <h2>${listas.length ? 'Ya puedes tocar' : 'Para ir abriendo boca'}</h2>
      <ul class="lista">${sugeridas.map((c) => `<li><a class="fila" href="#/cancion/${c.id}"><span class="fila-texto"><b>${esc(c.titulo)}</b><small>${esc(c.interprete)}</small></span>${puntos(c.dificultad)}${icono('adelante')}</a></li>`).join('')}</ul>
    </section>
    <footer class="pie"><button type="button" class="enlace" id="borrar">Borrar mi progreso</button></footer>`;

  cont.querySelector('#borrar').addEventListener('click', async () => {
    if (!await preguntar('Se borrarán las lecciones hechas y los récords de este dispositivo. Tus canciones no se tocan.', { si: 'Borrar mi progreso' })) return;
    progreso.borrarTodo();
    cont.replaceChildren();
    inicio(cont, datos);
  });
}
