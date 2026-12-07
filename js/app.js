// Arranque, menú y navegación por la almohadilla de la dirección (#/acordes, #/cancion/...).
import { cargar } from './datos.js';
import { icono, avisar } from './ui.js';
import inicio from './vistas/inicio.js';
import { listaLecciones, unaLeccion } from './vistas/lecciones.js';
import { listaAcordes, unAcorde } from './vistas/acordes.js';
import { listaRitmos, unRitmo } from './vistas/ritmos.js';
import { listaCanciones, unaCancion } from './vistas/canciones.js';
import tocar from './vistas/tocar.js';
import cambios from './vistas/cambios.js';
import afinador from './vistas/afinador.js';

const MENU = [
  ['inicio', 'Inicio', '#/'], ['lecciones', 'Lecciones', '#/lecciones'], ['acordes', 'Acordes', '#/acordes'],
  ['ritmos', 'Ritmos', '#/ritmos'], ['canciones', 'Canciones', '#/canciones'], ['afinador', 'Afinador', '#/afinador'],
];

// [patrón, sección del menú, vista]
const RUTAS = [
  [/^\/?$/, 'inicio', inicio],
  [/^\/lecciones$/, 'lecciones', listaLecciones],
  [/^\/leccion\/([\w-]+)$/, 'lecciones', unaLeccion],
  [/^\/cambios(?:\/([\w-]+)\/([\w-]+))?$/, 'lecciones', cambios],
  [/^\/acordes$/, 'acordes', listaAcordes],
  [/^\/acorde\/([\w-]+)$/, 'acordes', unAcorde],
  [/^\/ritmos$/, 'ritmos', listaRitmos],
  [/^\/ritmo\/([\w-]+)$/, 'ritmos', unRitmo],
  [/^\/canciones$/, 'canciones', listaCanciones],
  [/^\/cancion\/([\w-]+)$/, 'canciones', unaCancion],
  [/^\/tocar\/([\w-]+)$/, 'canciones', tocar],
  [/^\/afinador$/, 'afinador', afinador],
];

const cont = document.getElementById('contenido');
const menu = document.getElementById('menu');
let limpiar = null;
let datos;

menu.innerHTML = `<a class="marca" href="#/"><img src="icons/icono.svg" alt="" width="36" height="36">Guitarra</a>` +
  MENU.map(([id, nombre, href]) => `<a href="${href}" data-seccion="${id}">${icono(id)}<span>${nombre}</span></a>`).join('');

function navegar() {
  const ruta = location.hash.slice(1) || '/';
  if (ruta === 'contenido') return;
  limpiar?.();
  limpiar = null;
  const hallada = RUTAS.find(([re]) => re.test(ruta));
  const [re, seccion, vista] = hallada || RUTAS[0];
  const params = hallada ? ruta.match(re).slice(1) : [];
  document.body.dataset.vista = vista === tocar ? 'tocar' : seccion;
  menu.querySelectorAll('[data-seccion]').forEach((a) => {
    if (a.dataset.seccion === seccion) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const pagina = document.createElement('div');
  pagina.className = 'pagina';
  cont.replaceChildren(pagina);
  limpiar = vista(pagina, datos, ...params) || null;
  const h1 = pagina.querySelector('h1');
  document.title = h1 && seccion !== 'inicio' ? `${h1.textContent} · Guitarra` : 'Guitarra';
  window.scrollTo(0, 0);
}

async function arrancar() {
  try {
    datos = await cargar();
  } catch (e) {
    cont.innerHTML = '<p class="cargando">No se ha podido cargar el contenido. Comprueba la conexión y vuelve a abrir la aplicación.</p>';
    throw e;
  }
  window.addEventListener('hashchange', navegar);
  navegar();
  document.body.dataset.lista = 'si';
  registrarSW();
}

async function registrarSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const teniaControl = Boolean(navigator.serviceWorker.controller);
    const reg = await navigator.serviceWorker.register('sw.js');
    const ofrecer = (sw) => avisar('Hay una versión nueva.', { accion: 'Actualizar', ms: 0, alPulsar: () => sw.postMessage('actualizar') });
    if (reg.waiting && teniaControl) ofrecer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      sw.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) ofrecer(sw); });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (teniaControl) location.reload(); });
  } catch { /* sin modo sin conexión */ }
}

arrancar();
