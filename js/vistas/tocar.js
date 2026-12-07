// Modo acompañamiento a pantalla completa.
import { icono, esc, rejilla } from '../ui.js';
import { montarCancion } from '../musica.js';
import { diagrama } from '../diagrama.js';
import { Reproductor } from '../reproductor.js';
import { mantenerEncendida } from '../pantalla.js';
import * as progreso from '../progreso.js';
import { listaCanciones } from './canciones.js';

const V_MIN = 0.5, V_MAX = 1.2;

export default function tocar(cont, datos, id) {
  const cancion = datos.cancion(id);
  if (!cancion) return listaCanciones(cont, datos);
  const aj = progreso.ajustes();
  let ritmo = datos.ritmo(cancion.ritmo);
  let velocidad = progreso.cancion(id).velocidad;
  let bucle = false;
  let actual = 0; // compás en el que estamos
  progreso.recordarUltimo({ ruta: `#/tocar/${id}`, titulo: cancion.titulo });

  const tieneVariante = Object.values(cancion.secciones).some((s) => s.compases.some((c) => c.split(' ').some((x) => datos.acorde(x).conCejilla)));
  const cambiar = (x) => (progreso.ajustes().conCejilla && datos.acorde(x).conCejilla) || x;
  let montada = montarCancion(cancion, cambiar);

  const compatibles = datos.ritmos.filter((r) => r.compas === cancion.compas);
  const opcion = (clave, rotulo) => `<label class="interruptor"><input type="checkbox" data-ajuste="${clave}"${aj[clave] ? ' checked' : ''}>${rotulo}</label>`;

  cont.innerHTML = `
    <div class="tocar" data-estado="parado">
      <header class="tocar-cab">
        <a class="boton-icono" href="#/cancion/${id}" aria-label="Volver">${icono('volver')}</a>
        <div><h1>${esc(cancion.titulo)}</h1><p>${esc(cancion.interprete)}</p></div>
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
            <div class="despues"><p>Después</p><p class="acorde-despues" id="despues"></p><div id="dibujo2"></div></div>
          </div>
          <div class="pulsos" id="pulsos">${Array.from({ length: cancion.compas }, () => '<i></i>').join('')}</div>
          <div id="rejilla"></div>
        </div>
        <div class="tocar-der">
          <p class="letra" id="letra" hidden></p>
          <div class="tramos" id="tramos" role="group" aria-label="Secciones"></div>
          <ol class="compases" id="compases" aria-label="Compases de la sección"></ol>
          <details class="opciones"><summary>${icono('ajustes')}Opciones</summary>
            <div class="opciones-lista">
              ${opcion('guitarra', 'Guitarra')}${opcion('percusion', 'Percusión')}${opcion('metronomo', 'Metrónomo')}${opcion('cuenta', 'Cuenta previa')}
              ${tieneVariante ? opcion('conCejilla', 'Fa y Sim con cejilla de dedo') : ''}
              ${cancion.cejilla ? opcion('capo', `Llevo la cejilla puesta en el traste ${cancion.cejilla}`) : ''}
              <label class="campo">Rasgueo<select id="ritmo">${compatibles.map((r) => `<option value="${r.id}"${r === ritmo ? ' selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select></label>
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
  const rep = new Reproductor({ compases: montada.compases, ritmo, bpm: cancion.bpm, acorde: datos.acorde });
  const aplicarAjustes = () => {
    const a = progreso.ajustes();
    rep.guitarra = a.guitarra;
    rep.percusion = a.percusion;
    rep.metronomo = a.metronomo;
    rep.cuenta = a.cuenta;
    rep.cejilla = a.capo ? cancion.cejilla : 0;
  };
  aplicarAjustes();
  rep.velocidad = velocidad;

  // --- Pintado -------------------------------------------------------------
  let pintado = {}; // lo último que se dibujó, para no repetir trabajo en cada pulso
  const tramoDe = (c) => montada.tramos[montada.compases[c].tramo];

  function pintarAcordes(idAcorde, idDespues) {
    if (pintado.acorde !== idAcorde) {
      const a = datos.acorde(idAcorde);
      $('#acorde').innerHTML = `${esc(a.nombre)} <small>${esc(a.americano)}</small>`;
      $('#dibujo').innerHTML = diagrama(a);
      pintado.acorde = idAcorde;
    }
    if (pintado.despues !== idDespues) {
      const d = idDespues && datos.acorde(idDespues);
      $('#despues').textContent = d ? d.nombre : 'Fin';
      $('#dibujo2').innerHTML = d ? diagrama(d) : '';
      pintado.despues = idDespues;
    }
  }

  // Primer acorde distinto del actual que va a sonar.
  function acordeDespues(c, pulso) {
    const ahora = montada.compases[c].pulsos[pulso];
    let i = c, p = pulso;
    for (let k = 0; k < 400; k++) {
      p++;
      if (p >= cancion.compas) { p = 0; i = rep.compasSiguiente(i); }
      if (i === null) return null;
      if (montada.compases[i].pulsos[p] !== ahora) return montada.compases[i].pulsos[p];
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
    $('#compases').innerHTML = montada.compases.slice(t.desde, t.hasta + 1).map((x, i) => {
      const grupo = x.pulsos.filter((a, k) => k === 0 || a !== x.pulsos[k - 1]);
      return `<li><button type="button" data-compas="${t.desde + i}">${grupo.map((a) => esc(datos.acorde(a).nombre)).join(' · ')}</button></li>`;
    }).join('');
    $('#letra').hidden = !t.letra;
    $('#letra').innerHTML = t.letra ? t.letra.map(esc).join('<br>') : '';
  }

  function pintarCompas(c) {
    pintarTramo(c);
    $('#compases').querySelectorAll('button').forEach((b) => b.classList.toggle('ahora', Number(b.dataset.compas) === c));
    raiz.dataset.compas = c;
  }

  function pintarTramos() {
    $('#tramos').innerHTML = montada.tramos.map((t, i) => `<button type="button" data-tramo="${i}" aria-pressed="false">${esc(t.nombre)}</button>`).join('');
  }

  function pintarVelocidad() {
    $('#porciento').textContent = `${Math.round(velocidad * 100)} %`;
    $('#bpm').textContent = `${Math.round(cancion.bpm * velocidad)} BPM`;
    $('#lento').disabled = velocidad <= V_MIN;
    $('#rapido').disabled = velocidad >= V_MAX;
  }

  function pintarRejilla() { $('#rejilla').innerHTML = rejilla(ritmo); }

  function irA(c) {
    actual = c;
    pintarCompas(c);
    pintarAcordes(montada.compases[c].pulsos[0], acordeDespues(c, 0));
  }

  // --- Reproducción --------------------------------------------------------
  const pulsos = [...$('#pulsos').children];
  const marcarPulso = (n) => pulsos.forEach((p, i) => p.classList.toggle('si', i === n));

  rep.alContar = (n) => {
    raiz.dataset.estado = 'cuenta';
    $('#cuenta').hidden = false;
    $('#cuenta').textContent = n;
    marcarPulso(n - 1);
  };
  rep.alPaso = ({ compas, paso, pulso, acorde }) => {
    if (raiz.dataset.estado !== 'sonando') raiz.dataset.estado = 'sonando';
    $('#cuenta').hidden = true;
    if (compas !== actual || paso === 0) { actual = compas; pintarCompas(compas); }
    if (paso % ritmo.subdivision === 0) {
      pintarAcordes(acorde, acordeDespues(compas, pulso));
      marcarPulso(pulso);
    }
    $('#rejilla').querySelectorAll('.paso').forEach((p, i) => p.classList.toggle('ahora', i === paso));
    raiz.dataset.paso = paso;
  };
  rep.alParar = () => {
    raiz.dataset.estado = 'parado';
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

  // --- Mandos --------------------------------------------------------------
  $('#jugar').onclick = () => (rep.sonando ? rep.parar() : arrancar());
  $('#bucle').onclick = () => {
    bucle = !bucle;
    $('#bucle').setAttribute('aria-pressed', bucle);
    ponerBucle();
  };
  const variar = (d) => {
    velocidad = Math.min(V_MAX, Math.max(V_MIN, Math.round((velocidad + d) * 20) / 20));
    rep.velocidad = velocidad;
    progreso.guardarCancion(id, { velocidad });
    pintarVelocidad();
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
  cont.querySelectorAll('[data-ajuste]').forEach((i) => {
    i.onchange = () => {
      progreso.ajustar(i.dataset.ajuste, i.checked);
      aplicarAjustes();
      if (i.dataset.ajuste !== 'conCejilla') return;
      montada = montarCancion(cancion, cambiar);
      rep.compases = montada.compases;
      pintado = {};
      pintarTramos();
      irA(actual);
    };
  });
  $('#ritmo').onchange = (e) => {
    const sonaba = rep.sonando;
    rep.parar();
    ritmo = datos.ritmo(e.target.value);
    rep.ritmo = ritmo;
    pintarRejilla();
    if (sonaba) arrancar();
  };
  const teclas = (e) => {
    if (e.target.closest('input, select, summary')) return;
    if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); $('#jugar').click(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); variar(0.05); }
    if (e.key === 'ArrowDown') { e.preventDefault(); variar(-0.05); }
  };
  document.addEventListener('keydown', teclas);

  pintarTramos();
  pintarRejilla();
  pintarVelocidad();
  irA(0);

  return () => {
    rep.parar(false);
    mantenerEncendida(false);
    document.removeEventListener('keydown', teclas);
  };
}
