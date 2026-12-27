/* Civil A3D — agua bajo el piso: la red va embebida en la placa y sube solo donde llega a un aparato. */
(function (HP) {
  'use strict';
  const r = v => Math.round(v * 1000) / 1000;
  // altura de la toma de cada aparato (m sobre el piso)
  const TOMA = { lavamanos: 0.55, lavamanos_m: 0.55, inodoro: 0.2, ducha: 1.2, lavaplatos: 0.55, lavadero: 0.9, lavadora: 1.1, orinal: 1.1, calentador: 1.4 };
  const nuevo = (P, sys, lv, a, b, za, zb, vert) => P.pipes.push({ id: HP.uid('p'), sys, lv, a: { x: r(a.x), y: r(a.y) }, b: { x: r(b.x), y: r(b.y) }, za: r(za), zb: r(zb), d: HP.SYS[sys].gravity ? 2 : HP.SYS[sys].d, slope: 0, vert: !!vert });

  // al trazar: si la tubería llega a un aparato, sube (agua) o baja (desagüe) en ese punto
  HP.riserAt = function (sys, fix, pt, z) {
    const top = sys === 'AF' || sys === 'AC' ? (TOMA[fix.type] || 0.5) : sys === 'SAN' ? 0 : null;
    if (top === null || z > -0.02) return;
    if (HP.P.pipes.some(p => p.vert && p.sys === sys && p.lv === HP.P.cur && HP.dist(p.a, pt) < 0.03)) return;
    nuevo(HP.P, sys, HP.P.cur, pt, pt, z, top, true);
  };

  // en modelos y ejemplo: esconde la red de agua en la placa y lleva un ramal a cada aparato
  HP.tidyWater = function (P) {
    const agua = p => p.sys === 'AF' || p.sys === 'AC', Z = { AF: -0.12, AC: -0.1 };
    P.pipes.filter(agua).forEach(p => {
      if (p.vert || (HP.dist(p.a, p.b) < 0.02 && Math.abs(p.za - p.zb) > 0.3)) {
        ['za', 'zb'].forEach(k => { if (p[k] > 2.2) p[k] = 2.68; else if (p[k] >= 0 && p[k] <= 1.5) p[k] = Z[p.sys]; });
      } else if (p.za >= 0 && p.za <= 1.5) { p.za = Z[p.sys]; p.zb = Z[p.sys]; }
    });
    const red = P.pipes.filter(p => agua(p) && !p.vert && HP.dist(p.a, p.b) > 0.05);
    P.fixtures.forEach(f => {
      const top = TOMA[f.type]; if (!top) return;
      ['AF', 'AC'].forEach(sys => {
        if (sys === 'AC' && f.type !== 'ducha' && f.type !== 'lavamanos' && f.type !== 'lavamanos_m') return;
        const o0 = HP.fixOutlet(f), o = { x: o0.x + (sys === 'AC' ? 0.14 : 0.07), y: o0.y };
        let best = null;
        red.filter(p => p.sys === sys && p.lv === f.lv).forEach(p => { const q = HP.projSeg(o, p.a, p.b); if (!best || q.d < best.d) best = q; });
        if (!best || best.d > 3.5) return;
        const z = Z[sys], m = { x: o.x, y: best.y };
        if (HP.dist(best, m) > 0.03) nuevo(P, sys, f.lv, { x: best.x, y: best.y }, m, z, z);
        if (HP.dist(m, o) > 0.03) nuevo(P, sys, f.lv, m, o, z, z);
        nuevo(P, sys, f.lv, o, o, z, top, true);
      });
    });
  };

  // ESCALAR TODO (como SCALE de AutoCAD): posiciones y longitudes; puertas, muebles, espesores y alturas conservan su medida
  HP.scaleAll = function (c, f) {
    const P = HP.P, seen = new Set();
    const mv = q => { if (!q || seen.has(q)) return; seen.add(q); q.x = c.x + (q.x - c.x) * f; q.y = c.y + (q.y - c.y) * f; };
    // aparatos pegados a un muro siguen pegados
    const pegados = [];
    P.fixtures.forEach(x => {
      const T = HP.FIX[x.type]; let best = null;
      P.walls.filter(w => w.lv === x.lv).forEach(w => { const q = HP.projSeg(x, w.a, w.b); if (!best || q.d < best.q.d) best = { w, q }; });
      if (best && best.q.d < T.l / 2 + best.w.t / 2 + 0.15) pegados.push({ x, w: best.w, t: best.q.t, dx: x.x - best.q.x, dy: x.y - best.q.y });
    });
    ['walls', 'pipes', 'dims'].forEach(k => (P[k] || []).forEach(o => { mv(o.a); mv(o.b); }));
    P.openings.forEach(o => { o.at *= f; const w = HP.wallById(o.wall); if (!w) return; const L = HP.dist(w.a, w.b); o.w = Math.min(o.w, Math.max(0.3, L - 0.05)); o.at = Math.max(o.w / 2, Math.min(L - o.w / 2, o.at)); });
    P.fixtures.forEach(mv); (P.texts || []).forEach(mv);
    pegados.forEach(p => { p.x.x = p.w.a.x + (p.w.b.x - p.w.a.x) * p.t + p.dx; p.x.y = p.w.a.y + (p.w.b.y - p.w.a.y) * p.t + p.dy; });
    P.floors.forEach(o => { o.x1 = c.x + (o.x1 - c.x) * f; o.x2 = c.x + (o.x2 - c.x) * f; o.y1 = c.y + (o.y1 - c.y) * f; o.y2 = c.y + (o.y2 - c.y) * f; });
    const pts = new Set(), pt = q => { if (!q || pts.has(q)) return; pts.add(q); q[0] = c.x + (q[0] - c.x) * f; q[1] = c.y + (q[1] - c.y) * f; };
    (P.solids || []).forEach(s => { if (s.kind === 'cyl') { pt(s.a); pt(s.b); } else (s.faces || []).forEach(F => F.loops.forEach(L => L.forEach(pt))); });
    if (P.bg) { P.bg.x = c.x + (P.bg.x - c.x) * f; P.bg.y = c.y + (P.bg.y - c.y) * f; P.bg.w *= f; P.bg.h *= f; }
    if (P.ref) { (P.ref.segs || []).forEach(g => { g[0] = c.x + (g[0] - c.x) * f; g[2] = c.x + (g[2] - c.x) * f; g[1] = c.y + (g[1] - c.y) * f; g[3] = c.y + (g[3] - c.y) * f; }); (P.ref.texts || []).forEach(t => { mv(t); if (t.h) t.h *= f; }); }
    P.pipes.forEach(HP.normPipe);
  };
})(window.HP);
