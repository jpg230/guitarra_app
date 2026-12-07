// Biblioteca personal en IndexedDB. Si el navegador no la deja usar, funciona en memoria y avisa.
import { limpiarFicha, empaquetar, desempaquetar, mezclar } from './ficha.js';

const NOMBRE = 'guitarra-biblioteca';
let abierta = null;
let memoria = null; // { fichas: Map, audios: Map } cuando no hay IndexedDB

function abrir() {
  abierta ??= new Promise((listo, mal) => {
    let p;
    try { p = indexedDB.open(NOMBRE, 1); } catch (e) { mal(e); return; }
    p.onupgradeneeded = () => {
      p.result.createObjectStore('fichas', { keyPath: 'id' });
      p.result.createObjectStore('audios', { keyPath: 'id' });
    };
    p.onsuccess = () => {
      p.result.onversionchange = () => { p.result.close(); abierta = null; };
      listo(p.result);
    };
    p.onerror = () => mal(p.error);
  });
  return abierta;
}

async function con(almacen, modo, hacer) {
  if (!memoria) {
    let db;
    try { db = await abrir(); } catch { memoria = { fichas: new Map(), audios: new Map() }; }
    if (db) {
      return new Promise((listo, mal) => {
        const t = db.transaction(almacen, modo);
        const p = hacer(t.objectStore(almacen));
        t.oncomplete = () => listo(p?.result);
        t.onerror = t.onabort = () => mal(t.error || new Error('No se ha podido guardar'));
      });
    }
  }
  const m = memoria[almacen];
  return hacer({
    get: (id) => m.get(id), getAll: () => [...m.values()], delete: (id) => { m.delete(id); }, put: (x) => { m.set(x.id, x); }, clear: () => m.clear(),
  });
}

/** true si lo que se guarda se va a perder al cerrar. */
export const enMemoria = () => memoria !== null;

export async function listar() {
  return (await con('fichas', 'readonly', (s) => s.getAll())).map(limpiarFicha).filter(Boolean);
}
export const propias = async () => (await listar()).filter((f) => f.tipo === 'propia').sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));

export async function leer(id) {
  return limpiarFicha(await con('fichas', 'readonly', (s) => s.get(id)));
}

export async function guardar(ficha) {
  const f = limpiarFicha({ ...ficha, modificada: Date.now(), creada: ficha.creada || Date.now() });
  if (!f) throw new Error('Ficha no válida');
  await con('fichas', 'readwrite', (s) => s.put(f));
  // Pide al navegador que no borre la biblioteca si anda justo de espacio.
  navigator.storage?.persist?.().catch(() => {});
  return f;
}

export async function borrar(id) {
  await con('fichas', 'readwrite', (s) => s.delete(id));
  await borrarAudio(id);
}

/** Ficha de una canción incluida: solo guarda el original vinculado y sus marcas. */
export async function fichaDeIncluida(cancion) {
  return (await leer(cancion.id)) || limpiarFicha({ id: cancion.id, tipo: 'incluida', titulo: cancion.titulo, artista: cancion.interprete, bpm: cancion.bpm, compas: cancion.compas });
}

export const guardarAudio = (id, archivo) => con('audios', 'readwrite', (s) => s.put({ id, archivo, nombre: archivo.name || 'audio' }));
export const leerAudio = async (id) => (await con('audios', 'readonly', (s) => s.get(id))) || null;
export const borrarAudio = (id) => con('audios', 'readwrite', (s) => s.delete(id));

export const exportar = async () => empaquetar(await listar());

export async function importar(contenido) {
  const { fichas, rechazadas } = desempaquetar(contenido);
  const r = mezclar(await listar(), fichas);
  for (const f of r.guardar) await con('fichas', 'readwrite', (s) => s.put(f));
  return { ...r, rechazadas };
}
