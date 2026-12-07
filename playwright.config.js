import { defineConfig, devices } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { escribirCuerda } from './tests/e2e/wav.js';

// El micrófono falso «oye» una quinta cuerda 20 centésimas baja.
const wav = join(tmpdir(), 'guitarra-quinta-cuerda.wav');
escribirCuerda(wav, 110 * 2 ** (-20 / 1200));

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 40_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:8123/',
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] },
  },
  projects: [
    { name: 'movil', use: { ...devices['Pixel 7'] } },
    { name: 'movil-pequeno', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } }, testMatch: /pantallas/ },
    { name: 'movil-horizontal', use: { ...devices['Pixel 7'], viewport: { width: 844, height: 390 } }, testMatch: /pantallas|biblioteca|original|punteos/ },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: { command: 'node scripts/servidor.js 8123', url: 'http://localhost:8123/', reuseExistingServer: !process.env.CI },
});
