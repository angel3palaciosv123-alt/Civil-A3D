/* Civil A3D — catálogo: aparatos sanitarios, accesorios de red, mobiliario, puertas, ventanas y materiales.
   Medidas en metros. Cada objeto tiene el origen al centro y la "espalda" (lado que va contra el muro) en y = +l/2.
   Piezas 3D:  ['b', x0,y0,x1,y1,z0,z1,color]  caja
               ['p', x0,y0,x1,y1,z,color]      placa horizontal
               ['c', x,y,r,z0,z1,color]          cilindro (prisma de 14 lados)
               ['gx', x0,x1,y,z0,z1]             vidrio vertical paralelo a x
               ['gy', y0,y1,x,z0,z1]             vidrio vertical paralelo a y
   sym = símbolo 2D en SVG (coordenadas locales, y hacia arriba). */
(function (HP) {
  'use strict';
  const WH = '#f4f6f6', CR = '#a9b4b8', DK = '#4b5250', WD = '#9a6a3f', WL = '#c79a66', GR = '#8e9a98', BL = '#2f6db5';
  const R = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''}/>`;
  const E = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const C = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  const L = d => `<path d="${d}" fill="none"/>`;

  HP.FIXCAT = { san: 'Aparatos sanitarios', coc: 'Cocina y ropas', red: 'Red y accesorios', mob: 'Mobiliario' };
  HP.FIX = {
    // ---------- sanitarios ----------
    inodoro: { cat: 'san', name: 'Sanitario', ud: 4, w: 0.40, l: 0.70, h: 0.78, dmin: 3, out: [0, 0.05],
      parts: [['e', 0, -.02, .13, .17, 0, .22, WH], ['e', 0, -.08, .18, .25, .22, .40, WH], ['b', -.1, .1, .1, .17, 0, .40, WH], ['b', -.2, .17, .2, .35, .40, .78, WH], ['e', 0, -.08, .19, .26, .40, .43, '#eef2f2'], ['e', 0, -.1, .11, .16, .432, .433, '#c7d4d8'], ['b', -.03, .2, .03, .26, .78, .80, CR], ['b', -.17, .32, -.1, .34, .66, .69, CR]],
      sym: R(-.2, .17, .4, .18, .03) + E(0, -.08, .17, .24) + E(0, -.1, .11, .16) },
    lavamanos: { cat: 'san', name: 'Lavamanos de pedestal', ud: 1, w: 0.50, l: 0.42, h: 0.85, dmin: 1.5, out: [0, 0.16],
      parts: [['e', 0, .1, .08, .07, 0, .70, WH], ['e', 0, -.01, .25, .2, .70, .85, WH], ['e', 0, -.03, .18, .13, .851, .852, '#c7d4d8'], ['b', -.02, .14, .02, .19, .85, .97, CR], ['b', -.02, .06, .02, .19, .95, .97, CR]],
      sym: R(-.25, -.21, .5, .42, .05) + E(0, -.03, .18, .13) + C(0, .15, .02) },
    lavamanos_m: { cat: 'san', name: 'Lavamanos con mueble', ud: 1, w: 0.80, l: 0.48, h: 0.86, dmin: 1.5, out: [0, 0.18],
      parts: [['b', -.4, -.24, .4, .24, .1, .82, WL], ['b', -.38, -.2, .38, .22, 0, .1, DK], ['b', -.41, -.25, .41, .24, .82, .86, WH], ['e', 0, -.04, .2, .13, .86, .861, '#c7d4d8'], ['b', -.02, .14, .02, .2, .86, 1.0, CR], ['b', -.005, -.245, .005, .24, .3, .7, '#7d5634']],
      sym: R(-.4, -.24, .8, .48) + E(0, -.04, .2, .13) + L('M0 -.24V-.04') },
    ducha: { cat: 'san', name: 'Ducha', ud: 2, w: 0.90, l: 0.90, h: 2.0, dmin: 2, out: [0, 0],
      parts: [['b', -.45, -.45, .45, .45, 0, .04, '#e7ebeb'], ['p', -.05, -.05, .05, .05, .045, '#5b6567'], ['b', -.02, .41, .02, .45, .04, 2.0, CR], ['b', -.02, .25, .02, .45, 1.97, 2.0, CR], ['c', 0, .25, .08, 1.93, 1.97, CR], ['b', -.06, .42, .06, .45, 1.0, 1.15, CR], ['gx', -.45, .45, -.45, .04, 1.95], ['gy', -.45, .1, -.45, .04, 1.95]],
      sym: R(-.45, -.45, .9, .9) + L('M-.45 -.45L.45 .45M-.45 .45L.45 -.45') + C(0, 0, .05) },
    tina: { cat: 'san', name: 'Tina / bañera', ud: 2, w: 1.70, l: 0.75, h: 0.55, dmin: 1.5, out: [-.68, 0],
      parts: [['b', -.85, -.375, .85, .375, 0, .55, WH], ['p', -.75, -.29, .78, .29, .555, '#d7e6ea'], ['b', -.84, -.05, -.8, .05, .55, .7, CR]],
      sym: R(-.85, -.375, 1.7, .75, .05) + R(-.75, -.29, 1.53, .58, .2) + C(-.68, 0, .03) },
    orinal: { cat: 'san', name: 'Orinal', ud: 2, w: 0.38, l: 0.35, h: 1.05, dmin: 1.5, out: [0, .12],
      parts: [['e', 0, .02, .17, .155, .45, 1.0, WH], ['e', 0, -.01, .1, .1, 1.0, 1.001, '#c7d4d8'], ['b', -.02, .12, .02, .175, 1.0, 1.2, CR]],
      sym: E(0, 0, .17, .16) + E(0, -.01, .1, .1) },
    bide: { cat: 'san', name: 'Bidé', ud: 1, w: 0.38, l: 0.55, h: 0.40, dmin: 1.5, out: [0, .1],
      parts: [['e', 0, -.04, .17, .23, 0, .4, WH], ['e', 0, -.06, .1, .15, .4, .401, '#c7d4d8'], ['b', -.02, .12, .02, .18, .4, .48, CR]],
      sym: E(0, -.04, .17, .23) + E(0, -.06, .1, .15) },
    // ---------- cocina y ropas ----------
    lavaplatos: { cat: 'coc', name: 'Lavaplatos sencillo', ud: 2, w: 1.20, l: 0.55, h: 0.90, dmin: 2, out: [0.25, 0.15],
      parts: [['b', -.6, -.275, .6, .275, .1, .86, '#e9e4da'], ['b', -.58, -.25, .58, .27, 0, .1, DK], ['b', -.6, -.275, .6, .275, .86, .90, '#3e4644'], ['p', -.05, -.2, .5, .17, .905, '#b9c2c4'], ['b', .2, .2, .24, .25, .9, 1.15, CR], ['b', .2, .05, .24, .25, 1.12, 1.15, CR]],
      sym: R(-.6, -.275, 1.2, .55) + R(-.05, -.2, .55, .37, .03) + L('M-.5 -.15H-.12M-.5 -.05H-.12M-.5 .05H-.12M-.5 .15H-.12') },
    lavaplatos2: { cat: 'coc', name: 'Lavaplatos doble', ud: 3, w: 1.60, l: 0.55, h: 0.90, dmin: 2, out: [0.2, 0.15],
      parts: [['b', -.8, -.275, .8, .275, .1, .86, '#e9e4da'], ['b', -.78, -.25, .78, .27, 0, .1, DK], ['b', -.8, -.275, .8, .275, .86, .90, '#3e4644'], ['p', -.25, -.2, .15, .17, .905, '#b9c2c4'], ['p', .2, -.2, .6, .17, .905, '#b9c2c4'], ['b', .16, .2, .2, .25, .9, 1.15, CR]],
      sym: R(-.8, -.275, 1.6, .55) + R(-.25, -.2, .4, .37, .03) + R(.2, -.2, .4, .37, .03) },
    lavadero: { cat: 'coc', name: 'Lavadero', ud: 3, w: 0.70, l: 0.60, h: 0.90, dmin: 2, out: [0, 0.15],
      parts: [['b', -.35, -.3, .35, .3, 0, .9, '#b7b5ae'], ['p', -.28, -.22, .28, 0, .905, '#8f9a9c'], ['p', -.28, .03, .28, .25, .905, '#a7a59e']],
      sym: R(-.35, -.3, .7, .6) + R(-.28, -.22, .56, .22) + L('M-.25 .06H.25M-.25 .13H.25M-.25 .2H.25') },
    lavadora: { cat: 'coc', name: 'Lavadora', ud: 3, w: 0.60, l: 0.60, h: 0.85, dmin: 2, out: [0.2, 0.25],
      parts: [['b', -.3, -.3, .3, .3, 0, .85, WH], ['p', -.2, -.22, .2, .18, .855, '#a9b6ba'], ['b', -.3, .2, .3, .3, .85, .95, '#e1e6e6']],
      sym: R(-.3, -.3, .6, .6, .04) + C(0, 0, .19) },
    poceta: { cat: 'coc', name: 'Poceta de aseo', ud: 3, w: 0.60, l: 0.50, h: 0.40, dmin: 2, out: [0, .05],
      parts: [['b', -.3, -.25, .3, .25, 0, .4, '#c9c7c0'], ['p', -.23, -.18, .23, .18, .405, '#8f9a9c']],
      sym: R(-.3, -.25, .6, .5) + R(-.23, -.18, .46, .36) + C(0, .05, .03) },
    estufa: { cat: 'coc', name: 'Estufa', ud: 0, w: 0.60, l: 0.60, h: 0.90, dmin: 0, out: [0, 0],
      parts: [['b', -.3, -.3, .3, .3, 0, .88, '#d9dcdc'], ['p', -.29, -.29, .29, .29, .885, '#25292a'], ['c', -.13, -.12, .07, .885, .9, '#6c7476'], ['c', .13, -.12, .07, .885, .9, '#6c7476'], ['c', -.13, .13, .07, .885, .9, '#6c7476'], ['c', .13, .13, .07, .885, .9, '#6c7476']],
      sym: R(-.3, -.3, .6, .6) + C(-.13, -.12, .07) + C(.13, -.12, .07) + C(-.13, .13, .07) + C(.13, .13, .07) },
    nevera: { cat: 'coc', name: 'Nevera', ud: 0, w: 0.70, l: 0.70, h: 1.80, dmin: 0, out: [0, 0],
      parts: [['b', -.35, -.35, .35, .35, 0, 1.8, '#dde2e3'], ['b', .25, -.36, .28, -.35, .9, 1.5, CR]],
      sym: R(-.35, -.35, .7, .7) + L('M-.35 -.25H.35') },
    meson: { cat: 'coc', name: 'Mesón de cocina', ud: 0, w: 1.20, l: 0.60, h: 0.90, dmin: 0, out: [0, 0],
      parts: [['b', -.6, -.3, .6, .3, .1, .86, '#e9e4da'], ['b', -.58, -.27, .58, .3, 0, .1, DK], ['b', -.6, -.3, .6, .3, .86, .9, '#3e4644'], ['b', -.005, -.305, .005, .3, .15, .8, '#b8b2a6']],
      sym: R(-.6, -.3, 1.2, .6) + L('M-.6 -.25H.6') },
    // ---------- red y accesorios ----------
    sifon: { cat: 'red', name: 'Sifón de piso', ud: 2, w: 0.15, l: 0.15, h: 0.01, dmin: 2, out: [0, 0], free: true,
      parts: [['p', -.075, -.075, .075, .075, .006, '#5b6567']], sym: C(0, 0, .075) + L('M-.05 0H.05M0 -.05V.05') },
    rejilla: { cat: 'red', name: 'Rejilla lineal / cárcamo', ud: 2, w: 1.0, l: 0.12, h: 0.01, dmin: 2, out: [.45, 0], free: true,
      parts: [['p', -.5, -.06, .5, .06, .006, '#59615f']], sym: R(-.5, -.06, 1, .12) + L('M-.45 -.06V.06M-.35 -.06V.06M-.25 -.06V.06M-.15 -.06V.06M-.05 -.06V.06M.05 -.06V.06M.15 -.06V.06M.25 -.06V.06M.35 -.06V.06') },
    caja: { cat: 'red', name: 'Caja de inspección', ud: 0, w: 0.60, l: 0.60, h: 0, dmin: 0, out: [0, 0], box: true, free: true,
      sym: R(-.3, -.3, .6, .6) + R(-.22, -.22, .44, .44) + L('M-.3 -.3L.3 .3M-.3 .3L.3 -.3') },
    trampa: { cat: 'red', name: 'Trampa de grasas', ud: 0, w: 0.60, l: 1.00, h: 0, dmin: 0, out: [0, -.4], box: true, free: true,
      sym: R(-.3, -.5, .6, 1) + L('M-.3 0H.3M-.3 .25H.3') + C(0, -.25, .05) },
    tanque: { cat: 'red', name: 'Tanque de reserva 1000 L', ud: 0, w: 1.10, l: 1.10, h: 1.35, dmin: 0, out: [0, 0], free: true,
      parts: [['c', 0, 0, .55, 0, 1.2, '#263238'], ['c', 0, 0, .5, 1.2, 1.3, '#37474f'], ['c', 0, 0, .3, 1.3, 1.36, '#455a64']],
      sym: C(0, 0, .55) + C(0, 0, .3) },
    calentador: { cat: 'red', name: 'Calentador de paso', ud: 0, w: 0.40, l: 0.25, h: 1.9, dmin: 0, out: [0, 0],
      parts: [['b', -.2, -.125, .2, .125, 1.2, 1.85, WH], ['p', -.08, -.13, .08, -.05, 1.6, '#2b6cb0'], ['b', -.02, -.02, .02, .02, 1.85, 2.05, CR]],
      sym: R(-.2, -.125, .4, .25, .03) + L('M-.12 -.06H.12') },
    medidor: { cat: 'red', name: 'Medidor (contador)', ud: 0, w: 0.40, l: 0.30, h: 0.35, dmin: 0, out: [0, 0], free: true,
      parts: [['b', -.2, -.15, .2, .15, -.35, 0.0, '#8a8f8c'], ['p', -.18, -.13, .18, .13, .01, BL]],
      sym: R(-.2, -.15, .4, .3) + C(0, 0, .07) + L('M-.07 0H.07') },
    registro: { cat: 'red', name: 'Registro / llave de paso', ud: 0, w: 0.14, l: 0.14, h: 0.6, dmin: 0, out: [0, 0], free: true,
      parts: [['b', -.05, -.05, .05, .05, .45, .55, '#b08d3c'], ['b', -.01, -.01, .01, .01, .55, .62, '#b08d3c'], ['b', -.06, -.015, .06, .015, .62, .64, '#c0392b']],
      sym: L('M-.07 -.05L.07 .05V-.05L-.07 .05Z') + L('M0 0V.08M-.04 .08H.04') },
    bomba: { cat: 'red', name: 'Equipo de bombeo', ud: 0, w: 0.55, l: 0.32, h: 0.35, dmin: 0, out: [0, 0], free: true,
      parts: [['b', -.27, -.16, .27, .16, 0, .05, '#555d5b'], ['c', -.08, 0, .13, .05, .31, BL], ['b', .07, -.09, .26, .09, .06, .26, '#3a6fb0']],
      sym: R(-.27, -.16, .54, .32) + C(-.08, 0, .13) + L('M.05 0H.27') },
    // ---------- mobiliario ----------
    cama: { cat: 'mob', name: 'Cama doble', ud: 0, w: 1.40, l: 2.00, h: 1.0, dmin: 0, out: [0, 0],
      parts: [['b', -.7, -1, .7, .95, 0, .3, WD], ['b', -.68, -.98, .68, .93, .3, .52, '#f1f0ec'], ['b', -.72, .95, .72, 1, 0, 1.0, '#7a5232'], ['b', -.6, .55, -.08, .88, .52, .62, WH], ['b', .08, .55, .6, .88, .52, .62, WH], ['b', -.69, -.98, .69, .3, .52, .55, '#5f8f86']],
      sym: R(-.7, -1, 1.4, 2) + R(-.6, .55, .52, .33, .05) + R(.08, .55, .52, .33, .05) + L('M-.7 .3H.7') },
    cama_s: { cat: 'mob', name: 'Cama sencilla', ud: 0, w: 1.00, l: 1.95, h: 0.9, dmin: 0, out: [0, 0],
      parts: [['b', -.5, -.975, .5, .93, 0, .3, WD], ['b', -.48, -.955, .48, .91, .3, .5, '#f1f0ec'], ['b', -.52, .93, .52, .975, 0, .9, '#7a5232'], ['b', -.35, .55, .35, .85, .5, .6, WH], ['b', -.49, -.955, .49, .3, .5, .53, '#c28a4f']],
      sym: R(-.5, -.975, 1, 1.95) + R(-.35, .55, .7, .3, .05) + L('M-.5 .3H.5') },
    sofa: { cat: 'mob', name: 'Sofá', ud: 0, w: 2.00, l: 0.90, h: 0.85, dmin: 0, out: [0, 0],
      parts: [['b', -1, -.45, 1, .45, .08, .42, '#556b66'], ['b', -1, .2, 1, .45, .42, .85, '#4b5f5a'], ['b', -1, -.45, -.82, .45, .42, .62, '#4b5f5a'], ['b', .82, -.45, 1, .45, .42, .62, '#4b5f5a'], ['b', -.8, -.4, -.01, .2, .42, .5, '#61796f'], ['b', .01, -.4, .8, .2, .42, .5, '#61796f']],
      sym: R(-1, -.45, 2, .9, .06) + R(-.82, -.42, 1.64, .62) + L('M0 -.42V.2') },
    mesa: { cat: 'mob', name: 'Comedor 4 puestos', ud: 0, w: 1.20, l: 0.80, h: 0.76, dmin: 0, out: [0, 0], free: true,
      parts: [['b', -.6, -.4, .6, .4, .72, .76, '#8b5e3c'], ['b', -.56, -.36, -.52, -.32, 0, .72, '#6d462a'], ['b', .52, -.36, .56, -.32, 0, .72, '#6d462a'], ['b', -.56, .32, -.52, .36, 0, .72, '#6d462a'], ['b', .52, .32, .56, .36, 0, .72, '#6d462a'],
        ['b', -.45, -.75, -.05, -.4, .42, .46, '#a77b55'], ['b', .05, -.75, .45, -.4, .42, .46, '#a77b55'], ['b', -.45, .4, -.05, .75, .42, .46, '#a77b55'], ['b', .05, .4, .45, .75, .42, .46, '#a77b55'],
        ['b', -.45, -.78, -.05, -.75, .46, .9, '#a77b55'], ['b', .05, -.78, .45, -.75, .46, .9, '#a77b55'], ['b', -.45, .75, -.05, .78, .46, .9, '#a77b55'], ['b', .05, .75, .45, .78, .46, .9, '#a77b55']],
      sym: R(-.6, -.4, 1.2, .8) + R(-.45, -.75, .4, .33) + R(.05, -.75, .4, .33) + R(-.45, .42, .4, .33) + R(.05, .42, .4, .33) },
    closet: { cat: 'mob', name: 'Clóset', ud: 0, w: 1.20, l: 0.60, h: 2.20, dmin: 0, out: [0, 0],
      parts: [['b', -.6, -.3, .6, .3, 0, 2.2, '#b98c5e'], ['b', -.005, -.305, .005, .3, .05, 2.15, '#7d5634'], ['b', -.06, -.31, -.04, -.3, .9, 1.2, CR], ['b', .04, -.31, .06, -.3, .9, 1.2, CR]],
      sym: R(-.6, -.3, 1.2, .6) + L('M-.6 -.3L.6 .3M0 -.3V.3') },
    escritorio: { cat: 'mob', name: 'Escritorio', ud: 0, w: 1.20, l: 0.60, h: 0.76, dmin: 0, out: [0, 0],
      parts: [['b', -.6, -.3, .6, .3, .72, .76, '#e7e2d8'], ['b', -.58, -.28, -.54, .28, 0, .72, DK], ['b', .54, -.28, .58, .28, 0, .72, DK], ['b', .2, -.28, .53, .28, .3, .72, '#c9c3b6']],
      sym: R(-.6, -.3, 1.2, .6) + R(.2, -.28, .33, .56) },
    planta: { cat: 'mob', name: 'Planta en matera', ud: 0, w: 0.45, l: 0.45, h: 1.2, dmin: 0, out: [0, 0], free: true,
      parts: [['c', 0, 0, .18, 0, .4, '#b5653c'], ['c', 0, 0, .22, .45, .9, '#3f7d4e'], ['c', 0, 0, .15, .9, 1.2, '#4f9a5f'], ['c', 0, 0, .03, .4, .45, '#6d4c2f']],
      sym: C(0, 0, .22) + C(0, 0, .12) }
  };

  // ---------- puertas y ventanas ----------
  HP.DOOR = { tablero: 'Madera de tableros', lisa: 'Madera lisa', vidriera: 'Vidriera (madera + vidrio)', doble: 'Doble hoja', corrediza: 'Corrediza', metalica: 'Metálica (lámina)', bano: 'Baño (con rejilla)', reja: 'Reja de seguridad' };
  HP.WIN = { corrediza: 'Corrediza 2 naves', ventanal: 'Ventanal (fijo + 2 corredizas)', guillotina: 'Guillotina (2 hojas verticales)', fija: 'Fija (paño entero)', batiente: 'Batiente', francesa: 'Francesa (2 hojas batientes)', oscilo: 'Oscilobatiente', proyectante: 'Proyectante', basculante: 'Basculante (hoja inferior)', pivotante: 'Pivotante (eje central)', celosia: 'Celosía (persiana)', persiana: 'Persiana enrollable de aluminio' };
  HP.FRAME = { aluminio: ['Aluminio natural', '#c3c9cc'], negro: ['Aluminio negro', '#2e3234'], blanco: ['Blanco', '#f2f2ef'], bronce: ['Bronce', '#7a5b3a'], madera: ['Madera', '#8a5a32'] };

  // ---------- materiales ----------
  HP.WALLMAT = { panete: 'Pañete blanco', pintura: 'Pintura (color)', ladrillo: 'Ladrillo a la vista', bloque: 'Bloque de concreto', concreto_m: 'Concreto a la vista', piedra: 'Piedra natural', enchape: 'Enchape cerámico', porcelanato_m: 'Porcelanato gris', madera_m: 'Machimbre de madera', estuco: 'Estuco texturizado' };
  HP.FONTS = { sans: ['Arial, Helvetica, sans-serif', 'Sans (Arial)'], serif: ['Georgia, "Times New Roman", serif', 'Serif (Georgia)'], mono: ['Consolas, "Courier New", monospace', 'Monoespaciada'], narrow: ['"Arial Narrow", Arial, sans-serif', 'Estrecha'] };
  HP.FLOORMAT = { ceramica: 'Cerámica beige', porcelanato: 'Porcelanato gris', marmol: 'Mármol blanco', madera: 'Madera laminada', baldosa: 'Baldosa antideslizante', gres: 'Tablón de gres', adoquin: 'Adoquín', concreto: 'Concreto', grama: 'Grama' };
  HP.PAINTS = ['#f3efe6', '#e9dcc4', '#d9e8e2', '#cfe0ee', '#f1d9c9', '#e7e1f0', '#c8d6b9', '#9fb7ad', '#5f7f78', '#2f4a45'];
})(window.HP = window.HP || {});
