// Un YouTube de mentira y un archivo de audio generado, para probar «Con la original» sin obras de nadie.

/** Sustituye la API de YouTube. El vídeo «noincrustab» no se deja incrustar. */
export async function falsoYouTube(page, { caido = false } = {}) {
  await page.route('https://www.youtube.com/iframe_api', (r) => (caido ? r.abort() : r.fulfill({ contentType: 'text/javascript', body: `(${simulador})()` })));
}

function simulador() {
  class Player {
    constructor(el, o) {
      Object.assign(this, { el, o, t0: 0, cuando: null, rate: 1, dur: 60 });
      window.__yt = this;
      const i = document.createElement('div');
      i.textContent = 'vídeo';
      el.replaceWith(i);
      setTimeout(() => {
        o.events.onReady({ target: this });
        if (o.videoId === 'noincrustab') o.events.onError({ data: 150 });
      }, 50);
    }
    estado(n) { this.o.events.onStateChange({ data: n }); }
    getCurrentTime() { return Math.min(this.dur, this.t0 + (this.cuando === null ? 0 : ((performance.now() - this.cuando) / 1000) * this.rate)); }
    getDuration() { return this.dur; }
    getAvailablePlaybackRates() { return [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]; }
    playVideo() { if (this.cuando === null) { this.cuando = performance.now(); this.estado(1); } }
    pauseVideo() { this.t0 = this.getCurrentTime(); this.cuando = null; this.estado(2); }
    seekTo(t) { this.t0 = t; if (this.cuando !== null) this.cuando = performance.now(); }
    setPlaybackRate(r) { this.t0 = this.getCurrentTime(); if (this.cuando !== null) this.cuando = performance.now(); this.rate = r; this.o.events.onPlaybackRateChange({ data: r }); }
    destroy() { this.destruido = true; this.cuando = null; }
  }
  window.YT = { Player };
  window.onYouTubeIframeAPIReady();
}

/** WAV estéreo: un tono en el centro (la «voz») y otro solo a la izquierda (la «guitarra»). */
export function wavFalso(segundos = 12, fs = 22050) {
  const n = segundos * fs, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(fs, 24); b.writeUInt32LE(fs * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const voz = Math.sin((2 * Math.PI * 880 * i) / fs) * 9000, gui = Math.sin((2 * Math.PI * 330 * i) / fs) * 4000;
    b.writeInt16LE(Math.round(voz + gui), 44 + i * 4);
    b.writeInt16LE(Math.round(voz), 46 + i * 4);
  }
  return { name: 'mi cancion.wav', mimeType: 'audio/wav', buffer: b };
}
