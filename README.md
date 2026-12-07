# Guitarra

Aplicación para aprender a tocar la guitarra desde cero, en español: lecciones, acordes, ritmos, afinador y quince canciones con acompañamiento. Funciona en el móvil y en el ordenador, se instala y no necesita conexión.

**Abrir:** <https://jpg230.github.io/guitarra_app/>

## Instalarla

- **Android (Chrome):** abre el enlace, menú ⋮ → «Añadir a pantalla de inicio» → «Instalar».
- **Windows (Edge o Chrome):** abre el enlace y pulsa el icono de instalar de la barra de direcciones.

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
| `js/` | Teoría (`musica`), síntesis (`sintesis`, `audio`), secuenciador (`reproductor`), afinador (`tono`), diagramas |
| `js/vistas/` | Una pantalla por archivo |
| `sw.js` | Modo sin conexión: si añades un archivo a la aplicación, añádelo a su lista |
| `tests/` | Pruebas |

## Añadir contenido

Basta con editar los JSON de `data/` y ejecutar `npm test`, que avisa de cualquier incoherencia.

### Un acorde (`data/acordes.json`)

```json
{
  "id": "lam", "nombre": "Lam", "americano": "Am", "grupo": "basicos",
  "notas": ["A", "C", "E"],
  "trastes": [-1, 0, 2, 2, 1, 0],
  "dedos":   [0, 0, 2, 3, 1, 0],
  "colocacion": "Cómo poner la mano…",
  "errores": ["Un error típico…"]
}
```

- `trastes` y `dedos` van **de la sexta cuerda (grave) a la primera**. Traste `-1` = no se toca, `0` = al aire. Dedo `0` = ninguno, `1` índice, `2` corazón, `3` anular, `4` meñique.
- `notas`: en notación americana con sostenidos; la primera es la fundamental. La prueba comprueba que la digitación da exactamente esas notas.
- `grupo`: uno de los de la lista `grupos`.
- `cejilla` (si la hay): `{ "traste": 1, "desde": 6, "hasta": 1, "dedo": 1 }`, en números de cuerda.
- `conCejilla` (opcional): en una versión fácil, el `id` de la versión con cejilla. Permite cambiarla en las canciones con un botón.

### Un ritmo (`data/ritmos.json`)

```json
{
  "id": "pop", "nombre": "Pop 4/4", "compas": 4, "subdivision": 2, "bpm": 75,
  "acorde": "sol", "leccion": "rasgueos",
  "pasos": ["abajo!", "-", "abajo", "arriba", "-", "arriba", "abajo", "arriba"],
  "percusion": { "bombo": [0, 5], "caja": [2, 6] },
  "explicacion": "…", "consejo": "…"
}
```

- `pasos`: `compas × subdivision` entradas. Valen `abajo`, `arriba`, `golpe` (chasquido apagado), `mute` (palm mute), `bajo` (solo la cuerda grave) y `-` (silencio). Con `!` al final, acentuado.
- `percusion`: en qué pasos suena cada instrumento: `bombo`, `caja`, `charles`, `cajonGrave`, `cajonAgudo`, `palmas`.

### Una canción (`data/canciones.json`)

```json
{
  "id": "no-dudaria", "titulo": "No dudaría", "interprete": "Antonio Flores", "estilo": "rumba",
  "dificultad": 1, "bpm": 88, "compas": 4, "cejilla": 5, "ritmo": "balada", "leccion": "rasgueos",
  "nota": "Un consejo para tocarla.",
  "secciones": {
    "estrofa": { "nombre": "Estrofa", "compases": ["sol", "sol", "re", "re", "do", "re", "sol", "sol"] }
  },
  "estructura": ["estrofa", "estrofa"]
}
```

- `compases`: un texto por compás con el `id` del acorde. Dos acordes en un compás: `"do re"`.
- `estructura`: el orden en que suenan las secciones.
- `cejilla`: traste de la cejilla para sonar como el disco; `0` si no hace falta.
- `leccion`: la que conviene haber hecho antes.
- El `ritmo` tiene que ser del mismo `compas`.
- **Solo en canciones populares tradicionales** (`"tradicional": true`, estilo `popular`): letra dentro de la estructura, con `{ "seccion": "copla", "letra": ["verso", "verso"] }`.

### Una lección (`data/lecciones.json`)

Una lista de `bloques`, cada uno con su `tipo`: `texto` (`parrafos`), `lista` (`items`), `consejo` (`texto`), `ilustracion` (`cual`: `guitarra`, `mano` o `diagrama`), `acordes` (`ids`), `ritmo` (`id`), `progresion` (`compases`, `ritmo`, `bpm`), `cambios` (`pares`) y `enlace` (`texto`, `ruta`). Casi todos admiten `titulo`.

## Derechos de autor

De las canciones con derechos solo se incluyen acordes, estructura, tempo y patrón de rasgueo: ni letra, ni melodía, ni riffs, ni audio. El sonido se sintetiza en el navegador. De dónde sale cada canción: [docs/canciones.md](docs/canciones.md).

Tipografía de los títulos: Bricolage Grotesque, con licencia SIL OFL (`fonts/LICENSE-bricolage.txt`).
