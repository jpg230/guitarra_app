# Guitarra

Aplicación para aprender a tocar la guitarra desde cero, en español: lecciones, acordes, ritmos, punteos, afinador, diecisiete canciones con acompañamiento y una biblioteca propia. Funciona en el móvil y en el ordenador, se instala y no necesita conexión.

**Abrir:** <https://jpg230.github.io/guitarra_app/>

## Instalarla

- **Android (Chrome):** abre el enlace, menú ⋮ → «Añadir a pantalla de inicio» → «Instalar».
- **Windows (Edge o Chrome):** abre el enlace y pulsa el icono de instalar de la barra de direcciones.

## Tus canciones

- **Añadirlas:** Canciones → «Añadir una canción». Pega el texto de un cancionero (acordes sobre la letra, ChordPro o tablatura, en notación española o americana), repasa lo detectado y guarda. Todo se queda en tu dispositivo.
- **Tocar con la original:** vincula un vídeo de YouTube o un archivo de audio tuyo. En «Marcar tiempos», toca la pantalla, la barra espaciadora o el pedal cada vez que cambie el acorde; después la hoja sigue a la grabación a cualquier velocidad.
- **Cambiar de dispositivo:** Canciones → «Pasar la biblioteca a otro dispositivo». Los audios no van en el fichero.
- **Con guitarra en las manos:** espacio (o Intro) toca y para; las flechas o un pedal Bluetooth de pasar páginas cambian de sección.

## Desarrollo

No hay paso de compilación: son archivos estáticos. Node solo hace falta para las pruebas.

```
npm install
npm start          # http://localhost:8123/
npm test           # datos, digitaciones, afinación de la síntesis y del afinador
npx playwright install chromium
npm run e2e        # la aplicación entera, en móvil y escritorio
npm run iconos     # regenera los PNG desde icons/icono.svg
```

Cada `push` a `main` pasa las pruebas y, si salen bien, publica en GitHub Pages a través de la rama `gh-pages` (`.github/workflows/publicar.yml`). Esa rama se genera sola: no se edita a mano.

| Carpeta | Contenido |
|---|---|
| `data/` | Todo el contenido, en JSON |
| `js/` | Teoría (`musica`, `armonia`), importador, biblioteca, sincronización, tablatura, síntesis (`sintesis`, `audio`), secuenciadores (`reproductor`, `punteo`), afinador (`tono`) |
| `js/vistas/` | Una pantalla por archivo |
| `sw.js` | Modo sin conexión: si añades un archivo a la aplicación, añádelo a su lista |
| `tests/` | Pruebas |

## Añadir contenido

Basta con editar los JSON de `data/` y ejecutar `npm test`, que avisa de cualquier incoherencia.

### Un acorde (`data/acordes.json`)

```json
{
  "id": "lam", "nombre": "Lam", "americano": "Am", "grupo": "basicos",
  "trastes": [-1, 0, 2, 2, 1, 0],
  "dedos":   [0, 0, 2, 3, 1, 0],
  "colocacion": "Cómo poner la mano…",
  "errores": ["Un error típico…"]
}
```

- `trastes` y `dedos` van **de la sexta cuerda (grave) a la primera**. Traste `-1` = no se toca, `0` = al aire. Dedo `0` = ninguno, `1` índice, `2` corazón, `3` anular, `4` meñique.
- `americano`: de aquí salen las notas. La prueba comprueba que la digitación las da (como mucho puede faltar la quinta).
- `grupo`: uno de los de la lista `grupos`.
- `cejilla` (si la hay): `{ "traste": 1, "desde": 6, "hasta": 1, "dedo": 1 }`, en números de cuerda.
- `conCejilla` (opcional): en una versión fácil, el `id` de la versión con cejilla. Permite cambiarla en las canciones con un botón.

### Un ritmo (`data/ritmos.json`)

```json
{
  "id": "pop", "nombre": "Pop 4/4", "familia": "rasgueo", "compas": 4, "subdivision": 2, "bpm": 75,
  "acorde": "sol", "leccion": "rasgueos", "percusion": "pop",
  "pasos": ["abajo!", "-", "abajo", "arriba", "-", "arriba", "abajo", "arriba"],
  "explicacion": "…", "consejo": "…"
}
```

- `pasos`: `compas × subdivision` entradas por compás, en uno o varios compases. Valen `abajo`, `arriba`, `golpe` (chasquido apagado), `mute` (palm mute), `bajo` y `bajo2` (bajo y bajo alterno), `remate`, `a` seguida de cuerdas (`a3`, `a12`: arpegio) y `-`. Con `!`, acentuado.
- `swing`: `1` para corcheas con balanceo.
- `percusion`: `id` de la lista `percusiones`, donde los golpes se dan en semicorcheas (`"4!"` fuerte, `"6-"` flojo), con `redoble` de final de sección, `plato` de entrada y `golpeFinal`.

### Una canción (`data/canciones.json`)

```json
{
  "id": "mi-cancion", "titulo": "Mi canción", "interprete": "Yo", "estilo": "rumba",
  "dificultad": 1, "bpm": 88, "compas": 4, "cejilla": 0, "ritmo": "balada", "percusion": "pop", "leccion": "rasgueos",
  "nota": "Un consejo para tocarla.",
  "secciones": {
    "estrofa": { "nombre": "Estrofa", "dinamica": 0.8, "compases": ["sol", "do re", "sol . do re", "sol!"] }
  },
  "estructura": ["estrofa", "estrofa"]
}
```

- `compases`: un texto por compás, repartido por igual entre sus palabras. Cada palabra es un acorde, `.` (sigue el anterior), `x` (corte: silencio), `m` (golpe apagado) o un acorde con `!` (un golpe que se deja sonar).
- Cada sección puede llevar su `ritmo`, `percusion` (`""` = sin), `dinamica` (1 = normal), `redoble: false` y `plato: true`. Acaba la canción con un golpe (`sol!`).
- `cejilla`: traste para sonar como el disco. El `ritmo` tiene que ser del mismo `compas`.
- **Solo en populares** (`"tradicional": true`, estilo `popular`): letra en la estructura, con `{ "seccion": "copla", "versos": ["[Am]Verso en Chord[G]Pro"] }`. Los acordes de la letra tienen que ser los cambios de los compases.

### Un punteo (`data/riffs.json`)

`compases` en notación propia: `"6/0 6/3 5/0:2 -:1 5/2h"` es cuerda/traste, `:` duración en unidades (`unidad` por pulso), `+` notas a la vez, `-` silencio, `~` prolonga y al final la técnica (`h` ligado, `s` deslizar, `b` estirar, `v` vibrato, `x` apagada, `m` palm mute). Solo ejercicios propios o, con `"popular": true`, melodías populares.

### Una lección (`data/lecciones.json`)

Una lista de `bloques`, cada uno con su `tipo`: `texto` (`parrafos`), `lista` (`items`), `consejo` (`texto`), `ilustracion` (`cual`: `guitarra`, `mano` o `diagrama`), `acordes` (`ids`), `ritmo` (`id`), `progresion` (`compases`, `ritmo`, `bpm`), `cambios` (`pares`), `riffs` (`ids`) y `enlace` (`texto`, `ruta`). Casi todos admiten `titulo`.

## Derechos de autor

De las canciones con derechos solo se incluyen acordes, estructura, tempo y patrón de rasgueo: ni letra, ni melodía, ni riffs, ni audio. El sonido se sintetiza en el navegador. Lo que pega o abre cada persona se queda en su dispositivo, y los vídeos se ven en el reproductor oficial de YouTube. De dónde sale cada canción: [docs/canciones.md](docs/canciones.md).

Tipografía de los títulos: Bricolage Grotesque, con licencia SIL OFL (`fonts/LICENSE-bricolage.txt`).
