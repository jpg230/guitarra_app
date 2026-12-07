// Secuenciador: programa el audio con antelación y avisa a la pantalla cuando cada paso suena.
import * as audio from './audio.js';

const ADELANTO = 0.2;   // segundos que se programan por delante
const LATIDO = 40;      // ms entre revisiones

export class Reproductor {
  /**
   * @param o.compases  [{ pulsos: [idAcorde, ...] }]
   * @param o.ritmo     entrada de ritmos.json
   * @param o.acorde    id -> acorde
   */
  constructor({ compases, ritmo, bpm, cejilla = 0, acorde }) {
    Object.assign(this, { compases, ritmo, bpm, cejilla, acorde });
    this.velocidad = 1;
    this.guitarra = true;
    this.percusion = false;
    this.metronomo = false;
    this.cuenta = true;
    this.repetir = false;
    this.bucle = null; // { desde, hasta } en compases
    this.sonando = false;
    this.alPaso = this.alContar = this.alParar = () => {};
  }

  get duracionPaso() {
    return 60 / (this.bpm * this.velocidad) / this.ritmo.subdivision;
  }

  async iniciar(desde = 0, cuenta = this.cuenta) {
    if (this.sonando) this.parar(false);
    this.sonando = true;
    const turno = (this.turno = (this.turno || 0) + 1);
    const ctx = await audio.despertar();
    if (!this.sonando || turno !== this.turno) return; // se pulsó parar mientras arrancaba
    const ids = new Set(this.compases.flatMap((c) => c.pulsos));
    const estilos = new Set(['normal']);
    if (this.ritmo.pasos.some((p) => p.startsWith('mute'))) estilos.add('mute');
    if (this.ritmo.pasos.some((p) => p.startsWith('golpe'))) estilos.add('golpe');
    audio.preparar([...ids].map(this.acorde), this.cejilla, [...estilos]);

    this.compas = desde;
    this.paso = 0;
    this.cola = [];
    this.proximo = ctx.currentTime + 0.3;
    this.porContar = cuenta ? this.ritmo.compas : 0;
    this.fin = false;
    this.reloj = setInterval(() => this.programar(), LATIDO);
    this.programar();
    const pintar = () => {
      if (!this.sonando) return;
      this.avisar();
      this.cuadro = requestAnimationFrame(pintar);
    };
    this.cuadro = requestAnimationFrame(pintar);
  }

  parar(avisar = true) {
    const estaba = this.sonando;
    this.sonando = false;
    clearInterval(this.reloj);
    cancelAnimationFrame(this.cuadro);
    if (estaba) audio.callarTodo(avisar);
    if (estaba && avisar) this.alParar();
  }

  programar() {
    const ctx = audio.contexto();
    // Tras una pausa larga (pantalla bloqueada) se retoma sin amontonar golpes.
    if (this.proximo < ctx.currentTime - 0.5) this.proximo = ctx.currentTime + 0.05;
    while (!this.fin && this.proximo < ctx.currentTime + ADELANTO) {
      if (this.porContar > 0) this.programarCuenta();
      else this.programarPaso();
    }
  }

  programarCuenta() {
    const n = this.ritmo.compas - this.porContar + 1;
    audio.clic(this.proximo, n === 1);
    this.cola.push({ t: this.proximo, cuenta: n });
    this.proximo += this.duracionPaso * this.ritmo.subdivision;
    this.porContar--;
  }

  programarPaso() {
    const { ritmo, proximo: t, paso } = this;
    const compas = this.compases[this.compas];
    const pulso = Math.floor(paso / ritmo.subdivision);
    const id = compas.pulsos[pulso];
    const marca = ritmo.pasos[paso];

    if (marca !== '-' && this.guitarra) {
      audio.rasguear(this.acorde(id), { t, gesto: marca.replace('!', ''), acento: marca.endsWith('!'), cejilla: this.cejilla });
    }
    if (this.percusion) {
      for (const [instrumento, pasos] of Object.entries(ritmo.percusion || {})) {
        if (pasos.includes(paso)) audio.percutir(instrumento, t);
      }
    }
    if (this.metronomo && paso % ritmo.subdivision === 0) audio.clic(t, paso === 0);
    this.cola.push({ t, compas: this.compas, paso, pulso, acorde: id });

    this.proximo += this.duracionPaso;
    this.paso++;
    if (this.paso < ritmo.pasos.length) return;
    this.paso = 0;
    this.compas = this.compasSiguiente(this.compas);
    if (this.compas === null) {
      this.fin = true;
      this.cola.push({ t: this.proximo, fin: true });
    }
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
    while (this.sonando && this.cola.length && this.cola[0].t <= ahora) {
      const e = this.cola.shift();
      if (e.fin) this.parar();
      else if (e.cuenta) this.alContar(e.cuenta);
      else this.alPaso(e);
    }
  }
}
