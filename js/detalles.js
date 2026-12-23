/* Civil A3D — cocina y ropa con piezas detalladas (3D e isométrica) y símbolos de planta completos.
   Sobrescribe piezas (parts) y símbolo de planta (sym) de los aparatos de cocina/ropa.
   Piezas: ['b',x0,y0,x1,y1,z0,z1,color] caja · ['p',x0,y0,x1,y1,z,color] placa · ['c',x,y,r,z0,z1,color] cilindro
           ['e',cx,cy,rx,ry,z0,z1,color] elipse · ['gx',x0,x1,y,z0,z1] vidrio vertical (plano paralelo a x)
           ['gy',y0,y1,x,z0,z1] vidrio vertical (plano paralelo a y). La parte delantera del aparato es y negativa. */
(function (HP) {
  'use strict';
  const INOX = '#c3cacc', INOX_D = '#7d8789', CAB = '#ebe7de', CAB_D = '#d5d0c4', ZOC = '#4b5250', CR = '#a9b4b8', NEG = '#26302f', HL = '#8b9698', GL = '#2f3b3f';
  const R = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''}/>`;
  const C = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  const E = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const L = d => `<path d="${d}" fill="none"/>`;
  const O = d => `<path d="${d}" fill="none" stroke-dasharray="2 2"/>`;

  // ---- LAVAPLATOS SENCILLO (1.20 × 0.55) ----
  HP.FIX.lavaplatos = Object.assign({}, HP.FIX.lavaplatos, {
    parts: [
      ['b', -.58, -.26, .58, .26, .09, .86, CAB],          // gabinete
      ['b', -.56, -.24, .56, .24, 0, .09, ZOC],            // zócalo
      ['b', -.6, -.28, .6, .28, .86, .9, INOX],            // mesón de acero
      ['b', -.42, -.2, -.02, .17, .83, .9, INOX_D],        // taza del fregadero (hundida)
      ['p', -.4, -.18, -.04, .15, .831, '#4b5a5e'],        // agua/fondo
      ['c', -.22, -.02, .018, .83, .84, CR],               // desagüe
      ['c', .2, .2, .024, .9, 1.12, CR],                   // columna de la llave
      ['b', .2, .08, .24, .2, 1.07, 1.11, CR],             // caño
      ['b', -.46, -.3, -.14, -.28, .62, .65, CR],          // tirador de puerta
      ['b', .14, -.3, .46, -.28, .62, .65, CR]             // tirador de puerta
    ],
    sym: R(-.6, -.28, 1.2, .56) + R(-.42, -.2, .4, .37, .04) + C(-.22, -.02, .018) + C(.2, .2, .03) + L('M-.6 0H.6')
  });

  // ---- LAVAPLATOS DOBLE (1.60 × 0.55) ----
  HP.FIX.lavaplatos2 = Object.assign({}, HP.FIX.lavaplatos2, {
    parts: [
      ['b', -.78, -.26, .78, .26, .09, .86, CAB],
      ['b', -.76, -.24, .76, .24, 0, .09, ZOC],
      ['b', -.8, -.28, .8, .28, .86, .9, INOX],
      ['b', -.72, -.2, -.2, .17, .83, .9, INOX_D],         // taza 1
      ['b', .2, -.2, .72, .17, .83, .9, INOX_D],           // taza 2
      ['p', -.7, -.18, -.22, .15, .831, '#4b5a5e'],
      ['p', .22, -.18, .7, .15, .831, '#4b5a5e'],
      ['c', -.46, -.02, .018, .83, .84, CR],
      ['c', .46, -.02, .018, .83, .84, CR],
      ['c', 0, .2, .024, .9, 1.12, CR],                    // columna de la llave (centro)
      ['b', 0, .08, .04, .2, 1.07, 1.11, CR],
      ['b', -.7, -.3, -.5, -.28, .62, .65, CR],
      ['b', .5, -.3, .7, -.28, .62, .65, CR]
    ],
    sym: R(-.8, -.28, 1.6, .56) + R(-.72, -.2, .52, .37, .04) + R(.2, -.2, .52, .37, .04) + C(-.46, -.02, .018) + C(.46, -.02, .018) + C(0, .2, .03) + L('M0 -.28V.28')
  });

  // ---- LAVADERO (tina de piso con llave en la pared) ----
  HP.FIX.lavadero = Object.assign({}, HP.FIX.lavadero, {
    parts: [
      ['b', -.35, -.3, .35, .3, 0, .85, '#c9c5bb'],        // cuerpo de concreto
      ['b', -.35, -.3, .35, .3, .85, .88, '#e6e2da'],      // borde superior
      ['b', -.28, -.23, .28, .2, .8, .86, '#8f9a9c'],      // taza
      ['p', -.26, -.21, .26, .18, .861, '#7d9296'],        // agua
      ['c', 0, -.12, .02, .8, .81, CR],                    // desagüe
      ['c', 0, .25, .022, .88, 1.1, CR],                   // columna de la llave
      ['b', 0, .17, .02, .25, 1.02, 1.06, CR]              // caño
    ],
    sym: R(-.35, -.3, .7, .6, .03) + R(-.28, -.23, .56, .43, .04) + C(0, -.12, .02) + C(0, .25, .025) + L('M-.28 .1H.28')
  });

  // ---- LAVADORA (carga frontal) ----
  HP.FIX.lavadora = Object.assign({}, HP.FIX.lavadora, {
    parts: [
      ['b', -.3, -.3, .3, .3, 0, .84, WHT()],              // cuerpo
      ['b', -.3, -.3, .3, .3, .84, .86, '#dfe4e5'],        // tapa
      ['b', -.3, -.3, .3, -.24, .86, .9, '#c9d1d3'],       // panel de control
      ['gx', -.2, .2, -.312, .2, .74],                     // puerta de vidrio
      ['b', -.2, -.32, .2, -.3, .14, .17, CR],             // marco de la puerta (inferior)
      ['c', .18, -.2, .025, .86, .9, '#5f6b6e']            // perilla
    ],
    sym: R(-.3, -.3, .6, .6, .03) + C(0, .02, .2) + C(0, .02, .15) + C(-.19, -.2, .03) + C(.04, -.2, .02)
  });

  // ---- SECADORA (tambor, ventilación arriba) ----
  HP.FIX.secadora = Object.assign({}, HP.FIX.secadora, {
    parts: [
      ['b', -.3, -.3, .3, .3, 0, .85, '#e6e9ea'],
      ['b', -.3, -.3, .3, .3, .85, .87, '#d3d8da'],
      ['b', -.3, -.3, .3, -.24, .87, .9, '#c9d1d3'],
      ['gx', -.2, .2, -.312, .2, .72],                     // puerta de vidrio del tambor
      ['c', .18, -.2, .025, .87, .92, '#5f6b6e'],
      ['c', -.18, .2, .04, .87, .9, '#8b9698']             // salida de aire
    ],
    sym: R(-.3, -.3, .6, .6, .03) + C(0, .02, .2) + C(0, .02, .15) + C(.18, -.2, .025) + C(-.18, .2, .04)
  });

  // ---- ESTUFA (4 quemadores + horno con puerta de vidrio) ----
  HP.FIX.estufa = Object.assign({}, HP.FIX.estufa, {
    parts: [
      ['b', -.3, -.3, .3, .3, 0, .88, '#d9dcdc'],          // cuerpo
      ['b', -.29, -.29, .29, .29, .88, .9, '#2b2f31'],     // placa de vitrocerámica
      ['c', -.14, -.13, .075, .9, .905, '#6c7476'], ['c', .14, -.13, .075, .9, .905, '#6c7476'],
      ['c', -.14, .12, .075, .9, .905, '#6c7476'], ['c', .14, .12, .075, .9, .905, '#6c7476'],
      ['c', -.14, -.13, .04, .905, .915, '#1e2224'], ['c', .14, -.13, .04, .905, .915, '#1e2224'],
      ['c', -.14, .12, .04, .905, .915, '#1e2224'], ['c', .14, .12, .04, .905, .915, '#1e2224'],
      ['b', -.25, -.31, .25, -.3, .08, .66, GL],           // marco de la puerta del horno
      ['gx', -.22, .22, -.318, .1, .62],                   // vidrio del horno
      ['b', -.2, -.34, .2, -.32, .7, .73, CR],             // tirador
      ['c', -.22, -.27, .025, .9, .93, '#4b5250'], ['c', .22, -.27, .025, .9, .93, '#4b5250']   // perillas
    ],
    sym: R(-.3, -.3, .6, .6, .03) + R(-.29, -.29, .58, .58, .02) + C(-.14, -.13, .075) + C(.14, -.13, .075) + C(-.14, .12, .075) + C(.14, .12, .075) + C(-.14, -.13, .035) + C(.14, -.13, .035) + C(-.14, .12, .035) + C(.14, .12, .035)
  });

  // ---- ESTUFA DE INDUCCIÓN (4 zonas) ----
  HP.FIX.induccion = Object.assign({}, HP.FIX.induccion, {
    parts: [
      ['b', -.3, -.26, .3, .26, 0, .04, '#1f2426'],
      ['p', -.28, -.24, .28, .24, .041, '#2c383c'],
      ['c', -.15, -.1, .08, .04, .045, '#40515a'], ['c', .15, -.1, .08, .04, .045, '#40515a'],
      ['c', -.15, .12, .08, .04, .045, '#40515a'], ['c', .15, .12, .08, .04, .045, '#40515a']
    ],
    sym: R(-.3, -.26, .6, .52, .03) + C(-.15, -.1, .08) + C(.15, -.1, .08) + C(-.15, .12, .08) + C(.15, .12, .08) + O('M-.15 -.1m-.05 0a.05 .05 0 1 0 .1 0a.05 .05 0 1 0 -.1 0')
  });

  // ---- HORNO EMPOTRADO ----
  HP.FIX.horno = Object.assign({}, HP.FIX.horno, {
    parts: [
      ['b', -.3, -.3, .3, .3, 0, .6, '#c9ced1'],
      ['b', -.27, -.31, .27, -.3, .07, .52, '#1f2426'],    // marco oscuro
      ['gx', -.24, .24, -.315, .1, .5],                    // vidrio
      ['b', -.2, -.34, .2, -.32, .54, .57, CR],            // tirador
      ['b', -.28, -.31, .28, -.3, .54, .58, '#2a3134'],    // panel de control
      ['c', -.2, -.31, .02, .56, .6, '#5b6567'], ['c', .2, -.31, .02, .56, .6, '#5b6567']
    ],
    sym: R(-.3, -.3, .6, .6, .03) + R(-.27, -.31, .54, .4, .03) + L('M-.2 .24H.2') + R(-.28, -.31, .56, .08, .02)
  });

  // ---- NEVERA (dos puertas) ----
  HP.FIX.nevera = Object.assign({}, HP.FIX.nevera, {
    parts: [
      ['b', -.35, -.35, .35, .35, .04, 1.8, '#dde2e3'],    // cuerpo
      ['b', -.35, -.35, .35, .35, 0, .04, ZOC],            // base
      ['b', -.36, -.36, .36, -.35, .97, 1.0, '#8d9799'],   // línea de separación de puertas
      ['b', .24, -.37, .28, -.35, 1.2, 1.55, CR],          // tirador superior
      ['b', .24, -.37, .28, -.35, .42, .85, CR],           // tirador del congelador
      ['p', -.3, -.3, .3, .3, 1.8, '#c8d0d2']
    ],
    sym: R(-.35, -.35, .7, .7, .02) + L('M-.35 .0H.35') + L('M.28 -.3V-.05M.28 .05V.3')
  });

  // ---- MESÓN DE COCINA (con gabinetes y puertas) ----
  HP.FIX.meson = Object.assign({}, HP.FIX.meson, {
    parts: [
      ['b', -.58, -.27, .58, .27, .09, .86, CAB],
      ['b', -.56, -.25, .56, .25, 0, .09, ZOC],
      ['b', -.6, -.3, .6, .3, .86, .9, '#3e4644'],         // granito
      ['b', -.2, -.29, -.19, -.27, .62, .66, CR], ['b', .19, -.29, .2, -.27, .62, .66, CR],
      ['b', -.3, -.26, -.01, -.27, .6, .62, CR_D()], ['b', .01, -.26, .3, -.27, .6, .62, CR_D()]
    ],
    sym: R(-.6, -.3, 1.2, .6) + L('M0 -.3V.3') + L('M-.6 -.25H.6')
  });

  // ---- CAMPANA EXTRACTORA (de pared / isla) ----
  HP.FIX.campana = Object.assign({}, HP.FIX.campana, {
    parts: [
      ['b', -.45, -.25, .45, .25, 1.5, 1.8, INOX],         // cuerpo
      ['b', -.3, -.22, .3, .22, 1.2, 1.5, '#9ea6a9'],      // ducto
      ['p', -.4, -.2, .4, .2, 1.49, '#7d8789'],            // rejilla de filtros
      ['b', -.25, -.18, .25, -.12, 1.46, 1.49, '#f5f0d8'], // luz
      ['c', .3, .18, .03, 1.5, 1.8, '#5b6567']             // interruptor
    ],
    sym: R(-.45, -.25, .9, .5, .03) + R(-.4, -.2, .8, .4, .03) + L('M-.3 -.12H.3') + C(.3, .18, .025)
  });

  // helpers de color usados arriba (definidos al final para no repetir constantes)
  function WHT() { return '#eef1f1'; }
  function CR_D() { return '#8f9a9c'; }
})(window.HP);
