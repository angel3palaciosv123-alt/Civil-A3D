// Geometría de columnas y sólidos creados por el usuario (caras poly en metros, coordenadas absolutas)
(function (HP) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const r4 = v => Math.round(v * 1e4) / 1e4;

  // Añade una cara orientada según la dirección deseada (want); evita caras con normal invertida
  function addFace(faces, pts, want) {
    let n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    let P = pts;
    if (dot(n, want) < 0) { P = pts.slice().reverse(); n = n.map(c => -c); }
    faces.push({ n: n.map(r4), loops: [P.map(q => q.map(r4))] });
  }
  const ctr = pts => pts.reduce((s, q) => [s[0] + q[0] / pts.length, s[1] + q[1] / pts.length], [0, 0]);

  // Prisma sobre una base poligonal (puntos [x,y] en orden). Si hueco: pared de espesor t y tapa abierta arriba
  function prism(base, z0, z1, hollow, t) {
    const faces = [], c = ctr(base), n = base.length;
    const shrink = k => base.map(q => [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]);
    const outer = base.map(q => [q[0], q[1], z0]), outerTop = base.map(q => [q[0], q[1], z1]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = base[i], b = base[j];
      const mid = [(a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1], 0];
      addFace(faces, [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], mid);
    }
    addFace(faces, outer, [0, 0, -1]);
    if (!hollow) { addFace(faces, outerTop, [0, 0, 1]); return faces; }
    // interior: base reducida por el espesor (aproximado por escala radial)
    const size = Math.min(...base.map(q => Math.hypot(q[0] - c[0], q[1] - c[1])));
    const k = Math.max(0.05, 1 - t / Math.max(size, 1e-3));
    const inner = shrink(k), zi = z0 + t;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      // tapa superior: anillo entre el perímetro exterior y el interior
      addFace(faces, [[base[i][0], base[i][1], z1], [base[j][0], base[j][1], z1], [inner[j][0], inner[j][1], z1], [inner[i][0], inner[i][1], z1]], [0, 0, 1]);
      // pared interior: normal hacia el hueco
      const mid = [(inner[i][0] + inner[j][0]) / 2 - c[0], (inner[i][1] + inner[j][1]) / 2 - c[1], 0];
      addFace(faces, [[inner[i][0], inner[i][1], zi], [inner[j][0], inner[j][1], zi], [inner[j][0], inner[j][1], z1], [inner[i][0], inner[i][1], z1]], mid.map(v => -v));
    }
    addFace(faces, inner.map(q => [q[0], q[1], zi]), [0, 0, 1]);
    return faces;
  }

  function circlePts(cx, cy, r, n) { return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }); }
  function rectPts(cx, cy, w, l) { return [[cx - w / 2, cy - l / 2], [cx + w / 2, cy - l / 2], [cx + w / 2, cy + l / 2], [cx - w / 2, cy + l / 2]]; }

  function sphere(cx, cy, z, r, sign) {
    const faces = [], LA = 10, LO = 18, sg = sign || 1, P = (la, lo) => { const a = Math.PI * la / LA, b = 2 * Math.PI * lo / LO; return [cx + r * Math.sin(a) * Math.cos(b), cy + r * Math.sin(a) * Math.sin(b), z + r + r * Math.cos(a)]; };
    const C = [cx, cy, z + r];
    for (let la = 0; la < LA; la++) for (let lo = 0; lo < LO; lo++) {
      const p00 = P(la, lo), p01 = P(la, lo + 1), p10 = P(la + 1, lo), p11 = P(la + 1, lo + 1);
      const want = sub([(p00[0] + p11[0]) / 2, (p00[1] + p11[1]) / 2, (p00[2] + p11[2]) / 2], C).map(v => v * sg);
      if (la === 0) addFace(faces, [p00, p11, p10], want);
      else if (la === LA - 1) addFace(faces, [p00, p01, p10], want);
      else addFace(faces, [p00, p01, p11, p10], want);
    }
    return faces;
  }
  // Barra cuadrada de sección sz entre p y q (6 caras). Se usa para las rejas.
  function bar3(faces, p, q, sz) {
    const u = norm(sub(q, p)); let rf = [0, 0, 1]; if (Math.abs(dot(u, rf)) > 0.95) rf = [1, 0, 0];
    const v = norm(cross(u, rf)), w = norm(cross(u, v)), c = [];
    for (const P of [p, q]) for (const sv of [-1, 1]) for (const sw of [-1, 1]) c.push([P[0] + (sv * v[0] + sw * w[0]) * sz, P[1] + (sv * v[1] + sw * w[1]) * sz, P[2] + (sv * v[2] + sw * w[2]) * sz]);
    const k = (i, j, m) => c[i * 4 + j * 2 + m];
    const Q = [[k(0, 0, 0), k(0, 0, 1), k(0, 1, 1), k(0, 1, 0)], [k(1, 0, 0), k(1, 1, 0), k(1, 1, 1), k(1, 0, 1)], [k(0, 0, 0), k(1, 0, 0), k(1, 0, 1), k(0, 0, 1)],
      [k(0, 1, 0), k(0, 1, 1), k(1, 1, 1), k(1, 1, 0)], [k(0, 0, 0), k(0, 1, 0), k(1, 1, 0), k(1, 0, 0)], [k(0, 0, 1), k(1, 0, 1), k(1, 1, 1), k(0, 1, 1)]];
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
    Q.forEach(F => { const cen = [0, 1, 2].map(i => F.reduce((t, pt) => t + pt[i], 0) / 4); addFace(faces, F, sub(cen, mid)); });
  }

  // Figuras disponibles para la herramienta Sólido
  HP.SOLFIG = { caja: 'Caja', cilindro: 'Cilindro', prisma: 'Prisma triangular', piramide: 'Pirámide cuadrada', esfera: 'Esfera' };

  // Crea un sólido en el punto pt (centro en planta) apoyado sobre z0
  HP.buildSolid = function (kind, pt, z0, o) {
    const w = Math.max(0.05, +o.w || 0.5), l = Math.max(0.05, +o.l || w), h = Math.max(0.05, +o.h || 0.5), t = Math.min(+o.t || 0.05, w / 3);
    const hollow = !!o.hollow;
    let faces, name;
    if (kind === 'columna') {
      name = o.round ? 'Columna redonda' : 'Columna cuadrada';
      faces = o.round ? prism(circlePts(pt.x, pt.y, w / 2, 32), z0, z0 + h, false, 0) : prism(rectPts(pt.x, pt.y, w, w), z0, z0 + h, false, 0);
    } else if (kind === 'caja') { name = hollow ? 'Caja hueca' : 'Caja'; faces = prism(rectPts(pt.x, pt.y, w, l), z0, z0 + h, hollow, t); }
    else if (kind === 'cilindro') { name = hollow ? 'Cilindro hueco' : 'Cilindro'; faces = prism(circlePts(pt.x, pt.y, w / 2, 32), z0, z0 + h, hollow, t); }
    else if (kind === 'prisma') { name = hollow ? 'Prisma hueco' : 'Prisma triangular'; const R = w / 2, tri = [0, 1, 2].map(i => { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; return [pt.x + R * Math.cos(a), pt.y + R * Math.sin(a)]; }); faces = prism(tri, z0, z0 + h, hollow, t); }
    else if (kind === 'piramide') {
      name = hollow ? 'Pirámide hueca' : 'Pirámide cuadrada';
      const B = rectPts(pt.x, pt.y, w, w), apex = [pt.x, pt.y, z0 + h];
      faces = [];
      for (let i = 0; i < 4; i++) { const a = B[i], b = B[(i + 1) % 4]; const mid = [(a[0] + b[0]) / 2 - pt.x, (a[1] + b[1]) / 2 - pt.y, 0]; addFace(faces, [[a[0], a[1], z0], [b[0], b[1], z0], apex], mid); }
      if (!hollow) addFace(faces, B.map(q => [q[0], q[1], z0]), [0, 0, -1]);
      else {
        // cáscara: pared interior hacia dentro, base abierta con su anillo
        const kk = Math.max(0.05, 1 - t / (w / 2)), Bi = B.map(q => [pt.x + (q[0] - pt.x) * kk, pt.y + (q[1] - pt.y) * kk]), ai = [pt.x, pt.y, z0 + h - t * 1.6];
        for (let i = 0; i < 4; i++) { const a = Bi[i], b = Bi[(i + 1) % 4]; const mid = [(a[0] + b[0]) / 2 - pt.x, (a[1] + b[1]) / 2 - pt.y, 0]; addFace(faces, [[a[0], a[1], z0], [b[0], b[1], z0], ai], mid.map(v => -v)); }
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; addFace(faces, [[B[i][0], B[i][1], z0], [B[j][0], B[j][1], z0], [Bi[j][0], Bi[j][1], z0], [Bi[i][0], Bi[i][1], z0]], [0, 0, -1]); }
      }
    }
    else if (kind === 'esfera') {
      name = 'Esfera'; const Rr = w / 2;
      faces = sphere(pt.x, pt.y, z0, Rr, 1);
      if (hollow) faces = faces.concat(sphere(pt.x, pt.y, z0 + t, Rr - t, -1));
    }
    else throw new Error('figura desconocida');
    return faces;
  };
  HP.solidName = kind => ({ columna: 'Columna', caja: 'Caja', cilindro: 'Cilindro', prisma: 'Prisma triangular', piramide: 'Pirámide cuadrada', esfera: 'Esfera' })[kind] || 'Sólido';

  // Objeto de sólido listo para guardar en HP.P.solids
  HP.makeSolid = function (kind, pt, o) {
    const z0 = HP.curLv().z, faces = HP.buildSolid(kind, pt, z0, o);
    const isCol = kind === 'columna';
    const name = isCol ? (o.round ? 'Columna redonda' : 'Columna') : HP.solidName(kind) + (o.hollow && ['caja', 'cilindro', 'prisma'].includes(kind) ? ' hueco' : '');
    return { id: HP.uid('s'), lv: HP.P.cur, name, layer: isCol ? 'COLUMNAS' : 'SÓLIDOS', col: o.col || (isCol ? '#d9d4c7' : '#b9c4c0'), kind: 'poly', faces, dims: { w: +o.w, l: +o.l, h: +o.h }, user: true };
  };

  // Rejas: barras a lo largo de la línea a→b (2D). tipo: clave de HP.REJA
  HP.buildReja = function (tipo, a, b, o) {
    const faces = [], L = HP.dist(a, b);
    if (L < 0.1) throw new Error('reja muy corta');
    const z0 = HP.curLv().z + (+o.z || 0), H = Math.max(0.3, +o.h || 1.1), sz = Math.max(0.004, +o.sz || 0.012), sp = Math.max(0.04, +o.sp || 0.12);
    const P = (s, z) => [a.x + (b.x - a.x) * s / L, a.y + (b.y - a.y) * s / L, z0 + z];
    const bar = (p, q, k) => bar3(faces, p, q, k || sz);
    const vert = (s, k, top) => bar(P(s, 0), P(s, top === undefined ? H : top), k);
    const hor = (z, k) => bar(P(0, z), P(L, z), k);
    const post = (s, k) => vert(s, k || sz * 2.5);
    const mids = step => { const r = []; for (let s = step; s < L - step * 0.4; s += step) r.push(s); return r; };
    if (tipo === 'ventana') { post(0); post(L); hor(0.04); hor(H - 0.04); mids(sp).forEach(s => vert(s)); }
    else if (tipo === 'puerta') { post(0, sz * 3); post(L, sz * 3); hor(0.03); hor(H - 0.03); hor(H / 2); mids(sp * 0.92).forEach(s => vert(s)); }
    else if (tipo === 'porton') { post(0, sz * 4); post(L, sz * 4); for (let z = 0.25; z < H - 0.1; z += 0.4) hor(z, sz * 1.4); hor(H - 0.04, sz * 2); mids(0.1).forEach(s => vert(s)); }
    else if (tipo === 'cerramiento') { for (let s = 0; s <= L + 0.01; s += 1.2) post(Math.min(s, L), sz * 3); for (let z = 0.05; z <= H - 0.05; z += 0.07) hor(z, sz * 0.9); }
    else if (tipo === 'lanzas') { post(0); post(L); hor(0.05); hor(H - 0.04); mids(sp).forEach(s => { vert(s, sz, H); vert(s, sz * 1.6, H + 0.13); }); }
    else if (tipo === 'cuadricula') { post(0, sz * 2); post(L, sz * 2); hor(0.02, sz * 1.4); hor(H - 0.02, sz * 1.4); mids(0.1).forEach(s => vert(s, sz * 0.7)); for (let z = 0.1; z < H; z += 0.1) hor(z, sz * 0.7); }
    else if (tipo === 'rombos') { post(0); post(L); hor(0.02); hor(H - 0.02); for (let s = 0; s < L - 0.01; s += sp) { bar(P(s, 0), P(Math.min(s + sp, L), H), sz * 0.8); bar(P(s, H), P(Math.min(s + sp, L), 0), sz * 0.8); } }
    else if (tipo === 'arco') { const top = s => H + 0.28 * Math.sin(Math.PI * s / L); post(0); post(L); mids(sp).forEach(s => vert(s, sz, top(s) - 0.02)); for (let s = 0; s < L - 0.005; s += 0.05) bar(P(s, top(s)), P(Math.min(s + 0.05, L), top(Math.min(s + 0.05, L))), sz * 1.2); }
    else if (tipo === 'celosia') { post(0, sz * 2); post(L, sz * 2); for (let z = 0.05; z <= H - 0.04; z += 0.06) hor(z, sz * 0.8); }
    else if (tipo === 'seguridad') { post(0); post(L); hor(0.03); hor(H - 0.03); mids(0.06).forEach(s => vert(s, sz * 0.7)); }
    else throw new Error('tipo de reja desconocido');
    return faces;
  };
  HP.rejaName = tipo => (HP.REJA[tipo] || {}).name || 'Reja';
  HP.makeReja = function (a, b, o) {
    const tipo = o.tipo || 'ventana';
    return { id: HP.uid('s'), lv: HP.P.cur, name: HP.rejaName(tipo), layer: 'REJAS', col: o.col || '#3d4447', kind: 'poly', faces: HP.buildReja(tipo, a, b, o), user: true, reja: tipo };
  };

  // Bloqueos por capa (candado del panel Capas): HP.locks[clave] = true
  HP.locks = HP.locks || {};
  HP.isLocked = function (kind, id) {
    const o = HP.findAny(kind, id); if (!o) return false;
    const k = kind === 'wall' ? 'walls' : kind === 'opening' ? 'openings' : kind === 'floor' ? 'floors' : kind === 'solid' ? 'solids'
      : kind === 'pipe' ? o.sys : kind === 'fixture' ? ((HP.FIX[o.type] || {}).cat === 'mob' ? 'furniture' : 'fixtures') : null;
    return !!(k && HP.locks[k]);
  };

  // Rotación alrededor de Z (grados) de un sólido poly o cilindro, respecto de (cx,cy)
  HP.rotateSolid = function (s, deg, cx, cy) {
    const a = deg * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    const R = q => { const x = q[0] - cx, y = q[1] - cy; return [cx + x * c - y * sn, cy + x * sn + y * c, q[2]]; };
    const Rv = v => [v[0] * c - v[1] * sn, v[0] * sn + v[1] * c, v[2]];
    if (s.kind === 'cyl') { s.a = R(s.a); s.b = R(s.b); return; }
    (s.faces || []).forEach(f => { f.n = Rv(f.n); f.loops = f.loops.map(L => L.map(R)); });
  };
})(window.HP);
