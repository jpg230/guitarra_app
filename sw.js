// Funcionamiento sin conexión. El despliegue sustituye la versión por el identificador del commit.
const VERSION = '0c132f9b5e';
const CACHE = `guitarra-${VERSION}`;
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/estilos.css', 'fonts/bricolage.woff2',
  'icons/icono.svg', 'icons/icono-192.png', 'icons/icono-512.png', 'icons/icono-maskable-512.png',
  'data/acordes.json', 'data/ritmos.json', 'data/lecciones.json', 'data/canciones.json',
  'js/app.js', 'js/audio.js', 'js/datos.js', 'js/diagrama.js', 'js/ilustraciones.js', 'js/musica.js',
  'js/pantalla.js', 'js/progreso.js', 'js/reproductor.js', 'js/sintesis.js', 'js/tono.js', 'js/ui.js',
  'js/vistas/acordes.js', 'js/vistas/afinador.js', 'js/vistas/cambios.js', 'js/vistas/canciones.js',
  'js/vistas/inicio.js', 'js/vistas/lecciones.js', 'js/vistas/practica.js', 'js/vistas/ritmos.js', 'js/vistas/tocar.js',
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
