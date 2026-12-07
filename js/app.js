// Arranque, menú y navegación por la almohadilla de la dirección (#/acordes, #/cancion/...).
import { cargar } from './datos.js';
import { icono, avisar, esc } from './ui.js';
import inicio from './vistas/inicio.js';
import { listaLecciones, unaLeccion } from './vistas/lecciones.js';
import { listaAcordes, unAcorde, cejillas } from './vistas/acordes.js';
import { listaRitmos, unRitmo } from './vistas/ritmos.js';
import { listaCanciones, unaCancion } from './vistas/canciones.js';
import tocar from './vistas/tocar.js';
import cambios from './vistas/cambios.js';
import afinador from './vistas/afinador.js';
import importar from './vistas/importar.js';
import cancionero from './vistas/cancionero.js';
import original from './vistas/original.js';
import { listaRiffs, unRiff } from './vistas/riffs.js';

const MENU = [
  ['inicio', 'Inicio', '#/'], ['lecciones', 'Lecciones', '#/lecciones'], ['acordes', 'Acordes', '#/acordes'],
  ['ritmos', 'Ritmos', '#/ritmos'], ['canciones', 'Canciones', '#/canciones'], ['afinador', 'Afinador', '#/afinador'],
];

// [patrón, sección del menú, vista, sin menú]
const RUTAS = [
  [/^\/?$/, 'inicio', inicio],
  [/^\/lecciones$/, 'lecciones', listaLecciones],
  [/^\/leccion\/([\w-]+)$/, 'lecciones', unaLeccion],
  [/^\/cambios(?:\/([\w-]+)\/([\w-]+))?$/, 'lecciones', cambios],
  [/^\/acordes$/, 'acordes', listaAcordes],
  [/^\/acorde\/([^/]+)$/, 'acordes', unAcorde],
  [/^\/cejillas$/, 'acordes', cejillas],
  [/^\/ritmos$/, 'ritmos', listaRitmos],
  [/^\/ritmo\/([\w-]+)$/, 'ritmos', unRitmo],
  [/^\/canciones$/, 'canciones', listaCanciones],
  [/^\/cancion\/([\w-]+)$/, 'canciones', unaCancion],
  [/^\/importar(?:\/([\w-]+))?$/, 'canciones', importar],
  [/^\/cancionero\/([\w-]+)$/, 'canciones', cancionero, true],
  [/^\/original\/([\w-]+)$/, 'canciones', original, true],
  [/^\/tocar\/([\w-]+)$/, 'canciones', tocar, true],
  [/^\/riffs$/, 'lecciones', listaRiffs],
  [/^\/riff\/([\w-]+)(?:\/(\d+))?$/, 'lecciones', unRiff, true],
  [/^\/afinador$/, 'afinador', afinador],
];

const cont = document.getElementById('contenido');
const menu = document.getElementById('menu');
let limpiar = null;
let ojo = null;
let datos;

menu.innerHTML = `<a class="marca" href="#/"><img src="icons/icono.svg" alt="" width="36" height="36">Guitarra</a>` +
  MENU.map(([id, nombre, href]) => `<a href="${href}" data-seccion="${id}">${icono(id)}<span>${nombre}</span></a>`).join('');

// Pantallas por las que se ha pasado y dónde se dejó cada una, para volver al mismo sitio.
const pila = [];

function navegar() {
  const ruta = location.hash.slice(1) || '/';
  if (pila.at(-1)?.ruta === ruta) return;
  if (limpiar) { try { limpiar(); } catch (e) { console.error(e); } }
  limpiar = null;
  const primera = !pila.length;
  let y = 0;
  if (pila.at(-2)?.ruta === ruta) { pila.pop(); y = pila.at(-1).y; } else {
    if (!primera) pila.at(-1).y = ultimaY;
    pila.push({ ruta, y: 0 });
    if (pila.length > 50) pila.shift();
  }
  const hallada = RUTAS.find(([re]) => re.test(ruta));
  const [re, seccion, vista, sinMenu] = hallada || RUTAS[0];
  const params = hallada ? ruta.match(re).slice(1) : [];
  document.body.dataset.vista = sinMenu ? 'tocar' : seccion;
  menu.querySelectorAll('[data-seccion]').forEach((a) => {
    if (a.dataset.seccion === seccion) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const pagina = document.createElement('div');
  pagina.className = 'pagina';
  cont.replaceChildren(pagina);
  window.scrollTo(0, 0);
  try {
    limpiar = vista(pagina, datos, ...params) || null;
  } catch (e) {
    console.error(e);
    pagina.innerHTML = `<h1>Algo ha fallado</h1><p>Esta pantalla no se ha podido abrir (${esc(e.message)}).</p><a class="boton" href="#/">Ir al inicio</a>`;
  }
  let h1 = null;
  const titular = () => {
    const h = pagina.querySelector('h1');
    if (!h || h === h1) return;
    h1 = h;
    document.title = seccion === 'inicio' ? 'Guitarra' : `${h.textContent} · Guitarra`;
    // Quien usa lector de pantalla o teclado empieza por el título de la pantalla nueva.
    if (!primera) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  };
  titular();
  // Las canciones de la biblioteca tardan un instante en abrirse y cambian el título al llegar.
  ojo?.disconnect();
  ojo = new MutationObserver(() => { titular(); window.scrollTo(0, y); });
  if (pagina.querySelector('.cargando')) ojo.observe(pagina, { childList: true });
  window.scrollTo(0, y);
}


// Al llegar el cambio de dirección, el navegador ya puede haber movido la pantalla: se anota antes.
let ultimaY = 0;
window.addEventListener('scroll', () => { ultimaY = window.scrollY; }, { passive: true });

document.querySelector('.saltar').addEventListener('click', (e) => { e.preventDefault(); cont.focus(); });

async function arrancar() {
  try {
    datos = await cargar();
  } catch (e) {
    cont.innerHTML = '<h1 class="oculto">Guitarra</h1><p class="cargando">No se ha podido cargar el contenido. Comprueba la conexión y vuelve a abrir la aplicación.</p>';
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
    // Instalada en el móvil puede pasar días abierta: al volver a ella se mira si hay versión nueva.
    let mirado = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - mirado < 30 * 60 * 1000) return;
      mirado = Date.now();
      reg.update().catch(() => {});
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (teniaControl) location.reload(); });
  } catch { /* sin modo sin conexión */ }
}

arrancar();
