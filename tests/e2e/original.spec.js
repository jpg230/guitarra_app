// Tocar con la canción original: YouTube (simulado) y archivo propio (sintético).
import { test, expect, abrir, guardarCancion, volumen } from './comun.js';
import { falsoYouTube, wavFalso } from './falsos.js';

const marcasGuardadas = (page, id) => page.evaluate(async (x) => (await (await import('/js/biblioteca.js')).leer(x)).marcas, id);
const t = (page) => page.evaluate(() => window.__yt.getCurrentTime());

async function conVideo(page, video = 'abcdefghijk') {
  await falsoYouTube(page);
  const id = await guardarCancion(page);
  await page.getByRole('link', { name: 'Con la original' }).click();
  await page.locator('#enlace').fill('esto no es');
  await page.getByRole('button', { name: 'Usar este vídeo' }).click();
  await expect(page.locator('#mal')).toContainText('no parece un enlace');
  await page.locator('#enlace').fill(`https://youtu.be/${video}?si=x`);
  await page.getByRole('button', { name: 'Usar este vídeo' }).click();
  return id;
}
async function ponerMarcas(page, id, marcas) {
  await page.evaluate(async ([x, m]) => { const b = await import('/js/biblioteca.js'); await b.guardar({ ...await b.leer(x), marcas: m }); }, [id, marcas]);
  await page.reload();
  await expect(page.locator('#jugar')).toBeEnabled();
}

test('vídeo: marcar tiempos tocando la pantalla, con espacio y con pedal', async ({ page }) => {
  const id = await conVideo(page);
  await expect(page.locator('#jugar')).toBeEnabled();
  await expect(page.locator('#marcar strong')).toHaveText('Lam');
  await page.locator('#marcar').click();
  await expect(page.locator('#marcar small')).toContainText('justo cuando entre');
  await page.waitForTimeout(400);
  await page.locator('#marcar').click();
  await expect(page.locator('#marcar strong')).toHaveText('Sol');
  await page.waitForTimeout(400);
  await page.keyboard.press('Space');
  await expect(page.locator('#marcar strong')).toHaveText('Fa');
  await page.waitForTimeout(400);
  await page.keyboard.press('PageDown');
  await expect(page.locator('#marcar strong')).toHaveText('Mi');
  await page.keyboard.press('PageUp');
  await expect(page.locator('#marcar strong')).toHaveText('Fa');
  // Saltarse acordes tocando en la hoja el que va a sonar.
  await page.locator('#hoja .ac').nth(4).click();
  await expect(page.locator('#marcar strong')).toHaveText('Lam');
  await page.waitForTimeout(300);
  await page.locator('#marcar').click();
  await page.waitForTimeout(500);
  const m = await marcasGuardadas(page, id);
  expect(m.map((x) => x.i)).toEqual([0, 1, 4]);
  expect(m[0].t).toBeGreaterThan(0.2);
  expect(m[1].t).toBeGreaterThan(m[0].t);
  expect(await page.evaluate(() => window.__luz)).toBeGreaterThan(0);
});

test('vídeo: sigue los acordes a cualquier velocidad', async ({ page }) => {
  const id = await conVideo(page);
  await ponerMarcas(page, id, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((x, i) => ({ t: x, i })));
  await expect(page.locator('#vel option')).toHaveText(['25 %', '50 %', '75 %', '100 %', '125 %']);
  for (const v of ['0.5', '1']) {
    await page.locator('#vel').selectOption(v);
    await page.evaluate(() => window.__yt.seekTo(0));
    if (v === '0.5') await page.locator('#jugar').click();
    for (const [acorde, sig, desde] of [['Lam', 'Sol', 1], ['Sol', 'Fa', 2], ['Fa', 'Mi', 3]]) {
      await expect(page.locator('#zona .acorde-ahora')).toHaveText(acorde, { timeout: 6000 });
      await expect(page.locator('#zona .acorde-despues')).toHaveText(sig);
      await expect(page.locator('#hoja .sil.ahora')).toHaveText(new RegExp(acorde));
      const ahora = await t(page);
      expect(ahora).toBeGreaterThanOrEqual(desde - 0.1);
      expect(ahora).toBeLessThan(desde + 1.1);
    }
  }
  // Secciones: la estrofa empieza en el quinto acorde.
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#zona .tramo-nombre')).toHaveText('Estrofa 1');
  expect(await t(page)).toBeGreaterThanOrEqual(5);
  await page.keyboard.press('Space');
  await expect(page.locator('#jugar')).toHaveAttribute('aria-label', 'Tocar');
  await page.locator('#secciones button').first().click();
  expect(await t(page)).toBe(1);
});

test('vídeo: bucle A-B y de sección', async ({ page }) => {
  const id = await conVideo(page);
  await ponerMarcas(page, id, [0, 1, 2, 3, 4, 5].map((x, i) => ({ t: x, i })));
  await page.evaluate(() => window.__yt.seekTo(2));
  await page.locator('#a').click();
  await page.evaluate(() => window.__yt.seekTo(3));
  await page.locator('#b').click();
  await page.evaluate(() => window.__yt.seekTo(2));
  await page.locator('#jugar').click();
  for (let n = 0; n < 25; n++) {
    await page.waitForTimeout(100);
    const x = await t(page);
    expect(x).toBeGreaterThan(1.5);
    expect(x).toBeLessThan(3.6);
  }
  await page.locator('#sin-bucle').click();
  await expect.poll(() => t(page), { timeout: 4000 }).toBeGreaterThan(3.7);
  await page.locator('#seccion').click();
  await expect(page.locator('#aviso')).toContainText('Se repite «');
});

test('vídeo: corregir marcas', async ({ page }) => {
  const id = await conVideo(page);
  await ponerMarcas(page, id, [1, 2, 3].map((x, i) => ({ t: x, i })));
  await page.getByRole('button', { name: 'Corregir', exact: true }).click();
  const fila = (n) => page.locator(`#marcas [data-n="${n}"]`);
  await fila(1).getByRole('button', { name: 'Retrasar una décima' }).click();
  await fila(1).getByRole('button', { name: 'Retrasar una décima' }).click();
  await fila(1).getByRole('button', { name: 'Acorde siguiente de la hoja' }).click();
  await fila(2).getByRole('button', { name: 'Quitar esta marca' }).click();
  await page.getByRole('button', { name: '+0,1 s' }).click();
  await page.waitForTimeout(600);
  expect(await marcasGuardadas(page, id)).toEqual([{ t: 1.1, i: 0 }, { t: 2.3, i: 2 }]);
});

test('vídeo que no se deja incrustar: aviso claro y otra oportunidad', async ({ page }) => {
  await conVideo(page, 'noincrustab');
  await expect(page.locator('#fallo')).toContainText('no deja ver este vídeo');
  await expect(page.getByRole('link', { name: 'Abrirlo en YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=noincrustab');
  await page.getByRole('button', { name: 'Probar con otra grabación' }).click();
  await page.locator('#enlace').fill('https://youtu.be/abcdefghijk');
  await page.getByRole('button', { name: 'Usar este vídeo' }).click();
  await expect(page.locator('#jugar')).toBeEnabled();
  await expect(page.locator('#fallo')).toBeHidden();
});

test('canción incluida con vídeo, y acompañamiento siguiendo las marcas', async ({ page }) => {
  await falsoYouTube(page);
  await abrir(page, '#/cancion/la-flaca');
  await page.locator('#original').click();
  await page.locator('#enlace').fill('https://www.youtube.com/watch?v=abcdefghijk');
  await page.getByRole('button', { name: 'Usar este vídeo' }).click();
  await expect(page.locator('#hoja .hoja-compases')).not.toHaveCount(0);
  await ponerMarcas(page, 'la-flaca', [0.5, 2.5, 4.5, 8, 10].map((x, i) => ({ t: x, i })));
  await page.locator('.opciones summary').click();
  await page.locator('#sintetizado').check();
  await page.locator('#jugar').click();
  await expect.poll(() => volumen(page), { timeout: 8000 }).toBeGreaterThan(0.01);
  await expect(page.locator('#zona .acorde-ahora')).toHaveText('Lam');
  await expect(page.locator('#zona .acorde-ahora')).toHaveText('Mi7', { timeout: 10000 });
  expect(await page.evaluate(() => window.__yt.cuando)).toBe(null);
  await page.locator('#jugar').click();
  await page.locator('#sintetizado').uncheck();
  await page.locator('#jugar').click();
  expect(await page.evaluate(() => window.__yt.cuando)).not.toBe(null);
});

test('archivo propio: suena, se ve la onda, cambia de velocidad, hace bucle y baja la voz', async ({ page }) => {
  const id = await guardarCancion(page);
  await page.getByRole('link', { name: 'Con la original' }).click();
  await page.locator('#archivo').setInputFiles(wavFalso());
  await expect(page.locator('.tocar-cab p')).toHaveText('mi cancion.wav');
  await expect(page.locator('#dur')).toHaveText('0:12');
  await expect.poll(() => page.locator('#onda').evaluate((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v))).toBe(true);
  await page.evaluate(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__audio = this; return play.call(this); };
  });
  await page.locator('#vel').selectOption('0.5');
  await page.locator('#jugar').click();
  await expect.poll(() => page.evaluate(() => window.__audio.currentTime)).toBeGreaterThan(0.2);
  expect(await page.evaluate(() => [window.__audio.playbackRate, window.__audio.preservesPitch])).toEqual([0.5, true]);
  // Elegir un fragmento arrastrando sobre la onda.
  await page.locator('#onda').scrollIntoViewIfNeeded();
  const c = await page.locator('#onda').boundingBox();
  await page.mouse.move(c.x + c.width * 0.5, c.y + 40);
  await page.mouse.down();
  await page.mouse.move(c.x + c.width * 0.6, c.y + 40, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('#a b')).toHaveText('0:06');
  await page.locator('#vel').selectOption('1');
  for (let n = 0; n < 20; n++) {
    await page.waitForTimeout(100);
    const x = await page.evaluate(() => window.__audio.currentTime);
    expect(x).toBeGreaterThan(5.5);
    expect(x).toBeLessThan(7.8);
  }
  // La voz (igual en los dos lados) casi desaparece y la guitarra se queda.
  await page.locator('.opciones summary').click();
  await page.locator('#voz').check();
  await expect(page.locator('#nota-voz')).toContainText('Quita lo que suena igual');
  await page.waitForTimeout(600);
  const sin = await volumen(page);
  await page.locator('#voz').uncheck();
  await page.waitForTimeout(600);
  expect(sin).toBeGreaterThan(0.02);
  expect(await page.evaluate(() => window.__audio.paused)).toBe(false);
  // Al volver a entrar sigue guardado.
  await page.reload();
  await expect(page.locator('#dur')).toHaveText('0:12');
  expect(id).toBeTruthy();
});

test('archivo que no es audio: aviso', async ({ page }) => {
  await guardarCancion(page);
  await page.getByRole('link', { name: 'Con la original' }).click();
  await page.locator('#archivo').setInputFiles({ name: 'malo.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('no soy audio') });
  await expect(page.locator('#fallo')).toContainText('no entiende su formato');
});

test('salir de la pantalla para la grabación', async ({ page }) => {
  await conVideo(page);
  await expect(page.locator('#jugar')).toBeEnabled();
  await page.locator('#jugar').click();
  await page.getByRole('link', { name: 'Volver' }).click();
  await expect(page.locator('#letra')).toBeVisible();
  expect(await page.evaluate(() => window.__yt.destruido)).toBe(true);
});
