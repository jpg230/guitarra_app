// Transición animada entre dos acordes: qué dedo se queda, cuáles se mueven y en qué orden.
import { icono, esc, ventana } from '../ui.js';
import { diagrama, MEDIDAS, DEDOS } from '../diagrama.js';
import { transicion } from '../transicion.js';
import { trasteInicial } from '../musica.js';
import * as audio from '../audio.js';

const { X0, DX, Y0, DY } = MEDIDAS;
const ACCION = { fijo: 'se queda', desliza: 'se desliza', mueve: 'se mueve', coloca: 'se pone', levanta: 'se levanta' };

/** Pinta la transición dentro de `cont`. Devuelve la función de limpieza. */
export function pintarCambio(cont, a, b) {
  const { dedos, pasos } = transicion(a, b);
  const pisados = [...a.trastes, ...b.trastes].filter((t) => t > 0);
  const max = Math.max(1, ...pisados);
  const ini = max <= 4 ? 1 : Math.min(trasteInicial(a), trasteInicial(b), ...pisados);
  const filas = Math.max(4, max - ini + 1);
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let relojes = [];

  const lugar = (s) => ({ x: X0 + s.desde * DX, y: Y0 + (s.traste - ini) * DY + DY / 2, ancho: (s.hasta - s.desde) * DX + 26 });
  const marca = (d) => `<g class="t-dedo" data-dedo="${d.dedo}"><rect class="d-punto dedo-${d.dedo}" x="-13" y="-13" height="26" rx="13"/><text class="d-num" y="6">${d.dedo}</text></g>`;

  cont.innerHTML = `
    <div class="cambio">
      <p class="cambio-nombres"><b data-c="a">${esc(a.nombre)}</b>${icono('adelante')}<b data-c="b">${esc(b.nombre)}</b></p>
      <div class="cambio-dibujo">${diagrama({ ...a }, { ini, filas, encima: dedos.map(marca).join('') })}</div>
      <ol class="cambio-pasos">${pasos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
      <p class="cambio-dedos">${dedos.map((d) => `<span><b class="dedo-${d.dedo}">${d.dedo}</b><span class="oculto">${DEDOS[d.dedo]}: </span>${ACCION[d.accion]}</span>`).join('')}</p>
      <div class="botones centro"><button type="button" class="boton" data-hacer="repetir">${icono('bucle')}Ver otra vez</button></div>
    </div>`;

  const poner = (d, s, visible) => {
    const g = cont.querySelector(`[data-dedo="${d.dedo}"]`);
    if (!g) return;
    g.style.opacity = visible ? 1 : 0;
    if (!s) return;
    const p = lugar(s);
    g.style.transform = `translate(${p.x}px, ${p.y}px)`;
    g.querySelector('rect').style.width = `${p.ancho}px`;
  };
  // O y X de cada acorde: las pinta el diagrama de partida; al llegar se cambian por las del otro.
  const mudas = (ac) => {
    const svg = cont.querySelector('.cambio-dibujo svg');
    svg.querySelectorAll('.d-aire, .d-muda').forEach((x) => x.remove());
    const caja = document.createElement('div');
    caja.innerHTML = diagrama(ac, { ini, filas });
    caja.querySelectorAll('.d-aire, .d-muda').forEach((x) => svg.prepend(x));
  };
  const luego = (ms, f) => relojes.push(setTimeout(f, ms));
  const nombre = (c) => cont.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('ahora', x.dataset.c === c));

  function animar() {
    relojes.forEach(clearTimeout);
    relojes = [];
    nombre('a');
    mudas(a);
    for (const d of dedos) {
      const g = cont.querySelector(`[data-dedo="${d.dedo}"]`);
      g.classList.remove('fijo');
      g.style.transition = 'none';
      poner(d, d.de || d.a, Boolean(d.de));
    }
    if (quieto) { luego(1200, () => { dedos.forEach((d) => poner(d, d.a || d.de, Boolean(d.a))); mudas(b); nombre('b'); }); return; }
    luego(60, () => dedos.forEach((d) => { cont.querySelector(`[data-dedo="${d.dedo}"]`).style.transition = ''; }));
    let t = 1000;
    luego(t, () => dedos.forEach((d) => {
      if (d.accion === 'fijo') cont.querySelector(`[data-dedo="${d.dedo}"]`)?.classList.add('fijo');
      if (d.accion === 'levanta') poner(d, d.de, false);
    }));
    const ordenes = [...new Set(dedos.map((d) => d.orden))].filter((n) => n > 0).sort((x, y) => x - y);
    for (const n of ordenes) {
      t += 650;
      luego(t, () => dedos.filter((d) => d.orden === n).forEach((d) => poner(d, d.a, true)));
    }
    luego(t + 500, () => { mudas(b); nombre('b'); });
  }
  animar();
  cont.querySelector('[data-hacer]').onclick = animar;
  return () => relojes.forEach(clearTimeout);
}

export function ventanaCambio(a, b) {
  let limpiar = () => {};
  const d = ventana('<h2>Cómo cambiar</h2><div class="aqui"></div><div class="botones centro"><button type="button" class="boton" data-oir="a"></button><button type="button" class="boton" data-oir="b"></button></div>', { alCerrar: () => limpiar() });
  limpiar = pintarCambio(d.querySelector('.aqui'), a, b);
  for (const [k, ac] of [['a', a], ['b', b]]) {
    const x = d.querySelector(`[data-oir="${k}"]`);
    x.innerHTML = `${icono('sonido')}${esc(ac.nombre)}`;
    x.onclick = async () => { await audio.despertar(); audio.rasguear(ac, { acento: true }); };
  }
}
