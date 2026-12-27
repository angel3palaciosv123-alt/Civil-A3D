/* Civil A3D — aparatos sanitarios con piezas y símbolos de planta mejorados.
   Sobrescribe solo piezas 3D (parts) y símbolo de planta (sym) de: inodoro, lavamanos, tina, orinal y bidé.
   Las vistas isométricas del catálogo y el 3D usan estas mismas piezas. */
(function (HP) {
  'use strict';
  const WH = '#f4f6f6', CE = '#e3e0d8', CR = '#a9b4b8', CH = '#c3cccf', DK = '#4b5250', WAT = '#bcd6de';
  const R = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''}/>`;
  const E = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const C = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  const L = d => `<path d="${d}" fill="none"/>`;

  // Sanitario (taza con tanque cerca del muro; y positiva = lado del muro)
  HP.FIX.inodoro = Object.assign({}, HP.FIX.inodoro, {
    parts: [
      ['e', 0, -.12, .19, .26, 0, .40, CE],          // cuerpo de la taza
      ['e', 0, -.12, .195, .27, .40, .44, WH],       // asiento
      ['e', 0, -.12, .125, .18, .44, .441, WAT],     // agua dentro de la taza
      ['b', -.20, .17, .20, .35, .40, .78, WH],      // tanque
      ['b', -.21, .16, .21, .36, .77, .80, CH],      // tapa del tanque
      ['c', 0, .25, .018, .80, .815, CR],            // botón de descarga
      ['b', -.02, .30, .02, .34, .40, .44, CR]       // bisagra del asiento
    ],
    sym: E(0, -.12, .19, .26) + E(0, -.12, .125, .18) + R(-.2, .17, .4, .18, .03) + C(0, .25, .018)
  });

  // Lavamanos de pedestal (grifo en el muro, y positiva)
  HP.FIX.lavamanos = Object.assign({}, HP.FIX.lavamanos, {
    parts: [
      ['e', 0, .08, .12, .10, 0, .04, CE],           // base del pedestal
      ['e', 0, .08, .07, .07, .04, .72, WH],         // pedestal
      ['e', 0, -.02, .25, .19, .72, .86, WH],        // lavamanos (taza superior)
      ['e', 0, -.02, .20, .14, .855, .86, WAT],      // agua dentro
      ['c', 0, -.02, .018, .86, .862, DK],           // desagüe
      ['b', -.015, .14, .015, .19, .86, .98, CR],    // columna del grifo
      ['b', -.015, .06, .015, .19, .94, .96, CR]     // caño horizontal
    ],
    sym: E(0, -.02, .25, .19) + E(0, -.02, .20, .14) + E(0, .08, .12, .10) + C(0, -.02, .018) + C(0, .16, .025)
  });

  // Tina / bañera (desagüe a la izquierda, grifo en el muro a la derecha)
  HP.FIX.tina = Object.assign({}, HP.FIX.tina, {
    parts: [
      ['b', -.85, -.375, .85, .375, 0, .55, WH],     // cuerpo
      ['b', -.77, -.30, .77, .30, .55, .56, '#d7e6ea'], // interior
      ['p', -.75, -.28, .75, .28, .561, WAT],        // agua
      ['c', -.68, 0, .03, .55, .56, CH],             // desagüe
      ['b', .58, .33, .62, .37, .55, .72, CR],       // columna del grifo
      ['b', .58, .20, .62, .37, .68, .71, CR]        // caño
    ],
    sym: R(-.85, -.375, 1.7, .75, .06) + R(-.77, -.30, 1.54, .60, .2) + C(-.68, 0, .03)
  });

  // Orinal (válvula de descarga arriba)
  HP.FIX.orinal = Object.assign({}, HP.FIX.orinal, {
    parts: [
      ['e', 0, .02, .17, .155, .45, 1.0, WH],        // cuerpo
      ['e', 0, .01, .13, .11, 1.0, 1.003, WAT],      // agua dentro
      ['c', 0, .15, .018, 1.0, 1.12, CR],            // válvula de descarga
      ['b', -.02, .12, .02, .175, .45, 1.0, CR]      // soporte
    ],
    sym: E(0, .02, .17, .155) + E(0, .01, .13, .11) + C(0, .15, .018)
  });

  // Bidé (grifo en el muro)
  HP.FIX.bide = Object.assign({}, HP.FIX.bide, {
    parts: [
      ['e', 0, -.04, .17, .23, 0, .40, WH],          // cuerpo
      ['e', 0, -.06, .12, .17, .40, .403, WAT],      // agua dentro
      ['c', 0, -.06, .016, .403, .404, DK],          // desagüe
      ['b', -.015, .12, .015, .18, .40, .48, CR]     // grifo
    ],
    sym: E(0, -.04, .17, .23) + E(0, -.06, .12, .17) + C(0, -.06, .016) + C(0, .15, .022)
  });
})(window.HP);
