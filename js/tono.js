// Detección de tono (método de McLeod: autocorrelación normalizada). Función pura.

export function detectarTono(datos, fs, { min = 65, max = 420, claridadMin = 0.88, rmsMin = 0.006 } = {}) {
  const n = datos.length;
  let e = 0;
  for (let i = 0; i < n; i++) e += datos[i] * datos[i];
  const rms = Math.sqrt(e / n);
  if (rms < rmsMin) return null;

  const lagMax = Math.min(Math.floor(fs / min), Math.floor(n / 2));
  const lagMin = Math.max(2, Math.floor(fs / max));
  const ventana = n - lagMax;
  const nsdf = new Float32Array(lagMax + 1);
  for (let lag = 0; lag <= lagMax; lag++) {
    let ac = 0, m = 0;
    for (let i = 0; i < ventana; i++) {
      const a = datos[i], b = datos[i + lag];
      ac += a * b;
      m += a * a + b * b;
    }
    nsdf[lag] = m > 0 ? (2 * ac) / m : 0;
  }

  // Máximo de cada lóbulo positivo; nos quedamos con el primero que se acerque al mejor.
  const picos = [];
  let i = 1;
  while (i < lagMax && nsdf[i] > 0) i++;
  while (i < lagMax) {
    while (i < lagMax && nsdf[i] <= 0) i++;
    let mejor = -1;
    while (i < lagMax && nsdf[i] > 0) {
      if (mejor < 0 || nsdf[i] > nsdf[mejor]) mejor = i;
      i++;
    }
    if (mejor >= lagMin && mejor < lagMax) picos.push(mejor);
  }
  if (!picos.length) return null;
  const tope = Math.max(...picos.map((p) => nsdf[p]));
  if (tope < claridadMin) return null;
  const p = picos.find((q) => nsdf[q] >= tope * 0.93);

  const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1];
  const div = a - 2 * b + c;
  const ajuste = div ? (a - c) / (2 * div) : 0;
  return { hz: fs / (p + ajuste), claridad: b, rms };
}
