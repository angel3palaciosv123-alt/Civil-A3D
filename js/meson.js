/* Civil A3D — mesones de cocina (en Mobiliario): recto, cuadrado y en L.
   Cada mesón es un cuerpo de gabinetes con puertas al frente (hacia -y), cubierta de piedra y zócalo.
   Las piezas se dibujan con la misma convención que el resto del mobiliario (origen al centro, espalda en +y). */
(function (HP) {
  'use strict';
  const CAB = '#ebe7de', DOOR = '#d6cfbd', ZOC = '#4b5250', STONE = '#e7e4dd', HAND = '#a9b4b8';
  const R = (x, y, w, h) => `<rect x="${x.toFixed(3)}" y="${y.toFixed(3)}" width="${w.toFixed(3)}" height="${h.toFixed(3)}"/>`;

  // tramos [x0, y0, x1, y1] en coordenadas locales; el frente de cada tramo es su borde menor en -y
  function counter(segs) {
    const parts = [];
    segs.forEach(([x0, y0, x1, y1]) => {
      parts.push(['b', x0, y0, x1, y1, 0.08, 0.88, CAB]);                          // cuerpo de gabinetes
      parts.push(['b', x0 + 0.01, y0 + 0.01, x1 - 0.01, y1 - 0.01, 0, 0.08, ZOC]); // zócalo
      parts.push(['b', x0 - 0.01, y0 - 0.01, x1 + 0.01, y1 + 0.01, 0.88, 0.92, STONE]); // cubierta
      const w = x1 - x0, nd = Math.max(1, Math.round(w / 0.45));
      for (let i = 0; i < nd; i++) {
        const a = x0 + w * i / nd + 0.02, b = x0 + w * (i + 1) / nd - 0.02, m = (a + b) / 2;
        parts.push(['b', a, y0 - 0.012, b, y0, 0.12, 0.84, DOOR]);                // puerta al frente
        parts.push(['b', m - 0.06, y0 - 0.03, m + 0.06, y0 - 0.012, 0.8, 0.82, HAND]); // tirador
      }
    });
    return { parts, sym: segs.map(([x0, y0, x1, y1]) => R(x0, y0, x1 - x0, y1 - y0)).join('') };
  }

  const rect = counter([[-1.0, -0.31, 1.0, 0.31]]);
  const cuad = counter([[-0.6, -0.6, 0.6, 0.6]]);
  const ele = counter([[-1.2, -1.2, -0.58, 1.2], [-0.58, 0.58, 1.2, 1.2]]);

  Object.assign(HP.FIX, {
    meson_recto: { cat: 'mob', name: 'Mesón recto', ud: 0, w: 2.0, l: 0.62, h: 0.92, dmin: 0, out: [0, 0], free: true, parts: rect.parts, sym: rect.sym },
    meson_cuadro: { cat: 'mob', name: 'Mesón cuadrado', ud: 0, w: 1.2, l: 1.2, h: 0.92, dmin: 0, out: [0, 0], free: true, parts: cuad.parts, sym: cuad.sym },
    meson_l: { cat: 'mob', name: 'Mesón en L', ud: 0, w: 2.4, l: 2.4, h: 0.92, dmin: 0, out: [0, 0], free: true, parts: ele.parts, sym: ele.sym }
  });
})(window.HP);
