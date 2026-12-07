// Genera los PNG del icono a partir de icons/icono.svg. Uso: npm run iconos
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const svg = await readFile('icons/icono.svg', 'utf8');
// En el icono «maskable» Android recorta los bordes: fondo completo y dibujo más pequeño.
const maskable = svg.replace('rx="112"', '').replace('rotate(42 256 256)', 'translate(256 256) scale(.74) translate(-256 -256) rotate(42 256 256)');

const navegador = await chromium.launch();
for (const [nombre, lado, dibujo] of [['icono-192', 192, svg], ['icono-512', 512, svg], ['icono-maskable-512', 512, maskable]]) {
  const p = await navegador.newPage({ viewport: { width: lado, height: lado } });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${dibujo}`);
  await p.screenshot({ path: `icons/${nombre}.png`, omitBackground: true });
  await p.close();
}
await navegador.close();
