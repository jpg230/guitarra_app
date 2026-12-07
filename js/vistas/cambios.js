// Un minuto de cambios entre dos acordes: cuenta, récord y gráfica.
import { icono, esc, cabecera } from '../ui.js';
import { diagrama } from '../diagrama.js';
import { pintarCambio } from './cambio.js';
import { mantenerEncendida } from '../pantalla.js';
import * as audio from '../audio.js';
import * as progreso from '../progreso.js';

const DURACION = 60;
const AYUDA = 'Pulsa y tendrás tres segundos para prepararte';

export default function cambios(cont, datos, a = 'mim', b = 'lam') {
  if (!datos.acorde(a) || !datos.acorde(b)) [a, b] = ['mim', 'lam'];
  let total = 0, fin = 0, espera = null, reloj = null, estado = 'listo', segundo = -1;

  const selector = (id, rotulo, valor) => `<label class="campo">${rotulo}<select id="sel-${id}">${datos.acordes.map((x) => `<option value="${x.id}"${x.id === valor ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>`;

  cont.innerHTML = cabecera('Un minuto de cambios', { volver: '#/leccion/cambios', sub: 'Un rasgueo en cada acorde, sin parar.' }) + `
    <div class="cambios">
      <div class="cambios-elegir">${selector('a', 'De', a)}${selector('b', 'a', b)}</div>
      <div class="cambios-dibujos">${[a, b].map((x) => `<div><b>${esc(datos.acorde(x).nombre)}</b>${diagrama(datos.acorde(x))}</div>`).join('')}</div>
      <details class="opciones" id="como"><summary>${icono('mano')}Cómo se hace este cambio</summary><div class="pestanas" role="group" aria-label="Sentido">${[[a, b], [b, a]].map(([x, y], i) => `<button type="button" data-sentido="${i}" aria-pressed="${i === 0}">De ${esc(datos.acorde(x).nombre)} a ${esc(datos.acorde(y).nombre)}</button>`).join('')}</div><div id="animacion"></div></details>
      <p class="cambios-tiempo" role="timer"><b id="segundos">${DURACION}</b> segundos</p>
      <button type="button" class="contador" id="contador"><strong id="total">Empezar</strong><small id="ayuda">${AYUDA}</small></button>
      <div id="resultado"></div>
      <section id="historial"></section>
    </div>`;
  const $ = (s) => cont.querySelector(s);
  const pitar = (fuerte) => audio.clic(audio.contexto().currentTime + 0.02, fuerte);

  for (const x of ['a', 'b']) {
    $(`#sel-${x}`).onchange = () => { location.hash = `#/cambios/${$('#sel-a').value}/${$('#sel-b').value}`; };
  }

  let quitarAnimacion = () => {};
  const animar = (al) => {
    quitarAnimacion();
    cont.querySelectorAll('[data-sentido]').forEach((x) => x.setAttribute('aria-pressed', Number(x.dataset.sentido) === al));
    const [x, y] = al ? [b, a] : [a, b];
    quitarAnimacion = pintarCambio($('#animacion'), datos.acorde(x), datos.acorde(y));
  };
  $('#como').ontoggle = () => ($('#como').open ? animar(0) : quitarAnimacion());
  cont.querySelectorAll('[data-sentido]').forEach((x) => { x.onclick = () => animar(Number(x.dataset.sentido)); });

  function historial() {
    const m = progreso.marcas(a, b);
    $('#historial').innerHTML = m.length
      ? `<h2>Tu progreso</h2><p>Récord: <b>${progreso.record(a, b)}</b> cambios por minuto, en ${m.length} ${m.length === 1 ? 'intento' : 'intentos'}.</p>${grafica(m)}`
      : '<p class="nota">Aquí verás tu progreso con esta pareja.</p>';
  }

  function preparar() {
    audio.despertar();
    estado = 'preparando';
    total = 0;
    mantenerEncendida(true);
    $('#resultado').innerHTML = '';
    $('#ayuda').textContent = 'Coloca la mano en el primer acorde';
    let n = 3;
    const bajar = () => {
      if (n === 0) return arrancar();
      $('#total').textContent = n--;
      pitar(false);
      espera = setTimeout(bajar, 1000);
    };
    bajar();
  }

  function arrancar() {
    estado = 'corriendo';
    fin = performance.now() + DURACION * 1000;
    pitar(true);
    $('#total').textContent = 0;
    $('#ayuda').textContent = 'Toca aquí (o la barra espaciadora) en cada cambio, o cuéntalos tú y anótalos al final';
    reloj = setInterval(() => {
      const quedan = Math.max(0, Math.ceil((fin - performance.now()) / 1000));
      if (quedan === segundo) return;
      segundo = quedan;
      $('#segundos').textContent = quedan;
      if (quedan === 0) acabar();
      else if (quedan <= 3) pitar(false);
    }, 100);
  }

  function acabar() {
    clearInterval(reloj);
    estado = 'fin';
    mantenerEncendida(false);
    pitar(true);
    $('#contador').disabled = true;
    $('#ayuda').textContent = '¡Tiempo!';
    const previo = progreso.record(a, b);
    $('#resultado').innerHTML = `
      <p>¿Cuántos cambios limpios te han salido?</p>
      <div class="ajuste"><button type="button" data-d="-1" aria-label="Uno menos">${icono('menos')}</button><input id="n" type="number" inputmode="numeric" min="0" max="300" value="${total}" aria-label="Cambios"><button type="button" data-d="1" aria-label="Uno más">${icono('mas')}</button></div>
      <div class="botones centro"><button type="button" class="boton principal grande" id="guardar">Guardar</button><button type="button" class="boton grande" id="descartar">Descartar</button></div>`;
    const campo = $('#n');
    $('#resultado').querySelectorAll('[data-d]').forEach((x) => {
      x.onclick = () => { campo.value = Math.max(0, Number(campo.value) + Number(x.dataset.d)); };
    });
    $('#guardar').onclick = () => {
      const n = Math.min(300, Math.max(0, Math.round(Number(campo.value) || 0)));
      progreso.anotarMarca(a, b, n);
      reiniciar();
      $('#resultado').innerHTML = `<p class="consejo">${n > previo ? `¡Nuevo récord: ${n}!` : `Anotado: ${n}. Tu récord sigue en ${previo}.`}</p>`;
      historial();
    };
    $('#descartar').onclick = () => { reiniciar(); $('#resultado').innerHTML = ''; };
  }

  function reiniciar() {
    estado = 'listo';
    $('#contador').disabled = false;
    $('#total').textContent = 'Empezar';
    $('#ayuda').textContent = AYUDA;
    $('#segundos').textContent = DURACION;
  }

  const pulsar = () => {
    if (estado === 'listo') preparar();
    else if (estado === 'corriendo') $('#total').textContent = ++total;
  };
  $('#contador').onclick = pulsar;

  // La barra cuenta al bajar; se anula al soltar para que el botón no cuente otra vez.
  const tecla = (e) => {
    if (e.key !== ' ' || estado !== 'corriendo') return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) pulsar();
  };
  document.addEventListener('keydown', tecla);
  document.addEventListener('keyup', tecla);
  historial();
  return () => {
    quitarAnimacion();
    clearTimeout(espera);
    clearInterval(reloj);
    mantenerEncendida(false);
    document.removeEventListener('keydown', tecla);
    document.removeEventListener('keyup', tecla);
  };
}

function grafica(marcas) {
  const m = marcas.slice(-20);
  const u = m.length - 1;
  const W = 360, H = 180, izq = 32, der = 40, arr = 18, aba = 28;
  const tope = Math.max(10, Math.ceil(Math.max(...m.map((x) => x.n)) / 10) * 10);
  const px = (i) => izq + (u === 0 ? (W - izq - der) / 2 : (i * (W - izq - der)) / u);
  const py = (n) => arr + (1 - n / tope) * (H - arr - aba);
  const fecha = (x) => new Date(x.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  const ejes = [0, tope / 2, tope].map((v) => `<line class="g-eje" x1="${izq}" x2="${W - der}" y1="${py(v)}" y2="${py(v)}"/><text class="g-texto" x="${izq - 8}" y="${py(v) + 4}" text-anchor="end">${v}</text>`).join('');
  return `<svg class="grafica" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cambios por minuto en los últimos intentos: ${m.map((x) => x.n).join(', ')}">${ejes}
    <polyline class="g-linea" points="${m.map((x, i) => `${px(i).toFixed(1)},${py(x.n).toFixed(1)}`).join(' ')}"/>
    ${m.map((x, i) => `<circle class="g-punto" cx="${px(i).toFixed(1)}" cy="${py(x.n).toFixed(1)}" r="4.5"><title>${fecha(x)}: ${x.n}</title></circle>`).join('')}
    <text class="g-valor" x="${px(u) + 10}" y="${py(m[u].n) + 6}">${m[u].n}</text>
    <text class="g-texto" x="${px(0)}" y="${H - 6}" text-anchor="${u === 0 ? 'middle' : 'start'}">${fecha(m[0])}</text>${u ? `<text class="g-texto" x="${px(u)}" y="${H - 6}" text-anchor="end">${fecha(m[u])}</text>` : ''}
  </svg>`;
}
