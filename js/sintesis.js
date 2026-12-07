// Cuerda pulsada con el algoritmo de Karplus-Strong. Función pura: devuelve muestras.

function azar(semilla) {
  let s = semilla >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param hz frecuencia de la nota
 * @param fs muestras por segundo
 * @param o  duracion (s), caida (s hasta -60 dB), brillo 0..1, pua 0..0.5 (punto de ataque)
 */
export function cuerdaPulsada(hz, fs, { duracion = 2.6, caida = 4, brillo = 0.55, pua = 0.18, semilla = 7 } = {}) {
  const total = Math.floor(fs * duracion);
  const y = new Float32Array(total);

  // El filtro del bucle promedia dos muestras (retardo s) y un pasa-todo afina la fracción.
  const s = 0.5 - 0.3 * brillo;
  const periodo = fs / hz - s;
  let L = Math.floor(periodo);
  let frac = periodo - L;
  if (frac < 0.2) { L -= 1; frac += 1; }
  const c = (1 - frac) / (1 + frac);
  const rho = 10 ** (-3 / (hz * caida));

  // Excitación: ruido suavizado, con el peine del punto donde ataca la púa.
  const r = azar(semilla + Math.round(hz * 10));
  const ruido = new Float32Array(L);
  let previo = 0;
  for (let i = 0; i < L; i++) {
    previo = previo * (1 - brillo) * 0.8 + (r() * 2 - 1) * (0.2 + 0.8 * brillo);
    ruido[i] = previo;
  }
  const d = Math.max(1, Math.round(L * pua));
  const linea = new Float32Array(L);
  let media = 0;
  for (let i = 0; i < L; i++) {
    linea[i] = ruido[i] - 0.8 * ruido[(i - d + L) % L];
    media += linea[i] / L;
  }
  for (let i = 0; i < L; i++) linea[i] -= media;

  let pos = 0, antes = 0, apX = 0, apY = 0, pico = 1e-6;
  for (let n = 0; n < total; n++) {
    const x = linea[pos];
    y[n] = x;
    const a = Math.abs(x);
    if (a > pico) pico = a;
    const filtrado = rho * ((1 - s) * x + s * antes);
    antes = x;
    const salida = c * filtrado + apX - c * apY;
    apX = filtrado;
    apY = salida;
    linea[pos] = salida;
    pos = pos + 1 === L ? 0 : pos + 1;
  }

  const k = 0.85 / pico;
  const ataque = Math.min(64, total);
  const cola = Math.floor(total * 0.15);
  for (let n = 0; n < total; n++) {
    let g = k;
    if (n < ataque) g *= n / ataque;
    if (n > total - cola) g *= (total - n) / cola;
    y[n] *= g;
  }
  return y;
}
