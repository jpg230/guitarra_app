import { icono, esc, cabecera, leyendaDedos, nombreAcorde } from '../ui.js';
import { diagrama } from '../diagrama.js';
import { notasDeAcorde } from '../musica.js';
import * as audio from '../audio.js';

export function tarjetaAcorde(a) {
  return `<article class="tarjeta-acorde" data-acorde="${a.id}">
    <button type="button" class="sonar" aria-label="Escuchar ${esc(a.nombre)}">${nombreAcorde(a)}${diagrama(a)}</button>
    <a href="#/acorde/${a.id}" aria-label="Cómo se pone ${esc(a.nombre)}">Cómo se pone</a>
  </article>`;
}

export function activarTarjetas(cont, datos) {
  cont.addEventListener('click', async (e) => {
    const b = e.target.closest('.sonar');
    if (!b) return;
    await audio.despertar();
    const t = b.closest('[data-acorde]');
    audio.rasguear(datos.acorde(t.dataset.acorde), { acento: true });
    vibrar(b);
  });
}

function vibrar(el) {
  el.classList.remove('suena');
  void el.offsetWidth;
  el.classList.add('suena');
}

export function listaAcordes(cont, datos) {
  cont.innerHTML = cabecera('Acordes', { sub: 'Pulsa un acorde para oírlo.' }) + leyendaDedos() +
    datos.grupos.map((g) => `<section><h2>${esc(g.nombre)}</h2><p class="nota">${esc(g.descripcion)}</p><div class="rejilla-acordes">${datos.acordes.filter((a) => a.grupo === g.id).map(tarjetaAcorde).join('')}</div></section>`).join('');
  activarTarjetas(cont, datos);
}

export function unAcorde(cont, datos, id) {
  const a = datos.acorde(id);
  if (!a) return listaAcordes(cont, datos);
  const i = datos.acordes.indexOf(a);
  const otro = (d) => datos.acordes[(i + d + datos.acordes.length) % datos.acordes.length];
  const notas = notasDeAcorde(a);
  const canciones = datos.canciones.filter((c) => Object.values(c.secciones).some((s) => s.compases.some((x) => x.split(' ').includes(id))));
  const pareja = a.conCejilla ? datos.acorde(a.conCejilla) : datos.acordes.find((x) => x.conCejilla === id);

  cont.innerHTML = cabecera(nombreAcorde(a), { volver: '#/acordes' }) + `
    <div class="detalle-acorde">
      <div class="detalle-dibujo">
        ${diagrama(a, { interactivo: true, notas: true })}
        <p class="nota">Toca una cuerda del dibujo para oírla sola.</p>
        ${leyendaDedos()}
      </div>
      <div>
        <div class="botones">
          <button type="button" class="boton principal grande" id="rasguear">${icono('sonido')}Rasguear</button>
          <button type="button" class="boton grande" id="una">Cuerda a cuerda</button>
        </div>
        <h2>Cómo colocar la mano</h2><p>${esc(a.colocacion)}</p>
        <h2>Errores típicos</h2><ul class="errores">${a.errores.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
        ${pareja ? `<p><a class="boton" href="#/acorde/${pareja.id}">Ver ${esc(pareja.nombre)}${pareja.cejilla ? ' con cejilla' : ''}${icono('adelante')}</a></p>` : ''}
        ${canciones.length ? `<h2>Sale en</h2><p class="etiquetas">${canciones.map((c) => `<a href="#/cancion/${c.id}">${esc(c.titulo)}</a>`).join('')}</p>` : ''}
        <nav class="vecinos" aria-label="Otros acordes"><a href="#/acorde/${otro(-1).id}">${icono('volver')}${esc(otro(-1).nombre)}</a><a href="#/acorde/${otro(1).id}">${esc(otro(1).nombre)}${icono('adelante')}</a></nav>
      </div>
    </div>`;

  const dibujo = cont.querySelector('.detalle-dibujo');
  const temblar = (c) => { const l = dibujo.querySelector(`[data-linea="${c}"]`); if (l) vibrar(l); };
  const relojes = [];

  cont.querySelector('#rasguear').onclick = async () => {
    await audio.despertar();
    audio.rasguear(a, { acento: true });
    notas.forEach((m, c) => m !== null && temblar(c));
  };
  cont.querySelector('#una').onclick = async () => {
    const ctx = await audio.despertar();
    relojes.splice(0).forEach(clearTimeout);
    notas.map((m, c) => [m, c]).filter(([m]) => m !== null).forEach(([m, c], k) => {
      relojes.push(setTimeout(() => { audio.tocarCuerda(c, m, ctx.currentTime + 0.02); temblar(c); }, k * 650));
    });
  };
  const cuerda = async (z) => {
    const c = Number(z.dataset.cuerda);
    if (notas[c] === null) return;
    await audio.despertar();
    audio.tocarCuerda(c, notas[c]);
    temblar(c);
  };
  dibujo.addEventListener('click', (e) => { const z = e.target.closest('.d-zona'); if (z) cuerda(z); });
  dibujo.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.d-zona')) { e.preventDefault(); cuerda(e.target); } });
  return () => relojes.forEach(clearTimeout);
}
