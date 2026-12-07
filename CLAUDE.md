# Guitarra: normas del proyecto

Aplicación personal para aprender guitarra desde cero. Interfaz en español; móvil Android primero, usable en Windows. Publicada en <https://jpg230.github.io/guitarra_app/>.

## Límites de derechos de autor (obligatorios)

- De las canciones con derechos **solo** se incluyen acordes, estructura, tempo y patrón de rasgueo.
- Nunca letra (ni un verso, tampoco en comentarios, pruebas o documentos), melodía, riffs, punteos característicos ni audio original.
- Solo las populares tradicionales (`"tradicional": true`, estilo `popular`) llevan letra.
- Los enlaces para escuchar se construyen como búsqueda (Spotify y YouTube). Nunca identificadores escritos de memoria.
- `tests/datos.test.js` vigila estas normas: no se relajan para que pase una canción.

## Arquitectura

- Web estática: HTML, CSS y módulos ES. Sin backend, sin dependencias en ejecución y sin compilación. Node solo para pruebas e iconos.
- Todo el contenido está en `data/*.json`. Añadir un acorde, ritmo o canción no debe tocar código. Formato en el README.
- `js/musica.js`, `js/sintesis.js`, `js/tono.js` y `js/diagrama.js` son funciones puras, probadas en Node. No usar ahí `document` ni `window`.
- Cada vista exporta `(contenedor, datos, ...params)` y devuelve su función de limpieza (parar el sonido, soltar el micrófono, quitar escuchas). Al añadir una vista, regístrala en `RUTAS` de `js/app.js`.
- El secuenciador programa el audio 200 ms por delante y avisa a la pantalla cuando suena cada paso. La pantalla nunca marca el tiempo.
- `sw.js` lleva la lista de archivos para el modo sin conexión (una prueba la comprueba). El despliegue pone la versión: no editarla a mano.
- Rutas relativas siempre: la aplicación vive en `/guitarra_app/`.

## Decisiones

- Publicación: `.github/workflows/publicar.yml` prueba y empuja los archivos a la rama `gh-pages`, que es la que sirve Pages. No editar esa rama a mano ni cambiar el origen de Pages sin cambiar el workflow.
- Código, datos y comentarios en español. Nombres de acordes en español con el americano debajo.
- Cuerdas de la sexta a la primera en todos los arrays.
- «Fa fácil» es Fa con séptima mayor (xx3210), sin ninguna cejilla. Las canciones usan por defecto Fa fácil y Sim fácil; la opción «con cejilla de dedo» las cambia por las completas.
- La guitarra suena por defecto **sin** la cejilla de la canción, porque quien empieza puede no tener una. La opción «Llevo la cejilla puesta» la sube al tono del disco.
- Las canciones arrancan al 70 % de velocidad. La lección recomendada es un consejo, nunca un candado.
- El permiso del micrófono se pide solo al abrir el afinador.
- El progreso va en `localStorage` (clave `guitarra-progreso-v1`), siempre dentro de try/catch.
- Paleta añil, albero, clavel y cal; botones de 48 px como mínimo y más grandes en el acompañamiento. Modo oscuro automático.
- Fuentes de acordes y tempos, y canciones sustituidas: `docs/canciones.md`.

## Antes de dar algo por terminado

`npm test` y `npm run e2e` tienen que pasar. Si cambia el diseño, revisarlo a 360 px de ancho, en escritorio y en oscuro.
