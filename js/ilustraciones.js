// Dibujos en SVG: el rosetón de la portada y las ilustraciones de las lecciones.
import { diagrama } from './diagrama.js';
import { leyendaDedos } from './ui.js';

// La roseta que rodea la boca de una guitarra española: mosaico en anillos y seis cuerdas.
export function roseton() {
  const anillo = (r, n, ancho, clase) => {
    const medio = ((Math.PI * r) / n).toFixed(3);
    return `<circle class="${clase}" cx="150" cy="150" r="${r}" fill="none" stroke-width="${ancho}" stroke-dasharray="${medio} ${medio}"/>`;
  };
  const rombos = Array.from({ length: 36 }, (_, i) => `<path class="r-c" d="M150 25l6 9-6 9-6-9z" transform="rotate(${i * 10} 150 150)"/>`).join('');
  const cuerdas = Array.from({ length: 6 }, (_, i) => `<line class="r-cuerda" x1="${105 + i * 18}" x2="${105 + i * 18}" y1="-60" y2="360" stroke-width="${(2.6 - i * 0.3).toFixed(1)}"/>`).join('');
  return `<svg class="roseton" viewBox="0 0 300 300" aria-hidden="true">
    <circle class="r-fondo" cx="150" cy="150" r="140"/>
    ${anillo(133, 72, 5, 'r-a')}${rombos}${anillo(101, 60, 5, 'r-b')}
    <circle class="r-boca" cx="150" cy="150" r="94"/>${cuerdas}</svg>`;
}

export function ilustracion(cual) {
  if (cual === 'guitarra') return guitarra();
  if (cual === 'mano') return mano();
  if (cual === 'diagrama') return explicacion();
  return '';
}

function guitarra() {
  // Cada rótulo une un punto del dibujo con su nombre, arriba o abajo.
  const rotulo = (x, y, xt, yt, texto) => `<line class="i-guia" x1="${x}" y1="${y}" x2="${xt}" y2="${yt < y ? yt + 9 : yt - 30}"/><text class="i-texto" x="${xt}" y="${yt}" text-anchor="middle">${texto}</text>`;
  const clavijas = [0, 1, 2].map((i) => `<rect class="i-clavija" x="${38 + i * 24}" y="84" width="9" height="13" rx="3"/><rect class="i-clavija" x="${38 + i * 24}" y="163" width="9" height="13" rx="3"/>`).join('');
  const trastes = Array.from({ length: 12 }, (_, i) => 120 + 480 * (1 - 2 ** (-(i + 1) / 12)))
    .map((x) => `<line class="i-traste" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="110" y2="150"/>`).join('');
  const cuerdas = [0, 1, 2, 3, 4, 5].map((i) => `<line class="i-cuerda" x1="60" x2="602" y1="${115 + i * 6}" y2="${115 + i * 6}" stroke-width="${(2 - i * 0.22).toFixed(2)}"/>`).join('');
  return `<figure class="ilustracion"><svg viewBox="0 0 720 275" role="img" aria-label="Partes de la guitarra: clavijas, cejuela, trastes, mástil, boca y puente">
    <path class="i-caja" d="M372 130 C372 72 412 58 450 62 C486 66 500 84 532 70 C580 34 690 40 690 130 C690 220 580 226 532 190 C500 176 486 194 450 198 C412 202 372 188 372 130Z"/>
    <circle class="i-mosaico" cx="472" cy="130" r="38"/><circle class="i-boca" cx="472" cy="130" r="30"/>
    <path class="i-pala" d="M120 110 L26 96 L26 164 L120 150Z"/>${clavijas}
    <rect class="i-mastil" x="120" y="109" width="324" height="42"/>${trastes}
    <rect class="i-cejuela" x="116" y="108" width="6" height="44"/>
    <rect class="i-puente" x="594" y="98" width="18" height="64" rx="3"/>${cuerdas}
    ${rotulo(66, 84, 66, 40, 'Clavijas')}${rotulo(119, 152, 119, 240, 'Cejuela')}${rotulo(215, 109, 215, 40, 'Trastes')}${rotulo(290, 152, 290, 240, 'Mástil')}${rotulo(472, 100, 472, 30, 'Boca')}${rotulo(603, 162, 603, 268, 'Puente')}
  </svg></figure>`;
}

// Palma de la mano izquierda: el pulgar queda a la izquierda de quien mira.
function mano() {
  const dedo = (n, x, y, alto, giro) => `<g transform="rotate(${giro} ${x} 230)"><rect class="i-piel" x="${x - 18}" y="${y}" width="36" height="${alto}" rx="18"/><circle class="d-punto dedo-${n}" cx="${x}" cy="${y + 20}" r="14"/><text class="d-num" x="${x}" y="${y + 26}">${n}</text></g>`;
  return `<figure class="ilustracion"><svg viewBox="0 0 300 310" style="max-width:250px" role="img" aria-label="Palma de la mano izquierda con los dedos numerados: 1 índice, 2 corazón, 3 anular y 4 meñique">
    <g transform="rotate(-44 104 236)"><rect class="i-piel" x="84" y="108" width="40" height="140" rx="20"/></g>
    ${dedo(1, 118, 52, 170, -8)}${dedo(2, 154, 30, 190, -1)}${dedo(3, 190, 46, 175, 6)}${dedo(4, 224, 86, 140, 14)}
    <path class="i-piel" d="M100 190 Q98 168 116 166 H226 Q246 166 244 188 L234 256 Q224 300 168 300 Q120 300 108 260Z"/>
  </svg>${leyendaDedos()}<figcaption>Tu mano izquierda, vista por la palma.</figcaption></figure>`;
}

function explicacion() {
  const ejemplo = { nombre: 'Lam', trastes: [-1, 0, 2, 2, 1, 0], dedos: [0, 0, 2, 3, 1, 0] };
  return `<figure class="ilustracion explicacion"><div>${diagrama(ejemplo)}</div>
    <ul><li><b>X</b> Esa cuerda no se toca.</li><li><b>O</b> Esa cuerda suena al aire, sin pisar.</li><li><b>1, 2, 3, 4</b> Dónde va cada dedo.</li><li><b>La barra ancha de arriba</b> es la cejuela: ahí empieza el mástil.</li><li><b>Un número a la izquierda</b> indica que el dibujo empieza en ese traste.</li><li><b>Una barra de color</b> es una cejilla: el mismo dedo pisa varias cuerdas.</li></ul></figure>`;
}
