// Biblioteca, obras, sincronización, tablaturas y progreso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexar } from '../js/datos.js';
import { obraPropia, obraSinFicha, acordeVisible } from '../js/obra.js';
import { limpiarFicha, empaquetar, desempaquetar, mezclar, nuevaId } from '../js/ficha.js';
import * as sinc from '../js/sincronia.js';
import { leerTab, leerNotacion, velocidadEntrenador } from '../js/tablatura.js';
import { leerAcorde, nombreAcorde } from '../js/armonia.js';
import { eventosDeCompas } from '../js/musica.js';

const leer = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const datos = indexar(leer('acordes'), leer('ritmos'), leer('lecciones'), leer('canciones'), leer('riffs'));
const ficha = (x = {}) => limpiarFicha({ id: 'm-1', tipo: 'propia', titulo: 'Prueba', texto: '[Estrofa]\nAm  G\nhola que\n[Estribillo]\nF  E (x2)', ...x });

// --- Fichas -------------------------------------------------------------------

test('una ficha dañada o maliciosa se limpia o se rechaza', () => {
  for (const x of [null, 3, 'a', [], {}, { id: '../x', tipo: 'propia' }, { id: 'a', tipo: 'otra' }, { id: '__proto__ x', tipo: 'propia' }]) assert.equal(limpiarFicha(x), null);
  const f = limpiarFicha({ id: 'a', tipo: 'propia', titulo: 7, bpm: 'rápido', compas: 5, vista: 'x', fuente: { tipo: 'youtube', video: '"><script>' }, marcas: [{ t: -1, i: 0 }, { t: 2, i: 1 }, { t: 1, i: 0 }, null, { t: 'x', i: 0 }], tipos: { 1: 'letra', x: 'letra', 2: 'malo' }, sobra: 1 });
  assert.equal(f.titulo, 'Sin título');
  assert.deepEqual([f.bpm, f.compas, f.fuente, f.tipos, f.sobra], [100, 4, null, { 1: 'letra' }, undefined]);
  assert.deepEqual(f.marcas, [{ t: 1, i: 0 }, { t: 2, i: 1 }]);
  assert.deepEqual(limpiarFicha(f), f, 'limpiar dos veces es lo mismo');
  assert.notEqual(nuevaId(), nuevaId());
});

test('exportar e importar la biblioteca devuelve lo mismo', () => {
  const f = ficha({ marcas: [{ t: 1.5, i: 0 }], fuente: { tipo: 'youtube', video: 'abcdefghijk' }, modificada: 5 });
  const r = desempaquetar(empaquetar([f]));
  assert.deepEqual(r.fichas, [f]);
  assert.equal(r.rechazadas, 0);
  assert.throws(() => desempaquetar('hola'), /no es una biblioteca/);
  assert.throws(() => desempaquetar('{"formato":"otro"}'), /no es una biblioteca/);
  assert.throws(() => desempaquetar(JSON.stringify({ formato: 'guitarra-biblioteca', version: 9, fichas: [] })), /más nueva/);
  assert.equal(desempaquetar(JSON.stringify({ formato: 'guitarra-biblioteca', version: 1, fichas: [1, f] })).rechazadas, 1);
});

test('al importar gana la ficha modificada más tarde', () => {
  const a = ficha({ modificada: 5 }), b = ficha({ modificada: 9, titulo: 'Nueva' }), c = ficha({ id: 'm-2' });
  const r = mezclar([a], [b, c]);
  assert.deepEqual([r.nuevas, r.actualizadas, r.iguales], [1, 1, 0]);
  assert.deepEqual(mezclar([b], [a]).guardar, []);
});

// --- Obras --------------------------------------------------------------------

test('canción importada: un compás por acorde, y se puede cambiar', () => {
  const n = (x) => obraPropia(datos, ficha({ compasesPorAcorde: x })).montar();
  assert.equal(n(1).compases.length, 6, 'cuatro acordes, con los dos últimos repetidos');
  assert.equal(n(2).compases.length, 12);
  assert.equal(n(0.5).compases.length, 3);
  assert.deepEqual(n(1).tramos.map((t) => [t.nombre, t.desde, t.hasta]), [['Estrofa', 0, 1], ['Estribillo', 2, 5]]);
  const medios = n(0.5).compases[0].ranuras;
  assert.deepEqual([medios[0].acorde, medios[4].acorde], ['Am', 'G']);
});

test('canción importada en cualquier compás: hay acompañamiento y cuadra', () => {
  for (const compas of [2, 3, 4, 6]) for (const c of [0.5, 1]) {
    const m = obraPropia(datos, ficha({ compas, compasesPorAcorde: c })).montar();
    for (const x of m.compases) {
      const ev = eventosDeCompas(x);
      assert.ok(ev.length > 0 && ev.every((e) => e.b >= 0 && e.b < compas), `compás de ${compas}`);
      assert.equal(x.ranuras.length, compas * 2);
    }
  }
});

test('transponer, cejilla y simplificar se combinan como toca', () => {
  const visto = (vista, cejilla = 0) => nombreAcorde(acordeVisible(datos, ficha({ vista, cejilla }), leerAcorde('Am')), 'us');
  assert.equal(visto({}), 'Am');
  assert.equal(visto({ transporte: 2 }), 'Bm');
  assert.equal(visto({ capo: 2 }), 'Gm', 'con la cejilla en el 2 se toca dos semitonos más abajo');
  assert.equal(visto({ transporte: 2, capo: 2 }), 'Am', 'suena un tono más alto con las mismas posiciones');
  assert.equal(visto({}, 3), 'Am', 'si el texto ya venía con cejilla, sus acordes son los que se ven');
  assert.equal(visto({ capo: 0 }, 3), 'Cm', 'quitarla enseña los acordes reales');
  const o = obraPropia(datos, ficha({ vista: { transporte: 1, notacion: 'us' } }));
  assert.deepEqual(o.montar().cambios.map((c) => c.acorde), ['Bbm', 'Ab', 'F#', 'F']);
});

test('todas las canciones incluidas se pueden marcar: los cambios cubren la canción entera', () => {
  for (const c of datos.canciones) {
    const m = obraSinFicha(datos, c.id).montar();
    assert.ok(m.cambios.length > 10, c.id);
    assert.equal(m.cambios.reduce((s, x) => s + x.pulsos, 0) + (m.compases[0].ranuras.findIndex((r) => r.cambio >= 0) / 2), m.compases.length * c.compas, c.id);
    m.compases.forEach((x) => x.ranuras.forEach((r) => assert.ok(r.cambio < m.cambios.length)));
  }
});

// --- Sincronización -------------------------------------------------------------

test('marcar: se ordenan, se numeran solas y un toque doble no cuenta dos veces', () => {
  let m = [];
  for (const t of [1, 3.2, 3.25, 5]) m = sinc.ponerMarca(m, t, sinc.siguienteCambio(m.filter((x) => Math.abs(x.t - t) >= 0.12), 3));
  assert.deepEqual(m, [{ t: 1, i: 0 }, { t: 3.25, i: 1 }, { t: 5, i: 2 }]);
  assert.equal(sinc.siguienteCambio(m, 3), 0, 'al acabar la hoja se vuelve al principio');
  assert.equal(sinc.siguienteCambio([], 3), 0);
});

test('corregir: mover no adelanta a las vecinas, cambiar de acorde, borrar y desplazar todas', () => {
  const m = [{ t: 1, i: 0 }, { t: 3, i: 1 }, { t: 5, i: 2 }];
  assert.equal(sinc.moverMarca(m, 1, 9)[1].t, 4.95);
  assert.equal(sinc.moverMarca(m, 1, 0)[1].t, 1.05);
  assert.equal(sinc.moverMarca(m, 2, 60)[2].t, 60);
  assert.deepEqual(sinc.cambiarAcorde(m, 0, 2)[0], { t: 1, i: 2 });
  assert.equal(sinc.quitarMarca(m, 1).length, 2);
  assert.deepEqual(sinc.desplazarTodas(m, -4).map((x) => x.t), [0, 2, 4], 'ninguna queda antes del principio');
  assert.deepEqual(sinc.desplazarTodas(m, 0.5).map((x) => x.t), [1.5, 3.5, 5.5]);
  assert.deepEqual(m.map((x) => x.t), [1, 3, 5], 'no se toca el original');
});

test('qué acorde suena en cada instante', () => {
  const m = [{ t: 1, i: 0 }, { t: 3, i: 1 }];
  assert.deepEqual([0, 0.99, 1, 2.9, 3, 99].map((t) => sinc.indiceEn(m, t)), [-1, -1, 0, 0, 1, 1]);
  assert.equal(sinc.indiceEn([], 5), -1);
});

test('cambiar la velocidad no descuadra: las marcas son tiempo de la canción', () => {
  const m = [{ t: 2, i: 0 }, { t: 4, i: 1 }, { t: 6, i: 2 }];
  for (const v of [0.5, 0.75, 1]) {
    // A velocidad v, tras t/v segundos de reloj la canción va por t.
    for (const reloj of [2.5, 5, 7]) assert.equal(sinc.indiceEn(m, reloj * v), m.filter((x) => x.t <= reloj * v).length - 1);
  }
});

test('secciones en el tiempo, también repetidas, y saltos entre ellas', () => {
  const cambios = [{ seccion: 'Estrofa', tramo: 1 }, { seccion: 'Estrofa', tramo: 1 }, { seccion: 'Coro', tramo: 2 }];
  const marcas = [0, 1, 2, 0, 1, 2].map((i, k) => ({ t: 10 + k * 4, i }));
  const s = sinc.seccionesEnTiempo(marcas, cambios);
  assert.deepEqual(s.map((x) => [x.nombre, x.t]), [['Estrofa', 10], ['Coro', 18], ['Estrofa', 22], ['Coro', 30]]);
  assert.equal(sinc.saltoDeSeccion(s, 12, 1), 18);
  assert.equal(sinc.saltoDeSeccion(s, 21, -1), 18, 'primero al inicio de la actual');
  assert.equal(sinc.saltoDeSeccion(s, 18.5, -1), 10);
  assert.equal(sinc.saltoDeSeccion(s, 31, 1), null);
  assert.equal(sinc.saltoDeSeccion(s, 5, -1), 0);
});

test('completar las marcas que faltan', () => {
  const cambios = Array.from({ length: 5 }, () => ({}));
  const r = sinc.completar([{ t: 1, i: 0 }, { t: 3, i: 1 }], cambios, 120);
  assert.deepEqual(r.map((x) => x.t), [1, 3, 5, 7, 9]);
  assert.equal(sinc.completar([{ t: 1, i: 0 }], cambios.map(() => ({ pulsos: 4 })), 120)[2].t, 5);
  assert.equal(sinc.completar([{ t: 1, i: 0 }, { t: 3, i: 1 }], cambios, 120, 6).length, 3);
  assert.deepEqual(sinc.completar([], cambios, 120), []);
});

test('el acompañamiento dura lo mismo que la grabación entre marca y marca', () => {
  const marcas = [{ t: 1, i: 0 }, { t: 3.1, i: 1 }, { t: 4, i: 2 }, { t: 9.3, i: 0 }];
  const r = sinc.compasesDeMarcas(marcas, { bpm: 118, compas: 4, fin: 12 });
  marcas.slice(0, -1).forEach((m, k) => {
    const suyos = r.filter((c) => c.marca === k);
    assert.ok(Math.abs(suyos.reduce((s, c) => s + c.duracion, 0) - (marcas[k + 1].t - m.t)) < 1e-9);
    assert.ok(suyos.every((c) => c.pulsos >= 1 && c.pulsos <= 4 && c.acorde === m.i));
  });
});

test('bucle A-B', () => {
  assert.equal(sinc.vueltaDeBucle({ a: 5, b: 9 }, 9), 5);
  assert.equal(sinc.vueltaDeBucle({ a: 5, b: 9 }, 7), null);
  assert.equal(sinc.vueltaDeBucle({ a: 5, b: 9 }, 1), 5);
  for (const b of [{}, { a: 5 }, { a: 9, b: 5 }, undefined, { a: null, b: null }]) assert.equal(sinc.vueltaDeBucle(b, 7), null);
});

test('enlaces de YouTube', () => {
  for (const x of ['https://www.youtube.com/watch?v=abcdefghijk', 'https://youtu.be/abcdefghijk?t=3', 'youtube.com/watch?list=x&v=abcdefghijk', 'https://m.youtube.com/watch?v=abcdefghijk', 'https://music.youtube.com/watch?v=abcdefghijk', 'https://www.youtube.com/shorts/abcdefghijk', 'https://www.youtube-nocookie.com/embed/abcdefghijk', 'abcdefghijk']) assert.equal(sinc.videoDe(x), 'abcdefghijk', x);
  for (const x of ['', 'hola', 'https://vimeo.com/123', 'https://youtube.com/watch?v=corto', 'https://evil.com/watch?v=abcdefghijk', 'javascript:alert(1)']) assert.equal(sinc.videoDe(x), null, x);
});

// --- Tablaturas -----------------------------------------------------------------

test('tablatura ASCII: cuerdas, trastes y compases', () => {
  const r = leerTab(['e|-----0---|---------|', 'B|---1-----|---------|', 'G|-0-------|---------|', 'D|---------|---------|', 'A|---------|-0---2---|', 'E|---------|---------|']);
  assert.deepEqual(r.notas.map((n) => [n.c, n.tr]), [[3, 0], [4, 1], [5, 0], [1, 0], [1, 2]]);
  assert.deepEqual([r.pulsos, r.compases], [8, [0, 4]]);
  assert.equal(r.notas[0].t, 0);
  assert.equal(r.notas[3].t, 4);
  assert.equal(r.notas[4].t, 6);
});

test('tablatura ASCII: técnicas, trastes de dos cifras y nombres en español', () => {
  const r = leerTab(['Mi|-5h7-7p5-10/12-x-|', 'Si|----------------|', 'Sol|---------------|', 'Re|----------------|', 'La|----------------|', 'Mi|----------------|'].map((x) => x));
  const uno = r.notas.filter((n) => n.c === 5);
  assert.deepEqual(uno.map((n) => [n.tr, n.tec]), [[5, ''], [7, 'h'], [7, ''], [5, 'h'], [10, ''], [12, 's'], [0, 'x']]);
  assert.equal(uno[1].desde, 5);
  const estira = leerTab(['e|---------|', 'B|---------|', 'G|-7b9--5~-|', 'D|---------|', 'A|---------|', 'E|---------|']).notas;
  assert.deepEqual(estira.map((n) => [n.tr, n.tec]), [[7, 'b'], [5, 'v']]);
});

test('tablatura con la sexta arriba y sin barras', () => {
  const r = leerTab(['E|-0-------|', 'A|---------|', 'D|---------|', 'G|---------|', 'B|---------|', 'e|-----3---|']);
  assert.deepEqual(r.notas.map((n) => [n.c, n.tr]), [[0, 0], [5, 3]]);
  const s = leerTab(['e 0---2---3---0---', 'B ----------------', 'G ----------------', 'D ----------------', 'A ----------------', 'E ----------------']);
  assert.equal(s.notas.length, 4);
  assert.deepEqual(s.notas.map((n) => n.t), [0, 1, 2, 3]);
});

test('notación propia: errores claros', () => {
  assert.throws(() => leerNotacion(['6/0 6/1']), /dura 1 pulsos/);
  assert.throws(() => leerNotacion(['7/0:8']), /No entiendo/);
  const r = leerNotacion(['6/0:2 -:2 5/2+4/2:4', '~:8'], {});
  assert.equal(r.notas.length, 3);
  assert.equal(r.notas[1].d >= 2, true);
});

test('el entrenador sube un 5 % por vuelta hasta el tempo real', () => {
  assert.deepEqual([0, 1, 2, 10, 50].map((n) => velocidadEntrenador(0.5, n)), [0.5, 0.55, 0.6, 1, 1]);
});

// --- Progreso -------------------------------------------------------------------

test('un progreso dañado no impide arrancar', async () => {
  const guardado = {};
  globalThis.localStorage = { getItem: () => guardado.v, setItem: (k, v) => { guardado.v = v; }, removeItem: () => { delete guardado.v; } };
  for (const [n, v] of ['{', 'null', '[]', '{"canciones":[],"records":{"a-b":"x"},"ajustes":{"percusion":"no"},"ultimo":{"ruta":"javascript:alert(1)","titulo":"x"}}'].entries()) {
    guardado.v = v;
    const p = await import(`../js/progreso.js?${n}`);
    assert.equal(p.ultimo(), null);
    assert.deepEqual(p.cancion('x'), { veces: 0, velocidad: 0.7 });
    assert.equal(p.record('a', 'b'), 0);
    assert.equal(p.ajustes().percusion, true);
  }
  // Y uno sano se conserva.
  delete guardado.v;
  const p = await import('../js/progreso.js?a');
  p.marcarLeccion('x', true); p.guardarCancion('c', { velocidad: 0.9 }); p.anotarMarca('a', 'b', 7); p.ajustar('capo', true); p.recordarUltimo({ ruta: '#/tocar/x', titulo: 'X' });
  const q = await import('../js/progreso.js?b');
  assert.deepEqual([q.leccionHecha('x'), q.cancion('c').velocidad, q.record('b', 'a'), q.ajustes().capo, q.ultimo().ruta], [true, 0.9, 7, true, '#/tocar/x']);
});
