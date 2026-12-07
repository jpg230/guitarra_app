// Progreso guardado en este dispositivo. Si localStorage falla, la aplicación funciona igual sin memoria.
const CLAVE = 'guitarra-progreso-v1';

const INICIAL = {
  lecciones: {},      // id -> fecha en que se marcó como hecha
  canciones: {},      // id -> { veces, velocidad }
  records: {},        // 'lam-mim' -> [{ fecha, n }]
  ultimo: null,       // { ruta, titulo, tipo }
  ajustes: { percusion: true, metronomo: false, guitarra: true, cuenta: true, conCejilla: false, capo: false },
};

const esObjeto = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);

let estado = leer();

function leer() {
  const base = structuredClone(INICIAL);
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE));
    if (!g || typeof g !== 'object') return base;
    // Solo se acepta lo que tiene la forma esperada: un dato dañado no debe impedir arrancar.
    const r = { ...base };
    for (const k of ['lecciones', 'canciones', 'records']) if (esObjeto(g[k])) r[k] = g[k];
    for (const k of Object.keys(r.canciones)) if (!esObjeto(r.canciones[k])) delete r.canciones[k];
    for (const k of Object.keys(r.records)) {
      r.records[k] = Array.isArray(r.records[k]) ? r.records[k].filter((m) => Number.isFinite(m?.n) && typeof m.fecha === 'string') : [];
    }
    if (esObjeto(g.ajustes)) for (const k of Object.keys(base.ajustes)) if (typeof g.ajustes[k] === 'boolean') r.ajustes[k] = g.ajustes[k];
    if (/^#\/[\w%/.-]*$/.test(g.ultimo?.ruta) && typeof g.ultimo.titulo === 'string') r.ultimo = { ruta: g.ultimo.ruta, titulo: g.ultimo.titulo };
    return r;
  } catch {
    return base;
  }
}

function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* modo privado o sin espacio */ }
}

export const leccionHecha = (id) => Boolean(estado.lecciones[id]);
export const leccionesHechas = () => Object.keys(estado.lecciones).length;
export function marcarLeccion(id, hecha) {
  if (hecha) estado.lecciones[id] = new Date().toISOString();
  else delete estado.lecciones[id];
  guardar();
}

export const ultimo = () => estado.ultimo;
export function recordarUltimo(dato) { estado.ultimo = dato; guardar(); }

export const ajustes = () => estado.ajustes;
export function ajustar(clave, valor) { estado.ajustes[clave] = valor; guardar(); }

export const cancion = (id) => ({ veces: 0, velocidad: 0.7, ...estado.canciones[id] });
export function guardarCancion(id, cambios) { estado.canciones[id] = { ...cancion(id), ...cambios }; guardar(); }

export const clavePar = (a, b) => [a, b].sort().join('-');
export const marcas = (a, b) => estado.records[clavePar(a, b)] || [];
export const record = (a, b) => Math.max(0, ...marcas(a, b).map((m) => m.n));
export function anotarMarca(a, b, n) {
  const k = clavePar(a, b);
  estado.records[k] = [...(estado.records[k] || []), { fecha: new Date().toISOString(), n }].slice(-60);
  guardar();
}

export function borrarTodo() {
  estado = structuredClone(INICIAL);
  try { localStorage.removeItem(CLAVE); } catch { /* nada que borrar */ }
}
