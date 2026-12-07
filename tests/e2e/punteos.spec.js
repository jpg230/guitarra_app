import { test, expect, abrir, guardarCancion, volumen, datos } from './comun.js';
import { falsoYouTube } from './falsos.js';

const bpm = (page) => page.locator('#porciento').innerText();

test('un punteo suena, resalta la nota y mueve el diapasón', async ({ page }) => {
  await abrir(page, '#/riffs');
  await page.getByRole('link', { name: /La Tarara/ }).click();
  await expect(page.locator('#tab .t-nota')).toHaveCount(await page.evaluate(async () => {
    const { leerNotacion } = await import('/js/tablatura.js');
    const d = await (await fetch('data/riffs.json')).json();
    const r = d.riffs.find((x) => x.id === 'tarara');
    return leerNotacion(r.compases, r).notas.length;
  }));
  await page.locator('#jugar').click();
  await expect(page.locator('.riff')).toHaveAttribute('data-estado', 'sonando', { timeout: 8000 });
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.005);
  await expect(page.locator('.t-nota.suena')).not.toHaveCount(0);
  const uno = await page.locator('#ahora').innerText();
  await expect.poll(() => page.locator('#ahora').innerText()).not.toBe(uno);
  await expect(page.locator('.n-ya > *')).not.toHaveCount(0);
  expect(await page.evaluate(() => window.__luz)).toBeGreaterThan(0);
  await page.keyboard.press('Space');
  await expect(page.locator('.riff')).toHaveAttribute('data-estado', 'parado');
  await expect.poll(() => volumen(page), { timeout: 5000 }).toBeLessThan(0.002);
});

test('velocidad de 25 a 120 %, bucle y entrenador', async ({ page }) => {
  await abrir(page, `#/riff/${datos.riffs.find((r) => r.grupo === 'rock').id}`);
  for (let n = 0; n < 30 && await page.locator('#lento').isEnabled(); n++) await page.locator('#lento').click();
  expect(await bpm(page)).toBe('25 %');
  for (let n = 0; n < 30 && await page.locator('#rapido').isEnabled(); n++) await page.locator('#rapido').click();
  expect(await bpm(page)).toBe('120 %');
  await page.locator('#cuenta').uncheck();
  await page.locator('#hasta').selectOption('0');
  await expect(page.locator('.t-compas.fuera').first()).toBeAttached();
  await page.locator('#entrenador').check();
  expect(await bpm(page)).toBe('100 %');
  for (let n = 0; n < 3; n++) await page.locator('#lento').click();
  expect(await bpm(page)).toBe('85 %');
  await page.locator('#jugar').click();
  await expect(page.locator('#porciento')).toHaveText('90 %', { timeout: 10000 });
  await expect(page.locator('#porciento')).toHaveText('95 %', { timeout: 10000 });
  await expect(page.locator('#porciento')).toHaveText('100 %', { timeout: 10000 });
  await page.locator('#jugar').click();
});

test('a tempo muy lento no se atasca', async ({ page }) => {
  await abrir(page, '#/riff/motor-de-mi');
  for (let n = 0; n < 30 && await page.locator('#lento').isEnabled(); n++) await page.locator('#lento').click();
  await page.locator('#cuenta').uncheck();
  await page.locator('#jugar').click();
  // Al 25 % son 24 pulsos por minuto: en ocho segundos tienen que pasar tres.
  await page.waitForTimeout(9000);
  await expect(page.locator('.t-nota.suena')).not.toHaveCount(0);
  const k = await page.locator('.t-nota.suena').first().getAttribute('data-k');
  expect(Number(k)).toBeGreaterThanOrEqual(4);
});

test('tablatura importada: suena y enlaza con el fragmento de la grabación', async ({ page }) => {
  await falsoYouTube(page);
  const id = await guardarCancion(page);
  await page.getByRole('link', { name: 'Tocar esta tablatura' }).click();
  await expect(page.locator('.t-nota')).toHaveCount(18);
  await expect(page.locator('.t-arco')).toHaveCount(1);
  await page.locator('#jugar').click();
  await expect(page.locator('.t-nota.suena')).not.toHaveCount(0, { timeout: 10000 });
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.005);
  await page.locator('#jugar').click();
  await page.getByRole('link', { name: 'Vincular la grabación original' }).click();
  await page.locator('#enlace').fill('https://youtu.be/abcdefghijk');
  await page.getByRole('button', { name: 'Usar este vídeo' }).click();
  await expect(page.locator('#jugar')).toBeEnabled();
  await page.evaluate((x) => { location.hash = `#/riff/${x}/0`; }, id);
  await page.getByRole('button', { name: 'Escuchar este fragmento en la grabación' }).click();
  await expect(page.locator('#estado')).toContainText('Empieza aquí');
  await page.evaluate(() => window.__yt.seekTo(10));
  await page.locator('#g-a').click();
  await expect(page.locator('#g-a b')).toHaveText('0:10');
  await page.evaluate(() => window.__yt.seekTo(11));
  await page.locator('#g-b').click();
  await expect(page.locator('#estado')).toContainText('Se repite solo ese fragmento');
  await page.locator('#g-jugar').click();
  for (let n = 0; n < 20; n++) {
    await page.waitForTimeout(100);
    const t = await page.evaluate(() => window.__yt.getCurrentTime());
    expect(t).toBeGreaterThan(9.6);
    expect(t).toBeLessThan(11.6);
  }
  // Al tocar la tablatura, la grabación se calla.
  await page.locator('#jugar').click();
  expect(await page.evaluate(() => window.__yt.cuando)).toBe(null);
});

test('la melodía de una popular se abre desde su canción', async ({ page }) => {
  await abrir(page, '#/cancion/el-vito');
  await page.locator('main a[href="#/riff/vito"]').first().click();
  await expect(page.locator('h1')).toHaveText('El vito');
});
