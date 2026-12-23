/* Civil A3D — importación (DXF, imágenes, JSON) y exportación (DXF, SVG, PNG, OBJ, CSV, reporte) */
(function (HP) {
  'use strict';

  // ---------- utilidades ----------
  HP.download = function (name, data, mime) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  HP.safeName = () => (HP.P.name || 'proyecto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'proyecto';
  HP.isDWG = buf => { const s = String.fromCharCode(...new Uint8Array(buf.slice(0, 6))); return /^AC10\d\d$/.test(s) || /^AC1\.\d/.test(s); };
  const DWGVER = { AC1012: 'R13', AC1014: 'R14', AC1015: '2000', AC1018: '2004', AC1021: '2007', AC1024: '2010', AC1027: '2013', AC1032: '2018' };
  HP.dwgVersion = buf => { const s = String.fromCharCode(...new Uint8Array(buf.slice(0, 6))); return (DWGVER[s] ? 'AutoCAD ' + DWGVER[s] : s); };

  // ---------- lector DXF ----------
  const UNITS = { 1: ['pulgadas', 0.0254], 2: ['pies', 0.3048], 4: ['milímetros', 0.001], 5: ['centímetros', 0.01], 6: ['metros', 1] };
  HP.DXF_UNITS = UNITS;

  HP.parseDXF = function (text) {
    const L = text.split(/\r\n|\r|\n/), T = [];
    for (let i = 0; i + 1 < L.length; i += 2) { const c = parseInt(L[i], 10); if (isNaN(c)) { i--; continue; } T.push([c, L[i + 1].trim()]); }
    let insunits = 0; const blocks = {}, ents = [];
    // agrupar en entidades
    const group = (from, to) => { const out = []; let cur = null; for (let i = from; i < to; i++) { const [c, v] = T[i]; if (c === 0) { cur = { type: v, p: [] }; out.push(cur); } else if (cur) cur.p.push([c, v]); } return out; };
    for (let i = 0; i < T.length; i++) {
      if (T[i][0] === 0 && T[i][1] === 'SECTION' && T[i + 1]) {
        const name = T[i + 1][1]; let j = i + 2; while (j < T.length && !(T[j][0] === 0 && T[j][1] === 'ENDSEC')) j++;
        if (name === 'HEADER') { for (let k = i; k < j; k++) if (T[k][0] === 9 && T[k][1] === '$INSUNITS') { insunits = parseInt(T[k + 1][1], 10) || 0; break; } }
        else if (name === 'BLOCKS') {
          const g = group(i + 2, j); let cur = null;
          g.forEach(e => {
            if (e.type === 'BLOCK') { cur = { name: val(e, 2), bx: num(e, 10), by: num(e, 20), ents: [] }; blocks[cur.name] = cur; }
            else if (e.type === 'ENDBLK') cur = null; else if (cur) cur.ents.push(e);
          });
        } else if (name === 'ENTITIES') ents.push(...group(i + 2, j));
        i = j;
      }
    }
    const layers = [], li = {}, segs = [], texts = [];
    const layerIdx = n => { if (li[n] === undefined) { li[n] = layers.length; layers.push({ name: n, visible: true, count: 0 }); } return li[n]; };
    const MAX = 250000;
    function emit(pts, layer, closed, tf) {
      const l = layerIdx(layer); const t = tf || (p => p);
      for (let k = 0; k + 1 < pts.length; k++) { const a = t(pts[k]), b = t(pts[k + 1]); if (segs.length < MAX) segs.push([a.x, a.y, b.x, b.y, l]); }
      if (closed && pts.length > 2) { const a = t(pts[pts.length - 1]), b = t(pts[0]); segs.push([a.x, a.y, b.x, b.y, l]); }
      layers[l].count++;
    }
    function arcPts(cx, cy, r, a0, a1) {
      let sw = a1 - a0; while (sw <= 0) sw += 360; const n = Math.max(4, Math.ceil(sw / 10)), out = [];
      for (let k = 0; k <= n; k++) { const a = (a0 + sw * k / n) * Math.PI / 180; out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }); }
      return out;
    }
    function bulge(p1, p2, b, out) {
      const c = Math.hypot(p2.x - p1.x, p2.y - p1.y); if (Math.abs(b) < 1e-6 || c < 1e-9) { out.push(p2); return; }
      const th = 4 * Math.atan(b), r = c / (2 * Math.sin(th / 2)), h = r * Math.cos(th / 2);
      const ux = (p2.x - p1.x) / c, uy = (p2.y - p1.y) / c, cx = (p1.x + p2.x) / 2 - uy * h, cy = (p1.y + p2.y) / 2 + ux * h;
      const a1 = Math.atan2(p1.y - cy, p1.x - cx), n = Math.max(2, Math.ceil(Math.abs(th) / (Math.PI / 18))), R = Math.abs(r);
      for (let k = 1; k <= n; k++) { const a = a1 + th * k / n; out.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }); }
    }
    function walk(list, tf, parentLayer, depth) {
      for (let i = 0; i < list.length; i++) {
        const e = list[i]; let lay = val(e, 8) || '0'; if (lay === '0' && parentLayer) lay = parentLayer;
        switch (e.type) {
          case 'LINE': emit([{ x: num(e, 10), y: num(e, 20) }, { x: num(e, 11), y: num(e, 21) }], lay, false, tf); break;
          case 'LWPOLYLINE': {
            const v = []; e.p.forEach(([c, s]) => { if (c === 10) v.push({ x: +s, y: 0, b: 0 }); else if (c === 20 && v.length) v[v.length - 1].y = +s; else if (c === 42 && v.length) v[v.length - 1].b = +s; });
            const closed = (num(e, 70) & 1) === 1; emit(expandBulges(v, closed), lay, false, tf); break;
          }
          case 'POLYLINE': {
            const v = [], closed = (num(e, 70) & 1) === 1; let j = i + 1;
            while (j < list.length && list[j].type === 'VERTEX') { v.push({ x: num(list[j], 10), y: num(list[j], 20), b: num(list[j], 42) }); j++; }
            if (j < list.length && list[j].type === 'SEQEND') j++;
            i = j - 1; if (v.length) emit(expandBulges(v, closed), lay, false, tf); break;
          }
          case 'ARC': emit(arcPts(num(e, 10), num(e, 20), num(e, 40), num(e, 50), num(e, 51)), lay, false, tf); break;
          case 'CIRCLE': emit(arcPts(num(e, 10), num(e, 20), num(e, 40), 0, 360), lay, false, tf); break;
          case 'ELLIPSE': {
            const cx = num(e, 10), cy = num(e, 20), mx = num(e, 11), my = num(e, 21), ra = num(e, 40) || 1;
            let t0 = num(e, 41), t1 = e.p.some(q => q[0] === 42) ? num(e, 42) : Math.PI * 2; if (t1 <= t0) t1 += Math.PI * 2;
            const R = Math.hypot(mx, my), ang = Math.atan2(my, mx), n = 36, pts = [];
            for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n, x = R * Math.cos(t), y = R * ra * Math.sin(t); pts.push({ x: cx + x * Math.cos(ang) - y * Math.sin(ang), y: cy + x * Math.sin(ang) + y * Math.cos(ang) }); }
            emit(pts, lay, false, tf); break;
          }
          case 'SPLINE': {
            const fit = [], ctl = []; e.p.forEach(([c, s]) => { if (c === 11) fit.push({ x: +s, y: 0 }); else if (c === 21 && fit.length) fit[fit.length - 1].y = +s; else if (c === 10) ctl.push({ x: +s, y: 0 }); else if (c === 20 && ctl.length) ctl[ctl.length - 1].y = +s; });
            emit(fit.length > 1 ? fit : ctl, lay, false, tf); break;
          }
          case 'SOLID': case 'TRACE': case '3DFACE': {
            const p = [[10, 20], [11, 21], [13, 23], [12, 22]].map(([a, b]) => ({ x: num(e, a), y: num(e, b) })); emit(p, lay, true, tf); break;
          }
          case 'TEXT': case 'MTEXT': {
            let t = e.type === 'TEXT' ? val(e, 1) : e.p.filter(q => q[0] === 3 || q[0] === 1).map(q => q[1]).join('');
            t = (t || '').replace(/\\P/g, ' ').replace(/\\[A-Za-z][^;]*;/g, '').replace(/[{}]/g, '').replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').trim();
            if (!t) break; const p = (tf || (q => q))({ x: num(e, 10), y: num(e, 20) });
            const sc = tf && tf.s ? tf.s : 1; texts.push({ x: p.x, y: p.y, h: (num(e, 40) || 0.2) * sc, t: t.slice(0, 80), l: layerIdx(lay) }); break;
          }
          case 'INSERT': case 'DIMENSION': {
            const b = blocks[val(e, 2)]; if (!b || depth > 6) break;
            if (e.type === 'DIMENSION') { walk(b.ents, tf, lay, depth + 1); break; }
            const ix = num(e, 10), iy = num(e, 20), sx = has(e, 41) ? num(e, 41) : 1, sy = has(e, 42) ? num(e, 42) : sx, r = num(e, 50) * Math.PI / 180;
            const cs = Math.cos(r), sn = Math.sin(r);
            const t = p => { const x = (p.x - b.bx) * sx, y = (p.y - b.by) * sy; const q = { x: ix + x * cs - y * sn, y: iy + x * sn + y * cs }; return tf ? tf(q) : q; };
            t.s = (tf && tf.s ? tf.s : 1) * Math.abs(sx);
            walk(b.ents, t, lay, depth + 1); break;
          }
        }
      }
    }
    function expandBulges(v, closed) {
      if (!v.length) return []; const out = [{ x: v[0].x, y: v[0].y }];
      for (let k = 0; k + 1 < v.length; k++) bulge(v[k], v[k + 1], v[k].b || 0, out);
      if (closed) bulge(v[v.length - 1], v[0], v[v.length - 1].b || 0, out);
      return out;
    }
    walk(ents, null, null, 0);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    segs.forEach(s => { x0 = Math.min(x0, s[0], s[2]); y0 = Math.min(y0, s[1], s[3]); x1 = Math.max(x1, s[0], s[2]); y1 = Math.max(y1, s[1], s[3]); });
    // unidades: del encabezado o estimadas por el tamaño del dibujo
    const size = Math.max(x1 - x0, y1 - y0);
    let guess = insunits && UNITS[insunits] ? insunits : (size > 2000 ? 4 : size > 300 ? 5 : 6);
    return { segs, texts, layers, insunits, guess, ext: { x0, y0, x1, y1 }, truncated: segs.length >= MAX };
  };
  function val(e, c) { const q = e.p.find(x => x[0] === c); return q ? q[1] : ''; }
  function num(e, c) { const q = e.p.find(x => x[0] === c); return q ? parseFloat(q[1]) || 0 : 0; }
  function has(e, c) { return e.p.some(x => x[0] === c); }

  // aplica escala/origen y guarda como referencia del proyecto
  HP.applyDXF = function (d, scale, toOrigin) {
    const ox = toOrigin ? d.ext.x0 : 0, oy = toOrigin ? d.ext.y0 : 0;
    HP.P.ref = {
      segs: HP.P.ref.segs.filter(g => g[5] && g[5] !== HP.P.cur).concat(d.segs.map(s => [HP.r3((s[0] - ox) * scale), HP.r3((s[1] - oy) * scale), HP.r3((s[2] - ox) * scale), HP.r3((s[3] - oy) * scale), s[4], HP.P.levels.length > 1 ? HP.P.cur : undefined])),
      texts: d.texts.map(t => ({ x: (t.x - ox) * scale, y: (t.y - oy) * scale, h: t.h * scale, t: t.t, l: t.l })),
      layers: d.layers.map(l => ({ name: l.name, visible: true, count: l.count }))
    };
    HP.commit();
  };
  // convierte las líneas de una capa de referencia en muros (útil si la capa tiene los ejes de muros)
  HP.layerToWalls = function (li, t, h) {
    let n = 0;
    HP.P.ref.segs.forEach(s => { if (s[4] !== li) return; const L = Math.hypot(s[2] - s[0], s[3] - s[1]); if (L < 0.15) return;
      HP.P.walls.push({ id: HP.uid('w'), a: { x: s[0], y: s[1] }, b: { x: s[2], y: s[3] }, t, h, mat: 'panete' }); n++; });
    HP.commit(); return n;
  };

  // ---------- exportar DXF (R12, compatible con AutoCAD / LibreCAD / QCAD) ----------
  HP.exportDXF = function (mm) {
    const ALLP = HP.P, f = mm ? 1000 : 1, o = [];
    let OX = 0;
    const n = v => (v * f).toFixed(4), nx = v => ((v + OX) * f).toFixed(4);
    const line = (lay, col, a, b, za, zb) => o.push('0', 'LINE', '8', lay, '62', col, '10', nx(a.x), '20', n(a.y), '30', n(za || 0), '11', nx(b.x), '21', n(b.y), '31', n(zb || 0));
    const text = (lay, col, p, h, t, rot) => o.push('0', 'TEXT', '8', lay, '62', col, '10', nx(p.x), '20', n(p.y), '30', '0', '40', n(h), '1', t, '50', (rot || 0).toFixed(2));
    const circle = (lay, col, p, r) => o.push('0', 'CIRCLE', '8', lay, '62', col, '10', nx(p.x), '20', n(p.y), '30', '0', '40', n(r));
    const arc = (lay, col, p, r, a0, a1) => o.push('0', 'ARC', '8', lay, '62', col, '10', nx(p.x), '20', n(p.y), '30', '0', '40', n(r), '50', a0.toFixed(3), '51', a1.toFixed(3));
    const ACI = {}; Object.keys(HP.SYS).forEach(k => ACI[k] = HP.aci(HP.sysColor(k)));
    const bAll = HP.bounds(false), span = bAll.x1 - bAll.x0 + 8;
    const UD = HP.computeUD();
    ALLP.levels.forEach((LV, li) => {
    OX = li * span;
    const P = Object.assign({}, ALLP); ['walls', 'openings', 'pipes', 'fixtures', 'floors', 'dims', 'texts'].forEach(k => P[k] = ALLP[k].filter(e => e.lv === LV.id));
    text('ROTULOS', 7, { x: bAll.x0, y: bAll.y1 + 1.2 }, 0.35, `${LV.name.toUpperCase()}  N+${LV.z.toFixed(2)}`, 0);
    P.walls.forEach(w => {
      const L = HP.dist(w.a, w.b); if (L < 1e-4) return;
      const u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L }, nn = { x: -u.y * w.t / 2, y: u.x * w.t / 2 };
      HP.wallPieces(w).filter(p => p.kind === 'solid').forEach(pc => {
        const A = { x: w.a.x + u.x * pc.s0, y: w.a.y + u.y * pc.s0 }, B = { x: w.a.x + u.x * pc.s1, y: w.a.y + u.y * pc.s1 };
        const c = [{ x: A.x + nn.x, y: A.y + nn.y }, { x: B.x + nn.x, y: B.y + nn.y }, { x: B.x - nn.x, y: B.y - nn.y }, { x: A.x - nn.x, y: A.y - nn.y }];
        for (let i = 0; i < 4; i++) line('MUROS', 8, c[i], c[(i + 1) % 4]);
      });
      P.openings.filter(op => op.wall === w.id).forEach(op => {
        const A = { x: w.a.x + u.x * (op.at - op.w / 2), y: w.a.y + u.y * (op.at - op.w / 2) }, B = { x: w.a.x + u.x * (op.at + op.w / 2), y: w.a.y + u.y * (op.at + op.w / 2) };
        if (op.type === 'window') { line('VENTANAS', 4, A, B); line('VENTANAS', 4, { x: A.x + nn.x, y: A.y + nn.y }, { x: B.x + nn.x, y: B.y + nn.y }); line('VENTANAS', 4, { x: A.x - nn.x, y: A.y - nn.y }, { x: B.x - nn.x, y: B.y - nn.y }); }
        else {
          const un = { x: nn.x / (w.t / 2) * (op.flip ? -1 : 1), y: nn.y / (w.t / 2) * (op.flip ? -1 : 1) }, E = { x: A.x + un.x * op.w, y: A.y + un.y * op.w };
          line('PUERTAS', 2, A, E);
          const a0 = Math.atan2(u.y, u.x) * 180 / Math.PI, a1 = Math.atan2(un.y, un.x) * 180 / Math.PI;
          const cross = u.x * un.y - u.y * un.x; cross > 0 ? arc('PUERTAS', 2, A, op.w, a0, a1) : arc('PUERTAS', 2, A, op.w, a1, a0);
        }
      });
    });
    P.floors.forEach(fl => { const c = [{ x: fl.x1, y: fl.y1 }, { x: fl.x2, y: fl.y1 }, { x: fl.x2, y: fl.y2 }, { x: fl.x1, y: fl.y2 }]; for (let i = 0; i < 4; i++) line('PISOS', 9, c[i], c[(i + 1) % 4]); });
    P.fixtures.forEach(fx => {
      const T = HP.FIX[fx.type]; if (!T) return; const W = (x, y) => HP.fixLocalToWorld(fx, x, y);
      const c = [W(-T.w / 2, -T.l / 2), W(T.w / 2, -T.l / 2), W(T.w / 2, T.l / 2), W(-T.w / 2, T.l / 2)];
      if (fx.type === 'sifon' || fx.type === 'tanque' || fx.type === 'planta') circle(T.cat === 'mob' ? 'MOBILIARIO' : 'APARATOS', 7, fx, T.w / 2); else for (let i = 0; i < 4; i++) line('APARATOS', 7, c[i], c[(i + 1) % 4]);
      if (fx.type === 'inodoro' || fx.type === 'lavamanos' || fx.type === 'lavadora') circle('APARATOS', 7, W(0, -0.05), 0.15);
      if (fx.type === 'caja') { line('APARATOS', 7, c[0], c[2]); line('APARATOS', 7, c[1], c[3]); }
      text('TEXTOS_REDES', 7, W(T.w / 2 + 0.05, 0), 0.08, T.name, 0);
    });
    P.pipes.forEach(p => {
      const S = HP.SYS[p.sys], oz = HP.lvZ(p);
      if (p.vert) { circle(S.layer, ACI[p.sys], p.a, Math.max(0.05, HP.dOut(p.d) / 2)); line(S.layer, ACI[p.sys], p.a, p.b, p.za + oz, p.zb + oz); text('TEXTOS_REDES', ACI[p.sys], { x: p.a.x + 0.1, y: p.a.y + 0.1 }, 0.1, `${p.sys === 'VEN' ? 'VEN' : 'BAN'} %%c${HP.fmtD(p.d)}`); return; }
      line(S.layer, ACI[p.sys], p.a, p.b, p.za + oz, p.zb + oz);
      const ang = Math.atan2(p.b.y - p.a.y, p.b.x - p.a.x); let deg = ang * 180 / Math.PI; if (deg > 90) deg -= 180; if (deg < -90) deg += 180;
      const m = { x: (p.a.x + p.b.x) / 2 - Math.sin(ang) * 0.12, y: (p.a.y + p.b.y) / 2 + Math.cos(ang) * 0.12 };
      text('TEXTOS_REDES', ACI[p.sys], m, 0.09, `%%c${HP.fmtD(p.d)}${S.gravity ? ' S=' + p.slope + '%' : ''}${UD[p.id] ? ' ' + UD[p.id] + 'UD' : ''}`, deg);
    });
    HP.fitNodes().forEach(nd => { if (nd.kind === 'end' || nd.kind === 'union') return; const q = P.pipes.find(p => p.sys === nd.sys && (HP.dist(p.a, nd) < 0.05 || HP.dist(p.b, nd) < 0.05 || HP.projSeg(nd, p.a, p.b).d < 0.05)); if (!q) return;
      circle('ACCESORIOS', ACI[nd.sys], nd, nd.kind === 'tee' ? 0.05 : 0.035); text('ACCESORIOS', ACI[nd.sys], { x: nd.x + 0.06, y: nd.y - 0.12 }, 0.06, nd.name + ' %%c' + HP.fmtD(nd.d), 0); });
    P.dims.forEach(d => { line('COTAS', 7, d.a, d.b); text('COTAS', 7, { x: (d.a.x + d.b.x) / 2, y: (d.a.y + d.b.y) / 2 + 0.08 }, 0.12, HP.dist(d.a, d.b).toFixed(2), 0); });
    P.texts.forEach(t => text('TEXTOS', 7, t, t.h || 0.2, t.t, 0));
    });
    const head = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', mm ? '4' : '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
    return head.concat(o, ['0', 'ENDSEC', '0', 'EOF']).join('\r\n');
  };

  // ---------- exportar OBJ (con colores por vértice; Y arriba) ----------
  HP.exportOBJ = function () {
    const P = HP.P, v = [], f = [], out = ['# Civil A3D — ' + (P.name || ''), '# unidades: metros'];
    let vi = 1;
    const col = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) / 255).toFixed(3), (((n >> 8) & 255) / 255).toFixed(3), ((n & 255) / 255).toFixed(3)]; };
    const V = (x, y, z, c) => { out.push(`v ${x.toFixed(4)} ${z.toFixed(4)} ${(-y).toFixed(4)} ${c.join(' ')}`); return vi++; };
    const quad = (pts, c) => { const ids = pts.map(p => V(p[0], p[1], p[2], c)); out.push('f ' + ids.join(' ')); };
    const prism = (base, z0, z1, c) => { // base: lista de puntos 2D (antihorario)
      const n = base.length, b = base.map(p => V(p.x, p.y, z0, c)), t = base.map(p => V(p.x, p.y, z1, c));
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push(`f ${b[i]} ${b[j]} ${t[j]} ${t[i]}`); }
      out.push('f ' + t.join(' ')); out.push('f ' + b.slice().reverse().join(' '));
    };
    void v; void f;
    out.push('g muros');
    P.walls.forEach(w => {
      const L = HP.dist(w.a, w.b); if (L < 1e-4) return;
      const u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L }, n = { x: -u.y * w.t / 2, y: u.x * w.t / 2 }, c = col(HP.TEXBASE[w.mat] || '#eeeeee');
      HP.wallPieces(w).forEach(pc => {
        const A = { x: w.a.x + u.x * pc.s0, y: w.a.y + u.y * pc.s0 }, B = { x: w.a.x + u.x * pc.s1, y: w.a.y + u.y * pc.s1 };
        prism([{ x: A.x - n.x, y: A.y - n.y }, { x: B.x - n.x, y: B.y - n.y }, { x: B.x + n.x, y: B.y + n.y }, { x: A.x + n.x, y: A.y + n.y }], pc.z0, pc.z1, c);
      });
    });
    out.push('g pisos');
    P.floors.forEach(fl => { const x0 = Math.min(fl.x1, fl.x2), x1 = Math.max(fl.x1, fl.x2), y0 = Math.min(fl.y1, fl.y2), y1 = Math.max(fl.y1, fl.y2);
      prism([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], -0.12, 0, col(HP.TEXBASE[fl.mat] || '#cccccc')); });
    out.push('g aparatos');
    P.fixtures.forEach(fx => { const T = HP.FIX[fx.type], W = (x, y) => HP.fixLocalToWorld(fx, x, y);
      const base = [W(-T.w / 2, -T.l / 2), W(T.w / 2, -T.l / 2), W(T.w / 2, T.l / 2), W(-T.w / 2, T.l / 2)];
      if (fx.type === 'caja') prism(base, -(fx.depth || 0.8), 0, col('#a6a49c')); else prism(base, 0, Math.max(0.01, T.h), col('#f4f6f6')); });
    P.pipes.forEach(p => {
      out.push('g red_' + p.sys + '_' + p.id);
      const c = col(HP.SYS[p.sys].color), r = HP.dOut(p.d) / 2, A = [p.a.x, p.a.y, p.za], B = [p.b.x, p.b.y, p.zb];
      const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d); if (L < 1e-6) return;
      const t = d.map(x => x / L), ref = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      let e1 = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]; const l1 = Math.hypot(...e1); e1 = e1.map(x => x / l1);
      const e2 = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]];
      const ring = C => Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return V(C[0] + r * (Math.cos(a) * e1[0] + Math.sin(a) * e2[0]), C[1] + r * (Math.cos(a) * e1[1] + Math.sin(a) * e2[1]), C[2] + r * (Math.cos(a) * e1[2] + Math.sin(a) * e2[2]), c); });
      const ra = ring(A), rb = ring(B);
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; out.push(`f ${ra[i]} ${ra[j]} ${rb[j]} ${rb[i]}`); }
    });
    void quad;
    return out.join('\n');
  };

  // ---------- CSV (separador ; y coma decimal, para Excel en español) ----------
  HP.exportCSV = function () {
    const P = HP.P, n = v => String(HP.r2(v)).replace('.', ','), rows = [], UD = HP.computeUD();
    rows.push(['Civil A3D', P.name]); rows.push([]);
    rows.push(['CANTIDADES POR ÁREA']); HP.cantidadesArea().forEach(s => { rows.push([s.area]); rows.push(['Concepto', 'Unidad', 'Cantidad']); s.rows.forEach(r => rows.push([r[0], r[1], n(r[2])])); rows.push([]); });
    rows.push(['MUROS']); rows.push(['Muro', 'Longitud (m)', 'Altura (m)', 'Espesor (m)', 'Material', 'Área neta (m²)']);
    P.walls.forEach((w, i) => { const L = HP.dist(w.a, w.b), op = P.openings.filter(o => o.wall === w.id).reduce((s, o) => s + o.w * Math.min(o.h, w.h), 0);
      rows.push(['Muro ' + (i + 1), n(L), n(w.h), n(w.t), HP.WALLMAT[w.mat] || w.mat, n(L * w.h - op)]); });
    rows.push([]); rows.push(['TUBERÍAS']); rows.push(['Tramo', 'Sistema', 'Diámetro', 'Longitud (m)', 'Pendiente (%)', 'Cota inicial (m)', 'Cota final (m)', 'UD acumuladas']);
    P.pipes.forEach((p, i) => rows.push([`${HP.SYS[p.sys].short}-${i + 1} ${(HP.lvById(p.lv) || {}).name || ''}`, HP.SYS[p.sys].name, HP.fmtD(p.d), n(HP.pipeLen(p)), p.vert ? 'vertical' : n(p.slope), n(p.za), n(p.zb), UD[p.id] ?? '']));
    rows.push([]); rows.push(['APARATOS']); rows.push(['Aparato', 'Cantidad', 'UD c/u']);
    const q = HP.quantities(); Object.entries(q.fixtures).forEach(([k, c]) => HP.FIX[k] && rows.push([HP.FIX[k].name, c, HP.FIX[k].ud]));
    rows.push([]); rows.push(['RESUMEN DE TUBERÍA']); rows.push(['Sistema', 'Diámetro', 'Longitud (m)', 'Tubos de 6 m']);
    Object.values(q.pipes).forEach(t => rows.push([HP.SYS[t.sys].name, HP.fmtD(t.d), n(t.len), Math.ceil(t.len * 1.05 / 6)]));
    if (HP.calcTables) { const C = HP.calcTables();
      C.sup.forEach(T => { rows.push([]); rows.push(['MEMORIA ' + HP.SYS[T.sys].name.toUpperCase() + ' (Hunter + Hazen-Williams)']); rows.push(T.head); T.rows.forEach(r => rows.push(r.cells.map(c => /^-?\d+(\.\d+)?$/.test(String(c)) ? String(c).replace('.', ',') : c))); });
      rows.push([]); rows.push(['MEMORIA RED SANITARIA (Hunter + Manning)']); rows.push(C.sanT.head); C.sanT.rows.forEach(r => rows.push(r.cells.map(c => /^-?\d+(\.\d+)?$/.test(String(c)) ? String(c).replace('.', ',') : c))); }
    rows.push([]); rows.push(['ACCESORIOS']); rows.push(['Sistema', 'Accesorio', 'Diámetro', 'Cantidad']);
    HP.fittings().forEach(a => rows.push([HP.SYS[a.sys].name, a.name, HP.fmtD(a.d), a.n]));
    return '﻿' + rows.map(r => r.map(c => { c = String(c ?? ''); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';')).join('\r\n');
  };

  // ---------- reporte imprimible (PDF desde el navegador) ----------
  HP.reportHTML = function (svg, png, png2, isoS, isoH, plans, calc) {
    const P = HP.P, q = HP.quantities(), ch = HP.checks(), fit = HP.fittings(), UD = ch.UD;
    const tr = cells => '<tr>' + cells.map(c => `<td>${c}</td>`).join('') + '</tr>';
    const th = cells => '<tr>' + cells.map(c => `<th>${c}</th>`).join('') + '</tr>';
    const fecha = new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Reporte — ${HP.esc(P.name)}</title>
<style>body{font-family:IBM Plex Sans,Inter,Segoe UI,Arial,sans-serif;color:#1d2b28;margin:28px;font-size:12px}h1{color:#0f4d42;margin:0 0 2px;font-size:22px}h2{color:#17695a;border-bottom:2px solid #17695a;padding-bottom:3px;margin-top:22px;font-size:15px}
.sub{color:#5c6f6a}.fig{border:1px solid #d5e4df;border-radius:10px;padding:8px;margin:8px 0;text-align:center;break-inside:avoid}.fig img,.fig svg{max-width:100%;height:auto;max-height:520px}
table{border-collapse:collapse;width:100%;margin:6px 0}td,th{border:1px solid #d5e4df;padding:4px 6px;text-align:left}th{background:#e8f3ef;color:#0f4d42}.err{color:#b3261e}.warn{color:#a15c00}
.rot{margin:0 0 14px;font-size:12px}.rot td{vertical-align:top}.rot small{display:block;color:#5c6f6a;font-size:10px}.rot .logo{background:#0f4d42;color:#fff;width:150px}.rot .logo span{font-size:10px;opacity:.8}
table.calc{font-size:10.5px}table.calc tr.bad td{background:#fdf1f0}table.calc tr.mid td{background:#fff8ea}
.bar{height:6px;background:linear-gradient(90deg,#0f4d42,#17695a,#3aa58a);border-radius:3px;margin:8px 0 14px}@media print{body{margin:10mm}.noprint{display:none}}</style></head><body>
<button class="noprint" onclick="print()" style="float:right;padding:8px 14px;background:#17695a;color:#fff;border:0;border-radius:8px">Imprimir / Guardar PDF</button>
<table class="rot"><tr><td rowspan="2" class="logo"><b>Civil A3D</b><br><span>Instalaciones hidrosanitarias</span></td><td><small>Proyecto</small>${HP.esc(P.name)}${P.info.vivienda ? '<br><small>Vivienda</small>' + HP.esc(P.info.vivienda) : ''}${P.info.hoja ? '<br><small>Hoja</small>' + HP.esc(P.info.hoja) : ''}</td><td><small>Cliente</small>${HP.esc(P.info.cliente || '—')}</td><td><small>Plano</small>${HP.esc(P.info.plano || 'IHS-01')}</td></tr>
<tr><td><small>Dirección</small>${HP.esc(P.info.direccion || '—')}</td><td><small>Diseñó</small>${HP.esc(P.info.disenador || '—')}${P.info.matricula ? ' · MP ' + HP.esc(P.info.matricula) : ''}</td><td><small>Fecha</small>${fecha}</td></tr></table>
<h1>${HP.esc(P.name)}</h1><div class="sub">Arquitectura e instalaciones hidrosanitarias · Civil A3D · ${P.levels.length} piso(s) · ${fecha}</div><div class="bar"></div>
${(plans && plans.length ? plans : [{ name: 'Planta', svg }]).map(pl => `<h2>${HP.esc(pl.name)}</h2><div class="fig">${pl.svg}</div>`).join('')}
<h2>Vista isométrica</h2><div class="fig"><img src="${png}"></div>
${isoS ? `<h2>Isométrico sanitario (AR · VEN · ALL)</h2><div class="fig">${isoS}</div>` : ''}${isoH ? `<h2>Isométrico hidráulico (AF · AC · RCI · GAS)</h2><div class="fig">${isoH}</div>` : ''}
${png2 ? `<h2>Modelo de redes (rayos X)</h2><div class="fig"><img src="${png2}"></div>` : ''}
${calc ? `<h2>Memoria de cálculo — parámetros</h2><table>${th(['Parámetro', 'Valor'])}${[['Presión en el medidor', calc.DS.P0 + ' m.c.a.'], ['Presión a la salida del calentador', calc.DS.P0AC + ' m.c.a.'], ['Presión mínima en aparatos', calc.DS.Pmin + ' m.c.a.'], ['Pérdida en el medidor', calc.DS.hMed + ' m'], ['Hazen-Williams C', calc.DS.C], ['Manning n', calc.DS.n], ['Velocidad máxima / recomendada (presión)', calc.DS.vmax + ' / ' + calc.DS.vrec + ' m/s'], ['Velocidad mínima sanitaria a tubo lleno', calc.DS.vminSan + ' m/s'], ['Lámina máxima y/D', (calc.DS.yD * 100) + ' %']].map(r => tr(r)).join('')}</table>
<p class="sub">Agua: caudal probable por el método de Hunter (unidades de consumo, uso privado); pérdidas por fricción con Hazen-Williams sobre diámetro interno (RDE 21 ≈ 0.90·Øext) y locales K·V²/2g; presión recorrida desde la fuente restando hf + hm + ΔZ. Sanitaria: caudal de diseño por Hunter con las UD acumuladas y flujo parcial por Manning.</p>
${calc.sup.map(T => `<h2>Memoria de cálculo — ${HP.SYS[T.sys].name}</h2><table class="calc">${th(T.head)}${T.rows.map(r => `<tr class="${r.cls}">${r.cells.map(c => `<td>${HP.esc(c)}</td>`).join('')}</tr>`).join('')}</table>${T.worst ? `<p class="sub">Aparato más desfavorable: <b>${HP.FIX[T.worst.f.type].name}</b> (${HP.esc((HP.lvById(T.worst.f.lv) || {}).name || '')}) con ${T.worst.P.toFixed(2)} m.c.a. de presión residual.</p>` : ''}`).join('')}
<h2>Memoria de cálculo — red sanitaria</h2><table class="calc">${th(calc.sanT.head)}${calc.sanT.rows.map(r => `<tr class="${r.cls}">${r.cells.map(c => `<td>${HP.esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : ''}
<h2>Tuberías</h2><table>${th(['Tramo', 'Sistema', 'Ø', 'L (m)', 'S (%)', 'Cota ini.', 'Cota fin.', 'UD'])}
${P.pipes.map((p, i) => tr([`${HP.SYS[p.sys].short}-${i + 1}`, HP.SYS[p.sys].name, HP.fmtD(p.d), HP.pipeLen(p).toFixed(2), p.vert ? 'vert.' : p.slope, p.za.toFixed(2), p.zb.toFixed(2), UD[p.id] ?? '–'])).join('')}</table>
<h2>Cantidades</h2><table>${th(['Ítem', 'Cantidad'])}
${tr(['Muros (longitud)', q.walls.len.toFixed(2) + ' m'])}${tr(['Muros (área neta)', q.walls.area.toFixed(2) + ' m²'])}
${Object.values(q.pipes).map(t => tr([`Tubería ${HP.SYS[t.sys].name} Ø${HP.fmtD(t.d)}`, `${t.len.toFixed(2)} m (${Math.ceil(t.len * 1.05 / 6)} tubos de 6 m)`])).join('')}
${Object.entries(q.fixtures).filter(([k]) => HP.FIX[k]).map(([k, c]) => tr([HP.FIX[k].name, c])).join('')}
${Object.entries(q.floors).map(([k, a]) => tr(['Piso ' + (HP.FLOORMAT[k] || k), a.toFixed(2) + ' m²'])).join('')}</table>
<h2>Accesorios</h2><table>${th(['Sistema', 'Accesorio', 'Ø', 'Cant.'])}${fit.map(a => tr([HP.SYS[a.sys].name, a.name, HP.fmtD(a.d), a.n])).join('') || tr(['–', '–', '–', '–'])}</table>
<h2>Verificación orientativa</h2>${ch.list.length ? '<ul>' + ch.list.map(c => `<li class="${c.lvl}">${HP.esc(c.msg)}</li>`).join('') + '</ul>' : '<p>Sin observaciones.</p>'}
<p class="sub">Las unidades de descarga y capacidades son valores de referencia (tipo NTC 1500 / IPC). Verifica siempre con la norma vigente y el criterio del diseñador.</p>
</body></html>`;
  };
})(window.HP);
