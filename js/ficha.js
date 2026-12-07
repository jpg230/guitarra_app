// Forma de una ficha de la biblioteca personal. Aquí se limpia todo lo que llega de fuera. Funciones puras.

export const FORMATO = 'guitarra-biblioteca';
const MAX_TEXTO = 200_000;

const texto = (x, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '');
const numero = (x, min, max, def = null) => (Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def);
const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

export function nuevaId() {
  return `m-${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** Devuelve una ficha segura, o null si no lo parece. */
export function limpiarFicha(x) {
  x = objeto(x);
  if (!/^[\w-]{1,80}$/.test(x.id || '') || !['propia', 'incluida'].includes(x.tipo)) return null;
  const v = objeto(x.vista), f = objeto(x.fuente);
  let fuente = null;
  if (f.tipo === 'youtube' && /^[\w-]{11}$/.test(f.video || '')) fuente = { tipo: 'youtube', video: f.video };
  if (f.tipo === 'audio') fuente = { tipo: 'audio', nombre: texto(f.nombre) };
  const tabs = {};
  for (const [k, t] of Object.entries(objeto(x.tabs)).slice(0, 200)) {
    if (/^\d{1,4}$/.test(k)) tabs[k] = { bpm: numero(objeto(t).bpm, 30, 260), a: numero(objeto(t).a, 0, 36000), b: numero(objeto(t).b, 0, 36000) };
  }
  const tipos = {};
  for (const [k, t] of Object.entries(objeto(x.tipos)).slice(0, 3000)) {
    if (/^\d{1,5}$/.test(k) && ['acordes', 'letra', 'seccion', 'tab', 'meta', 'ignorar'].includes(t)) tipos[k] = t;
  }
  return {
    id: x.id, tipo: x.tipo,
    titulo: texto(x.titulo) || 'Sin título', artista: texto(x.artista), texto: texto(x.texto, MAX_TEXTO), tipos,
    tono: texto(x.tono, 20), bpm: numero(x.bpm, 30, 260, 100), compas: [2, 3, 4, 6].includes(x.compas) ? x.compas : 4, cejilla: numero(x.cejilla, 0, 12, 0),
    compasesPorAcorde: [0.5, 1, 2, 4].includes(x.compasesPorAcorde) ? x.compasesPorAcorde : 1,
    vista: {
      transporte: numero(v.transporte, -11, 11, 0), capo: numero(v.capo, 0, 11, null), simplificar: v.simplificar === true,
      notacion: v.notacion === 'us' ? 'us' : 'es', tamano: numero(v.tamano, 0.7, 2.4, 1), scroll: numero(v.scroll, 1, 20, 6),
    },
    fuente,
    marcas: (Array.isArray(x.marcas) ? x.marcas : []).slice(0, 5000)
      .filter((m) => Number.isFinite(m?.t) && m.t >= 0 && Number.isInteger(m?.i) && m.i >= 0).map(({ t, i }) => ({ t, i })).sort((a, b) => a.t - b.t),
    bucle: { a: numero(objeto(x.bucle).a, 0, 36000), b: numero(objeto(x.bucle).b, 0, 36000) },
    tabs,
    creada: numero(x.creada, 0, 1e14, 0), modificada: numero(x.modificada, 0, 1e14, 0),
  };
}

export const empaquetar = (fichas) => JSON.stringify({ formato: FORMATO, version: 1, fecha: new Date().toISOString(), fichas }, null, 1);

/** Lee un fichero exportado. Lanza un error legible si no vale. */
export function desempaquetar(contenido) {
  let d;
  try { d = JSON.parse(contenido); } catch { throw new Error('El fichero no es una biblioteca de Guitarra.'); }
  if (d?.formato !== FORMATO || !Array.isArray(d.fichas)) throw new Error('El fichero no es una biblioteca de Guitarra.');
  if (d.version > 1) throw new Error('El fichero es de una versión más nueva de la aplicación. Actualízala primero.');
  const fichas = d.fichas.map(limpiarFicha).filter(Boolean);
  return { fichas, rechazadas: d.fichas.length - fichas.length };
}

/** Qué hacer con cada ficha que llega: gana la modificada más tarde. */
export function mezclar(actuales, nuevas) {
  const mapa = new Map(actuales.map((f) => [f.id, f]));
  const r = { guardar: [], nuevas: 0, actualizadas: 0, iguales: 0 };
  for (const f of nuevas) {
    const a = mapa.get(f.id);
    if (!a) { r.nuevas++; r.guardar.push(f); } else if (f.modificada > a.modificada) { r.actualizadas++; r.guardar.push(f); } else r.iguales++;
  }
  return r;
}
