// Los textos son inventados o de canciones populares: nunca de obras protegidas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpretar, acordesDeLinea, versoDeChordPro, TIPOS } from '../js/importador.js';
import { nombreAcorde } from '../js/armonia.js';

const versos = (r) => r.bloques.filter((b) => b.tipo === 'verso');
const ver = (b) => b.trozos.map((t) => (t.acorde ? `[${t.acorde.ac ? nombreAcorde(t.acorde.ac, 'us') : `?${t.acorde.texto}`}]` : '') + t.texto).join('');
const secciones = (r) => r.bloques.filter((b) => b.tipo === 'seccion').map((b) => b.nombre);

test('acordes encima de la letra: cada uno cae sobre su columna', () => {
  const r = interpretar(`Am              G
El perro de mi vecina
F            E
ladra en la cocina`);
  assert.deepEqual(versos(r).map(ver), ['[Am]El perro de mi v[G]ecina', '[F]ladra en la c[E]ocina']);
  assert.equal(r.cambios.length, 4);
});

test('un acorde en el hueco anterior a la palabra es de la palabra, y los que se salen de la letra no se pierden', () => {
  const r = interpretar(`C       G      Am   F
Sale el sol\n`);
  assert.deepEqual(versos(r).map(ver), ['[C]Sale el [G]sol[Am][F]']);
  assert.equal(ver(versos(interpretar('Re La\nuna pera'))[0]), '[D]una [A]pera');
});

test('la letra que empieza antes del primer acorde se conserva', () => {
  assert.equal(ver(versos(interpretar('     Lam       Mi\nVengo cantando sin prisa'))[0]), 'Vengo [Am]cantando [E]sin prisa');
});

test('tabuladores, espacios duros y saltos de línea de Windows', () => {
  const r = interpretar('Am\tG\r\nuno dos tres\r\n\r\nC F\r\ncuatro');
  assert.equal(ver(versos(r)[0]), '[Am]uno dos [G]tres');
  assert.equal(versos(r).length, 2);
});

test('ChordPro, con directivas', () => {
  const r = interpretar(`{title: La cabra}
{artist: Nadie}
{capo: 2}
{tempo: 96}
{start_of_chorus}
La [Am]cabra se fue al [Dm7]monte [E7 Am]
{end_of_chorus}`);
  assert.deepEqual(r.meta, { titulo: 'La cabra', artista: 'Nadie', cejilla: 2, bpm: 96 });
  assert.deepEqual(secciones(r), ['Estribillo']);
  assert.equal(ver(versos(r)[0]), 'La [Am]cabra se fue al [Dm7]monte [E7][Am]');
});

test('ChordPro no confunde un encabezado entre corchetes con un acorde', () => {
  const r = interpretar('[Verse 1]\n[C]Hola, [G]hola\n[Chorus]\n[F]Adiós');
  assert.deepEqual(secciones(r), ['Verse 1', 'Chorus']);
  assert.equal(r.cambios.length, 3);
  assert.deepEqual(versoDeChordPro('sin acordes [bis]').map((t) => t.texto), ['sin acordes [bis]']);
});

test('notaciones mezcladas en la misma canción', () => {
  const r = interpretar(`LAm         SOL7
Una hormiga verde
Do#m     F#m7/C#   Sib
busca su camino largo
Dm  G/B  REsus4`);
  assert.deepEqual(r.cambios.map((c) => nombreAcorde(c.ac, 'us')), ['Am', 'G7', 'C#m', 'F#m7/C#', 'Bb', 'Dm', 'G/B', 'Dsus4']);
  assert.equal(r.usos.length, 8);
});

test('encabezados variados', () => {
  const r = interpretar(`Intro: Am G F E (x2)

ESTROFA 1
Am
uno

[Chorus]
C
dos

(Estribillo)
C
dos

RUEDA 1:
Am Dm E

Puente -
F
tres

Pre-coro:
G
cuatro

Solo: Am F
Outro
E`);
  assert.deepEqual(secciones(r), ['Intro', 'Estrofa 1', 'Chorus', 'Estribillo', 'Rueda 1', 'Puente', 'Pre-coro', 'Solo', 'Outro']);
  const intro = versos(r)[0];
  assert.equal(intro.veces, 2);
  assert.equal(ver(intro).replace(/ /g, ''), '[Am][G][F][E]');
  assert.ok(r.cambios.every((c) => c.seccion));
});

test('una frase que empieza por una palabra de sección es letra', () => {
  const r = interpretar('Am\nSolo quiero una manzana\nG\nFinal del cuento, ya lo sé');
  assert.deepEqual(secciones(r), []);
  assert.equal(versos(r).length, 2);
});

test('tono, cejilla, tempo, compás y título', () => {
  const r = interpretar(`Los Inventados - El tren de papel
Tono: Solm
Cejilla: 3º traste
Tempo: 112
Compás: 3/4

Em
Pasa el tren`);
  assert.deepEqual(r.meta, { artista: 'Los Inventados', titulo: 'El tren de papel', tono: 'Solm', cejilla: 3, bpm: 112, compas: 3 });
  const cej = (t) => interpretar(`${t}\n\nAm\nhola`).meta.cejilla;
  assert.equal(cej('Capo 2nd fret'), 2);
  assert.equal(cej('CAPO: V'), 5);
  assert.equal(cej('cejilla en el segundo traste'), 2);
  assert.equal(cej('Sin cejilla'), 0);
  assert.equal(cej('Nada que decir'), undefined);
});

test('tablatura dentro de la canción', () => {
  const r = interpretar(`Intro
e|-----0-----|
B|---1---1---|
G|-0-------0-|
D|-----------|
A|-3---------|
E|-----------|

Am
Letra inventada`);
  const t = r.bloques.filter((b) => b.tipo === 'tab');
  assert.equal(t.length, 1);
  assert.equal(t[0].filas.length, 6);
  assert.equal(t[0].seccion, 'Intro');
  assert.equal(versos(r).length, 1);
});

test('dos tablaturas pegadas se separan, y una coja avisa', () => {
  const seis = ['e', 'B', 'G', 'D', 'A', 'E'].map((x) => `${x}|--0--2--|`).join('\n');
  assert.equal(interpretar(`${seis}\n${seis}`).bloques.filter((b) => b.tipo === 'tab').length, 2);
  assert.ok(interpretar('e|--0--2--|\nB|--0--2--|').avisos.some((a) => /seis líneas/.test(a)));
});

test('líneas muy largas: no se pierde nada', () => {
  const n = 60;
  const letra = Array.from({ length: n }, (_, k) => `palabra${String(k).padStart(2, '0')}`).join(' ');
  const acordes = Array.from({ length: n }, (_, k) => ['Am', 'G7', 'F', 'E'][k % 4].padEnd(10)).join('');
  const r = interpretar(`${acordes}\n${letra}`);
  assert.equal(r.cambios.length, n);
  assert.equal(versos(r)[0].trozos.map((t) => t.texto).join(''), letra);
  versos(r)[0].trozos.forEach((t, k) => assert.ok(t.texto.startsWith(`palabra${String(k).padStart(2, '0')}`)));
});

test('un pegado enorme se lee rápido', () => {
  const uno = 'Am          G\nuna línea cualquiera de letra\n\n[Estribillo]\nC F\nla la la\n';
  const antes = performance.now();
  interpretar(uno.repeat(800));
  interpretar(`${'a-'.repeat(20000)}\n${'Estribillo '.repeat(3000)}\n${'('.repeat(20000)}\n${'x2 '.repeat(5000)}\n${'- - '.repeat(5000)}`);
  assert.ok(performance.now() - antes < 3000, `${performance.now() - antes} ms`);
});

test('el ruido de las webs no estorba', () => {
  const r = interpretar('https://ejemplo.com/x\nEnviado por alguien\nDificultad: media\n\nAm\nhola');
  assert.equal(versos(r).length, 1);
});

test('acordes que no existen se conservan y se avisa; sin acordes, también', () => {
  const r = interpretar('Am  G#zz9  F\nhola que tal');
  assert.ok(r.avisos.some((a) => a.includes('G#zz9')) || r.cambios.length === 0);
  assert.ok(interpretar('solo texto\nsin nada').avisos.some((a) => /No he encontrado/.test(a)));
  assert.ok(interpretar('Afinación: D A D G B E\nAm\nhola').avisos.some((a) => /afinación/.test(a)));
});

test('la corrección a mano manda', () => {
  const texto = 'Si\nno quiero\nLa';
  assert.equal(interpretar(texto, { 0: 'letra' }).cambios.length, 1);
  assert.equal(interpretar(texto, { 0: 'ignorar', 2: 'ignorar' }).cambios.length, 0);
  assert.deepEqual(secciones(interpretar('Mi parte favorita\nAm\nhola', { 0: 'seccion' })), ['Mi parte favorita']);
  assert.ok(TIPOS.ignorar);
});

test('líneas de acordes raras', () => {
  const us = (l) => acordesDeLinea(l)?.acordes.map((a) => nombreAcorde(a.ac, 'us'));
  assert.deepEqual(us('| Am | G / | F % |'), ['Am', 'G', 'F']);
  assert.deepEqual(us('Lam-Sol-Fa-Mi'), ['Am', 'G', 'F', 'E']);
  assert.deepEqual(us('(Am) (G)'), ['Am', 'G']);
  assert.equal(acordesDeLinea('Am G x4').veces, 4);
  assert.equal(us('A mi madre le gusta'), undefined);
  assert.equal(us('La casa'), undefined);
  assert.equal(us(''), undefined);
});

test('canción popular completa, pegada como en un cancionero', () => {
  const r = interpretar(`LA TARARA
Popular

ESTRIBILLO
   Lam     Sol
La Tarara, sí;
   Fa      Mi
la Tarara, no;`);
  assert.equal(r.meta.titulo, 'LA TARARA');
  assert.equal(r.meta.artista, 'Popular');
  assert.deepEqual(secciones(r), ['Estribillo']);
  assert.deepEqual(versos(r).map(ver), ['La [Am]Tarara, [G]sí;', 'la [F]Tarara, [E]no;']);
});
