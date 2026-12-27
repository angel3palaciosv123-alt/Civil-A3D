/* Civil A3D — catálogo ampliado: más puertas, rejas, aparatos y mobiliario.
   Puertas: HP.DOORDEF[clave] = { name, mode, deco, tex, col, ico }
     mode: swing (una hoja), double (dos hojas), slide (corrediza), fold (plegable), roll (enrollable), sect (seccional)
     deco: acabado de la hoja (ver _leafDeco en view3d.js)
     ico: dibujo 2D (viewBox 0 0 40 30) con el muro abierto
   Rejas: HP.REJA[clave] = { name, ico } (la geometría la construye HP.buildReja en solids.js)
   Aparatos y mobiliario: mismas piezas que catalog.js (parts 3D + sym 2D). */
(function (HP) {
  'use strict';
  const WH = '#f4f6f6', CR = '#a9b4b8', DK = '#4b5250', WD = '#9a6a3f', WL = '#c79a66', GR = '#8e9a98', MT = '#87939a', SS = '#c9ced1';
  const R = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''}/>`;
  const E = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const C = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  const L = d => `<path d="${d}" fill="none"/>`;
  const BASE = '<path d="M0 22H10M30 22H40" stroke-width="2.4"/>';
  const ARC = '<path d="M10 22V6"/><path d="M10 6A16 16 0 0 1 26 22" stroke-dasharray="2 2"/>';
  // piezas 3D de caja centrada en (cx,cy): ['b', x0,y0,x1,y1,z0,z1,color]
  const B = (x0, y0, x1, y1, z0, z1, c) => ['b', x0, y0, x1, y1, z0, z1, c];
  const CY = (x, y, r, z0, z1, c) => ['c', x, y, r, z0, z1, c];

  // ---------- PUERTAS ----------
  HP.DOORDEF = {
    tablero: { name: 'Madera de tableros', mode: 'swing', deco: 'tablero', tex: 'tablero', ico: BASE + ARC + '<path d="M14 10h8v5h-8zM14 17h8v4h-8z" stroke-width=".7"/>' },
    lisa: { name: 'Madera lisa', mode: 'swing', deco: 'lisa', tex: 'madera', ico: BASE + ARC },
    vidriera: { name: 'Vidriera (madera + vidrio)', mode: 'swing', deco: 'vidriera', tex: 'madera', ico: BASE + ARC + '<path d="M13 9h10v8H13z" stroke-width=".7"/>' },
    ventana_sup: { name: 'Con ventana superior', mode: 'swing', deco: 'ventana_sup', tex: 'madera', ico: BASE + ARC + '<path d="M13 6h9v4h-9z" stroke-width=".8"/>' },
    principal: { name: 'Principal de entrada (vidrio y lámina)', mode: 'swing', deco: 'principal', tex: 'madera', ico: BASE + ARC + '<path d="M13 8h10v8h-10z" stroke-width=".7"/><path d="M13 18h10" stroke-width=".7"/>' },
    panel: { name: 'Paneles de madera (dos paneles)', mode: 'swing', deco: 'panel', tex: 'tablero', ico: BASE + ARC + '<path d="M14 9h8v5h-8zM14 16h8v5h-8z" stroke-width=".7"/>' },
    ojo: { name: 'Con ojo de buey (vidrio redondo)', mode: 'swing', deco: 'ojo', tex: 'madera', ico: BASE + ARC + C(18, 14, 2.6) },
    metal: { name: 'Metálica (lámina)', mode: 'swing', deco: 'metal', tex: 'metal', col: '#87939a', ico: BASE + ARC.replace('<path d="M10 22V6"/>', '<path d="M10 22V6" stroke-width="3"/>') },
    nervios: { name: 'Metálica con nervios', mode: 'swing', deco: 'nervios', tex: 'metal', col: '#7f8a90', ico: BASE + ARC + '<path d="M14 9v12M18 9v12M22 9v12" stroke-width=".7"/>' },
    emerg: { name: 'De emergencia con barra', mode: 'swing', deco: 'emerg', tex: 'metal', col: '#8d969a', ico: BASE + ARC + '<path d="M13 14h9" stroke-width="1.6"/>' },
    bano: { name: 'Baño (persianas)', mode: 'swing', deco: 'louver', tex: 'madera', ico: BASE + ARC + '<path d="M14 10h8M14 13h8M14 16h8M14 19h8" stroke-width=".7"/>' },
    cuarto: { name: 'Cuarto técnico (metálica ventilada)', mode: 'swing', deco: 'louver', tex: 'metal', col: '#7d878c', ico: BASE + ARC + '<path d="M14 10h8M14 13h8M14 16h8M14 19h8" stroke-width=".9"/>' },
    vaiven: { name: 'De vaivén (cocina)', mode: 'swing', deco: 'none', tex: 'madera', ico: BASE + '<path d="M10 22V6M30 22V6" /><path d="M10 6A16 16 0 0 1 26 22M30 6A16 16 0 0 0 14 22" stroke-dasharray="2 2"/>' },
    doble: { name: 'Doble hoja', mode: 'double', deco: 'tablero', tex: 'tablero', ico: BASE + '<path d="M10 22V6M30 22V6"/><path d="M10 6A16 16 0 0 1 26 22M30 6A16 16 0 0 0 14 22" stroke-dasharray="2 2"/>' },
    doble_vid: { name: 'Doble hoja con vidrio', mode: 'double', deco: 'vidriera', tex: 'madera', ico: BASE + '<path d="M10 22V6M30 22V6"/><path d="M13 9h4v8h-4zM23 9h4v8h-4z" stroke-width=".7"/>' },
    doble_metal: { name: 'Doble hoja metálica (portón de entrada)', mode: 'double', deco: 'metal', tex: 'metal', col: '#87939a', ico: BASE + '<path d="M10 22V6M30 22V6" stroke-width="3"/>' },
    corrediza: { name: 'Corrediza', mode: 'slide', deco: 'lisa', tex: 'madera', ico: BASE + '<path d="M10 18h20M10 21h20" stroke-width="1.4"/>' },
    corrediza_vid: { name: 'Corrediza de vidrio', mode: 'slide', deco: 'vidriera', glass: true, tex: 'madera', ico: BASE + '<path d="M10 18h20M10 21h20" stroke-width="1.4"/><path d="M12 12h16v6H12z" stroke-width=".6"/>' },
    plegable: { name: 'Plegable (acordeón)', mode: 'fold', deco: 'lisa', tex: 'madera', ico: BASE + '<path d="M10 22L13 8L17 22L20 8L24 22L27 8L30 22" stroke-width="1.1"/>' },
    enrollable: { name: 'Enrollable (persiana)', mode: 'roll', deco: 'none', tex: 'metal', col: '#9aa3a6', ico: BASE + '<path d="M10 8H30M10 22H30" /><path d="M10 10h20M10 13h20M10 16h20M10 19h20" stroke-width=".6"/>' },
    aluminio: { name: 'Aluminio con vidrio (abatible)', mode: 'swing', deco: 'vidriera', tex: 'metal', col: '#c3c9cc', ico: BASE + ARC + '<path d="M13 9h10v8H13z" stroke-width=".7"/>' },
    vidrio_bano: { name: 'Vidrio para baño (esmerilado)', mode: 'swing', deco: 'vidriera', tex: 'metal', col: '#d8e8ee', ico: BASE + ARC + '<path d="M13 8h10v12H13z" stroke-width=".7"/><path d="M14 11h8M14 14h8M14 17h8" stroke-width=".4"/>' },
    corrediza_alu: { name: 'Corrediza de aluminio con vidrio', mode: 'slide', deco: 'vidriera', glass: true, tex: 'metal', col: '#c3c9cc', ico: BASE + '<path d="M10 18h20M10 21h20" stroke-width="1.4"/><path d="M12 12h16v6H12z" stroke-width=".6"/>' },
    estera: { name: 'Estera de caña (enrollable)', mode: 'roll', deco: 'none', tex: 'madera', col: '#c8a96a', ico: BASE + '<path d="M10 8H30M10 22H30" /><path d="M10 10h20M10 12h20M10 14h20M10 16h20M10 18h20M10 20h20" stroke-width=".6"/>' },
    seccional: { name: 'Seccional de garaje', mode: 'sect', deco: 'none', tex: 'metal', col: '#b7bfc3', ico: BASE + '<path d="M10 6H30V22H10z" /><path d="M10 12h20M10 17h20" stroke-width=".6"/>' }
  };
  // Lista de puertas para los menús (nombres desde DOORDEF)
  HP.DOOR = Object.fromEntries(Object.entries(HP.DOORDEF).map(([k, v]) => [k, v.name]));
  // compatibilidad: puertas guardadas con reja pasan a metálica
  HP.DOORDEF.reja = HP.DOORDEF.metal;

  // ---------- REJAS (herramienta propia; se dibujan como sólido de barras) ----------
  HP.REJA = {
    ventana: { name: 'Reja de ventana', ico: '<path d="M8 8h24M8 22h24" stroke-width="1.6"/><path d="M12 8v14M16 8v14M20 8v14M24 8v14M28 8v14" stroke-width=".9"/>' },
    puerta: { name: 'Reja de puerta', ico: '<path d="M8 6h24M8 24h24M8 15h24" stroke-width="1.4"/><path d="M8 6v18M32 6v18" stroke-width="1.8"/><path d="M12 6v18M16 6v18M20 6v18M24 6v18M28 6v18" stroke-width=".8"/>' },
    porton: { name: 'Portón de reja exterior', ico: '<path d="M6 5h28v20H6z" stroke-width="1.4"/><path d="M6 10h28M6 15h28M6 20h28" stroke-width=".7"/><path d="M11 5v20M16 5v20M21 5v20M26 5v20" stroke-width=".7"/>' },
    entrada: { name: 'Puerta de entrada en reja', ico: '<path d="M8 4v22M32 4v22" stroke-width="2.2"/><path d="M11 6h18v19H11zM11 16h18" stroke-width="1.3"/><path d="M15 6v19M19 6v19M23 6v19" stroke-width=".7"/><path d="M23 13h5v4h-5z" fill="#3d4447"/>' },
    doble: { name: 'Portón de dos hojas', ico: '<path d="M4 4v22M36 4v22" stroke-width="2.2"/><path d="M6 7h13v18H6zM21 7h13v18H21zM6 16h13M21 16h13" stroke-width="1.2"/><path d="M10 7v18M15 7v18M25 7v18M30 7v18" stroke-width=".7"/><path d="M16 13h3v3h-3zM21 13h3v3h-3z" fill="#3d4447"/>' },
    corredizo: { name: 'Portón corredizo', ico: '<path d="M4 4h32M4 26h32" stroke-width="1.8"/><path d="M7 6v18M33 6v18M7 15h26" stroke-width="1.3"/><path d="M11 6v18M15 6v18M19 6v18M23 6v18M27 6v18" stroke-width=".7"/>' },
    cerramiento: { name: 'Reja de cerramiento (fachada)', ico: '<path d="M4 8h32M4 12h32M4 16h32M4 20h32M4 24h32" stroke-width="1"/><path d="M6 6v20M26 6v20" stroke-width="2"/>' },
    lanzas: { name: 'Reja de lanzas (picos)', ico: '<path d="M6 22h28" stroke-width="1.4"/><path d="M9 22V10l2-4 2 4v12M15 22V10l2-4 2 4v12M21 22V10l2-4 2 4v12M27 22V10l2-4 2 4v12" stroke-width="1"/>' },
    cuadricula: { name: 'Malla de cuadrícula', ico: '<path d="M6 6h28v20H6z" stroke-width="1.2"/><path d="M11 6v20M16 6v20M21 6v20M26 6v20M6 11h28M6 16h28M6 21h28" stroke-width=".6"/>' },
    rombos: { name: 'Reja ornamental de rombos', ico: '<path d="M6 24L14 6L22 24M14 6L22 24M22 6L14 24M14 24L22 6" stroke-width=".9"/><path d="M6 6h28v20H6z" stroke-width="1"/>' },
    arco: { name: 'Reja con arco', ico: '<path d="M6 24V12Q20 0 34 12V24" stroke-width="1.2"/><path d="M11 24V12M16 24V9M20 24V8M24 24V9M29 24V12" stroke-width=".8"/>' },
    persiana: { name: 'Persiana enrollable de aluminio', ico: '<path d="M6 6h28v6H6z" stroke-width="1"/><path d="M6 12h28v14H6z" stroke-width=".7"/><path d="M6 15h28M6 18h28M6 21h28M6 24h28" stroke-width=".5"/>' },
    celosia: { name: 'Celosía horizontal (persiana)', ico: '<path d="M6 8h28M6 11h28M6 14h28M6 17h28M6 20h28M6 23h28" stroke-width=".9"/><path d="M6 6v20M34 6v20" stroke-width="1.8"/>' },
    seguridad: { name: 'Reja de seguridad compacta', ico: '<path d="M6 6h28v20H6z" stroke-width="1.6"/><path d="M8 6v20M10 6v20M12 6v20M14 6v20M16 6v20M18 6v20M20 6v20M22 6v20M24 6v20M26 6v20M28 6v20M30 6v20M32 6v20" stroke-width=".5"/>' }
  };

  // ---------- APARATOS Y MOBILIARIO AMPLIADOS ----------
  Object.assign(HP.FIX, {
    urinal_p: { cat: 'san', name: 'Urinal de pared', ud: 2, w: 0.36, l: 0.34, h: 0.65, dmin: 1.5, out: [0, 0.12],
      parts: [B(-.17, .02, .17, .16, .15, .6, WH), B(-.15, .16, .15, .17, .15, .62, WH), CY(0, .06, .03, .2, .21, CR)],
      sym: R(-.18, -.17, .36, .34, .06) + C(0, -.06, .05) },
    lavamanos_enc: { cat: 'san', name: 'Lavamanos de encimera', ud: 1, w: 0.52, l: 0.44, h: 0.13, dmin: 1.5, out: [0, 0.16],
      parts: [B(-.26, -.22, .26, .22, 0, .13, WH), CY(0, -.02, .09, .13, .14, '#c7d4d8'), B(-.02, .12, .02, .18, .13, .3, CR)],
      sym: R(-.26, -.22, .52, .44, .04) + C(0, -.02, .1) },
    ducha_lluvia: { cat: 'san', name: 'Ducha de lluvia (cabezal)', ud: 2, w: 0.40, l: 0.40, h: 2.10, dmin: 2, out: [0, 0],
      parts: [CY(0, .02, .18, 2.02, 2.04, '#c9ced1'), B(-.02, .16, .02, .3, 1.9, 2.02, CR), B(-.02, .16, .02, .3, 0, .02, CR), CY(0, .02, .05, 1.85, 1.9, CR)],
      sym: C(0, .02, .18) + L('M0 .16V.3') },
    lavaplatos_d: { cat: 'coc', name: 'Lavaplatos doble', ud: 2, w: 1.60, l: 0.55, h: 0.90, dmin: 2, out: [0.4, 0.15],
      parts: [B(-.8, -.27, .8, .27, 0, .9, '#d9dcdc'), B(-.74, -.22, -.04, .22, .9, .91, '#7d8b90'), B(.04, -.22, .74, .22, .9, .91, '#7d8b90')],
      sym: R(-.8, -.27, 1.6, .55) + R(-.74, -.22, .7, .44, .04) + R(.04, -.22, .7, .44, .04) },
    campana: { cat: 'coc', name: 'Campana extractora', ud: 0, w: 0.90, l: 0.50, h: 0.60, dmin: 0, out: [0, 0],
      parts: [B(-.45, -.25, .45, .25, 1.5, 1.8, SS), B(-.3, -.25, .3, .05, 1.2, 1.5, SS)],
      sym: R(-.45, -.25, .9, .5) + L('M-.3 .05H.3') },
    horno: { cat: 'coc', name: 'Horno empotrado', ud: 0, w: 0.60, l: 0.60, h: 0.60, dmin: 0, out: [0, 0],
      parts: [B(-.3, -.3, .3, .3, 0, .6, '#c9ced1'), B(-.26, -.31, .26, -.3, .1, .5, '#1f2426'), B(-.24, -.31, .24, -.3, .42, .5, '#5b6567')],
      sym: R(-.3, -.3, .6, .6) + R(-.26, -.27, .52, .3, .03) + L('M-.24 .2H.24') },
    induccion: { cat: 'coc', name: 'Estufa de inducción', ud: 0, w: 0.60, l: 0.52, h: 0.04, dmin: 0, out: [0, 0],
      parts: [B(-.3, -.26, .3, .26, 0, .04, '#1f2426'), CY(-.15, -.1, .08, .04, .05, '#3a4346'), CY(.15, -.1, .08, .04, .05, '#3a4346'), CY(-.15, .12, .08, .04, .05, '#3a4346'), CY(.15, .12, .08, .04, .05, '#3a4346')],
      sym: R(-.3, -.26, .6, .52) + C(-.15, -.1, .08) + C(.15, -.1, .08) + C(-.15, .12, .08) + C(.15, .12, .08) },
    secadora: { cat: 'coc', name: 'Secadora', ud: 3, w: 0.60, l: 0.60, h: 0.85, dmin: 2, out: [0.2, 0.25],
      parts: [B(-.3, -.3, .3, .3, 0, .85, '#e6e9ea'), CY(0, 0, .18, .85, .86, '#7d8b90')],
      sym: R(-.3, -.3, .6, .6) + C(0, 0, .18) },
    lavadora_s: { cat: 'coc', name: 'Lavadora de carga superior', ud: 3, w: 0.60, l: 0.60, h: 0.95, dmin: 2, out: [0.2, 0.25],
      parts: [B(-.3, -.3, .3, .3, 0, .95, '#e6e9ea'), B(-.28, -.3, .28, .3, .95, .96, '#4a5558'), CY(0, -.05, .18, .96, .97, '#7d8b90')],
      sym: R(-.3, -.3, .6, .6) + C(0, -.05, .18) + L('M-.3 0H.3') },
    tanque_sept: { cat: 'red', name: 'Tanque séptico', ud: 0, w: 1.20, l: 2.40, h: 1.30, dmin: 0, out: [0, 0], box: true, free: true,
      parts: [B(-.6, -1.2, .6, 1.2, 0, 1.3, '#b8c2bf')],
      sym: R(-.6, -1.2, 1.2, 2.4) + L('M-.6 0H.6') },
    valvula: { cat: 'red', name: 'Válvula de compuerta', ud: 0, w: 0.16, l: 0.16, h: 0.30, dmin: 0, out: [0, 0], free: true,
      parts: [CY(0, 0, .08, 0, .3, '#2f6db5')], sym: C(0, 0, .08) },
    hidrante: { cat: 'red', name: 'Hidrante', ud: 0, w: 0.30, l: 0.30, h: 0.90, dmin: 0, out: [0, 0], free: true,
      parts: [CY(0, 0, .12, 0, .9, '#c0392b'), CY(-.14, 0, .05, .5, .6, '#c0392b')], sym: C(0, 0, .12) + C(-.14, 0, .05) },
    mesa_r: { cat: 'mob', name: 'Mesa redonda', ud: 0, w: 1.00, l: 1.00, h: 0.76, dmin: 0, out: [0, 0], free: true,
      parts: [CY(0, 0, .5, .72, .76, WD), CY(0, 0, .06, 0, .72, DK)], sym: C(0, 0, .5) },
    silla: { cat: 'mob', name: 'Silla', ud: 0, w: 0.45, l: 0.45, h: 0.9, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.2, -.2, .2, .2, .42, .46, WD), B(-.2, .16, .2, .2, .46, .9, WD), B(-.19, -.19, -.15, -.15, 0, .42, DK), B(.15, -.19, .19, -.15, 0, .42, DK), B(-.19, .15, -.15, .19, 0, .42, DK), B(.15, .15, .19, .19, 0, .42, DK)],
      sym: R(-.2, -.2, .4, .4) + R(-.2, .16, .4, .04) },
    banco: { cat: 'mob', name: 'Banco', ud: 0, w: 0.40, l: 0.30, h: 0.45, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.2, -.15, .2, .15, .4, .45, WD), B(-.18, -.13, -.14, .13, 0, .4, DK), B(.14, -.13, .18, .13, 0, .4, DK)], sym: R(-.2, -.15, .4, .3) },
    mesa_noche: { cat: 'mob', name: 'Mesa de noche', ud: 0, w: 0.45, l: 0.40, h: 0.55, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.22, -.2, .22, .2, .45, .55, WD), B(-.2, -.18, .2, .18, .05, .45, DK)], sym: R(-.22, -.2, .44, .4) + L('M-.22 0H.22') },
    librero: { cat: 'mob', name: 'Librero', ud: 0, w: 0.80, l: 0.30, h: 2.00, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.4, -.15, .4, .15, 0, 2.0, WD), B(-.36, -.12, .36, .12, .3, .32, DK), B(-.36, -.12, .36, .12, .9, .92, DK), B(-.36, -.12, .36, .12, 1.5, 1.52, DK)],
      sym: R(-.4, -.15, .8, .3) + L('M-.4 .05H.4M-.4 -.05H.4') },
    mueble_tv: { cat: 'mob', name: 'Mueble de TV', ud: 0, w: 1.60, l: 0.40, h: 0.50, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.8, -.2, .8, .2, 0, .5, WD), B(-.78, -.18, -.02, .18, .5, .52, DK), B(.02, -.18, .78, .18, .5, .52, DK)],
      sym: R(-.8, -.2, 1.6, .4) + L('M0 -.2V.2') },
    cuna: { cat: 'mob', name: 'Cuna', ud: 0, w: 0.70, l: 1.40, h: 0.95, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.35, -.7, .35, .7, 0, .3, WL), B(-.33, -.68, .33, .68, .3, .55, '#f1f0ec'), B(-.35, .68, .35, .7, .3, .95, WL), B(-.35, -.7, -.33, .7, .55, .95, WL), B(.33, -.7, .35, .7, .55, .95, WL)],
      sym: R(-.35, -.7, .7, 1.4) + R(-.33, -.68, .66, 1.36, .05) },
    sofa_esq: { cat: 'mob', name: 'Sofá esquinero', ud: 0, w: 2.40, l: 1.60, h: 0.85, dmin: 0, out: [0, 0], free: true,
      parts: [B(-1.2, -.8, .6, -.1, .08, .42, '#556b66'), B(-1.2, -.8, -.5, .8, .08, .42, '#556b66'), B(-1.2, -.8, .6, -.1, .42, .85, '#4b5f5a'), B(-1.2, -.8, -.5, .8, .42, .85, '#4b5f5a')],
      sym: R(-1.2, -.8, 1.8, .7, .05) + R(-1.2, -.8, .7, 1.6, .05) },
    poltrona: { cat: 'mob', name: 'Poltrona', ud: 0, w: 0.80, l: 0.80, h: 0.90, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.4, -.4, .4, .4, .08, .42, '#7b5b3d'), B(-.4, .15, .4, .4, .42, .9, '#6a4d33'), B(-.4, -.4, -.3, .4, .42, .65, '#6a4d33'), B(.3, -.4, .4, .4, .42, .65, '#6a4d33')],
      sym: R(-.4, -.4, .8, .8, .08) + R(-.34, .15, .68, .25, .05) },
    ropero2: { cat: 'mob', name: 'Ropero de 2 puertas', ud: 0, w: 1.60, l: 0.60, h: 2.20, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.8, -.3, .8, .3, 0, 2.2, WD), B(-.78, -.28, -.02, .3, .05, 2.15, '#b58a5a'), B(.02, -.28, .78, .3, .05, 2.15, '#b58a5a')],
      sym: R(-.8, -.3, 1.6, .6) + L('M0 -.3V.3') },
    mesa_centro: { cat: 'mob', name: 'Mesa de centro', ud: 0, w: 0.90, l: 0.50, h: 0.40, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.45, -.25, .45, .25, .34, .4, WD), B(-.4, -.2, -.36, .2, 0, .34, DK), B(.36, -.2, .4, .2, 0, .34, DK)], sym: R(-.45, -.25, .9, .5) },
    silla_of: { cat: 'mob', name: 'Silla de oficina', ud: 0, w: 0.60, l: 0.60, h: 1.10, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.25, -.25, .25, .25, .42, .48, DK), B(-.25, .2, .25, .26, .48, 1.0, DK), CY(0, 0, .25, 0, .08, DK)],
      sym: C(0, 0, .25) + R(-.25, .2, .5, .06) },
  });
  // listas de catálogo: los nuevos quedan en su categoría
  // ---- ampliación: cocina, baño y mobiliario (medidas ajustables desde Propiedades) ----
  Object.assign(HP.FIX, {
    alacena: { cat: 'coc', name: 'Alacena (mueble superior)', ud: 0, w: 0.80, l: 0.35, h: 2.15, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.4, -.175, .4, .175, 1.45, 2.15, WD), B(-.005, -.18, .005, .18, 1.5, 2.1, DK)], sym: R(-.4, -.175, .8, .35) + L('M0 -.175V.175') },
    mueble_bajo: { cat: 'coc', name: 'Mueble bajo de cocina', ud: 0, w: 0.60, l: 0.60, h: 0.90, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.3, -.3, .3, .3, .1, .88, WD), B(-.31, -.31, .31, .31, .88, .92, '#d9d4c7')], sym: R(-.3, -.3, .6, .6) + L('M-.3 0H.3') },
    isla: { cat: 'coc', name: 'Isla de cocina', ud: 0, w: 1.60, l: 0.90, h: 0.92, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.8, -.45, .8, .45, .1, .88, WD), B(-.83, -.48, .83, .48, .88, .92, '#e3e0d8')], sym: R(-.8, -.45, 1.6, .9) + L('M-.8 0H.8') },
    mueble_bano: { cat: 'mob', name: 'Mueble de baño (lavamanos)', ud: 0, w: 0.80, l: 0.48, h: 0.85, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.4, -.24, .4, .24, .1, .8, WD), B(-.41, -.25, .41, .25, .8, .85, '#e8ecee')], sym: R(-.4, -.24, .8, .48) + L('M-.4 0H.4') },
    sofa_3: { cat: 'mob', name: 'Sofá de 3 puestos', ud: 0, w: 2.20, l: 0.90, h: 0.85, dmin: 0, out: [0, 0], free: true,
      parts: [B(-1.1, -.45, 1.1, .45, .2, .45, '#8a9a95'), B(-1.1, .3, 1.1, .45, .45, .85, '#7d8c87')], sym: R(-1.1, -.45, 2.2, .9) + L('M-1.1 .3H1.1') },
    cama_king: { cat: 'mob', name: 'Cama king', ud: 0, w: 1.80, l: 2.00, h: 0.60, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.9, -1, .9, 1, .3, .6, '#e8e4da'), B(-.95, -1.04, .95, -.96, .3, 1.0, WD)], sym: R(-.9, -1, 1.8, 2) + L('M-.9 -.9H.9') },
    comedor_6: { cat: 'mob', name: 'Comedor 6 puestos', ud: 0, w: 1.80, l: 0.90, h: 0.76, dmin: 0, out: [0, 0], free: true,
      parts: [B(-.9, -.45, .9, .45, .72, .76, WD), B(-.85, -.4, -.8, -.35, 0, .72, DK), B(.8, -.4, .85, -.35, 0, .72, DK), B(-.85, .35, -.8, .4, 0, .72, DK), B(.8, .35, .85, .4, 0, .72, DK)], sym: R(-.9, -.45, 1.8, .9) }
  });
  HP.FIXCAT = { san: 'Aparatos sanitarios', coc: 'Cocina y ropas', red: 'Red y accesorios', mob: 'Mobiliario' };
})(window.HP);
