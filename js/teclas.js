// Teclado y pedal Bluetooth de pasar páginas, para manejar la aplicación con la guitarra en las piernas.

const ACCIONES = {
  ' ': 'alternar', Enter: 'alternar', MediaPlayPause: 'alternar',
  ArrowRight: 'siguiente', ArrowDown: 'siguiente', PageDown: 'siguiente', MediaTrackNext: 'siguiente',
  ArrowLeft: 'anterior', ArrowUp: 'anterior', PageUp: 'anterior', MediaTrackPrevious: 'anterior',
  '+': 'mas', '-': 'menos',
};

/**
 * @param acciones { alternar, siguiente, anterior, mas, menos }
 * @returns función para dejar de escuchar
 */
export function escucharTeclas(acciones) {
  const alPulsar = (e) => {
    const accion = ACCIONES[e.key];
    if (!accion || !acciones[accion] || e.ctrlKey || e.altKey || e.metaKey) return;
    const el = e.target;
    if (document.querySelector('dialog[open]')) return;
    if (el.closest?.('input:not([type=checkbox]):not([type=radio]), select, textarea, [contenteditable]')) return;
    // Intro sigue pulsando el botón o enlace enfocado; el espacio siempre manda en la música.
    if (e.key === 'Enter' && el.closest?.('button, a, summary, input')) return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) acciones[accion](e);
  };
  document.addEventListener('keydown', alPulsar);
  document.addEventListener('keyup', alPulsar);
  return () => {
    document.removeEventListener('keydown', alPulsar);
    document.removeEventListener('keyup', alPulsar);
  };
}
