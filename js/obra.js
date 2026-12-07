// Una canción, incluida o de la biblioteca, vista siempre igual: cambios de acorde, compases y hoja.
import { montarCancion } from './musica.js';
import { interpretar, hojaDeVersos } from './importador.js';
import { leerAcorde, transponer, nombreAcorde } from './armonia.js';
import * as biblioteca from './biblioteca.js';

/** El acorde tal y como se toca: con la transposición, la cejilla y la simplificación elegidas. */
export function acordeVisible(datos, ficha, ac) {
  const { transporte, capo, simplificar } = ficha.vista;
  const x = transponer(ac, ficha.cejilla + transporte - (capo ?? ficha.cejilla));
  return simplificar ? datos.buscador.simplificar(x) : x;
}

// Cambios de una canción montada: cada acorde nuevo y cada entrada de sección.
function numerar(montada) {
  const cambios = [];
  let previo = null, tramo = -1;
  for (const [n, c] of montada.compases.entries()) {
    for (const [k, r] of c.ranuras.entries()) {
      if (r.acorde && (r.acorde !== previo || c.tramo !== tramo)) {
        cambios.push({ acorde: r.acorde, compas: n, ranura: k, tramo: c.tramo, seccion: montada.tramos[c.tramo].nombre, pulsos: 0 });
        previo = r.acorde;
        tramo = c.tramo;
      }
      if (cambios.length) cambios.at(-1).pulsos += 0.5;
      r.cambio = cambios.length - 1;
    }
  }
  return cambios;
}

/** Compases de una canción importada: los acordes en fila, cada uno el tiempo elegido. */
function montarPropia(datos, ficha, cambios, hoja, ritmo) {
  const compases = [];
  const tramos = [];
  const pulsos = ficha.compas;
  let tramoDe = null;
  const percusion = datos.percusion(ritmo.percusion);
  const nuevo = (i) => ({ tramo: tramos.length - 1, pulsos, ritmo, percusion, vuelta: compases.length - tramos.at(-1).desde, dinamica: 1, ranuras: Array.from({ length: pulsos * 2 }, (_, k) => ({ acorde: cambios[i].acorde, modo: 'patron', inicio: k === 0, cambio: i })) });

  const porBloque = new Map();
  hoja.cambios.forEach((c, i) => porBloque.set(c.bloque, [...(porBloque.get(c.bloque) || []), i]));
  hoja.bloques.forEach((b, n) => {
    if (b.tipo === 'seccion') tramoDe = null;
    const suyos = porBloque.get(n);
    if (!suyos) return;
    if (!tramoDe) {
      tramoDe = { id: `t${tramos.length}`, nombre: b.seccion || 'Canción', desde: compases.length, hasta: 0, letra: null };
      tramos.push(tramoDe);
    }
    const lista = Array(b.veces || 1).fill(suyos).flat();
    if (ficha.compasesPorAcorde === 0.5) {
      const mitad = pulsos;
      for (let k = 0; k < lista.length; k += 2) {
        const c = nuevo(lista[k]);
        if (lista[k + 1] !== undefined) for (let s = mitad; s < pulsos * 2; s++) c.ranuras[s] = { acorde: cambios[lista[k + 1]].acorde, modo: 'patron', inicio: s === mitad, cambio: lista[k + 1] };
        compases.push(c);
      }
    } else for (const i of lista) for (let v = 0; v < ficha.compasesPorAcorde; v++) compases.push(nuevo(i));
    tramoDe.hasta = compases.length - 1;
  });
  return { compases, tramos };
}

function obraIncluida(datos, cancion, ficha) {
  const cambiar = (conCejilla) => (x) => (conCejilla && datos.acorde(x).conCejilla) || x;
  const montar = ({ ritmo = null, conCejilla = false } = {}) => {
    const m = montarCancion(cancion, { ritmo: datos.ritmo, percusion: datos.percusion, cambiar: cambiar(conCejilla), forzar: ritmo });
    return { ...m, cambios: numerar(m) };
  };
  let hoja = null;
  if (cancion.tradicional) {
    const m = montar();
    hoja = hojaDeVersos(m.tramos.filter((t) => t.versos));
    // Cada acorde de la letra es un cambio de los compases: así se puede resaltar al sonar.
    const suyos = m.cambios.map((c, i) => (m.tramos[c.tramo].versos ? i : -1)).filter((i) => i >= 0);
    hoja.bloques.forEach((b) => b.trozos?.forEach((t) => { if (t.cambio !== undefined) t.cambio = suyos[t.cambio]; }));
  }
  return {
    id: cancion.id, propia: false, ficha, cancion, titulo: cancion.titulo, artista: cancion.interprete, bpm: cancion.bpm, compas: cancion.compas,
    cejilla: cancion.cejilla, ritmo: cancion.ritmo, volver: `#/cancion/${cancion.id}`, hoja, montar,
    escribir: (a) => (a.ac ? nombreAcorde(a.ac, 'es') : a.texto), nombre: (id) => datos.acorde(id).nombre, leido: (id) => leerAcorde(datos.acorde(id).americano),
  };
}

export function obraPropia(datos, ficha) {
  const hoja = interpretar(ficha.texto, ficha.tipos);
  const cambios = hoja.cambios.map((c) => ({ ...c, acorde: nombreAcorde(acordeVisible(datos, ficha, c.ac), 'us') }));
  return {
    id: ficha.id, propia: true, ficha, titulo: ficha.titulo, artista: ficha.artista, bpm: ficha.bpm, compas: ficha.compas,
    cejilla: ficha.vista.capo ?? ficha.cejilla, ritmo: obraRitmo(ficha), volver: `#/cancionero/${ficha.id}`, hoja,
    montar: ({ ritmo = null } = {}) => ({ ...montarPropia(datos, ficha, cambios, hoja, ritmo || datos.ritmo(obraRitmo(ficha))), cambios }),
    escribir: (a) => (a.ac ? nombreAcorde(acordeVisible(datos, ficha, a.ac), ficha.vista.notacion) : a.texto), // acorde de la letra -> su nombre
    nombre: (id) => nombreAcorde(leerAcorde(id), ficha.vista.notacion), leido: leerAcorde,
  };
}
const obraRitmo = (f) => ({ 2: 'dos', 3: 'vals', 6: 'vals' }[f.compas] || 'pop');

/** Sin esperar a la biblioteca, solo para las incluidas. */
export const obraSinFicha = (datos, id) => (datos.cancion(id) ? obraIncluida(datos, datos.cancion(id), null) : null);

export async function cargarObra(datos, id) {
  const c = datos.cancion(id);
  if (c) return obraIncluida(datos, c, await biblioteca.fichaDeIncluida(c));
  const f = await biblioteca.leer(id);
  return f && f.tipo === 'propia' ? obraPropia(datos, f) : null;
}
