// Toca una tablatura: programa las notas con antelación y dice por dónde va.
import * as audio from './audio.js';
import { midiDeNota } from './tablatura.js';

const ADELANTO = 0.25, LATIDO = 40;

export class Punteo {
  constructor({ notas, pulsos, compas, bpm }) {
    Object.assign(this, { notas, pulsos, compas, bpm });
    this.velocidad = 1;
    this.metronomo = false;
    this.guitarra = true;
    this.cuenta = true;
    this.repetir = true;
    this.bucle = null; // { desde, hasta } en pulsos
    this.sonando = false;
    this.alContar = this.alVuelta = this.alParar = () => {};
  }

  get desde() { return this.bucle?.desde ?? 0; }
  get hasta() { return this.bucle?.hasta ?? this.pulsos; }

  async iniciar(desde = this.desde) {
    if (this.sonando) this.parar(false);
    this.sonando = true;
    const turno = this.turno = (this.turno || 0) + 1;
    const ctx = await audio.despertar();
    await audio.prepararNotas(this.notas.map((n) => [midiDeNota(n), n.tec === 'x' ? 'golpe' : n.tec === 'm' ? 'mute' : 'normal']));
    if (!this.sonando || turno !== this.turno) return;
    this.tramos = []; // a qué pulso corresponde cada instante: [{ t, p, porPulso }]
    this.cola = [];
    this.p = desde >= this.hasta || desde < this.desde ? this.desde : desde;
    this.t = ctx.currentTime + 0.3;
    this.porContar = this.cuenta ? this.compas : 0;
    this.metro = Math.ceil(this.p);
    this.k = this.primera(this.p);
    this.reloj = setInterval(() => this.programar(), LATIDO);
    this.programar();
    const pintar = () => {
      if (!this.sonando) return;
      this.avisar();
      this.cuadro = requestAnimationFrame(pintar);
    };
    this.cuadro = requestAnimationFrame(pintar);
  }

  primera(p) {
    const k = this.notas.findIndex((n) => n.t >= p - 1e-6);
    return k < 0 ? this.notas.length : k;
  }

  parar(avisar = true) {
    const estaba = this.sonando;
    this.sonando = false;
    clearInterval(this.reloj);
    cancelAnimationFrame(this.cuadro);
    if (estaba) audio.callarTodo(this.acabado ? 2 : 0);
    this.acabado = false;
    if (estaba && avisar) this.alParar();
  }

  // Avanza el reloj de la música hasta el pulso p.
  avanzar(p) {
    const dur = 60 / (this.bpm * this.velocidad);
    this.t += (p - this.p) * dur;
    this.p = p;
    const u = this.tramos.at(-1);
    if (!u || u.porPulso !== dur) this.tramos.push({ t: this.t, p, porPulso: dur });
  }

  programar() {
    const ctx = audio.contexto();
    const limite = ctx.currentTime + (document.hidden ? 1.6 : ADELANTO);
    while (!this.acabado) {
      const dur = 60 / (this.bpm * this.velocidad);
      if (this.porContar > 0) {
        if (this.t >= limite) return;
        const n = this.compas - this.porContar + 1;
        audio.clic(this.t, n === 1);
        this.cola.push({ t: this.t, cuenta: n });
        this.t += dur;
        this.porContar--;
        continue;
      }
      if (!this.tramos.length) { this.tramos.push({ t: this.t, p: this.p, porPulso: dur }); this.cola.push({ t: this.t, empieza: true }); }
      const nota = this.notas[this.k];
      const sig = Math.min(nota?.t ?? Infinity, this.metro, this.hasta);
      const cuando = this.t + (sig - this.p) * dur;
      if (cuando >= limite) return;
      // Si lo que toca iba a sonar hace rato (móvil dormido), se sigue desde aquí en vez de soltarlo todo de golpe.
      if (cuando < ctx.currentTime - 0.5) { this.t += ctx.currentTime + 0.05 - cuando; this.tramos.push({ t: this.t, p: this.p, porPulso: dur }); }
      this.avanzar(sig);
      if (sig >= this.hasta - 1e-6) {
        if (!this.repetir) { this.acabado = true; this.cola.push({ t: this.t, fin: true }); return; }
        this.cola.push({ t: this.t, vuelta: true });
        this.alVuelta(); // puede cambiar la velocidad de la vuelta que empieza
        this.p = this.desde;
        this.k = this.primera(this.p);
        this.metro = Math.ceil(this.p);
        this.tramos.push({ t: this.t, p: this.p, porPulso: 60 / (this.bpm * this.velocidad) });
        continue;
      }
      if (this.metro <= sig) {
        if (this.metronomo) audio.clic(this.t, this.metro % this.compas === 0);
        this.metro++;
      }
      while (this.notas[this.k] && this.notas[this.k].t <= sig + 1e-6) {
        const n = this.notas[this.k++];
        if (this.guitarra) audio.nota({ cuerda: n.c, midi: midiDeNota(n), t: this.t, dur: n.d * dur, tecnica: n.tec, desde: n.desde === undefined ? null : midiDeNota({ ...n, tr: n.desde }) });
      }
    }
  }

  /** Pulso que está sonando ahora mismo, o null durante la cuenta. */
  ahora() {
    if (!this.sonando || !this.tramos?.length) return null;
    const t = audio.contexto().currentTime - audio.retardo();
    let x = null;
    for (const y of this.tramos) if (y.t <= t) x = y;
    while (this.tramos.length > 8 && this.tramos[1].t <= t) this.tramos.shift();
    return x ? Math.min(this.hasta, x.p + (t - x.t) / x.porPulso) : null;
  }

  avisar() {
    const t = audio.contexto().currentTime - audio.retardo();
    while (this.sonando && this.cola.length && this.cola[0].t <= t) {
      const e = this.cola.shift();
      if (e.fin) this.parar();
      else if (e.cuenta) this.alContar(e.cuenta);
      else if (e.empieza) this.alContar(0);
    }
    if (this.sonando) this.alPulso?.(this.ahora());
  }
}
