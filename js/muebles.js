/* Civil A3D — mobiliario y muebles de cocina con piezas detalladas (3D e isométrica) y símbolos de planta.
   Las piezas se generan con las medidas reales del catálogo (HP.FIX[tipo].w / .l / .h), así que siempre encajan.
   Convención: el frente del mueble es y negativa; la espalda (lado del muro) es y positiva. */
(function (HP) {
  'use strict';
  const WD = '#9a6a3f', WDK = '#6d462a', WDL = '#c79a66', ZOC = '#4b5250', CR = '#a9b4b8', CH = '#c3cccf', CAB = '#ebe7de', CAB2 = '#d9d3c5', INOX = '#c3cacc', GRN = '#6f8a83', GRN_D = '#56706a', GRN_L = '#8fa9a2', BLANCO = '#f4f3ef', ALMOH = '#e4e1d8', NEG = '#2b3335', VERDE = '#4f7a52', TIESTO = '#b9704a';
  const R = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''}/>`;
  const C = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  const L = d => `<path d="${d}" fill="none"/>`;

  // ---- piezas base reutilizables ----
  // gabinete con puertas (n) o cajones (d), tope opcional
  function cabinet(w, l, h, o) {
    o = o || {};
    const W2 = w / 2, L2 = l / 2, p = [];
    const body = o.body || CAB, door = o.door || CAB2, top = o.top;
    p.push(['b', -W2 + .01, -L2 + .01, W2 - .01, L2 - .01, .1, h - .04, body]);
    p.push(['b', -W2 + .03, -L2 + .03, W2 - .03, L2 - .03, 0, .1, ZOC]);
    p.push(['b', -W2, -L2, W2, L2, h - (top ? .04 : 0), h, top || body]);
    const n = o.doors || 0, dr = o.drawers || 0;
    const fw = (w - .04) / Math.max(1, n || 1);
    const ztop = top ? h - .04 : h;
    if (n) {
      for (let i = 0; i < n; i++) {
        const x0 = -W2 + .02 + i * fw, x1 = x0 + fw - .01;
        p.push(['b', x0, -L2 - .012, x1, -L2 + .012, .12, ztop - .03, door]);
        const hx = o.handles === 'knob' ? (i % 2 ? x0 + .03 : x1 - .03) : (x0 + x1) / 2;
        if (o.handles === 'bar') p.push(['b', hx - .09, -L2 - .03, hx + .09, -L2 - .014, ztop - .14, ztop - .12, CR]);
        else p.push(['b', hx - .012, -L2 - .03, hx + .012, -L2 - .014, ztop - .2, ztop - .17, CR]);
      }
    }
    if (dr) {
      const dh = (ztop - .12) / dr;
      for (let i = 0; i < dr; i++) {
        const z0 = .12 + i * dh, z1 = z0 + dh - .01;
        p.push(['b', -W2 + .02, -L2 - .012, W2 - .02, -L2 + .012, z0, z1, door]);
        p.push(['b', -.09, -L2 - .03, .09, -L2 - .014, z1 - .05, z1 - .03, CR]);
      }
    }
    // símbolo de planta: contorno + divisiones de puertas
    let sym = R(-W2, -L2, w, l, .02);
    for (let i = 1; i < n; i++) { const x = -W2 + .02 + i * fw - .005; sym += L(`M${x.toFixed(3)} ${-L2}V${L2}`); }
    if (dr) sym += L(`M${-W2} ${-L2 + l * .35}H${W2}`);
    return { parts: p, sym };
  }

  // cama (doble, sencilla o king). Cabecera en la espalda (y positiva)
  function bed(w, l, o) {
    o = o || {};
    const W2 = w / 2, L2 = l / 2, p = [];
    p.push(['b', -W2 + .02, -L2 + .02, W2 - .02, L2 - .08, .12, .32, WDL]);     // base
    p.push(['b', -W2 + .02, -L2 + .02, W2 - .02, L2 - .08, 0, .12, ZOC]);       // patas (zócalo)
    p.push(['b', -W2 + .05, -L2 + .08, W2 - .05, L2 - .12, .32, .52, BLANCO]);   // colchón
    p.push(['p', -W2 + .08, -L2 + .12, W2 - .08, L2 - .16, .521, ALMOH]);       // superficie acolchada
    p.push(['b', -W2 + .02, -L2 + .05, W2 - .02, -L2 + .5, .52, .57, o.cobija || '#8fa9a2']); // cobija doblada
    p.push(['b', -W2 + .02, -L2 + .05, W2 - .02, -L2 + .5, .57, .575, '#7b9893']);
    p.push(['b', -W2, L2 - .08, W2, L2, 0, 1.0, WDK]);                          // cabecera
    const pw = (w - .3) / (o.pillows || 2);
    for (let i = 0; i < (o.pillows || 2); i++) {
      const x0 = -W2 + .1 + i * (pw + .03);
      p.push(['b', x0, L2 - .45, x0 + pw - .04, L2 - .14, .52, .64, '#ffffff']);
    }
    const sym = R(-W2, -L2, w, l, .02) + R(-W2 + .04, L2 - .45, (w - .3) / 2 - .02, .3, .05) + R(W2 - (w - .3) / 2 + .02, L2 - .45, (w - .3) / 2 - .02, .3, .05) + L(`M${-W2} ${-L2 + .5}H${W2}`);
    return { parts: p, sym };
  }

  // sofá (rectangular). Respaldo en la espalda (y positiva). n = cojines de asiento
  function sofa(w, l, n) {
    n = n || 2;
    const W2 = w / 2, L2 = l / 2, p = [], arm = .16, back = .26;
    p.push(['b', -W2, -L2, W2, L2 - back, .08, .42, GRN]);                       // base
    p.push(['b', -W2, L2 - back, W2, L2, .08, .86, GRN_D]);                      // respaldo
    p.push(['b', -W2, -L2, -W2 + arm, L2, .08, .64, GRN_D]);                     // brazo izq.
    p.push(['b', W2 - arm, -L2, W2, L2, .08, .64, GRN_D]);                       // brazo der.
    const inner = w - 2 * arm, cw = inner / n;
    for (let i = 0; i < n; i++) {
      const x0 = -W2 + arm + i * cw + .01, x1 = x0 + cw - .02;
      p.push(['b', x0, -L2 + .03, x1, L2 - back - .02, .42, .53, GRN_L]);        // cojín de asiento
      p.push(['b', x0 + .02, L2 - back - .02, x1 - .02, L2 - .04, .53, .7, GRN_L]); // cojín de espalda
    }
    p.push(['b', -W2 + .05, -L2 + .05, -W2 + .09, -L2 + .08, 0, .08, ZOC]);      // patas
    p.push(['b', W2 - .09, -L2 + .05, W2 - .05, -L2 + .08, 0, .08, ZOC]);
    let sym = R(-W2, -L2, w, l, .06) + R(-W2 + arm, -L2 + .03, inner, l - back - .05, .04);
    for (let i = 1; i < n; i++) sym += L(`M${(-W2 + arm + i * cw).toFixed(3)} ${-L2 + .03}V${L2 - back - .02}`);
    return { parts: p, sym };
  }

  // mesa con sillas: sillas en ambos lados largos (k por lado)
  function diningSet(w, l, k) {
    const W2 = w / 2, L2 = l / 2, p = [], s = [];
    p.push(['b', -W2 + .05, -L2 + .05, W2 - .05, L2 - .05, .72, .76, WDK]);   // tablero
    p.push(['p', -W2 + .08, -L2 + .08, W2 - .08, L2 - .08, .761, WD]);
    [[-W2 + .08, -L2 + .08], [W2 - .08, -L2 + .08], [-W2 + .08, L2 - .08], [W2 - .08, L2 - .08]].forEach(([x, y]) => p.push(['b', x - .03, y - .03, x + .03, y + .03, 0, .72, WDK]));
    const chair = (cx, cy, ang) => {  // silla orientada hacia la mesa (ang 0 = frente hacia +y)
      const a = ang * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), T = (x, y) => [cx + x * c - y * sn, cy + x * sn + y * c];
      const q = (x0, y0, x1, y1, z0, z1, col) => { const A = T(x0, y0), B = T(x1, y1); p.push(['b', Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1]), z0, z1, col]); };
      q(-.2, -.2, .2, .2, .42, .46, WDL); q(-.2, -.2, .2, -.16, .46, .9, WDL); q(-.2, -.2, -.16, .2, 0, .42, WDK); q(.16, -.2, .2, .2, 0, .42, WDK);
      q(-.16, .16, -.12, .2, 0, .42, WDK); q(.12, .16, .16, .2, 0, .42, WDK);
    };
    const spread = (n, len) => Array.from({ length: n }, (_, i) => -len / 2 + len * (i + .5) / n);
    spread(k, w - .4).forEach(x => { chair(x, -L2 - .3, 0); chair(x, L2 + .3, 180); });
    let sym = R(-W2, -L2, w, l, .03) + R(-W2 - .3, -L2 - .45, w + .6, .3, .05) + R(-W2 - .3, L2 + .15, w + .6, .3, .05);
    return { parts: p, sym };
  }

  // silla suelta (respaldo en y positiva)
  function silla(w, l, h) {
    const W2 = w / 2, L2 = l / 2, p = [];
    p.push(['b', -W2 + .02, -L2 + .02, W2 - .02, L2 - .02, .44, .48, WDL]);   // asiento
    p.push(['b', -W2 + .03, L2 - .08, W2 - .03, L2 - .03, .48, h, WDK]);       // respaldo
    [[-W2 + .03, -L2 + .03], [W2 - .05, -L2 + .03], [-W2 + .03, L2 - .07], [W2 - .05, L2 - .07]].forEach(([x, y]) => p.push(['b', x, y, x + .03, y + .03, 0, .44, WDK]));
    return { parts: p, sym: R(-W2, -L2, w, l, .03) + L(`M${-W2} ${L2 - .06}H${W2}`) };
  }

  // mesa de centro / de noche / escritorio: tablero con patas o cajonera
  function table(w, l, h, o) {
    o = o || {};
    const W2 = w / 2, L2 = l / 2, p = [], t = o.top || WDL;
    p.push(['b', -W2, -L2, W2, L2, h - .05, h, t]);                              // tablero
    if (o.drawers) {
      p.push(['b', -W2 + .05, -L2 + .03, W2 - .05, L2 - .03, .15, h - .06, CAB2]);
      p.push(['b', -.06, -L2 - .01, .06, -L2 + .01, h - .18, h - .14, CR]);
    }
    [[-W2 + .05, -L2 + .05], [W2 - .05, -L2 + .05], [-W2 + .05, L2 - .05], [W2 - .05, L2 - .05]].forEach(([x, y]) => p.push(['b', x - .025, y - .025, x + .025, y + .025, 0, h - .05, WDK]));
    return { parts: p, sym: R(-W2, -L2, w, l, .02) + (o.drawers ? L(`M${-W2 + .05} ${-L2 + .03}H${W2 - .05}`) : '') };
  }

  // mueble de TV: cuerpo bajo con cajones + pantalla
  function mueble_tv(w, l, h) {
    const c = cabinet(w, l, h, { drawers: 2, body: WDL, door: WD, top: WDK });
    const p = c.parts.slice();
    p.push(['b', -w * .4, L2o(l) - .08, w * .4, L2o(l) - .05, h + .05, h + .45, NEG]);   // pantalla (apoyada atrás)
    p.push(['b', -w * .07, L2o(l) - .15, w * .07, L2o(l) - .08, h + .05, h + .06, NEG]);
    return { parts: p, sym: c.sym };
  }
  const L2o = l => l / 2;

  // librero: estantes con libros de colores
  function librero(w, l, h) {
    const W2 = w / 2, L2 = l / 2, p = [], cols = ['#8e3b32', '#2f5d7a', '#c79a2b', '#4f7a52', '#5b4a7c', '#b9704a'];
    p.push(['b', -W2, -L2, -W2 + .03, L2, 0, h, WDL]); p.push(['b', W2 - .03, -L2, W2, L2, 0, h, WDL]);
    p.push(['b', -W2, L2 - .02, W2, L2, 0, h, WDK]);
    for (let i = 0; i <= 4; i++) p.push(['b', -W2 + .03, -L2, W2 - .03, L2 - .02, i * h / 4 - .01, i * h / 4 + .02, WDL]);
    for (let r = 0; r < 4; r++) { let x = -W2 + .06, k = 0; while (x < W2 - .15) { const bw = .025 + ((r * 7 + k * 3) % 4) * .008, bh = h / 4 - .08 - ((k + r) % 3) * .03; p.push(['b', x, -L2 + .06, x + bw, -L2 + .2, r * h / 4 + .03, r * h / 4 + .03 + bh, cols[(r + k) % cols.length]]); x += bw + .005; k++; } }
    return { parts: p, sym: R(-W2, -L2, w, l, .02) + L(`M${-W2} 0H${W2}`) };
  }

  // planta (maceta con follaje)
  function planta(w, l, h) {
    const p = [['c', 0, 0, w * .28, 0, .3, TIESTO]];
    p.push(['c', 0, 0, w * .25, .26, .3, '#7a3f22']);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.push(['c', Math.cos(a) * w * .2, Math.sin(a) * w * .2, w * .18, .3, h * (.55 + (i % 2) * .15), VERDE]); }
    p.push(['c', 0, 0, w * .2, .3, h, '#3f6b43']);
    return { parts: p, sym: C(0, 0, w / 2) + C(0, 0, w * .3) + C(0, 0, w * .12) };
  }

  // mueble de baño: lavamanos sobre gabinete
  function vanity(w, l, h) {
    const c = cabinet(w, l, h - .05, { doors: 2, body: CAB, door: CAB2, top: '#e9e4da', handles: 'knob' });
    const p = c.parts.slice();
    p.push(['e', 0, -.04, Math.min(w * .3, .26), Math.min(l * .3, .2), h - .05, h - .04, INOX]);
    p.push(['e', 0, -.04, Math.min(w * .22, .2), Math.min(l * .22, .15), h - .045, h - .044, '#9fb2b6']);
    p.push(['c', 0, l * .3, .02, h - .05, h + .12, CR]);
    return { parts: p, sym: c.sym + C(0, -.04, Math.min(w * .25, .22)) };
  }

  // alacena (aérea), mueble bajo y isla con cajones y puertas
  function alacena(w, l, h) { return cabinet(w, l, h, { doors: Math.max(2, Math.round(w / .4)), handles: 'bar', body: CAB, door: CAB2 }); }
  function mueble_bajo(w, l, h) { return cabinet(w, l, h - .04, { doors: Math.max(2, Math.round(w / .45)), handles: 'bar', body: CAB, door: CAB2, top: '#3e4644' }); }
  function isla(w, l, h) { return cabinet(w, l, h - .04, { doors: Math.max(2, Math.round(w / .5)), handles: 'bar', body: CAB, door: CAB2, top: '#dfe3e3' }); }

  function clos(w, l, h, doors) { return cabinet(w, l, h, { doors, handles: 'knob', body: WDL, door: WD }); }

  const BUILD = {
    cama: T => bed(T.w, T.l, { pillows: 2 }),
    cama_s: T => bed(T.w, T.l, { pillows: 1 }),
    cama_king: T => bed(T.w, T.l, { pillows: 2 }),
    cuna: T => {   // cuna: colchón con barrotes laterales y de cabecera
      const b = bed(T.w, T.l, { pillows: 0 }), W2 = T.w / 2, L2 = T.l / 2;
      for (let i = 0; i <= 6; i++) { const x = -W2 + .04 + i * (T.w - .08) / 6; b.parts.push(['b', x - .012, -L2 + .03, x + .012, L2 - .03, .52, .95, WDL]); }
      b.parts.push(['b', -W2, -L2 + .03, W2, -L2 + .08, .9, .95, WDL]);
      b.parts.push(['b', -W2, L2 - .08, W2, L2 - .03, .9, .95, WDL]);
      return b;
    },
    sofa: T => sofa(T.w, T.l, 2),
    sofa_3: T => sofa(T.w, T.l, 3),
    sofa_esq: T => sofa(T.w, T.l, 2),
    poltrona: T => sofa(T.w, T.l, 1),
    mesa: T => diningSet(T.w, T.l, 2),
    comedor_6: T => diningSet(T.w, T.l, 3),
    silla: T => silla(T.w, T.l, T.h),
    banco: T => table(T.w, T.l, T.h, {}),
    mesa_centro: T => table(T.w, T.l, T.h, { top: WDL }),
    mesa_noche: T => table(T.w, T.l, T.h, { drawers: true }),
    escritorio: T => table(T.w, T.l, T.h, { drawers: true, top: WDL }),
    closet: T => clos(T.w, T.l, T.h, 2),
    ropero2: T => clos(T.w, T.l, T.h, 3),
    librero: T => librero(T.w, T.l, T.h),
    mueble_tv: T => mueble_tv(T.w, T.l, T.h),
    planta: T => planta(T.w, T.l, T.h),
    mueble_bano: T => vanity(T.w, T.l, T.h),
    alacena: T => alacena(T.w, T.l, T.h),
    mueble_bajo: T => mueble_bajo(T.w, T.l, T.h),
    isla: T => isla(T.w, T.l, T.h)
  };

  Object.keys(BUILD).forEach(k => {
    const T = HP.FIX[k]; if (!T) return;
    const r = BUILD[k](T);
    HP.FIX[k] = Object.assign({}, T, { parts: r.parts, sym: r.sym });
  });
})(window.HP);
