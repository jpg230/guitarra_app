# Guitarra: normas del proyecto

Aplicación personal para aprender guitarra desde cero. Interfaz en español; móvil Android primero, usable en Windows. Publicada en <https://jpg230.github.io/guitarra_app/>.

## Derechos de autor (regla obligatoria, palabras del dueño del proyecto)

> El repositorio y la aplicación publicada son públicos. Ni en los datos, ni en los tests, ni en los ejemplos se incluye letra, melodía, riff, tablatura, audio ni vídeo de obras protegidas. De las canciones protegidas que trae la aplicación solo van acordes, estructura, tempo y acompañamiento. Las letras con acordes y las tablaturas de canciones protegidas solo entran porque yo las pego en el importador (sección 4), y se guardan únicamente en mi dispositivo. El audio original solo se usa a través del reproductor oficial incrustado de YouTube o desde archivos que yo abra desde mi dispositivo (sección 5). Nunca descargues ni extraigas audio o vídeo de YouTube ni de ninguna web, y no programes lectura de webs de cancioneros. Las obras populares tradicionales o de dominio público sí pueden llevar letra y melodía.

- Solo las populares (`"tradicional": true`, estilo `popular`) llevan `versos`; solo los riffs `popular` llevan melodía ajena. `tests/datos.test.js` lo vigila: no se relaja.
- Las pruebas del importador usan textos inventados o populares; las de YouTube, una API simulada; las de audio, un WAV generado.
- Los enlaces para escuchar son búsquedas. Ningún identificador de vídeo en el repositorio.

## Arquitectura

- Web estática: HTML, CSS y módulos ES. Sin backend, sin dependencias en ejecución y sin compilación. Node solo para pruebas e iconos.
- Todo el contenido está en `data/*.json`. Añadir un acorde, ritmo o canción no debe tocar código. Formato en el README.
- `js/musica.js`, `js/sintesis.js`, `js/tono.js`, `js/diagrama.js`, `js/armonia.js`, `js/transicion.js`, `js/importador.js`, `js/sincronia.js`, `js/tablatura.js` y `js/ficha.js` son funciones puras, probadas en Node. No usar ahí `document` ni `window`.
- Cada vista exporta `(contenedor, datos, ...params)` y devuelve su función de limpieza (parar el sonido, soltar el micrófono, quitar escuchas). Al añadir una vista, regístrala en `RUTAS` de `js/app.js`.
- `js/obra.js` hace que una canción incluida y una importada se vean igual (`montar()` → compases, tramos y cambios). Tocar, la hoja y «Con la original» trabajan sobre una obra, nunca sobre los datos crudos.
- `js/original.js` da el mismo manejo a un vídeo de YouTube y a un archivo; el acompañamiento sintetizado de `js/vistas/original.js` imita ese manejo.
- Lo que llega de fuera (texto pegado, biblioteca importada, IndexedDB, localStorage) pasa siempre por `limpiarFicha` o equivalente, y por `esc()` al pintarlo. `index.html` lleva una CSP: un dominio nuevo hay que añadirlo ahí.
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
- La biblioteca personal va en IndexedDB (`guitarra-biblioteca`: `fichas` y `audios`). Exportar no incluye audios; al importar gana la ficha modificada más tarde. Las canciones incluidas solo tienen ficha para su grabación y sus marcas.
- Una marca es `{ t, i }`: segundo de la canción y número de cambio de la hoja. Como es tiempo de la canción, cambiar la velocidad no la descuadra.
- En la letra, cada acorde va dentro de su palabra, que no se parte: así viaja con su sílaba.
- Acordes: `data/acordes.json` manda; lo que falte lo calcula `generar()` y se marca como generado. Se ofrece primero la posición más fácil, con ventaja para las escritas a mano.
- Teclado y pedal en un solo sitio, `js/teclas.js`: espacio alterna y las flechas o Av/Re Pág cambian de sección, aunque haya un botón enfocado. Con un vídeo delante, el foco vuelve a la página para que el pedal siga mandando.
- La reducción de voz es resta de canales con los graves conservados: aproximada por definición, y así se dice en pantalla.
- Paleta añil, albero, clavel y cal; botones de 48 px como mínimo y más grandes en el acompañamiento. Modo oscuro automático.
- Fuentes de acordes y tempos, y canciones sustituidas: `docs/canciones.md`.

## Antes de dar algo por terminado

`npm test` y `npm run e2e` tienen que pasar. Si cambia el diseño, revisarlo a 360 px de ancho, en horizontal, en escritorio y en oscuro.
