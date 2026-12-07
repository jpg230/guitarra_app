// Carga el contenido de /data y lo indexa.
import { crearBuscador, leerAcorde, comoAcorde } from './armonia.js';

async function json(nombre) {
  const r = await fetch(`data/${nombre}.json`);
  if (!r.ok) throw new Error(`No se pudo cargar ${nombre}.json`);
  return r.json();
}

const indice = (lista) => new Map(lista.map((x) => [x.id, x]));

export async function cargar() {
  const [a, r, l, c, p] = await Promise.all(['acordes', 'ritmos', 'lecciones', 'canciones', 'riffs'].map(json));
  return indexar(a, r, l, c, p);
}

export function indexar(a, r, l, c, p) {
  const acordes = indice(a.acordes), ritmos = indice(r.ritmos), percusiones = indice(r.percusiones);
  const lecciones = indice(l.lecciones), canciones = indice(c.canciones), riffs = indice(p.riffs);
  const buscador = crearBuscador(a.acordes);
  const hechos = new Map();

  // Un acorde por su identificador (lam) o por su nombre (F#m7). Los que no están escritos se generan.
  function acorde(id) {
    if (acordes.has(id)) return acordes.get(id);
    if (!hechos.has(id)) {
      const ac = leerAcorde(id);
      const pos = ac && buscador.posiciones(ac)[0];
      hechos.set(id, pos ? { ...(pos.id ? acordes.get(pos.id) : comoAcorde(ac, pos)) } : undefined);
    }
    return hechos.get(id);
  }

  return {
    grupos: a.grupos, estilos: c.estilos, familias: r.familias, gruposRiffs: p.grupos,
    acordes: a.acordes, ritmos: r.ritmos, lecciones: l.lecciones, canciones: c.canciones, riffs: p.riffs,
    acorde, buscador,
    ritmo: (id) => ritmos.get(id),
    percusion: (id) => percusiones.get(id) || null,
    leccion: (id) => lecciones.get(id),
    cancion: (id) => canciones.get(id),
    riff: (id) => riffs.get(id),
    numeroLeccion: (id) => l.lecciones.findIndex((x) => x.id === id) + 1,
  };
}
