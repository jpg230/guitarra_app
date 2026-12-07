// Motor de sonido: guitarra sintetizada, percusión y metrónomo con Web Audio.
import { cuerdaPulsada } from './sintesis.js';
import { frecuencia, notasDeAcorde, AFINACION } from './musica.js';

let ctx = null;
let salida, guitarra, percusion;
let ruidoBlanco;
const cache = new Map();
const voces = Array(6).fill(null); // lo que suena ahora en cada cuerda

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
  guitarra.gain.value = 0.5;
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
  percusion.gain.value = 0.55;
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

// Calcula de antemano las notas para que el primer rasgueo no llegue tarde.
export function preparar(acordes, cejilla = 0, estilos = ['normal']) {
  contexto();
  for (const a of acordes) {
    for (const m of notasDeAcorde(a, cejilla)) {
      if (m !== null) estilos.forEach((e) => muestra(m, e));
    }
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

// Con corte, silencia también lo que ya estaba programado para dentro de un instante.
export function callarTodo(corte = false) {
  const t = contexto().currentTime;
  for (let i = 0; i < 6; i++) callar(i, t, 0.06);
  if (!corte) return;
  for (const [bus, nivel] of [[guitarra, 0.5], [percusion, 0.55]]) {
    bus.gain.cancelScheduledValues(t);
    bus.gain.setTargetAtTime(0, t, 0.02);
    bus.gain.setValueAtTime(nivel, t + 0.25);
  }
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
}

export function tocarCuerda(cuerda, midi, cuando = 0) {
  contexto();
  pulsar(cuerda, midi, cuando || ctx.currentTime + 0.01, 0.8);
}

export function tocarAlAire(cuerda) {
  tocarCuerda(cuerda, AFINACION[cuerda]);
}

/**
 * Rasguea un acorde.
 * gesto: abajo | arriba | golpe (chasquido apagado) | mute (palm mute) | bajo (solo la cuerda grave)
 */
export function rasguear(acorde, { t, gesto = 'abajo', acento = false, cejilla = 0 } = {}) {
  contexto();
  t = t ?? ctx.currentTime + 0.02;
  const notas = notasDeAcorde(acorde, cejilla);
  let cuerdas = [];
  notas.forEach((m, i) => { if (m !== null) cuerdas.push(i); });

  if (gesto === 'golpe') {
    for (let i = 0; i < 6; i++) callar(i, t, 0.02);
    cuerdas.forEach((c, k) => pulsar(c, notas[c], t + k * 0.004, 0.5, 'golpe'));
    chasquido(t);
    return;
  }
  for (let i = 0; i < 6; i++) if (notas[i] === null) callar(i, t);

  if (gesto === 'bajo') {
    for (const c of cuerdas) if (c !== cuerdas[0]) callar(c, t, 0.15);
    pulsar(cuerdas[0], notas[cuerdas[0]], t, acento ? 1 : 0.85);
    return;
  }
  if (gesto === 'mute') {
    cuerdas.slice(0, 3).forEach((c, k) => pulsar(c, notas[c], t + k * 0.004, 0.75, 'mute'));
    cuerdas.slice(3).forEach((c) => callar(c, t));
    return;
  }
  const sube = gesto === 'arriba';
  if (sube) cuerdas = cuerdas.slice(-4).reverse();
  const paso = sube ? 0.008 : acento ? 0.011 : 0.013;
  const base = (sube ? 0.48 : acento ? 0.85 : 0.64) * (cuerdas.length <= 3 ? 1.15 : 1);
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

function chasquido(t) {
  ruido(t, { hz: 2600, Q: 0.8, nivel: 0.5, dur: 0.05, destino: guitarra });
  tono(t, { de: 190, a: 110, nivel: 0.35, dur: 0.07, destino: guitarra });
}

const GOLPES = {
  bombo: (t) => tono(t, { de: 130, a: 45, nivel: 0.95, dur: 0.22 }),
  caja: (t) => { ruido(t, { tipo: 'highpass', hz: 1400, nivel: 0.42, dur: 0.14 }); tono(t, { de: 210, a: 160, nivel: 0.3, dur: 0.09 }); },
  charles: (t) => ruido(t, { tipo: 'highpass', hz: 7500, nivel: 0.13, dur: 0.045 }),
  cajonGrave: (t) => { tono(t, { de: 100, a: 62, nivel: 0.85, dur: 0.18 }); ruido(t, { hz: 400, nivel: 0.18, dur: 0.04 }); },
  cajonAgudo: (t) => { ruido(t, { hz: 2300, Q: 0.6, nivel: 0.5, dur: 0.07 }); tono(t, { de: 260, a: 200, nivel: 0.25, dur: 0.06 }); },
  palmas: (t) => [0, 0.009, 0.019].forEach((d, i) => ruido(t + d, { hz: 1500 + i * 150, Q: 1.6, nivel: 0.42, dur: i === 2 ? 0.07 : 0.015 })),
};
export const INSTRUMENTOS = Object.keys(GOLPES);

export function percutir(nombre, t) {
  contexto();
  GOLPES[nombre]?.(t);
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
