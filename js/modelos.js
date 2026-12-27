/* Civil A3D — modelos listos para usar. Cada uno es un proyecto completo y editable:
   muros, puertas, ventanas, pisos, mobiliario, aparatos, escalera y redes (AF, AC, sanitaria, ventilación).
   Son esquemas de partida, no diseños calculados: revísalos antes de construir. */
(function (HP) {
  'use strict';
  const H = 2.6, r = v => Math.round(v * 100) / 100;
  // key, nombre, ancho, fondo, pisos, alcobas, baños, azotea, detalles
  // stair: recta | U | espiral (interior) · ext-recta | ext-U (por fuera, apartamentos)
  // rejas: ventanas y cerramiento · front: antejardín · side: patio lateral · balcon · porche
  const DEF = [
    ['compacta', 'Casa compacta con antejardín', 6, 9, 1, 2, 1, false, { front: 1, rejas: 1 }],
    ['familiar', 'Casa familiar', 7, 12, 1, 3, 2, false, {}],
    ['porche', 'Casa con porche y patio', 7, 11, 1, 3, 2, false, { porche: 1, side: 1 }],
    ['amplia', 'Casa amplia con patio', 9, 13, 1, 4, 2, false, { side: 1 }],
    ['dos', 'Casa de dos pisos con balcón', 7, 10, 2, 2, 1, false, { balcon: 1 }],
    ['balcones', 'Dos pisos con rejas, balcón y patio', 7.2, 11, 2, 3, 2, false, { balcon: 1, side: 1, front: 1, rejas: 1 }],
    ['caracol', 'Dúplex con escalera de caracol', 7.4, 11, 2, 2, 1, false, { balcon: 1, front: 1, stair: 'espiral' }],
    ['azotea', 'Dos pisos con azotea y escalera en U', 7.4, 12, 2, 3, 2, true, { balcon: 1, front: 1, rejas: 1, stair: 'U' }],
    ['esquina', 'Casa esquinera enrejada', 9, 10, 2, 3, 2, false, { side: 1, front: 1, rejas: 1 }],
    ['estudio', 'Apartaestudio', 5.6, 8, 1, 1, 1, false, {}],
    ['apto', 'Apartamento tipo con rejas', 7, 9, 1, 2, 2, false, { rejas: 1 }],
    ['duo', 'Dos apartamentos con escalera lateral', 7, 10, 2, 2, 1, false, { rejas: 1, apto: 1, stair: 'ext-recta' }],
    ['tres', 'Apartamentos de tres pisos', 7.4, 11, 3, 2, 1, false, { rejas: 1, apto: 1, stair: 'ext-U' }],
    ['edificio', 'Edificio con azotea y escalera lateral', 8, 12, 3, 3, 2, true, { apto: 1, stair: 'ext-U' }]
  ];

  HP.MODELOS = DEF.map(([key, name, W, D, floors, beds, baths, roof, x]) => ({ key, name, W, D, floors, beds, baths, roof, x }));

  HP.buildModel = function (key) {
    const m = HP.MODELOS.find(x => x.key === key), { W, D, floors, beds, baths, roof } = m;
    const P = HP.newProject(), keepP = HP.P;
    HP.P = P;
    P.name = m.name;
    P.info = Object.assign(P.info, { vivienda: m.name, plano: 'A-01', hoja: '1' });
    const nLv = floors + (roof ? 1 : 0);
    P.levels = Array.from({ length: nLv }, (_, i) => ({ id: 'L' + (i + 1), name: roof && i === floors ? 'Azotea' : 'Piso ' + (i + 1), z: r(i * (H + 0.2)), h: r(H + 0.2) }));
    P.cur = 'L1';
    let n = 0;
    const id = p => p + 'm' + (++n);
    const sp = r(W * 0.52), yB = 2.2, yK = r(Math.min(yB + 2.8, D - 3.4));
    const stairs = floors > 1 || roof;
    const bedH = D / beds;
    const x = m.x || {}, ext = /^ext/.test(x.stair || ''), stTipo = x.stair ? x.stair.replace('ext-', '') : 'recta';
    const HF = r(H + 0.2), HIERRO = '#3d4447';
    const FY = x.front ? 2.6 : 0, XR = x.side ? r(W + 2.6) : W;          // fondo del antejardín y borde del patio
    const yPatio = r(Math.max(yK + 0.9, Math.min(D - 2.9, yK + 1.2)));   // puerta al patio lateral

    // ---- detalles: rejas, losas, columnas, barandas y muretes (usan el nivel activo P.cur) ----
    const reja = (tipo, a, b, o) => { const s = HP.makeReja({ x: r(a[0]), y: r(a[1]) }, { x: r(b[0]), y: r(b[1]) }, Object.assign({ tipo, col: HIERRO, sz: 0.018, sp: 0.16, h: 1.0, z: 0 }, o)); P.solids.push(s); return s; };
    const bloque = (x1, y1, x2, y2, z, h, col, name, layer) => {
      const w = r(x2 - x1), l = r(y2 - y1);
      P.solids.push({ id: HP.uid('s'), lv: P.cur, name, layer: layer || 'SÓLIDOS', col, kind: 'poly', faces: HP.buildSolid('caja', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, HP.curLv().z + z, { w, l, h }), dims: { w, l, h }, user: true });
    };
    const losa = (x1, y1, x2, y2) => bloque(x1, y1, x2, y2, -0.17, 0.16, '#d8d2c4', 'Losa');
    const columna = (cx, cy, h) => bloque(cx - 0.09, cy - 0.09, cx + 0.09, cy + 0.09, 0, h || H, '#e9e2d3', 'Columna', 'COLUMNAS');
    // baranda que sigue la pendiente de una escalera recta que sube hacia +y
    const pasamanos = (xx, y0, len) => {
      const s = reja('ventana', [xx, y0], [xx, y0 + len], { h: 0.9, sp: 0.28 });
      s.faces.forEach(f => f.loops.forEach(L => L.forEach(pt => { pt[2] += HF * Math.max(0, Math.min(1, (pt[1] - y0) / len)) + 0.09; })));
    };
    // reja por fuera de cada ventana de la envolvente
    const rejasVentanas = (lv, env) => P.openings.filter(o => o.lv === lv && o.type === 'window' && o.sill < 1.5).forEach(o => {
      const w = env.find(q => q.id === o.wall); if (!w) return;
      const L = HP.dist(w.a, w.b), ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L, c = [w.a.x + ux * o.at, w.a.y + uy * o.at], k = o.w / 2 + 0.05;
      const off = 0.13, nx = uy * off, ny = -ux * off;
      reja('ventana', [c[0] - ux * k + nx, c[1] - uy * k + ny], [c[0] + ux * k + nx, c[1] + uy * k + ny], { z: o.sill - 0.04, h: o.h + 0.08, sp: 0.13, sz: 0.014 });
    });

    for (let i = 0; i < floors; i++) {
      const lv = 'L' + (i + 1);
      P.cur = lv;
      const wall = (a, b, ext, h) => { const w = { id: id('w'), a: { x: r(a[0]), y: r(a[1]) }, b: { x: r(b[0]), y: r(b[1]) }, t: ext ? 0.15 : 0.1, h: h || H, mat: ext ? 'pintura' : 'panete', lv }; if (ext) w.col = '#f3efe6'; P.walls.push(w); return w; };
      const len = w => HP.dist(w.a, w.b);
      const door = (w, at, ww) => P.openings.push({ id: id('o'), wall: w.id, type: 'door', at: r(Math.max(ww / 2 + 0.08, Math.min(len(w) - ww / 2 - 0.08, at))), w: ww, h: 2.1, sill: 0, style: 'lisa', frame: 'madera', lv, flip: false, open: 60 });
      const win = (w, at, ww, sill, h) => P.openings.push({ id: id('o'), wall: w.id, type: 'window', at: r(at), w: ww, h: h || 1.2, sill: sill || 0.9, style: 'corrediza', frame: 'aluminio', lv, flip: false, open: 0 });
      const fx = (type, x, y, rot) => { if (HP.FIX[type]) P.fixtures.push({ id: id('f'), type, x: r(x), y: r(y), rot: rot || 0, depth: 0, lv, aw: 0, al: 0 }); };
      const pipe = (sys, a, b, za, zb, d) => { if (HP.dist({ x: a[0], y: a[1] }, { x: b[0], y: b[1] }) < 0.02 && Math.abs(za - zb) < 0.02) return; P.pipes.push({ id: id('t'), sys, a: { x: r(a[0]), y: r(a[1]) }, b: { x: r(b[0]), y: r(b[1]) }, za, zb, d: d || HP.SYS[sys].d, slope: 0, vert: false, lv });
        const t = P.pipes[P.pipes.length - 1], L = HP.dist(t.a, t.b);
        // en la sanitaria manda la pendiente (mínimo 2 %)
        if (sys === 'SAN' && L > 0.02) { t.slope = 2; t.zb = r(za - L * t.slope / 100); } };

      // envolvente
      const south = wall([0, 0], [W, 0], 1), east = wall([W, 0], [W, D], 1), north = wall([W, D], [0, D], 1), west = wall([0, D], [0, 0], 1);
      const axis = wall([sp, 0], [sp, D], 0);
      // alcobas (columna izquierda)
      for (let b = 0; b < beds; b++) {
        const y0 = b * bedH, cy = y0 + bedH / 2;
        if (b) wall([0, y0], [sp, y0]);
        const sm = sp < 3.2 || bedH < 3;
        fx(sm ? 'cama_s' : 'cama', 1.25, cy, 90);
        fx('mesa_noche', 0.35, cy - (sm ? 0.8 : 1.0), 90);
        fx('closet', sp - 0.38, y0 + 0.75, 90);
        door(axis, y0 + bedH - 0.65, 0.8);
        win(west, D - cy, 1.2);
      }
      // baños (arriba a la izquierda de la columna derecha)
      const rw = W - sp, bw = rw / baths;
      const bathWall = wall([sp, yB], [W, yB]);
      if (baths > 1) wall([sp + bw, 0], [sp + bw, yB]);
      for (let k = 0; k < baths; k++) {
        const x0 = sp + k * bw, x1 = x0 + bw, narrow = bw < 1.9;
        fx('ducha', x0 + 0.52, 0.52, 0);
        fx('inodoro', x1 - 0.36, 0.45, 0);
        fx(narrow ? 'lavamanos' : 'lavamanos_m', x1 - (narrow ? 0.3 : 0.34), 1.35, 270);
        door(bathWall, k * bw + 0.55, 0.7);
        win(south, x0 + bw * 0.55, 0.6, 1.7, 0.5);
      }
      // cocina
      fx('lavaplatos', W - 0.36, yB + 0.72, 270);
      fx('estufa', W - 0.38, yB + 1.68, 270);
      fx('nevera', W - 0.42, Math.min(yK + 0.15, D - 3), 270);
      fx('lavadero', sp + 0.42, yB + 0.5, 90);
      fx('lavadora', sp + 0.42, yB + 1.2, 90);
      win(east, yB + 0.75, 1.0, 1.1, 0.9);
      // sala y comedor
      const free = D - yK;
      fx('sofa', W - 0.55, D - 1.5, 270);
      fx('mueble_tv', sp + 0.3, D - 1.5, 90);
      fx('mesa_centro', (sp + W) / 2, D - 1.5, 90);
      if (free > 3.6) fx(rw > 3.4 ? 'comedor_6' : 'mesa', (sp + W) / 2 + 0.15, yK + 0.7, 0);
      fx('planta', W - 0.35, D - 0.35, 0);
      // en las casas sin balcón, el piso alto lleva ventana donde abajo va la puerta
      if (!i || x.apto || x.balcon) door(north, W - sp - 0.75, 0.95); else win(north, W - sp - 0.75, 1.1);
      if (x.side && !i) door(east, yPatio, 0.85);
      win(north, W - sp / 2, Math.min(1.8, sp - 0.9));
      win(east, D - 1.6, 1.6);
      P.floors.push({ id: id('fl'), x1: 0, y1: 0, x2: W, y2: D, mat: 'ceramica', lv });

      // escalera: interior junto al eje, o por fuera para que cada apartamento quede independiente
      if (stairs && (i < floors - 1 || roof)) {
        const n = Math.round(HF / 0.18);
        if (ext) {
          if (stTipo === 'U') P.solids.push(HP.makeStairType({ x: r(W + 0.55), y: D }, { tipo: 'U', w: 0.9, h: HF, t: 0.26, dir: 'S', col: '#c9bfae' }));
          else {
            const len = r(n * 0.26), y0 = r(D - len);
            P.solids.push(HP.makeStairType({ x: r(W + 0.55), y: r(y0) }, { tipo: 'recta', w: 0.9, h: HF, t: 0.26, dir: 'N', col: '#c9bfae' }));
            pasamanos(r(W + 1.03), y0, len);
          }
        } else {
          const quita = types => { P.fixtures = P.fixtures.filter(f => !(f.lv === lv && types.includes(f.type))); };
          quita(['mueble_tv']);
          if (stTipo === 'espiral') { P.solids.push(HP.makeStairType({ x: r(sp + 1.12), y: r(D - 3.1) }, { tipo: 'espiral', w: 0.85, h: HF, dir: 'E', col: '#b98a55' })); quita(['mesa_centro']); }
          else if (stTipo === 'U') P.solids.push(HP.makeStairType({ x: r(sp + 0.55), y: r(D - 1.7) }, { tipo: 'U', w: 0.85, h: HF, t: 0.24, dir: 'S', col: '#b98a55' }));
          else {
            const y0 = r(Math.max(yB + 1.9, D - 4.9));
            P.solids.push(HP.makeStairType({ x: r(sp + 0.55), y: y0 }, { tipo: 'recta', w: 0.85, h: HF, t: 0.24, dir: 'N', col: '#b98a55' }));
            pasamanos(r(sp + 1.0), y0, r(n * 0.24));
          }
        }
      }

      // en el piso al que llega una escalera interior: sin muebles sobre el vacío y con baranda
      const huecos = ext ? [] : HP.stairHoles(P, lv);
      if (huecos.length) {
        const x0 = Math.min(...huecos.map(h => h.x0)), x1 = Math.max(...huecos.map(h => h.x1)), y0 = Math.min(...huecos.map(h => h.y0)), y1 = Math.max(...huecos.map(h => h.y1));
        P.fixtures = P.fixtures.filter(f => !(f.lv === lv && HP.FIX[f.type].cat === 'mob' && f.x > x0 - 0.3 && f.x < x1 + 0.3 && f.y > y0 - 0.3 && f.y < y1 + 0.3));
        const o = { h: 0.9, sp: 0.14 }, baranda = (a, b) => reja('ventana', a, b, o);
        baranda([x0, y0 - 0.04], [x1, y0 - 0.04]);
        if (stTipo === 'U') { // se sale por el segundo tramo, hacia el frente
          const xm = x0 + 0.89, ys = y1 - 0.85;
          baranda([x1 + 0.04, y0], [x1 + 0.04, ys]); baranda([xm, ys], [xm, y1]); baranda([x0, y1 + 0.04], [xm, y1 + 0.04]);
        } else baranda([x1 + 0.04, y0], [x1 + 0.04, y1]);
      }

      // rejas en las ventanas
      if (x.rejas) rejasVentanas(lv, [south, east, north, west]);

      // balcón al frente de las casas
      if (x.balcon && i) {
        const y1 = r(D + 1.2);
        losa(0, D + 0.07, W, y1);
        P.floors.push({ id: id('fl'), x1: 0, y1: D, x2: W, y2: y1, mat: 'ceramica', lv });
        const tipo = x.rejas ? 'lanzas' : 'ventana', o = { h: 1.0, col: x.rejas ? HIERRO : '#8a9499' };
        reja(tipo, [0.05, y1 - 0.05], [W - 0.05, y1 - 0.05], o);
        reja(tipo, [0.05, D + 0.1], [0.05, y1 - 0.05], o);
        reja(tipo, [W - 0.05, D + 0.1], [W - 0.05, y1 - 0.05], o);
        fx('planta', 0.4, D + 0.6, 0); fx('silla', W - 1.0, D + 0.6, 180);
      }

      // apartamentos: corredor de acceso que une la escalera exterior con cada puerta
      if (x.apto) {
        const y1 = r(D + 1.2), xr = r(W + (stTipo === 'U' ? 2.0 : 1.05));
        if (i) {
          losa(0, D + 0.07, xr, y1);
          P.floors.push({ id: id('fl'), x1: 0, y1: D, x2: xr, y2: y1, mat: 'ceramica', lv });
          reja('ventana', [0.05, y1 - 0.05], [xr - 0.05, y1 - 0.05], { h: 1.0 });
          reja('ventana', [0.05, D + 0.1], [0.05, y1 - 0.05], { h: 1.0 });
          reja('ventana', [xr - 0.05, D], [xr - 0.05, y1 - 0.05], { h: 1.0 });
        } else {
          P.floors.push({ id: id('fl'), x1: 0, y1: D, x2: xr, y2: y1, mat: 'adoquin', lv });
          if (floors > 1) [0.12, r(W * 0.5 - 0.6), r(xr - 0.12)].forEach(cx => columna(cx, y1 - 0.1, HF - 0.17));
        }
      }

      // redes: agua por el eje derecho, desagüe bajo placa hacia la caja de inspección
      const tx = sp + 0.2;
      pipe('AF', [tx, i ? 0.25 : D - 0.2], [tx, yB + 1.2], 0.5, 0.5, 0.75);
      for (let k = 0; k < baths; k++) {
        const x1 = sp + (k + 1) * bw;
        pipe('AF', [tx, 0.25], [x1 - 0.2, 0.25], 0.5, 0.5);
        pipe('AC', [tx + 0.1, 0.16], [sp + k * bw + 0.5, 0.16], 0.65, 0.65);
        pipe('SAN', [x1 - 0.36, 0.55], [x1 - 0.36, 1.9], -0.25, -0.29, 4);
        pipe('SAN', [sp + k * bw + 0.55, 0.55], [x1 - 0.36, 1.2], -0.19, -0.26, 2);
        pipe('SAN', [x1 - 0.2, 1.35], [x1 - 0.36, 1.35], -0.22, -0.26, 2);
        pipe('SAN', [x1 - 0.36, 1.9], [tx + 0.2, 1.9], -0.29, -0.33, 4);
        pipe('VEN', [x1 - 0.12, 0.12], [x1 - 0.12, 0.12], -0.25, 2.55, 2);
      }
      pipe('AF', [tx, yB + 0.72], [W - 0.2, yB + 0.72], 0.5, 0.5);
      pipe('AF', [tx, yB + 0.5], [sp + 0.3, yB + 0.5], 0.5, 0.5);
      // desagües de cocina y ropas: salen de la boca de cada aparato hasta el colector
      let yMax = yB + 0.72;
      P.fixtures.filter(f => f.lv === lv && ['lavaplatos', 'lavadero', 'lavadora'].includes(f.type)).forEach(f => {
        const o = HP.fixOutlet(f); yMax = Math.max(yMax, o.y);
        pipe('SAN', [o.x, o.y], [tx + 0.2, o.y], -0.22, -0.29, 2);
      });
      pipe('SAN', [tx + 0.2, yMax], [tx + 0.2, 1.9], -0.29, -0.34, 3);
      if (!i) { pipe('SAN', [tx + 0.2, 1.9], [tx + 0.2, D + 0.7], -0.35, -0.55, 4); fx('caja', tx + 0.2, D + 0.95, 0); fx('medidor', tx - 0.35, D + 0.3, 0); }
      if (floors > 1 && i < floors - 1) {
        pipe('AF', [tx, 0.25], [tx, 0.25], 0.5, H + 0.7, 1);
        pipe('SAN', [tx + 0.2, 1.9], [tx + 0.2, 1.9], H - 0.13, -0.33, 4);
      }
    }

    if (roof) {
      const lv = 'L' + (floors + 1);
      P.cur = lv;
      const wall = (a, b) => P.walls.push({ id: id('w'), a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, t: 0.12, h: 1.0, mat: 'pintura', col: '#e9e2d3', lv });
      wall([0, 0], [W, 0]); wall([W, 0], [W, D]); wall([x.apto ? r(W - 1.1) : W, D], [0, D]); wall([0, D], [0, 0]);
      if (x.apto) {
        const y1 = r(D + 1.2), xr = r(W + 2.0);
        losa(W - 1.1, D + 0.07, xr, y1);
        P.floors.push({ id: id('fl'), x1: r(W - 1.1), y1: D, x2: xr, y2: y1, mat: 'ceramica', lv });
        reja('ventana', [W - 1.1, y1 - 0.05], [xr - 0.05, y1 - 0.05], { h: 1.0 });
        reja('ventana', [xr - 0.05, D], [xr - 0.05, y1 - 0.05], { h: 1.0 });
      }
      P.floors.push({ id: id('fl'), x1: 0, y1: 0, x2: W, y2: D, mat: 'ceramica', lv });
      const fx = (type, x, y, rot) => { if (HP.FIX[type]) P.fixtures.push({ id: id('f'), type, x, y, rot: rot || 0, depth: 0, lv, aw: 0, al: 0 }); };
      fx('tanque', W - 1.1, 1.1); fx('lavadero', 0.55, 0.55); fx('planta', 0.45, D - 0.45); fx('planta', W - 0.45, D - 0.45); fx('mesa_r', W / 2, D - 2); fx('silla', W / 2 - 0.8, D - 2, 90); fx('silla', W / 2 + 0.8, D - 2, 270);
      { const o = HP.fixOutlet(P.fixtures.find(f => f.lv === lv && f.type === 'lavadero')), L = HP.dist(o, { x: sp + 0.4, y: 1.9 });
        P.pipes.push({ id: id('t'), sys: 'SAN', a: { x: r(o.x), y: r(o.y) }, b: { x: r(sp + 0.4), y: 1.9 }, za: -0.22, zb: r(-0.22 - L * 0.02), d: 2, slope: 2, vert: false, lv });
        P.pipes.push({ id: id('t'), sys: 'SAN', a: { x: r(sp + 0.4), y: 1.9 }, b: { x: r(sp + 0.4), y: 1.9 }, za: r(-0.22 - L * 0.02), zb: r(-H - 0.53), d: 3, slope: 0, vert: false, lv }); }
      const pp = (a, b, za, zb, l) => P.pipes.push({ id: id('t'), sys: 'AF', a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, za, zb, d: 1, slope: 0, vert: false, lv: l });
      pp([sp + 0.2, 0.25], [sp + 0.2, 0.25], 0.5, H + 0.5, 'L' + floors);
      pp([sp + 0.2, 0.25], [W - 1.1, 0.25], 0.3, 0.3, lv); pp([W - 1.1, 0.25], [W - 1.1, 0.7], 0.3, 0.3, lv); pp([sp + 0.2, 0.55], [0.55, 0.55], 0.5, 0.5, lv);
    }
    // ---- exteriores en el primer piso: antejardín, patio lateral y porche ----
    P.cur = 'L1';
    {
      const lv = 'L1';
      const piso = (x1, y1, x2, y2, mat) => P.floors.push({ id: id('fl'), x1: r(x1), y1: r(y1), x2: r(x2), y2: r(y2), mat, lv });
      const fx = (type, xx, yy, rot) => { if (HP.FIX[type]) P.fixtures.push({ id: id('f'), type, x: r(xx), y: r(yy), rot: rot || 0, depth: 0, lv, aw: 0, al: 0 }); };
      // lindero: murete con reja encima, o tapia si el modelo no lleva rejas
      const lindero = (a, b) => {
        const h = x.rejas ? 0.45 : 1.1;
        P.walls.push({ id: id('w'), a: { x: r(a[0]), y: r(a[1]) }, b: { x: r(b[0]), y: r(b[1]) }, t: 0.12, h, mat: 'pintura', col: '#d9cbb3', lv });
        if (x.rejas) reja('lanzas', a, b, { z: h, h: 1.15 });
      };
      if (x.side) {
        piso(W, 0, XR, D, 'grama');
        piso(W, yPatio - 1.3, XR, yPatio + 1.3, 'adoquin');
        fx('mesa_r', W + 1.45, yPatio, 0); fx('silla', W + 1.45, yPatio - 0.8, 0); fx('silla', W + 1.45, yPatio + 0.8, 180);
        [0.5, 1.9, D - 0.6].forEach(yy => fx('planta', XR - 0.45, yy, 0));
        lindero([W, 0], [XR, 0]); lindero([XR, 0], [XR, D + FY]);
        if (!x.front) lindero([XR, D], [W, D]);
      }
      if (x.front) {
        const y1 = r(D + FY), g0 = r(sp + 0.15), g1 = r(sp + 1.4);
        piso(0, D, XR, y1, 'grama');
        piso(g0, D, g1, y1, 'adoquin');
        lindero([0, D], [0, y1]); lindero([0, y1], [g0, y1]); lindero([g1, y1], [XR, y1]);
        if (!x.side) lindero([W, D], [W, y1]);
        if (x.rejas) { reja('entrada', [g0, y1], [g1, y1], { h: 1.75 }); columna(g0, y1, 1.95); columna(g1, y1, 1.95); }
        fx('planta', 0.45, y1 - 0.45, 0); fx('planta', XR - 0.45, y1 - 0.45, 0); fx('planta', 1.3, y1 - 0.45, 0);
      }
      if (x.porche) {
        const y1 = r(D + 1.9);
        piso(0, D, W, y1, 'adoquin');
        [0.15, r(W / 2 - 0.55), r(W - 0.15)].forEach(cx => columna(cx, y1 - 0.15, 2.45));
        bloque(0, y1 - 0.25, W, y1 - 0.05, 2.45, 0.14, '#b98a55', 'Viga del porche');
        for (let xx = 0.1; xx < W; xx += 0.55) bloque(xx, D + 0.08, xx + 0.08, y1, 2.59, 0.08, '#b98a55', 'Pérgola');
        fx('planta', 0.45, D + 0.55, 0); fx('mesa_r', W - 1.4, D + 0.95, 0); fx('silla', W - 2.15, D + 0.95, 90); fx('silla', W - 0.65, D + 0.95, 270);
      }
    }

    // los que tienen fachada o exteriores se muestran desde el frente
    if (Object.keys(x).length) P.vista = 216;
    P.cur = 'L1';
    HP.tidyWater(P);
    P.pipes.forEach(HP.normPipe);
    // las cotas sanitarias bajan en cadena: ningún tramo arranca por encima de lo que le llega
    for (let k = 0; k < 6; k++) P.pipes.filter(t => t.sys === 'SAN').forEach(t => {
      const lz = HP.lvZ(t);
      const llegan = P.pipes.filter(q => q !== t && q.sys === 'SAN' && HP.dist(q.b, t.a) < 0.03).map(q => HP.lvZ(q) + q.zb).filter(z => Math.abs(z - (lz + t.za)) < 0.6);
      if (!llegan.length) return;
      const z = r(Math.min(...llegan) - lz); if (z < t.za - 1e-3) { t.za = z; HP.normPipe(t); }
    });
    HP.P = keepP;
    return P;
  };

  HP.modelExtras = m => { const x = m.x || {}; return [x.apto ? 'apartamentos independientes' : '', /^ext/.test(x.stair || '') ? 'escalera exterior' : (m.floors > 1 || m.roof ? 'escalera ' + ({ U: 'en U', espiral: 'de caracol' }[x.stair] || 'recta') : ''), x.rejas ? 'rejas' : '', x.balcon ? 'balcón' : '', x.front ? 'antejardín' : '', x.side ? 'patio lateral' : '', x.porche ? 'porche' : ''].filter(Boolean).join(', '); };
  HP.modelInfo = m => `${m.floors} piso${m.floors > 1 ? 's' : ''}${m.roof ? ' + azotea' : ''} · ${m.beds * m.floors} alcoba${m.beds * m.floors > 1 ? 's' : ''} · ${m.baths * m.floors} baño${m.baths * m.floors > 1 ? 's' : ''} · ${m.W} × ${m.D} m`;
})(window.HP);

/* Casita de portada: la casa familiar de un piso con jardín, sendero y terraza */
(function (HP) {
  'use strict';
  HP.buildPortada = function () {
    const p = HP.buildModel('familiar'), W = 7, D = 12;
    p.name = 'Casa de portada';
    const fl = (x1, y1, x2, y2, mat) => p.floors.push({ id: 'pt' + p.floors.length, x1, y1, x2, y2, mat, lv: 'L1' });
    fl(-1.1, -2.6, W + 1.1, 0, 'grama'); fl(-1.1, 0, 0, D, 'grama'); fl(W, 0, W + 1.1, D, 'grama');
    // frente: sendero hasta la puerta (eje central-derecho) entre dos jardines
    const dx = 4.39;                      // eje de la puerta principal
    fl(-1.1, D, dx - 0.7, D + 1.9, 'grama'); fl(dx - 0.7, D, dx + 0.7, D + 1.9, 'adoquin'); fl(dx + 0.7, D, W + 1.1, D + 1.9, 'grama');
    const fx = (type, x, y, rot) => { if (HP.FIX[type]) p.fixtures.push({ id: 'ptx' + p.fixtures.length, type, x, y, rot: rot || 0, depth: 0, lv: 'L1', aw: 0, al: 0, ext: true }); };
    [[-0.6, -1.9], [-0.6, 2.4], [-0.6, 6], [-0.6, 9.6], [W + 0.6, -1.9], [W + 0.6, 4], [W + 0.6, 8.6], [0.4, D + 1.3], [1.7, D + 1.3], [W + 0.6, D + 1.3]].forEach(([x, y]) => fx('planta', x, y));
    fx('mesa_r', 3.4, -1.35); fx('silla', 2.5, -1.35, 90); fx('silla', 4.3, -1.35, 270);
    return p;
  };
})(window.HP);
