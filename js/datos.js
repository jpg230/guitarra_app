// Carga el contenido de /data y lo indexa.
async function json(nombre) {
  const r = await fetch(`data/${nombre}.json`);
  if (!r.ok) throw new Error(`No se pudo cargar ${nombre}.json`);
  return r.json();
}

const indice = (lista) => new Map(lista.map((x) => [x.id, x]));

export async function cargar() {
  const [a, r, l, c] = await Promise.all(['acordes', 'ritmos', 'lecciones', 'canciones'].map(json));
  const acordes = indice(a.acordes), ritmos = indice(r.ritmos), lecciones = indice(l.lecciones), canciones = indice(c.canciones);
  return {
    grupos: a.grupos, estilos: c.estilos,
    acordes: a.acordes, ritmos: r.ritmos, lecciones: l.lecciones, canciones: c.canciones,
    acorde: (id) => acordes.get(id),
    ritmo: (id) => ritmos.get(id),
    leccion: (id) => lecciones.get(id),
    cancion: (id) => canciones.get(id),
    numeroLeccion: (id) => l.lecciones.findIndex((x) => x.id === id) + 1,
  };
}
