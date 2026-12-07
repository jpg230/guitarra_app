// Afinador por micrófono. El permiso se pide al abrir esta pantalla y el micrófono se apaga al salir.
import { icono, cabecera } from '../ui.js';
import { AFINACION, NOMBRE_CUERDA, frecuencia, midiDe, nombreNota } from '../musica.js';
import { detectarTono } from '../tono.js';
import { mantenerEncendida } from '../pantalla.js';
import * as audio from '../audio.js';

const TOLERANCIA = 5; // centésimas de semitono que se dan por buenas

export default function afinador(cont) {
  let flujo = null, fuente = null, reloj = null, vivo = true;
  let fija = null;      // cuerda elegida a mano; null = automática
  let pausaHasta = 0;   // mientras suena la nota de referencia no se escucha
  const ultimas = [];

  const marcas = Array.from({ length: 21 }, (_, i) => {
    const largo = i % 10 === 0 ? 24 : i % 5 === 0 ? 17 : 10;
    return `<line class="${i === 10 ? 'a-centro' : 'a-marca'}" x1="160" y1="18" x2="160" y2="${18 + largo}" transform="rotate(${-60 + i * 6} 160 178)"/>`;
  }).join('');

  cont.innerHTML = cabecera('Afinador', { sub: 'Toca una cuerda y deja que suene.' }) + `
    <div class="afinador" data-estado="espera">
      <svg class="aguja" viewBox="0 0 320 192" aria-hidden="true">${marcas}
        <text class="a-rotulo" x="26" y="186">baja</text><text class="a-rotulo" x="294" y="186" text-anchor="end">alta</text>
        <g id="aguja"><path class="a-aguja" d="M160 34 L165 178 L155 178 Z"/></g><circle class="a-eje" cx="160" cy="178" r="9"/>
      </svg>
      <p class="afinador-nota" id="nota">–</p>
      <p class="afinador-guia" id="guia" role="status">Pidiendo permiso para usar el micrófono…</p>
      <div class="cuerdas" role="group" aria-label="Cuerdas">
        <button type="button" data-c="auto" aria-pressed="true"><b>Auto</b><small>detectar</small></button>
        ${AFINACION.map((_, i) => `<button type="button" data-c="${i}" aria-pressed="false"><b>${NOMBRE_CUERDA[i]}</b><small>${6 - i}.ª</small></button>`).join('')}
      </div>
      <div class="botones centro">
        <button type="button" class="boton grande principal" id="micro" hidden>${icono('micro')}Activar el micrófono</button>
        <button type="button" class="boton grande" id="oir" disabled>${icono('sonido')}Oír la nota</button>
      </div>
      <p class="nota">Elige una cuerda para afinarla a oído con «Oír la nota» o para que el afinador se fije solo en ella. Nada de lo que oye el micrófono sale de tu dispositivo.</p>
    </div>`;
  const $ = (s) => cont.querySelector(s);
  const raiz = $('.afinador');
  const girar = (cents) => { $('#aguja').style.transform = `rotate(${Math.max(-60, Math.min(60, cents * 1.2))}deg)`; };

  function esperar() {
    ultimas.length = 0;
    raiz.dataset.estado = 'oyendo';
    $('#guia').textContent = 'Te escucho. Toca una cuerda.';
    $('#nota').textContent = '–';
    girar(0);
    marcar(null);
  }

  function fallo(texto) {
    raiz.dataset.estado = 'fallo';
    $('#guia').textContent = texto;
  }

  async function abrir() {
    $('#micro').hidden = true;
    if (!navigator.mediaDevices?.getUserMedia) return fallo('Este navegador no da acceso al micrófono. Puedes afinar a oído: elige una cuerda y pulsa «Oír la nota».');
    try {
      const f = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!vivo) return f.getTracks().forEach((t) => t.stop());
      flujo = f;
    } catch (e) {
      if (!vivo) return;
      fallo(e.name === 'NotAllowedError'
        ? 'Sin permiso para el micrófono. Actívalo en los permisos de la página o de la aplicación y vuelve a intentarlo.'
        : 'No encuentro ningún micrófono. Puedes afinar a oído: elige una cuerda y pulsa «Oír la nota».');
      $('#micro').hidden = false;
      return;
    }
    const ctx = audio.contexto();
    // Sin un toque previo el navegador deja el audio en pausa: se ofrece el botón.
    const comprobar = () => { if (vivo) $('#micro').hidden = ctx.state === 'running'; };
    audio.despertar().then(comprobar);
    setTimeout(comprobar, 400);

    fuente = ctx.createMediaStreamSource(flujo);
    const grave = ctx.createBiquadFilter();
    grave.type = 'lowpass';
    grave.frequency.value = 900;
    const an = ctx.createAnalyser();
    an.fftSize = 4096;
    fuente.connect(grave).connect(an);
    const muestras = new Float32Array(an.fftSize);
    esperar();
    mantenerEncendida(true);
    let silencio = 0;
    reloj = setInterval(() => {
      if (performance.now() < pausaHasta) return;
      an.getFloatTimeDomainData(muestras);
      const r = detectarTono(muestras, ctx.sampleRate);
      if (r) {
        silencio = 0;
        mostrar(r.hz);
      } else if (++silencio === 25) esperar();
    }, 70);
  }

  function marcar(i) {
    cont.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('oida', b.dataset.c === String(i)));
  }

  function mostrar(hz) {
    ultimas.push(midiDe(hz));
    if (ultimas.length > 5) ultimas.shift();
    const m = [...ultimas].sort((x, y) => x - y)[Math.floor(ultimas.length / 2)];
    const c = fija ?? AFINACION.reduce((mejor, x, i) => (Math.abs(x - m) < Math.abs(AFINACION[mejor] - m) ? i : mejor), 0);
    const cents = (m - AFINACION[c]) * 100;
    const bien = Math.abs(cents) <= TOLERANCIA;
    marcar(c);
    girar(cents);
    $('#nota').innerHTML = `${NOMBRE_CUERDA[c]}<small>${6 - c}.ª cuerda · ${frecuencia(m).toFixed(1)} Hz</small>`;
    raiz.dataset.estado = bien ? 'afinada' : cents < 0 ? 'baja' : 'alta';
    let guia = cents < 0 ? 'Está baja: tensa la clavija' : 'Está alta: afloja la clavija';
    if (bien) guia = 'Afinada';
    else if (Math.abs(cents) > 250) guia = `Suena ${nombreNota(Math.round(m))}, lejos de ${NOMBRE_CUERDA[c]}: ${cents < 0 ? 'tensa' : 'afloja'} poco a poco`;
    if ($('#guia').textContent !== guia) $('#guia').textContent = guia;
  }

  function cerrar() {
    clearInterval(reloj);
    fuente?.disconnect();
    flujo?.getTracks().forEach((t) => t.stop());
    fuente = flujo = null;
    mantenerEncendida(false);
  }
  // Con la aplicación en segundo plano no se deja el micrófono abierto.
  let reabrir = false;
  const alOcultar = () => {
    if (document.hidden) { reabrir = Boolean(flujo); cerrar(); } else if (reabrir && !flujo) { reabrir = false; abrir(); }
  };
  document.addEventListener('visibilitychange', alOcultar);

  $('.cuerdas').onclick = (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    fija = b.dataset.c === 'auto' ? null : Number(b.dataset.c);
    cont.querySelectorAll('[data-c]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $('#oir').disabled = fija === null;
    ultimas.length = 0;
  };
  $('#oir').onclick = async () => {
    await audio.despertar();
    pausaHasta = performance.now() + 3000;
    audio.tocarAlAire(fija);
  };
  $('#micro').onclick = async () => {
    $('#micro').hidden = true;
    await audio.despertar();
    if (!flujo) abrir();
  };

  abrir();
  return () => {
    vivo = false;
    document.removeEventListener('visibilitychange', alOcultar);
    cerrar();
  };
}
