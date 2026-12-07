import { test, expect, abrir, volumen } from './comun.js';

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
