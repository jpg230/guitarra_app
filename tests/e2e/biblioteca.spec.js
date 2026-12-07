// Biblioteca personal: importar, ver, transponer, desplazar, acompañar, pasar a otro dispositivo.
import { readFileSync } from 'node:fs';
import { test, expect, abrir, guardarCancion, volumen, CANCION } from './comun.js';

test('importar: vista previa, corrección y guardado', async ({ page }) => {
  await abrir(page, '#/canciones');
  await page.getByRole('link', { name: 'Añadir una canción' }).click();
  await expect(page.locator('#resultado')).toBeHidden();
  await page.locator('#texto').fill(CANCION);
  await expect(page.locator('#detectado')).toHaveText('He encontrado 9 acordes, 3 secciones, 1 tablatura.');
  await expect(page.locator('#f-titulo')).toHaveValue('El gato astronauta');
  await expect(page.locator('#f-artista')).toHaveValue('Los Inventados');
  await expect(page.locator('#f-cejilla')).toHaveValue('2');
  await expect(page.locator('#f-tono')).toHaveValue('Lam');
  await expect(page.locator('#vista .ac').first()).toHaveText('Lam');
  // Corregir una línea: lo que se ve cambia al momento.
  await page.locator('#corregir summary').click();
  await page.getByLabel('Qué es esta línea: [Estribillo]').selectOption('ignorar');
  await expect(page.locator('#detectado')).toContainText('2 secciones');
  await page.getByLabel('Qué es esta línea: [Estribillo]').selectOption('');
  await expect(page.locator('#detectado')).toContainText('3 secciones');
  await page.locator('#f-titulo').fill('El gato en la luna');
  await page.locator('#f-bpm').fill('126');
  await page.locator('#texto').press('End');
  await page.getByRole('button', { name: 'Guardar' }).first().click();
  await expect(page.locator('h1')).toHaveText('El gato en la luna');
  await expect(page).toHaveTitle('El gato en la luna · Guitarra');
  await expect(page.locator('#resumen')).toContainText('cejilla en el traste 2 · 126 BPM');
  await page.reload();
  await expect(page.locator('h1')).toHaveText('El gato en la luna');
  // Editar conserva lo que ya había.
  await page.getByRole('link', { name: 'Editar la canción' }).click();
  await expect(page.locator('#f-bpm')).toHaveValue('126');
  await expect(page.locator('#f-titulo')).toHaveValue('El gato en la luna');
});

// Dónde cae cada acorde respecto a la sílaba que lleva debajo.
const descuadres = (page) => page.evaluate(() => [...document.querySelectorAll('#letra .sil')].filter((s) => {
  const a = s.querySelector('.ac').getBoundingClientRect(), r = document.createRange();
  r.selectNodeContents(s.lastChild);
  const t = r.getClientRects()[0];
  return t && t.width > 1 && (Math.abs(a.left - t.left) > 2 || a.bottom > t.top + t.height * 0.45 || t.top - a.bottom > 12);
}).map((s) => s.textContent));
const pisados = (page) => page.evaluate(() => {
  const r = [...document.querySelectorAll('#letra .ac')].map((a) => ({ t: a.textContent, ...a.getBoundingClientRect().toJSON() }));
  return r.filter((x, k) => r[k + 1] && Math.abs(x.top - r[k + 1].top) < 4 && x.right > r[k + 1].left + 1).map((x) => x.t);
});

test('cada acorde va sobre su sílaba, con cualquier tamaño de letra', async ({ page }) => {
  const larga = Array.from({ length: 30 }, (_, k) => `palabra${k}`).join(' ');
  await guardarCancion(page, `${CANCION}\n\nFinal\n${'Solm7   Do#m7b5  Re   '.repeat(13)}\n${larga}\nLam  Solmaj7 Fa#m7\nsí  no a`);
  for (let n = 0; n < 8; n++) {
    expect(await descuadres(page)).toEqual([]);
    expect(await pisados(page)).toEqual([]);
    expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth))).toBeLessThanOrEqual(page.viewportSize().width);
    if (n === 0) await page.locator('#ver-panel').click();
    for (const _ of [1, 2]) await page.getByRole('button', { name: 'Letra más grande' }).click();
  }
  const lineas = await page.evaluate(() => new Set([...document.querySelectorAll('#letra .verso:last-of-type .ac')].map((a) => Math.round(a.getBoundingClientRect().top))).size);
  expect(lineas).toBeGreaterThanOrEqual(1);
});

test('transponer, cejilla, simplificar y notación', async ({ page }) => {
  await guardarCancion(page);
  const primero = page.locator('#letra .ac').first();
  const tira = page.locator('#tira button b');
  await expect(primero).toHaveText('Lam');
  await expect(page.locator('#resumen')).toContainText('Suena en Sim');
  await page.locator('#ver-panel').click();
  await page.getByRole('button', { name: 'Subir un semitono' }).click();
  await page.getByRole('button', { name: 'Subir un semitono' }).click();
  await expect(primero).toHaveText('Sim');
  await expect(page.locator('#resumen')).toContainText('Suena en Do♯m');
  await page.getByRole('button', { name: 'Poner un traste más de cejilla' }).click();
  await page.getByRole('button', { name: 'Poner un traste más de cejilla' }).click();
  await expect(primero).toHaveText('Lam');
  await expect(page.locator('#capo')).toHaveText('Traste 4');
  for (let n = 0; n < 4; n++) await page.getByRole('button', { name: 'Quitar un traste de cejilla' }).click();
  await expect(primero).toHaveText('Do♯m');
  await expect(page.locator('#sugerir')).toContainText('Más fácil con cejilla en el 4');
  await page.locator('#sugerir').click();
  await expect(primero).toHaveText('Lam');
  await page.locator('#como-estaba').click();
  await expect(page.locator('#tono')).toHaveText('Original');
  await expect(tira.filter({ hasText: /^Fa$/ })).toHaveCount(1);
  await page.getByLabel('Acordes más fáciles').check();
  await expect(tira.filter({ hasText: /^Fa$/ })).toHaveCount(0);
  await page.locator('#notacion').selectOption('us');
  await expect(primero).toHaveText('Am');
  await page.waitForTimeout(600);
  await page.reload();
  await expect(primero).toHaveText('Am');
});

test('los diagramas suenan y el acorde de la letra abre el suyo', async ({ page }) => {
  await guardarCancion(page);
  await page.locator('#tira button').nth(1).click();
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.01);
  await page.locator('#letra .ac').nth(2).click();
  const v = page.locator('dialog[open]');
  await expect(v).toContainText('Fa');
  await expect(v.locator('svg').first()).toBeVisible();
  await v.getByRole('button', { name: /Cómo pasar|cambiar|Ver el cambio/i }).first().click();
  await expect(page.locator('dialog[open]').last()).toContainText('Mi');
  await page.keyboard.press('Escape');
});

test('desplazamiento automático, a distintas velocidades y con el pedal', async ({ page }) => {
  await guardarCancion(page, `${CANCION}\n\n${`ESTROFA 2\nLam   Sol\nla la la\n\n`.repeat(20)}`);
  const y = () => page.evaluate(() => scrollY);
  for (let n = 0; n < 14; n++) await page.locator('#rapido').click();
  await expect(page.locator('#vel')).toHaveText('20');
  await page.keyboard.press('Space');
  await expect(page.locator('#jugar')).toHaveAttribute('aria-label', 'Parar el desplazamiento');
  await page.waitForTimeout(1500);
  const rapido = await y();
  expect(rapido).toBeGreaterThan(25);
  expect(await page.evaluate(() => window.__luz)).toBeGreaterThan(0);
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  const quieto = await y();
  await page.waitForTimeout(400);
  expect(await y()).toBe(quieto);
  // El pedal manda Av Pág y Re Pág: salta de sección en sección.
  await page.evaluate(() => scrollTo(0, 0));
  await page.keyboard.press('PageDown');
  const uno = await y();
  await page.keyboard.press('PageDown');
  expect(await y()).toBeGreaterThan(uno);
  await page.keyboard.press('PageUp');
  expect(await y()).toBe(uno);
});

test('modo escenario', async ({ page }) => {
  await guardarCancion(page);
  await page.locator('#escenario').click();
  await expect(page.locator('body')).toHaveClass(/escenario/);
  await expect(page.locator('.tocar-cab')).toBeHidden();
  await expect(page.locator('#letra .ac').first()).toBeVisible();
  await page.locator('#escenario').click();
  await expect(page.locator('body')).not.toHaveClass(/escenario/);
  await expect(page.locator('.tocar-cab')).toBeVisible();
});

test('acompañamiento de una canción propia', async ({ page }) => {
  await guardarCancion(page);
  await page.getByRole('link', { name: 'Acompañamiento' }).click();
  await expect(page.locator('#acorde')).toContainText('Lam');
  await expect(page.locator('#compases [data-compas]')).toHaveCount(8);
  await page.locator('.opciones summary').click();
  await page.locator('#por-acorde').selectOption('2');
  await expect(page.locator('#compases [data-compas]')).toHaveCount(16);
  await page.locator('#por-acorde').selectOption('0.5');
  await expect(page.locator('#compases [data-compas]')).toHaveCount(4);
  await page.locator('#por-acorde').selectOption('1');
  await page.locator('#jugar').click();
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'sonando', { timeout: 8000 });
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.01);
  await expect(page.locator('#acorde')).toContainText('Sol', { timeout: 10000 });
  await expect(page.locator('#letra .sil.ahora')).toHaveText(/Sol/);
  // Flecha: sección siguiente.
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tramo')).toHaveText('Estrofa 1');
  await page.keyboard.press('Space');
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'parado');
});

test('el acompañamiento muy lento no se atasca', async ({ page }) => {
  await guardarCancion(page, 'Lenta

Tempo: 40

[Intro]
Lam Sol Fa Mi');
  await page.getByRole('link', { name: 'Acompañamiento' }).click();
  for (let n = 0; n < 12 && await page.locator('#lento').isEnabled(); n++) await page.locator('#lento').click();
  await page.locator('.opciones summary').click();
  await page.getByLabel('Cuenta previa').uncheck();
  await page.locator('#jugar').click();
  // 20 pulsos por minuto: el segundo compás entra a los doce segundos.
  await expect(page.locator('#acorde')).toContainText('Sol', { timeout: 16000 });
});

test('exportar e importar la biblioteca', async ({ page, browser }, info) => {
  const id = await guardarCancion(page);
  await abrir(page, '#/canciones');
  await page.locator('.mis-canciones summary').click();
  const bajada = page.waitForEvent('download');
  await page.locator('#exportar').click();
  const fichero = await (await bajada).path();
  const d = JSON.parse(readFileSync(fichero, 'utf8'));
  expect(d.fichas.map((f) => f.titulo)).toEqual(['El gato astronauta']);
  // En otro dispositivo, vacío.
  const otro = await browser.newContext({ ...info.project.use });
  const p2 = await otro.newPage();
  await p2.goto(`${info.project.use.baseURL}#/canciones`);
  await expect(p2.locator('#propias')).toContainText('Copia la letra');
  await p2.locator('.mis-canciones summary').click();
  await p2.locator('#importar').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}') });
  await expect(p2.locator('#aviso')).toContainText('no es una biblioteca');
  await p2.locator('#importar').setInputFiles(fichero);
  await expect(p2.locator('#aviso')).toContainText('1 nueva');
  await p2.getByRole('link', { name: /El gato astronauta/ }).click();
  await expect(p2.locator('#letra .ac').first()).toHaveText('Lam');
  expect(p2.url()).toContain(id);
  await otro.close();
});

test('borrar una canción pide confirmación', async ({ page }) => {
  await guardarCancion(page);
  await page.locator('#ver-panel').click();
  await page.locator('#borrar').click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Borrar' }).click();
  await expect(page.locator('h1')).toHaveText('Canciones');
  await expect(page.locator('#propias')).toContainText('Copia la letra');
});

test('lo que se pega no puede ejecutar nada', async ({ page }) => {
  const malo = '<img src=x onerror="window.__mal=1">';
  await guardarCancion(page, `${malo}\n${malo}\n\n[${malo}]\nLam  Sol\nhola ${malo}\n[Coro <b>x</b>]\nDo\nfin`);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__mal)).toBeUndefined();
  await abrir(page, '#/canciones');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__mal)).toBeUndefined();
});

test('sin IndexedDB se puede usar igual, avisando', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('bloqueada'); } }); });
  await guardarCancion(page);
  await page.evaluate(() => { location.hash = '#/canciones'; });
  await expect(page.locator('#propias')).toContainText('se perderá al cerrar');
  await expect(page.locator('#propias')).toContainText('El gato astronauta');
});
