// Cómo pasar de un acorde a otro: qué dedo se queda, cuáles se mueven y en qué orden. Funciones puras.

const DEDOS = [null, 'índice', 'corazón', 'anular', 'meñique'];

function dondeEsta(acorde, dedo) {
  const cuerdas = acorde.dedos.map((d, i) => (d === dedo && acorde.trastes[i] > 0 ? i : -1)).filter((i) => i >= 0);
  return cuerdas.length ? { traste: acorde.trastes[cuerdas[0]], desde: cuerdas[0], hasta: cuerdas.at(-1) } : null;
}

const igual = (a, b) => a.traste === b.traste && a.desde === b.desde && a.hasta === b.hasta;
const sitio = (s) => (s.desde === s.hasta ? `${6 - s.desde}.ª cuerda, traste ${s.traste}` : `cejilla de la ${6 - s.desde}.ª a la ${6 - s.hasta}.ª en el traste ${s.traste}`);

function enumerar(l) {
  return l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`;
}
const losDedos = (l) => enumerar(l.map((x) => `el ${DEDOS[x.dedo]}`));

/**
 * @returns { dedos: [{ dedo, accion, de, a, orden }], pasos: [texto] }
 * accion: fijo | desliza | mueve | coloca | levanta
 */
export function transicion(a, b) {
  const dedos = [];
  for (let dedo = 1; dedo <= 4; dedo++) {
    const de = dondeEsta(a, dedo), hasta = dondeEsta(b, dedo);
    if (!de && !hasta) continue;
    let accion = 'mueve';
    if (!hasta) accion = 'levanta';
    else if (!de) accion = 'coloca';
    else if (igual(de, hasta)) accion = 'fijo';
    else if (de.desde === hasta.desde && de.hasta === hasta.hasta) accion = 'desliza';
    dedos.push({ dedo, accion, de, a: hasta });
  }
  const que = (acc) => dedos.filter((x) => x.accion === acc);

  // Dedos que viajan con la misma forma: se mueven juntos, sin deshacerla.
  const mueven = que('mueve');
  const grupos = new Map();
  for (const x of mueven) {
    const k = `${x.a.traste - x.de.traste}/${x.a.desde - x.de.desde}/${x.a.hasta - x.de.hasta}`;
    grupos.set(k, [...(grupos.get(k) || []), x]);
  }
  const bloque = [...grupos.values()].filter((g) => g.length > 1).sort((x, y) => y.length - x.length)[0] || [];
  bloque.forEach((x) => { x.bloque = true; });

  // Al colocar: primero la cejilla, luego el bloque y después del bajo hacia las cuerdas finas.
  const sueltos = [...mueven.filter((x) => !x.bloque), ...que('coloca')].sort((x, y) => (y.a.hasta - y.a.desde) - (x.a.hasta - x.a.desde) || x.a.desde - y.a.desde);
  const cejilla = sueltos.filter((x) => x.a.hasta > x.a.desde);
  const resto = sueltos.filter((x) => x.a.hasta === x.a.desde);
  let n = 0;
  que('fijo').forEach((x) => { x.orden = 0; });
  que('levanta').forEach((x) => { x.orden = 0; });
  if (que('desliza').length) { n++; que('desliza').forEach((x) => { x.orden = n; }); }
  for (const x of cejilla) x.orden = ++n;
  if (bloque.length) { n++; bloque.forEach((x) => { x.orden = n; }); }
  for (const x of resto) x.orden = ++n;

  const pasos = [];
  const fijos = que('fijo'), levantan = que('levanta');
  if (!dedos.some((x) => x.accion !== 'fijo')) return { dedos, pasos: ['La mano no se mueve: cambia solo qué cuerdas tocas.'] };
  if (fijos.length) pasos.push(`No levantes ${losDedos(fijos)}: ${fijos.length > 1 ? 'se quedan donde están' : `se queda en la ${sitio(fijos[0].a)}`}.`);
  else if (!que('desliza').length && !bloque.length) pasos.push('No hay ningún dedo guía: levanta la mano lo justo y ve directo a la forma nueva.');
  if (levantan.length) pasos.push(`Levanta ${losDedos(levantan)}.`);
  for (const x of que('desliza')) pasos.push(`Desliza el ${DEDOS[x.dedo]} sin despegarlo hasta la ${sitio(x.a)}.`);
  const colocar = (x) => pasos.push(`${x.accion === 'mueve' ? 'Lleva' : 'Coloca'} el ${DEDOS[x.dedo]}: ${sitio(x.a)}.`);
  cejilla.forEach(colocar);
  if (bloque.length) pasos.push(`Mueve a la vez ${losDedos(bloque)}, sin deshacer la forma: ${enumerar(bloque.map((x) => `${DEDOS[x.dedo]} a la ${sitio(x.a)}`))}.`);
  resto.forEach(colocar);
  if (!a.trastes.some((t) => t > 0)) pasos.shift();
  return { dedos, pasos };
}
