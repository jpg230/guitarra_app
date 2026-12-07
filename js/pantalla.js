// Mantiene la pantalla encendida mientras suena el acompañamiento.
let bloqueo = null;
let querido = false;

async function pedir() {
  if (!querido || bloqueo || !('wakeLock' in navigator)) return;
  try {
    const b = await navigator.wakeLock.request('screen');
    if (!querido) { b.release(); return; }
    bloqueo = b;
    bloqueo.addEventListener('release', () => { bloqueo = null; });
  } catch { /* batería baja o navegador sin soporte */ }
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pedir(); });

export function mantenerEncendida(si) {
  querido = si;
  if (si) return pedir();
  bloqueo?.release().catch(() => {});
  bloqueo = null;
}
