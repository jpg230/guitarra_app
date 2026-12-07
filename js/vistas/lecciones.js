import { icono, esc, cabecera, leyendaDedos } from '../ui.js';
import { ilustracion } from '../ilustraciones.js';
import { tarjetaAcorde, activarTarjetas } from './acordes.js';
import { practica } from './practica.js';
import { ventanaCambio } from './cambio.js';
import * as progreso from '../progreso.js';

export function listaLecciones(cont, datos) {
  cont.innerHTML = cabecera('Lecciones', { sub: 'En orden, pero sin candados: entra en la que quieras.' }) +
    `<ol class="lista">${datos.lecciones.map((l, i) => {
      const hecha = progreso.leccionHecha(l.id);
      return `<li><a class="fila fila-leccion" href="#/leccion/${l.id}"><span class="numero${hecha ? ' hecha' : ''}">${hecha ? icono('hecho') : i + 1}</span><span class="fila-texto"><b>${esc(l.titulo)}</b><small>${esc(l.resumen)}</small></span>${icono('adelante')}</a></li>`;
    }).join('')}</ol>
    <a class="atajo" href="#/cambios">${icono('reloj')}<span><b>Un minuto de cambios</b>Tu entrenamiento diario</span></a>
    <a class="atajo" href="#/riffs">${icono('punteo')}<span><b>Punteos</b>Ejercicios, melodías, riffs y falsetas con tablatura</span></a>`;
}

export function unaLeccion(cont, datos, id) {
  const l = datos.leccion(id);
  if (!l) return listaLecciones(cont, datos);
  const n = datos.numeroLeccion(id);
  const sig = datos.lecciones[n];
  const paradas = [];
  progreso.recordarUltimo({ ruta: `#/leccion/${id}`, titulo: l.titulo });

  cont.innerHTML = cabecera(esc(l.titulo), { volver: '#/lecciones', sub: `Lección ${n} · unos ${l.minutos} minutos` }) + '<div class="leccion"></div>';
  const cuerpo = cont.querySelector('.leccion');

  for (const b of l.bloques) {
    const s = document.createElement('section');
    s.className = `bloque b-${b.tipo}`;
    const titulo = b.titulo ? `<h2>${esc(b.titulo)}</h2>` : '';
    if (b.tipo === 'texto') s.innerHTML = titulo + b.parrafos.map((p) => `<p>${esc(p)}</p>`).join('');
    if (b.tipo === 'lista') s.innerHTML = `${titulo}<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
    if (b.tipo === 'consejo') s.innerHTML = `<p>${esc(b.texto)}</p>`;
    if (b.tipo === 'ilustracion') s.innerHTML = ilustracion(b.cual);
    if (b.tipo === 'riffs') s.innerHTML = `${titulo}<ul class="lista">${b.ids.map((x) => datos.riff(x)).map((r) => `<li><a class="fila" href="#/riff/${r.id}"><span class="fila-texto"><b>${esc(r.titulo)}</b></span>${icono('adelante')}</a></li>`).join('')}</ul>`;
    if (b.tipo === 'enlace') s.innerHTML = `<a class="boton" href="${esc(b.ruta)}">${esc(b.texto)}${icono('adelante')}</a>`;
    if (b.tipo === 'acordes') {
      s.innerHTML = `${titulo}<div class="rejilla-acordes">${b.ids.map((x) => tarjetaAcorde(datos.acorde(x))).join('')}</div>${leyendaDedos()}`;
      activarTarjetas(s, datos);
    }
    if (b.tipo === 'cambios') {
      s.innerHTML = `${titulo}<div class="pares">${b.pares.map(([x, y]) => {
        const r = progreso.record(x, y);
        return `<div class="par"><a href="#/cambios/${x}/${y}"><b>${esc(datos.acorde(x).nombre)} ↔ ${esc(datos.acorde(y).nombre)}</b><small>${r ? `Récord: ${r}` : 'Un minuto, sin récord'}</small></a><button type="button" class="boton" data-ver="${x} ${y}">${icono('mano')}Ver el cambio</button></div>`;
      }).join('')}</div>`;
      s.onclick = (e) => {
        const p = e.target.closest('[data-ver]');
        if (p) ventanaCambio(...p.dataset.ver.split(' ').map(datos.acorde));
      };
    }
    if (b.tipo === 'ritmo') {
      const r = datos.ritmo(b.id);
      s.innerHTML = `<h2>${esc(r.nombre)}</h2><p>${esc(r.explicacion)}</p><p class="nota">${esc(r.consejo)}</p>`;
      paradas.push(practica(s, datos, { compases: [b.acorde || r.acorde], ritmo: r, bpm: r.bpm, elegirAcorde: true }));
    }
    if (b.tipo === 'progresion') {
      s.innerHTML = titulo;
      paradas.push(practica(s, datos, { compases: b.compases, ritmo: datos.ritmo(b.ritmo), bpm: b.bpm }));
    }
    cuerpo.append(s);
  }

  const fin = document.createElement('div');
  fin.className = 'fin-leccion';
  cuerpo.append(fin);
  const pintar = () => {
    const hecha = progreso.leccionHecha(id);
    fin.innerHTML = `<button type="button" class="boton grande${hecha ? ' logrado' : ' principal'}" id="hecho" aria-pressed="${hecha}">${icono('hecho')}${hecha ? 'Hecho' : 'Marcar como hecho'}</button>` +
      (sig ? `<a class="boton grande" href="#/leccion/${sig.id}">Siguiente: ${esc(sig.titulo)}${icono('adelante')}</a>` : `<a class="boton grande" href="#/canciones">A tocar canciones${icono('adelante')}</a>`);
    fin.querySelector('#hecho').onclick = () => { progreso.marcarLeccion(id, !hecha); pintar(); };
  };
  pintar();
  return () => paradas.forEach((f) => f());
}
