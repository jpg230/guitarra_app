// Tocar con la grabación original: vincularla, marcar los tiempos y seguirla con los acordes y la letra.
import { icono, esc, cabecera, avisar, interruptor, preguntar } from '../ui.js';
import { diagrama } from '../diagrama.js';
import { cargarObra } from '../obra.js';
import { enlacesDe } from '../musica.js';
import { letraHTML, compasHTML } from './hoja.js';
import { ventanaAcorde } from './acordes.js';
import { Reproductor } from '../reproductor.js';
import { mantenerEncendida } from '../pantalla.js';
import { escucharTeclas } from '../teclas.js';
import * as sinc from '../sincronia.js';
import * as originales from '../original.js';
import * as biblioteca from '../biblioteca.js';
import * as progreso from '../progreso.js';

export default function original(cont, datos, id) {
  let vivo = true, limpiar = null;
  cont.innerHTML = '<h1 class="oculto">Con la original</h1><p class="cargando">Cargando…</p>';
  cargarObra(datos, id).then((o) => {
    if (!vivo) return;
    if (!o) { cont.innerHTML = cabecera('No encuentro esa canción', { volver: '#/canciones' }); return; }
    progreso.recordarUltimo({ ruta: `#/original/${id}`, titulo: o.titulo });
    let parar = null;
    const ver = () => {
      parar?.();
      parar = o.ficha.fuente ? tocador(cont, datos, o, ver) : vincular(cont, o, ver);
      scrollTo(0, 0);
    };
    ver();
    limpiar = () => parar?.();
  });
  return () => { vivo = false; limpiar?.(); };
}

// --- Elegir la grabación -----------------------------------------------------

function vincular(cont, obra, hecho) {
  const e = enlacesDe({ titulo: obra.titulo, interprete: obra.artista, tradicional: obra.cancion?.tradicional });
  cont.innerHTML = cabecera('Con la canción original', { volver: obra.volver, sub: esc(obra.titulo) }) + `
    <p>Pon la grabación de verdad y toca encima. Si marcas cuándo entra cada acorde, la aplicación te los irá enseñando a tiempo.</p>
    <section class="tarjeta"><h2>Un vídeo de YouTube</h2>
      <form id="por-enlace"><label class="campo-alto">Enlace del vídeo<input type="text" id="enlace" inputmode="url" autocomplete="off" placeholder="https://www.youtube.com/watch?v=…"></label>
      <p class="error" id="mal" role="alert"></p>
      <div class="botones"><button class="boton principal grande">Usar este vídeo</button><a class="boton grande" href="${esc(e.youtube)}" target="_blank" rel="noopener">Buscar en YouTube</a></div></form>
      <p class="nota">Se ve en el reproductor de YouTube y necesita conexión. El enlace se guarda solo en este dispositivo.</p>
    </section>
    <section class="tarjeta"><h2>Un archivo tuyo</h2>
      ${interruptor('conservar', 'Guardar una copia en este dispositivo para tocar sin conexión', true)}
      <div class="botones"><label class="boton principal grande">${icono('abrir')}Elegir un archivo de audio<input type="file" id="archivo" class="oculto" accept="audio/*,.mp3,.m4a,.ogg,.oga,.opus,.wav,.flac,.aac"></label></div>
      <p class="nota">Sirven mp3, m4a, ogg y wav. El archivo no sale de tu dispositivo.</p>
    </section>`;
  const $ = (s) => cont.querySelector(s);
  $('#por-enlace').onsubmit = async (ev) => {
    ev.preventDefault();
    const video = sinc.videoDe($('#enlace').value);
    if (!video) { $('#mal').textContent = 'Eso no parece un enlace de un vídeo de YouTube. Cópialo con el botón Compartir del vídeo.'; return; }
    obra.ficha.fuente = { tipo: 'youtube', video };
    await biblioteca.guardar(obra.ficha);
    hecho();
  };
  $('#archivo').onchange = async (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    originales.recordarArchivo(obra.id, f);
    if ($('#conservar').checked) {
      try { await biblioteca.guardarAudio(obra.id, f); } catch { avisar('No cabe en el dispositivo: tendrás que abrirlo cada vez.', { ms: 7000 }); }
    } else await biblioteca.borrarAudio(obra.id).catch(() => {});
    obra.ficha.fuente = { tipo: 'audio', nombre: f.name };
    await biblioteca.guardar(obra.ficha);
    hecho();
  };
  return null;
}

// --- Acompañamiento sintetizado que sigue las marcas, con los mismos mandos que una grabación ---

function sintetizado(datos, obra, montada, alCambiar) {
  const ritmo = datos.ritmo(obra.ritmo);
  let rep = null, velocidad = 1, inicio = 0, visto = null;
  let lista = [];
  function preparar() {
    let t = obra.ficha.marcas[0]?.t ?? 0;
    lista = sinc.compasesDeMarcas(obra.ficha.marcas, { bpm: obra.bpm, compas: obra.compas }).map((c) => {
      const { acorde } = montada.cambios[c.acorde];
      const r = { ...c, t0: t, vuelta: 0, dinamica: 1, ritmo, percusion: datos.percusion(ritmo.percusion), ranuras: Array.from({ length: c.pulsos * 2 }, (_, k) => ({ acorde, modo: 'patron', inicio: k === 0, cambio: c.acorde })) };
      t += c.duracion;
      return r;
    });
  }
  preparar();
  const control = {
    tipo: 'sintetizado', velocidades: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1],
    reproducir() {
      preparar();
      if (!lista.length) return;
      rep?.parar(false);
      rep = new Reproductor({ compases: lista, bpm: obra.bpm, acorde: datos.acorde, cejilla: progreso.ajustes().capo ? obra.cejilla : 0 });
      rep.velocidad = velocidad;
      rep.percusion = progreso.ajustes().percusion;
      rep.cuenta = progreso.ajustes().cuenta;
      rep.alPaso = ({ compas, pulso }) => {
        const c = lista[compas];
        const t = c.t0 + (pulso * c.duracion) / c.pulsos;
        if (visto?.t !== t) visto = { t, cuando: performance.now(), max: c.duracion / c.pulsos };
      };
      rep.alParar = () => { inicio = rep.fin ? 0 : control.t(); visto = null; alCambiar(rep.fin ? 'fin' : 'pausa'); };
      let k = lista.findIndex((c) => c.t0 + c.duracion > inicio + 0.01);
      if (k < 0) k = 0;
      inicio = lista[k].t0;
      visto = null;
      rep.iniciar(k);
      alCambiar('suena');
    },
    pausar: () => rep?.parar(),
    ir(t) {
      const sonaba = control.sonando();
      rep?.parar(false);
      inicio = Math.max(0, t);
      visto = null;
      if (sonaba) control.reproducir();
    },
    t: () => (visto ? visto.t + Math.min(visto.max, ((performance.now() - visto.cuando) / 1000) * velocidad) : inicio),
    sonando: () => Boolean(rep?.sonando),
    duracion: () => (lista.length ? lista.at(-1).t0 + lista.at(-1).duracion : 0),
    velocidad: () => velocidad,
    ponerVelocidad: (v) => { velocidad = v; if (rep) rep.velocidad = v; },
    destruir: () => rep?.parar(false),
  };
  return control;
}

// --- Tocar -------------------------------------------------------------------

function tocador(cont, datos, obra, otraFuente) {
  const { ficha } = obra;
  const montada = obra.montar();
  const { cambios } = montada;
  const total = cambios.length;
  const esVideo = ficha.fuente.tipo === 'youtube';
  let vivo = true, control = null, sinte = null, usandoSinte = false, cuadro = 0;
  let modo = ficha.marcas.length || !total ? 'tocar' : 'marcar';
  let elegido = null; // cambio que se marcará en el próximo toque, si se ha escogido a mano
  let secciones = [], duracion = 0, picos = null;
  const vista = {};   // lo último pintado
  const suave = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  const hojaHTML = obra.hoja
    ? letraHTML(obra.hoja.bloques, obra.escribir, { tab: (b, n) => (obra.propia ? `<p><a class="boton" href="#/riff/${obra.id}/${n}">${icono('punteo')}Tocar la tablatura</a></p>` : '') })
    : montada.tramos.map((t) => `<h2 class="hoja-seccion">${esc(t.nombre)}</h2><ol class="hoja-compases">${montada.compases.slice(t.desde, t.hasta + 1).map((c, i) => compasHTML(c, obra.nombre, { indice: t.desde + i })).join('')}</ol>`).join('');

  cont.innerHTML = `
    <div class="original tocar" data-modo="${modo}">
      <header class="tocar-cab"><a class="boton-icono" href="${obra.volver}" aria-label="Volver">${icono('volver')}</a><div><h1>${esc(obra.titulo)}</h1><p>${esVideo ? 'Con el vídeo' : esc(ficha.fuente.nombre || 'Con tu archivo')}</p></div></header>
      <div class="tocar-cuerpo">
        <div class="tocar-izq">
          <div class="org-fuente">
            ${esVideo ? '<div class="video" id="video"></div>' : '<canvas class="onda" id="onda" height="120" role="img" aria-label="Forma de onda. Toca para saltar; arrastra para elegir un fragmento."></canvas>'}
            <div id="fallo" class="consejo" role="alert" hidden></div>
            <div class="org-linea"><span id="t">0:00</span><input type="range" id="pos" min="0" max="1" step="0.1" value="0" aria-label="Posición en la canción"><span id="dur">0:00</span></div>
          </div>
          <div class="org-bucle" role="group" aria-label="Repetir un fragmento">
            <button type="button" class="boton" id="a" aria-label="El bucle empieza aquí">A <b></b></button><button type="button" class="boton" id="b" aria-label="El bucle acaba aquí">B <b></b></button>
            <button type="button" class="boton" id="seccion">${icono('bucle')}Sección</button><button type="button" class="boton" id="sin-bucle" hidden>Quitar bucle</button>
          </div>
          ${total ? `<div class="pestanas" role="group" aria-label="Modo">${[['tocar', 'Tocar'], ['marcar', 'Marcar tiempos'], ['corregir', 'Corregir']].map(([k, t]) => `<button type="button" data-modo="${k}">${t}</button>`).join('')}</div>` : ''}
          <div id="zona"></div>
        </div>
        <div class="tocar-der">
          <div class="tramos" id="secciones" role="group" aria-label="Ir a una sección"></div>
          <div class="letra-hoja org-hoja" id="hoja" tabindex="0" role="region" aria-label="Acordes y letra" style="--tam:${ficha.vista.tamano}">${hojaHTML || '<p class="nota">Esta canción no tiene acordes.</p>'}</div>
          <details class="opciones"><summary>${icono('ajustes')}Opciones</summary><div class="opciones-lista">
            ${total ? interruptor('sintetizado', 'Sustituir la grabación por el acompañamiento de la aplicación', false) : ''}
            ${esVideo ? '' : interruptor('voz', 'Bajar la voz (aproximado)', false)}
            <button type="button" class="boton" id="cambiar">Cambiar de grabación</button>
          </div><p class="nota" id="nota-voz"></p><p class="nota">Con teclado o pedal: espacio para tocar o parar y flechas para cambiar de sección. Al marcar tiempos, el espacio y la flecha derecha marcan, y la izquierda deshace.</p></details>
        </div>
      </div>
      <footer class="mandos">
        <button type="button" class="mando" id="atras" aria-label="Sección anterior">${icono('volver')}<span>Sección</span></button>
        <label class="campo-alto vel">Velocidad<select id="vel"><option>100 %</option></select></label>
        <button type="button" class="jugar" id="jugar" aria-label="Tocar" disabled>${icono('tocar')}</button>
        <button type="button" class="mando" id="delante" aria-label="Sección siguiente">${icono('adelante')}<span>Sección</span></button>
      </footer>
    </div>`;
  const $ = (s) => cont.querySelector(s);
  const raiz = $('.original');
  const ahora = () => (usandoSinte ? sinte : control);

  let espera = 0;
  function guardar() {
    clearTimeout(espera);
    espera = setTimeout(() => { espera = 0; biblioteca.guardar(ficha).catch(() => avisar('No se ha podido guardar.')); }, 300);
  }

  // --- Pintado ---------------------------------------------------------------
  function diagramaDe(i) {
    const id = cambios[i]?.acorde;
    return id ? { id, a: datos.acorde(id), nombre: obra.nombre(id) } : null;
  }

  function resaltar(i) {
    if (vista.resaltado === i) return;
    vista.resaltado = i;
    const hoja = $('#hoja');
    hoja.querySelectorAll('.ahora').forEach((x) => x.classList.remove('ahora'));
    if (i < 0 || !cambios[i]) return;
    const el = obra.hoja ? hoja.querySelector(`[data-cambio="${i}"]`)?.closest('.sil') : hoja.querySelector(`[data-compas="${cambios[i].compas}"]`);
    if (!el) return;
    el.classList.add('ahora');
    const y = el.getBoundingClientRect().top - hoja.getBoundingClientRect().top + hoja.scrollTop;
    hoja.scrollTo({ top: y - hoja.clientHeight * 0.35, behavior: suave });
  }

  function pintarAcordes(k) {
    if (vista.k === k) return;
    vista.k = k;
    const i = k >= 0 ? ficha.marcas[k].i : -1;
    const sig = ficha.marcas[k + 1]?.i;
    resaltar(i);
    if (!total) return;
    const x = i >= 0 ? diagramaDe(i) : null, s = sig !== undefined ? diagramaDe(sig) : null;
    $('#zona').innerHTML = ficha.marcas.length
      ? `<div class="escena"><div class="actual"><p class="tramo-nombre">${i >= 0 ? esc(cambios[i]?.seccion || '') : 'Prepárate'}</p><p class="acorde-ahora">${x ? esc(x.nombre) : '…'}</p><div>${x?.a ? diagrama(x.a) : ''}</div></div><div class="despues"><span>Después</span><span class="acorde-despues">${s ? esc(s.nombre) : 'Fin'}</span><span>${s?.a ? diagrama(s.a) : ''}</span></div></div><p class="nota centro" id="falta"></p>`
      : '<div class="consejo"><p>Aún no has marcado los tiempos, así que los acordes no se mueven solos.</p><button type="button" class="boton" data-modo="marcar">Marcarlos ahora</button></div>';
  }

  function pintarSecciones() {
    secciones = sinc.seccionesEnTiempo(ficha.marcas, cambios);
    $('#secciones').innerHTML = secciones.map((s, n) => `<button type="button" data-t="${s.t}" data-n="${n}" aria-pressed="false">${esc(s.nombre)}</button>`).join('');
    $('#secciones').hidden = secciones.length < 2;
    $('#seccion').disabled = !secciones.length;
    vista.seccion = -1;
  }

  function pintarBucle() {
    const { a, b } = ficha.bucle;
    $('#a b').textContent = a == null ? '' : sinc.reloj(a);
    $('#b b').textContent = b == null ? '' : sinc.reloj(b);
    $('#sin-bucle').hidden = a == null && b == null;
    pintarOnda();
  }

  const siguiente = () => elegido ?? sinc.siguienteCambio(ficha.marcas, total);

  function pintarModo() {
    raiz.dataset.modo = modo;
    cont.querySelectorAll('.pestanas [data-modo]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.modo === modo));
    vista.k = vista.resaltado = null;
    if (modo === 'tocar') pintarAcordes(ahora() ? sinc.indiceEn(ficha.marcas, ahora().t()) : -1);
    if (modo === 'marcar') pintarMarcar();
    if (modo === 'corregir') pintarCorregir();
  }

  function pintarMarcar() {
    const n = siguiente();
    const x = diagramaDe(n);
    const hay = ficha.marcas.length;
    $('#zona').innerHTML = `
      <button type="button" class="contador marcar" id="marcar"><strong>${x ? esc(x.nombre) : ''}</strong><small>${ahora()?.sonando() ? 'Toca aquí justo cuando entre este acorde' : 'Pulsa para empezar y luego en cada cambio de acorde'}</small></button>
      <p class="nota centro">${hay ? `${hay} ${hay === 1 ? 'marca' : 'marcas'}. Última en ${sinc.reloj(ficha.marcas.at(-1).t)}.` : 'Sirve tocar la pantalla, la barra espaciadora o el pedal. Para saltarte un acorde, toca en la hoja el que va a sonar.'}</p>
      <div class="botones centro"><button type="button" class="boton" id="deshacer"${hay ? '' : ' disabled'}>Deshacer la última</button><button type="button" class="boton" id="completar"${hay ? '' : ' disabled'}>Rellenar el resto a tempo</button><button type="button" class="boton" id="vaciar"${hay ? '' : ' disabled'}>Empezar de cero</button></div>`;
    resaltar(n);
    $('#marcar').onpointerdown = (e) => { if (e.button === 0) { e.preventDefault(); marcar(); } };
    $('#marcar').onclick = (e) => { if (e.detail === 0) marcar(); }; // con teclado o lector de pantalla
    $('#deshacer').onclick = deshacer;
    $('#completar').onclick = () => {
      const antes = ficha.marcas.length;
      ficha.marcas = sinc.completar(ficha.marcas, cambios, obra.bpm, duracion || Infinity);
      const nuevas = ficha.marcas.length - antes;
      trasMarcar();
      avisar(nuevas ? `He añadido ${nuevas} ${nuevas === 1 ? 'marca' : 'marcas'}. Escúchalo y corrige lo que no cuadre.` : 'No quedan acordes por marcar.');
    };
    $('#vaciar').onclick = async () => {
      if (!await preguntar('¿Borrar todos los tiempos marcados de esta canción?', { si: 'Borrar' })) return;
      ficha.marcas = [];
      elegido = null;
      trasMarcar();
    };
  }

  function trasMarcar() {
    pintarSecciones();
    pintarOnda();
    guardar();
    vista.k = null;
    if (modo === 'marcar') pintarMarcar();
    if (modo === 'corregir') pintarCorregir();
  }

  function marcar() {
    const c = ahora();
    if (!c) return;
    if (!c.sonando()) { reproducir(); return; }
    ficha.marcas = sinc.ponerMarca(ficha.marcas, c.t(), siguiente());
    elegido = null;
    trasMarcar();
  }
  function deshacer() {
    if (!ficha.marcas.length) return;
    ficha.marcas = ficha.marcas.slice(0, -1);
    elegido = null;
    trasMarcar();
  }

  function pintarCorregir() {
    const k = ahora() ? sinc.indiceEn(ficha.marcas, ahora().t()) : -1;
    const alto = $('#marcas')?.scrollTop;
    $('#zona').innerHTML = ficha.marcas.length
      ? `<div class="botones centro"><span class="campo">Todas a la vez</span><button type="button" class="boton" data-todas="-0.1">−0,1 s</button><button type="button" class="boton" data-todas="0.1">+0,1 s</button></div>
        <ol class="marcas" id="marcas" tabindex="0" aria-label="Tiempos marcados">${ficha.marcas.map((m, n) => `<li data-n="${n}" class="${n === k ? 'ahora' : ''}"><button type="button" data-ir aria-label="Escuchar desde ${sinc.reloj(m.t)}">${icono('tocar')}${sinc.reloj(m.t)},${Math.floor((m.t % 1) * 10)}</button><span class="marca-acorde"><button type="button" data-i="-1" aria-label="Acorde anterior de la hoja">‹</button><b>${cambios[m.i] ? esc(obra.nombre(cambios[m.i].acorde)) : '?'}</b><button type="button" data-i="1" aria-label="Acorde siguiente de la hoja">›</button></span><span><button type="button" data-d="-0.1" aria-label="Adelantar una décima">−</button><button type="button" data-d="0.1" aria-label="Retrasar una décima">+</button><button type="button" data-quitar aria-label="Quitar esta marca">${icono('borrar')}</button></span></li>`).join('')}</ol>`
      : '<p class="nota">Todavía no hay tiempos marcados.</p>';
    const lista = $('#marcas');
    if (!lista) return;
    if (alto !== undefined) lista.scrollTop = alto;
    else if (k >= 0) lista.scrollTop = lista.children[k].offsetTop - lista.clientHeight / 2;
    cont.querySelectorAll('[data-todas]').forEach((b) => { b.onclick = () => { ficha.marcas = sinc.desplazarTodas(ficha.marcas, Number(b.dataset.todas)); trasMarcar(); }; });
    lista.onclick = (e) => {
      const b = e.target.closest('button'), li = e.target.closest('li');
      if (!b) return;
      const n = Number(li.dataset.n), m = ficha.marcas[n];
      if ('ir' in b.dataset) { ahora()?.ir(Math.max(0, m.t - 1.5)); ahora()?.reproducir(); return; }
      if (b.dataset.d) ficha.marcas = sinc.moverMarca(ficha.marcas, n, m.t + Number(b.dataset.d));
      if (b.dataset.i) ficha.marcas = sinc.cambiarAcorde(ficha.marcas, n, (m.i + Number(b.dataset.i) + total) % total);
      if ('quitar' in b.dataset) ficha.marcas = sinc.quitarMarca(ficha.marcas, n);
      const que = b.dataset.d ? `[data-d="${b.dataset.d}"]` : b.dataset.i ? `[data-i="${b.dataset.i}"]` : '[data-quitar]';
      trasMarcar();
      cont.querySelector(`#marcas [data-n="${n}"] ${que}`)?.focus({ preventScroll: true });
    };
  }

  // --- Onda del archivo --------------------------------------------------------
  function pintarOnda() {
    const cv = $('#onda');
    if (!cv || !picos) return;
    const w = cv.clientWidth, h = 120, dpr = devicePixelRatio || 1;
    if (!w) return;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = h * dpr; }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const estilo = getComputedStyle(cv);
    const color = (v) => estilo.getPropertyValue(v);
    const t = ahora()?.t() ?? 0, D = duracion || 1;
    const { a, b } = ficha.bucle;
    if (a != null || b != null) {
      g.fillStyle = color('--albero-suave');
      g.fillRect(((a ?? 0) / D) * w, 0, (((b ?? D) - (a ?? 0)) / D) * w, h);
    }
    const anil = color('--anil'), gris = color('--tinta2');
    for (let x = 0; x < w; x += 3) {
      const p = picos[Math.min(picos.length - 1, Math.floor((x / w) * picos.length))];
      g.fillStyle = (x / w) * D <= t ? anil : gris;
      g.fillRect(x, h / 2 - p * 46, 2, Math.max(1, p * 92));
    }
    g.fillStyle = color('--clavel');
    for (const m of ficha.marcas) g.fillRect((m.t / D) * w, h - 10, 1.5, 10);
    g.fillRect((t / D) * w - 1, 0, 2, h);
  }
  function manejarOnda(cv) {
    let x0 = null, movido = false;
    const tiempo = (x) => Math.min(1, Math.max(0, (x - cv.getBoundingClientRect().left) / cv.clientWidth)) * duracion;
    cv.onpointerdown = (e) => { x0 = e.clientX; movido = false; try { cv.setPointerCapture(e.pointerId); } catch { /* puntero simulado */ } };
    cv.onpointermove = (e) => {
      if (x0 === null || (Math.abs(e.clientX - x0) < 12 && !movido)) return;
      movido = true;
      const t0 = tiempo(x0), t1 = tiempo(e.clientX);
      ficha.bucle = { a: Math.min(t0, t1), b: Math.max(t0, t1) };
      pintarBucle();
    };
    cv.onpointerup = (e) => {
      if (x0 !== null && !movido) ir(tiempo(e.clientX));
      if (movido) { guardar(); ir(ficha.bucle.a); aRepetir(); }
      x0 = null;
      pintarOnda();
    };
    cv.onpointercancel = () => { x0 = null; };
  }

  // --- Controles ----------------------------------------------------------------
  function alCambiar() {
    if (!vivo) return;
    const c = ahora();
    if (!c) return;
    duracion = control?.duracion() || sinte?.duracion() || duracion;
    const suena = c.sonando();
    $('#jugar').innerHTML = icono(suena ? 'pausa' : 'tocar');
    $('#jugar').setAttribute('aria-label', suena ? 'Pausa' : 'Tocar');
    $('#dur').textContent = sinc.reloj(duracion);
    $('#pos').max = duracion || 1;
    mantenerEncendida(suena);
    if (modo === 'marcar' && vista.sonaba !== suena) pintarMarcar();
    vista.sonaba = suena;
  }
  function alError(codigo) {
    if (!vivo) return;
    const c = $('#fallo');
    c.hidden = false;
    c.innerHTML = `<p>${esc(codigo === 'archivo' ? 'No puedo reproducir este archivo: el navegador no entiende su formato. Prueba con mp3 o m4a.' : originales.mensajeDeError(codigo))}</p><div class="botones">${esVideo ? `<a class="boton" href="https://www.youtube.com/watch?v=${ficha.fuente.video}" target="_blank" rel="noopener">Abrirlo en YouTube</a>` : ''}<button type="button" class="boton principal" id="otro">Probar con otra grabación</button></div>`;
    $('#otro').onclick = cambiarFuente;
    if (esVideo) $('#video').classList.toggle('roto', codigo !== 5);
  }
  function listo() {
    $('#jugar').disabled = false;
    const c = ahora();
    $('#vel').innerHTML = c.velocidades.map((v) => `<option value="${v}"${Math.abs(v - c.velocidad()) < 0.01 ? ' selected' : ''}>${Math.round(v * 100)} %</option>`).join('');
    alCambiar();
  }

  let intento = 0;
  function reproducir() {
    const c = ahora();
    c.reproducir();
    // Algunos móviles solo dejan arrancar un vídeo tocándolo a él.
    clearTimeout(intento);
    if (c.tipo === 'youtube') intento = setTimeout(() => { if (vivo && !c.sonando() && c.t() === 0 && $('#fallo').hidden) avisar('Si el vídeo no arranca, tócalo directamente.'); }, 3000);
  }
  const alternar = () => { const c = ahora(); if (c) { if (c.sonando()) c.pausar(); else reproducir(); } };
  function ir(t) { ahora()?.ir(t); vista.k = null; }
  function saltar(d) {
    const c = ahora();
    if (!c) return;
    if (!secciones.length) { ir(Math.max(0, c.t() + d * 10)); return; }
    const t = sinc.saltoDeSeccion(secciones, c.t(), d);
    if (t !== null) ir(t);
  }
  async function cambiarFuente() {
    if (ficha.marcas.length && !await preguntar('Los tiempos marcados se conservan, pero si la otra grabación no empieza igual habrá que ajustarlos en «Corregir». ¿Cambiar?', { si: 'Cambiar' })) return;
    clearTimeout(espera);
    espera = 0;
    ficha.fuente = null;
    originales.olvidarArchivo(obra.id);
    await biblioteca.borrarAudio(obra.id).catch(() => {});
    await biblioteca.guardar(ficha);
    if (vivo) otraFuente();
  }

  $('#jugar').onclick = alternar;
  $('#atras').onclick = () => saltar(-1);
  $('#delante').onclick = () => saltar(1);
  $('#vel').onchange = (e) => ahora().ponerVelocidad(Number(e.target.value));
  $('#pos').oninput = (e) => ir(Number(e.target.value));
  $('#secciones').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) ir(Number(b.dataset.t)); };
  $('#cambiar').onclick = cambiarFuente;
  $('#a').onclick = () => { const t = ahora()?.t() ?? 0; ficha.bucle = { a: t, b: ficha.bucle.b > t ? ficha.bucle.b : null }; pintarBucle(); guardar(); };
  $('#b').onclick = () => {
    const t = ahora()?.t() ?? 0;
    if (t <= (ficha.bucle.a ?? 0) + 0.3) { avisar('El final del bucle tiene que ir después del principio.'); return; }
    ficha.bucle = { a: ficha.bucle.a ?? 0, b: t };
    pintarBucle();
    guardar();
    aRepetir();
  };
  $('#sin-bucle').onclick = () => { ficha.bucle = { a: null, b: null }; pintarBucle(); guardar(); };
  $('#seccion').onclick = () => {
    const t = ahora()?.t() ?? 0;
    const n = Math.max(0, secciones.findLastIndex((s) => s.t <= t + 0.1));
    ficha.bucle = { a: secciones[n].t, b: secciones[n + 1]?.t ?? (duracion || secciones[n].t + 20) };
    pintarBucle();
    guardar();
    aRepetir();
    avisar(`Se repite «${secciones[n].nombre}».`);
  };
  // Marcando tiempos no se repite nada: quien elige un fragmento quiere tocarlo.
  function aRepetir() { if (modo === 'marcar') { modo = 'tocar'; pintarModo(); } }
  const alElegirModo = (e) => {
    const b = e.target.closest('button[data-modo]');
    if (!b) return;
    modo = b.dataset.modo;
    elegido = null;
    pintarModo();
  };
  raiz.addEventListener('click', alElegirModo);
  $('#hoja').onclick = (e) => {
    const b = e.target.closest('[data-cambio], [data-compas]');
    if (!b) return;
    const i = b.dataset.cambio !== undefined ? Number(b.dataset.cambio) : Math.max(0, cambios.findLastIndex((c) => c.compas <= Number(b.dataset.compas)));
    if (modo === 'marcar') { elegido = i; pintarMarcar(); return; }
    // El acorde tocado es adonde se quiere ir; si no está marcado, se enseña su diagrama.
    const m = ficha.marcas.find((x) => x.i === i);
    if (m) ir(m.t);
    else if (cambios[i]) ventanaAcorde(datos, obra.leido(cambios[i].acorde), { notacion: ficha.vista.notacion });
  };
  const conSinte = $('#sintetizado');
  if (conSinte) {
    conSinte.onchange = () => {
      if (conSinte.checked && !ficha.marcas.length) { conSinte.checked = false; avisar('Primero marca los tiempos: el acompañamiento sigue tus marcas.'); return; }
      const t = ahora()?.t() ?? 0;
      ahora()?.pausar();
      usandoSinte = conSinte.checked;
      sinte ??= sintetizado(datos, obra, montada, alCambiar);
      ahora()?.ir(t);
      if (ahora()) listo();
    };
  }
  const conVoz = $('#voz');
  if (conVoz) {
    conVoz.onchange = async () => {
      try {
        await control?.reducirVoz(conVoz.checked);
        $('#nota-voz').textContent = !conVoz.checked ? '' : vista.mono ? 'Este archivo es mono: no hay nada que separar y casi todo quedará en silencio.' : 'Quita lo que suena igual por los dos lados. Suele llevarse la voz, y a veces algo más.';
      } catch { conVoz.checked = false; avisar('Este navegador no puede bajar la voz.'); }
    };
  }

  // --- Reloj --------------------------------------------------------------------
  let ultimo = 0;
  function mirar() {
    if (!vivo) return;
    cuadro = requestAnimationFrame(mirar);
    const c = ahora();
    if (!c) return;
    const t = c.t();
    if (c.sonando() && modo !== 'marcar') {
      const v = sinc.vueltaDeBucle(ficha.bucle, t);
      if (v !== null) { c.ir(v); return; }
    }
    if (modo === 'tocar') pintarAcordes(sinc.indiceEn(ficha.marcas, t));
    if (performance.now() - ultimo < 100) return;
    ultimo = performance.now();
    if (!duracion && c.duracion()) alCambiar();
    if (t === vista.t) return;
    vista.t = t;
    $('#t').textContent = sinc.reloj(t);
    $('#pos').value = t;
    pintarOnda();
    const falta = $('#falta');
    if (falta) {
      const sig = ficha.marcas[sinc.indiceEn(ficha.marcas, t) + 1];
      falta.textContent = sig ? `Cambia en ${Math.max(0, Math.ceil(sig.t - t))} s` : '';
    }
    const n = secciones.findLastIndex((s) => s.t <= t + 0.05);
    if (n === vista.seccion) return;
    vista.seccion = n;
    $('#secciones').querySelectorAll('button').forEach((b) => {
      const es = Number(b.dataset.n) === n;
      b.setAttribute('aria-pressed', es);
      if (es) $('#secciones').scrollTo({ left: b.offsetLeft - 60, behavior: suave });
    });
  }

  // --- Arranque -----------------------------------------------------------------
  pintarSecciones();
  pintarBucle();
  pintarModo();
  if (esVideo) {
    originales.abrirYouTube($('#video'), ficha.fuente.video, { alCambiar, alError }).then((c) => {
      if (!vivo) { c?.destruir(); return; }
      control = c;
      if (c) listo();
    });
  } else {
    originales.archivoDe(obra.id).then((f) => {
      if (!vivo) return;
      if (!f) {
        alError('archivo');
        $('#fallo p').textContent = `El archivo «${ficha.fuente.nombre}» no está guardado en este dispositivo. Vuelve a abrirlo.`;
        return;
      }
      control = originales.abrirArchivo(f, { alCambiar, alError });
      manejarOnda($('#onda'));
      listo();
      originales.onda(f).then((o) => {
        if (!vivo) return;
        picos = o.picos;
        vista.mono = o.mono;
        duracion ||= o.duracion;
        pintarOnda();
      }).catch(() => $('#onda')?.remove());
    });
  }
  mirar();
  // Al tocar el vídeo, el teclado y el pedal pasan a mandar en YouTube: se recuperan. Si se llegó con el tabulador, se respeta.
  let tab = -Infinity;
  const alTab = (e) => { if (e.key === 'Tab') tab = performance.now(); };
  const alPerderFoco = () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME' && performance.now() - tab > 500) { document.activeElement.blur(); window.focus(); } }, 50);
  if (esVideo) { document.addEventListener('keydown', alTab); window.addEventListener('blur', alPerderFoco); }
  const sinTeclas = escucharTeclas({
    alternar: () => (modo === 'marcar' ? marcar() : alternar()),
    siguiente: () => (modo === 'marcar' && ahora()?.sonando() ? marcar() : saltar(1)),
    anterior: () => (modo === 'marcar' ? deshacer() : saltar(-1)),
  });
  return () => {
    vivo = false;
    clearTimeout(intento);
    document.removeEventListener('keydown', alTab);
    window.removeEventListener('blur', alPerderFoco);
    cancelAnimationFrame(cuadro);
    raiz.removeEventListener('click', alElegirModo);
    sinTeclas();
    control?.destruir();
    sinte?.destruir();
    mantenerEncendida(false);
    if (espera) { clearTimeout(espera); biblioteca.guardar(ficha).catch(() => {}); }
  };
}
