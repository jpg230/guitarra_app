// Reproductor pequeño para lecciones y ritmos: un rasgueo sobre uno o varios acordes.
import { icono, esc, rejilla } from '../ui.js';
import { compasesSueltos } from '../musica.js';
import { Reproductor } from '../reproductor.js';
import { mantenerEncendida } from '../pantalla.js';
import * as progreso from '../progreso.js';

let activo = null; // solo suena una práctica a la vez

export function practica(cont, datos, { compases, ritmo, bpm, elegirAcorde = false }) {
  const aj = progreso.ajustes();
  const caja = document.createElement('div');
  caja.className = 'practica';
  caja.innerHTML = `
    ${elegirAcorde ? '' : `<ol class="rueda">${compases.map((c, i) => `<li data-i="${i}">${c.split(' ').map((id) => esc(datos.acorde(id).nombre)).join(' ')}</li>`).join('')}</ol>`}
    ${rejilla(ritmo)}
    <div class="practica-mandos">
      <button type="button" class="boton principal grande" data-hacer="tocar">${icono('tocar')}<span>Tocar</span></button>
      <label class="tempo"><span>Velocidad <b>${bpm}</b> BPM</span><input type="range" min="40" max="180" step="1" value="${bpm}"></label>
      ${elegirAcorde ? `<label class="campo">Acorde<select>${datos.acordes.map((a) => `<option value="${a.id}"${a.id === compases[0] ? ' selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select></label>` : ''}
      <label class="interruptor"><input type="checkbox" data-ajuste="percusion"${aj.percusion ? ' checked' : ''}>Percusión</label>
      <label class="interruptor"><input type="checkbox" data-ajuste="metronomo"${aj.metronomo ? ' checked' : ''}>Metrónomo</label>
    </div>`;
  cont.append(caja);

  // Con un ritmo de varios compases y un solo acorde, se repite el acorde para oír el ritmo entero.
  const vueltas = Math.max(1, Math.round(ritmo.pasos.length / (ritmo.compas * ritmo.subdivision)));
  const montar = (lista) => compasesSueltos(lista.length < vueltas ? Array(vueltas).fill(lista[0]) : lista, ritmo, datos.percusion(ritmo.percusion));
  const rep = new Reproductor({ compases: montar(compases), bpm, acorde: datos.acorde });
  rep.repetir = true;
  rep.percusion = aj.percusion;
  rep.metronomo = aj.metronomo;

  const boton = caja.querySelector('[data-hacer]');
  const pasos = [...caja.querySelectorAll('.paso')];
  const rueda = [...caja.querySelectorAll('.rueda li')];
  const poner = (rotulo, ic) => { boton.innerHTML = `${icono(ic)}<span>${rotulo}</span>`; };

  rep.alContar = (n) => poner(`Preparado… ${n}`, 'parar');
  rep.alPaso = ({ compas, paso }) => {
    if (paso === 0) poner('Parar', 'parar');
    pasos.forEach((p, i) => p.classList.toggle('ahora', i === paso));
    rueda.forEach((p, i) => p.classList.toggle('ahora', i === compas));
  };
  rep.alParar = () => {
    poner('Tocar', 'tocar');
    caja.classList.remove('sonando');
    [...pasos, ...rueda].forEach((p) => p.classList.remove('ahora'));
    mantenerEncendida(false);
    if (activo === rep) activo = null;
  };
  boton.onclick = () => {
    if (rep.sonando) return rep.parar();
    activo?.parar();
    activo = rep;
    caja.classList.add('sonando');
    poner('Parar', 'parar');
    mantenerEncendida(true);
    rep.iniciar();
  };
  caja.querySelector('input[type=range]').oninput = (e) => {
    rep.bpm = Number(e.target.value);
    caja.querySelector('.tempo b').textContent = e.target.value;
  };
  caja.querySelectorAll('[data-ajuste]').forEach((i) => {
    i.onchange = () => { rep[i.dataset.ajuste] = i.checked; progreso.ajustar(i.dataset.ajuste, i.checked); };
  });
  const sel = caja.querySelector('select');
  if (sel) sel.onchange = () => { rep.compases = montar([sel.value]); };

  return () => rep.parar();
}
