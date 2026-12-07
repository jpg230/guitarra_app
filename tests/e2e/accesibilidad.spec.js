import AxeBuilder from '@axe-core/playwright';
import { test, expect, abrir, guardarCancion } from './comun.js';

const rutas = ['#/', '#/lecciones', '#/leccion/cadencia', '#/leccion/punteo', '#/acordes', '#/acorde/fa', '#/cejillas', '#/ritmos', '#/ritmo/rumba', '#/canciones', '#/cancion/anda-jaleo', '#/cancion/la-flaca', '#/tocar/anda-jaleo', '#/tocar/la-flaca',
  '#/original/la-flaca', '#/importar', '#/riffs', '#/riff/tarara', '#/cambios', '#/cambios/do/sol'];

// Los números de los dedos dentro de un diagrama no son el rótulo del botón que lo contiene.
const RUIDO = ['label-content-name-mismatch'];

for (const colorScheme of ['light', 'dark']) {
  test(`accesible con colores ${colorScheme}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'movil');
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const id = await guardarCancion(page);
    const fallos = [];
    for (const r of [...rutas, `#/cancionero/${id}`, `#/importar/${id}`, `#/tocar/${id}`, `#/original/${id}`, `#/riff/${id}/0`]) {
      await page.evaluate((h) => { location.hash = h; }, r);
      await page.waitForTimeout(250);
      const { violations } = await new AxeBuilder({ page }).disableRules(RUIDO).analyze();
      for (const v of violations) fallos.push(`${r} ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message || ''}`).join(' | ')}`);
    }
    expect(fallos).toEqual([]);
  });
}
