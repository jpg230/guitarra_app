// Comprueba que el contenido de /data es coherente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { notasDeAcorde, claseDe, trasteInicial, montarCancion, acordesDeCancion, pulsosDeCompas, enlacesDe } from '../js/musica.js';
import { diagrama } from '../js/diagrama.js';

const leer = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8'));
const { acordes, grupos } = leer('acordes');
const { ritmos } = leer('ritmos');
const { lecciones } = leer('lecciones');
const { canciones, estilos } = leer('canciones');
const ids = (l) => new Set(l.map((x) => x.id));
const A = ids(acordes), R = ids(ritmos), L = ids(lecciones), C = ids(canciones);

test('los identificadores no se repiten', () => {
  for (const l of [acordes, ritmos, lecciones, canciones]) assert.equal(ids(l).size, l.length);
});

test('está todo el repertorio pedido', () => {
  for (const id of ['mim', 'lam', 'mi', 'la', 're', 'rem', 'do', 'sol', 'fa-facil', 'fa', 'sim', 'mi7', 'la7', 're7', 'si7', 'mi5', 'la5', 're5', 'sol5']) assert.ok(A.has(id), id);
  for (const id of ['negras', 'pop', 'balada', 'vals', 'rock', 'rumba']) assert.ok(R.has(id), id);
  assert.equal(lecciones.length, 8);
  assert.equal(canciones.length, 15);
});

for (const a of acordes) {
  test(`acorde ${a.nombre}: digitación coherente`, () => {
    assert.ok(grupos.some((g) => g.id === a.grupo), 'grupo');
    assert.equal(a.trastes.length, 6);
    assert.equal(a.dedos.length, 6);
    const ini = trasteInicial(a);
    const porDedo = {};
    a.trastes.forEach((t, i) => {
      const d = a.dedos[i];
      assert.ok(Number.isInteger(t) && t >= -1, 'traste válido');
      if (t <= 0) assert.equal(d, 0, `cuerda ${6 - i}: al aire o muda no lleva dedo`);
      else {
        assert.ok(d >= 1 && d <= 4, `cuerda ${6 - i}: falta dedo`);
        assert.ok(t >= ini && t < ini + 4, 'cabe en el diagrama');
        (porDedo[d] ??= new Set()).add(t);
      }
    });
    // Un dedo no puede estar en dos trastes, y repetirlo exige cejilla.
    for (const [d, t] of Object.entries(porDedo)) {
      assert.equal(t.size, 1, `dedo ${d} en un solo traste`);
      const veces = a.dedos.filter((x) => x === Number(d)).length;
      if (veces > 1) assert.equal(a.cejilla?.dedo, Number(d), `dedo ${d} repetido sin cejilla`);
    }
    // Los dedos van en orden: un dedo mayor nunca pisa un traste menor.
    const orden = Object.keys(porDedo).sort().map((d) => [...porDedo[d]][0]);
    assert.deepEqual(orden, [...orden].sort((x, y) => x - y), 'dedos en orden de trastes');
    if (a.cejilla) {
      const { traste, desde, hasta, dedo } = a.cejilla;
      assert.ok(desde > hasta);
      assert.equal(a.trastes[6 - desde], traste);
      assert.equal(a.trastes[6 - hasta], traste);
      assert.equal(a.dedos[6 - desde], dedo);
      for (let c = desde; c >= hasta; c--) assert.ok(a.trastes[6 - c] >= traste, 'nada por detrás de la cejilla');
    }
  });

  test(`acorde ${a.nombre}: suenan las notas que tocan`, () => {
    const notas = notasDeAcorde(a).filter((m) => m !== null);
    assert.deepEqual(new Set(notas.map(claseDe)), new Set(a.notas));
    // El bajo es la fundamental, salvo en las versiones reducidas sin cejilla.
    if (a.id !== 'sim-facil') assert.equal(claseDe(notas[0]), a.notas[0], 'bajo');
    assert.equal(a.americano[0], a.notas[0][0], 'el nombre americano empieza por la fundamental');
  });

  test(`acorde ${a.nombre}: textos y diagrama`, () => {
    assert.ok(a.colocacion.length > 30);
    assert.ok(a.errores.length >= 1);
    if (a.conCejilla) assert.ok(acordes.find((x) => x.id === a.conCejilla)?.cejilla);
    const svg = diagrama(a, { interactivo: true, notas: true });
    assert.equal((svg.match(/class="d-cuerda"/g) || []).length, 6);
    assert.equal((svg.match(/class="d-aire"/g) || []).length, a.trastes.filter((t) => t === 0).length);
    assert.equal((svg.match(/class="d-muda"/g) || []).length, a.trastes.filter((t) => t < 0).length);
    assert.equal(svg.includes('d-cejuela'), trasteInicial(a) === 1);
    assert.doesNotMatch(svg, /NaN|undefined/);
  });
}

for (const r of ritmos) {
  test(`ritmo ${r.nombre}`, () => {
    const n = r.compas * r.subdivision;
    assert.equal(r.pasos.length, n, 'el compás está completo');
    for (const p of r.pasos) assert.match(p, /^(-|(abajo|arriba|golpe|mute|bajo)!?)$/);
    assert.ok(A.has(r.acorde));
    assert.ok(L.has(r.leccion));
    for (const [inst, pasos] of Object.entries(r.percusion)) {
      assert.ok(['bombo', 'caja', 'charles', 'cajonGrave', 'cajonAgudo', 'palmas'].includes(inst), inst);
      assert.ok(pasos.every((p) => p >= 0 && p < n));
    }
    assert.ok(r.explicacion && r.consejo);
  });
}

for (const l of lecciones) {
  test(`lección ${l.titulo}`, () => {
    for (const b of l.bloques) {
      assert.ok(['texto', 'lista', 'consejo', 'ilustracion', 'enlace', 'acordes', 'cambios', 'ritmo', 'progresion'].includes(b.tipo), b.tipo);
      if (b.tipo === 'acordes') b.ids.forEach((x) => assert.ok(A.has(x), x));
      if (b.tipo === 'cambios') b.pares.flat().forEach((x) => assert.ok(A.has(x), x));
      if (b.tipo === 'ritmo') assert.ok(R.has(b.id));
      if (b.tipo === 'ilustracion') assert.ok(['guitarra', 'mano', 'diagrama'].includes(b.cual));
      if (b.tipo === 'enlace' && b.ruta.startsWith('#/cancion/')) assert.ok(C.has(b.ruta.split('/')[2]));
      if (b.tipo === 'progresion') {
        const r = ritmos.find((x) => x.id === b.ritmo);
        assert.ok(r);
        b.compases.forEach((c) => pulsosDeCompas(c, r.compas).forEach((x) => assert.ok(A.has(x), x)));
      }
    }
  });
}

for (const c of canciones) {
  test(`canción ${c.titulo}`, () => {
    assert.ok(estilos.some((e) => e.id === c.estilo));
    assert.ok([1, 2, 3].includes(c.dificultad));
    assert.ok(c.bpm >= 50 && c.bpm <= 200);
    assert.ok(L.has(c.leccion));
    assert.ok(c.cejilla >= 0 && c.cejilla <= 8);
    const r = ritmos.find((x) => x.id === c.ritmo);
    assert.ok(r, 'ritmo');
    assert.equal(r.compas, c.compas, 'el ritmo cuadra con el compás');
    for (const x of acordesDeCancion(c)) assert.ok(A.has(x), `acorde ${x}`);
    const usadas = new Set(c.estructura.map((e) => e.seccion || e));
    assert.deepEqual(usadas, new Set(Object.keys(c.secciones)), 'todas las secciones se usan');
    for (const [id, s] of Object.entries(c.secciones)) {
      assert.ok(s.nombre);
      assert.ok(id === 'final' || s.compases.length % 2 === 0, `${id}: número par de compases`);
    }
    const { compases, tramos } = montarCancion(c);
    assert.ok(compases.length >= 30);
    for (const x of compases) assert.equal(x.pulsos.length, c.compas);
    assert.equal(tramos.at(-1).hasta, compases.length - 1);
    const e = enlacesDe(c);
    assert.match(e.spotify, /^https:\/\/open\.spotify\.com\/search\//);
    assert.match(e.youtube, /^https:\/\/www\.youtube\.com\/results\?search_query=/);
  });

  test(`canción ${c.titulo}: derechos de autor`, () => {
    const campos = ['id', 'titulo', 'interprete', 'estilo', 'tradicional', 'dificultad', 'bpm', 'compas', 'cejilla', 'ritmo', 'leccion', 'nota', 'secciones', 'estructura'];
    for (const k of Object.keys(c)) assert.ok(campos.includes(k), `campo no permitido: ${k}`);
    const conLetra = c.estructura.some((e) => e.letra);
    assert.equal(conLetra, Boolean(c.tradicional), 'solo las tradicionales llevan letra');
    assert.equal(Boolean(c.tradicional), c.estilo === 'popular');
    for (const s of Object.values(c.secciones)) assert.deepEqual(Object.keys(s).sort(), ['compases', 'nombre']);
  });
}

test('el modo sin conexión guarda todos los archivos de la aplicación', () => {
  const raiz = new URL('..', import.meta.url);
  const sw = readFileSync(new URL('sw.js', raiz), 'utf8');
  for (const dir of ['js', 'js/vistas', 'css', 'data', 'icons']) {
    for (const f of readdirSync(new URL(`${dir}/`, raiz), { withFileTypes: true })) {
      if (f.isFile()) assert.ok(sw.includes(`'${dir}/${f.name}'`), `falta ${dir}/${f.name} en sw.js`);
    }
  }
});
