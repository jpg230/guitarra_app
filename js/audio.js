// Motor de sonido: guitarra sintetizada, percusión y metrónomo con Web Audio.
import { cuerdaPulsada } from './sintesis.js';
import { frecuencia, notasDeAcorde, AFINACION } from './musica.js';

let ctx = null;
let salida, guitarra, percusion;
let ruidoBlanco;
const cache = new Map();
const voces = Array(6).fill(null); // lo que suena ahora en cada cuerda
const NIVEL_GUITARRA = 0.5, NIVEL_PERCUSION = 0.55;

export function contexto() {
  if (!ctx) crear();
  return ctx;
}

// Hay que llamarla dentro de un toque del usuario: el navegador no deja sonar antes.
export async function despertar() {
  if (!ctx) crear();
  if (ctx.state !== 'running') {
    try { await ctx.resume(); } catch { /* sin sonido, pero la aplicación sigue */ }
  }
  return ctx;
}

function crear() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  salida = ctx.createDynamicsCompressor();
  salida.threshold.value = -14;
  salida.ratio.value = 4;
  const volumen = ctx.createGain();
  volumen.gain.value = 0.9;
  salida.connect(volumen).connect(ctx.destination);

  // Caja de resonancia: tres filtros y un poco de sala.
  guitarra = ctx.createGain();
  guitarra.gain.value = NIVEL_GUITARRA;
  const filtro = (type, frequency, gain, Q = 1) => {
    const f = ctx.createBiquadFilter();
    Object.assign(f, { type });
    f.frequency.value = frequency; f.gain.value = gain; f.Q.value = Q;
    return f;
  };
  const cuerpo = filtro('peaking', 105, 4, 1.2);
  const aire = filtro('peaking', 215, 3, 1.4);
  const tapa = filtro('lowpass', 5200, 0, 0.5);
  guitarra.connect(cuerpo).connect(aire).connect(tapa).connect(salida);
  const sala = ctx.createConvolver();
  sala.buffer = respuestaSala(0.9);
  const cantidad = ctx.createGain();
  cantidad.gain.value = 0.16;
  tapa.connect(sala).connect(cantidad).connect(salida);

  percusion = ctx.createGain();
  percusion.gain.value = NIVEL_PERCUSION;
  percusion.connect(salida);

  ruidoBlanco = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = ruidoBlanco.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function respuestaSala(seg) {
  const n = Math.floor(ctx.sampleRate * seg);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.5;
  }
  return b;
}

function muestra(midi, estilo) {
  const clave = `${midi}-${estilo}`;
  if (!cache.has(clave)) {
    const hz = frecuencia(midi);
    const o = estilo === 'mute'
      ? { duracion: 0.45, caida: 0.32, brillo: 0.35, pua: 0.1 }
      : estilo === 'golpe'
        ? { duracion: 0.16, caida: 0.07, brillo: 0.8, pua: 0.3 }
        : { duracion: 2.8, caida: Math.max(1.8, 5 - (midi - 40) * 0.09), brillo: 0.6, pua: 0.17 };
    const y = cuerdaPulsada(hz, ctx.sampleRate, o);
    const b = ctx.createBuffer(1, y.length, ctx.sampleRate);
    b.copyToChannel(y, 0);
    cache.set(clave, b);
  }
  return cache.get(clave);
}

// Calcula de antemano las notas para que el primer rasgueo no llegue tarde. Va a trozos para no congelar la pantalla.
export async function preparar(acordes, cejilla = 0, estilos = ['normal']) {
  contexto();
  const faltan = new Set();
  for (const a of acordes) {
    for (const m of notasDeAcorde(a, cejilla)) {
      if (m !== null) for (const e of estilos) faltan.add(`${m}-${e}`);
    }
  }
  await calcular(faltan);
}

/** Lo mismo para notas sueltas: [[midi, estilo]]. */
export const prepararNotas = (lista) => { contexto(); return calcular(new Set(lista.map(([m, e]) => `${m}-${e}`))); };

async function calcular(claves) {
  let t = performance.now();
  for (const k of claves) {
    if (cache.has(k)) continue;
    const [m, e] = k.split('-');
    muestra(Number(m), e);
    if (performance.now() - t < 14) continue;
    await new Promise((listo) => { setTimeout(listo); });
    t = performance.now();
  }
}

function callar(cuerda, t, seg = 0.03) {
  const v = voces[cuerda];
  if (!v) return;
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setTargetAtTime(0, t, seg / 3);
  try { v.src.stop(t + seg * 3); } catch { /* ya parada */ }
  voces[cuerda] = null;
}

// Silencio. Sin `cola` corta en seco, también lo que ya estaba programado; con `cola` (segundos) deja morir el sonido.
export function callarTodo(cola = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 6; i++) callar(i, t, cola || 0.06);
  if (cola) return;
  for (const [bus, nivel] of [[guitarra, NIVEL_GUITARRA], [percusion, NIVEL_PERCUSION]]) {
    bus.gain.cancelScheduledValues(t);
    bus.gain.setTargetAtTime(0, t, 0.02);
    bus.gain.setValueAtTime(nivel, t + 0.25);
  }
}

// Apaga las cuerdas en un instante dado, como quien apoya la mano.
export function apagarCuerdas(t) {
  for (let i = 0; i < 6; i++) callar(i, t, 0.05);
}

function pulsar(cuerda, midi, t, nivel, estilo = 'normal') {
  callar(cuerda, t);
  const src = ctx.createBufferSource();
  src.buffer = muestra(midi, estilo);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(nivel, t);
  src.connect(gain).connect(guitarra);
  src.start(t);
  src.onended = () => gain.disconnect();
  voces[cuerda] = { src, gain };
  return voces[cuerda];
}

export function tocarCuerda(cuerda, midi, cuando = 0) {
  contexto();
  pulsar(cuerda, midi, cuando || ctx.currentTime + 0.01, 0.8);
}

/**
 * Una nota de un punteo.
 * tecnica: h (ligado), s (deslizamiento desde la nota `desde`), b (estirar la cuerda), v (vibrato), x (apagada), m (palm mute)
 */
export function nota({ cuerda, midi, t, dur = 1, nivel = 0.9, tecnica = '', desde = null }) {
  contexto();
  t = t ?? ctx.currentTime + 0.02;
  const ligada = tecnica === 'h';
  const v = pulsar(cuerda, midi, t, ligada ? nivel * 0.62 : nivel, tecnica === 'x' ? 'golpe' : tecnica === 'm' ? 'mute' : 'normal');
  if (ligada) { // sin golpe de púa: la nota entra redonda
    v.gain.gain.setValueAtTime(0.001, t);
    v.gain.gain.exponentialRampToValueAtTime(nivel * 0.62, t + 0.025);
  }
  if (tecnica === 's' && desde !== null) {
    v.src.playbackRate.setValueAtTime(2 ** ((desde - midi) / 12), t);
    v.src.playbackRate.exponentialRampToValueAtTime(1, t + Math.min(0.14, dur * 0.5));
  }
  if (tecnica === 'b') {
    v.src.playbackRate.setValueAtTime(1, t + 0.05);
    v.src.playbackRate.exponentialRampToValueAtTime(2 ** (2 / 12), t + Math.min(0.3, dur * 0.6));
  }
  if (tecnica === 'v') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 5.5;
    g.gain.value = 22;
    o.connect(g).connect(v.src.detune);
    o.start(t + 0.1);
    o.stop(t + dur + 0.1);
  }
  v.gain.gain.setTargetAtTime(0, t + dur, 0.05);
}

export function tocarAlAire(cuerda) {
  tocarCuerda(cuerda, AFINACION[cuerda]);
}

/**
 * Rasguea un acorde.
 * gesto: abajo | arriba | golpe (chasquido apagado) | mute (palm mute) | remate (rasgueado de dedos)
 *        bajo (la cuerda grave) | bajo2 (el bajo alterno) | a seguida de números de cuerda: a3, a12 (arpegio)
 */
export function rasguear(acorde, { t, gesto = 'abajo', acento = false, cejilla = 0, nivel = 1 } = {}) {
  contexto();
  t = t ?? ctx.currentTime + 0.02;
  const notas = notasDeAcorde(acorde, cejilla);
  let cuerdas = [];
  notas.forEach((m, i) => { if (m !== null) cuerdas.push(i); });

  if (gesto === 'golpe') {
    for (let i = 0; i < 6; i++) callar(i, t, 0.02);
    cuerdas.forEach((c, k) => pulsar(c, notas[c], t + k * 0.004, 0.5 * nivel, 'golpe'));
    chasquido(t, nivel);
    return;
  }
  for (let i = 0; i < 6; i++) if (notas[i] === null) callar(i, t);

  if (gesto === 'bajo' || gesto === 'bajo2') {
    const c = gesto === 'bajo' ? cuerdas[0] : cuerdas[1];
    pulsar(c, notas[c], t, (acento ? 1 : 0.85) * nivel);
    return;
  }
  if (/^a[1-6]+$/.test(gesto)) {
    for (const n of gesto.slice(1)) {
      const c = 6 - Number(n);
      if (notas[c] !== null) pulsar(c, notas[c], t, (acento ? 0.85 : 0.65) * nivel);
    }
    return;
  }
  if (gesto === 'mute') {
    cuerdas.slice(0, 3).forEach((c, k) => pulsar(c, notas[c], t + k * 0.004, (acento ? 0.9 : 0.75) * nivel, 'mute'));
    cuerdas.slice(3).forEach((c) => callar(c, t));
    return;
  }
  if (gesto === 'remate') {
    [0.4, 0.5, 0.6, 0.95].forEach((n, k) => cuerdas.forEach((c, i) => pulsar(c, notas[c], t + k * 0.042 + i * 0.004, n * nivel * 0.8)));
    return;
  }
  const sube = gesto === 'arriba';
  if (sube) cuerdas = cuerdas.slice(-4).reverse();
  const paso = sube ? 0.008 : acento ? 0.011 : 0.013;
  const base = (sube ? (acento ? 0.62 : 0.48) : acento ? 0.85 : 0.64) * (cuerdas.length <= 3 ? 1.15 : 1) * nivel;
  cuerdas.forEach((c, k) => {
    const humano = 1 + (Math.random() - 0.5) * 0.12;
    pulsar(c, notas[c], t + k * paso + Math.random() * 0.002, base * humano * (1 - k * 0.03));
  });
}

// --- Percusión ---------------------------------------------------------------

function ruido(t, { tipo = 'bandpass', hz, Q = 1, nivel, dur, destino = percusion }) {
  const s = ctx.createBufferSource();
  s.buffer = ruidoBlanco;
  const f = ctx.createBiquadFilter();
  f.type = tipo; f.frequency.value = hz; f.Q.value = Q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(nivel, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(destino);
  s.start(t, Math.random() * 0.5, dur + 0.05);
}

function tono(t, { de, a = de, nivel, dur, tipo = 'sine', destino = percusion }) {
  const o = ctx.createOscillator();
  o.type = tipo;
  o.frequency.setValueAtTime(de, t);
  o.frequency.exponentialRampToValueAtTime(a, t + dur * 0.6);
  const g = ctx.createGain();
  g.gain.setValueAtTime(nivel, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(destino);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function chasquido(t, n = 1) {
  ruido(t, { hz: 2600, Q: 0.8, nivel: 0.5 * n, dur: 0.05, destino: guitarra });
  tono(t, { de: 190, a: 110, nivel: 0.35 * n, dur: 0.07, destino: guitarra });
}

// Cada golpe recibe el instante y la fuerza (1 = normal).
const GOLPES = {
  bombo: (t, n) => tono(t, { de: 130, a: 45, nivel: 0.95 * n, dur: 0.22 }),
  caja: (t, n) => { ruido(t, { tipo: 'highpass', hz: 1400, nivel: 0.42 * n, dur: 0.14 }); tono(t, { de: 210, a: 160, nivel: 0.3 * n, dur: 0.09 }); },
  aro: (t, n) => { ruido(t, { hz: 1900, Q: 3, nivel: 0.5 * n, dur: 0.03 }); tono(t, { de: 800, nivel: 0.16 * n, dur: 0.03, tipo: 'triangle' }); },
  charles: (t, n) => ruido(t, { tipo: 'highpass', hz: 7500, nivel: 0.13 * n, dur: 0.045 }),
  charlesAbierto: (t, n) => ruido(t, { tipo: 'highpass', hz: 6800, nivel: 0.12 * n, dur: 0.26 }),
  plato: (t, n) => { ruido(t, { tipo: 'highpass', hz: 4200, nivel: 0.22 * n, dur: 0.95 }); ruido(t, { hz: 2600, Q: 0.7, nivel: 0.08 * n, dur: 0.5 }); },
  ride: (t, n) => { ruido(t, { tipo: 'highpass', hz: 6000, nivel: 0.09 * n, dur: 0.2 }); tono(t, { de: 3100, nivel: 0.02 * n, dur: 0.15, tipo: 'triangle' }); },
  tomAgudo: (t, n) => tono(t, { de: 210, a: 120, nivel: 0.7 * n, dur: 0.2 }),
  tomGrave: (t, n) => tono(t, { de: 140, a: 75, nivel: 0.8 * n, dur: 0.26 }),
  pandereta: (t, n) => ruido(t, { hz: 8500, Q: 1.5, nivel: 0.16 * n, dur: 0.08 }),
  cajonGrave: (t, n) => { tono(t, { de: 100, a: 62, nivel: 0.85 * n, dur: 0.18 }); ruido(t, { hz: 400, nivel: 0.18 * n, dur: 0.04 }); },
  cajonAgudo: (t, n) => { ruido(t, { hz: 2300, Q: 0.6, nivel: 0.5 * n, dur: 0.07 }); tono(t, { de: 260, a: 200, nivel: 0.25 * n, dur: 0.06 }); },
  palmas: (t, n) => [0, 0.009, 0.019].forEach((d, i) => ruido(t + d, { hz: 1500 + i * 150, Q: 1.6, nivel: 0.42 * n, dur: i === 2 ? 0.07 : 0.015 })),
  palmasSordas: (t, n) => [0, 0.011].forEach((d) => ruido(t + d, { hz: 750, Q: 1.4, nivel: 0.4 * n, dur: 0.05 })),
};
export const INSTRUMENTOS = Object.keys(GOLPES);

export function percutir(nombre, t, nivel = 1) {
  contexto();
  GOLPES[nombre]?.(t, nivel);
}

export function clic(t, fuerte) {
  contexto();
  tono(t, { de: fuerte ? 1760 : 1180, nivel: fuerte ? 0.5 : 0.34, dur: 0.05, tipo: 'triangle' });
}

// Cuánto tarda en oírse lo que se programa: sirve para cuadrar el dibujo con el sonido.
export function retardo() {
  const l = ctx?.outputLatency || ctx?.baseLatency || 0;
  return Math.min(l, 0.3);
}

// Al volver a la aplicación tras una llamada o un bloqueo, el audio puede haberse quedado dormido.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx?.state === 'interrupted') ctx.resume().catch(() => {}); });
}
