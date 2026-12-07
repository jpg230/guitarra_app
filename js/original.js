// La grabación original: vídeo de YouTube en su reproductor oficial o un archivo del dispositivo.
// Los dos se manejan igual: reproducir, pausar, ir(t), t(), sonando(), duracion(), velocidades, ponerVelocidad, destruir.
// Los tiempos son siempre de la canción, así que no dependen de la velocidad.
import * as biblioteca from './biblioteca.js';
import * as audio from './audio.js';

// --- YouTube -----------------------------------------------------------------

let api = null;
function cargarApi() {
  if (window.YT?.Player) return Promise.resolve();
  api ??= new Promise((listo, mal) => {
    const fallo = () => { api = null; guion.remove(); mal(new Error('conexion')); };
    const reloj = setTimeout(fallo, 15000);
    const guion = document.createElement('script');
    window.onYouTubeIframeAPIReady = () => { clearTimeout(reloj); listo(); };
    guion.src = 'https://www.youtube.com/iframe_api';
    guion.onerror = () => { clearTimeout(reloj); fallo(); };
    document.head.append(guion);
  });
  return api;
}

/** Qué decir cuando YouTube no deja ver un vídeo. */
export function mensajeDeError(codigo) {
  if (codigo === 101 || codigo === 150 || codigo === 153) return 'YouTube no deja ver este vídeo fuera de su web: su dueño lo ha bloqueado o ya no existe. Prueba con otro enlace: suelen funcionar las actuaciones en directo, los vídeos con letra o los de otro canal.';
  if (codigo === 100) return 'Este vídeo ya no existe o es privado. Busca otro.';
  if (codigo === 2) return 'El enlace no es correcto. Vuelve a copiarlo.';
  if (codigo === 'conexion') return 'No se ha podido abrir YouTube. Comprueba la conexión. El resto de la aplicación funciona sin ella.';
  return 'YouTube no ha podido reproducir este vídeo aquí. Prueba otra vez o con otro enlace.';
}

export async function abrirYouTube(caja, video, { alCambiar, alError }) {
  try { await cargarApi(); } catch { alError('conexion'); return null; }
  const hueco = document.createElement('div');
  caja.replaceChildren(hueco);
  return new Promise((listo) => {
    let destruido = false, sonando = false, velocidad = 1;
    let leido = 0, cuando = 0; // último tiempo que dio YouTube (llega a saltos) y cuándo llegó
    const p = new window.YT.Player(hueco, {
      width: '100%', height: '100%', videoId: video, host: 'https://www.youtube-nocookie.com',
      playerVars: { playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin },
      events: {
        onReady() {
          if (destruido) return;
          const v = p.getAvailablePlaybackRates?.() || [];
          control.velocidades = v.length > 1 ? v.filter((x) => x <= 1.25) : [0.5, 0.75, 1];
          caja.querySelector('iframe')?.setAttribute('title', 'Vídeo de YouTube');
          listo(control);
        },
        onStateChange(e) {
          sonando = e.data === 1;
          leido = p.getCurrentTime();
          cuando = performance.now();
          alCambiar(sonando ? 'suena' : e.data === 0 ? 'fin' : e.data === 3 ? 'carga' : 'pausa');
        },
        onPlaybackRateChange(e) { velocidad = e.data; alCambiar('velocidad'); },
        onError(e) { alError(e.data); },
      },
    });
    const control = {
      tipo: 'youtube', velocidades: [0.5, 0.75, 1],
      reproducir: () => p.playVideo(),
      pausar: () => p.pauseVideo(),
      ir(t) { p.seekTo(Math.max(0, t), true); leido = t; cuando = performance.now(); },
      t() {
        const ahora = performance.now();
        const t = p.getCurrentTime?.() ?? 0;
        if (t !== leido) { leido = t; cuando = ahora; }
        return sonando ? leido + (Math.min(600, ahora - cuando) / 1000) * velocidad : leido;
      },
      sonando: () => sonando,
      duracion: () => p.getDuration?.() || 0,
      velocidad: () => velocidad,
      ponerVelocidad(v) { velocidad = v; p.setPlaybackRate(v); },
      destruir() { destruido = true; try { p.destroy(); } catch { /* aún cargando */ } caja.replaceChildren(); },
    };
  });
}

// --- Archivo propio ----------------------------------------------------------

const abiertos = new Map(); // archivos elegidos en esta sesión que no se han guardado

export function recordarArchivo(id, archivo) { abiertos.set(id, archivo); }
export function olvidarArchivo(id) { abiertos.delete(id); }
export async function archivoDe(id) {
  return abiertos.get(id) || (await biblioteca.leerAudio(id))?.archivo || null;
}

export function abrirArchivo(archivo, { alCambiar, alError }) {
  const url = URL.createObjectURL(archivo);
  const el = new Audio();
  el.preload = 'auto';
  el.preservesPitch = true;
  el.webkitPreservesPitch = true;
  el.src = url;
  let destruido = false;
  let voz = null; // { normal, sin } cuando se ha usado la reducción de voz
  el.addEventListener('playing', () => alCambiar('suena'));
  el.addEventListener('pause', () => alCambiar('pausa'));
  el.addEventListener('ended', () => alCambiar('fin'));
  el.addEventListener('loadedmetadata', () => alCambiar('datos'));
  el.addEventListener('error', () => { if (!destruido) alError('archivo'); });

  // Quita lo que suena igual en los dos altavoces (casi siempre, la voz) y conserva los graves.
  async function reducirVoz(si) {
    const ctx = await audio.despertar();
    if (!voz) {
      const fuente = ctx.createMediaElementSource(el);
      const normal = ctx.createGain(), sin = ctx.createGain();
      const partir = ctx.createChannelSplitter(2);
      const menos = ctx.createGain(), suma = ctx.createGain();
      const bajos = ctx.createBiquadFilter(), agudos = ctx.createBiquadFilter();
      bajos.type = 'lowpass'; bajos.frequency.value = 160;
      agudos.type = 'highpass'; agudos.frequency.value = 160;
      menos.gain.value = -1;
      fuente.connect(normal).connect(ctx.destination);
      fuente.connect(partir);
      partir.connect(agudos, 0);
      partir.connect(menos, 1);
      menos.connect(agudos);
      agudos.connect(sin);
      partir.connect(suma, 0);
      partir.connect(suma, 1);
      suma.gain.value = 0.5;
      suma.connect(bajos).connect(sin);
      sin.connect(ctx.destination);
      voz = { normal, sin };
    }
    voz.normal.gain.value = si ? 0 : 1;
    voz.sin.gain.value = si ? 1 : 0;
  }

  return {
    tipo: 'audio', velocidades: [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1],
    reproducir: () => { if (voz) audio.despertar(); return el.play().catch((e) => { if (e.name === 'NotSupportedError') alError('archivo'); }); },
    pausar: () => el.pause(),
    ir: (t) => { el.currentTime = Math.max(0, Number.isFinite(el.duration) ? Math.min(t, el.duration - 0.05) : t); },
    t: () => el.currentTime,
    sonando: () => !el.paused && !el.ended,
    duracion: () => (Number.isFinite(el.duration) ? el.duration : 0),
    velocidad: () => el.playbackRate,
    ponerVelocidad: (v) => { el.playbackRate = v; el.preservesPitch = true; },
    reducirVoz,
    destruir() { destruido = true; el.pause(); el.removeAttribute('src'); el.load(); URL.revokeObjectURL(url); },
  };
}

/** Forma de onda: picos de 0 a 1 y si el archivo es mono (sin nada que cancelar). */
export async function onda(archivo, cuantos = 900) {
  const datos = await archivo.arrayBuffer();
  const ctx = new OfflineAudioContext(2, 1, 8000);
  return resumir(await ctx.decodeAudioData(datos), cuantos);
}

export function resumir(buf, cuantos) {
  const a = buf.getChannelData(0);
  const b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a;
  const paso = Math.max(1, Math.floor(a.length / cuantos));
  const picos = [];
  let lado = 0, centro = 0;
  for (let i = 0; i < a.length; i += paso) {
    let m = 0;
    for (let k = i; k < Math.min(a.length, i + paso); k++) {
      const x = Math.abs(a[k]);
      if (x > m) m = x;
      lado += Math.abs(a[k] - b[k]);
      centro += Math.abs(a[k] + b[k]);
    }
    picos.push(m);
  }
  const max = Math.max(0.01, ...picos);
  return { picos: picos.map((x) => x / max), mono: lado < centro * 0.01, duracion: buf.duration };
}
