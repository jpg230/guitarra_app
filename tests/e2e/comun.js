import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

export { expect };
export const datos = Object.fromEntries(['acordes', 'ritmos', 'lecciones', 'canciones', 'riffs'].map((n) => [n, JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url)))[n]]));

// Toda prueba falla si la página da algún error, y puede medir el sonido que sale.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errores = [];
    page.permitidos = []; // errores de consola que la propia prueba provoca
    page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push(String(e)));
    await page.addInitScript(() => {
      window.__micro = 0;
      window.__luz = 0;
      const gum = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
      if (gum) navigator.mediaDevices.getUserMedia = (c) => { window.__micro++; return gum(c); };
      if (navigator.wakeLock) {
        const r = navigator.wakeLock.request.bind(navigator.wakeLock);
        navigator.wakeLock.request = (t) => { window.__luz++; return r(t); };
      }
      // Escucha lo que llega a los altavoces.
      const conectar = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (destino, ...r) {
        if (destino instanceof AudioDestinationNode) {
          const an = this.context.createAnalyser();
          an.fftSize = 8192;
          conectar.call(this, an);
          const d = new Float32Array(an.fftSize);
          window.__volumen = () => { an.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length); };
        }
        return conectar.call(this, destino, ...r);
      };
    });
    await use(page);
    expect(errores.filter((e) => !page.permitidos.some((x) => x.test(e))), 'errores de consola').toEqual([]);
  },
});

// Solo letra inventada.
export const CANCION = `El gato astronauta
Los Inventados
Cejilla: 2

[Intro]
Lam Sol Fa Mi (x2)

e|-----0-----0---|-----0---3-1-0-|
B|---1---1-3---1-|---1---1-------|
G|-0-------------|-0-----------2-|
D|---------------|---------------|
A|-0h2-----------|-3-------------|
E|---------------|---------------|

ESTROFA 1
Lam                    Sol
El gato se fue a la luna en un cohete de cartón
Fa               Do           Mi7
y vuelve cada domingo con hambre de salmón

[Estribillo]
Fa      Sol      Mim7     Lam
Miau, miau, capitán del tejado
Rem       Si7      Mi
tráeme un queso del otro lado`;

/** Pega una canción en el importador y la guarda. Devuelve su id. */
export async function guardarCancion(page, texto = CANCION) {
  await abrir(page, '#/importar');
  await page.locator('#texto').fill(texto);
  await page.locator('#f-titulo').waitFor();
  await expect(page.locator('#detectado')).toContainText('acordes');
  await page.getByRole('button', { name: 'Guardar' }).first().click();
  await page.waitForURL(/#\/cancionero\//);
  return page.url().split('/').pop();
}

export const volumen = (page) => page.evaluate(() => window.__volumen?.() ?? 0);
export async function abrir(page, ruta) {
  await page.goto(ruta);
  await page.waitForSelector('body[data-lista=si]');
}
