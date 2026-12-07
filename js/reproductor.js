// Secuenciador: programa el audio con antelación y avisa a la pantalla cuando cada paso suena.
import * as audio from './audio.js';
import { eventosDeCompas } from './musica.js';

const ADELANTO = 0.2;         // segundos que se programan por delante
const ADELANTO_OCULTA = 1.6;  // con la pestaña oculta, el navegador solo deja revisar una vez por segundo
const LATIDO = 40;            // ms entre revisiones

export class Reproductor {
  /**
   * @param o.compases  los que devuelve montarCancion o compasesSueltos. Un compás puede traer
   *                    `duracion` en segundos, y entonces manda sobre el tempo.
   * @param o.acorde    id -> acorde
   */
  constructor({ compases, bpm, cejilla = 0, acorde }) {
    Object.assign(this, { compases, bpm, cejilla, acorde });
    this.velocidad = 1;
    this.guitarra = true;
    this.percusion = false;
    this.metronomo = false;
    this.cuenta = true;
    this.repetir = false;
    this.bucle = null; // { desde, hasta } en compases
    this.sonando = false;
    this.fin = false;
    this.turno = 0;
    this.alPaso = this.alContar = this.alParar = () => {};
  }

  duracionPulso(c) {
    return (c.duracion ? c.duracion / c.pulsos : 60 / this.bpm) / this.velocidad;
  }

  async iniciar(desde = 0, cuenta = this.cuenta) {
    if (this.sonando) this.parar(false);
    this.sonando = true;
    this.fin = false;
    const turno = ++this.turno;
    const ctx = await audio.despertar();
    await audio.preparar(...this.necesario());
    if (!this.sonando || turno !== this.turno) return; // se pulsó parar mientras arrancaba

    this.cola = [];
    this.tiempo = ctx.currentTime + 0.3; // instante y pulso desde los que se cuenta
    this.b = 0;
    this.cargar(desde);
    this.porContar = cuenta ? this.compases[desde].pulsos : 0;
    this.reloj = setInterval(() => this.programar(), LATIDO);
    this.programar();
    const pintar = () => {
      if (!this.sonando) return;
      this.avisar();
      this.cuadro = requestAnimationFrame(pintar);
    };
    this.cuadro = requestAnimationFrame(pintar);
  }

  // Acordes y maneras de tocarlos que hacen falta, para calcular sus sonidos antes de empezar.
  necesario() {
    const ids = new Set(), estilos = new Set(['normal']);
    for (const c of this.compases) {
      for (const r of c.ranuras) if (r.acorde) ids.add(r.acorde);
      for (const p of c.ritmo.pasos) {
        if (p.startsWith('mute')) estilos.add('mute');
        if (p.startsWith('golpe')) estilos.add('golpe');
      }
    }
    return [[...ids].map(this.acorde), this.cejilla, [...estilos]];
  }

  cargar(n) {
    this.compas = n;
    this.eventos = eventosDeCompas(this.compases[n]);
    this.k = 0;
  }

  parar(avisar = true) {
    const estaba = this.sonando;
    this.sonando = false;
    clearInterval(this.reloj);
    cancelAnimationFrame(this.cuadro);
    if (estaba) audio.callarTodo(this.fin ? 2.5 : 0);
    if (estaba && avisar) this.alParar();
  }

  programar() {
    const ahora = audio.contexto().currentTime;
    const limite = ahora + (document.hidden ? ADELANTO_OCULTA : ADELANTO);
    while (!this.fin) {
      const c = this.compases[this.compas];
      const dur = this.duracionPulso(c);
      if (this.porContar > 0) {
        if (this.tiempo >= limite) return;
        if (this.tiempo < ahora - 0.5) this.tiempo = ahora + 0.05;
        const n = c.pulsos - this.porContar + 1;
        audio.clic(this.tiempo, n === 1);
        this.cola.push({ t: this.tiempo, cuenta: n });
        this.tiempo += dur;
        this.porContar--;
        continue;
      }
      const e = this.eventos[this.k];
      let t = this.tiempo + ((e ? e.b : c.pulsos) - this.b) * dur;
      if (t >= limite) return;
      // Tras una pausa larga (pantalla bloqueada) se retoma sin amontonar golpes.
      if (t < ahora - 0.5) t = ahora + 0.05;
      this.tiempo = t;
      if (e) {
        this.b = e.b;
        this.k++;
        this.tocar(e, t);
        continue;
      }
      this.b = 0;
      const sig = this.compasSiguiente(this.compas);
      if (sig === null) {
        this.fin = true;
        this.cola.push({ t, fin: true });
      } else this.cargar(sig);
    }
  }

  tocar(e, t) {
    if (e.tipo === 'rasgueo') {
      if (this.guitarra) audio.rasguear(this.acorde(e.acorde), { t, gesto: e.gesto, acento: e.acento, nivel: e.nivel, cejilla: this.cejilla });
    } else if (e.tipo === 'corte') audio.apagarCuerdas(t);
    else if (e.tipo === 'percusion') {
      if (this.percusion) audio.percutir(e.instrumento, t, e.nivel);
    } else if (e.tipo === 'pulso') {
      if (this.metronomo) audio.clic(t, e.n === 0);
    } else this.cola.push({ t, compas: this.compas, paso: e.paso, pulso: e.pulso, acorde: e.acorde });
  }

  // El compás que sonará después, teniendo en cuenta el bucle. null si se acaba.
  compasSiguiente(i) {
    const { bucle } = this;
    if (bucle) return i >= bucle.desde && i < bucle.hasta ? i + 1 : bucle.desde;
    if (i + 1 < this.compases.length) return i + 1;
    return this.repetir ? 0 : null;
  }

  avisar() {
    const ahora = audio.contexto().currentTime - audio.retardo();
    // Si la pantalla ha estado dormida, se salta lo atrasado y se pinta solo lo último.
    while (this.cola.length > 1 && this.cola[1].t <= ahora && this.cola[0].t < ahora - 0.4) this.cola.shift();
    while (this.sonando && this.cola.length && this.cola[0].t <= ahora) {
      const e = this.cola.shift();
      if (e.fin) this.parar();
      else if (e.cuenta) this.alContar(e.cuenta);
      else this.alPaso(e);
    }
  }
}
