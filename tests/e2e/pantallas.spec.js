import { test, expect, datos, abrir } from './comun.js';

const rutas = ['', '#/lecciones', '#/acordes', '#/ritmos', '#/canciones', '#/afinador', '#/cambios', '#/cambios/do/sol', '#/no-existe', '#/cejillas', '#/importar', '#/riffs', '#/acorde/F%23m7b5', '#/acorde/G%2FB', '#/acorde/nada',
  '#/cancionero/no-existe', '#/original/no-existe', '#/riff/no-existe',
  ...datos.lecciones.map((x) => `#/leccion/${x.id}`), ...datos.acordes.map((x) => `#/acorde/${x.id}`),
  ...datos.ritmos.map((x) => `#/ritmo/${x.id}`), ...datos.canciones.flatMap((x) => [`#/cancion/${x.id}`, `#/tocar/${x.id}`, `#/original/${x.id}`]), ...datos.riffs.map((x) => `#/riff/${x.id}`)];

test('todas las pantallas cargan, sin errores y sin salirse por los lados', async ({ page }) => {
  test.setTimeout(120_000);
  await abrir(page, './');
  for (const r of rutas) {
    await page.evaluate((h) => { location.hash = h; }, r || '#/');
    await page.waitForTimeout(40);
    await expect(page.locator('h1'), r).toHaveCount(1);
    // En el móvil, si algo se sale, el navegador aleja la página: se compara con el ancho pedido, no con innerWidth.
    const sobra = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, window.innerWidth)) - page.viewportSize().width;
    expect(sobra, `${r} se sale por la derecha`).toBeLessThanOrEqual(0);
    const roto = await page.evaluate(() => /undefined|NaN|\[object/.test(document.getElementById('contenido').innerHTML));
    expect(roto, `${r} muestra un dato roto`).toBe(false);
  }
});

test('los diagramas se pintan', async ({ page }) => {
  await abrir(page, '#/acordes');
  await expect(page.locator('svg.diagrama')).toHaveCount(datos.acordes.length);
  const caja = await page.locator('svg.diagrama').first().boundingBox();
  expect(caja.width).toBeGreaterThan(80);
  expect(caja.height).toBeGreaterThan(80);
  await abrir(page, '#/acorde/fa');
  await page.reload();
  await expect(page.locator('#dibujo .d-cejilla')).toHaveCount(1);
  await expect(page.locator('#dibujo .d-zona')).toHaveCount(6);
  await page.locator('.posiciones button').nth(1).click();
  await expect(page.locator('.posiciones button').nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('los botones importantes son grandes', async ({ page }) => {
  await abrir(page, '#/tocar/no-dudaria');
  for (const s of ['#jugar', '#bucle', '#lento', '#rapido']) {
    const c = await page.locator(s).boundingBox();
    expect(Math.min(c.width, c.height), s).toBeGreaterThanOrEqual(46);
  }
});
