// Modo acompañamiento a pantalla completa, para canciones incluidas y de la biblioteca.
import { icono, esc, rejilla, cabecera } from '../ui.js';
import { diagrama } from '../diagrama.js';
import { Reproductor } from '../reproductor.js';
import { mantenerEncendida } from '../pantalla.js';
import { escucharTeclas } from '../teclas.js';
import { obraSinFicha, cargarObra } from '../obra.js';
import { compasHTML, letraHTML } from './hoja.js';
import { ventanaCambio } from './cambio.js';
import * as progreso from '../progreso.js';
import * as biblioteca from '../biblioteca.js';

const V_MIN = 0.5, V_MAX = 1.2;
const POR_ACORDE = { 0.5: 'medio compás', 1: 'un compás', 2: 'dos compases', 4: 'cuatro compases' };

export default function tocar(cont, datos, id) {
  const obra = obraSinFicha(datos, id);
  if (obra) return montar(cont, datos, obra);
  let vivo = true, limpiar = null;
  cont.innerHTML = '<h1 class="oculto">Tocar</h1><p class="cargando">Cargando…</p>';
  cargarObra(datos, id).then((o) => {
    if (!vivo) return;
    if (!o) cont.innerHTML = `${cabecera('No encuentro esa canción', { volver: '#/canciones' })}<p>Puede que la hayas borrado o que esté en otro dispositivo.</p>`;
    else if (!o.hoja.cambios.length) cont.innerHTML = `${cabecera(esc(o.titulo), { volver: o.volver })}<p>Esta canción no tiene acordes que acompañar.</p>`;
    else limpiar = montar(cont, datos, o);
  });
  return () => { vivo = false; limpiar?.(); };
}

function montar(cont, datos, obra) {
  const { id } = obra;
  const aj = progreso.ajustes();
  let forzado = null; // ritmo elegido a mano; null = el de cada sección
  let velocidad = progreso.cancion(id).velocidad;
  let bucle = false;
  let actual = 0; // compás en el que estamos
  progreso.recordarUltimo({ ruta: `#/tocar/${id}`, titulo: obra.titulo });

  const montada0 = () => obra.montar({ ritmo: forzado, conCejilla: progreso.ajustes().conCejilla });
  let montada = montada0();
  const tieneVariante = !obra.propia && montada.compases.some((c) => c.ranuras.some((r) => r.acorde && (datos.acorde(r.acorde).conCejilla || datos.acordes.some((x) => x.conCejilla === r.acorde))));
  const compatibles = datos.ritmos.filter((r) => r.compas === obra.compas || (r.compas === 3 && obra.compas === 6));
  const nombre = (a) => obra.nombre(a);
  const opcion = (clave, rotulo) => `<label class="interruptor"><input type="checkbox" data-ajuste="${clave}"${aj[clave] ? ' checked' : ''}>${rotulo}</label>`;

  cont.innerHTML = `
    <div class="tocar${obra.hoja ? ' con-letra' : ''}" data-estado="parado">
      <header class="tocar-cab">
        <a class="boton-icono" href="${obra.volver}" aria-label="Volver">${icono('volver')}</a>
        <div><h1>${esc(obra.titulo)}</h1><p>${esc(obra.artista)}</p></div>
      </header>
      <div class="tocar-cuerpo">
        <div class="tocar-izq">
          <div class="escena">
            <div class="actual">
              <p class="tramo-nombre" id="tramo"></p>
              <p class="acorde-ahora" id="acorde"></p>
              <div id="dibujo"></div>
              <p class="cuenta-atras" id="cuenta" hidden></p>
            </div>
            <button type="button" class="despues" id="ver-cambio"><span>Después</span><span class="acorde-despues" id="despues"></span><span id="dibujo2"></span><span class="ver-cambio">${icono('mano')}Cómo cambiar</span></button>
          </div>
          <div class="pulsos" id="pulsos" aria-hidden="true">${Array.from({ length: obra.compas }, () => '<i></i>').join('')}</div>
          <div id="rejilla"></div>
        </div>
        <div class="tocar-der">
          ${obra.hoja ? `<div class="letra letra-viva" id="letra" tabindex="0" role="region" aria-label="Letra">${letraHTML(obra.hoja.bloques, obra.escribir, { tab: () => '' })}</div>` : ''}
          <div class="tramos" id="tramos" role="group" aria-label="Secciones"></div>
          <ol class="hoja-compases" id="compases" aria-label="Compases de la sección"></ol>
          <details class="opciones"><summary>${icono('ajustes')}Opciones</summary>
            <div class="opciones-lista">
              ${opcion('guitarra', 'Guitarra')}${opcion('percusion', 'Percusión')}${opcion('metronomo', 'Metrónomo')}${opcion('cuenta', 'Cuenta previa')}
              ${tieneVariante ? opcion('conCejilla', 'Fa y Sim con cejilla de dedo') : ''}
              ${obra.cejilla ? opcion('capo', `Llevo la cejilla puesta en el traste ${obra.cejilla}`) : ''}
              <label class="campo">Mano derecha<select id="ritmo">${obra.propia ? '' : '<option value="">Como está escrita</option>'}${compatibles.map((r) => `<option value="${r.id}"${obra.propia && r.id === obra.ritmo ? ' selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select></label>
              ${obra.propia ? `<label class="campo">Cada acorde dura<select id="por-acorde">${Object.entries(POR_ACORDE).sort((a, b) => a[0] - b[0]).map(([v, t]) => `<option value="${v}"${Number(v) === obra.ficha.compasesPorAcorde ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
              <label class="campo">Tempo<input type="number" id="tempo" min="40" max="220" inputmode="numeric" value="${obra.bpm}"></label>` : ''}
              <p class="nota">Con teclado o pedal: espacio para tocar o parar, flechas para cambiar de sección, + y − para la velocidad.</p>
            </div>
          </details>
        </div>
      </div>
      <footer class="mandos">
        <button type="button" class="mando" id="bucle" aria-pressed="false">${icono('bucle')}<span>Repetir sección</span></button>
        <div class="velocidad" role="group" aria-label="Velocidad">
          <button type="button" id="lento" aria-label="Más despacio">${icono('menos')}</button>
          <p><b id="porciento"></b><small id="bpm"></small></p>
          <button type="button" id="rapido" aria-label="Más deprisa">${icono('mas')}</button>
        </div>
        <button type="button" class="jugar" id="jugar" aria-label="Tocar">${icono('tocar')}</button>
      </footer>
    </div>`;

  const $ = (s) => cont.querySelector(s);
  const raiz = $('.tocar');
  const rep = new Reproductor({ compases: montada.compases, bpm: obra.bpm, acorde: datos.acorde });
  const aplicarAjustes = () => {
    const a = progreso.ajustes();
    rep.guitarra = a.guitarra;
    rep.percusion = a.percusion;
    rep.metronomo = a.metronomo;
    rep.cuenta = a.cuenta;
    rep.cejilla = a.capo ? obra.cejilla : 0;
  };
  aplicarAjustes();
  rep.velocidad = velocidad;

  // --- Pintado -------------------------------------------------------------
  let pintado = {}; // lo último que se dibujó, para no repetir trabajo en cada pulso
  const tramoDe = (c) => montada.tramos[montada.compases[c].tramo];
  const primerAcorde = (c) => montada.compases[c].ranuras.find((r) => r.acorde)?.acorde ?? null;

  function pintarAcordes(idAcorde, idDespues) {
    if (idAcorde && pintado.acorde !== idAcorde) {
      const a = datos.acorde(idAcorde);
      $('#acorde').innerHTML = `${esc(nombre(idAcorde))} <small>${esc(a.americano)}</small>`;
      $('#dibujo').innerHTML = diagrama(a);
      pintado.acorde = idAcorde;
    }
    if (pintado.despues !== idDespues) {
      const d = idDespues && datos.acorde(idDespues);
      $('#despues').textContent = d ? nombre(idDespues) : rep.bucle ? 'Igual' : 'Fin';
      $('#dibujo2').innerHTML = d ? diagrama(d) : '';
      pintado.despues = idDespues;
    }
  }

  // Primer acorde distinto del actual que va a sonar.
  function acordeDespues(c, pulso) {
    const ahora = montada.compases[c].ranuras[pulso * 2].acorde;
    let i = c, r = pulso * 2;
    for (let k = 0; k < 800; k++) {
      r++;
      if (r >= montada.compases[i].ranuras.length) { r = 0; i = rep.compasSiguiente(i); }
      if (i === null) return null;
      const a = montada.compases[i].ranuras[r].acorde;
      if (a && a !== ahora) return a;
    }
    return null;
  }

  function pintarTramo(c) {
    const t = tramoDe(c);
    if (pintado.tramo === t) return;
    pintado.tramo = t;
    $('#tramo').textContent = t.nombre;
    $('#tramos').querySelectorAll('button').forEach((b, i) => {
      const es = montada.tramos[i] === t;
      b.setAttribute('aria-pressed', es);
      if (es) $('#tramos').scrollTo({ left: b.offsetLeft - 60, behavior: 'smooth' });
    });
    $('#compases').innerHTML = montada.compases.slice(t.desde, t.hasta + 1).map((x, i) => compasHTML(x, nombre, { indice: t.desde + i })).join('');
    const r = montada.compases[c].ritmo;
    if (pintado.ritmo !== r) {
      pintado.ritmo = r;
      $('#rejilla').innerHTML = rejilla(r);
    }
  }

  function pintarCompas(c) {
    pintarTramo(c);
    $('#compases').querySelectorAll('button').forEach((b) => {
      const es = Number(b.dataset.compas) === c;
      if (es !== b.classList.contains('ahora')) b.classList.toggle('ahora', es);
    });
    raiz.dataset.compas = c;
  }

  function pintarLetra(cambio) {
    if (!obra.hoja || pintado.cambio === cambio) return;
    pintado.cambio = cambio;
    const caja = $('#letra');
    caja.querySelector('.sil.ahora')?.classList.remove('ahora');
    const s = caja.querySelector(`[data-cambio="${cambio}"]`)?.closest('.sil');
    if (!s) return;
    s.classList.add('ahora');
    const y = s.getBoundingClientRect().top - caja.getBoundingClientRect().top + caja.scrollTop;
    caja.scrollTo({ top: y - caja.clientHeight * 0.3, behavior: 'smooth' });
  }

  function pintarTramos() {
    $('#tramos').innerHTML = montada.tramos.map((t, i) => `<button type="button" data-tramo="${i}" aria-pressed="false">${esc(t.nombre)}</button>`).join('');
  }

  function pintarVelocidad() {
    $('#porciento').textContent = `${Math.round(velocidad * 100)} %`;
    $('#bpm').textContent = `${Math.round(rep.bpm * velocidad)} BPM`;
    $('#lento').disabled = velocidad <= V_MIN;
    $('#rapido').disabled = velocidad >= V_MAX;
  }

  function irA(c) {
    actual = c;
    pintarCompas(c);
    pintarAcordes(primerAcorde(c), acordeDespues(c, 0));
    pintarLetra(montada.compases[c].ranuras[0].cambio);
  }

  // --- Reproducción --------------------------------------------------------
  const pulsos = [...$('#pulsos').children];
  const marcarPulso = (n) => {
    pulsos.forEach((p, i) => p.classList.toggle('si', i === n));
    $('#compases').querySelector('i.si')?.classList.remove('si');
    if (n >= 0) $('#compases').querySelector(`.ahora [data-pulso="${n}"]`)?.classList.add('si');
  };

  rep.alContar = (n) => {
    raiz.dataset.estado = 'cuenta';
    $('#cuenta').hidden = false;
    $('#cuenta').textContent = n;
    marcarPulso(n - 1);
  };
  rep.alPaso = ({ compas, paso, pulso, acorde }) => {
    if (raiz.dataset.estado !== 'sonando') raiz.dataset.estado = 'sonando';
    $('#cuenta').hidden = true;
    const nuevo = compas !== actual || raiz.dataset.paso === undefined;
    if (nuevo || pintado.entero !== compas) { actual = compas; pintado.entero = compas; pintarCompas(compas); }
    const r = montada.compases[compas].ranuras[pulso * 2];
    if (pintado.pulso !== pulso || nuevo) {
      pintado.pulso = pulso;
      marcarPulso(pulso);
      pintarLetra(r.cambio);
    }
    pintarAcordes(acorde, acordeDespues(compas, pulso));
    $('#rejilla').querySelector('.paso.ahora')?.classList.remove('ahora');
    $('#rejilla').querySelector(`[data-paso="${paso}"]`)?.classList.add('ahora');
    raiz.dataset.paso = paso;
  };
  rep.alParar = () => {
    raiz.dataset.estado = 'parado';
    pintado.entero = pintado.pulso = null;
    $('#cuenta').hidden = true;
    $('#jugar').innerHTML = icono('tocar');
    $('#jugar').setAttribute('aria-label', 'Tocar');
    $('#rejilla').querySelectorAll('.ahora').forEach((p) => p.classList.remove('ahora'));
    marcarPulso(-1);
    mantenerEncendida(false);
    if (rep.fin) progreso.guardarCancion(id, { veces: progreso.cancion(id).veces + 1 });
    // Al parar se vuelve al principio de la sección (o de la canción, si se ha acabado).
    irA(rep.fin ? 0 : tramoDe(actual).desde);
  };

  function arrancar(cuenta) {
    $('#jugar').innerHTML = icono('parar');
    $('#jugar').setAttribute('aria-label', 'Parar');
    raiz.dataset.estado = 'cuenta';
    mantenerEncendida(true);
    rep.iniciar(actual, cuenta);
  }

  function ponerBucle() {
    const t = tramoDe(actual);
    rep.bucle = bucle ? { desde: t.desde, hasta: t.hasta } : null;
  }

  function saltar(c) {
    const sonaba = rep.sonando;
    rep.parar(false);
    actual = c;
    ponerBucle();
    irA(c);
    if (sonaba) arrancar(false);
  }

  function rehacer() {
    const sonaba = rep.sonando;
    rep.parar(false);
    const t = montada.compases[actual]?.tramo ?? 0;
    montada = montada0();
    rep.compases = montada.compases;
    pintado = {};
    pintarTramos();
    actual = montada.tramos[Math.min(t, montada.tramos.length - 1)].desde;
    ponerBucle();
    irA(actual);
    raiz.dataset.estado = 'parado';
    if (sonaba) arrancar(false);
  }

  // --- Mandos --------------------------------------------------------------
  const alternar = () => (rep.sonando ? rep.parar() : arrancar());
  const variar = (d) => {
    velocidad = Math.min(V_MAX, Math.max(V_MIN, Math.round((velocidad + d) * 20) / 20));
    rep.velocidad = velocidad;
    progreso.guardarCancion(id, { velocidad });
    pintarVelocidad();
  };
  const seccion = (d) => {
    const t = montada.compases[actual].tramo;
    // Hacia atrás, si la sección ya ha avanzado, primero se vuelve a su principio.
    const otra = d < 0 && actual > montada.tramos[t].desde ? t : t + d;
    if (montada.tramos[otra]) saltar(montada.tramos[otra].desde);
  };
  $('#jugar').onclick = alternar;
  $('#bucle').onclick = () => {
    bucle = !bucle;
    $('#bucle').setAttribute('aria-pressed', bucle);
    ponerBucle();
  };
  $('#lento').onclick = () => variar(-0.05);
  $('#rapido').onclick = () => variar(0.05);
  $('#tramos').onclick = (e) => {
    const b = e.target.closest('[data-tramo]');
    if (b) saltar(montada.tramos[b.dataset.tramo].desde);
  };
  $('#compases').onclick = (e) => {
    const b = e.target.closest('[data-compas]');
    if (b) saltar(Number(b.dataset.compas));
  };
  $('#letra')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cambio]');
    const c = b && montada.compases.findIndex((x) => x.ranuras.some((r) => r.cambio === Number(b.dataset.cambio)));
    if (b && c >= 0) saltar(c);
  });
  $('#ver-cambio').onclick = () => {
    if (!pintado.despues) return;
    if (rep.sonando) rep.parar();
    const a = pintado.acorde, b = pintado.despues;
    if (a && b) ventanaCambio({ ...datos.acorde(a), nombre: nombre(a) }, { ...datos.acorde(b), nombre: nombre(b) });
  };
  cont.querySelectorAll('[data-ajuste]').forEach((i) => {
    i.onchange = () => {
      progreso.ajustar(i.dataset.ajuste, i.checked);
      aplicarAjustes();
      if (i.dataset.ajuste === 'conCejilla') rehacer();
    };
  });
  $('#ritmo').onchange = (e) => { forzado = e.target.value ? datos.ritmo(e.target.value) : null; rehacer(); };
  if (obra.propia) {
    $('#por-acorde').onchange = async (e) => {
      obra.ficha.compasesPorAcorde = Number(e.target.value);
      rehacer();
      await biblioteca.guardar(obra.ficha);
    };
    $('#tempo').onchange = async (e) => {
      obra.ficha.bpm = rep.bpm = Math.min(220, Math.max(40, Number(e.target.value) || obra.bpm));
      e.target.value = rep.bpm;
      pintarVelocidad();
      await biblioteca.guardar(obra.ficha);
    };
  }
  const sinTeclas = escucharTeclas({ alternar, siguiente: () => seccion(1), anterior: () => seccion(-1), mas: () => variar(0.05), menos: () => variar(-0.05) });

  pintarTramos();
  pintarVelocidad();
  irA(0);

  return () => {
    rep.parar(false);
    mantenerEncendida(false);
    sinTeclas();
  };
}
