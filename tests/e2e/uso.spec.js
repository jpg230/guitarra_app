import { test, expect, abrir, volumen } from './comun.js';

const compas = (page) => page.locator('.tocar').evaluate((e) => Number(e.dataset.compas));

test('un acorde suena entero y cuerda por cuerda', async ({ page }) => {
  await abrir(page, '#/acordes');
  await page.getByRole('button', { name: 'Escuchar Lam', exact: true }).click();
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.01);
  await abrir(page, '#/acorde/do');
  await page.reload();
  await page.locator('[data-cuerda="1"]').click();
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.005);
  await page.locator('#rasguear').click();
  await page.locator('#una').click();
});

test('el acompañamiento arranca, avanza y se para', async ({ page }) => {
  await abrir(page, '#/tocar/no-dudaria');
  for (let i = 0; i < 12; i++) if (await page.locator('#rapido').isEnabled()) await page.locator('#rapido').click();
  await expect(page.locator('#porciento')).toHaveText('120 %');
  await expect(page.locator('#acorde')).toContainText('Do');
  await expect(page.locator('#despues')).toHaveText('Re');
  await page.locator('#jugar').click();
  await expect(page.locator('#cuenta')).toBeVisible();
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'sonando', { timeout: 6000 });
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.01);
  await expect.poll(() => compas(page), { timeout: 10000 }).toBeGreaterThanOrEqual(1);
  await expect(page.locator('#acorde')).toContainText('Re');
  await expect(page.locator('.paso.ahora')).toHaveCount(1);
  await expect(page.locator('.pulsos i.si')).toHaveCount(1);
  expect(await page.evaluate(() => window.__luz)).toBeGreaterThan(0);
  await page.locator('#jugar').click();
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'parado');
  await expect.poll(() => volumen(page), { timeout: 5000 }).toBeLessThan(0.002);
  const antes = await compas(page);
  await page.waitForTimeout(2500);
  expect(await compas(page)).toBe(antes);
});

test('el tempo es el que marca la canción', async ({ page }) => {
  await abrir(page, '#/tocar/no-dudaria');
  for (let i = 0; i < 12; i++) if (await page.locator('#rapido').isEnabled()) await page.locator('#rapido').click();
  await page.locator('#jugar').click();
  const t = await page.locator('.tocar').evaluate((e) => new Promise((listo) => {
    const marcas = [];
    new MutationObserver(() => {
      const c = Number(e.dataset.compas);
      if (c >= 1 && marcas.at(-1)?.c !== c) marcas.push({ c, t: performance.now() });
      if (marcas.length === 4) listo(marcas[3].t - marcas[0].t);
    }).observe(e, { attributes: true, attributeFilter: ['data-compas'] });
  }));
  const esperado = (3 * 4 * 60000) / (88 * 1.2);
  expect(Math.abs(t - esperado)).toBeLessThan(200);
});

test('repite una sección en bucle', async ({ page }) => {
  await abrir(page, '#/tocar/volando-voy');
  await page.locator('#bucle').click();
  for (let i = 0; i < 12; i++) if (await page.locator('#rapido').isEnabled()) await page.locator('#rapido').click();
  await page.locator('#jugar').click();
  await expect.poll(() => compas(page), { timeout: 15000, intervals: [100] }).toBe(3);
  await expect.poll(() => compas(page), { timeout: 5000, intervals: [100] }).toBe(0);
  await page.locator('[data-tramo="1"]').click();
  await expect(page.locator('#tramo')).toHaveText('Estribillo');
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'sonando', { timeout: 4000 });
});

test('la canción llega al final y queda anotada', async ({ page }) => {
  await abrir(page, '#/tocar/anda-jaleo');
  for (let i = 0; i < 12; i++) if (await page.locator('#rapido').isEnabled()) await page.locator('#rapido').click();
  await page.locator('[data-tramo="6"]').click();
  await page.locator('[data-compas]').last().click();
  await page.locator('#jugar').click();
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'sonando', { timeout: 6000 });
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'parado', { timeout: 6000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('guitarra-progreso-v1')).canciones['anda-jaleo'].veces)).toBe(1);
});

test('opciones: cejilla, rasgueo y letra', async ({ page }) => {
  await abrir(page, '#/tocar/anda-jaleo');
  await page.locator('[data-tramo="1"]').click();
  await expect(page.locator('#letra')).toContainText('Yo me subí a un pino');
  await page.locator('#compases button').filter({ hasText: 'Fa' }).first().click();
  await expect(page.locator('#acorde')).toContainText('Fa fácil');
  await page.locator('summary').click();
  await page.getByLabel('Fa y Sim con cejilla de dedo').check();
  await expect(page.locator('#acorde')).not.toContainText('fácil');
  await abrir(page, '#/tocar/cuentame');
  await page.reload();
  await page.locator('summary').click();
  await page.locator('#ritmo').selectOption('rumba');
  await expect(page.locator('.g-golpe').first()).toBeVisible();
  await page.locator('#jugar').click();
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'sonando', { timeout: 8000 });
});

test('salir de la canción la para', async ({ page }) => {
  await abrir(page, '#/tocar/la-flaca');
  await page.locator('#jugar').click();
  await expect(page.locator('.tocar')).toHaveAttribute('data-estado', 'sonando', { timeout: 8000 });
  await page.getByRole('link', { name: 'Volver' }).click();
  await expect(page.locator('h1')).toHaveText('La flaca');
  await expect.poll(() => volumen(page), { timeout: 5000 }).toBeLessThan(0.002);
});

test('los ritmos se practican y cambian de velocidad', async ({ page }) => {
  await abrir(page, '#/ritmo/rumba');
  await page.getByRole('button', { name: 'Tocar' }).click();
  await expect(page.locator('.paso.ahora')).toHaveCount(1, { timeout: 8000 });
  await page.locator('input[type=range]').fill('150');
  await expect(page.locator('.tempo b')).toHaveText('150');
  await expect.poll(() => volumen(page)).toBeGreaterThan(0.01);
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(page.locator('.paso.ahora')).toHaveCount(0);
});

test('el progreso se guarda y la portada lo retoma', async ({ page }) => {
  await abrir(page, '#/leccion/diagramas');
  await page.getByRole('button', { name: 'Marcar como hecho' }).click();
  await page.reload();
  await expect(page.locator('#hecho')).toHaveText('Hecho');
  await page.evaluate(() => { location.hash = '#/'; });
  await expect(page.locator('.avance')).toContainText('1 de 9');
  await expect(page.locator('#seguir')).toContainText('Cómo leer un diagrama');
  await page.locator('#seguir').click();
  await expect(page.locator('h1')).toHaveText('Cómo leer un diagrama');
});

test('un minuto de cambios: cuenta, récord y gráfica', async ({ page }) => {
  await page.clock.install();
  await abrir(page, '#/cambios/mim/lam');
  for (const golpes of [3, 5]) {
    await page.locator('#contador').click();
    await page.clock.runFor(3500);
    for (let i = 0; i < golpes; i++) await page.locator('#contador').click();
    await expect(page.locator('#total')).toHaveText(String(golpes));
    await page.keyboard.press('Space');
    await expect(page.locator('#total')).toHaveText(String(golpes + 1));
    await page.clock.runFor(61000);
    await expect(page.locator('#n')).toHaveValue(String(golpes + 1));
    await page.locator('#guardar').click();
    await expect(page.locator('#resultado')).toContainText(`Nuevo récord: ${golpes + 1}`);
  }
  await expect(page.locator('.g-punto')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('#historial')).toContainText('Récord: 6');
});

test('el micrófono solo se pide en el afinador, y este acierta', async ({ page, context }) => {
  await context.grantPermissions(['microphone']);
  await abrir(page, './');
  for (const r of ['#/acordes', '#/ritmos', '#/canciones', '#/lecciones']) await page.evaluate((h) => { location.hash = h; }, r);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__micro)).toBe(0);
  await page.locator('#menu [data-seccion=afinador]').click();
  await expect.poll(() => page.evaluate(() => window.__micro)).toBe(1);
  await expect(page.locator('#nota')).toContainText('La', { timeout: 10000 });
  await expect(page.locator('#guia')).toHaveText('Está baja: tensa la clavija');
  await expect(page.locator('[data-c="1"]')).toHaveClass(/oida/);
});

test('sin localStorage la aplicación sigue funcionando', async ({ page }) => {
  await page.addInitScript(() => {
    for (const m of ['getItem', 'setItem', 'removeItem']) Storage.prototype[m] = () => { throw new Error('bloqueado'); };
  });
  await abrir(page, '#/leccion/guitarra');
  await page.getByRole('button', { name: 'Marcar como hecho' }).click();
  await expect(page.locator('#hecho')).toHaveText('Hecho');
});
