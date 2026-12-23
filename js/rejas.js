/* Civil A3D — iconos de catálogo de las rejas: barras, rieles y postes con volumen (sombra en un lado).
   Se dibujan en un cuadro de 40 × 30 (zona útil x 6–34, y 5–25), igual que el resto de iconos del catálogo. */
(function (HP) {
  'use strict';
  const DK = '#3d4447', HL = '#9aa5a9', SH = '#252d30';
  const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c || DK}"/>`;
  // barra vertical con cara iluminada a la izquierda y sombra a la derecha
  const vbar = (x, y0, y1, w) => r(x, y0, w, y1 - y0) + r(x, y0, w * .3, y1 - y0, HL) + r(x + w * .7, y0, w * .3, y1 - y0, SH);
  // riel horizontal
  const hrail = (y, x0, x1, h) => r(x0, y, x1 - x0, h) + r(x0, y, x1 - x0, h * .35, HL);
  const post = (x, y0, y1, w) => vbar(x, y0, y1, w || 1.8);
  const bars = (xs, y0, y1, w) => xs.map(x => vbar(x, y0, y1, w || 1.1)).join('');
  const sp = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(+v.toFixed(2)); return o; };
  const svg = s => `<g>${s}</g>`;

  const ICO = {
    // ventana: dos rieles y barras entre ellos, sin marco
    ventana: () => svg(hrail(7, 6, 34, 1.1) + hrail(21.9, 6, 34, 1.1) + bars(sp(9, 31, 4), 7, 23, 1.0)),
    // puerta: marco grueso, rieles y barras en toda la hoja
    puerta: () => svg(post(6, 5, 25, 1.6) + post(32.4, 5, 25, 1.6) + hrail(5, 6, 34, 1.1) + hrail(23.9, 6, 34, 1.1) + hrail(14.5, 6, 34, .9) + bars(sp(9.5, 30.5, 3.5), 5, 25, 0.9)),
    // portón: marco, travesaños cada 4 y barras cada 5
    porton: () => svg(post(6, 5, 25, 2) + post(32, 5, 25, 2) + hrail(5, 6, 34, 1.5) + hrail(23.5, 6, 34, 1.5) + [9, 13, 17, 21].map(y => hrail(y, 6, 34, .8)).join('') + bars(sp(11, 29, 5), 5, 25, 0.9)),
    // cerramiento (fachada): postes gruesos y muchos travesaños finos
    cerramiento: () => svg(sp(6, 34, 14).map(x => post(x, 5, 25, 1.8)).join('') + sp(5.5, 24.5, 2.4).map(y => hrail(y, 6, 34, .6)).join('')),
    // lanzas: barras con punta triangular
    lanzas: () => svg(hrail(22, 6, 34, 1.1) + sp(8, 32, 4).map(x => vbar(x, 12, 22, 1) + `<path d="M${x - .6} 12L${x + .5} 6.5L${x + 1.6} 12Z" fill="${DK}"/>`).join('')),
    // malla cuadrada: barras en ambas direcciones
    cuadricula: () => svg(sp(6, 34, 4).map(x => r(x, 5, .6, 20)).join('') + sp(5, 25, 4).map(y => r(6, y, 28, .6)).join('') + post(6, 5, 25, 1.4) + post(32.6, 5, 25, 1.4)),
    // rombos: diagonales cruzadas dentro de un marco
    rombos: () => svg(`<path d="M6 25L14 5M14 25L22 5M22 25L30 5M30 25L34 14" stroke="${DK}" stroke-width="1.1" fill="none"/><path d="M6 5L14 25M14 5L22 25M22 5L30 25M30 5L34 14" stroke="${DK}" stroke-width="1.1" fill="none"/>` + hrail(4.5, 6, 34, 1.1) + hrail(24.5, 6, 34, 1.1)),
    // arco: barras con cabeza en arco y aro superior
    arco: () => svg(`<path d="M6 25V13Q20 1 34 13V25" stroke="${DK}" stroke-width="1.5" fill="none"/>` + sp(10, 30, 4).map(x => vbar(x, 14 - 4 * Math.sin(Math.PI * (x - 6) / 28), 25, 0.9)).join('')),
    // persiana: lamas horizontales y cajón superior
    persiana: () => svg(r(6, 5, 28, 3.5, '#8a9598') + r(6, 5, 28, .8, HL) + sp(9, 24, 2.2).map(y => r(6, y, 28, 1.2, DK) + r(6, y, 28, .35, HL)).join('')),
    // celosía: lamas horizontales finas con laterales
    celosia: () => svg(sp(6, 24, 2.6).map(y => r(6, y, 28, .8, DK) + r(6, y, 28, .25, HL)).join('') + post(6, 5, 25, 1.6) + post(32.4, 5, 25, 1.6)),
    // seguridad compacta: barras muy juntas con marco
    seguridad: () => svg(hrail(5, 6, 34, 1.2) + hrail(23.8, 6, 34, 1.2) + sp(7, 33, 1.8).map(x => vbar(x, 5, 25, .55)).join('') + post(6, 5, 25, 1.4) + post(32.6, 5, 25, 1.4))
  };

  Object.keys(ICO).forEach(k => { if (HP.REJA && HP.REJA[k]) HP.REJA[k].ico = ICO[k](); });
})(window.HP);
