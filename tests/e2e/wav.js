// Escribe un WAV con una cuerda que suena una y otra vez, para el micrófono falso.
import { writeFileSync } from 'node:fs';
import { cuerdaPulsada } from '../../js/sintesis.js';

export function escribirCuerda(ruta, hz, fs = 48000) {
  const nota = cuerdaPulsada(hz, fs, { duracion: 2.5 });
  const veces = 8, n = nota.length * veces;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(fs, 24); b.writeUInt32LE(fs * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(nota[i % nota.length] * 24000), 44 + i * 2);
  writeFileSync(ruta, b);
}
