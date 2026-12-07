// Teoría musical y montaje de canciones. Funciones puras: las usan la aplicación y los tests.

export const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOMBRES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];

// Cuerdas al aire en MIDI, de la sexta (grave) a la primera (aguda).
export const AFINACION = [40, 45, 50, 55, 59, 64];
export const NOMBRE_CUERDA = ['Mi', 'La', 'Re', 'Sol', 'Si', 'Mi'];
export const CUERDAS = 6;

export const frecuencia = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const midiDe = (hz) => 69 + 12 * Math.log2(hz / 440);
export const claseDe = (midi) => NOTAS[((midi % 12) + 12) % 12];
export const nombreNota = (midi) => NOMBRES[((midi % 12) + 12) % 12];

// Nota MIDI de cada cuerda del acorde, o null si esa cuerda no se toca.
export function notasDeAcorde(acorde, cejilla = 0) {
  return acorde.trastes.map((t, i) => (t < 0 ? null : AFINACION[i] + t + cejilla));
}

// Traste por el que empieza el diagrama.
export function trasteInicial(acorde) {
  const pisados = acorde.trastes.filter((t) => t > 0);
  return Math.max(0, ...pisados) <= 4 ? 1 : Math.min(...pisados);
}

// «do re» en un compás de 4 -> ['do', 'do', 're', 're'].
export function pulsosDeCompas(texto, compas) {
  const acordes = texto.trim().split(/\s+/);
  if (compas % acordes.length) throw new Error(`«${texto}» no se reparte en ${compas} pulsos`);
  const cada = compas / acordes.length;
  return acordes.flatMap((a) => Array(cada).fill(a));
}

// Convierte una canción en la lista plana de compases que toca el reproductor.
export function montarCancion(cancion, cambiar = (id) => id) {
  const compases = [];
  const tramos = [];
  cancion.estructura.forEach((entrada, i) => {
    const id = typeof entrada === 'string' ? entrada : entrada.seccion;
    const seccion = cancion.secciones[id];
    if (!seccion) throw new Error(`${cancion.id}: no existe la sección «${id}»`);
    const desde = compases.length;
    for (const texto of seccion.compases) {
      compases.push({ tramo: i, pulsos: pulsosDeCompas(texto, cancion.compas).map(cambiar) });
    }
    tramos.push({ id, nombre: seccion.nombre, desde, hasta: compases.length - 1, letra: entrada.letra || null });
  });
  return { compases, tramos };
}

export function acordesDeCancion(cancion) {
  const ids = new Set();
  for (const s of Object.values(cancion.secciones)) {
    for (const c of s.compases) c.trim().split(/\s+/).forEach((a) => ids.add(a));
  }
  return [...ids];
}

export function enlacesDe(cancion) {
  const artista = cancion.tradicional ? '' : ` ${cancion.interprete}`;
  const q = `${cancion.titulo}${artista}`;
  return {
    spotify: `https://open.spotify.com/search/${encodeURIComponent(q)}`,
    youtube: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  };
}
