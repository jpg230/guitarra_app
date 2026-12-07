// Funcionamiento sin conexión. El despliegue sustituye la versión por el identificador del commit.
const VERSION = '567fad773b';
const CACHE = `guitarra-${VERSION}`;
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'fonts/bricolage.woff2', 'css/estilos.css', 'icons/icono-192.png',
  'icons/icono-512.png', 'icons/icono-maskable-512.png', 'icons/icono.svg', 'data/acordes.json', 'data/canciones.json',
  'data/lecciones.json', 'data/riffs.json', 'data/ritmos.json', 'js/app.js', 'js/armonia.js', 'js/audio.js', 'js/biblioteca.js',
  'js/datos.js', 'js/diagrama.js', 'js/ficha.js', 'js/ilustraciones.js', 'js/importador.js', 'js/musica.js', 'js/obra.js',
  'js/original.js', 'js/pantalla.js', 'js/progreso.js', 'js/punteo.js', 'js/reproductor.js', 'js/sincronia.js', 'js/sintesis.js',
  'js/tablatura.js', 'js/teclas.js', 'js/tono.js', 'js/transicion.js', 'js/ui.js', 'js/vistas/acordes.js', 'js/vistas/afinador.js',
  'js/vistas/cambio.js', 'js/vistas/cambios.js', 'js/vistas/cancionero.js', 'js/vistas/canciones.js', 'js/vistas/hoja.js',
  'js/vistas/importar.js', 'js/vistas/inicio.js', 'js/vistas/lecciones.js', 'js/vistas/original.js', 'js/vistas/practica.js',
  'js/vistas/riffs.js', 'js/vistas/ritmos.js', 'js/vistas/tabla.js', 'js/vistas/tocar.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('guitarra-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// La versión nueva espera a que el usuario acepte, para no cambiar los archivos a mitad de una canción.
self.addEventListener('message', (e) => { if (e.data === 'actualizar') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const guardado = await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true });
    return guardado || fetch(e.request);
  })());
});
