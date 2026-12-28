/* Civil A3D — editor de planta 2D (SVG). Coordenadas del proyecto en metros, eje Y hacia el norte. */
(function (HP) {
  'use strict';
  const FLOORTINT = { ceramica: '#f1e8d6', madera: '#ecd6b9', concreto: '#e6e5e0', baldosa: '#dfe5e4', grama: '#d9ecd2' };
  const r2 = HP.r2;

  class Plan2D {
    constructor(svg) {
      this.svg = svg; this.view = { cx: 4, cy: 3.5, k: 60 };
      this.tool = 'select'; this.opt = {}; this.chain = null; this.hover = null; this.sel = null; this.drag = null;
      this.group = []; this.box = null; this.mv = null; this._ptype = 'mouse'; this._shift = false;
      this.W = 800; this.H = 600; this.dirty = true;
      this._bind(); this._loop();
    }
    // ---------- transformaciones ----------
    sx(x) { return (x - this.view.cx) * this.view.k + this.W / 2; }
    sy(y) { return (this.view.cy - y) * this.view.k + this.H / 2; }
    wx(X) { return (X - this.W / 2) / this.view.k + this.view.cx; }
    wy(Y) { return this.view.cy - (Y - this.H / 2) / this.view.k; }
    fit() {
      const b = HP.bounds(true), W = this.svg.clientWidth || 800, H = this.svg.clientHeight || 600;
      this.view.cx = (b.x0 + b.x1) / 2; this.view.cy = (b.y0 + b.y1) / 2;
      this.view.k = Math.max(4, Math.min(600, Math.min(W / ((b.x1 - b.x0) + 2), H / ((b.y1 - b.y0) + 2))));
      this.dirty = true;
    }
    setTool(t) { this.tool = t; this.chain = null; this.calib = null; this.mv = null; this.box = null; this.dirty = true; HP.emit('chain', null); }

    // ---------- dibujo ----------
    _loop() { const f = () => { if (this.dirty && this.svg.clientWidth) { this.dirty = false; this.render(); } requestAnimationFrame(f); }; requestAnimationFrame(f); }
    render() {
      this.W = this.svg.clientWidth; this.H = this.svg.clientHeight;
      this.W = this.svg.clientWidth; this.H = this.svg.clientHeight;
      this.svg.setAttribute('viewBox', `0 0 ${this.W} ${this.H}`);
      this.svg.innerHTML = `<g transform="rotate(${this.rot || 0} ${(this.W / 2).toFixed(1)} ${(this.H / 2).toFixed(1)})">${this.svgBody(false)}</g>`;
    }
    svgBody(clean, allLv) {
      const P = allLv ? HP.P : HP.vis(), k = this.view.k, X = x => this.sx(x).toFixed(1), Y = y => this.sy(y).toFixed(1);
      const s = this.sel, G = this.group || [], isSel = (kind, id) => (s && s.kind === kind && s.id === id) || G.some(g => g.kind === kind && g.id === id);
      const lay = HP.layers || {}, out = [];
      out.push(`<defs><pattern id="hatchW" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#3f4d49"/><path d="M0 0V6" stroke="#8fa39d" stroke-width="1"/></pattern><pattern id="hatchL" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#8a4f37"/><path d="M0 0V7" stroke="#c98d6e" stroke-width="1.2"/></pattern></defs>`);
      out.push(`<rect x="0" y="0" width="${this.W}" height="${this.H}" fill="#fbfdfc"/>`);
      // imagen de fondo
      if (P.bg && P.bg.src && lay.bg !== false) {
        out.push(`<image href="${P.bg.src}" x="${X(P.bg.x)}" y="${Y(P.bg.y + P.bg.h)}" width="${(P.bg.w * k).toFixed(1)}" height="${(P.bg.h * k).toFixed(1)}" opacity="${P.bg.op ?? 0.5}" preserveAspectRatio="none"/>`);
      }
      // rejilla
      if (!clean && P.settings.grid) {
        const steps = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50]; const st = steps.find(v => v * k >= 14) || 50;
        const big = st < 1 ? 1 : st * 5;
        const x0 = this.wx(-this.W * 0.5), x1 = this.wx(this.W * 1.5), y0 = this.wy(this.H * 1.5), y1 = this.wy(-this.H * 0.5);
        let dm = '', dM = '';
        for (let x = Math.floor(x0 / st) * st; x <= x1; x += st) { const m = Math.abs(x / big - Math.round(x / big)) < 1e-6; const l = `M${X(x)} 0V${this.H}`; m ? dM += l : dm += l; }
        for (let y = Math.floor(y0 / st) * st; y <= y1; y += st) { const m = Math.abs(y / big - Math.round(y / big)) < 1e-6; const l = `M0 ${Y(y)}H${this.W}`; m ? dM += l : dm += l; }
        out.push(`<path d="${dm}" stroke="#e3eeea" stroke-width="1"/><path d="${dM}" stroke="#cfe2dc" stroke-width="1"/>`);
        out.push(`<path d="M${X(0)} ${Y(0)}h28M${X(0)} ${Y(0)}v-28" stroke="#17695a" stroke-width="1.5" opacity=".6"/>`);
      }
      // referencia DXF
      if (P.ref.segs.length && lay.ref !== false) {
        const vis = P.ref.layers.map(l => l.visible !== false); let d = '';
        const cl = HP.P.cur; P.ref.segs.forEach(g => { if (vis[g[4]] === false || (g[5] && g[5] !== cl)) return; d += `M${X(g[0])} ${Y(g[1])}L${X(g[2])} ${Y(g[3])}`; });
        out.push(`<path d="${d}" stroke="#8da39c" stroke-width="1" fill="none" opacity=".85"/>`);
        P.ref.texts.forEach(t => { if (vis[t.l] === false || (t.lv && t.lv !== HP.P.cur)) return; const fs = Math.max(6, (t.h || 0.15) * k); if (fs < 5 || fs > 200) return; out.push(`<text x="${X(t.x)}" y="${Y(t.y)}" font-size="${fs.toFixed(1)}" fill="#8da39c">${HP.esc(t.t)}</text>`); });
      }
      // piso inferior como referencia (fantasma) y bajantes de otros pisos
      if (!allLv && !clean) {
        const li = HP.P.levels.indexOf(HP.curLv()), below = HP.P.levels[li - 1];
        if (this.ghostAll) HP.P.levels.forEach(l => { if (l.id === HP.P.cur || l === below) return; let d = ''; HP.P.walls.filter(w => w.lv === l.id).forEach(w => {
          const L = HP.dist(w.a, w.b); if (L < 1e-4) return; const n = { x: -(w.b.y - w.a.y) / L * w.t / 2, y: (w.b.x - w.a.x) / L * w.t / 2 };
          d += `M${X(w.a.x + n.x)} ${Y(w.a.y + n.y)}L${X(w.b.x + n.x)} ${Y(w.b.y + n.y)}L${X(w.b.x - n.x)} ${Y(w.b.y - n.y)}L${X(w.a.x - n.x)} ${Y(w.a.y - n.y)}Z`; });
          out.push(`<path d="${d}" fill="rgba(31,127,209,.06)" stroke="#9db7d6" stroke-width="1" stroke-dasharray="2 3"/>`);
          HP.P.pipes.filter(p => p.lv === l.id && !p.vert).forEach(p => out.push(`<path d="M${X(p.a.x)} ${Y(p.a.y)}L${X(p.b.x)} ${Y(p.b.y)}" stroke="${HP.pipeColor(p)}" stroke-width="${Math.max(1, HP.dOut(p.d) * k).toFixed(1)}" opacity=".22"/>`)); });
        if (this.ghostAll && below) HP.P.pipes.filter(p => p.lv === below.id && !p.vert).forEach(p => out.push(`<path d="M${X(p.a.x)} ${Y(p.a.y)}L${X(p.b.x)} ${Y(p.b.y)}" stroke="${HP.pipeColor(p)}" stroke-width="${Math.max(1, HP.dOut(p.d) * k).toFixed(1)}" opacity=".22"/>`));
        if (below) { let d = ''; HP.P.walls.filter(w => w.lv === below.id).forEach(w => {
          const L = HP.dist(w.a, w.b); if (L < 1e-4) return; const n = { x: -(w.b.y - w.a.y) / L * w.t / 2, y: (w.b.x - w.a.x) / L * w.t / 2 };
          d += `M${X(w.a.x + n.x)} ${Y(w.a.y + n.y)}L${X(w.b.x + n.x)} ${Y(w.b.y + n.y)}L${X(w.b.x - n.x)} ${Y(w.b.y - n.y)}L${X(w.a.x - n.x)} ${Y(w.a.y - n.y)}Z`; });
          out.push(`<path d="${d}" fill="rgba(120,140,135,.12)" stroke="#9fb3ad" stroke-width="1" stroke-dasharray="5 4"/>`); }
        this._risers().forEach(p => out.push(`<circle cx="${X(p.a.x)}" cy="${Y(p.a.y)}" r="${Math.max(5, HP.dOut(p.d) * k / 2 + 2).toFixed(1)}" fill="#fff" stroke="${HP.pipeColor(p)}" stroke-width="1.6" stroke-dasharray="3 2"/><text x="${(this.sx(p.a.x) + 9).toFixed(1)}" y="${(this.sy(p.a.y) + 14).toFixed(1)}" class="plbl" fill="${HP.pipeColor(p)}">↕ ${HP.SYS[p.sys].short} de ${(HP.lvById(p.lv) || {}).name}</text>`));
      }
      // pisos
      if (lay.floors !== false) P.floors.forEach(f => {
        const x0 = Math.min(f.x1, f.x2), x1 = Math.max(f.x1, f.x2), y0 = Math.min(f.y1, f.y2), y1 = Math.max(f.y1, f.y2);
        out.push(`<rect x="${X(x0)}" y="${Y(y1)}" width="${((x1 - x0) * k).toFixed(1)}" height="${((y1 - y0) * k).toFixed(1)}" fill="${FLOORTINT[f.mat] || '#eee'}" stroke="${isSel('floor', f.id) ? '#ffb020' : 'none'}" stroke-width="2" stroke-dasharray="${isSel('floor', f.id) ? '6 3' : ''}"/>`);
        if (k > 25 && lay.names !== false) out.push(`<text x="${X((x0 + x1) / 2)}" y="${Y((y0 + y1) / 2)}" class="flbl" text-anchor="middle">${HP.FLOORMAT[f.mat] ? HP.FLOORMAT[f.mat].split(' ')[0] : ''} · ${r2((x1 - x0) * (y1 - y0))} m²</text>`);
      });
      // hueco de la escalera que llega desde el piso de abajo
      if (lay.floors !== false) HP.stairHoles(HP.P, HP.P.cur).forEach(h => {
        const a = X(h.x0), b = X(h.x1), c = Y(h.y1), d = Y(h.y0);
        out.push(`<g pointer-events="none"><rect x="${a}" y="${c}" width="${((h.x1 - h.x0) * k).toFixed(1)}" height="${((h.y1 - h.y0) * k).toFixed(1)}" fill="#fff" fill-opacity=".85" stroke="#5b6b66" stroke-width="1.2" stroke-dasharray="6 4"/><path d="M${a} ${c}L${b} ${d}M${b} ${c}L${a} ${d}" stroke="#9aa8a3" stroke-width="1" fill="none"/>${k > 25 ? `<text x="${X((h.x0 + h.x1) / 2)}" y="${Y((h.y0 + h.y1) / 2)}" class="flbl" text-anchor="middle">Vacío</text>` : ''}</g>`);
      });
      // sólidos importados: planta de sus caras horizontales (o círculo / franja si es cilindro)
      if (lay.solids !== false) (P.solids || []).forEach(so => { if (HP.solidHidden(so)) return;
        const sel = isSel('solid', so.id), st = sel ? '#ffb020' : HP.shadeHex(so.col, 0.6), sw = sel ? 2.4 : 1;
        if (so.kind === 'cyl') {
          const a = so.a, b = so.b;
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01) out.push(`<circle cx="${X(a[0])}" cy="${Y(a[1])}" r="${Math.max(1.5, so.r * k).toFixed(1)}" fill="${so.col}" fill-opacity=".3" stroke="${st}" stroke-width="${sw}"/>`);
          else out.push(`<path d="M${X(a[0])} ${Y(a[1])}L${X(b[0])} ${Y(b[1])}" stroke="${so.col}" stroke-width="${Math.max(1.2, 2 * so.r * k).toFixed(1)}" opacity=".8"/>`);
        } else {
          let d = '';
          (so.faces || []).filter(f => f.n && Math.abs(f.n[2]) > 0.9).forEach(f => f.loops.forEach(L => { d += 'M' + L.map(q => `${X(q[0])} ${Y(q[1])}`).join('L') + 'Z'; }));
          // rejas: barras y postes en sólido oscuro (como el dibujo técnico), con una línea de eje entre extremos
          if (so.reja && d) out.push(`<path d="${d}" fill="${sel ? '#ffb020' : so.col}" fill-opacity=".92" stroke="${sel ? '#ffb020' : so.col}" stroke-width="${Math.max(1.5, sw * 1.2)}"/>`);
          else if (d) out.push(`<path d="${d}" fill="${so.col}" fill-opacity=".22" fill-rule="evenodd" stroke="${st}" stroke-width="${sw}"/>`);
        }
        const pts = HP.solidPts(so); if (k > 28 && lay.names !== false && pts.length && !so.reja && !/Columna|Aspersor|Losa|Viga|Pérgola/.test(so.name)) {
          const cx = pts.reduce((s2, q) => s2 + q[0], 0) / pts.length, cy = pts.reduce((s2, q) => s2 + q[1], 0) / pts.length;
          out.push(`<text x="${X(cx)}" y="${Y(cy)}" text-anchor="middle" class="flbl" style="font-weight:600;fill:${HP.shadeHex(so.col, 0.55)}">${HP.esc(so.name)}</text>`);
        }
      });
      // muros
      if (lay.walls !== false) P.walls.forEach(w => {
        const L = HP.dist(w.a, w.b); if (L < 1e-4) return;
        const u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L }, n = { x: -u.y * w.t / 2, y: u.x * w.t / 2 };
        HP.wallPieces(w).forEach(pc => {
          if (pc.kind !== 'solid') return;
          const A = { x: w.a.x + u.x * pc.s0, y: w.a.y + u.y * pc.s0 }, B = { x: w.a.x + u.x * pc.s1, y: w.a.y + u.y * pc.s1 };
          out.push(`<path d="M${X(A.x + n.x)} ${Y(A.y + n.y)}L${X(B.x + n.x)} ${Y(B.y + n.y)}L${X(B.x - n.x)} ${Y(B.y - n.y)}L${X(A.x - n.x)} ${Y(A.y - n.y)}Z" fill="${[w.mat, w.mat2].includes('ladrillo') ? 'url(#hatchL)' : 'url(#hatchW)'}" stroke="#1d2523" stroke-width="1.1"/>`);
        });
        if (isSel('wall', w.id)) {
          const ex = HP.wallExt(w);
          const A = { x: w.a.x - u.x * ex.ea, y: w.a.y - u.y * ex.ea }, B = { x: w.b.x + u.x * ex.eb, y: w.b.y + u.y * ex.eb };
          out.push(`<path d="M${X(A.x + n.x)} ${Y(A.y + n.y)}L${X(B.x + n.x)} ${Y(B.y + n.y)}L${X(B.x - n.x)} ${Y(B.y - n.y)}L${X(A.x - n.x)} ${Y(A.y - n.y)}Z" fill="rgba(255,176,32,.25)" stroke="#ffb020" stroke-width="2"/>`);
          const m = { x: (w.a.x + w.b.x) / 2 + n.x * 2 + n.x / Math.max(1e-6, w.t / 2) * 0.25, y: (w.a.y + w.b.y) / 2 + n.y * 2 + n.y / Math.max(1e-6, w.t / 2) * 0.25 };
          out.push(this._label(m.x, m.y, L.toFixed(2) + ' m', '#17695a', Math.atan2(u.y, u.x)));
        }
        // vanos
        P.openings.filter(o => o.wall === w.id).forEach(o => {
          const s0 = o.at - o.w / 2, s1 = o.at + o.w / 2;
          const A = { x: w.a.x + u.x * s0, y: w.a.y + u.y * s0 }, B = { x: w.a.x + u.x * s1, y: w.a.y + u.y * s1 };
          const col = isSel('opening', o.id) ? '#ffb020' : '#2b3633';
          if (o.type === 'window') {
            // símbolo de planta según el diseño (HP.winPlanPaths, compartido con las vistas previas)
            const TT = (s2, f) => [X(A.x + u.x * s2 + n.x * f), Y(A.y + u.y * s2 + n.y * f)];
            HP.winPlanPaths(o.style || 'corrediza', o.w, TT).forEach(p2 => out.push(`<path d="${p2.d}" fill="none" stroke="${p2.blue ? '#4b9ec4' : col}" stroke-width="${(p2.sw * (p2.blue ? 2 : 1.2)).toFixed(1)}"${p2.dash ? ` stroke-dasharray="${p2.dash}"` : ''}/>`));
          } else {
            const nn = { x: n.x / (w.t / 2), y: n.y / (w.t / 2) }, sw = o.flip ? -1 : 1, st = o.style || 'tablero';
            const swing = (H, T, len) => { const E = { x: H.x + nn.x * len * sw, y: H.y + nn.y * len * sw }, cr = ((T.x - H.x) * nn.y - (T.y - H.y) * nn.x) * sw;
              out.push(`<path d="M${X(H.x)} ${Y(H.y)}L${X(E.x)} ${Y(E.y)}" stroke="${col}" stroke-width="1.6"/><path d="M${X(E.x)} ${Y(E.y)}A${(len * k).toFixed(1)} ${(len * k).toFixed(1)} 0 0 ${cr > 0 ? 0 : 1} ${X(T.x)} ${Y(T.y)}" stroke="${col}" stroke-width=".9" fill="none" stroke-dasharray="4 3"/>`); };
            // símbolo de planta según el modo de apertura del tipo (catálogo: swing, double, slide, fold, roll, sect)
            const mode = (HP.DOORDEF[st] || {}).mode || (st === 'doble' ? 'double' : st === 'corrediza' ? 'slide' : 'swing');
            const hw = w.t / 2, Oq = (P0, k) => ({ x: P0.x + n.x * k, y: P0.y + n.y * k }), seg = (P0, Q0) => `M${X(P0.x)} ${Y(P0.y)}L${X(Q0.x)} ${Y(Q0.y)}`;
            if (mode === 'double') { const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }; swing(A, M, o.w / 2); swing(B, M, o.w / 2); }
            else if (mode === 'slide') {
              const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, q = hw * 0.35 * sw;
              out.push(`<path d="${seg(Oq(A, q), Oq(M, q))}${seg(Oq(M, -q), Oq(B, -q))}" stroke="${col}" stroke-width="1.6"/>`);
              out.push(`<path d="${seg(Oq(A, 2 * q), Oq(B, 2 * q))}${seg(Oq(A, -2 * q), Oq(B, -2 * q))}" stroke="${col}" stroke-width=".8" stroke-dasharray="3 2"/>`);
            }
            else if (mode === 'fold') {
              const steps = 6; let d = '';
              for (let i = 0; i <= steps; i++) { const f = i / steps, P0 = { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f }, k = (i % 2 ? 1 : -1) * hw * 0.9; d += (i ? 'L' : 'M') + `${X(P0.x + n.x * k)} ${Y(P0.y + n.y * k)}`; }
              out.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="1.3"/>`);
            }
            else if (mode === 'roll' || mode === 'sect') {
              out.push(`<path d="M${X(Oq(A, hw).x)} ${Y(Oq(A, hw).y)}L${X(Oq(B, hw).x)} ${Y(Oq(B, hw).y)}L${X(Oq(B, -hw).x)} ${Y(Oq(B, -hw).y)}L${X(Oq(A, -hw).x)} ${Y(Oq(A, -hw).y)}Z" fill="#e8e4da" stroke="${col}" stroke-width="1.2"/>`);
              out.push(`<path d="${seg(A, B)}" stroke="${col}" stroke-width=".7" stroke-dasharray="2 2"/>`);
            }
            else if (st === 'doble') { const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }; swing(A, M, o.w / 2); swing(B, M, o.w / 2); }
            else swing(A, B, o.w);
          }
        });
      });
      // espacios libres a cada lado de la puerta o ventana seleccionada
      if (!clean && this.sel && this.sel.kind === 'opening') {
        const o = HP.findAny('opening', this.sel.id), g = o && o.lv === HP.P.cur && HP.opGaps(o);
        if (g) {
          const q = g.w, u = { x: (q.b.x - q.a.x) / g.L, y: (q.b.y - q.a.y) / g.L }, off = -(q.t / 2 + 16 / k) * (o.flip ? -1 : 1), P0 = s => ({ x: q.a.x + u.x * s - u.y * off, y: q.a.y + u.y * s + u.x * off });
          [[g.ea, o.at - o.w / 2], [o.at + o.w / 2, g.L - g.eb]].forEach(([s0, s1]) => {
            if (s1 - s0 < 0.005) return; const A = P0(s0), B = P0(s1), M = P0((s0 + s1) / 2);
            out.push(`<path d="M${X(A.x)} ${Y(A.y)}L${X(B.x)} ${Y(B.y)}" stroke="#e08a00" stroke-width="1.4"/><circle cx="${X(A.x)}" cy="${Y(A.y)}" r="3" fill="#e08a00"/><circle cx="${X(B.x)}" cy="${Y(B.y)}" r="3" fill="#e08a00"/>`);
            out.push(this._label(M.x, M.y, (s1 - s0).toFixed(2), '#a86500', Math.atan2(u.y, u.x), true));
          });
        }
      }
      // cotas
      if (lay.dims !== false) P.dims.forEach(d => {
        const L = HP.dist(d.a, d.b); if (L < 1e-4) return;
        const u = { x: (d.b.x - d.a.x) / L, y: (d.b.y - d.a.y) / L }, n = { x: -u.y * (d.off || 0.4), y: u.x * (d.off || 0.4) };
        const A = { x: d.a.x + n.x, y: d.a.y + n.y }, B = { x: d.b.x + n.x, y: d.b.y + n.y }, col = isSel('dim', d.id) ? '#ffb020' : (d.col || '#5c6f6a');
        out.push(`<path d="M${X(d.a.x)} ${Y(d.a.y)}L${X(A.x)} ${Y(A.y)}M${X(d.b.x)} ${Y(d.b.y)}L${X(B.x)} ${Y(B.y)}M${X(A.x)} ${Y(A.y)}L${X(B.x)} ${Y(B.y)}" stroke="${col}" stroke-width=".9"/>`);
        [A, B].forEach(p => out.push(`<path d="M${(this.sx(p.x) - 4).toFixed(1)} ${(this.sy(p.y) + 4).toFixed(1)}l8 -8" stroke="${col}" stroke-width="1.6"/>`));
        out.push(this._label((A.x + B.x) / 2, (A.y + B.y) / 2, L.toFixed(2), col, Math.atan2(u.y, u.x), true, (HP.FONTS[d.font] || HP.FONTS.sans)[0]));
      });
      // aparatos
      P.fixtures.forEach(f => { const mob = (HP.FIX[f.type] || {}).cat === 'mob'; if (mob ? lay.furniture === false : lay.fixtures === false) return;
        const sel = isSel('fixture', f.id);
        out.push(`<g transform="translate(${X(f.x)} ${Y(f.y)}) scale(${k.toFixed(3)} ${(-k).toFixed(3)}) rotate(${f.rot || 0}) scale(${HP.fixScale(f)[0].toFixed(3)} ${HP.fixScale(f)[1].toFixed(3)})" fill="#fff" stroke="${sel ? '#ffb020' : '#3a4a46'}" stroke-width="${((sel ? 2.2 : 1.1) / k).toFixed(4)}">${(HP.FIX[f.type] || {}).sym || ''}</g>`);
        if (k > 48 && lay.names !== false && HP.FIX[f.type].cat !== 'mob' && !HP.FIX[f.type].ud && !clean) { const T = HP.FIX[f.type]; out.push(`<text x="${X(f.x)}" y="${(this.sy(f.y) + T.l * k / 2 + 11).toFixed(1)}" text-anchor="middle" class="flbl">${HP.esc(T.name)}</text>`); }
        if (HP.FIX[f.type].ud) { const o = HP.fixOutlet(f); out.push(`<circle cx="${X(o.x)}" cy="${Y(o.y)}" r="3" fill="${HP.SYS.SAN.color}"/>`); }
      });
      // tuberías: ancho real del tubo (diámetro exterior) a escala 1:1
      const ud = clean ? {} : (this._udCache || {}), boxes = [], lbls = [], zl = new Set();
      const free = (cx, cy, w, h) => { const b = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; if (boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) return false; boxes.push(b); return true; };
      P.pipes.forEach((p, i) => {
        if (lay[p.sys] === false) return;
        const S = Object.assign({}, HP.SYS[p.sys], { color: HP.pipeColor(p) }), sel = isSel('pipe', p.id), sw = Math.max(1.2, HP.dOut(p.d) * k);
        if (p.vert) {
          const r = Math.max(3, HP.dOut(p.d) * k / 2);
          out.push(`<circle cx="${X(p.a.x)}" cy="${Y(p.a.y)}" r="${r.toFixed(1)}" fill="${S.color}" fill-opacity=".25" stroke="${sel ? '#ffb020' : S.color}" stroke-width="${sel ? 3 : 1.6}"/>`);
          out.push(`<path d="M${(this.sx(p.a.x) - r * .7).toFixed(1)} ${(this.sy(p.a.y) - r * .7).toFixed(1)}l${(r * 1.4).toFixed(1)} ${(r * 1.4).toFixed(1)}m0 ${(-r * 1.4).toFixed(1)}l${(-r * 1.4).toFixed(1)} ${(r * 1.4).toFixed(1)}" stroke="${S.color}" stroke-width="1"/>`);
          if (k > 22 && HP.pipeLen(p) >= 0.5 && !((p.sys === 'AF' || p.sys === 'AC') && Math.max(p.za, p.zb) < 1.5)) lbls.push({ x: this.sx(p.a.x) + r + 6 + 30, y: this.sy(p.a.y) - r - 6, t: `${p.sys === 'VEN' ? 'VEN' : HP.SYS[p.sys].gravity ? 'BAN' : 'SUB ' + HP.SYS[p.sys].short} Ø${HP.fmtD(p.d)}`, col: S.color, ang: 0, pri: 2 });
          return;
        }
        if (sel) out.push(`<path d="M${X(p.a.x)} ${Y(p.a.y)}L${X(p.b.x)} ${Y(p.b.y)}" stroke="#ffb020" stroke-width="${sw + 6}" opacity=".45" stroke-linecap="round"/>`);
        out.push(`<path d="M${X(p.a.x)} ${Y(p.a.y)}L${X(p.b.x)} ${Y(p.b.y)}" stroke="${S.color}" stroke-width="${sw.toFixed(2)}" stroke-dasharray="${sw > 4 ? '' : S.dash}" stroke-linecap="butt"/>`);
        if (sw > 6) out.push(`<path d="M${X(p.a.x)} ${Y(p.a.y)}L${X(p.b.x)} ${Y(p.b.y)}" stroke="#fff" stroke-opacity=".55" stroke-width=".8" stroke-dasharray="6 4"/>`);
        const L = HP.pipeLenH(p), ang = Math.atan2(p.b.y - p.a.y, p.b.x - p.a.x);
        if (S.gravity && L * k > 30) {
          const m = { x: this.sx((p.a.x + p.b.x) / 2), y: this.sy((p.a.y + p.b.y) / 2) }, deg = -ang * 180 / Math.PI, f = Math.max(1, sw / 7);
          out.push(`<path d="M-5 -4L4 0L-5 4Z" fill="${sw > 6 ? '#fff' : S.color}" transform="translate(${m.x.toFixed(1)} ${m.y.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${f.toFixed(2)})"/>`);
        }
        if (k > 22 && L * k > 60 && HP.layers.labels !== false) {
          const t = `${p.enterrada ? 'ENT. ' : ''}Ø${HP.fmtD(p.d)}${S.gravity ? ' S=' + p.slope + '%' : ''} L=${L.toFixed(2)}${ud[p.id] ? ' · ' + ud[p.id] + 'UD' : ''}${p.enterrada && p.prof ? ' · prof. ' + p.prof.toFixed(2) + ' m' : ''}`;
          const off = sw / 2 + 11, nn = { x: -Math.sin(ang), y: Math.cos(ang) };
          lbls.push({ x: this.sx((p.a.x + p.b.x) / 2) - nn.x * off, y: this.sy((p.a.y + p.b.y) / 2) + nn.y * off, alt: { x: this.sx((p.a.x + p.b.x) / 2) + nn.x * off, y: this.sy((p.a.y + p.b.y) / 2) - nn.y * off }, t, col: S.color, ang, pri: 1 });
        }
        // cota de batea en los extremos (profundidad respecto al piso terminado)
        if (k > 40 && HP.layers.zlabels !== false) [[p.a, p.za], [p.b, p.zb]].forEach(([q, z]) => {
          const key = q.x.toFixed(2) + ',' + q.y.toFixed(2); if (zl.has(key) || Math.abs(z) < 0.005) return; zl.add(key);
          lbls.push({ x: this.sx(q.x) + 4, y: this.sy(q.y) + sw / 2 + 12, t: (z > 0 ? '+' : '') + z.toFixed(2), col: S.color, ang: 0, pri: 0, tiny: true });
        });
      });
      // accesorios a tamaño real (codos, yees, tees, reducciones)
      if (k > 26 && lay.fittings !== false) HP.fitNodes().forEach(nd => {
        if (nd.kind === 'end' || nd.kind === 'union' || lay[nd.sys] === false) return;
        const q = HP.P.pipes.find(p => p.sys === nd.sys && (HP.dist(p.a, nd) < 0.05 || HP.dist(p.b, nd) < 0.05 || HP.projSeg(nd, p.a, p.b).d < 0.05));
        if (!allLv && q && q.lv !== HP.P.cur) return;
        const cx = this.sx(nd.x), cy = this.sy(nd.y), c = HP.sysColor(nd.sys), r = Math.max(3.2, HP.dOut(nd.d) * k * 0.58);
        if (nd.kind === 'elbow') out.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${c}" stroke="#fff" stroke-width="1.2"/>`);
        else if (nd.kind === 'tee') out.push(`<rect x="${(cx - r * .8).toFixed(1)}" y="${(cy - r * .8).toFixed(1)}" width="${(1.6 * r).toFixed(1)}" height="${(1.6 * r).toFixed(1)}" transform="rotate(45 ${cx.toFixed(1)} ${cy.toFixed(1)})" fill="${c}" stroke="#fff" stroke-width="1.2"/>`);
        else if (nd.kind === 'red') out.push(`<path d="M${(cx - r).toFixed(1)} ${(cy + r).toFixed(1)}l${r.toFixed(1)} ${(-2 * r).toFixed(1)}l${r.toFixed(1)} ${(2 * r).toFixed(1)}z" fill="${c}" stroke="#fff" stroke-width="1.2"/>`);
      });
      // etiquetas ordenadas: se colocan de mayor a menor prioridad y se omiten las que se encimarían
      lbls.sort((a, b) => b.pri - a.pri).forEach(l => {
        const fs = l.tiny ? 9.5 : 10.5, w = l.t.length * fs * 0.56 + 10, h = l.tiny ? 13 : 16;
        const c = Math.abs(Math.cos(l.ang)), sn = Math.abs(Math.sin(l.ang)), bw = w * c + h * sn, bh = w * sn + h * c;
        let pos = free(l.x, l.y, bw, bh) ? l : (l.alt && free(l.alt.x, l.alt.y, bw, bh) ? l.alt : null);
        if (!pos) return;
        let deg = -l.ang * 180 / Math.PI; if (deg > 90) deg -= 180; if (deg < -90) deg += 180;
        out.push(`<g transform="translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)}) rotate(${deg.toFixed(1)})"><rect x="${(-w / 2).toFixed(1)}" y="${-h / 2}" width="${w.toFixed(1)}" height="${h}" rx="${l.tiny ? 3 : 8}" fill="#fff" stroke="${l.col}" stroke-width=".8" opacity=".95"/><text x="0" y="${l.tiny ? 3.4 : 4}" text-anchor="middle" font-size="${fs}" font-weight="600" fill="${l.col}">${HP.esc(l.t)}</text></g>`);
      });
      // textos
      if (lay.texts !== false) P.texts.forEach(t => out.push(`<text x="${X(t.x)}" y="${Y(t.y)}" font-size="${Math.max(9, (t.h || 0.2) * k).toFixed(1)}" fill="${isSel('text', t.id) ? '#e09200' : (t.col || '#1d2b28')}" font-weight="600" style="font-family:${(HP.FONTS[t.font] || HP.FONTS.sans)[0]}">${HP.esc(t.t)}</text>`));
      out.push(this._scaleBar(clean));
      if (clean) return out.join('');
      // asas de la selección
      this._handles().forEach(h => out.push(`<rect x="${(this.sx(h.x) - 5).toFixed(1)}" y="${(this.sy(h.y) - 5).toFixed(1)}" width="10" height="10" rx="2" fill="#fff" stroke="#ffb020" stroke-width="2"/>`));
      // vista previa
      out.push(this._preview());
      return out.join('');
    }
    // barra de escala gráfica (siempre válida, aunque el plano se imprima a otro tamaño) y norte
    _scaleBar(clean) {
      const k = this.view.k, steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50], seg = steps.find(v => v * k >= 45) || 50, n = 4;
      const x0 = clean ? 24 : 16, y0 = this.H - (clean ? 28 : 18);
      let s = `<g font-size="10" font-weight="600" fill="#33413d">`;
      for (let i = 0; i < n; i++) s += `<rect x="${(x0 + i * seg * k).toFixed(1)}" y="${y0 - 6}" width="${(seg * k).toFixed(1)}" height="6" fill="${i % 2 ? '#fff' : '#17695a'}" stroke="#17695a" stroke-width="1"/>`;
      for (let i = 0; i <= n; i++) s += `<text x="${(x0 + i * seg * k).toFixed(1)}" y="${y0 - 10}" text-anchor="middle">${HP.r2(seg * i)}</text>`;
      s += `<text x="${(x0 + n * seg * k + 8).toFixed(1)}" y="${y0}" >m</text>`;
      const nx = this.W - (clean ? 36 : 30), ny = clean ? 40 : 62;
      s += `<g transform="translate(${nx} ${ny})"><circle r="13" fill="#fff" stroke="#17695a"/><path d="M0 -10L5 6L0 2L-5 6Z" fill="#17695a"/><text y="-16" text-anchor="middle" font-size="10" fill="#17695a">N</text></g>`;
      return s + '</g>';
    }
    _label(x, y, t, col, ang, small, fam) {
      let deg = -ang * 180 / Math.PI; if (deg > 90) deg -= 180; if (deg < -90) deg += 180;
      const fs = small ? 10.5 : 12, w = t.length * fs * 0.56 + 10;
      return `<g transform="translate(${this.sx(x).toFixed(1)} ${this.sy(y).toFixed(1)}) rotate(${deg.toFixed(1)})"><rect x="${-w / 2}" y="-8" width="${w}" height="16" rx="8" fill="#fff" stroke="${col}" stroke-width=".8" opacity=".95"/><text x="0" y="4" text-anchor="middle" font-size="${fs}" font-weight="600" fill="${col}" style="font-family:${fam || 'var(--font)'}">${HP.esc(t)}</text></g>`;
    }
    _symbol(type) {
      switch (type) {
        case 'inodoro': return '<rect x="-.2" y=".17" width=".4" height=".18" rx=".03"/><ellipse cx="0" cy="-.08" rx=".17" ry=".24"/><ellipse cx="0" cy="-.1" rx=".11" ry=".16"/>';
        case 'lavamanos': return '<rect x="-.25" y="-.21" width=".5" height=".42" rx=".05"/><ellipse cx="0" cy="-.03" rx=".18" ry=".13"/>';
        case 'ducha': return '<rect x="-.45" y="-.45" width=".9" height=".9"/><path d="M-.45 -.45L.45 .45M-.45 .45L.45 -.45" fill="none"/><circle r=".05"/>';
        case 'lavaplatos': return '<rect x="-.6" y="-.275" width="1.2" height=".55"/><rect x="-.05" y="-.2" width=".55" height=".37" rx=".03"/><path d="M-.5 -.15H-.12M-.5 -.05H-.12M-.5 .05H-.12M-.5 .15H-.12" fill="none"/>';
        case 'lavadero': return '<rect x="-.35" y="-.3" width=".7" height=".6"/><rect x="-.28" y="-.22" width=".56" height=".22"/><path d="M-.25 .06H.25M-.25 .13H.25M-.25 .2H.25" fill="none"/>';
        case 'lavadora': return '<rect x="-.3" y="-.3" width=".6" height=".6" rx=".04"/><circle r=".19"/>';
        case 'sifon': return '<circle r=".075"/><path d="M-.05 0H.05M0 -.05V.05" fill="none"/>';
        case 'caja': return '<rect x="-.3" y="-.3" width=".6" height=".6"/><rect x="-.22" y="-.22" width=".44" height=".44" fill="none"/><path d="M-.3 -.3L.3 .3M-.3 .3L.3 -.3" fill="none"/>';
      }
      return '';
    }
    _risers() { // tuberías verticales de otros pisos que atraviesan el piso activo
      const L = HP.curLv();
      return HP.P.pipes.filter(p => p.lv !== L.id && p.vert && Math.max(HP.zA(p), HP.zB(p)) > L.z - 0.7 && Math.min(HP.zA(p), HP.zB(p)) < L.z + L.h);
    }
    _handles() {
      const s = this.sel; if (!s) return [];
      const o = HP.findAny(s.kind, s.id); if (!o) return [];
      if (s.kind === 'wall' || s.kind === 'dim') return [o.a, o.b];
      if (s.kind === 'pipe') return o.vert ? [o.a] : [o.a, o.b];
      if (s.kind === 'floor') return [{ x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }];
      return [];
    }
    _preview() {
      const h = this.hover, out = [];
      // recuadro de selección: ventana (azul, todo dentro) o cruce (verde, lo que toque)
      if (this.box) {
        const b = this.box, crossing = b.x1 < b.x0, X0 = this.sx(b.x0), Y0 = this.sy(b.y0), X1 = this.sx(b.x1), Y1 = this.sy(b.y1), col = crossing ? '#17695a' : '#2f6fd1';
        out.push(`<rect x="${Math.min(X0, X1)}" y="${Math.min(Y0, Y1)}" width="${Math.abs(X1 - X0)}" height="${Math.abs(Y1 - Y0)}" fill="${col}" fill-opacity=".08" stroke="${col}" stroke-width="1.2" ${crossing ? 'stroke-dasharray="5 3"' : ''}/>`);
      }
      // mover: línea de referencia desde el punto base hasta el cursor, con el desplazamiento
      if (this.tool === 'move' && this.mv && h) {
        const bx = this.mv.base, dx = h.x - bx.x, dy = h.y - bx.y;
        out.push(`<path d="M${this.sx(bx.x)} ${this.sy(bx.y)}L${this.sx(h.x)} ${this.sy(h.y)}" stroke="#17695a" stroke-width="1.4" stroke-dasharray="6 4"/>`);
        out.push(this._label((bx.x + h.x) / 2, (bx.y + h.y) / 2 + 12 / this.view.k, `Δx ${dx.toFixed(2)} · Δy ${dy.toFixed(2)} m`, '#17695a', 0, true));
      }
      if (h && this.tool !== 'select' && this.tool !== 'multi' && this.tool !== 'pan') {
        const X = this.sx(h.x), Y = this.sy(h.y);
        const col = h.kind === 'grid' ? '#17695a' : '#e08a00';
        out.push(`<path d="M${X - 9} ${Y}H${X + 9}M${X} ${Y - 9}V${Y + 9}" stroke="${col}" stroke-width="1.4"/>`);
        if (h.kind !== 'grid') out.push(`<rect x="${X - 6}" y="${Y - 6}" width="12" height="12" fill="none" stroke="${col}" stroke-width="1.6" ${h.kind === 'out' ? 'rx="6"' : ''}/>`);
      }
      const mo = this.tool === 'move' && this.group && this.group.length === 1 && this.group[0].kind === 'opening' && HP.findAny('opening', this.group[0].id);
      if (h && (this.tool === 'door' || this.tool === 'window' || mo)) {
        const t = mo && this._openingAt(mo, h);
        const op = mo ? t && { _w: t.w, at: t.at, w: mo.w, clash: HP.opClash(mo, t.w.id, t.at, mo.w) } : this._placeOpening(h);
        if (op) { const w = op._w, L = HP.dist(w.a, w.b), u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L }, n = { x: -u.y * (w.t / 2 + 0.03), y: u.x * (w.t / 2 + 0.03) };
          const A = { x: w.a.x + u.x * (op.at - op.w / 2), y: w.a.y + u.y * (op.at - op.w / 2) }, B = { x: w.a.x + u.x * (op.at + op.w / 2), y: w.a.y + u.y * (op.at + op.w / 2) }, col = op.clash ? '#d9473b' : '#e08a00';
          out.push(`<path d="M${this.sx(A.x + n.x)} ${this.sy(A.y + n.y)}L${this.sx(B.x + n.x)} ${this.sy(B.y + n.y)}L${this.sx(B.x - n.x)} ${this.sy(B.y - n.y)}L${this.sx(A.x - n.x)} ${this.sy(A.y - n.y)}Z" fill="${col}" fill-opacity=".25" stroke="${col}" stroke-width="2"/>`);
          out.push(this._label((A.x + B.x) / 2 + n.x * 6, (A.y + B.y) / 2 + n.y * 6, `${op.w.toFixed(2)} m · a ${Math.max(0, op.at - op.w / 2).toFixed(2)} m y ${Math.max(0, HP.dist(w.a, w.b) - op.at - op.w / 2).toFixed(2)} m de las esquinas`, col, 0, true)); }
      }
      if (h && this.tool === 'fixture') {
        const f = this._placeFixture(h), T = HP.FIX[f.type], k = this.view.k;
        out.push(`<g opacity=".6" transform="translate(${this.sx(f.x).toFixed(1)} ${this.sy(f.y).toFixed(1)}) scale(${k.toFixed(3)} ${(-k).toFixed(3)}) rotate(${f.rot})" fill="#fff6e0" stroke="#e08a00" stroke-width="${(1.6 / k).toFixed(4)}">${T.sym}</g>`);
      }
      const c = this.chain;
      if (c && h) {
        const a = c.last;
        if (c.mode === 'rect') {
          const x0 = Math.min(a.x, h.x), x1 = Math.max(a.x, h.x), y0 = Math.min(a.y, h.y), y1 = Math.max(a.y, h.y);
          out.push(`<rect x="${this.sx(x0)}" y="${this.sy(y1)}" width="${(x1 - x0) * this.view.k}" height="${(y1 - y0) * this.view.k}" fill="rgba(23,105,90,.08)" stroke="#17695a" stroke-dasharray="5 4" stroke-width="1.5"/>`);
          out.push(this._label((x0 + x1) / 2, y1 + 18 / this.view.k, `${(x1 - x0).toFixed(2)} × ${(y1 - y0).toFixed(2)} m`, '#17695a', 0));
        } else {
          const col = this.tool === 'pipe' ? (this.opt.col || HP.sysColor(this.opt.sys || 'SAN')) : '#17695a';
          const w = this.tool === 'wall' ? Math.max(2, (this.opt.t || 0.15) * this.view.k) : 3;
          out.push(`<path d="M${this.sx(a.x)} ${this.sy(a.y)}L${this.sx(h.x)} ${this.sy(h.y)}" stroke="${col}" stroke-width="${w}" opacity=".55" stroke-linecap="round"/>`);
          const L = HP.dist(a, h); let t = L.toFixed(2) + ' m';
          if (this.tool === 'pipe') { const S = HP.SYS[this.opt.sys]; if (S.gravity) t += ` · z ${c.z.toFixed(2)}→${(c.z - L * this.opt.slope / 100).toFixed(2)}`; }
          if (L > 0.05) out.push(this._label((a.x + h.x) / 2, (a.y + h.y) / 2 + 16 / this.view.k, t, col, 0));
        }
      }
      if (this.calib && this.calib.a && h) out.push(`<path d="M${this.sx(this.calib.a.x)} ${this.sy(this.calib.a.y)}L${this.sx(h.x)} ${this.sy(h.y)}" stroke="#d9473b" stroke-width="2" stroke-dasharray="6 4"/>`);
      return out.join('');
    }

    // ---------- captura de puntos (snap) ----------
    snap(w, raw) {
      // el imán engancha extremos cercanos: más margen con dedo (pantalla táctil) que con ratón
      const P = HP.vis(), tol = (this._ptype === 'mouse' ? 18 : 30) / this.view.k, st = P.settings;
      let best = null, bd = tol;
      const cand = (x, y, kind, extra) => { const d = Math.hypot(x - w.x, y - w.y); if (d < bd) { bd = d; best = Object.assign({ x, y, kind }, extra); } };
      if (st.osnap && !raw) {
        P.fixtures.forEach(f => { if (HP.FIX[f.type].ud || f.type === 'caja') { const o = HP.fixOutlet(f); cand(o.x, o.y, 'out', { fix: f }); } });
        if (best) return best;
        P.pipes.forEach(p => { cand(p.a.x, p.a.y, 'end', { pipe: p, end: 'a' }); cand(p.b.x, p.b.y, 'end', { pipe: p, end: 'b' }); });
        this._risers().forEach(p => { cand(p.a.x, p.a.y, 'end', { pipe: p, end: HP.zA(p) < HP.zB(p) ? 'a' : 'b' }); });
        P.walls.forEach(q => { cand(q.a.x, q.a.y, 'end'); cand(q.b.x, q.b.y, 'end'); });
        { const li = HP.P.levels.indexOf(HP.curLv()), bl = HP.P.levels[li - 1]; if (bl) HP.P.walls.filter(q => q.lv === bl.id).forEach(q => { cand(q.a.x, q.a.y, 'end'); cand(q.b.x, q.b.y, 'end'); }); }
        P.dims.forEach(q => { cand(q.a.x, q.a.y, 'end'); cand(q.b.x, q.b.y, 'end'); });
        if (P.ref.segs.length && (HP.layers || {}).ref !== false) {
          const vis = P.ref.layers.map(l => l.visible !== false);
          for (const g of P.ref.segs) { if (vis[g[4]] === false || (g[5] && g[5] !== HP.P.cur)) continue; cand(g[0], g[1], 'end'); cand(g[2], g[3], 'end'); }
        }
        if (best) return best;
        // sobre elementos (punto más cercano)
        const onSeg = (a, b, extra) => { const pr = HP.projSeg(w, a, b); if (pr.d < bd * 0.7) { bd = pr.d / 0.7; best = Object.assign({ x: pr.x, y: pr.y, kind: 'on' }, extra); } };
        P.pipes.forEach(p => { if (!p.vert) onSeg(p.a, p.b, { pipe: p, on: true }); });
        if (best) return this._ortho(best, true);
        if (this.tool === 'wall' || this.tool === 'reja' || this.tool === 'dim') {
          // sobre un muro: con orto, el trazo se prolonga recto hasta tocarlo
          const o = this._ortho({ x: w.x, y: w.y, kind: 'grid' }), c = this.chain;
          if (c && c.mode !== 'rect' && P.settings.ortho) {
            const a = c.last, dx = o.x - a.x, dy = o.y - a.y;
            for (const q of P.walls) { const ex = q.b.x - q.a.x, ey = q.b.y - q.a.y, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
              const t = ((q.a.x - a.x) * ey - (q.a.y - a.y) * ex) / den, u = ((q.a.x - a.x) * dy - (q.a.y - a.y) * dx) / den;
              if (t <= 1e-3 || u < 0 || u > 1) continue; const X = a.x + dx * t, Y = a.y + dy * t;
              if (Math.hypot(X - o.x, Y - o.y) < tol * 0.7) return { x: r2(X), y: r2(Y), kind: 'end' }; }
          } else {
            for (const q of P.walls) { const pr = HP.projSeg(w, q.a, q.b); if (pr.d < tol * 0.6) return { x: r2(pr.x), y: r2(pr.y), kind: 'on' }; }
          }
          return o;
        }
      }
      return this._ortho({ x: w.x, y: w.y, kind: 'grid' });
    }
    _ortho(pt, keep) {
      const st = HP.P.settings, c = this.chain, g = st.snap || 0.05;
      if (c && c.mode !== 'rect' && st.ortho && !keep) {
        const a = c.last, dx = pt.x - a.x, dy = pt.y - a.y, L = Math.hypot(dx, dy);
        const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        const Ls = Math.round(L / g) * g;
        return { x: r2(a.x + Ls * Math.cos(ang) * 1000 / 1000), y: r2(a.y + Ls * Math.sin(ang)), kind: 'grid' };
      }
      if (keep) return pt;
      return { x: Math.round(pt.x / g) * g, y: Math.round(pt.y / g) * g, kind: 'grid' };
    }

    // ---------- selección (hit test) ----------
    // todo lo que hay bajo el punto, de lo más pequeño (texto, cota) a lo más grande (piso)
    under(w) { return this._hitAll(w).filter(h => !HP.isLocked(h.kind, h.id)); }
    hit(w) { return this.under(w)[0] || null; }
    _hitAll(w) {
      const P = HP.vis(), tol = (this._ptype === 'mouse' ? 8 : 14) / this.view.k, lay = HP.layers || {}, out = [], k = this.view.k;
      if (lay.texts !== false) for (let i = P.texts.length - 1; i >= 0; i--) { const t = P.texts[i], fh = Math.max(9, (t.h || 0.2) * k) / k, wd = String(t.t).length * fh * 0.6;
        if (w.x > t.x - tol && w.x < t.x + wd + tol && w.y > t.y - fh * 0.3 - tol && w.y < t.y + fh + tol) out.push({ kind: 'text', id: t.id }); }
      if (lay.dims !== false) for (const d of P.dims) { const L = HP.dist(d.a, d.b) || 1, n = { x: -(d.b.y - d.a.y) / L * (d.off || 0.4), y: (d.b.x - d.a.x) / L * (d.off || 0.4) };
        if (HP.projSeg(w, { x: d.a.x + n.x, y: d.a.y + n.y }, { x: d.b.x + n.x, y: d.b.y + n.y }).d < tol) out.push({ kind: 'dim', id: d.id }); }
      // puertas y ventanas: sobre el muro tienen prioridad; el arco de la puerta también se puede tocar
      const giro = [];
      if (lay.walls !== false) for (const o of P.openings) { const wl = HP.wallById(o.wall); if (!wl) continue; const L = HP.dist(wl.a, wl.b) || 1;
        const ux = (wl.b.x - wl.a.x) / L, uy = (wl.b.y - wl.a.y) / L, s = (w.x - wl.a.x) * ux + (w.y - wl.a.y) * uy, q = -(w.x - wl.a.x) * uy + (w.y - wl.a.y) * ux;
        const d = Math.abs(s - o.at);
        if (Math.abs(q) < Math.max(wl.t / 2 + tol * 0.6, 0.12) && d < o.w / 2 + tol * 0.4) { out.push({ kind: 'opening', id: o.id }); continue; }
        const mode = (HP.DOORDEF[o.style || 'tablero'] || {}).mode || 'swing', len = mode === 'double' ? o.w / 2 : o.w, lado = q * (o.flip ? -1 : 1);
        if (o.type === 'door' && (mode === 'swing' || mode === 'double') && d < o.w / 2 + tol * 0.4 && lado > 0 && lado < len + tol * 0.4) giro.push({ kind: 'opening', id: o.id }); }
      for (let i = P.pipes.length - 1; i >= 0; i--) { const p = P.pipes[i]; if (lay[p.sys] === false) continue;
        const d = p.vert ? HP.dist(w, p.a) : HP.projSeg(w, p.a, p.b).d; if (d < tol + HP.dOut(p.d) / 2) out.push({ kind: 'pipe', id: p.id }); }
      for (let i = P.fixtures.length - 1; i >= 0; i--) { const f = P.fixtures[i], T = HP.FIX[f.type], r = -(f.rot || 0) * Math.PI / 180;
        const dx = w.x - f.x, dy = w.y - f.y, lx = dx * Math.cos(r) - dy * Math.sin(r), ly = dx * Math.sin(r) + dy * Math.cos(r);
        if (Math.abs(lx) < T.w / 2 + tol && Math.abs(ly) < T.l / 2 + tol) out.push({ kind: 'fixture', id: f.id }); }
      for (let i = P.walls.length - 1; i >= 0; i--) { const q = P.walls[i]; if (HP.projSeg(w, q.a, q.b).d < q.t / 2 + tol) out.push({ kind: 'wall', id: q.id }); }
      out.push(...giro);
      for (const so of (P.solids || [])) { const pts = HP.solidPts(so), r = so.r || 0; if (!pts.length) continue;
        const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
        if (w.x > Math.min(...xs) - r - tol && w.x < Math.max(...xs) + r + tol && w.y > Math.min(...ys) - r - tol && w.y < Math.max(...ys) + r + tol) out.push({ kind: 'solid', id: so.id }); }
      for (let i = P.floors.length - 1; i >= 0; i--) { const f = P.floors[i];
        if (w.x > Math.min(f.x1, f.x2) && w.x < Math.max(f.x1, f.x2) && w.y > Math.min(f.y1, f.y2) && w.y < Math.max(f.y1, f.y2)) out.push({ kind: 'floor', id: f.id }); }
      return out;
    }
    select(ref) { this.sel = ref; this.dirty = true; }

    // ---------- selección múltiple y edición en conjunto ----------
    groupRefs() { this.group = (this.group || []).filter(g => HP.findAny(g.kind, g.id)); return this.group; }
    _toggleG(h) {
      const G = this.groupRefs(), i = G.findIndex(g => g.kind === h.kind && g.id === h.id);
      if (i >= 0) G.splice(i, 1); else G.push(h);
      this.select(G[G.length - 1] || null);
    }
    selectAll() {
      const P = HP.vis(), refs = [];
      ['wall', 'pipe', 'fixture', 'floor', 'dim', 'text', 'solid'].forEach(kind => (P[{ wall: 'walls', pipe: 'pipes', fixture: 'fixtures', floor: 'floors', dim: 'dims', text: 'texts', solid: 'solids' }[kind]] || []).forEach(o => { if (!HP.isLocked(kind, o.id)) refs.push({ kind, id: o.id }); }));
      this.group = refs; this.select(refs[refs.length - 1] || null); HP.emit('select', this.sel);
    }
    deleteGroup() {
      const G = this.groupRefs(); if (!G.length) { HP.toast('Primero selecciona lo que quieres borrar: toca un elemento o arrastra un recuadro, y luego toca Borrar'); return; }
      const n = HP.deleteRefs(G.slice()); this.group = []; this.sel = null; HP.emit('select', null); HP.commit(); HP.toast(n === 1 ? 'Elemento borrado' : n + ' elementos borrados');
    }
    copyGroup() {
      const G = this.groupRefs(); if (!G.length) { HP.toast('Primero selecciona lo que quieres copiar'); return; }
      const n = HP.copyRefs(G); HP.toast(n + ' copiado' + (n === 1 ? '' : 's') + '. Toca Pegar y luego el punto donde va');
    }
    // Mover: primer toque = punto base; segundo toque = destino
    _moveClick(pt) {
      const G = this.groupRefs();
      if (!G.length) {
        const h = this.hit(this._raw || pt);
        if (!h) { HP.toast('Toca el objeto que quieres mover'); return; }
        this.group = [h]; this.select(h); HP.emit('select', h); HP.toast('Ahora toca el punto base'); return;
      }
      const op = G.length === 1 && G[0].kind === 'opening' && HP.findAny('opening', G[0].id);
      if (op) {
        const t = this._openingAt(op, this._raw || pt);
        if (!t || !HP.opPlace(op, t.w, t.at)) return HP.toast(t ? 'Ahí ya hay otra puerta o ventana' : 'Toca sobre un muro');
        this._raw = null; HP.commit(); this.dirty = true; HP.emit('select', this.sel); return HP.toast('Movida');
      }
      if (!this.mv) { this.mv = { base: { x: pt.x, y: pt.y } }; HP.toast('Toca el punto de destino'); return; }
      const dx = pt.x - this.mv.base.x, dy = pt.y - this.mv.base.y; this.mv = null;
      if (Math.hypot(dx, dy) < 1e-4) { HP.toast('Movimiento cancelado'); return; }
      G.forEach(g => HP.moveRef(g, dx, dy)); HP.commit(); this.dirty = true; HP.emit('select', this.sel);
      HP.toast('Movido Δx ' + dx.toFixed(2) + ' · Δy ' + dy.toFixed(2) + ' m');
    }
    _openingAt(op, p) {
      let w = null, bd = 0.6, t = 0;
      HP.vis().walls.forEach(q => { const pr = HP.projSeg(p, q.a, q.b); if (pr.d < bd && HP.dist(q.a, q.b) >= op.w) { bd = pr.d; w = q; t = pr.t; } });
      if (!w) return null;
      const L = HP.dist(w.a, w.b), g = HP.P.settings.snap || 0.01; let at = Math.round(t * L / g) * g;
      if (Math.abs(at - L / 2) < 9 / this.view.k) at = L / 2;
      return { w, at: Math.max(op.w / 2, Math.min(L - op.w / 2, at)) };
    }
    // Pegar: el centro de lo copiado se coloca en el punto que se toca (se puede pegar varias veces)
    _pasteClick(pt) {
      if (!HP.clip || !HP.clip.length) { HP.toast('Nada copiado todavía: selecciona elementos y toca Copiar'); return; }
      const refs = HP.pasteClip(0, 0), c = HP.refsCenter(refs);
      if (!refs.length) return;
      if (c) refs.forEach(r => HP.moveRef(r, pt.x - c.x, pt.y - c.y));
      this.group = refs; this.select(refs[refs.length - 1]); HP.commit(); HP.emit('select', this.sel);
    }
    // Esc: cancela el movimiento en curso
    cancelMode() { this.mv = null; this.chain = null; this.box = null; this.dirty = true; HP.emit('chain', null); }

    // ---------- acciones de herramientas ----------
    click(pt) {
      const P = HP.P, V = HP.vis(), o = this.opt, LV = HP.curLv();
      switch (this.tool) {
        case 'select': case 'multi': {
          // varias cosas en el mismo sitio: cada toque pasa a la siguiente
          const L = this.under(pt), at = this._selAtDown, i = at ? L.findIndex(g => g.kind === at.kind && g.id === at.id) : -1;
          const h = i >= 0 && this.tool === 'select' && !this._shift ? L[(i + 1) % L.length] : L[0] || null;
          if (L.filter(g => g.kind !== 'floor').length > 1 && i < 0 && this.tool === 'select') HP.toast('Hay ' + L.length + ' elementos aquí: toca otra vez para pasar al siguiente');
          if ((this._shift || this.tool === 'multi') && h) this._toggleG(h); else { this.group = h ? [h] : []; this.select(h); }
          HP.emit('select', this.sel); return;
        }
        case 'erase': return this.deleteGroup();
        case 'move': return this._moveClick(pt);
        case 'paste': return this._pasteClick(pt);
        case 'wall': case 'dim': case 'pipe': case 'reja': return this._chainClick(pt);
        case 'room': case 'floor': {
          if (!this.chain) { this.chain = { mode: 'rect', last: pt }; HP.emit('chain', this.chain); return; }
          const a = this.chain.last; this.chain = null; HP.emit('chain', null);
          if (Math.abs(pt.x - a.x) < 0.1 || Math.abs(pt.y - a.y) < 0.1) return;
          if (this.tool === 'floor') { const f = { id: HP.uid('f'), x1: a.x, y1: a.y, x2: pt.x, y2: pt.y, mat: o.mat || 'ceramica' }; P.floors.push(f); this.select({ kind: 'floor', id: f.id }); }
          else {
            const c = [a, { x: pt.x, y: a.y }, pt, { x: a.x, y: pt.y }];
            for (let i = 0; i < 4; i++) P.walls.push({ id: HP.uid('w'), a: { x: c[i].x, y: c[i].y }, b: { x: c[(i + 1) % 4].x, y: c[(i + 1) % 4].y }, t: o.t || 0.15, h: o.h || LV.h, mat: o.mat || 'panete', col: o.col, mat2: o.mat2 || undefined, col2: o.col2 });
            if (o.withFloor) P.floors.push({ id: HP.uid('f'), x1: a.x, y1: a.y, x2: pt.x, y2: pt.y, mat: o.fmat || 'ceramica' });
          }
          HP.commit(); HP.emit('select', this.sel); return;
        }
        case 'door': case 'window': {
          const op = this._placeOpening(pt);
          if (!op) return HP.toast('Toca cerca de un muro para ubicar la ' + (this.tool === 'door' ? 'puerta' : 'ventana'));
          if (op.clash) return HP.toast('Ahí ya hay otra puerta o ventana: muévela o reduce el ancho');
          delete op.clash; P.openings.push(op);
          if (op.type === 'door' && op.w >= 1.2 && ['tablero', 'lisa', 'vidriera', 'panel', 'metal'].includes(op.style)) HP.toast('Puerta de ' + op.w.toFixed(2) + ' m: una corrediza o doble hoja ocupa menos espacio'); this.select({ kind: 'opening', id: op.id }); HP.commit(); HP.emit('select', this.sel); return;
        }
        case 'column': case 'solid': case 'stair': case 'pool': {
          const o2 = Object.assign({}, this.opt, { h: +this.opt.h || LV.h });
          P.solids = P.solids || [];
          if (this.tool === 'pool') { const pl = HP.makePool(pt, o2); pl.forEach(q => P.solids.push(q)); this.select({ kind: 'solid', id: pl[0].id }); HP.commit(); HP.emit('select', this.sel); return; }
          const s = this.tool === 'stair' ? HP.makeStairType(pt, o2) : HP.makeSolid(this.tool === 'column' ? 'columna' : (o2.fig || 'caja'), pt, o2);
          P.solids.push(s);
          this.select({ kind: 'solid', id: s.id }); HP.commit(); HP.emit('select', this.sel); return;
        }
        case 'fixture': case 'furniture': {
          const f = this._placeFixture(pt);
          P.fixtures.push(f); this.select({ kind: 'fixture', id: f.id }); HP.commit(); HP.emit('select', this.sel); return;
        }
        case 'riser': {
          const sys = o.sys || 'SAN';
          let zb = +(o.zBot ?? -0.4);
          if (o.toLv && o.toLv !== 'manual') { const tl = HP.lvById(o.toLv); if (tl) zb = HP.r3(tl.z - LV.z + (HP.SYS[sys].gravity ? -0.4 : 0.3)); }
          const p = { id: HP.uid('p'), sys, a: { x: pt.x, y: pt.y }, b: { x: pt.x, y: pt.y }, za: +(o.zTop ?? 2.8), zb, d: o.d || 4, slope: 0, vert: true };
          P.pipes.push(p); this.select({ kind: 'pipe', id: p.id }); HP.commit(); HP.emit('select', this.sel); return;
        }
        case 'text': {
          HP.ask('Agregar texto', 'Texto del rótulo', '').then(t => { if (!t) return; P.texts.push({ id: HP.uid('t'), x: pt.x, y: pt.y, t, h: +(o.th || 0.2) }); HP.commit(); });
          return;
        }
        case 'calib': {
          const soloImg = this.soloImg;
          if (soloImg && !P.bg) return HP.toast('Primero carga una imagen de fondo');
          if (!this.calib || !this.calib.a) { this.calib = { a: pt }; HP.toast('Ahora toca el segundo punto de la distancia conocida'); return; }
          const a = this.calib.a, d = HP.dist(a, pt); this.calib = null;
          HP.ask(soloImg ? 'Escalar solo la imagen' : 'Escalar todo el dibujo', 'Ahora mide ' + d.toFixed(2) + ' m. ¿Cuánto mide en realidad? (m)', d.toFixed(2)).then(v => {
            const real = parseFloat(String(v || '').replace(',', '.')); if (!(real > 0) || d < 1e-6) return;
            const f = real / d, bg = P.bg;
            if (soloImg) { bg.x = a.x + (bg.x - a.x) * f; bg.y = a.y + (bg.y - a.y) * f; bg.w *= f; bg.h *= f; }
            else HP.scaleAll(a, f);
            HP.commit(); HP.toast((soloImg ? 'Imagen escalada ×' : 'Dibujo escalado ×') + f.toFixed(3)); this.setTool('select'); HP.emit('tool', 'select'); if (!soloImg) this.fit();
          });
          return;
        }
      }
    }
    // ubicación de un vano sobre el muro más cercano (se usa para la vista previa y para crearlo)
    _placeOpening(pt) {
      const o = this.opt; let best = null, bd = 0.5;
      HP.vis().walls.forEach(w => { const pr = HP.projSeg(pt, w.a, w.b); if (pr.d < bd) { bd = pr.d; best = { w, pr }; } });
      if (!best) return null;
      const L = HP.dist(best.w.a, best.w.b), wd = Math.min(o.w || 0.9, L - 0.05), at = Math.max(wd / 2, Math.min(L - wd / 2, best.pr.t * L));
      const clash = HP.P.openings.some(q => q.wall === best.w.id && Math.abs(q.at - at) < (q.w + wd) / 2 - 0.01);
      return { id: HP.uid('o'), wall: best.w.id, type: this.tool, at: r2(at), w: wd, h: o.oh || (this.tool === 'door' ? 2.1 : 1.1), sill: this.tool === 'window' ? (o.sill ?? 0.9) : 0,
        style: o.style || (this.tool === 'door' ? 'tablero' : 'corrediza'), frame: o.frame || (this.tool === 'door' ? 'madera' : 'aluminio'), lv: best.w.lv, clash, _w: best.w };
    }
    // aparato apoyado y girado contra el muro más cercano
    _placeFixture(pt) {
      const type = this.opt.fix || 'inodoro', T = HP.FIX[type];
      const f = { id: HP.uid('x'), type, x: r2(pt.x), y: r2(pt.y), rot: 0 };
      if (T.box) f.depth = 0.8;
      if (!T.free) {
        let best = null, bd = 0.9;
        HP.vis().walls.forEach(w => { const pr = HP.projSeg(pt, w.a, w.b); if (pr.d < bd && pr.d > 1e-3) { bd = pr.d; best = { w, pr }; } });
        if (best) {
          const dx = (best.pr.x - pt.x) / best.pr.d, dy = (best.pr.y - pt.y) / best.pr.d;
          f.rot = Math.round(Math.atan2(-dx, dy) * 180 / Math.PI);
          const off = best.w.t / 2 + T.l / 2 + 0.005;
          f.x = r2(best.pr.x - dx * off); f.y = r2(best.pr.y - dy * off);
        }
      }
      return f;
    }
    _chainClick(pt) {
      const P = HP.P, o = this.opt;
      if (!this.chain) {
        let z = +(o.z ?? HP.SYS[o.sys || 'SAN'].z);
        if (this.tool === 'pipe' && pt.pipe && pt.pipe.sys === o.sys) {
          const q = pt.pipe, za = HP.zA(q), zb = HP.zB(q);
          z = (pt.end === 'a' ? za : pt.end === 'b' ? zb : za + (zb - za) * HP.projSeg(pt, q.a, q.b).t) - HP.curLv().z;
        }
        this.chain = { mode: 'line', last: { x: pt.x, y: pt.y }, z, fix: pt.fix }; HP.emit('chain', this.chain); return;
      }
      const a = this.chain.last; if (HP.dist(a, pt) < 0.02) return;
      if (this.tool === 'wall') {
        P.walls.push({ id: HP.uid('w'), a: { x: a.x, y: a.y }, b: { x: pt.x, y: pt.y }, t: o.t || 0.15, h: o.h || HP.curLv().h, mat: o.mat || 'panete', col: o.col, mat2: o.mat2 || undefined, col2: o.col2 });
      } else if (this.tool === 'reja') {
        // reja: se traza de un punto a otro; cada reja es un sólido de barras
        if (HP.dist(a, pt) < 0.1) return;
        const s = HP.makeReja({ x: a.x, y: a.y }, { x: pt.x, y: pt.y }, o);
        P.solids = P.solids || []; P.solids.push(s);
        this.chain = null; HP.emit('chain', null); this.select({ kind: 'solid', id: s.id }); HP.commit(); HP.emit('select', this.sel); return;
      } else if (this.tool === 'dim') {
        P.dims.push({ id: HP.uid('d'), a: { x: a.x, y: a.y }, b: { x: pt.x, y: pt.y }, off: o.off ?? 0.5 });
        this.chain = null; HP.emit('chain', null); HP.commit(); return;
      } else {
        const S = HP.SYS[o.sys];
        const p = HP.normPipe({ id: HP.uid('p'), sys: o.sys, lv: HP.P.cur, a: { x: a.x, y: a.y }, b: { x: pt.x, y: pt.y }, za: HP.r3(this.chain.z), zb: S.gravity ? undefined : HP.r3(this.chain.z), d: o.d || S.d, slope: S.gravity ? +(o.slope ?? S.slope) : 0, col: o.col || undefined });
        P.pipes.push(p);
        if (this.chain.fix) HP.riserAt(o.sys, this.chain.fix, a, p.za);
        if (pt.fix) HP.riserAt(o.sys, pt.fix, pt, p.zb);
        this.chain.fix = null; this.chain.z = p.zb;
        // si termina sobre otra tubería, termina el trazado (empalme)
        if (pt.pipe && pt.pipe.id !== p.id) { this.chain = null; HP.emit('chain', null); HP.commit(); return; }
      }
      this.chain.last = { x: pt.x, y: pt.y }; HP.commit();
    }
    finishChain() { this.chain = null; this.calib = null; this.dirty = true; HP.emit('chain', null); }

    // ---------- arrastre en modo selección ----------
    startDrag(w) {
      const s = this.sel, tol = 9 / this.view.k;
      if (s) {
        const o = HP.findAny(s.kind, s.id);
        const hs = this._handles();
        for (let i = 0; i < hs.length; i++) if (HP.dist(hs[i], w) < tol) {
          const old = { x: hs[i].x, y: hs[i].y };
          const linked = s.kind === 'wall' ? HP.P.walls.filter(q => q !== o && q.lv === o.lv).flatMap(q => ['a', 'b'].filter(e => HP.dist(q[e], old) < 0.02).map(e => q[e])) : [];
          return this.drag = { mode: 'handle', o, idx: i, kind: s.kind, linked };
        }
      }
      const L = this.under(w), h = (s && L.find(g => g.kind === s.kind && g.id === s.id)) || L[0];
      if (h && this.tool === 'multi') return this.drag = { mode: 'none' }; // en Varios, el toque solo suma o quita (lo hace click)
      if (h) {
        // si el elemento forma parte de una selección múltiple, se mueve todo el conjunto
        if (this.groupRefs().some(g => g.kind === h.kind && g.id === h.id) && this.group.length > 1)
          return this.drag = { mode: 'gmove', group: this.group.slice(), snapStart: this._g(w), lx: 0, ly: 0 };
        if (!s || s.kind !== h.kind || s.id !== h.id) { this.group = [h]; this.select(h); HP.emit('select', h); }
        const o = HP.findAny(h.kind, h.id), d = { mode: 'move', ref: h, o, start: w, snapStart: this._g(w), orig: HP.clone(o) };
        if (h.kind === 'opening') { const wl = HP.wallById(o.wall), L = HP.dist(wl.a, wl.b); d.off = o.at - HP.projSeg(w, wl.a, wl.b).t * L; d.wall0 = o.wall; }
        if (h.kind === 'wall') this._links(d);
        return this.drag = d;
      }
      // con ratón, arrastrar el vacío dibuja un recuadro de selección; con dedo, desplaza la vista
      if (this._ptype === 'mouse' || this.tool === 'multi') return this.drag = { mode: 'box', x0: w.x, y0: w.y };
      return this.drag = { mode: 'pan', last: null };
    }
    // al arrastrar un muro lo siguen los muros unidos a sus esquinas y los aparatos apoyados en él
    _links(d) {
      const o = d.o, V = HP.vis(), seen = new Set(); d.links = []; d.fixs = [];
      V.walls.forEach(q => { if (q === o) return; ['a', 'b'].forEach(e => { if (!HP.isLocked('wall', q.id) && (HP.dist(q[e], o.a) < 0.02 || HP.dist(q[e], o.b) < 0.02) && !seen.has(q[e])) { seen.add(q[e]); d.links.push({ p: q[e], x: q[e].x, y: q[e].y }); } }); });
      V.fixtures.forEach(f => { const T = HP.FIX[f.type]; if (!T.free && !HP.isLocked('fixture', f.id) && HP.projSeg(f, o.a, o.b).d < o.t / 2 + T.l / 2 + 0.03) d.fixs.push({ f, x: f.x, y: f.y }); });
    }
    _g(w) { const g = HP.P.settings.snap || 0.05; return { x: Math.round(w.x / g) * g, y: Math.round(w.y / g) * g }; }
    dragTo(w) {
      const d = this.drag; if (!d) return;
      if (d.mode === 'handle') {
        const pt = this.snap(w), o = d.o;
        if (d.kind === 'floor') { if (d.idx === 0) { o.x1 = pt.x; o.y1 = pt.y; } else { o.x2 = pt.x; o.y2 = pt.y; } }
        else { const e = d.idx === 0 ? 'a' : 'b'; o[e].x = pt.x; o[e].y = pt.y; if (d.kind === 'pipe' && o.vert) { o.b.x = pt.x; o.b.y = pt.y; } d.linked.forEach(q => { q.x = pt.x; q.y = pt.y; }); }
        if (d.kind === 'pipe') { HP.normPipe(o); }
        this.moved = true; this.dirty = true; HP.emit('live');
      } else if (d.mode === 'box') {
        this.box = { x0: d.x0, y0: d.y0, x1: w.x, y1: w.y }; this.dirty = true;
      } else if (d.mode === 'gmove') {
        const g = this._g(w), dx = g.x - d.snapStart.x, dy = g.y - d.snapStart.y;
        d.group.forEach(r => HP.moveRef(r, dx - d.lx, dy - d.ly)); d.lx = dx; d.ly = dy;
        this.moved = true; this.dirty = true; HP.emit('live');
      } else if (d.mode === 'move') {
        const g = this._g(w), dx = g.x - d.snapStart.x, dy = g.y - d.snapStart.y, o = d.o, r = d.orig;
        if (d.ref.kind === 'opening') {
          this._slideOpening(o, w, d);
        } else if (d.ref.kind === 'wall') {
          let mx = dx, my = dy;
          if (HP.P.settings.ortho && d.links.length) { // estirar a escuadra: el muro se desplaza perpendicular a sí mismo
            const L = HP.dist(r.a, r.b) || 1, nx = -(r.b.y - r.a.y) / L, ny = (r.b.x - r.a.x) / L, t = dx * nx + dy * ny; mx = nx * t; my = ny * t;
          }
          o.a.x = HP.r3(r.a.x + mx); o.a.y = HP.r3(r.a.y + my); o.b.x = HP.r3(r.b.x + mx); o.b.y = HP.r3(r.b.y + my);
          d.links.forEach(q => { q.p.x = HP.r3(q.x + mx); q.p.y = HP.r3(q.y + my); });
          d.fixs.forEach(q => { q.f.x = HP.r3(q.x + mx); q.f.y = HP.r3(q.y + my); });
        } else if (d.ref.kind === 'floor') { o.x1 = r.x1 + dx; o.x2 = r.x2 + dx; o.y1 = r.y1 + dy; o.y2 = r.y2 + dy; }
        else if (o.a) { o.a.x = r2(r.a.x + dx); o.a.y = r2(r.a.y + dy); o.b.x = r2(r.b.x + dx); o.b.y = r2(r.b.y + dy); }
        else { o.x = r2(r.x + dx); o.y = r2(r.y + dy); }
        this.moved = true; this.dirty = true; HP.emit('live');
      }
    }
    // la puerta o ventana sigue al puntero y puede pasar a otro muro
    _slideOpening(o, w, d) {
      const cur = HP.wallById(o.wall); let best = cur, bd = HP.projSeg(w, cur.a, cur.b).d;
      if (bd > 0.45) HP.vis().walls.forEach(q => { const pr = HP.projSeg(w, q.a, q.b); if (pr.d < bd - 0.15 && pr.d < 0.6 && HP.dist(q.a, q.b) >= o.w) { bd = pr.d; best = q; } });
      const L = HP.dist(best.a, best.b), g = HP.P.settings.snap || 0.01;
      let at = HP.projSeg(w, best.a, best.b).t * L + (best.id === d.wall0 ? d.off || 0 : 0);
      at = Math.round(at / g) * g;
      if (Math.abs(at - L / 2) < 9 / this.view.k) at = L / 2; // imán al centro del muro
      HP.opPlace(o, best, at);
    }
    endDrag() {
      const d = this.drag; this.drag = null;
      if (d && d.mode === 'box') {
        const b = this.box; this.box = null; this.dirty = true;
        if (b) { const refs = HP.refsInBox(b.x0, b.y0, b.x1, b.y1, b.x1 < b.x0); this.group = refs; this.select(refs[refs.length - 1] || null); HP.toast(refs.length ? refs.length + ' seleccionado' + (refs.length === 1 ? '' : 's') : 'Nada dentro del recuadro'); HP.emit('select', this.sel); }
        return;
      }
      if (d && d.mode !== 'pan' && this.moved) { if (d.kind === 'pipe' || (d.ref && d.ref.kind === 'pipe')) HP.propagate(d.o); HP.commit(); HP.emit('select', this.sel); }
      this.moved = false;
    }

    // ---------- eventos ----------
    _bind() {
      const svg = this.svg, ptrs = new Map(); let pinch = null, down = null;
      const W = e => { const r = svg.getBoundingClientRect(); let X = e.clientX - r.left, Y = e.clientY - r.top; const t = (this.rot || 0) * Math.PI / 180; if (t) { const dx = X - this.W / 2, dy = Y - this.H / 2, c = Math.cos(t), s = Math.sin(t); X = this.W / 2 + dx * c + dy * s; Y = this.H / 2 - dx * s + dy * c; } return { X, Y }; };
      svg.addEventListener('contextmenu', e => { e.preventDefault(); if (this.chain) this.finishChain(); });
      svg.addEventListener('pointerdown', e => {
        svg.setPointerCapture(e.pointerId); const p = W(e); ptrs.set(e.pointerId, p);
        this._ptype = e.pointerType || 'mouse'; this._shift = !!e.shiftKey; this._selAtDown = this.sel;
        if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.X - b.X, a.Y - b.Y), m: { X: (a.X + b.X) / 2, Y: (a.Y + b.Y) / 2 } }; down = null; this.drag = null; return; }
        down = { X: p.X, Y: p.Y, btn: e.button, type: e.pointerType, moved: 0 };
        if (e.button === 1 || this.tool === 'pan' || this._space) { down.pan = true; return; }
        if (e.button === 2) return;
        if (this.tool === 'select' || this.tool === 'multi') this.startDrag({ x: this.wx(p.X), y: this.wy(p.Y) });
        else { this.hover = this.snap({ x: this.wx(p.X), y: this.wy(p.Y) }); this.dirty = true; }
      });
      svg.addEventListener('pointermove', e => {
        const p = W(e);
        if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
        if (ptrs.size === 2 && pinch) {
          const [a, b] = [...ptrs.values()], d = Math.hypot(a.X - b.X, a.Y - b.Y), m = { X: (a.X + b.X) / 2, Y: (a.Y + b.Y) / 2 };
          this._zoomAt(m.X, m.Y, d / pinch.d); this.view.cx -= (m.X - pinch.m.X) / this.view.k; this.view.cy += (m.Y - pinch.m.Y) / this.view.k;
          pinch = { d, m }; this.dirty = true; return;
        }
        const w = { x: this.wx(p.X), y: this.wy(p.Y) };
        HP.emit('cursor', w);
        if (down) {
          const dx = p.X - down.X, dy = p.Y - down.Y, pan = down.pan || (this.drag && this.drag.mode === 'pan'), lim = down.type === 'touch' ? 10 : 4;
          down.moved = pan ? down.moved + Math.abs(dx) + Math.abs(dy) : Math.max(down.moved, Math.hypot(dx, dy));
          if (down.pan || (this.drag && this.drag.mode === 'pan')) { this.view.cx -= dx / this.view.k; this.view.cy += dy / this.view.k; down.X = p.X; down.Y = p.Y; this.dirty = true; return; }
          if (this.drag && down.moved > lim) { this.dragTo(w); return; }
        }
        if (this.tool !== 'select' && this.tool !== 'multi' && this.tool !== 'pan') { this.hover = this.snap(w); this.dirty = true; }
      });
      const up = e => {
        const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId);
        if (pinch) { if (ptrs.size < 2) pinch = null; down = null; return; }
        if (!had || !down) return;
        const p = W(e), w = { x: this.wx(p.X), y: this.wy(p.Y) };
        if (this.tool === 'select' || this.tool === 'multi') { const lim = down.type === 'touch' ? 10 : 4; if (this.drag && this.drag.mode !== 'pan' && down.moved > lim) this.endDrag(); else { this.drag = null; if (down.moved <= lim + 2) this.click(w); } }
        else if (!down.pan && down.btn === 0 && (down.moved < 8 || down.type !== 'mouse')) {
          const pt = this.snap(w); this.hover = pt; this._raw = w; this.click(pt);
        }
        down = null; this.dirty = true;
      };
      svg.addEventListener('pointerup', up);
      svg.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; down = null; this.drag = null; });
      svg.addEventListener('dblclick', () => { if (this.chain) this.finishChain(); });
      svg.addEventListener('wheel', e => { e.preventDefault(); const p = W(e); this._zoomAt(p.X, p.Y, Math.exp(-e.deltaY * 0.0015)); this.dirty = true; }, { passive: false });
      window.addEventListener('keydown', e => { if (e.code === 'Space' && e.target === document.body) { this._space = true; e.preventDefault(); } });
      window.addEventListener('keyup', e => { if (e.code === 'Space') this._space = false; });
      new ResizeObserver(() => { this.dirty = true; }).observe(svg);
    }
    rotView() { this.rot = ((this.rot || 0) + 90) % 360; this.dirty = true; }
    _zoomAt(X, Y, f) {
      const w = { x: this.wx(X), y: this.wy(Y) };
      this.view.k = Math.max(2, Math.min(2000, this.view.k * f));
      this.view.cx = w.x - (X - this.W / 2) / this.view.k; this.view.cy = w.y + (Y - this.H / 2) / this.view.k;
    }

    // SVG independiente para exportar (ajustado a la extensión del proyecto)
    exportSVG(scale) {
      const b = HP.bounds(true, HP.P.cur), m = 1.6, Wm = b.x1 - b.x0 + 2 * m, Hm = b.y1 - b.y0 + 2 * m;
      const save = { view: Object.assign({}, this.view), W: this.W, H: this.H, sel: this.sel };
      const k = 1200 / Math.max(Wm, Hm);
      this.view = { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, k }; this.W = Wm * k; this.H = Hm * k; this.sel = null;
      const I = HP.P.info || {}, bw = 520, bh = 92, bx = Math.max(12, this.W - bw - 12), by = this.H + 12, H2 = this.H + bh + 26, W2 = Math.max(this.W, bw + 24);
      let body = this.svgBody(true) + `<text x="16" y="28" font-size="18" font-weight="700" fill="#0f4d42">${HP.esc(HP.P.name)} — ${HP.esc(HP.curLv().name)}</text>`
 + `<rect x="0" y="${this.H}" width="${W2}" height="${bh + 26}" fill="#fff"/>`
        + `<g font-size="11" fill="#1d2b28"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#fff" stroke="#0f4d42" stroke-width="1.5"/><rect x="${bx}" y="${by}" width="120" height="${bh}" fill="#0f4d42"/>
          <text x="${bx + 12}" y="${by + 30}" font-size="16" font-weight="700" fill="#fff">Civil A3D</text><text x="${bx + 12}" y="${by + 48}" font-size="9" fill="#cfe9e1">Instalaciones</text><text x="${bx + 12}" y="${by + 60}" font-size="9" fill="#cfe9e1">hidrosanitarias</text>
          <path d="M${bx + 120} ${by + 46}H${bx + bw}M${bx + 330} ${by}V${by + bh}M${bx + 440} ${by}V${by + bh}" stroke="#0f4d42" stroke-width=".8"/>
          ${[[bx + 128, by + 14, 'PROYECTO', HP.P.name.slice(0, 34)], [bx + 128, by + 60, 'CLIENTE · DIRECCIÓN', ((I.cliente || '') + (I.direccion ? ' · ' + I.direccion : '')).slice(0, 34)], [bx + 338, by + 14, 'DISEÑÓ', (I.disenador || '').slice(0, 18)], [bx + 338, by + 60, 'MATRÍCULA', I.matricula || ''], [bx + 448, by + 14, 'PLANO', I.plano || 'IHS-01'], [bx + 448, by + 60, 'ESCALA · FECHA', '1:' + (scale || HP.P.settings.scale || 50) + ' · ' + new Date().toLocaleDateString('es-CO')]]
            .map(([x, y, l, v]) => `<text x="${x}" y="${y}" font-size="8" fill="#5c6f6a">${l}</text><text x="${x}" y="${y + 16}" font-size="11.5" font-weight="600">${HP.esc(v)}</text>`).join('')}</g>`;
      const sc = scale || HP.P.settings.scale || 50, mmW = (W2 / k * 1000 / sc).toFixed(1), mmH = (H2 / k * 1000 / sc).toFixed(1);

      const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W2.toFixed(0)} ${H2.toFixed(0)}" width="${mmW}mm" height="${mmH}mm" font-family="IBM Plex Sans, Segoe UI, Arial, sans-serif"><style>.flbl{font-size:11px;fill:#7a8a86}.plbl{font-size:10px;font-weight:600}</style>${body}</svg>`;
      this.view = save.view; this.W = save.W; this.H = save.H; this.sel = save.sel; this.dirty = true;
      return s;
    }
  }
  HP.Plan2D = Plan2D;
})(window.HP);
