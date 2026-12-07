// Punteos: lista y reproductor de tablatura, para los incluidos y para las tablaturas de la biblioteca.
import { icono, esc, cabecera, puntos, interruptor, leyendaDedos, avisar } from '../ui.js';
import { leerNotacion, leerTab, sugerirDedos, velocidadEntrenador } from '../tablatura.js';
import { Punteo } from '../punteo.js';
import { repartir, filaSVG, diapason, decirNotas, xDe } from './tabla.js';
import { mantenerEncendida } from '../pantalla.js';
import { escucharTeclas } from '../teclas.js';
import { interpretar } from '../importador.js';
import { vueltaDeBucle, reloj } from '../sincronia.js';
import * as original from '../original.js';
import * as biblioteca from '../biblioteca.js';
import * as progreso from '../progreso.js';

const MIN = 0.25, MAX = 1.2;

export function listaRiffs(cont, datos) {
  cont.innerHTML = cabecera('Punteos', { volver: '#/lecciones', sub: 'Nota a nota: ejercicios, melodías, riffs y falsetas.' }) +
    datos.gruposRiffs.map((g) => `<section><h2>${esc(g.nombre)}</h2><p class="nota">${esc(g.descripcion)}</p><ul class="lista">${datos.riffs.filter((r) => r.grupo === g.id).map((r) => `<li><a class="fila" href="#/riff/${r.id}"><span class="fila-texto"><b>${esc(r.titulo)}</b><small>${r.bpm} BPM · ${r.compases.length} compases</small></span>${puntos(r.dificultad)}${icono('adelante')}</a></li>`).join('')}</ul></section>`).join('');
}

export function unRiff(cont, datos, id, n) {
  if (n === undefined) {
    const r = datos.riff(id);
    if (!r) return listaRiffs(cont, datos);
    const c = r.cancion && datos.cancion(r.cancion);
    return montar(cont, datos, {
      clave: `riff-${id}`, ruta: `#/riff/${id}`, titulo: r.titulo, sub: datos.gruposRiffs.find((g) => g.id === r.grupo).nombre, volver: '#/riffs', bpm: r.bpm, compas: r.compas,
      tab: leerNotacion(r.compases, r), explicacion: r.explicacion, consejo: r.consejo, incluida: c, origen: r.popular ? '' : r.grupo === 'inicio' ? '' : 'Compuesto para esta aplicación.',
    });
  }
  let vivo = true, limpiar = null;
  cont.innerHTML = '<h1 class="oculto">Tablatura</h1><p class="cargando">Cargando…</p>';
  (async () => {
    const f = await biblioteca.leer(id);
    if (!vivo) return;
    const bloque = f && interpretar(f.texto, f.tipos).bloques.filter((b) => b.tipo === 'tab')[Number(n)];
    const tab = bloque && leerTab(bloque.filas, { compas: f.compas });
    if (!tab?.notas.length) {
      cont.innerHTML = `${cabecera('No puedo leer esta tablatura', { volver: f ? `#/cancionero/${id}` : '#/canciones' })}<p>No he encontrado notas. Comprueba en la canción que las seis líneas estén completas.</p>`;
      return;
    }
    sugerirDedos(tab.notas);
    limpiar = montar(cont, datos, {
      clave: `${id}-${n}`, ruta: `#/riff/${id}/${n}`, titulo: f.titulo, sub: bloque.seccion || 'Tablatura', volver: `#/cancionero/${id}`, bpm: f.tabs[n]?.bpm ?? f.bpm, compas: f.compas, tab, ficha: f, n,
      explicacion: 'El ritmo está calculado por la separación entre los números: si no cuadra, cambia el tempo. Los dedos son una propuesta.',
    });
  })();
  return () => { vivo = false; limpiar?.(); };
}

function montar(cont, datos, o) {
  const { tab, compas } = o;
  const { notas, pulsos, compases } = tab;
  const guardado = progreso.cancion(o.clave);
  let velocidad = guardado.velocidad ?? 0.7;
  let parado = 0; // pulso en el que está el cursor al parar
  let entrenar = false, inicioEntreno = velocidad, vueltas = 0;
  progreso.recordarUltimo({ ruta: o.ruta, titulo: o.titulo });
  const neck = diapason(notas);

  cont.innerHTML = `
    <div class="riff" data-estado="parado">
      <header class="tocar-cab"><a class="boton-icono" href="${o.volver}" aria-label="Volver">${icono('volver')}</a><div><h1>${esc(o.titulo)}</h1><p>${esc(o.sub)}</p></div></header>
      <div class="riff-mastil">${neck.svg}<p class="riff-ahora" id="ahora"></p></div>
      <div class="riff-tab" id="tab" role="group" aria-label="Tablatura: ${compases.length} compases. Toca un compás para empezar por él."></div>
      <div class="riff-opciones">
        <div class="riff-bucle"><span>Del compás</span><select id="desde" aria-label="Desde el compás"></select><span>al</span><select id="hasta" aria-label="Hasta el compás"></select></div>
        ${interruptor('entrenador', 'Entrenador: sube un 5 % en cada vuelta', false)}
        ${interruptor('metro', 'Metrónomo', progreso.ajustes().metronomo)}
        ${interruptor('cuenta', 'Cuenta previa', progreso.ajustes().cuenta)}
        ${o.ficha ? `<label class="campo">Tempo real<input type="number" id="bpm" min="30" max="260" inputmode="numeric" value="${o.bpm}"></label>` : ''}
      </div>
      <section id="grabacion"></section>
      ${o.explicacion ? `<p>${esc(o.explicacion)}${o.origen ? ` <span class="nota">${esc(o.origen)}</span>` : ''}</p>` : ''}${o.consejo ? `<p class="consejo">${esc(o.consejo)}</p>` : ''}
      ${leyendaDedos()}
      ${o.incluida ? `<p><a class="boton" href="#/cancion/${o.incluida.id}">${icono('canciones')}Letra y acordes</a></p>` : ''}
      <details class="opciones"><summary>${icono('lecciones')}Qué significan los signos</summary><ul class="signos"><li><b>0</b> cuerda al aire</li><li><b>Arco</b> ligado: se pulsa la primera nota y el dedo hace la segunda</li><li><b>Raya inclinada</b> deslizamiento</li><li><b>Flecha</b> estirar la cuerda</li><li><b>Onda</b> vibrato</li><li><b>m</b> apagada con el canto de la mano</li><li><b>✕</b> cuerda muerta</li></ul></details>
      <footer class="mandos">
        <button type="button" class="mando" id="principio">${icono('bucle')}<span>Al principio</span></button>
        <div class="velocidad" role="group" aria-label="Velocidad"><button type="button" id="lento" aria-label="Más despacio">${icono('menos')}</button><p><b id="porciento"></b><small id="marcha"></small></p><button type="button" id="rapido" aria-label="Más deprisa">${icono('mas')}</button></div>
        <button type="button" class="jugar" id="jugar" aria-label="Tocar">${icono('tocar')}</button>
      </footer>
    </div>`;
  const $ = (s) => cont.querySelector(s);
  const raiz = $('.riff');
  const p = new Punteo({ notas, pulsos, compas, bpm: o.bpm });
  p.velocidad = velocidad;
  p.metronomo = progreso.ajustes().metronomo;
  p.cuenta = progreso.ajustes().cuenta;
  const opciones = compases.map((_, i) => `<option value="${i}">${i + 1}</option>`).join('');
  $('#desde').innerHTML = opciones;
  $('#hasta').innerHTML = opciones;
  $('#hasta').value = compases.length - 1;

  // --- Dibujo ---------------------------------------------------------------
  const tiempos = [...new Set(notas.map((n) => n.t))];
  let filas = [], svgs = [], compasDe = [], cursor = null, filaVista = -1, golpe = -2;
  function dibujar() {
    const ancho = Math.floor($('#tab').clientWidth);
    if (!ancho || ancho === dibujar.ancho) return;
    dibujar.ancho = ancho;
    filas = repartir(tab, ancho);
    $('#tab').innerHTML = filas.map((f) => filaSVG(f, notas, ancho)).join('');
    svgs = [...$('#tab').children];
    compasDe = [];
    filas.forEach((f, i) => f.compases.forEach((c) => { compasDe[c.n] = { ...c, fila: i }; }));
    golpe = -2;
    filaVista = -1;
    pintarBucle();
    pintar(parado);
  }

  function compasEn(t) {
    let n = 0;
    while (n + 1 < compases.length && compases[n + 1] <= t + 1e-6) n++;
    return n;
  }

  function pintar(t) {
    const c = compasDe[compasEn(Math.min(t, pulsos - 0.001))];
    if (!c) return;
    const svg = svgs[c.fila];
    const linea = svg.querySelector('.t-cursor');
    if (cursor !== linea) { cursor?.setAttribute('hidden', ''); cursor = linea; cursor.removeAttribute('hidden'); }
    cursor.setAttribute('transform', `translate(${xDe(c, t).toFixed(1)} 0)`);
    if (c.fila !== filaVista) {
      filaVista = c.fila;
      if (p.sonando) svg.scrollIntoView({ block: 'center', behavior: suave });
    }
    // Último golpe que ya ha sonado.
    let g = -1;
    for (let k = 0; k < tiempos.length && tiempos[k] <= t + 0.02; k++) g = k;
    if (g === golpe) return;
    golpe = g;
    $('#tab').querySelectorAll('.t-nota.suena').forEach((x) => x.classList.remove('suena'));
    const ahora = notas.filter((n) => n.t === tiempos[g]);
    const sig = notas.filter((n) => n.t === (tiempos[g + 1] ?? tiempos[0]));
    notas.forEach((n, k) => { if (n.t === tiempos[g]) $('#tab').querySelector(`[data-k="${k}"]`)?.classList.add('suena'); });
    cont.querySelector('.n-ya').innerHTML = neck.marcas(ahora, false);
    cont.querySelector('.n-sig').innerHTML = neck.marcas(sig.filter((s) => !ahora.some((a) => a.c === s.c && a.tr === s.tr)), true);
    const texto = decirNotas(ahora.length ? ahora : sig);
    $('#ahora').textContent = texto ? `${texto.charAt(0).toUpperCase()}${texto.slice(1)}` : '';
  }

  function pintarBucle() {
    const a = Number($('#desde').value), b = Number($('#hasta').value);
    const entero = a === 0 && b === compases.length - 1;
    p.bucle = entero ? null : { desde: compases[a], hasta: compases[b + 1] ?? pulsos };
    $('#tab').querySelectorAll('.t-compas').forEach((x) => x.classList.toggle('fuera', !entero && (Number(x.dataset.compas) < a || Number(x.dataset.compas) > b)));
  }

  const suave = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  function pintarVelocidad() {
    $('#porciento').textContent = `${Math.round(p.velocidad * 100)} %`;
    $('#marcha').textContent = `${Math.round(p.bpm * p.velocidad)} BPM`;
    $('#lento').disabled = p.velocidad <= MIN;
    $('#rapido').disabled = p.velocidad >= MAX;
  }

  // --- Reproducción ---------------------------------------------------------
  const poner = (ic, rotulo) => { $('#jugar').innerHTML = icono(ic); $('#jugar').setAttribute('aria-label', rotulo); };
  p.alContar = (n) => { raiz.dataset.estado = n ? 'cuenta' : 'sonando'; if (n) $('#ahora').textContent = `${n}…`; };
  p.alPulso = (t) => { if (t !== null) { parado = t; pintar(t); } };
  p.alVuelta = () => {
    if (!entrenar) return;
    p.velocidad = velocidadEntrenador(inicioEntreno, ++vueltas);
    pintarVelocidad();
    if (p.velocidad >= 1 && inicioEntreno < 1 && p.velocidad !== velocidad) { velocidad = p.velocidad; avisar('¡Ya va al tempo real!'); }
  };
  p.alParar = () => {
    raiz.dataset.estado = 'parado';
    poner('tocar', 'Tocar');
    mantenerEncendida(Boolean(grabacion?.sonando()));
    parado = compases[compasEn(parado)]; // se retoma desde el principio del compás
    golpe = -2;
    pintar(parado);
    progreso.guardarCancion(o.clave, { velocidad: p.velocidad, veces: guardado.veces + 1 });
  };
  function arrancar(desde = parado) {
    grabacion?.pausar();
    vueltas = 0;
    inicioEntreno = p.velocidad;
    velocidad = p.velocidad;
    poner('parar', 'Parar');
    mantenerEncendida(true);
    p.iniciar(desde);
  }
  const alternar = () => (p.sonando ? p.parar() : arrancar());
  const irA = (c) => {
    const sonaba = p.sonando;
    p.parar(false);
    parado = compases[Math.max(0, Math.min(compases.length - 1, c))];
    golpe = -2;
    pintar(parado);
    if (sonaba) arrancar();
  };
  const variar = (d) => {
    p.velocidad = Math.min(MAX, Math.max(MIN, Math.round((p.velocidad + d) * 20) / 20));
    inicioEntreno = p.velocidad;
    vueltas = 0;
    progreso.guardarCancion(o.clave, { velocidad: p.velocidad });
    pintarVelocidad();
  };
  $('#jugar').onclick = alternar;
  $('#principio').onclick = () => irA(Number($('#desde').value));
  $('#lento').onclick = () => variar(-0.05);
  $('#rapido').onclick = () => variar(0.05);
  $('#tab').onclick = (e) => { const x = e.target.closest('svg'); if (x) { const c = compasTocado(x, e); if (c !== null) irA(c); } };
  function compasTocado(svg, e) {
    const x = e.clientX - svg.getBoundingClientRect().left;
    return filas[svgs.indexOf(svg)].compases.find((c) => x >= c.x - 20 && x < c.x + c.w)?.n ?? null;
  }
  for (const s of ['desde', 'hasta']) {
    $(`#${s}`).onchange = () => {
      if (Number($('#desde').value) > Number($('#hasta').value)) $(s === 'desde' ? '#hasta' : '#desde').value = $(`#${s}`).value;
      pintarBucle();
      irA(Number($('#desde').value));
    };
  }
  $('#entrenador').onchange = (e) => {
    entrenar = e.target.checked;
    vueltas = 0;
    inicioEntreno = Math.min(1, p.velocidad);
    if (entrenar && p.velocidad > 1) { p.velocidad = 1; pintarVelocidad(); }
  };
  $('#metro').onchange = (e) => { p.metronomo = e.target.checked; progreso.ajustar('metronomo', e.target.checked); };
  $('#cuenta').onchange = (e) => { p.cuenta = e.target.checked; progreso.ajustar('cuenta', e.target.checked); };
  if (o.ficha) {
    $('#bpm').onchange = async (e) => {
      p.bpm = Math.min(260, Math.max(30, Number(e.target.value) || o.bpm));
      e.target.value = p.bpm;
      pintarVelocidad();
      await guardarTab({ bpm: p.bpm });
    };
  }

  // --- Fragmento de la grabación original -----------------------------------
  let grabacion = null, ficha = o.ficha || null, vivo = true, cuadro = 0;
  const n = o.n ?? 0;
  const fragmento = () => ficha.tabs[n] || {};
  async function guardarTab(x) {
    ficha.tabs[n] = { bpm: null, a: null, b: null, ...ficha.tabs[n], ...x };
    ficha = await biblioteca.guardar(ficha);
  }
  async function pintarGrabacion() {
    if (o.incluida) ficha = await biblioteca.fichaDeIncluida(o.incluida);
    if (!vivo || !ficha) return;
    const caja = $('#grabacion');
    if (!ficha.fuente) {
      caja.innerHTML = `<p><a class="boton" href="#/original/${ficha.id}">${icono('disco')}Vincular la grabación original</a></p>`;
      return;
    }
    caja.innerHTML = `<button type="button" class="boton grande" id="oir">${icono('disco')}Escuchar este fragmento en la grabación</button>`;
    $('#oir').onclick = abrirGrabacion;
  }
  async function abrirGrabacion() {
    const caja = $('#grabacion');
    p.parar();
    caja.innerHTML = `<div class="grabacion"><h2>En la grabación</h2><div class="video" id="video"></div><p class="nota" id="estado" role="status">Abriendo…</p>
      <div class="botones"><button type="button" class="boton principal" id="g-jugar">${icono('tocar')}Escuchar en bucle</button><button type="button" class="boton" id="g-a">Empieza aquí <b></b></button><button type="button" class="boton" id="g-b">Acaba aquí <b></b></button><label class="campo">Velocidad<select id="g-vel"></select></label></div></div>`;
    const q = (s) => caja.querySelector(s);
    const alError = (c) => { q('#estado').textContent = c === 'archivo' ? 'No puedo abrir el archivo de audio.' : original.mensajeDeError(c); };
    const alCambiar = () => {
      if (!grabacion) return;
      q('#g-jugar').innerHTML = grabacion.sonando() ? `${icono('pausa')}Pausa` : `${icono('tocar')}Escuchar en bucle`;
      mantenerEncendida(grabacion.sonando() || p.sonando);
    };
    if (ficha.fuente.tipo === 'youtube') grabacion = await original.abrirYouTube(q('#video'), ficha.fuente.video, { alCambiar, alError });
    else {
      q('#video').remove();
      const archivo = await original.archivoDe(ficha.id);
      if (archivo) grabacion = original.abrirArchivo(archivo, { alCambiar, alError });
      else q('#estado').innerHTML = `El archivo «${esc(ficha.fuente.nombre)}» no está guardado en este dispositivo. <a href="#/original/${ficha.id}">Ábrelo otra vez</a>.`;
    }
    if (!vivo) { grabacion?.destruir(); return; }
    if (!grabacion) return;
    const pintarAB = () => {
      const { a, b } = fragmento();
      q('#g-a b').textContent = a == null ? '' : reloj(a);
      q('#g-b b').textContent = b == null ? '' : reloj(b);
      q('#estado').textContent = a == null || b == null ? 'Pon la grabación donde empieza este punteo y pulsa «Empieza aquí»; donde termina, «Acaba aquí». Se queda guardado.' : 'Se repite solo ese fragmento.';
    };
    pintarAB();
    q('#g-vel').innerHTML = grabacion.velocidades.map((v) => `<option value="${v}"${v === 1 ? ' selected' : ''}>${Math.round(v * 100)} %</option>`).join('');
    q('#g-vel').onchange = (e) => grabacion.ponerVelocidad(Number(e.target.value));
    q('#g-jugar').onclick = () => {
      if (grabacion.sonando()) return grabacion.pausar();
      p.parar();
      const vuelta = vueltaDeBucle(fragmento(), grabacion.t());
      if (vuelta !== null) grabacion.ir(vuelta);
      grabacion.reproducir();
    };
    q('#g-a').onclick = async () => { const t = grabacion.t(); await guardarTab({ a: t, b: fragmento().b > t ? fragmento().b : null }); pintarAB(); };
    q('#g-b').onclick = async () => { const t = grabacion.t(); if (t > (fragmento().a ?? 0)) { await guardarTab({ b: t }); pintarAB(); } };
    const mirar = () => {
      if (!vivo) return;
      if (grabacion.sonando()) {
        const v = vueltaDeBucle(fragmento(), grabacion.t());
        if (v !== null) grabacion.ir(v);
      }
      cuadro = requestAnimationFrame(mirar);
    };
    mirar();
  }
  if (o.ficha || o.incluida) pintarGrabacion();

  const ojo = new ResizeObserver(() => dibujar());
  ojo.observe($('#tab'));
  dibujar();
  pintarVelocidad();
  const sinTeclas = escucharTeclas({ alternar, siguiente: () => irA(compasEn(parado) + 1), anterior: () => irA(compasEn(parado) - 1), mas: () => variar(0.05), menos: () => variar(-0.05) });
  return () => {
    vivo = false;
    p.parar(false);
    cancelAnimationFrame(cuadro);
    grabacion?.destruir();
    ojo.disconnect();
    sinTeclas();
    mantenerEncendida(false);
  };
}
