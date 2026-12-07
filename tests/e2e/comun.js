import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

export { expect };
export const datos = Object.fromEntries(['acordes', 'ritmos', 'lecciones', 'canciones'].map((n) => [n, JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url)))[n]]));

// Toda prueba falla si la página da algún error, y puede medir el sonido que sale.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errores = [];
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
    expect(errores, 'errores de consola').toEqual([]);
  },
});

export const volumen = (page) => page.evaluate(() => window.__volumen?.() ?? 0);
export async function abrir(page, ruta) {
  await page.goto(ruta);
  await page.waitForSelector('body[data-lista=si]');
}
