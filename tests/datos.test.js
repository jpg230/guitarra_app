// Comprueba que el contenido de /data es coherente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { notasDeAcorde, claseDe, trasteInicial, montarCancion, acordesDeCancion, acordesDeCompas, ritmosDeCancion, eventosDeCompas, enlacesDe } from '../js/musica.js';
import { leerAcorde, clasesDe } from '../js/armonia.js';
import { hojaDeVersos } from '../js/importador.js';
import { leerNotacion, midiDeNota } from '../js/tablatura.js';
import { indexar } from '../js/datos.js';
import { obraSinFicha } from '../js/obra.js';
import { diagrama } from '../js/diagrama.js';

const leer = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8'));
const { acordes, grupos } = leer('acordes');
const { ritmos, percusiones, familias } = leer('ritmos');
const { lecciones } = leer('lecciones');
const { canciones, estilos } = leer('canciones');
const { riffs, grupos: gruposRiffs } = leer('riffs');
const P = new Map(percusiones.map((x) => [x.id, x])), RM = new Map(ritmos.map((x) => [x.id, x]));
const datos = indexar(leer('acordes'), leer('ritmos'), leer('lecciones'), leer('canciones'), leer('riffs'));
const montar = (c) => montarCancion(c, { ritmo: (x) => RM.get(x), percusion: (x) => P.get(x) });
const INSTRUMENTOS = ['bombo', 'caja', 'aro', 'charles', 'charlesAbierto', 'plato', 'ride', 'tomAgudo', 'tomGrave', 'pandereta', 'cajonGrave', 'cajonAgudo', 'palmas', 'palmasSordas'];
const ids = (l) => new Set(l.map((x) => x.id));
const A = ids(acordes), R = ids(ritmos), L = ids(lecciones), C = ids(canciones);

test('los identificadores no se repiten', () => {
  for (const l of [acordes, ritmos, percusiones, lecciones, canciones, riffs]) assert.equal(ids(l).size, l.length);
});

test('está todo el repertorio pedido', () => {
  for (const id of ['mim', 'lam', 'mi', 'la', 're', 'rem', 'do', 'sol', 'fa-facil', 'fa', 'sim', 'mi7', 'la7', 're7', 'si7', 'mi5', 'la5', 're5', 'sol5']) assert.ok(A.has(id), id);
  for (const id of ['negras', 'pop', 'balada', 'vals', 'rock', 'rumba']) assert.ok(R.has(id), id);
  for (const id of ['mi7', 'lam7', 'sol7', 'domaj7', 'resus2', 'resus4', 'doadd9', 'sol-si']) assert.ok(A.has(id), id);
  for (const id of ['arpegio', 'bajo-alterno', 'ventilador', 'rumba-remate', 'rock-shuffle']) assert.ok(R.has(id), id);
  for (const id of ['anda-jaleo', 'muleros', 'tarara', 'vito']) assert.ok(riffs.some((x) => x.id === id && x.popular), id);
  assert.equal(lecciones.length, 9);
  assert.equal(canciones.length, 17);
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
    const ac = leerAcorde(a.americano);
    assert.ok(ac, `${a.americano} se entiende`);
    const debe = [...clasesDe(ac)], suenan = new Set(notas.map((m) => m % 12));
    for (const x of suenan) assert.ok(debe.includes(x), `sobra ${claseDe(x)}`);
    // Como mucho puede faltar la quinta, que es la nota que menos se echa de menos.
    for (const x of debe) assert.ok(suenan.has(x) || x === (ac.raiz + 7) % 12, `falta ${claseDe(x)}`);
    if (a.id !== 'sim-facil') assert.equal(notas[0] % 12, ac.bajo ?? ac.raiz, 'bajo');
    assert.equal(a.nombre[0] === a.nombre[0].toUpperCase(), true);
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
    assert.equal(r.pasos.length % n, 0, 'los compases están completos');
    for (const p of r.pasos) assert.match(p, /^(-|(abajo|arriba|golpe|mute|bajo2?|remate|a[1-6]+)!?)$/);
    assert.ok(familias.some((f) => f.id === r.familia));
    assert.ok(A.has(r.acorde));
    assert.ok(L.has(r.leccion));
    assert.equal(P.get(r.percusion)?.compas, r.compas, 'percusión del mismo compás');
    assert.ok(r.explicacion && r.consejo);
  });
}

for (const p of percusiones) {
  test(`percusión ${p.id}`, () => {
    for (const grupo of [p.golpes, p.redoble]) {
      for (const [inst, pasos] of Object.entries(grupo)) {
        assert.ok(INSTRUMENTOS.includes(inst), inst);
        for (const x of pasos) { assert.match(String(x), /^\d+[!-]?$/); assert.ok(parseInt(x, 10) < p.compas * 4, `${inst} ${x}`); }
      }
    }
    for (const x of [p.plato, ...p.golpeFinal]) assert.ok(INSTRUMENTOS.includes(x), x);
  });
}

for (const l of lecciones) {
  test(`lección ${l.titulo}`, () => {
    for (const b of l.bloques) {
      assert.ok(['texto', 'lista', 'consejo', 'ilustracion', 'enlace', 'acordes', 'cambios', 'ritmo', 'progresion', 'riffs'].includes(b.tipo), b.tipo);
      if (b.tipo === 'acordes') b.ids.forEach((x) => assert.ok(A.has(x), x));
      if (b.tipo === 'cambios') b.pares.flat().forEach((x) => assert.ok(A.has(x), x));
      if (b.tipo === 'ritmo') assert.ok(R.has(b.id));
      if (b.tipo === 'riffs') b.ids.forEach((x) => assert.ok(riffs.some((y) => y.id === x), x));
      if (b.tipo === 'ilustracion') assert.ok(['guitarra', 'mano', 'diagrama'].includes(b.cual));
      if (b.tipo === 'enlace' && b.ruta.startsWith('#/cancion/')) assert.ok(C.has(b.ruta.split('/')[2]));
      if (b.tipo === 'progresion') {
        const r = ritmos.find((x) => x.id === b.ritmo);
        assert.ok(r);
        b.compases.forEach((c) => acordesDeCompas(c).forEach((x) => assert.ok(A.has(x), x)));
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
    for (const x of ritmosDeCancion(c)) assert.equal(RM.get(x)?.compas, c.compas, `el ritmo ${x} cuadra con el compás`);
    for (const x of [c.percusion, ...Object.values(c.secciones).map((y) => y.percusion)].filter(Boolean)) assert.equal(P.get(x)?.compas, c.compas, `percusión ${x}`);
    for (const x of acordesDeCancion(c)) assert.ok(A.has(x), `acorde ${x}`);
    const usadas = new Set(c.estructura.map((e) => e.seccion || e));
    assert.deepEqual(usadas, new Set(Object.keys(c.secciones)), 'todas las secciones se usan');
    assert.ok(Object.values(c.secciones).every((y) => y.nombre));
    const { compases, tramos } = montar(c);
    assert.ok(compases.length >= 30);
    for (const x of compases) {
      assert.equal(x.ranuras.length, c.compas * 2);
      for (const y of x.ranuras) assert.ok(y.modo === 'corte' || A.has(y.acorde), `${x.texto}: acorde resuelto`);
      const ev = eventosDeCompas(x);
      assert.ok(ev.every((e, i) => e.b >= 0 && e.b < c.compas && (i === 0 || e.b >= ev[i - 1].b)), 'eventos en orden');
    }
    assert.equal(tramos.at(-1).hasta, compases.length - 1);
    // Todas acaban en un golpe que se deja sonar, no a medias.
    assert.equal(compases.at(-1).ranuras[0].modo, 'golpe');
    const e = enlacesDe(c);
    assert.match(e.spotify, /^https:\/\/open\.spotify\.com\/search\//);
    assert.match(e.youtube, /^https:\/\/www\.youtube\.com\/results\?search_query=/);
  });

  test(`canción ${c.titulo}: derechos de autor`, () => {
    const campos = ['id', 'titulo', 'interprete', 'estilo', 'tradicional', 'dificultad', 'bpm', 'compas', 'cejilla', 'ritmo', 'percusion', 'leccion', 'nota', 'secciones', 'estructura'];
    for (const k of Object.keys(c)) assert.ok(campos.includes(k), `campo no permitido: ${k}`);
    assert.equal(c.estructura.some((e) => e.versos), Boolean(c.tradicional), 'solo las tradicionales llevan letra');
    assert.equal(Boolean(c.tradicional), c.estilo === 'popular');
    for (const e of c.estructura) if (typeof e !== 'string') assert.deepEqual(Object.keys(e).sort(), ['seccion', 'versos']);
    for (const s of Object.values(c.secciones)) for (const k of Object.keys(s)) assert.ok(['nombre', 'compases', 'ritmo', 'percusion', 'dinamica', 'redoble', 'plato'].includes(k), k);
    for (const s of Object.values(c.secciones)) for (const x of s.compases) assert.match(x, /^[a-z0-9.! -]+$/, 'solo acordes');
  });

  if (c.tradicional) {
    test(`canción ${c.titulo}: cada acorde de la letra es un cambio de los compases`, () => {
      for (const { id, versos } of montar(c).tramos.filter((t) => t.versos)) {
        const letra = hojaDeVersos([{ nombre: id, versos }]).cambios.map((x) => `${x.ac.raiz}${x.ac.calidad}`);
        const compases = [];
        for (const x of c.secciones[id].compases) for (const a of acordesDeCompas(x)) { const l = leerAcorde(datos.acorde(a).americano); const k = `${l.raiz}${l.calidad}`; if (compases.at(-1) !== k) compases.push(k); }
        assert.deepEqual(letra, compases, versos[0]);
      }
      const obra = obraSinFicha(datos, c.id);
      const { cambios } = obra.montar();
      for (const b of obra.hoja.bloques) for (const t of b.trozos || []) if (t.acorde) assert.equal(leerAcorde(datos.acorde(cambios[t.cambio].acorde).americano).raiz, t.acorde.ac.raiz);
    });
  }
}

for (const r of riffs) {
  test(`punteo ${r.titulo}`, () => {
    assert.ok(gruposRiffs.some((g) => g.id === r.grupo));
    assert.ok([1, 2, 3].includes(r.dificultad) && r.explicacion && r.consejo);
    assert.equal(Boolean(r.popular), r.grupo === 'melodias', 'las melodías son populares; el resto, propias');
    if (r.cancion) assert.ok(canciones.find((c) => c.id === r.cancion)?.tradicional);
    const { notas, pulsos, compases } = leerNotacion(r.compases, r);
    assert.equal(compases.length, r.compases.length);
    assert.equal(pulsos, r.compases.length * r.compas);
    for (const n of notas) {
      assert.ok(n.tr <= 15 && midiDeNota(n) >= 40);
      assert.ok(n.tr === 0 ? n.dedo === 0 : n.dedo >= 1 && n.dedo <= 4);
      if (n.tec === 'h') assert.ok(n.desde !== undefined && n.desde !== n.tr, 'el ligado viene de otra nota de la misma cuerda');
    }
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
