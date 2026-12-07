// Pegar una canción de un cancionero, revisar lo detectado y guardarla en la biblioteca.
import { icono, esc, cabecera, avisar } from '../ui.js';
import { interpretar, TIPOS } from '../importador.js';
import { nombreAcorde, estimarTono, claveAcorde } from '../armonia.js';
import { letraHTML } from './hoja.js';
import { nuevaId, limpiarFicha } from '../ficha.js';
import * as biblioteca from '../biblioteca.js';

const EJEMPLO = `Nana de prueba

Estribillo:
Lam              Mi
Duerme la guitarra
    Mi           Lam
en su funda de lana`;

export default function importar(cont, datos, id) {
  if (!id) return montar(cont, datos, null);
  let vivo = true, limpiar = null;
  cont.innerHTML = '<h1 class="oculto">Editar</h1><p class="cargando">Cargando…</p>';
  biblioteca.leer(id).then((f) => {
    if (!vivo) return;
    if (f?.tipo === 'propia') limpiar = montar(cont, datos, f);
    else cont.innerHTML = `${cabecera('No encuentro esa canción', { volver: '#/canciones' })}`;
  });
  return () => { vivo = false; limpiar?.(); };
}

function montar(cont, datos, ficha) {
  let tipos = { ...ficha?.tipos };
  let hoja = null, reloj = 0;
  // Campos que la persona ha tocado: lo detectado ya no los cambia.
  const tocados = new Set(ficha ? ['titulo', 'artista', 'bpm', 'cejilla', 'compas'] : []);
  const campo = (c, rotulo, extra) => `<label class="campo-alto">${rotulo}<input id="f-${c}" data-campo="${c}" ${extra} value="${ficha ? esc(ficha[c] ?? '') : ''}"></label>`;

  cont.innerHTML = cabecera(ficha ? 'Editar la canción' : 'Añadir una canción', { volver: ficha ? `#/cancionero/${ficha.id}` : '#/canciones' }) + `
    <form id="formulario" class="importar">
      <div class="importar-texto">
        <label class="campo-alto" for="texto">Letra con acordes, ChordPro o tablatura</label>
        ${navigator.clipboard?.readText ? `<button type="button" class="boton" id="pegar">${icono('editar')}Pegar lo copiado</button>` : ''}
        <textarea id="texto" rows="12" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" placeholder="${esc(EJEMPLO)}">${ficha ? esc(ficha.texto) : ''}</textarea>
        <p class="nota">Se guarda solo en este dispositivo. Copia la canción entera, con las líneas de acordes.</p>
      </div>
      <div id="resultado" hidden>
        <p class="detectado" id="detectado" role="status"></p>
        <div id="avisos"></div>
        <div class="importar-campos">
          ${campo('titulo', 'Título', 'type="text" maxlength="200" required')}
          ${campo('artista', 'Artista', 'type="text" maxlength="200"')}
          ${campo('tono', 'Tono', 'type="text" maxlength="20" placeholder="Se calcula"')}
          ${campo('bpm', 'Tempo (BPM)', 'type="number" min="30" max="260" inputmode="numeric"')}
          ${campo('cejilla', 'Cejilla (traste)', 'type="number" min="0" max="11" inputmode="numeric"')}
          <label class="campo-alto">Compás<select id="f-compas" data-campo="compas">${[[4, '4/4'], [3, '3/4'], [2, '2/4'], [6, '6/8']].map(([v, t]) => `<option value="${v}"${ficha?.compas === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        </div>
        <div class="botones"><button class="boton principal grande">${icono('guardar')}Guardar</button></div>
        <details class="opciones" id="corregir"><summary>${icono('editar')}Corregir línea a línea</summary>
          <p class="nota">Si una línea se ha entendido mal, di aquí qué es.</p><ol class="lineas" id="lineas"></ol>
        </details>
        <h2>Así se verá</h2>
        <div class="letra-hoja" id="vista"></div>
        <div class="botones"><button class="boton principal grande">${icono('guardar')}Guardar</button></div>
      </div>
    </form>`;
  const $ = (s) => cont.querySelector(s);
  const texto = $('#texto');

  function proponer(c, valor) {
    if (!tocados.has(c) && valor !== undefined && valor !== null) $(`#f-${c}`).value = valor;
  }

  function leer() {
    const t = texto.value;
    $('#resultado').hidden = !t.trim();
    if (!t.trim()) return;
    hoja = interpretar(t, tipos);
    const { meta, bloques, cambios, usos, avisos } = hoja;
    const tono = cambios.length ? estimarTono(cambios.map((c) => c.ac)) : null;
    proponer('titulo', meta.titulo || '');
    proponer('artista', meta.artista || '');
    proponer('tono', meta.tono || (tono ? nombreAcorde(tono, 'es') : ''));
    proponer('bpm', meta.bpm || 100);
    proponer('cejilla', meta.cejilla || 0);
    proponer('compas', meta.compas || 4);
    const n = (x, uno, varios) => (x ? `${x} ${x === 1 ? uno : varios}` : '');
    const partes = [n(usos.length, 'acorde', 'acordes'), n(bloques.filter((b) => b.tipo === 'seccion').length, 'sección', 'secciones'), n(bloques.filter((b) => b.tipo === 'tab').length, 'tablatura', 'tablaturas')].filter(Boolean);
    $('#detectado').textContent = partes.length ? `He encontrado ${partes.join(', ')}.` : '';
    $('#avisos').innerHTML = avisos.map((a) => `<p class="consejo">${esc(a)}</p>`).join('');
    $('#vista').innerHTML = letraHTML(bloques, (a) => (a.ac ? nombreAcorde(a.ac, ficha?.vista.notacion || 'es') : a.texto));
    $('#vista').querySelectorAll('button.ac').forEach((b) => { b.tabIndex = -1; });
    if ($('#corregir').open) pintarLineas();
  }

  function pintarLineas() {
    if (!hoja) return;
    $('#lineas').innerHTML = hoja.lineas.filter((l) => l.texto.trim()).map((l) => {
      const auto = TIPOS[l.tipo] || 'Orden';
      return `<li class="es-${l.tipo}"><code>${esc(l.texto)}</code><select data-linea="${l.n}" aria-label="Qué es esta línea: ${esc(l.texto.trim().slice(0, 40))}"><option value="">${tipos[l.n] ? 'Automático' : auto}</option>${Object.entries(TIPOS).filter(([k, v]) => tipos[l.n] || v !== auto).map(([k, v]) => `<option value="${k}"${tipos[l.n] === k ? ' selected' : ''}>${v}</option>`).join('')}</select></li>`;
    }).join('');
  }
  $('#corregir').ontoggle = () => { if ($('#corregir').open) pintarLineas(); };
  $('#lineas').onchange = (e) => {
    const s = e.target.closest('[data-linea]');
    if (!s) return;
    if (s.value) tipos[s.dataset.linea] = s.value;
    else delete tipos[s.dataset.linea];
    const n = s.dataset.linea;
    leer();
    cont.querySelector(`[data-linea="${n}"]`)?.focus();
  };

  texto.oninput = () => {
    tipos = {}; // las correcciones van por número de línea: al cambiar el texto dejan de valer
    clearTimeout(reloj);
    reloj = setTimeout(leer, 250);
  };
  cont.querySelectorAll('[data-campo]').forEach((i) => i.addEventListener('input', () => tocados.add(i.dataset.campo)));
  const pegar = $('#pegar');
  if (pegar) {
    pegar.onclick = async () => {
      try {
        const t = await navigator.clipboard.readText();
        if (!t.trim()) return avisar('No hay nada copiado.');
        texto.value = t;
        tipos = {};
        leer();
      } catch {
        avisar('El navegador no me deja leer lo copiado. Mantén pulsado el recuadro y elige Pegar.');
        texto.focus();
      }
    };
  }

  $('#formulario').onsubmit = async (e) => {
    e.preventDefault();
    clearTimeout(reloj);
    leer();
    if (!texto.value.trim()) return;
    const num = (c, def) => { const n = Number($(`#f-${c}`).value); return Number.isFinite(n) && $(`#f-${c}`).value !== '' ? n : def; };
    const nueva = limpiarFicha({
      ...ficha, id: ficha?.id || nuevaId(), tipo: 'propia', texto: texto.value, tipos,
      titulo: $('#f-titulo').value.trim() || 'Sin título', artista: $('#f-artista').value.trim(), tono: $('#f-tono').value.trim(),
      bpm: num('bpm', 100), cejilla: Math.round(num('cejilla', 0)), compas: num('compas', 4),
    });
    // Las marcas apuntan a los acordes por su orden: si el orden cambia, hay que revisarlas.
    if (ficha?.marcas.length) {
      const antes = interpretar(ficha.texto, ficha.tipos).cambios.map((c) => claveAcorde(c.ac)).join();
      const ahora = hoja.cambios.map((c) => claveAcorde(c.ac)).join();
      nueva.marcas = nueva.marcas.filter((m) => m.i < hoja.cambios.length);
      if (antes !== ahora) avisar('Han cambiado los acordes: repasa los tiempos marcados en «Con la original».', { ms: 7000 });
    }
    try {
      await biblioteca.guardar(nueva);
      location.hash = `#/cancionero/${nueva.id}`;
    } catch {
      avisar('No se ha podido guardar: puede que no quede espacio en el dispositivo.', { ms: 7000 });
    }
  };
  if (ficha) leer();
  return () => clearTimeout(reloj);
}
