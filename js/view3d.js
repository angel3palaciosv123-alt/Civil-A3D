/* Civil A3D — visor 3D propio (Canvas 2D). Ortográfico o en perspectiva, texturas afines, aristas tipo SketchUp,
   sombras sobre el terreno, varios pisos, accesorios de tubería, puertas y ventanas con diseño. Sin librerías externas. */
(function (HP) {
  'use strict';
  const D2R = Math.PI / 180;
  const LIGHT = (() => { const v = [0.42, -0.5, 0.76], l = Math.hypot(...v); return v.map(c => c / l); })();
  HP.LIGHT = LIGHT;
  function hexRgb(h) { const n = parseInt((h || '#cccccc').slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function rgba(h, f, a) { const [r, g, b] = hexRgb(h); return `rgba(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0},${a})`; }
  HP.rgba = rgba;
  const add = (p, v, s) => ({ x: p.x + v.x * s, y: p.y + v.y * s });

  class View3D {
    constructor(canvas) {
      this.c = canvas; this.g = canvas.getContext('2d');
      this.cam = { th: 40, ph: 34, s: 50, px: 0, py: 0, t: { x: 4, y: 3.5, z: 0 }, persp: false, dist: 30 };
      this.opts = { mode: 'real', cut: 3.2, floorAlpha: 0.65, labels: true, dims: true, depth: true, edges: true, shadows: true, terrain: true, fittings: true, levels: 'all',
        show: { walls: true, floors: true, fixtures: true, openings: true, furniture: true } };
      this.sel = null; this.picks = []; this.dirty = true; this.prims = [];
      this._bind(); this._loop();
    }

    // ---------------- cámara ----------------
    setView(name) {
      const v = { iso: [45, 35.264], top: [0, 89.9], front: [0, 8], side: [90, 8], persp: [-35, 28], back: [180, 20] }[name];
      if (v) { this.cam.th = v[0]; this.cam.ph = v[1]; this.fit(); }
    }
    fit(Wf, Hf) {
      const b = HP.bounds(false), W = Wf || this.c.clientWidth || 600, H = Hf || this.c.clientHeight || 400;
      const top = HP.P.levels.reduce((m, l) => Math.max(m, l.z + l.h), 3);
      this.cam.t = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: top / 2.6 };
      this.cam.px = 0; this.cam.py = 0;
      this.cam.dist = Math.max(12, 2.4 * Math.hypot(b.x1 - b.x0, b.y1 - b.y0, top));
      let mx = 0, my = 0; const s0 = this.cam.s; this.cam.s = 1; const keepW = this.W, keepH = this.H; this.W = 0; this.H = 0;
      [b.x0, b.x1].forEach(x => [b.y0, b.y1].forEach(y => [-1, top].forEach(z => {
        const p = this.proj(x, y, z); mx = Math.max(mx, Math.abs(p[0])); my = Math.max(my, Math.abs(p[1]));
      })));
      this.W = keepW; this.H = keepH; void s0;
      this.cam.s = Math.max(4, Math.min((W * 0.43) / (mx || 1), (H * 0.41) / (my || 1)));
      this.dirty = true;
    }
    proj(x, y, z) {
      const c = this.cam, th = c.th * D2R, ph = c.ph * D2R;
      x -= c.t.x; y -= c.t.y; z -= c.t.z;
      const xr = x * Math.cos(th) - y * Math.sin(th), yr = x * Math.sin(th) + y * Math.cos(th);
      const up = yr * Math.sin(ph) + z * Math.cos(ph), dep = yr * Math.cos(ph) - z * Math.sin(ph);
      const f = c.persp ? c.dist / Math.max(c.dist * 0.06, c.dist + dep) : 1;
      return [(this.W || 0) / 2 + c.px + c.s * f * xr, (this.H || 0) / 2 + c.py - c.s * f * up, dep];
    }
    viewVec() { const th = this.cam.th * D2R, ph = this.cam.ph * D2R; return [-Math.sin(th) * Math.cos(ph), -Math.cos(th) * Math.cos(ph), Math.sin(ph)]; }
    camPos() { const V = this.viewVec(), t = this.cam.t, D = this.cam.dist; return [t.x + V[0] * D, t.y + V[1] * D, t.z + V[2] * D]; }

    // ---------------- escena ----------------
    // ex = true: geometría completa para exportar (sin cortes, sin etiquetas, sin franjas)
    build(ex) {
      const P = HP.P, o = this.opts, prims = [];
      const real = ex || o.mode === 'real';
      const STRIP = (real && !ex) ? 0.5 : 1e9, CELL = (real && !ex) ? 1.0 : 1e9;
      const cur = HP.curLv();
      const lvOn = id => { // 'all' | 'only:ID' | 'upto:ID' | 'cur' | 'upto'
        const l = HP.lvById(id); if (!l) return false; if (ex || o.levels === 'all') return true;
        const [mode, ref] = o.levels.split(':'), r = ref ? (HP.lvById(ref) || cur) : cur;
        return mode === 'only' || mode === 'cur' ? l === r : l.z <= r.z + 1e-6;
      };
      const Q = (pts, x) => prims.push(Object.assign({ k: 'q', p: pts }, x));
      // caja orientada: origen A (2D), ejes u y n (2D unitarios), rangos s, t, z
      const box = (A, u, n, s0, s1, t0, t1, z0, z1, m, bottom) => {
        const c = (s, t, z) => [A.x + u.x * s + n.x * t, A.y + u.y * s + n.y * t, z];
        Q([c(s0, t0, z1), c(s1, t0, z1), c(s1, t1, z1), c(s0, t1, z1)], Object.assign({ n: [0, 0, 1], u0: s0, v0: t0, uv: [u, n] }, m));
        Q([c(s0, t0, z0), c(s1, t0, z0), c(s1, t0, z1), c(s0, t0, z1)], Object.assign({ n: [-n.x, -n.y, 0], u0: s0, v0: z0 }, m));
        Q([c(s1, t1, z0), c(s0, t1, z0), c(s0, t1, z1), c(s1, t1, z1)], Object.assign({ n: [n.x, n.y, 0], u0: -s1, v0: z0 }, m));
        Q([c(s0, t1, z0), c(s0, t0, z0), c(s0, t0, z1), c(s0, t1, z1)], Object.assign({ n: [-u.x, -u.y, 0], u0: -t1, v0: z0 }, m));
        Q([c(s1, t0, z0), c(s1, t1, z0), c(s1, t1, z1), c(s1, t0, z1)], Object.assign({ n: [u.x, u.y, 0], u0: t0, v0: z0 }, m));
        if (bottom || ex) Q([c(s0, t1, z0), c(s1, t1, z0), c(s1, t0, z0), c(s0, t0, z0)], Object.assign({ n: [0, 0, -1], u0: s0, v0: t0 }, m));
      };
      // placa vertical (plano que contiene a u) a desplazamiento t
      const vplate = (A, u, n, t, s0, s1, z0, z1, m) => {
        const c = (s, z) => [A.x + u.x * s + n.x * t, A.y + u.y * s + n.y * t, z];
        Q([c(s0, z0), c(s1, z0), c(s1, z1), c(s0, z1)], Object.assign({ n: [n.x * Math.sign(t || 1), n.y * Math.sign(t || 1), 0], u0: s0, v0: z0, both: true }, m));
      };
      const cyl = (cx, cy, r, z0, z1, m, segs) => {
        const N = segs || 14, pts = [];
        for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
        for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N], am = (i + 0.5) / N * Math.PI * 2;
          Q([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], Object.assign({ n: [Math.cos(am), Math.sin(am), 0], ed: [] }, m)); }
        Q(pts.map(p => [p[0], p[1], z1]), Object.assign({ n: [0, 0, 1] }, m));
      };

      // ================= muros =================
      if (o.show.walls) P.walls.forEach(w => {
        if (!lvOn(w.lv)) return;
        const L = HP.dist(w.a, w.b); if (L < 1e-3) return;
        const oz = HP.lvZ(w), u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L }, n = { x: -u.y, y: u.x }, ht = w.t / 2;
        const ref = { kind: 'wall', id: w.id };
        const mA = HP.matKey(w.mat || 'panete', w.col), mB = HP.matKey(w.mat2 || w.mat || 'panete', w.col2 || w.col);
        const cA = HP.matColor(w.mat || 'panete', w.col), cB = HP.matColor(w.mat2 || w.mat || 'panete', w.col2 || w.col);
        HP.wallPieces(w).forEach(pc => {
          const z0 = pc.z0, z1 = Math.min(pc.z1, ex ? 99 : o.cut); if (z1 <= z0 + 1e-4) return;
          const cutTop = !ex && pc.z1 > o.cut + 1e-4;
          const nS = Math.max(1, Math.ceil((pc.s1 - pc.s0) / STRIP));
          for (let i = 0; i < nS; i++) {
            const s0 = pc.s0 + (pc.s1 - pc.s0) * i / nS, s1 = pc.s0 + (pc.s1 - pc.s0) * (i + 1) / nS, first = i === 0, last = i === nS - 1;
            const A = add(w.a, u, s0), B = add(w.a, u, s1), Al = add(A, n, ht), Bl = add(B, n, ht), Ar = add(A, n, -ht), Br = add(B, n, -ht);
            const P3 = (p, z) => [p.x, p.y, z + oz];
            const base = { ref, cat: 'MUROS' };
            Q([P3(Al, z0), P3(Bl, z0), P3(Bl, z1), P3(Al, z1)], Object.assign({ n: [n.x, n.y, 0], u0: s0, v0: z0, tex: real ? mA : null, col: cA, ed: [0, 2].concat(last ? [1] : [], first ? [3] : []) }, base));
            Q([P3(Br, z0), P3(Ar, z0), P3(Ar, z1), P3(Br, z1)], Object.assign({ n: [-n.x, -n.y, 0], u0: -s1, v0: z0, tex: real ? mB : null, col: cB, ed: [0, 2].concat(first ? [1] : [], last ? [3] : []) }, base));
            Q([P3(Ar, z1), P3(Br, z1), P3(Bl, z1), P3(Al, z1)], Object.assign({ n: [0, 0, 1], col: cutTop ? '#39443f' : '#dcd7cc', top: true, ed: [0, 2].concat(last ? [1] : [], first ? [3] : []) }, base));
            if (ex && z0 > 0.001) Q([P3(Al, z0), P3(Bl, z0), P3(Br, z0), P3(Ar, z0)], Object.assign({ n: [0, 0, -1], col: '#dcd7cc' }, base));
            if (first) Q([P3(Ar, z0), P3(Al, z0), P3(Al, z1), P3(Ar, z1)], Object.assign({ n: [-u.x, -u.y, 0], u0: -ht, v0: z0, tex: real ? mA : null, col: cA }, base));
            if (last) Q([P3(Bl, z0), P3(Br, z0), P3(Br, z1), P3(Bl, z1)], Object.assign({ n: [u.x, u.y, 0], u0: -ht, v0: z0, tex: real ? mA : null, col: cA }, base));
          }
        });
        if (o.show.openings) P.openings.filter(op => op.wall === w.id).forEach(op => this._opening(op, w, u, n, oz, box, vplate, Q, real, ex));
      });

      // ================= pisos y losas =================
      if (o.show.floors) P.levels.forEach((lv, li) => {
        if (!lvOn(lv.id)) return;
        let fl = P.floors.filter(f => f.lv === lv.id);
        const ws = P.walls.filter(w => w.lv === lv.id);
        if (!fl.length && ws.length) {
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          ws.forEach(w => [w.a, w.b].forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }));
          fl = [{ id: '_auto' + li, x1: x0, y1: y0, x2: x1, y2: y1, mat: 'concreto', auto: true }];
        }
        const zt = lv.z, th = li === 0 ? 0.12 : 0.15;
        const huecos = HP.stairHoles(P, lv.id);
        fl.forEach(f => {
          const ref = f.auto ? null : { kind: 'floor', id: f.id };
          HP.floorCells(f, huecos).forEach(({ x0, x1, y0, y1, lados }) => {
            const nx = Math.max(1, Math.ceil((x1 - x0) / CELL)), ny = Math.max(1, Math.ceil((y1 - y0) / CELL));
            for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
              const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, c = y0 + (y1 - y0) * j / ny, d = y0 + (y1 - y0) * (j + 1) / ny;
              const ed = []; if (j === 0 && lados[0]) ed.push(0); if (i === nx - 1 && lados[1]) ed.push(1); if (j === ny - 1 && lados[2]) ed.push(2); if (i === 0 && lados[3]) ed.push(3);
              Q([[a, c, zt], [b, c, zt], [b, d, zt], [a, d, zt]], { ref, floor: true, cat: li ? 'LOSAS' : 'PISOS', tex: real ? f.mat : null, col: HP.TEXBASE[f.mat] || '#ccc', n: [0, 0, 1], u0: a, v0: c, bias: 0.02, ed });
            }
            if (real || ex) {
              const t = zt - th, sl = { floor: true, slab: true, col: '#a9a7a0', tex: real ? 'concreto' : null, bias: 0.02, cat: 'LOSAS' };
              if (lados[0]) Q([[x0, y0, t], [x1, y0, t], [x1, y0, zt], [x0, y0, zt]], Object.assign({ n: [0, -1, 0], u0: x0, v0: t }, sl));
              if (lados[2]) Q([[x1, y1, t], [x0, y1, t], [x0, y1, zt], [x1, y1, zt]], Object.assign({ n: [0, 1, 0], u0: -x1, v0: t }, sl));
              if (lados[3]) Q([[x0, y1, t], [x0, y0, t], [x0, y0, zt], [x0, y1, zt]], Object.assign({ n: [-1, 0, 0], u0: -y1, v0: t }, sl));
              if (lados[1]) Q([[x1, y0, t], [x1, y1, t], [x1, y1, zt], [x1, y0, zt]], Object.assign({ n: [1, 0, 0], u0: y0, v0: t }, sl));
              if (ex) Q([[x0, y1, t], [x1, y1, t], [x1, y0, t], [x0, y0, t]], Object.assign({ n: [0, 0, -1] }, sl));
            }
          });
        });
      });

      // ================= aparatos y mobiliario =================
      P.fixtures.forEach(f => {
        if (!lvOn(f.lv)) return;
        const T = HP.FIX[f.type]; if (!T) return;
        if (T.cat !== 'mob' && !o.show.fixtures) return;
        if (T.cat === 'mob' && (!o.show.furniture || HP.layers.furniture === false)) return;
        const oz = HP.lvZ(f), r = (f.rot || 0) * D2R, ux = { x: Math.cos(r), y: Math.sin(r) }, uy = { x: -Math.sin(r), y: Math.cos(r) };
        const m0 = { ref: { kind: 'fixture', id: f.id }, fix: true, cat: T.cat === 'mob' ? 'MOBILIARIO' : (T.cat === 'red' ? 'ACCESORIOS_RED' : 'APARATOS') };
        const W = (x, y) => HP.fixLocalToWorld(f, x, y);
        if (T.box) {
          const dp = f.depth || 0.8, hw = T.w / 2 + 0.05, hl = T.l / 2 + 0.05;
          box(f, ux, uy, -hw, hw, -hl, hl, oz - dp, oz, Object.assign({ col: '#a6a49c', tex: real ? 'concreto' : null, bias: 0.03 }, m0));
          const lid = W(0, 0); void lid;
          Q([[...xy(W(-hw + .03, -hl + .03)), oz + .012], [...xy(W(hw - .03, -hl + .03)), oz + .012], [...xy(W(hw - .03, hl - .03)), oz + .012], [...xy(W(-hw + .03, hl - .03)), oz + .012]],
            Object.assign({ n: [0, 0, 1], col: '#7d8682', bias: -0.01 }, m0));
          return;
        }
        (T.parts || []).forEach(pt => {
          const tp = pt[0];
          if (tp === 'b') box(f, ux, uy, pt[1], pt[3], pt[2], pt[4], oz + pt[5], oz + pt[6], Object.assign({ col: pt[7] }, m0));
          else if (tp === 'p') Q([[...xy(W(pt[1], pt[2])), oz + pt[5]], [...xy(W(pt[3], pt[2])), oz + pt[5]], [...xy(W(pt[3], pt[4])), oz + pt[5]], [...xy(W(pt[1], pt[4])), oz + pt[5]]], Object.assign({ n: [0, 0, 1], col: pt[6], bias: -0.01 }, m0));
          else if (tp === 'c') { const c = W(pt[1], pt[2]); cyl(c.x, c.y, pt[3], oz + pt[4], oz + pt[5], Object.assign({ col: pt[6] }, m0)); }
          else if (tp === 'e') { // prisma elíptico (tazas, pocetas, lavamanos)
            const N = 16, pts = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, q = W(pt[1] + pt[3] * Math.cos(a), pt[2] + pt[4] * Math.sin(a)); pts.push(q); }
            const z0 = oz + pt[5], z1 = oz + pt[6], m = Object.assign({ col: pt[7] }, m0);
            for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N], am = (i + 0.5) / N * Math.PI * 2, nl = W(Math.cos(am), Math.sin(am)), nx = nl.x - f.x, ny = nl.y - f.y;
              Q([[a.x, a.y, z0], [b.x, b.y, z0], [b.x, b.y, z1], [a.x, a.y, z1]], Object.assign({ n: [nx, ny, 0], ed: [] }, m)); }
            Q(pts.map(q => [q.x, q.y, z1]), Object.assign({ n: [0, 0, 1] }, m));
          }
          else if (tp === 'gx') { const a = W(pt[1], pt[3]), b = W(pt[2], pt[3]); Q([[a.x, a.y, oz + pt[4]], [b.x, b.y, oz + pt[4]], [b.x, b.y, oz + pt[5]], [a.x, a.y, oz + pt[5]]], Object.assign({}, m0, { glass: true, both: true, col: '#bfe3ee', n: [uy.x, uy.y, 0], cat: 'VIDRIOS' })); }
          else if (tp === 'gy') { const a = W(pt[3], pt[1]), b = W(pt[3], pt[2]); Q([[a.x, a.y, oz + pt[4]], [b.x, b.y, oz + pt[4]], [b.x, b.y, oz + pt[5]], [a.x, a.y, oz + pt[5]]], Object.assign({}, m0, { glass: true, both: true, col: '#bfe3ee', n: [ux.x, ux.y, 0], cat: 'VIDRIOS' })); }
        });
      });

      // ================= sólidos importados (estructuras, tanques, cerramientos…) =================
      if (o.show.solids !== false && HP.layers.solids !== false) (P.solids || []).forEach(so => {
        if (!lvOn(so.lv) || HP.solidHidden(so)) return;
        const ref = { kind: 'solid', id: so.id }, m = { ref, col: so.col, fixLike: true, both: true, cat: 'A3D_' + (so.layer || 'SOLIDOS').replace(/^3D-/, '').replace(/[^A-Z0-9]+/gi, '_').toUpperCase() };
        if (so.kind === 'cyl') {
          const a = so.a, b = so.b;
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01) cyl(a[0], a[1], so.r, Math.min(a[2], b[2]), Math.max(a[2], b[2]), Object.assign({}, m, { both: false }), so.r > 0.2 ? 28 : 12);
          else prims.push({ k: 't', a, b, r: so.r, col: so.col, ref, cat: m.cat });
          return;
        }
        (so.faces || []).forEach(f => { const L = f.loops[0]; if (!L || L.length < 3) return;
          Q(L.map(q => [q[0], q[1], q[2]]), Object.assign({ n: f.n || [0, 0, 1], holes: f.loops.length > 1 ? f.loops.slice(1) : null, ed: undefined }, m)); });
      });

      // ================= tuberías y accesorios =================
      const tubes = [];
      const tube = (a, b, r, col, ref, cat) => {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = ex ? 1 : Math.max(1, Math.ceil(L / 0.35));
        for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n;
          prims.push({ k: 't', a: [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[2] + (b[2] - a[2]) * t0], b: [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, a[2] + (b[2] - a[2]) * t1], r, col, ref, cat }); }
      };
      // codos reales: se recortan los tubos en cada codo y se dibuja la curva (radio ≈ 1.2 Ø)
      const nodes = o.fittings ? HP.fitNodes() : [], trim = {};
      nodes.forEach(nd => { if (nd.kind !== 'elbow' || nd.dirs.length !== 2) return; const R = Math.max(0.04, HP.dOut(nd.d) * 1.2); nd.R = R; nd.dirs.forEach(dr => { trim[dr.pid + dr.end] = R; }); });
      P.pipes.forEach(p => {
        if (!HP.layers[p.sys] || !lvOn(p.lv)) return;
        const col = HP.pipeColor(p), r = Math.max(0.012, HP.dOut(p.d) / 2), oz = HP.lvZ(p), ref = { kind: 'pipe', id: p.id };
        let A = [p.a.x, p.a.y, p.za + oz], B = [p.b.x, p.b.y, p.zb + oz];
        { const L0 = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) || 1, u = [(B[0] - A[0]) / L0, (B[1] - A[1]) / L0, (B[2] - A[2]) / L0];
          const ta = Math.min(trim[p.id + 'a'] || 0, L0 * 0.45), tb = Math.min(trim[p.id + 'b'] || 0, L0 * 0.45);
          A = A.map((c, k) => c + u[k] * ta); B = B.map((c, k) => c - u[k] * tb); }
        tube(A, B, r, col, ref, 'RED_' + p.sys);
        // tubería enterrada: guía fina sobre la placa para ubicarla en 3D (el tubo real queda bajo el piso)
        if (p.enterrada) { const gA = [A[0], A[1], oz + 0.012], gB = [B[0], B[1], oz + 0.012]; tube(gA, gB, 0.025, '#e0a800', ref, 'RED_' + p.sys); }
        // uniones cada 6 m
        const L = HP.pipeLen(p);
        if (o.fittings) for (let k = 6; k < L - 0.2; k += 6) { const t = k / L, c = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t], d = [(B[0] - A[0]) / L * 0.05, (B[1] - A[1]) / L * 0.05, (B[2] - A[2]) / L * 0.05];
          prims.push({ k: 't', a: [c[0] - d[0], c[1] - d[1], c[2] - d[2]], b: [c[0] + d[0], c[1] + d[1], c[2] + d[2]], r: r * 1.2, col: rgbaHex(col, 1.15), ref, cat: 'ACC_' + p.sys, fit: true }); }
        tubes.push(p);
      });
      if (o.fittings) nodes.forEach(nd => {
        if (!HP.layers[nd.sys]) return;
        const lvp = P.pipes.find(p => p.sys === nd.sys && (HP.dist(p.a, nd) < 0.05 || HP.dist(p.b, nd) < 0.05 || HP.projSeg(nd, p.a, p.b).d < 0.05));
        if (lvp && !lvOn(lvp.lv)) return;
        // accesorios: tono un poco más oscuro y cuerpo más grueso que el tubo, para que se lean como piezas aparte
        const col = rgbaHex(lvp ? HP.pipeColor(lvp) : HP.sysColor(nd.sys), 0.8), cat = 'ACC_' + nd.sys;
        const rm = HP.dOut(nd.d) / 2 * 1.3;
        if (nd.kind === 'end') { prims.push({ k: 'b', p: [nd.x, nd.y, nd.z], r: rm * 1.05, col, cat, fit: true }); return; }
        if (nd.kind === 'union') return;
        if (nd.R) { // codo curvo (Bézier cuadrática entre los dos tubos recortados)
          const N = [nd.x, nd.y, nd.z], a = nd.dirs[0].v.map((c, k) => N[k] + c * nd.R), b = nd.dirs[1].v.map((c, k) => N[k] + c * nd.R), M = 6;
          const Pt = t => [0, 1, 2].map(k => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * N[k] + t * t * b[k]);
          for (let i = 0; i < M; i++) prims.push({ k: 't', a: Pt(i / M), b: Pt((i + 1) / M), r: rm * 1.08, col, cat, fit: true, bend: true });
          [[a, nd.dirs[0].v], [b, nd.dirs[1].v]].forEach(([q, v]) => prims.push({ k: 't', a: q, b: q.map((c, k) => c + v[k] * Math.max(0.02, rm * 0.6)), r: rm * 1.2, col, cat, fit: true }));
          return;
        }
        nd.dirs.forEach(dr => {
          const r = HP.dOut(dr.d) / 2 * 1.3, Ls = Math.max(0.1, r * 4);
          prims.push({ k: 't', a: [nd.x, nd.y, nd.z], b: [nd.x + dr.v[0] * Ls, nd.y + dr.v[1] * Ls, nd.z + dr.v[2] * Ls], r: r * 1.1, col, cat, fit: true });
        });
        prims.push({ k: 'b', p: [nd.x, nd.y, nd.z], r: rm * 1.28, col, cat, fit: true });
      });
      // conexión vertical desde la salida de cada aparato
      P.fixtures.forEach(f => {
        const T = HP.FIX[f.type]; if (!T || !T.ud || !lvOn(f.lv)) return;
        const out = HP.fixOutlet(f), oz = HP.lvZ(f);
        const p = P.pipes.find(q => q.sys === 'SAN' && q.lv === f.lv && HP.dist(q.a, out) < 0.12);
        if (!p || !HP.layers.SAN) return;
        const r = HP.dOut(p.d) / 2, top = f.type === 'inodoro' ? 0.02 : (T.h > 0.3 ? Math.min(T.h - 0.3, 0.55) : 0.005);
        tube([out.x, out.y, oz + top], [out.x, out.y, oz + p.za], r, HP.pipeColor(p), { kind: 'pipe', id: p.id }, 'RED_SAN');
        if (o.fittings) prims.push({ k: 'b', p: [out.x, out.y, oz + p.za], r: r * 1.3, col: rgbaHex(HP.pipeColor(p), 1.12), cat: 'ACC_SAN', fit: true });
      });

      if (ex) return prims;
      // ================= etiquetas =================
      const detail = o.mode !== 'real';
      if (o.labels) tubes.forEach(p => {
        const S = HP.SYS[p.sys]; if (!p.vert && HP.pipeLenH(p) < (detail ? 0.6 : 0.9)) return; if (p.vert && HP.pipeLen(p) < 0.8) return;
        const oz = HP.lvZ(p), t = p.vert ? `${S.short} Ø${HP.fmtD(p.d)} · ${HP.pipeLen(p).toFixed(2)} m` : `Ø${HP.fmtD(p.d)}${S.gravity ? ' · S ' + p.slope + '%' : ''}${detail ? ' · L ' + HP.pipeLenH(p).toFixed(2) : ''}`;
        prims.push({ k: 'lbl', p: [(p.a.x + p.b.x) / 2, (p.a.y + p.b.y) / 2, oz + (p.za + p.zb) / 2 + (p.vert ? 0 : 0.12)], text: t, col: HP.pipeColor(p) });
      });
      // cotas de profundidad: línea punteada desde el piso terminado hasta la batea, con su valor
      if (o.depth && (detail || o.depthReal)) {
        const seen = new Set();
        tubes.forEach(p => {
          const oz = HP.lvZ(p);
          [[p.a, p.za], [p.b, p.zb]].forEach(([pt, z]) => {
            if (Math.abs(z) < 0.03) return;
            const key = pt.x.toFixed(2) + ',' + pt.y.toFixed(2) + ',' + (oz + z).toFixed(2); if (seen.has(key)) return; seen.add(key);
            prims.push({ k: 'ln', a: [pt.x, pt.y, oz], b: [pt.x, pt.y, oz + z], col: HP.pipeColor(p) });
            prims.push({ k: 'lbl', p: [pt.x, pt.y, oz + z - (z < 0 ? 0.06 : -0.06)], text: (z > 0 ? '+' : '') + z.toFixed(2), col: HP.pipeColor(p), tiny: true });
          });
        });
        // contorno del piso terminado de cada nivel visible, como referencia de la cota 0.00
        P.levels.forEach(l => { if (!lvOn(l.id)) return; const ws = P.walls.filter(w => w.lv === l.id); if (!ws.length) return;
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ws.forEach(w => [w.a, w.b].forEach(q => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }));
          const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (let i = 0; i < 4; i++) prims.push({ k: 'ln', a: [...c[i], l.z], b: [...c[(i + 1) % 4], l.z], col: '#17695a', ref0: true }); });
      }
      if (o.labels && P.levels.length > 1) P.levels.forEach(l => {
        if (!lvOn(l.id)) return; const b = HP.bounds(false); prims.push({ k: 'lbl', p: [b.x0 - 0.6, b.y0 - 0.6, l.z + 0.2], text: l.name + ' · +' + l.z.toFixed(2), col: '#17695a' });
      });
      if (o.dims && this.sel && this.sel.kind === 'wall') {
        const w = HP.wallById(this.sel.id);
        if (w) prims.push({ k: 'lbl', p: [(w.a.x + w.b.x) / 2, (w.a.y + w.b.y) / 2, HP.lvZ(w) + Math.min(w.h, o.cut) / 2], text: HP.dist(w.a, w.b).toFixed(2) + ' m', col: '#17695a', big: true });
      }
      this.prims = prims; return prims;
    }

    // ---------- puertas y ventanas ----------
    _opening(op, w, u, n, oz, box, vplate, Q, real, ex) {
      const s0 = op.at - op.w / 2, s1 = op.at + op.w / 2, ht = w.t / 2, ref = { kind: 'opening', id: op.id };
      const fc = (HP.FRAME[op.frame] || HP.FRAME[op.type === 'door' ? 'madera' : 'aluminio'])[1];
      const cut = ex ? 99 : this.opts.cut;
      const Z = z => Math.min(z, cut) + oz;
      const frameM = { ref, col: fc, cat: op.type === 'door' ? 'PUERTAS' : 'VENTANAS', fixLike: true };
      const glassM = { ref, glass: true, both: true, col: '#a9d4e8', cat: 'VIDRIOS' };
      if (op.type === 'window') {
        const zb = op.sill || 0, zt = Math.min(w.h, zb + op.h); if (zb >= cut) return;
        const fw = 0.045, d = Math.min(0.035, ht);
        box(w.a, u, n, s0 - 0.04, s1 + 0.04, -ht - 0.035, ht + 0.035, Z(zb - 0.03), Z(zb), { ref, col: '#d9d4c9', cat: 'VENTANAS', fixLike: true });
        if (zt > cut) return;
        box(w.a, u, n, s0, s1, -d, d, Z(zb), Z(zb + fw), frameM);
        box(w.a, u, n, s0, s1, -d, d, Z(zt - fw), Z(zt), frameM);
        box(w.a, u, n, s0, s0 + fw, -d, d, Z(zb + fw), Z(zt - fw), frameM);
        box(w.a, u, n, s1 - fw, s1, -d, d, Z(zb + fw), Z(zt - fw), frameM);
        const g0 = s0 + fw, g1 = s1 - fw, h0 = zb + fw, h1 = zt - fw, st = (op.style === 'persiana' ? 'celosia' : op.style) || 'corrediza';
        if (st === 'corrediza') {
          const m = (g0 + g1) / 2;
          vplate(w.a, u, n, -0.012, g0, m + 0.03, Z(h0), Z(h1), glassM); vplate(w.a, u, n, 0.012, m - 0.03, g1, Z(h0), Z(h1), glassM);
          box(w.a, u, n, m - 0.03, m + 0.03, -d, d, Z(h0), Z(h1), frameM);
          box(w.a, u, n, g0 + 0.02, g0 + 0.035, -d - 0.012, -d, Z((h0 + h1) / 2 - 0.08), Z((h0 + h1) / 2 + 0.08), Object.assign({}, frameM, { col: '#5b6265' }));
        } else if (st === 'batiente') {
          const m = (g0 + g1) / 2; vplate(w.a, u, n, 0, g0, g1, Z(h0), Z(h1), glassM);
          box(w.a, u, n, m - 0.025, m + 0.025, -d, d, Z(h0), Z(h1), frameM);
          box(w.a, u, n, m - 0.06, m - 0.03, -d - 0.02, -d, Z((h0 + h1) / 2 - 0.01), Z((h0 + h1) / 2 + 0.01), Object.assign({}, frameM, { col: '#5b6265' }));
        } else if (st === 'fija') vplate(w.a, u, n, 0, g0, g1, Z(h0), Z(h1), glassM);
        else if (st === 'proyectante') {
          const zm = h0 + (h1 - h0) * 0.62; vplate(w.a, u, n, 0, g0, g1, Z(h0), Z(h1), glassM);
          box(w.a, u, n, g0, g1, -d, d, Z(zm - 0.02), Z(zm + 0.02), frameM);
        } else if (st === 'celosia') {
          const N = Math.max(3, Math.floor((h1 - h0) / 0.1));
          for (let i = 0; i < N; i++) { const z = h0 + (h1 - h0) * (i + 0.5) / N; const A = { x: w.a.x + u.x * g0, y: w.a.y + u.y * g0 }, B = { x: w.a.x + u.x * g1, y: w.a.y + u.y * g1 };
            Q([[A.x - n.x * 0.035, A.y - n.y * 0.035, Z(z - 0.035)], [B.x - n.x * 0.035, B.y - n.y * 0.035, Z(z - 0.035)], [B.x + n.x * 0.035, B.y + n.y * 0.035, Z(z + 0.035)], [A.x + n.x * 0.035, A.y + n.y * 0.035, Z(z + 0.035)]], Object.assign({ n: [-n.x * .7, -n.y * .7, .7], u0: 0, v0: 0 }, glassM)); }
          box(w.a, u, n, (g0 + g1) / 2 - 0.015, (g0 + g1) / 2 + 0.015, -d, d, Z(h0), Z(h1), frameM);
        } else if (st === 'guillotina') {
          const zm = (h0 + h1) / 2;   // dos hojas verticales: una sobre la otra con riel en medio
          vplate(w.a, u, n, -0.012, g0, g1, Z(h0), Z(zm - 0.02), glassM); vplate(w.a, u, n, 0.012, g0, g1, Z(zm + 0.02), Z(h1), glassM);
          box(w.a, u, n, g0, g1, -d, d, Z(zm - 0.02), Z(zm + 0.02), frameM);
        } else if (st === 'oscilo') {
          vplate(w.a, u, n, 0, g0, g1, Z(h0), Z(h1), glassM);
          box(w.a, u, n, g0, g1, -d, d, Z(h0), Z(h0 + 0.03), frameM);
          box(w.a, u, n, (g0 + g1) / 2 - 0.04, (g0 + g1) / 2 + 0.04, -d - 0.015, -d, Z(h0 + 0.1), Z(h0 + 0.16), Object.assign({}, frameM, { col: '#5b6265' }));
        } else if (st === 'francesa') {
          const m = (g0 + g1) / 2;   // dos hojas batientes que se encuentran en el centro
          vplate(w.a, u, n, -0.012, g0, m + 0.03, Z(h0), Z(h1), glassM); vplate(w.a, u, n, 0.012, m - 0.03, g1, Z(h0), Z(h1), glassM);
          box(w.a, u, n, m - 0.03, m + 0.03, -d, d, Z(h0), Z(h1), frameM);
          box(w.a, u, n, m - 0.06, m - 0.03, -d - 0.02, -d, Z((h0 + h1) / 2 - 0.01), Z((h0 + h1) / 2 + 0.01), Object.assign({}, frameM, { col: '#5b6265' }));
        } else if (st === 'ventanal') {
          const a1 = g0 + (g1 - g0) / 3, b1 = g0 + 2 * (g1 - g0) / 3;   // fijo al centro, corredizas a los lados
          vplate(w.a, u, n, 0, a1 + 0.02, b1 - 0.02, Z(h0), Z(h1), glassM);
          vplate(w.a, u, n, -0.012, g0, b1 + 0.03, Z(h0), Z(h1), glassM); vplate(w.a, u, n, 0.012, a1 - 0.03, g1, Z(h0), Z(h1), glassM);
          box(w.a, u, n, a1 - 0.02, a1 + 0.02, -d, d, Z(h0), Z(h1), frameM); box(w.a, u, n, b1 - 0.02, b1 + 0.02, -d, d, Z(h0), Z(h1), frameM);
        } else if (st === 'basculante') {
          const zm = h0 + (h1 - h0) * 0.5;   // hoja inferior que se abre hacia afuera
          vplate(w.a, u, n, 0, g0, g1, Z(zm + 0.02), Z(h1), glassM);
          vplate(w.a, u, n, -0.07, g0, g1, Z(h0), Z(zm - 0.02), glassM);
          box(w.a, u, n, g0, g1, -d, d, Z(zm - 0.02), Z(zm + 0.02), frameM);
        } else if (st === 'pivotante') {
          vplate(w.a, u, n, 0, g0, g1, Z(h0), Z(h1), glassM);
          box(w.a, u, n, (g0 + g1) / 2 - 0.02, (g0 + g1) / 2 + 0.02, -d, d, Z(h0), Z(h1), frameM);
          box(w.a, u, n, g0, g1, -d, d, Z(h1 - 0.02), Z(h1), frameM);
        } else if (st === 'reja') {
          vplate(w.a, u, n, 0, g0, g1, Z(h0), Z(h1), glassM);
          const tb = -ht - 0.03, k = Math.max(2, Math.round((g1 - g0) / 0.12));
          for (let i = 0; i <= k; i++) { const s = g0 + (g1 - g0) * i / k; box(w.a, u, n, s - 0.008, s + 0.008, tb - 0.016, tb, Z(zb), Z(zt), { ref, col: '#2b2f31', cat: 'VENTANAS', fixLike: true }); }
          [zb + 0.05, (zb + zt) / 2, zt - 0.05].forEach(z => box(w.a, u, n, s0, s1, tb - 0.02, tb - 0.016, Z(z - 0.012), Z(z + 0.012), { ref, col: '#2b2f31', cat: 'VENTANAS', fixLike: true }));
        }
        return;
      }
      // ---- puertas ----
      const h = Math.min(op.h, w.h), fw = 0.05, jt = ht + 0.012;
      if (h + fw > 0 && cut > 0) {
        box(w.a, u, n, s0 - fw, s0, -jt, jt, Z(0), Z(h + fw), frameM);
        box(w.a, u, n, s1, s1 + fw, -jt, jt, Z(0), Z(h + fw), frameM);
        if (h + fw <= cut) box(w.a, u, n, s0 - fw, s1 + fw, -jt, jt, Z(h), Z(h + fw), frameM);
      }
      const st = op.style || 'tablero', sd = op.flip ? -1 : 1, ang = (op.open ?? 35) * D2R;
      const def = HP.DOORDEF[st] || HP.DOORDEF.tablero, hz = Math.min(h, cut);
      const texL = def.tex === 'metal' ? 'metal' : def.tex === 'tablero' ? 'puerta_tablero' : 'madera_puerta';
      const leafM = { ref, tex: real ? texL : null, col: def.col || HP.TEXBASE[texL] || '#8a5a32', cat: 'PUERTAS', fixLike: true };
      const glassLeaf = { ref, glass: true, both: true, col: '#a9d4e8', cat: 'VIDRIOS' };
      // hoja abatible: se gira alrededor de la bisagra (sh) y lleva su acabado
      const leaf = (sh, dirSign, len, mat, deco) => {
        const H = { x: w.a.x + u.x * sh + n.x * sd * ht, y: w.a.y + u.y * sh + n.y * sd * ht };
        const d = { x: u.x * Math.cos(ang) * dirSign + n.x * Math.sin(ang) * sd, y: u.y * Math.cos(ang) * dirSign + n.y * Math.sin(ang) * sd };
        const e = { x: -d.y, y: d.x }, zt = Math.min(h - 0.01, cut);
        box(H, d, e, 0, len, -0.02, 0.02, Z(0.01), zt + oz, mat);
        this._leafDeco(deco, H, d, e, len, h, vplate, box, ref, Z, oz, cut);
      };
      const hoja = def.deco === undefined ? 'lisa' : def.deco;
      if (def.mode === 'double') { leaf(s0, 1, op.w / 2 - 0.01, leafM, hoja); leaf(s1, -1, op.w / 2 - 0.01, leafM, hoja); }
      else if (def.mode === 'slide') {
        // corrediza: la hoja se desplaza delante del marco; la de vidrio es transparente
        const t = sd * (ht + 0.035), sh = op.w * 0.45, pm = def.glass ? glassLeaf : leafM;
        box(w.a, u, n, s0 + sh, s1 + sh, t - 0.02, t + 0.02, Z(0.01), hz + oz, pm);
        box(w.a, u, n, s0 - 0.05, s1 + op.w, t - 0.03, t + 0.03, Z(h + 0.02), Z(h + 0.07), { ref, col: '#8d9496', cat: 'PUERTAS', fixLike: true });
      }
      else if (def.mode === 'fold') {
        // plegable: paneles estrechos que alternan de lado
        const k = 4, seg = op.w / k;
        for (let i = 0; i < k; i++) { const a0 = s0 + i * seg + 0.01, a1 = a0 + seg - 0.02, tt = (i % 2 ? -1 : 1) * 0.035; box(w.a, u, n, a0, a1, tt - 0.02, tt + 0.02, Z(0.01), hz + oz, leafM); }
      }
      else if (def.mode === 'roll') {
        // enrollable: cortina de láminas y cajón superior
        box(w.a, u, n, s0, s1, -0.03, 0.03, Z(0.01), Z(h - 0.22), leafM);
        for (let z = 0.12; z < h - 0.26; z += 0.12) box(w.a, u, n, s0, s1, -0.035, 0.035, Z(z), Z(z + 0.04), { ref, col: '#6f797d', cat: 'PUERTAS', fixLike: true });
        box(w.a, u, n, s0 - 0.03, s1 + 0.03, -0.07, 0.07, Z(h - 0.24), Z(h), { ref, col: '#7f898d', cat: 'PUERTAS', fixLike: true });
      }
      else if (def.mode === 'sect') {
        // seccional: paneles horizontales que suben
        for (let z = 0; z < h - 0.05; z += 0.5) box(w.a, u, n, s0, s1, -0.03, 0.03, Z(z + 0.01), Z(Math.min(z + 0.47, h)), leafM);
        for (let z = 0.5; z < h; z += 0.5) box(w.a, u, n, s0, s1, -0.034, 0.034, Z(z - 0.012), Z(z + 0.005), { ref, col: '#4b5250', cat: 'PUERTAS', fixLike: true });
      }
      else leaf(s0, 1, op.w - 0.01, def.glass ? glassLeaf : leafM, hoja);
    }
    _leafDeco(deco, H, d, e, len, h, vplate, box, ref, Z, oz, cut) {
      const dk = { ref, col: '#5a361c', cat: 'PUERTAS', fixLike: true, both: true };
      const mt = { ref, col: '#87939a', cat: 'PUERTAS', fixLike: true, both: true };
      const gl = { ref, glass: true, both: true, col: '#a9d4e8', cat: 'VIDRIOS' };
      const pair = fn => [-0.021, 0.021].forEach(fn);
      const tabl = (rows) => rows.forEach(([a, b]) => { if (b > cut) return; [0, 1].forEach(c => { const cw = (len - 0.24) / 2, x0 = 0.08 + c * (cw + 0.08); pair(t => vplate(H, d, e, t, x0, x0 + cw, Z(a), Z(b), dk)); }); });
      switch (deco) {
        case 'tablero': tabl([[0.12, 0.78], [0.9, 1.45], [1.57, h - 0.12]]); break;
        case 'panel': pair(t => { vplate(H, d, e, t, 0.1, len - 0.1, Z(0.12), Z(1.0), dk); vplate(H, d, e, t, 0.1, len - 0.1, Z(1.1), Z(h - 0.12), dk); }); break;
        case 'vidriera': pair(t => { if (h - 0.15 < cut) vplate(H, d, e, t, 0.12, len - 0.12, Z(0.95), Z(h - 0.15), gl); }); break;
        case 'ventana_sup': pair(t => vplate(H, d, e, t, 0.12, len - 0.12, Z(1.55), Z(h - 0.12), gl)); tabl([[0.12, 1.45]]); break;
        case 'principal': pair(t => { vplate(H, d, e, t, 0.12, len - 0.12, Z(1.2), Z(h - 0.12), gl); vplate(H, d, e, t, 0.1, len - 0.1, Z(0.12), Z(1.1), mt); }); break;
        case 'ojo': pair(t => vplate(H, d, e, t, len / 2 - 0.13, len / 2 + 0.13, Z(1.4), Z(1.66), gl)); break;
        case 'nervios': for (let x = 0.15; x < len - 0.1; x += 0.15) pair(t => vplate(H, d, e, t, x - 0.02, x + 0.02, Z(0.1), Z(Math.min(h - 0.1, cut)), mt)); break;
        case 'emerg': box(H, d, e, 0.1, len - 0.1, -0.04, 0.04, Z(0.98), Z(1.02), { ref, col: '#c9ced1', cat: 'PUERTAS', fixLike: true }); break;
        case 'louver': for (let z = 0.1; z < h - 0.15; z += 0.07) pair(t => vplate(H, d, e, t, 0.12, len - 0.12, Z(z), Z(z + 0.035), dk)); break;
        default: break;
      }
      if (1.0 < cut && deco !== 'emerg') [-1, 1].forEach(sg => box(H, d, e, len - 0.1, len - 0.06, sg * 0.02, sg * 0.05, Z(0.98), Z(1.02), { ref, col: '#b8c0c3', cat: 'PUERTAS', fixLike: true }));
      void oz;
    }

    // ---------------- dibujo ----------------
    render() {
      const c = this.c, dpr = window.devicePixelRatio || 1;
      const W = c.clientWidth, H = c.clientHeight; if (!W || !H) return;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      this.W = W; this.H = H; this.build(); this.draw(this.g, dpr);
    }
    draw(g, dpr) {
      const o = this.opts, real = o.mode === 'real', xray = o.mode === 'xray', W = this.W, H = this.H, K = HP.TEX_K, persp = this.cam.persp;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = g.createLinearGradient(0, 0, 0, H);
      const P0 = HP.P, empty = !P0.walls.length && !P0.pipes.length && !(P0.solids || []).length && !P0.fixtures.length && !P0.floors.length;
      if (empty) { bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#ffffff'); } else if (real) { bg.addColorStop(0, '#dcebf2'); bg.addColorStop(0.55, '#f1f6f4'); bg.addColorStop(1, '#e4ece6'); } else { bg.addColorStop(0, '#fbfdfc'); bg.addColorStop(1, '#eef5f2'); }
      g.fillStyle = bg; if (o.noBg) g.clearRect(0, 0, W, H); else g.fillRect(0, 0, W, H);
      const b = HP.bounds(false);
      if (o.noBg) { /* portada: fondo transparente */ } else if (real && o.terrain && !empty) this._terrain(g, dpr, b); else this._groundGrid(g, b);
      if (real && o.shadows && !empty && !o.noBg) this._shadows(g);

      const V = this.viewVec(), C = persp ? this.camPos() : null, items = [];
      this.prims.forEach(pr => {
        if (pr.k === 'q') {
          const sp = pr.p.map(q => this.proj(q[0], q[1], q[2]));
          let dep = 0, cx = 0, cy = 0, cz = 0; sp.forEach(s => dep += s[2]); dep /= sp.length;
          pr.p.forEach(q => { cx += q[0]; cy += q[1]; cz += q[2]; }); cx /= pr.p.length; cy /= pr.p.length; cz /= pr.p.length;
          const vv = persp ? [C[0] - cx, C[1] - cy, C[2] - cz] : V;
          const nd = pr.n[0] * vv[0] + pr.n[1] * vv[1] + pr.n[2] * vv[2];
          if (!pr.both && !pr.glass && (real || pr.fix || pr.fixLike) && nd < -1e-6) return;
          items.push({ pr, sp, hs: pr.holes ? pr.holes.map(L => L.map(q => this.proj(q[0], q[1], q[2]))) : null, dep: dep + (pr.bias || 0) });
        } else if (pr.k === 't') { const a = this.proj(...pr.a), bb = this.proj(...pr.b); items.push({ pr, a, b: bb, dep: (a[2] + bb[2]) / 2 - pr.r * (pr.fit ? 0.9 : 0.5) }); }
        else if (pr.k === 'b') { const a = this.proj(...pr.p); items.push({ pr, a, dep: a[2] - pr.r * 1.2 }); }
      });
      items.sort((x, y) => y.dep - x.dep);
      this.picks = [];
      // contorno de la selección: se dibuja junto a su cara, así queda oculto cuando otro elemento está delante
      const selHit = ref => !!(this.sel && ref && ref.kind === this.sel.kind && ref.id === this.sel.id);
      const s = this.cam.s, edges = real && o.edges;
      for (const it of items) {
        const pr = it.pr;
        if (pr.k === 'q') {
          const sp = it.sp, n = pr.n, nl = Math.hypot(n[0], n[1], n[2]) || 1;
          const lit = n[2] / nl > 0.99 ? 1 : (nl < 0.5 ? 0.85 : 0.52 + 0.48 * Math.max(0, (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / nl));
          let alpha = 1;
          if (pr.glass) alpha = xray ? 0.08 : 0.3;
          else if (pr.floor) alpha = xray ? 0.1 : (real ? o.floorAlpha : 0.3);
          else if (pr.fix || pr.fixLike) alpha = xray ? 0.18 : (real ? 1 : 0.85);
          else alpha = xray ? 0.06 : (real ? 1 : (pr.top ? 0.5 : 0.16));
          if (pr.slab && real) alpha = Math.max(alpha, 0.85);
          g.globalAlpha = alpha;
          if (pr.tex && sp.length === 4) {
            const P0 = pr.p[0], P1 = pr.p[1], P3 = pr.p[3];
            const Lu = Math.hypot(P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]), Lv = Math.hypot(P3[0] - P0[0], P3[1] - P0[1], P3[2] - P0[2]);
            if (Lu > 1e-6 && Lv > 1e-6) {
              if (persp) { g.save(); this._poly(g, sp); g.clip(); }
              const Su = [(sp[1][0] - sp[0][0]) / Lu, (sp[1][1] - sp[0][1]) / Lu], Sv = [(sp[3][0] - sp[0][0]) / Lv, (sp[3][1] - sp[0][1]) / Lv];
              const u0 = pr.u0 || 0, v0 = pr.v0 || 0;
              g.setTransform(dpr * Su[0] / K, dpr * Su[1] / K, dpr * Sv[0] / K, dpr * Sv[1] / K, dpr * (sp[0][0] - u0 * Su[0] - v0 * Sv[0]), dpr * (sp[0][1] - u0 * Su[1] - v0 * Sv[1]));
              g.fillStyle = HP.texPattern(g, pr.tex);
              const e = persp ? 0.15 : 0.012;
              g.fillRect((u0 - e) * K, (v0 - e) * K, (Lu + 2 * e) * K, (Lv + 2 * e) * K);
              g.setTransform(dpr, 0, 0, dpr, 0, 0);
              if (persp) g.restore();
              if (lit < 0.999) { this._poly(g, sp); g.fillStyle = `rgba(20,30,28,${(1 - lit) * 0.62})`; g.fill(); }
            }
          } else {
            this._poly(g, sp);
            if (it.hs) it.hs.forEach(h => { g.moveTo(h[0][0], h[0][1]); for (let i = 1; i < h.length; i++) g.lineTo(h[i][0], h[i][1]); g.closePath(); });
            let col = pr.col;
            if (!real && !pr.fix && !pr.fixLike && !pr.floor && !pr.glass) col = pr.top ? '#9fc6bb' : '#dcefe9';
            if (!real && pr.floor) col = '#bfe0d6';
            g.fillStyle = rgba(col, lit, 1); g.fill(it.hs ? 'evenodd' : 'nonzero');
            if (!real || pr.glass) { g.globalAlpha = xray ? 0.3 : 0.55; g.strokeStyle = pr.glass ? '#6aa8c2' : '#5d7f76'; g.lineWidth = 0.8; g.stroke(); }
          }
          if (edges && !pr.glass) {
            g.globalAlpha = Math.min(1, alpha) * 0.55; g.strokeStyle = '#1f2826'; g.lineWidth = 0.75; g.beginPath();
            const E = pr.ed || sp.map((_, i) => i);
            E.forEach(i => { const a = sp[i], c2 = sp[(i + 1) % sp.length]; g.moveTo(a[0], a[1]); g.lineTo(c2[0], c2[1]); });
            g.stroke();
          }
          g.globalAlpha = 1;
          if (pr.ref) this.picks.push({ ref: pr.ref, poly: sp });
          if (selHit(pr.ref)) { g.globalAlpha = 0.95; g.strokeStyle = '#ffb020'; g.lineWidth = 2.2; this._poly(g, sp); g.stroke(); g.globalAlpha = 1; }
        } else if (pr.k === 't') {
          const f = persp ? (this.cam.dist / Math.max(1, this.cam.dist + (it.a[2] + it.b[2]) / 2)) : 1;
          const w = Math.max(xray ? 1.6 : 1.2, pr.r * 2 * s * f), [a, bb] = [it.a, it.b];
          g.lineCap = pr.fit && !pr.bend ? 'butt' : 'round';
          g.strokeStyle = rgba(pr.col, 0.7, 1); g.lineWidth = w;
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(bb[0], bb[1]); g.stroke();
          const dx = bb[0] - a[0], dy = bb[1] - a[1], l = Math.hypot(dx, dy) || 1, ox = -dy / l * w * 0.18, oy = dx / l * w * 0.18, sg = oy > 0 ? -1 : 1;
          g.strokeStyle = rgba(pr.col, 1.22, 1); g.lineWidth = w * 0.55;
          g.beginPath(); g.moveTo(a[0] + ox * sg, a[1] + oy * sg); g.lineTo(bb[0] + ox * sg, bb[1] + oy * sg); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = Math.max(0.7, w * 0.15);
          g.beginPath(); g.moveTo(a[0] + ox * sg * 2, a[1] + oy * sg * 2); g.lineTo(bb[0] + ox * sg * 2, bb[1] + oy * sg * 2); g.stroke();
          if (pr.fit && !pr.bend && w > 4) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 0.8; g.lineCap = 'butt';
            const px = -dy / l * w / 2, py = dx / l * w / 2; g.beginPath(); g.moveTo(bb[0] + px, bb[1] + py); g.lineTo(bb[0] - px, bb[1] - py); g.stroke(); }
          if (pr.ref) this.picks.push({ ref: pr.ref, seg: [a, bb], w });
          if (selHit(pr.ref)) { g.strokeStyle = '#ffb020'; g.lineWidth = w + 5; g.globalAlpha = 0.45; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(bb[0], bb[1]); g.stroke(); g.globalAlpha = 1; }
        } else if (pr.k === 'b') {
          const f = persp ? (this.cam.dist / Math.max(1, this.cam.dist + it.a[2])) : 1;
          const r = Math.max(1, pr.r * s * f), a = it.a;
          const gr = g.createRadialGradient(a[0] - r * 0.35, a[1] - r * 0.35, r * 0.1, a[0], a[1], r);
          gr.addColorStop(0, rgba(pr.col, 1.45, 1)); gr.addColorStop(1, rgba(pr.col, 0.62, 1));
          g.fillStyle = gr; g.beginPath(); g.arc(a[0], a[1], r, 0, Math.PI * 2); g.fill();
        }
      }
      g.save(); g.setLineDash([4, 3]); g.lineWidth = 1;
      this.prims.forEach(l => { if (l.k !== 'ln') return; const a = this.proj(...l.a), b2 = this.proj(...l.b);
        g.strokeStyle = l.col; g.globalAlpha = l.ref0 ? 0.45 : 0.85; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b2[0], b2[1]); g.stroke(); });
      g.restore(); g.globalAlpha = 1;
      const boxes = []; g.textAlign = 'center'; g.textBaseline = 'middle';
      this.prims.filter(p => p.k === 'lbl').sort((a, c) => ((c.big ? 2 : c.tiny ? 0 : 1) - (a.big ? 2 : a.tiny ? 0 : 1))).forEach(l => {
        const a = this.proj(...l.p); g.font = (l.big ? '700 13px ' : l.tiny ? '600 9.5px ' : '600 10.5px ') + HP.FONT;
        const tw = g.measureText(l.text).width + (l.tiny ? 6 : 10), th = l.big ? 20 : l.tiny ? 13 : 16, bx = [a[0] - tw / 2 - 2, a[1] - th / 2 - 2, a[0] + tw / 2 + 2, a[1] + th / 2 + 2];
        if (!l.big && boxes.some(q => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])) return;
        boxes.push(bx);
        g.fillStyle = 'rgba(255,255,255,.93)'; this._rr(g, a[0] - tw / 2, a[1] - th / 2, tw, th, l.tiny ? 4 : 8); g.fill();
        g.strokeStyle = l.col; g.lineWidth = 1; g.stroke(); g.fillStyle = l.big ? '#0f3d34' : l.col; g.fillText(l.text, a[0], a[1] + 0.5);
      });
      if (!o.noBg) this._gizmo(g);
    }
    _terrain(g, dpr, b) {
      const m = 4, z = (HP.P.groundZ ?? -0.12) - 0.001, x0 = b.x0 - m, x1 = b.x1 + m, y0 = b.y0 - m, y1 = b.y1 + m, K = HP.TEX_K;
      const n = this.cam.persp ? 6 : 1;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const a = x0 + (x1 - x0) * i / n, c = x0 + (x1 - x0) * (i + 1) / n, d = y0 + (y1 - y0) * j / n, e = y0 + (y1 - y0) * (j + 1) / n;
        const sp = [this.proj(a, d, z), this.proj(c, d, z), this.proj(c, e, z), this.proj(a, e, z)], Lu = c - a, Lv = e - d;
        g.save(); this._poly(g, sp); g.clip();
        const Su = [(sp[1][0] - sp[0][0]) / Lu, (sp[1][1] - sp[0][1]) / Lu], Sv = [(sp[3][0] - sp[0][0]) / Lv, (sp[3][1] - sp[0][1]) / Lv];
        g.setTransform(dpr * Su[0] / K, dpr * Su[1] / K, dpr * Sv[0] / K, dpr * Sv[1] / K, dpr * (sp[0][0] - a * Su[0] - d * Sv[0]), dpr * (sp[0][1] - a * Su[1] - d * Sv[1]));
        g.fillStyle = HP.texPattern(g, 'grama'); g.fillRect((a - 0.3) * K, (d - 0.3) * K, (Lu + 0.6) * K, (Lv + 0.6) * K);
        g.restore();
      }
      // desvanecer bordes
      const sp = [this.proj(x0, y0, z), this.proj(x1, y0, z), this.proj(x1, y1, z), this.proj(x0, y1, z)];
      g.save(); this._poly(g, sp); g.strokeStyle = 'rgba(241,246,244,.9)'; g.lineWidth = 14; g.stroke(); g.restore();
    }
    _shadows(g) {
      const P = HP.P, zg = HP.P.groundZ ?? -0.12, L = LIGHT, path = new Path2D(); let any = false;
      const hullOf = pts => {
        const q = pts.map(p => { const t = (p[2] - zg) / L[2]; return [p[0] - L[0] * t, p[1] - L[1] * t]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
        q.forEach(p => { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
        q.slice().reverse().forEach(p => { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); });
        return lo.slice(0, -1).concat(up.slice(0, -1));
      };
      const addBox = c => { const h = hullOf(c); if (h.length < 3) return; h.forEach((p, i) => { const s = this.proj(p[0], p[1], zg); i ? path.lineTo(s[0], s[1]) : path.moveTo(s[0], s[1]); }); path.closePath(); any = true; };
      P.walls.forEach(w => {
        const L2 = HP.dist(w.a, w.b); if (L2 < 1e-3) return;
        const u = { x: (w.b.x - w.a.x) / L2, y: (w.b.y - w.a.y) / L2 }, n = { x: -u.y * w.t / 2, y: u.x * w.t / 2 }, oz = HP.lvZ(w);
        HP.wallPieces(w).forEach(pc => {
          const z1 = Math.min(pc.z1, this.opts.cut) + oz, z0 = pc.z0 + oz; if (z1 <= z0) return;
          const A = add(w.a, u, pc.s0), B = add(w.a, u, pc.s1), c = [];
          [add(A, n, 1), add(B, n, 1), add(B, n, -1), add(A, n, -1)].forEach(p => { c.push([p.x, p.y, z0], [p.x, p.y, z1]); });
          addBox(c);
        });
      });
      P.fixtures.forEach(f => { const T = HP.FIX[f.type]; if (!T || T.box || (T.h || 0) < 0.3) return; const oz = HP.lvZ(f), c = [];
        [[-T.w / 2, -T.l / 2], [T.w / 2, -T.l / 2], [T.w / 2, T.l / 2], [-T.w / 2, T.l / 2]].forEach(([x, y]) => { const p = HP.fixLocalToWorld(f, x, y); c.push([p.x, p.y, oz], [p.x, p.y, oz + T.h]); }); addBox(c); });
      (P.solids || []).forEach(so => { if (HP.solidHidden(so)) return; const pts = HP.solidPts(so); if (pts.length < 2 || Math.max(...pts.map(q => q[2])) < zg + 0.3) return;
        const c = so.kind === 'cyl' ? [-1, 1].flatMap(sx => [-1, 1].flatMap(sy => [so.a, so.b].map(q => [q[0] + sx * so.r, q[1] + sy * so.r, Math.max(q[2], zg)]))) : pts.map(q => [q[0], q[1], Math.max(q[2], zg)]); addBox(c); });
      if (any) { g.fillStyle = 'rgba(25,40,32,.2)'; g.fill(path, 'nonzero'); }
    }
    _poly(g, sp) { g.beginPath(); g.moveTo(sp[0][0], sp[0][1]); for (let i = 1; i < sp.length; i++) g.lineTo(sp[i][0], sp[i][1]); g.closePath(); }
    _rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    _groundGrid(g, b) {
      const m = 3, x0 = Math.floor(b.x0 - m), x1 = Math.ceil(b.x1 + m), y0 = Math.floor(b.y0 - m), y1 = Math.ceil(b.y1 + m), z = (HP.P.groundZ ?? -0.12) - 0.01;
      g.strokeStyle = 'rgba(23,105,90,.10)'; g.lineWidth = 1; g.beginPath();
      for (let x = x0; x <= x1; x++) { const a = this.proj(x, y0, z), c = this.proj(x, y1, z); g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); }
      for (let y = y0; y <= y1; y++) { const a = this.proj(x0, y, z), c = this.proj(x1, y, z); g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); }
      g.stroke();
    }
    _gizmo(g) {
      const narrow = this.W < 560, cx = narrow ? this.W - 44 : 46, cy = narrow ? 150 : this.H - 46, th = this.cam.th * D2R, ph = this.cam.ph * D2R;
      const ax = (x, y, z) => { const xr = x * Math.cos(th) - y * Math.sin(th), yr = x * Math.sin(th) + y * Math.cos(th); return [cx + 24 * xr, cy - 24 * (yr * Math.sin(ph) + z * Math.cos(ph))]; };
      g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(23,105,90,.25)'; g.lineWidth = 1; g.stroke();
      [[1, 0, 0, '#d9473b', 'E'], [0, 1, 0, '#17695a', 'N'], [0, 0, 1, '#1f7fd1', 'Z']].forEach(([x, y, z, c, t]) => {
        const p = ax(x, y, z); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(p[0], p[1]); g.stroke();
        g.fillStyle = c; g.font = '700 10px ' + HP.FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; const q = ax(x * 1.3, y * 1.3, z * 1.3); g.fillText(t, q[0], q[1]);
      });
    }
    pick(x, y) { const h = this._pick(x, y); return h && HP.isLocked(h.kind, h.id) ? null : h; }
    _pick(x, y) {
      for (let i = this.picks.length - 1; i >= 0; i--) {
        const pk = this.picks[i];
        if (pk.poly) { if (inPoly(x, y, pk.poly)) return pk.ref; } else if (segD(x, y, pk.seg[0], pk.seg[1]) < pk.w / 2 + 4) return pk.ref;
      }
      return null;
    }
    snapshot(W, H, scale, view) {
      const save = { cam: JSON.parse(JSON.stringify(this.cam)), W: this.W, H: this.H, sel: this.sel };
      const keep = !view && this.W;
      this.W = keep ? this.W : W; this.H = keep ? this.H : H; this.sel = null;
      if (view) { this.cam.th = view[0]; this.cam.ph = view[1]; this.fit(W, H); } else if (!keep) this.fit(W, H);
      this.build();
      const cv = document.createElement('canvas'); cv.width = Math.round(this.W * scale); cv.height = Math.round(this.H * scale);
      this.draw(cv.getContext('2d'), scale);
      Object.assign(this, { cam: save.cam, W: save.W, H: save.H, sel: save.sel }); this.dirty = true;
      return cv.toDataURL('image/png');
    }
    _loop() { const tick = () => { if (this.dirty && this.c.offsetParent !== null) { this.dirty = false; this.render(); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    _bind() {
      const c = this.c, ptrs = new Map(); let moved = 0, last = null, pinch = null;
      c.addEventListener('contextmenu', e => e.preventDefault());
      c.addEventListener('pointerdown', e => {
        c.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
        moved = 0; last = { x: e.offsetX, y: e.offsetY, btn: e.button, shift: e.shiftKey };
        if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, s: this.cam.s }; }
      });
      c.addEventListener('pointermove', e => {
        if (!ptrs.has(e.pointerId)) return;
        ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
        if (ptrs.size === 2 && pinch) {
          const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          this.cam.px += m.x - pinch.m.x; this.cam.py += m.y - pinch.m.y; pinch.m = m;
          this._zoomAt(m.x, m.y, (pinch.s * d / pinch.d) / this.cam.s); moved = 99; this.dirty = true; return;
        }
        const dx = e.offsetX - last.x, dy = e.offsetY - last.y; moved += Math.abs(dx) + Math.abs(dy);
        if (last.btn === 2 || last.btn === 1 || last.shift || this.nav === 'pan') { this.cam.px += dx; this.cam.py += dy; }
        else { this.cam.th -= dx * 0.4; this.cam.ph = Math.max(2, Math.min(89.9, this.cam.ph + dy * 0.3)); }
        last.x = e.offsetX; last.y = e.offsetY; this.dirty = true;
      });
      c.addEventListener('pointerup', e => { if (ptrs.size === 1 && moved < 5) HP.emit('select', this.pick(e.offsetX, e.offsetY)); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; });
      c.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; });
      c.addEventListener('wheel', e => { e.preventDefault(); this._zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)); this.dirty = true; }, { passive: false });
      new ResizeObserver(() => { this.dirty = true; }).observe(c);
    }
    _zoomAt(x, y, f) {
      const s0 = this.cam.s, s1 = Math.max(3, Math.min(3000, s0 * f)), k = s1 / s0, cx = this.W / 2 + this.cam.px, cy = this.H / 2 + this.cam.py;
      this.cam.px += (x - cx) * (1 - k); this.cam.py += (y - cy) * (1 - k); this.cam.s = s1;
    }
  }
  function xy(p) { return [p.x, p.y]; }
  function rgbaHex(h, f) { const [r, g, b] = hexRgb(h); const c = v => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0'); return '#' + c(r) + c(g) + c(b); }
  HP.shadeHex = rgbaHex;
  function inPoly(x, y, p) { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1]; if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; } return ins; }
  function segD(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((x - a[0]) * dx + (y - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }
  HP.View3D = View3D;
})(window.HP);
