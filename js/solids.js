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
  // Tanques cilíndricos de uso común (Ø y alto en m). El volumen queda cerca de la capacidad nominal.
  HP.TANKS = [{ key: 't500', name: 'Tanque 500 L', d: 0.80, h: 1.00 }, { key: 't2000', name: 'Tanque 2000 L', d: 1.30, h: 1.60 }, { key: 't5000', name: 'Tanque 5000 L', d: 1.80, h: 2.00 }];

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
  // Escalera: macizo de peldaños de huella t y contrahuella h/n, en la dirección dir (E, W, N, S).
  // pt = centro del primer peldaño. Devuelve un sólido con todas las caras de los peldaños.
  HP.makeStair = function (pt, o) {
    const z0 = HP.curLv().z, W = Math.max(0.6, +o.w || 0.9), H = Math.max(0.3, +o.h || 2.6), T = Math.max(0.2, +o.t || 0.28);
    const n = Math.max(2, Math.round(H / 0.18)), rise = H / n, dir = o.dir || 'E';
    const d = { E: [1, 0], W: [-1, 0], N: [0, 1], S: [0, -1] }[dir];
    const alongX = d[0] !== 0;
    let faces = [];
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * T, c = { x: pt.x + d[0] * s, y: pt.y + d[1] * s };
      const part = HP.buildSolid('caja', c, z0, { w: alongX ? T : W, l: alongX ? W : T, h: (i + 1) * rise });
      faces = faces.concat(part);
    }
    return { id: HP.uid('s'), lv: HP.P.cur, name: `Escalera (${n} peldaños)`, layer: 'SÓLIDOS', col: o.col || '#c9b79c', kind: 'poly', faces,
      dims: { w: W, l: n * T, h: H }, stair: { n, rise: +rise.toFixed(4), t: T, w: W, dir }, user: true };
  };
  // ESCALERAS (herramienta propia): recta, en L, en U y en espiral. Cada tramo son bloques que suben hasta su altura.
  HP.STAIRDEF = { recta: 'Recta', L: 'En L (un descanso)', U: 'En U (dos tramos)', espiral: 'Espiral (caracol)' };
  HP.makeStairType = function (pt, o) {
    const z0 = HP.curLv().z, tipo = HP.STAIRDEF[o.tipo] ? o.tipo : 'recta';
    const W = Math.max(0.6, +o.w || 0.9), H = Math.max(0.3, +o.h || 2.6), T = Math.max(0.2, +o.t || 0.28);
    const n = Math.max(2, Math.round(H / 0.18)), rise = H / n, dir = o.dir || 'E';
    const d = { E: [1, 0], W: [-1, 0], N: [0, 1], S: [0, -1] }[dir] || [1, 0];
    const v = [-d[1], d[0]], alongX = d[0] !== 0, faces = [];
    // caja con centro a dc (en la dirección de subida) y vc (perpendicular), dl x vl en planta, alta h
    const box = (dc, vc, dl, vl, h) => {
      const c = { x: pt.x + d[0] * dc + v[0] * vc, y: pt.y + d[1] * dc + v[1] * vc };
      HP.buildSolid('caja', c, z0, { w: alongX ? dl : vl, l: alongX ? vl : dl, h }).forEach(f => faces.push(f));
    };
    if (tipo === 'recta') {
      for (let i = 0; i < n; i++) box((i + 0.5) * T, 0, T, W, (i + 1) * rise);
    } else if (tipo === 'L') {
      const n1 = Math.ceil(n / 2), n2 = n - n1;
      for (let i = 0; i < n1; i++) box((i + 0.5) * T, 0, T, W, (i + 1) * rise);
      box(n1 * T + W / 2, 0, W, W, n1 * rise); // descanso cuadrado
      for (let j = 0; j < n2; j++) box(n1 * T + W / 2, W / 2 + (j + 0.5) * T, W, T, (n1 + j + 1) * rise);
    } else if (tipo === 'U') {
      const n1 = Math.ceil(n / 2), n2 = n - n1, gap = 0.1;
      for (let i = 0; i < n1; i++) box((i + 0.5) * T, 0, T, W, (i + 1) * rise);
      box(n1 * T + W / 2, (W + gap) / 2, W, 2 * W + gap, n1 * rise); // descanso que une los dos tramos
      for (let j = 0; j < n2; j++) box(n1 * T + W - (j + 0.5) * T, W + gap, T, W, (n1 + j + 1) * rise);
    } else { // espiral: sectores de 30° alrededor del punto pt (eje), sentido horario si dir = W
      const Ri = 0.12, Ro = Ri + W, sg = o.dir === 'W' ? -1 : 1, th = Math.PI / 6;
      const P = (r, a) => [pt.x + r * Math.cos(a), pt.y + r * Math.sin(a)];
      for (let i = 0; i < n; i++) {
        const a0 = sg * i * th, a1 = sg * (i + 1) * th, am = (a0 + a1) / 2;
        const base = [P(Ro, a0), P(Ro, am), P(Ro, a1), P(Ri, a1), P(Ri, am), P(Ri, a0)];
        prism(base, z0, z0 + (i + 1) * rise, false).forEach(f => faces.push(f));
      }
    }
    const nm = { recta: 'recta', L: 'L', U: 'U', espiral: 'espiral' }[tipo];
    const obj = { id: HP.uid('s'), lv: HP.P.cur, name: `Escalera ${nm}`, layer: 'SÓLIDOS', col: o.col || '#c9b79c', kind: 'poly', faces, user: true,
      stair: { tipo, n, rise: +rise.toFixed(4), t: T, w: W, dir } };
    const q = HP.solidPts(obj), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    obj.dims = { w: +(Math.max(...xs) - Math.min(...xs)).toFixed(3), l: +(Math.max(...ys) - Math.min(...ys)).toFixed(3), h: H };
    return obj;
  };
  // HUECOS DE ESCALERA: toda escalera abre la placa del nivel al que llega (el siguiente al suyo)
  HP.stairHoles = function (P, lvId) {
    const niveles = P.levels.slice().sort((a, b) => a.z - b.z), i = niveles.findIndex(l => l.id === lvId);
    if (i < 1) return [];
    const abajo = niveles[i - 1].id;
    const caja = fs => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      fs.forEach(f => f.loops.forEach(L => L.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); })));
      return { x0, y0, x1, y1 };
    };
    // une peldaños contiguos que comparten ancho (o largo)
    const unir = rs => {
      const eq = (a, b) => Math.abs(a - b) < 0.02;
      for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i], b = rs[j];
        if ((eq(a.x0, b.x0) && eq(a.x1, b.x1) && a.y0 <= b.y1 + 0.02 && b.y0 <= a.y1 + 0.02) || (eq(a.y0, b.y0) && eq(a.y1, b.y1) && a.x0 <= b.x1 + 0.02 && b.x0 <= a.x1 + 0.02)) {
          rs[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
          rs.splice(j, 1); i = -1; break;
        }
      }
      return rs;
    };
    const out = [];
    (P.solids || []).forEach(s => {
      if (!s.stair || s.lv !== abajo || ((s.dims || {}).h || 2.6) < 1.8) return;
      // el hueco sigue la huella de los peldaños (en caracol, el cuadro completo)
      const tapas = s.stair.tipo === 'espiral' ? [] : (s.faces || []).filter(f => f.n && f.n[2] > 0.9);
      (tapas.length ? unir(tapas.map(f => caja([f]))) : [caja(s.faces || [])]).forEach(h => { if (h.x1 > h.x0) out.push(h); });
    });
    return out;
  };
  // parte un piso rectangular en los trozos que quedan; lados = [abajo, derecha, arriba, izquierda] que dan al vacío
  HP.floorCells = function (f, holes) {
    const X0 = Math.min(f.x1, f.x2), X1 = Math.max(f.x1, f.x2), Y0 = Math.min(f.y1, f.y2), Y1 = Math.max(f.y1, f.y2);
    const cortes = (a, b, vals) => [a, b].concat(vals.filter(v => v > a + 0.01 && v < b - 0.01)).sort((p, q) => p - q).filter((v, i, l) => !i || v - l[i - 1] > 0.005);
    const xs = cortes(X0, X1, holes.flatMap(h => [h.x0, h.x1])), ys = cortes(Y0, Y1, holes.flatMap(h => [h.y0, h.y1]));
    const lleno = (i, j) => {
      if (i < 0 || j < 0 || i >= xs.length - 1 || j >= ys.length - 1) return false;
      const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      return !holes.some(h => cx > h.x0 && cx < h.x1 && cy > h.y0 && cy < h.y1);
    };
    const out = [];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) if (lleno(i, j))
      out.push({ x0: xs[i], x1: xs[i + 1], y0: ys[j], y1: ys[j + 1], lados: [!lleno(i, j - 1), !lleno(i + 1, j), !lleno(i, j + 1), !lleno(i - 1, j)] });
    return out;
  };

  // PISCINA: formas de planta (contorno unitario -0.5..0.5, se escala al ancho y largo)
  HP.POOLDEF = {
    rect: { name: 'Rectangular' }, cuad: { name: 'Cuadrada' }, redonda: { name: 'Redonda' },
    L: { name: 'En L' }, U: { name: 'En U' }, rinon: { name: 'Riñón' }
  };
  const poolBase = forma => {
    if (forma === 'redonda') return Array.from({ length: 36 }, (_, i) => { const a = i / 36 * Math.PI * 2; return [Math.cos(a) * 0.5, Math.sin(a) * 0.5]; });
    if (forma === 'rinon') return Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, r = 0.5 * (1 - 0.24 * Math.exp(-Math.pow(a - Math.PI / 2, 2) / 0.22)); return [Math.cos(a) * r, Math.sin(a) * r]; });
    if (forma === 'L') return [[-.5, -.5], [.5, -.5], [.5, 0], [0, 0], [0, .5], [-.5, .5]];
    if (forma === 'U') return [[-.5, -.5], [.5, -.5], [.5, .5], [.16, .5], [.16, -.02], [-.16, -.02], [-.16, .5], [-.5, .5]];
    return [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]];
  };
  // contorno en metros centrado en pt; inset > 0 desplaza hacia dentro (desfase por bisectriz)
  const poolPoly = (pt, forma, w, l, inset) => {
    const base = poolBase(forma).map(([x, y]) => [x * w, y * l]);
    const n = base.length; let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += base[i][0] * base[j][1] - base[j][0] * base[i][1]; }
    const sg = area > 0 ? 1 : -1; // CCW: normal interior = izquierda
    const nrm = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [-dy / L * sg, dx / L * sg]; };
    return base.map((v, i) => {
      const n1 = nrm(base[(i - 1 + n) % n], v), n2 = nrm(v, base[(i + 1) % n]);
      const k = 1 + n1[0] * n2[0] + n1[1] * n2[1], mx = (n1[0] + n2[0]) / Math.max(k, 0.3), my = (n1[1] + n2[1]) / Math.max(k, 0.3);
      return [pt.x + v[0] + mx * (inset || 0), pt.y + v[1] + my * (inset || 0)];
    });
  };
  HP.makePool = function (pt, o) {
    const z0 = HP.curLv().z, forma = HP.POOLDEF[o.forma] ? o.forma : 'rect', prof = Math.max(0.5, +o.prof || 1.5), t = 0.22;
    let w = Math.max(1, +o.w || 4), l = Math.max(1, +o.l || 8);
    if (forma === 'cuad') { w = l = Math.min(w, l); }
    const O = poolPoly(pt, forma, w, l, 0), I = poolPoly(pt, forma, w, l, t), n = O.length, faces = [];
    const cx = pt.x, cy = pt.y;
    const zc = 0.08, zw = z0 + 0.05;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = O[i], b = O[j], c = I[i], e = I[j];
      const mid = [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0];
      addFace(faces, [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z0 + zc], [a[0], a[1], z0 + zc]], mid);
      addFace(faces, [[c[0], c[1], z0], [e[0], e[1], z0], [e[0], e[1], z0 + zc], [c[0], c[1], z0 + zc]], mid.map(v => -v));
      addFace(faces, [[a[0], a[1], z0 + zc], [b[0], b[1], z0 + zc], [e[0], e[1], z0 + zc], [c[0], c[1], z0 + zc]], [0, 0, 1]);
    }
    const rim = { id: HP.uid('s'), lv: HP.P.cur, name: 'Piscina', layer: 'SÓLIDOS', col: '#d9d4c7', kind: 'poly', faces, user: true,
      pool: { forma, prof, w, l } };
    const wf = [];
    addFace(wf, I.map(q => [q[0], q[1], zw]), [0, 0, 1]);
    const water = { id: HP.uid('s'), lv: HP.P.cur, name: '', layer: 'SÓLIDOS', col: o.col || '#5fb8d6', kind: 'poly', faces: wf, user: true, pool: { forma, prof, w, l } };
    const q = HP.solidPts(rim), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    rim.dims = { w: +(Math.max(...xs) - Math.min(...xs)).toFixed(3), l: +(Math.max(...ys) - Math.min(...ys)).toFixed(3), h: zc };
    water.dims = rim.dims;
    return [rim, water];
  };
  HP.solidName = kind => ({ columna: 'Columna', caja: 'Caja', cilindro: 'Cilindro', prisma: 'Prisma triangular', piramide: 'Pirámide cuadrada', esfera: 'Esfera' })[kind] || 'Sólido';

  // Objeto de sólido listo para guardar en HP.P.solids
  HP.makeSolid = function (kind, pt, o) {
    const z0 = HP.curLv().z, faces = HP.buildSolid(kind, pt, z0, o);
    const isCol = kind === 'columna';
    const name = o.tank ? o.tank : isCol ? (o.round ? 'Columna redonda' : 'Columna') : HP.solidName(kind) + (o.hollow && ['caja', 'cilindro', 'prisma'].includes(kind) ? ' hueco' : '');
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
    else if (tipo === 'entrada' || tipo === 'doble' || tipo === 'corredizo') {
      // puerta de ingreso: marco fijo, hojas con su propio marco, chapa o riel
      post(0, sz * 4); post(L, sz * 4);
      const hojas = tipo === 'doble' ? 2 : 1, ancho = L / hojas, g = Math.min(0.04, L * 0.04);
      for (let n = 0; n < hojas; n++) {
        const a0 = n * ancho + g, a1 = (n + 1) * ancho - g;
        vert(a0, sz * 2.2); vert(a1, sz * 2.2);
        [0.08, H * 0.42, H - 0.06].forEach(z => bar(P(a0, z), P(a1, z), sz * 1.8));
        for (let s = a0 + 0.11; s < a1 - 0.05; s += 0.11) bar(P(s, 0.08), P(s, H - 0.06), sz);
        if (tipo !== 'corredizo') { const c = hojas === 2 ? (n ? a0 : a1 - 0.12) : a1 - 0.13; for (let z = 1.0; z <= 1.14; z += 0.035) bar(P(c, z), P(c + 0.12, z), sz * 1.6); }
      }
      if (tipo === 'corredizo') { bar(P(0, 0.02), P(L, 0.02), sz * 2.5); bar(P(0, H + 0.06), P(L, H + 0.06), sz * 2); }
    }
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
