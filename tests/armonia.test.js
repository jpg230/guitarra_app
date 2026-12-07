import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerAcorde, nombreAcorde, transponer, clasesDe, generar, crearBuscador, digitar, conForma, FORMAS, estimarTono, CALIDADES, comoAcorde } from '../js/armonia.js';
import { transicion } from '../js/transicion.js';
import { AFINACION } from '../js/musica.js';

const { acordes } = JSON.parse(readFileSync(new URL('../data/acordes.json', import.meta.url)));
const buscador = crearBuscador(acordes);
const us = (x) => nombreAcorde(x, 'us');
const ac = (t) => leerAcorde(t);

test('lee acordes americanos y españoles', () => {
  const casos = {
    C: 'C', Am: 'Am', 'F#m': 'F#m', Bb: 'Bb', 'D/F#': 'D/F#', Cadd9: 'Cadd9', Fadd9: 'Fadd9', G7: 'G7', Dsus4: 'Dsus4', Emaj7: 'Emaj7', 'B°': 'Bdim', 'Bm7b5': 'Bm7b5', 'A(add9)': 'Aadd9',
    Do: 'C', Lam: 'Am', 'Fa#m': 'F#m', Sib: 'Bb', 'Re/Fa#': 'D/F#', SOL: 'G', 'SOL7': 'G7', 'Mi7': 'E7', 'Sim': 'Bm', 'LAm': 'Am', 'REm': 'Dm', 'Do♯m': 'C#m', 'Si♭': 'Bb',
    'Cmaj7': 'Cmaj7', CM7: 'Cmaj7', 'C7M': 'Cmaj7', Dmin: 'Dm', 'E-7': 'Em7', 'A7sus': 'A7sus4', G5: 'G5', 'Dm*': 'Dm', '(Am': 'Am', 'G)': 'G',
  };
  for (const [texto, esperado] of Object.entries(casos)) {
    const x = ac(texto);
    assert.ok(x, `«${texto}» es un acorde`);
    assert.equal(us(x), esperado, texto);
  }
});

test('no confunde palabras con acordes', () => {
  for (const x of ['casa', 'Amor', 'Dame', 'Mira', 'Solo', 'Si?', 'a', 'de', 'Ella', 'Bebe', 'Cada', 'Fue', 'Siempre', 'Lamento', 'Dos', 'Reloj', '', 'H', 'Gato', 'Donde']) assert.equal(ac(x), null, x);
});

test('el nombre en español y en americano se entienden entre sí', () => {
  for (const q of Object.keys(CALIDADES)) {
    for (let raiz = 0; raiz < 12; raiz++) {
      for (const bajo of [null, (raiz + 4) % 12]) {
        const x = { raiz, calidad: q, bajo, alter: '' };
        for (const n of ['es', 'us']) {
          const y = ac(nombreAcorde(x, n));
          assert.ok(y, nombreAcorde(x, n));
          assert.deepEqual([y.raiz, y.calidad, y.bajo], [raiz, q, bajo], nombreAcorde(x, n));
        }
      }
    }
  }
});

test('transponer sube todo, también el bajo, y doce semitonos no cambian nada', () => {
  assert.equal(us(transponer(ac('D/F#'), 2)), 'E/G#');
  assert.equal(us(transponer(ac('Am7'), 3)), 'Cm7');
  assert.equal(us(transponer(ac('C'), -1)), 'B');
  assert.equal(us(transponer(ac('F#m'), 0)), 'F#m');
  for (const q of Object.keys(CALIDADES)) for (let n = -11; n <= 11; n++) {
    const x = { raiz: 3, calidad: q, bajo: 5, alter: '' };
    assert.equal(us(transponer(transponer(x, n), -n)), us(x));
  }
  assert.equal(us(transponer(ac('Bb'), 12)), 'Bb');
});

test('el generador encuentra posiciones correctas y tocables de todos los acordes', () => {
  for (const q of Object.keys(CALIDADES)) {
    for (let raiz = 0; raiz < 12; raiz++) {
      const x = { raiz, calidad: q, bajo: null, alter: '' };
      const lista = generar(x);
      assert.ok(lista.length >= 1, us(x));
      for (const p of lista) {
        const clases = clasesDe(x);
        const suenan = p.trastes.map((t, i) => (t < 0 ? null : (AFINACION[i] + t) % 12)).filter((n) => n !== null);
        assert.ok(suenan.every((n) => clases.has(n)), `${us(x)} ${p.trastes}: sin notas de fuera`);
        assert.equal(suenan[0], raiz, `${us(x)} ${p.trastes}: bajo`);
        const pisados = p.trastes.filter((t) => t > 0);
        if (pisados.length) assert.ok(Math.max(...pisados) - Math.min(...pisados) <= 3, `${us(x)} ${p.trastes}: se alcanza`);
        assert.ok(new Set(p.dedos.filter(Boolean)).size <= 4);
        p.trastes.forEach((t, i) => assert.equal(p.dedos[i] > 0, t > 0));
        // Ningún dedo más alto pisa más atrás que otro más bajo.
        const por = p.dedos.map((d, i) => [d, p.trastes[i]]).filter(([d]) => d);
        for (const [d, t] of por) for (const [e, u] of por) if (d < e) assert.ok(t <= u, `${us(x)} ${p.trastes} ${p.dedos}`);
      }
    }
  }
});

test('cada acorde trae primero su posición más fácil y las que calcula van marcadas', () => {
  for (const x of ['C', 'Am', 'Bm', 'G', 'E7']) {
    const p = buscador.posiciones(ac(x));
    assert.ok(p.length >= 2, x);
    assert.ok(!p[0].generado, `${x}: la primera es la de siempre`);
    assert.ok(p.some((y) => y.generado));
  }
  assert.ok(buscador.posiciones(ac('Abm7b5')).every((p) => p.generado));
  assert.equal(comoAcorde(ac('Abm7b5'), buscador.posiciones(ac('Abm7b5'))[0]).generado, true);
});

test('la cejilla sugerida deja los acordes más fáciles', () => {
  const usos = (...l) => l.map((x) => ({ acorde: ac(x), veces: 1 }));
  assert.equal(buscador.sugerirCejilla(usos('G', 'D', 'Em', 'C'))[0].traste, 0, 'si ya es fácil, sin cejilla');
  const alto = buscador.sugerirCejilla(usos('Bb', 'F', 'Gm', 'Eb'))[0].traste;
  assert.ok([1, 3].includes(alto), `La-Mi-Fa♯m-Re o Sol-Re-Mim-Do: ${alto}`);
  assert.ok(buscador.sugerirCejilla(usos('Ab', 'Eb', 'Fm', 'Db'))[0].traste > 0);
});

test('simplificar deja el acorde igual o más fácil y con la misma fundamental', () => {
  for (const q of Object.keys(CALIDADES)) for (let raiz = 0; raiz < 12; raiz++) {
    const x = { raiz, calidad: q, bajo: (raiz + 7) % 12, alter: '' };
    const y = buscador.simplificar(x);
    assert.equal(y.raiz, raiz);
    assert.ok(buscador.costeDe(y) <= buscador.costeDe(x));
  }
  assert.equal(us(buscador.simplificar(ac('F'))), 'Fmaj7');
  assert.equal(us(buscador.simplificar(ac('Am'))), 'Am');
});

test('las formas de cejilla dan el acorde que dicen', () => {
  for (const [f, { calidades }] of Object.entries(FORMAS)) for (const q of Object.keys(calidades)) for (let t = 1; t <= 10; t++) {
    const p = conForma(f, q, t);
    const clases = clasesDe(p.acorde);
    p.trastes.forEach((x, i) => { if (x >= 0) assert.ok(clases.has((AFINACION[i] + x) % 12), `${f} ${q} ${t}`); });
    assert.ok(p.dedos, `${f} ${q} ${t}: hay dedos`);
  }
  assert.equal(nombreAcorde(conForma('mi', 'm', 3).acorde), 'Solm');
  assert.deepEqual(digitar([1, 3, 3, 2, 1, 1]), { dedos: [1, 3, 4, 2, 1, 1], cejilla: { traste: 1, desde: 6, hasta: 1, dedo: 1 } });
});

test('estima el tono', () => {
  const t = (...l) => nombreAcorde(estimarTono(l.map(ac)), 'us');
  assert.equal(t('G', 'D', 'Em', 'C', 'G'), 'G');
  assert.equal(t('Am', 'G', 'F', 'E', 'Am'), 'Am');
  assert.equal(estimarTono([]), null);
});

test('los cambios entre acordes señalan el dedo que se queda', () => {
  const A = (id) => acordes.find((x) => x.id === id);
  const fijo = (a, b) => transicion(A(a), A(b)).dedos.filter((d) => d.accion === 'fijo').map((d) => d.dedo);
  assert.deepEqual(fijo('do', 'lam'), [1, 2]);
  assert.ok(transicion(A('lam'), A('mi')).dedos.every((d) => d.bloque), 'Lam y Mi son la misma forma una cuerda más arriba');
  for (const a of acordes) for (const b of acordes) {
    const t = transicion(a, b);
    assert.ok(t.pasos.every((p) => p.endsWith('.') && !/undefined|null|NaN/.test(p)), `${a.id}-${b.id}: ${t.pasos}`);
  }
});
