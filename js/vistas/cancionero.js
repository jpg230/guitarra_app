// Una canción de la biblioteca: letra con acordes, tira de diagramas, herramientas y modo escenario.
import { icono, esc, cabecera, interruptor, avisar } from '../ui.js';
import { diagrama } from '../diagrama.js';
import { interpretar } from '../importador.js';
import { acordeVisible } from '../obra.js';
import { nombreAcorde, claveAcorde, comoAcorde, transponer, estimarTono } from '../armonia.js';
import { letraHTML } from './hoja.js';
import { ventanaAcorde } from './acordes.js';
import { borrarCancion } from './canciones.js';
import { mantenerEncendida } from '../pantalla.js';
import { escucharTeclas } from '../teclas.js';
import * as audio from '../audio.js';
import * as biblioteca from '../biblioteca.js';
import * as progreso from '../progreso.js';

export default function cancionero(cont, datos, id) {
  let vivo = true, limpiar = null;
  cont.innerHTML = '<h1 class="oculto">Canción</h1><p class="cargando">Cargando…</p>';
  biblioteca.leer(id).then((f) => {
    if (!vivo) return;
    if (f?.tipo === 'propia') limpiar = montar(cont, datos, f);
    else cont.innerHTML = `${cabecera('No encuentro esa canción', { volver: '#/canciones' })}<p>Puede que la hayas borrado o que esté en otro dispositivo.</p>`;
  });
  return () => { vivo = false; limpiar?.(); };
}

const signo = (n) => (n > 0 ? `+${n}` : String(n));

function montar(cont, datos, ficha) {
  const { id, vista } = ficha;
  const hoja = interpretar(ficha.texto, ficha.tipos);
  const notacion = () => vista.notacion;
  const ver = (ac) => acordeVisible(datos, ficha, ac);
  progreso.recordarUltimo({ ruta: `#/cancionero/${id}`, titulo: ficha.titulo });

  cont.innerHTML = `
    <div class="cancionero">
      <header class="tocar-cab">
        <a class="boton-icono" href="#/canciones" aria-label="Volver">${icono('volver')}</a>
        <div><h1>${esc(ficha.titulo)}</h1><p>${esc(ficha.artista)}</p></div>
        <a class="boton-icono empuja" href="#/importar/${id}" aria-label="Editar la canción">${icono('editar')}</a>
      </header>
      <div class="botones can-acciones">
        ${hoja.cambios.length ? `<a class="boton principal" href="#/tocar/${id}">${icono('tocar')}Acompañamiento</a>` : ''}
        <a class="boton" href="#/original/${id}">${icono('disco')}Con la original</a>
      </div>
      <p class="nota" id="resumen"></p>
      <div class="tira" id="tira" role="group" aria-label="Acordes de la canción"></div>
      <div class="letra-hoja" id="letra"></div>
      <section class="panel" id="panel" aria-label="Herramientas" hidden>
        <div class="panel-fila"><span>Tono</span><div class="pasos"><button type="button" data-tono="-1" aria-label="Bajar un semitono">${icono('menos')}</button><b id="tono"></b><button type="button" data-tono="1" aria-label="Subir un semitono">${icono('mas')}</button></div></div>
        <div class="panel-fila"><span>Cejilla</span><div class="pasos"><button type="button" data-capo="-1" aria-label="Quitar un traste de cejilla">${icono('menos')}</button><b id="capo"></b><button type="button" data-capo="1" aria-label="Poner un traste más de cejilla">${icono('mas')}</button></div></div>
        <div class="panel-fila"><button type="button" class="boton" id="sugerir"></button><button type="button" class="boton" id="como-estaba">Como estaba</button></div>
        <div class="panel-fila"><span>Letra</span><div class="pasos"><button type="button" data-tam="-1" aria-label="Letra más pequeña">${icono('menos')}</button><b id="tam"></b><button type="button" data-tam="1" aria-label="Letra más grande">${icono('mas')}</button></div></div>
        ${interruptor('simple', 'Acordes más fáciles', vista.simplificar)}
        <label class="campo">Nombres<select id="notacion"><option value="es">Do, Re, Mi</option><option value="us">C, D, E</option></select></label>
        <button type="button" class="enlace" id="borrar">Borrar esta canción</button>
      </section>
      <footer class="mandos">
        <button type="button" class="mando" id="ver-panel" aria-expanded="false" aria-controls="panel">${icono('ajustes')}<span>Ajustes</span></button>
        <div class="velocidad" role="group" aria-label="Velocidad del desplazamiento"><button type="button" id="lento" aria-label="Desplazar más despacio">${icono('menos')}</button><p><b id="vel"></b><small>velocidad</small></p><button type="button" id="rapido" aria-label="Desplazar más deprisa">${icono('mas')}</button></div>
        <button type="button" class="jugar" id="jugar" aria-label="Desplazar la letra">${icono('tocar')}</button>
        <button type="button" class="mando" id="escenario" aria-pressed="false">${icono('escenario')}<span>Escenario</span></button>
      </footer>
    </div>`;
  const $ = (s) => cont.querySelector(s);
  $('#notacion').value = vista.notacion;

  // --- Guardado ---------------------------------------------------------------
  let espera = 0;
  const guardar = () => {
    clearTimeout(espera);
    espera = setTimeout(() => { espera = 0; biblioteca.guardar(ficha).catch(() => avisar('No se ha podido guardar.')); }, 400);
  };

  // --- Pintado ----------------------------------------------------------------
  let distintos = [];
  function pintar() {
    const tramos = new Map();
    for (const u of hoja.usos) {
      const x = ver(u.acorde), k = claveAcorde(x);
      if (!tramos.has(k)) tramos.set(k, x);
    }
    distintos = [...tramos.values()].map((ac) => ({ ac, pos: datos.buscador.posiciones(ac)[0] })).filter((x) => x.pos).map(({ ac, pos }) => ({ ...comoAcorde(ac, pos), nombre: nombreAcorde(ac, notacion()) }));
    $('#tira').innerHTML = distintos.map((a, i) => `<button type="button" data-i="${i}" aria-label="Escuchar ${esc(a.nombre)}"><b>${esc(a.nombre)}</b>${diagrama(a)}</button>`).join('');
    $('#tira').hidden = !distintos.length;
    $('#letra').style.setProperty('--tam', vista.tamano);
    $('#letra').innerHTML = letraHTML(hoja.bloques, (a) => (a.ac ? nombreAcorde(ver(a.ac), notacion()) : a.texto), {
      tab: (b, n) => `<figure class="tab-bloque"><pre class="tab-cruda" tabindex="0" aria-label="Tablatura">${esc(b.filas.join('\n'))}</pre><a class="boton" href="#/riff/${id}/${n}">${icono('punteo')}Tocar esta tablatura</a></figure>`,
    });
    const capo = vista.capo ?? ficha.cejilla;
    const suenan = hoja.usos.map((u) => ({ acorde: transponer(u.acorde, ficha.cejilla + vista.transporte), veces: u.veces }));
    const tono = suenan.length ? estimarTono(hoja.cambios.map((c) => transponer(c.ac, ficha.cejilla + vista.transporte))) : null;
    $('#resumen').textContent = [tono ? `Suena en ${nombreAcorde(tono, notacion())}` : '', capo ? `cejilla en el traste ${capo}` : 'sin cejilla', `${ficha.bpm} BPM`].filter(Boolean).join(' · ');
    $('#tono').textContent = vista.transporte ? signo(vista.transporte) : 'Original';
    $('#capo').textContent = capo ? `Traste ${capo}` : 'No';
    $('#tam').textContent = `${Math.round(vista.tamano * 100)} %`;
    $('#vel').textContent = vista.scroll;
    const mejor = suenan.length ? datos.buscador.sugerirCejilla(suenan, 7)[0].traste : capo;
    $('#sugerir').textContent = mejor === capo ? 'Esta cejilla ya es la más cómoda' : mejor ? `Más fácil con cejilla en el ${mejor}` : 'Más fácil sin cejilla';
    $('#sugerir').disabled = mejor === capo;
    $('#sugerir').dataset.traste = mejor;
    $('#como-estaba').disabled = !vista.transporte && capo === ficha.cejilla && !vista.simplificar;
    for (const b of cont.querySelectorAll('[data-capo]')) b.disabled = capo + Number(b.dataset.capo) < 0 || capo + Number(b.dataset.capo) > 11;
  }
  const cambiar = (f) => { f(); pintar(); guardar(); };

  cont.querySelectorAll('[data-tono]').forEach((b) => { b.onclick = () => cambiar(() => { const n = vista.transporte + Number(b.dataset.tono); vista.transporte = n > 11 || n < -11 ? 0 : n; }); });
  cont.querySelectorAll('[data-capo]').forEach((b) => { b.onclick = () => cambiar(() => { vista.capo = (vista.capo ?? ficha.cejilla) + Number(b.dataset.capo); }); });
  cont.querySelectorAll('[data-tam]').forEach((b) => { b.onclick = () => cambiar(() => { vista.tamano = Math.min(2.4, Math.max(0.7, Math.round((vista.tamano + 0.1 * Number(b.dataset.tam)) * 10) / 10)); }); });
  $('#sugerir').onclick = (e) => cambiar(() => { vista.capo = Number(e.currentTarget.dataset.traste); });
  $('#como-estaba').onclick = () => { cambiar(() => { vista.transporte = 0; vista.capo = null; vista.simplificar = false; }); $('#simple').checked = false; };
  $('#simple').onchange = (e) => cambiar(() => { vista.simplificar = e.target.checked; });
  $('#notacion').onchange = (e) => cambiar(() => { vista.notacion = e.target.value; });
  $('#borrar').onclick = async () => {
    if (!await borrarCancion(ficha)) return;
    clearTimeout(espera);
    espera = 0;
    avisar('Canción borrada.');
    location.hash = '#/canciones';
  };
  $('#ver-panel').onclick = (e) => {
    $('#panel').hidden = !$('#panel').hidden;
    e.currentTarget.setAttribute('aria-expanded', !$('#panel').hidden);
  };
  $('#tira').onclick = async (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    await audio.despertar();
    audio.rasguear(distintos[b.dataset.i], { acento: true });
  };
  $('#letra').onclick = (e) => {
    const b = e.target.closest('[data-cambio]');
    if (!b) return;
    const i = Number(b.dataset.cambio);
    ventanaAcorde(datos, ver(hoja.cambios[i].ac), { notacion: notacion(), sig: hoja.cambios[i + 1] && ver(hoja.cambios[i + 1].ac) });
  };

  // --- Desplazamiento automático ------------------------------------------------
  let rueda = 0, y = 0, puesto = 0, antes = 0;
  const tope = () => document.documentElement.scrollHeight - innerHeight;
  function rodar(ahora) {
    // Si la persona mueve la pantalla con el dedo, se sigue desde donde la deja.
    if (Math.abs(scrollY - puesto) > 2) y = scrollY;
    y += (Math.min(100, ahora - antes) / 1000) * vista.scroll * 4 * vista.tamano;
    antes = ahora;
    scrollTo(0, y);
    puesto = scrollY;
    if (y >= tope()) return parar();
    rueda = requestAnimationFrame(rodar);
  }
  function parar() {
    cancelAnimationFrame(rueda);
    rueda = 0;
    $('#jugar').innerHTML = icono('tocar');
    $('#jugar').setAttribute('aria-label', 'Desplazar la letra');
  }
  function alternar() {
    if (rueda) return parar();
    if (tope() < 8) return avisar('La canción entera cabe en la pantalla.');
    if (scrollY >= tope() - 2) scrollTo(0, 0);
    y = puesto = scrollY;
    antes = performance.now();
    $('#jugar').innerHTML = icono('pausa');
    $('#jugar').setAttribute('aria-label', 'Parar el desplazamiento');
    rueda = requestAnimationFrame(rodar);
  }
  const acelerar = (d) => { vista.scroll = Math.min(20, Math.max(1, vista.scroll + d)); $('#vel').textContent = vista.scroll; guardar(); };
  $('#jugar').onclick = alternar;
  $('#lento').onclick = () => acelerar(-1);
  $('#rapido').onclick = () => acelerar(1);

  // Flechas y pedal: de sección en sección; sin secciones, casi una pantalla.
  function seccion(d) {
    const alto = $('#tira').offsetHeight + 12;
    const metas = [...cont.querySelectorAll('.hoja-seccion')].map((h) => h.getBoundingClientRect().top + scrollY - alto);
    const meta = d > 0 ? metas.find((m) => m > scrollY + 8) : metas.findLast((m) => m < scrollY - 8);
    const destino = Math.max(0, Math.min(tope(), meta ?? (metas.length && d < 0 ? 0 : scrollY + d * innerHeight * 0.7)));
    scrollTo(0, destino);
    y = puesto = scrollY;
  }

  // --- Escenario ------------------------------------------------------------------
  const pantallaCompleta = () => document.fullscreenElement || document.webkitFullscreenElement;
  function enEscenario(si) {
    document.body.classList.toggle('escenario', si);
    $('#escenario')?.setAttribute('aria-pressed', si);
    if (si && !$('#panel').hidden) $('#ver-panel').click();
  }
  async function alternarEscenario() {
    if (document.body.classList.contains('escenario')) {
      enEscenario(false);
      if (pantallaCompleta()) await document.exitFullscreen?.().catch(() => {});
      return;
    }
    enEscenario(true);
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch { /* iPhone y ordenadores no dejan girar o no tienen pantalla completa: basta con quitar lo que sobra */ }
  }
  const alSalir = () => { if (!pantallaCompleta()) enEscenario(false); };
  document.addEventListener('fullscreenchange', alSalir);
  $('#escenario').onclick = alternarEscenario;

  const sinTeclas = escucharTeclas({ alternar, siguiente: () => seccion(1), anterior: () => seccion(-1), mas: () => acelerar(1), menos: () => acelerar(-1) });
  pintar();
  mantenerEncendida(true);

  return () => {
    parar();
    sinTeclas();
    mantenerEncendida(false);
    document.removeEventListener('fullscreenchange', alSalir);
    document.body.classList.remove('escenario');
    if (pantallaCompleta()) document.exitFullscreen?.().catch(() => {});
    if (espera) { clearTimeout(espera); biblioteca.guardar(ficha).catch(() => {}); }
  };
}
