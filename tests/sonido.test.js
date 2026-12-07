// La cuerda sintetizada está afinada y el afinador reconoce cada cuerda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cuerdaPulsada } from '../js/sintesis.js';
import { detectarTono } from '../js/tono.js';
import { AFINACION, frecuencia, midiDe } from '../js/musica.js';

const cents = (hz, ref) => Math.abs(midiDe(hz) - midiDe(ref)) * 100;

for (const fs of [44100, 48000]) {
  for (let midi = 40; midi <= 76; midi++) {
    test(`nota ${midi} a ${fs} Hz`, () => {
      const hz = frecuencia(midi);
      const y = cuerdaPulsada(hz, fs, { duracion: 1.5 });
      assert.ok(y.every((v) => Number.isFinite(v) && Math.abs(v) <= 1));
      const r = detectarTono(y.slice(8000, 8000 + 8192), fs, { max: 900 });
      assert.ok(r, 'se detecta');
      assert.ok(cents(r.hz, hz) < 6, `desvío de ${cents(r.hz, hz).toFixed(1)} cents`);
    });
  }
}

test('el afinador mide cuerdas desafinadas con ruido de fondo', () => {
  for (const m of AFINACION) {
    for (const d of [-40, -12, 0, 12, 40]) {
      const hz = frecuencia(m + d / 100);
      const y = Float32Array.from({ length: 4096 }, (_, i) => {
        const w = (2 * Math.PI * hz * i) / 48000;
        return 0.06 * (Math.sin(w) + 0.9 * Math.sin(2 * w + 1) + 0.5 * Math.sin(3 * w + 2)) + (Math.random() - 0.5) * 0.01;
      });
      const r = detectarTono(y, 48000);
      assert.ok(r, `cuerda ${m} ${d}`);
      assert.ok(cents(r.hz, hz) < 3, `cuerda ${m} ${d}: ${cents(r.hz, hz)}`);
    }
  }
});

test('el afinador no inventa notas con silencio o ruido', () => {
  assert.equal(detectarTono(new Float32Array(4096), 48000), null);
  for (let k = 0; k < 10; k++) assert.equal(detectarTono(Float32Array.from({ length: 4096 }, () => Math.random() - 0.5), 48000), null);
});
