import { test, expect, abrir, volumen, guardarCancion } from './comun.js';
import { wavFalso } from './falsos.js';

test('se puede instalar', async ({ page, context }) => {
  await abrir(page, './');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // Las ventanas de prueba son de incógnito: ese aviso no cuenta.
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
  const m = await cdp.send('Page.getAppManifest');
  expect(m.errors).toEqual([]);
  const manifiesto = JSON.parse(m.data);
  for (const i of manifiesto.icons) {
    const r = await page.request.get(i.src);
    expect(r.ok(), i.src).toBe(true);
  }
});

test('funciona sin conexión', async ({ page, context }) => {
  await abrir(page, './');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.goto('./#/canciones');
  await page.reload();
  await page.waitForSelector('body[data-lista=si]');
  await page.getByRole('link', { name: /Un rayo de sol/ }).click();
  await page.locator('#tocar').click();
  await page.locator('#jugar').click();
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'sonando', { timeout: 8000 });
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.01);
});

test('sin conexión: biblioteca, audio propio, punteos y aviso de YouTube', async ({ page, context }) => {
  const id = await guardarCancion(page);
  await page.getByRole('link', { name: 'Con la original' }).click();
  await page.locator('#archivo').setInputFiles(wavFalso(6));
  await expect(page.locator('#dur')).toHaveText('0:06');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.goto(`./#/cancionero/${id}`);
  await page.reload();
  await expect(page.locator('#letra .ac').first()).toHaveText('Lam');
  await page.goto(`./#/original/${id}`);
  await expect(page.locator('#dur')).toHaveText('0:06');
  await page.locator('#jugar').click();
  await expect(page.locator('#jugar')).toHaveAttribute('aria-label', 'Pausa');
  await page.goto('./#/riff/vito');
  await page.locator('#jugar').click();
  await expect(page.locator('.riff')).toHaveAttribute('data-estado', 'sonando', { timeout: 8000 });
  await page.goto('./#/importar');
  await page.locator('#texto').fill('Lam Mi\nhola hola');
  await expect(page.locator('#detectado')).toContainText('2 acordes');
});

test('sin conexión a YouTube se avisa', async ({ page }) => {
  await page.route('https://www.youtube.com/**', (r) => r.abort());
  page.permitidos.push(/ERR_FAILED/);
  await abrir(page, '#/original/la-flaca');
  await page.locator('#enlace').fill('https://youtu.be/abcdefghijk');
  await page.getByRole('button', { name: 'Usar este vídeo' }).click();
  await expect(page.locator('#fallo')).toContainText('No se ha podido abrir YouTube');
});
