import { icono, esc, cabecera, leyendaDedos, nombreAcorde, ventana } from '../ui.js';
import { diagrama, DEDOS } from '../diagrama.js';
import { notasDeAcorde, acordesDeCancion, nombreNota } from '../musica.js';
import { leerAcorde, comoAcorde, conForma, FORMAS, claveAcorde, nombreAcorde as nombrar } from '../armonia.js';
import { ventanaCambio } from './cambio.js';
import * as audio from '../audio.js';

const rutaAcorde = (a) => `#/acorde/${encodeURIComponent(a.id)}`;
const etiqueta = (a) => (a.generado ? '<span class="generado">generado</span>' : '');

export function tarjetaAcorde(a) {
  return `<article class="tarjeta-acorde" data-acorde="${esc(a.id)}">
    <button type="button" class="sonar" aria-label="Escuchar ${esc(a.nombre)}">${nombreAcorde(a)}${etiqueta(a)}${diagrama(a)}</button>
    <a href="${rutaAcorde(a)}" aria-label="Cómo se pone ${esc(a.nombre)}">Cómo se pone</a>
  </article>`;
}

export function activarTarjetas(cont, datos) {
  cont.addEventListener('click', async (e) => {
    const b = e.target.closest('.sonar');
    if (!b) return;
    await audio.despertar();
    audio.rasguear(datos.acorde(b.closest('[data-acorde]').dataset.acorde), { acento: true });
    vibrar(b);
  });
}

function vibrar(el) {
  el.classList.remove('suena');
  void el.getBoundingClientRect();
  el.classList.add('suena');
}

export function listaAcordes(cont, datos) {
  cont.innerHTML = cabecera('Acordes', { sub: 'Pulsa un acorde para oírlo.' }) + `
    <form class="buscar-acorde" id="buscar"><label class="campo">Busca cualquier acorde<input type="text" id="cual" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Fa#m7, Bbsus4, G/B…"></label><button class="boton">Ver</button></form>
    <p class="nota" id="no-hallado" role="status"></p>
    <a class="atajo" href="#/cejillas">${icono('acordes')}<span><b>Cejillas por todo el mástil</b>Las formas de Mi y de La en cualquier traste</span></a>` + leyendaDedos() +
    datos.grupos.map((g) => `<section><h2>${esc(g.nombre)}</h2><p class="nota">${esc(g.descripcion)}</p><div class="rejilla-acordes">${datos.acordes.filter((a) => a.grupo === g.id).map(tarjetaAcorde).join('')}</div></section>`).join('');
  activarTarjetas(cont, datos);
  cont.querySelector('#buscar').onsubmit = (e) => {
    e.preventDefault();
    const t = cont.querySelector('#cual').value.trim();
    const ac = leerAcorde(t) || leerAcorde(t.charAt(0).toUpperCase() + t.slice(1));
    const a = ac && datos.acorde(nombrar(ac, 'us'));
    if (a) location.hash = rutaAcorde(a);
    else cont.querySelector('#no-hallado').textContent = t ? `No conozco «${t}». Prueba con Lam, C7, Fa#m o Bbsus4.` : '';
  };
}

// Dibujo con sonido cuerda a cuerda. Devuelve cómo pararlo.
function dibujoVivo(caja, a) {
  const notas = notasDeAcorde(a);
  const relojes = [];
  caja.innerHTML = diagrama(a, { interactivo: true, notas: true });
  const temblar = (c) => { const l = caja.querySelector(`[data-linea="${c}"]`); if (l) vibrar(l); };
  const cuerda = async (z) => {
    const c = Number(z.dataset.cuerda);
    if (notas[c] === null) return;
    await audio.despertar();
    audio.tocarCuerda(c, notas[c]);
    temblar(c);
  };
  caja.onclick = (e) => { const z = e.target.closest('.d-zona'); if (z) cuerda(z); };
  caja.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.d-zona')) { e.preventDefault(); cuerda(e.target); } };
  return {
    async rasguear() {
      await audio.despertar();
      audio.rasguear(a, { acento: true });
      notas.forEach((m, c) => m !== null && temblar(c));
    },
    async una() {
      const ctx = await audio.despertar();
      relojes.splice(0).forEach(clearTimeout);
      notas.map((m, c) => [m, c]).filter(([m]) => m !== null).forEach(([m, c], k) => {
        relojes.push(setTimeout(() => { audio.tocarCuerda(c, m, ctx.currentTime + 0.02); temblar(c); }, k * 650));
      });
    },
    parar: () => relojes.forEach(clearTimeout),
  };
}

// Colocación en palabras, para los acordes sin texto escrito.
function describirColocacion(a) {
  const p = [];
  if (a.cejilla) p.push(`${DEDOS[a.cejilla.dedo]} en cejilla de la ${a.cejilla.desde}.ª a la ${a.cejilla.hasta}.ª cuerda en el traste ${a.cejilla.traste}`);
  const orden = a.trastes.map((t, i) => ({ t, i, d: a.dedos[i] })).filter((x) => x.t > 0 && !(a.cejilla && x.d === a.cejilla.dedo)).sort((x, y) => x.d - y.d);
  for (const x of orden) p.push(`${DEDOS[x.d]} en la ${6 - x.i}.ª cuerda, traste ${x.t}`);
  const t = p.join('; ');
  const mudas = a.trastes.map((f, i) => (f < 0 ? `${6 - i}.ª` : null)).filter(Boolean);
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}.${mudas.length ? ` No toques la ${mudas.join(' ni la ')}.` : ' Suenan las seis cuerdas.'}`;
}

// Todas las posiciones de un acorde, como objetos dibujables; primero la que se está viendo.
function posicionesDe(datos, a) {
  const ac = leerAcorde(a.americano);
  const pos = ac ? datos.buscador.posiciones(ac).map((p) => ({ ...comoAcorde(ac, p), nombre: a.nombre, ...(p.id && datos.acorde(p.id)), dificultad: p.dificultad })) : [];
  const yo = a.trastes.join();
  return [{ ...a }, ...pos.filter((p) => p.trastes.join() !== yo)];
}

export function unAcorde(cont, datos, id) {
  let a;
  try { a = datos.acorde(decodeURIComponent(id)); } catch { /* dirección mal escrita */ }
  if (!a) return listaAcordes(cont, datos);
  const i = datos.acordes.findIndex((x) => x.id === a.id);
  const otro = (d) => datos.acordes[(i + d + datos.acordes.length) % datos.acordes.length];
  const canciones = datos.canciones.filter((c) => acordesDeCancion(c).includes(a.id));
  const pareja = a.conCejilla ? datos.acorde(a.conCejilla) : datos.acordes.find((x) => x.conCejilla === a.id);
  const posiciones = posicionesDe(datos, a);

  cont.innerHTML = cabecera(nombreAcorde(a), { volver: '#/acordes' }) + `
    <div class="detalle-acorde">
      <div class="detalle-dibujo">
        <div id="dibujo"></div>
        <p class="nota">Toca una cuerda del dibujo para oírla sola.</p>
        ${leyendaDedos()}
      </div>
      <div>
        <div class="botones">
          <button type="button" class="boton principal grande" id="rasguear">${icono('sonido')}Rasguear</button>
          <button type="button" class="boton grande" id="una">Cuerda a cuerda</button>
        </div>
        ${posiciones.length > 1 ? `<h2>Otras maneras de ponerlo</h2><div class="posiciones" role="group" aria-label="Posiciones">${posiciones.map((p, n) => `<button type="button" data-n="${n}" aria-pressed="${n === 0}" aria-label="Posición ${n + 1}${p.generado ? ', generada' : ''}">${diagrama(p)}${etiqueta(p)}</button>`).join('')}</div>` : ''}
        <h2>Cómo colocar la mano</h2><p id="colocacion"></p>
        <div id="errores"></div>
        ${pareja ? `<p><a class="boton" href="${rutaAcorde(pareja)}">Ver ${esc(pareja.nombre)}${pareja.cejilla ? ' con cejilla' : ''}${icono('adelante')}</a></p>` : ''}
        ${canciones.length ? `<h2>Sale en</h2><p class="etiquetas">${canciones.map((c) => `<a href="#/cancion/${c.id}">${esc(c.titulo)}</a>`).join('')}</p>` : ''}
        ${i >= 0 ? `<nav class="vecinos" aria-label="Otros acordes"><a href="${rutaAcorde(otro(-1))}">${icono('volver')}${esc(otro(-1).nombre)}</a><a href="${rutaAcorde(otro(1))}">${esc(otro(1).nombre)}${icono('adelante')}</a></nav>` : ''}
      </div>
    </div>`;
  const $ = (s) => cont.querySelector(s);
  let vivo;
  const elegir = (n) => {
    const p = posiciones[n];
    vivo?.parar();
    vivo = dibujoVivo($('#dibujo'), p);
    cont.querySelectorAll('[data-n]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.n) === n));
    $('#colocacion').textContent = `${p.generado ? 'Posición calculada por la aplicación. ' : ''}${p.colocacion || describirColocacion(p)}`;
    $('#errores').innerHTML = p.errores ? `<h2>Errores típicos</h2><ul class="errores">${p.errores.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : '';
  };
  elegir(0);
  $('#rasguear').onclick = () => vivo.rasguear();
  $('#una').onclick = () => vivo.una();
  cont.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { elegir(Number(b.dataset.n)); vivo.rasguear(); }; });
  return () => vivo.parar();
}

/** Ventana con el diagrama de un acorde de una canción. `sig` es el acorde que viene después. */
export function ventanaAcorde(datos, ac, { notacion = 'es', sig = null } = {}) {
  const lista = datos.buscador.posiciones(ac);
  if (!lista.length) return;
  const ver = lista.map((p) => ({ ...comoAcorde(ac, p), nombre: nombrar(ac, notacion) }));
  let n = 0, vivo;
  const d = ventana(`<h2>${esc(nombrar(ac, notacion))} <small>${esc(nombrar(ac, notacion === 'es' ? 'us' : 'es'))}</small></h2><div class="ventana-dibujo"></div><p class="nota centro" id="pos"></p>
    <div class="botones centro">${ver.length > 1 ? `<button type="button" class="boton" id="otra">Otra posición</button>` : ''}<button type="button" class="boton principal" id="sonar">${icono('sonido')}Escuchar</button>${sig && claveAcorde(sig) !== claveAcorde(ac) ? `<button type="button" class="boton" id="cambio">Cómo pasar a ${esc(nombrar(sig, notacion))}</button>` : ''}</div>`, { clase: 'ventana-acorde', alCerrar: () => vivo?.parar() });
  const pintar = () => {
    vivo?.parar();
    vivo = dibujoVivo(d.querySelector('.ventana-dibujo'), ver[n]);
    d.querySelector('#pos').innerHTML = `${ver.length > 1 ? `Posición ${n + 1} de ${ver.length}` : ''} ${etiqueta(ver[n])}`;
  };
  pintar();
  vivo.rasguear();
  d.querySelector('#sonar').onclick = () => vivo.rasguear();
  const otra = d.querySelector('#otra');
  if (otra) otra.onclick = () => { n = (n + 1) % ver.length; pintar(); vivo.rasguear(); };
  const cambio = d.querySelector('#cambio');
  if (cambio) {
    cambio.onclick = () => {
      d.close();
      ventanaCambio(ver[n], { ...comoAcorde(sig, datos.buscador.posiciones(sig)[0]), nombre: nombrar(sig, notacion) });
    };
  }
}

const NOMBRE_CALIDAD = { '': 'Mayor', m: 'Menor', 7: 'Séptima', m7: 'Menor con séptima', maj7: 'Séptima mayor', sus2: 'Sus2', sus4: 'Sus4', '7sus4': 'Séptima sus4', 5: 'Quinta' };

export function cejillas(cont) {
  let forma = 'mi', calidad = '', traste = 3, vivo;
  cont.innerHTML = cabecera('Cejillas', { volver: '#/acordes', sub: 'Una sola forma, doce acordes.' }) + `
    <p>Pon la forma de Mi o la de La y usa el índice como si fuera la cejuela. Al deslizar la mano, el acorde cambia de nombre y la forma no. La nota que pisa el índice en la cuerda grave da nombre al acorde.</p>
    <div class="cejillas">
      <div id="dibujo" class="detalle-dibujo"></div>
      <div>
        <p class="cejilla-nombre" id="nombre" aria-live="polite"></p>
        <div class="botones" role="group" aria-label="Forma">${Object.entries(FORMAS).map(([k, f]) => `<button type="button" class="boton grande" data-forma="${k}">${f.nombre}</button>`).join('')}</div>
        <label class="campo">Tipo<select id="calidad"></select></label>
        <label class="tempo"><span>Traste <b id="traste"></b></span><input type="range" id="mover" min="1" max="10" step="1" value="${traste}"></label>
        <div class="botones"><button type="button" class="boton principal grande" id="sonar">${icono('sonido')}Escuchar</button></div>
      </div>
    </div>`;
  const $ = (s) => cont.querySelector(s);
  function pintar() {
    const f = FORMAS[forma];
    if (!(calidad in f.calidades)) calidad = '';
    $('#calidad').innerHTML = Object.keys(f.calidades).sort((x, y) => Object.keys(NOMBRE_CALIDAD).indexOf(x) - Object.keys(NOMBRE_CALIDAD).indexOf(y)).map((q) => `<option value="${q}"${q === calidad ? ' selected' : ''}>${NOMBRE_CALIDAD[q]}</option>`).join('');
    cont.querySelectorAll('[data-forma]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.forma === forma); b.classList.toggle('puesto', b.dataset.forma === forma); });
    const p = conForma(forma, calidad, traste);
    const a = { ...comoAcorde(p.acorde, p), dedos: p.dedos };
    vivo?.parar();
    vivo = dibujoVivo($('#dibujo'), a);
    $('#nombre').innerHTML = nombreAcorde(a);
    $('#traste').textContent = `${traste}: ${nombreNota(p.acorde.raiz)}`;
  }
  pintar();
  cont.querySelectorAll('[data-forma]').forEach((b) => { b.onclick = () => { forma = b.dataset.forma; pintar(); vivo.rasguear(); }; });
  $('#calidad').onchange = (e) => { calidad = e.target.value; pintar(); vivo.rasguear(); };
  $('#mover').oninput = (e) => { traste = Number(e.target.value); pintar(); };
  $('#mover').onchange = () => vivo.rasguear();
  $('#sonar').onclick = () => vivo.rasguear();
  return () => vivo.parar();
}
