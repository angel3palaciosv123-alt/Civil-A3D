/* Civil A3D — memoria de cálculo hidráulico.
   Agua fría / caliente: caudal probable por método de Hunter (unidades de consumo), pérdidas por Hazen-Williams
   + pérdidas locales (K·V²/2g), presión residual en cada aparato.
   Sanitaria: caudal de diseño por Hunter (unidades de descarga), flujo parcial por Manning (y/D y velocidad real).
   Valores de referencia tipo NTC 1500 (uso privado). El diseñador debe verificarlos con la norma vigente. */
(function (HP) {
  'use strict';
  const G = 9.81;

  // unidades de consumo por aparato (uso privado) — agua fría (total) y caliente
  HP.UC = { inodoro: 3, lavamanos: 1, lavamanos_m: 1, ducha: 2, tina: 2, orinal: 3, bide: 1, lavaplatos: 2, lavaplatos2: 3, lavadero: 3, lavadora: 2, poceta: 2, calentador: 0 };
  HP.UCAC = { lavamanos: 0.75, lavamanos_m: 0.75, ducha: 1.5, tina: 1.5, bide: 0.75, lavaplatos: 1.5, lavaplatos2: 2, lavadero: 2, lavadora: 1.5 };
  // curva de Hunter (aparatos de tanque): UC → caudal probable (L/s)
  const HUNTER = [[0, 0], [1, 0.10], [2, 0.10], [3, 0.12], [4, 0.16], [5, 0.23], [6, 0.25], [8, 0.29], [10, 0.34], [12, 0.38], [14, 0.42], [16, 0.46], [18, 0.50], [20, 0.54], [25, 0.62], [30, 0.71], [40, 0.86], [50, 1.00], [60, 1.13], [80, 1.36], [100, 1.58], [150, 2.03], [200, 2.43], [300, 3.15], [400, 3.78], [500, 4.36]];
  HP.hunter = function (u) {
    if (u <= 0) return 0;
    for (let i = 1; i < HUNTER.length; i++) if (u <= HUNTER[i][0]) { const [a, qa] = HUNTER[i - 1], [b, qb] = HUNTER[i]; return qa + (qb - qa) * (u - a) / (b - a); }
    const [a, qa] = HUNTER[HUNTER.length - 2], [b, qb] = HUNTER[HUNTER.length - 1]; return qb + (qb - qa) * (u - b) / (b - a);
  };
  HP.designDefaults = () => ({ P0: 15, P0AC: 10, Pmin: 2.0, C: 150, n: 0.009, vmax: 2.5, vrec: 2.0, vminSan: 0.6, yD: 0.75, hMed: 2.0 });
  HP.D = () => Object.assign(HP.designDefaults(), HP.P.design || {});
  const DINT_P = 0.9; // tubería a presión (RDE 21): diámetro interno ≈ 90 % del exterior
  HP.dInt = p => HP.dOut(p.d) * (HP.SYS[p.sys].gravity ? 0.94 : DINT_P);
  const TOL = 0.04;

  // ---------- redes a presión (AF, AC, RCI, GAS, IMP) ----------
  HP.supplyCalc = function (sys) {
    const P = HP.P, DS = HP.D(), pipes = P.pipes.filter(p => p.sys === sys); if (!pipes.length) return null;
    const ucTab = sys === 'AC' ? HP.UCAC : HP.UC;
    const near = (q, pt, z) => HP.dist(q, pt) < TOL && Math.abs(z[0] - z[1]) < 0.6;
    // hijos: tramos que arrancan al final de p o sobre p (tee)
    const kids = new Map(), parent = new Map();
    pipes.forEach(p => kids.set(p.id, []));
    pipes.forEach(q => {
      pipes.forEach(p => {
        if (p === q || parent.has(q.id)) return;
        if (near(q.a, p.b, [HP.zA(q), HP.zB(p)])) { kids.get(p.id).push({ q, t: 1 }); parent.set(q.id, { p, t: 1 }); return; }
        if (!p.vert) { const pr = HP.projSeg(q.a, p.a, p.b), zm = HP.zA(p) + (HP.zB(p) - HP.zA(p)) * pr.t;
          if (pr.d < TOL && pr.t > 0.01 && pr.t < 0.99 && Math.abs(HP.zA(q) - zm) < 0.6) { kids.get(p.id).push({ q, t: pr.t }); parent.set(q.id, { p, t: pr.t }); } }
        else if (HP.dist(q.a, p.a) < TOL) { const zq = HP.zA(q), lo = Math.min(HP.zA(p), HP.zB(p)), hi = Math.max(HP.zA(p), HP.zB(p));
          if (zq > lo + 0.05 && zq < hi - 0.05) { const t = (zq - HP.zA(p)) / (HP.zB(p) - HP.zA(p)); kids.get(p.id).push({ q, t }); parent.set(q.id, { p, t }); } }
      });
    });
    // aparatos servidos: se asignan al extremo final libre más cercano (mismo piso, < 0.7 m)
    const terminal = pipes.filter(p => !kids.get(p.id).some(k => k.t === 1));
    const served = new Map(); terminal.forEach(p => served.set(p.id, []));
    P.fixtures.forEach(f => {
      const uc = ucTab[f.type]; if (!uc) return;
      let best = null, bd = 0.7; const c = HP.fixOutlet(f);
      terminal.forEach(p => { if (p.lv !== f.lv && !p.vert) return; const d = Math.min(HP.dist(p.b, c), HP.dist(p.b, f)); if (d < bd) { bd = d; best = p; } });
      if (best) served.get(best.id).push(f);
    });
    // unidades acumuladas
    const UC = {}, visit = new Set();
    const acc = p => { if (UC[p.id] !== undefined) return UC[p.id]; if (visit.has(p.id)) return 0; visit.add(p.id);
      let u = (served.get(p.id) || []).reduce((s, f) => s + ucTab[f.type], 0);
      kids.get(p.id).forEach(k => u += acc(k.q)); return (UC[p.id] = u); };
    pipes.forEach(acc);
    // pérdidas locales por el accesorio de arranque de cada tramo
    const nodes = HP.fitNodes().filter(n => n.sys === sys);
    const Kof = p => {
      let K = 0, items = [];
      const lateral = parent.has(p.id) && parent.get(p.id).t < 1;
      const nd = lateral ? null : nodes.find(n => HP.dist(n, p.a) < TOL && Math.abs(n.z - HP.zA(p)) < 0.4);
      if (nd) {
        if (nd.kind === 'elbow') { K += 0.9; items.push('codo 0.9'); }
        else if (nd.kind === 'tee') { const u = [(p.b.x - p.a.x), (p.b.y - p.a.y), HP.zB(p) - HP.zA(p)], L = Math.hypot(...u) || 1;
          const straight = nd.dirs.some(dr => dr.pid !== p.id && (dr.v[0] * u[0] + dr.v[1] * u[1] + dr.v[2] * u[2]) / L < -0.95);
          K += straight ? 0.6 : 1.8; items.push(straight ? 'tee paso 0.6' : 'tee lateral 1.8'); }
        else if (nd.kind === 'red') { K += 0.5; items.push('reducción 0.5'); }
      }
      if (lateral) { K += 1.8; items.push('tee lateral 1.8'); }
      let hFix = 0;
      P.fixtures.forEach(f => { if (f.lv !== p.lv && !p.vert) return; const pr = HP.projSeg(f, p.a, p.b); if (pr.d > 0.15) return;
        if (f.type === 'registro') { K += 0.2; items.push('registro 0.2'); }
        if (f.type === 'medidor') { hFix += DS.hMed; items.push('medidor ' + DS.hMed + ' m'); } });
      return { K, items, hFix };
    };
    const rows = new Map(), out = [];
    const calc = (p, Pin) => {
      const Q = HP.hunter(UC[p.id]) / 1000, D = HP.dInt(p), A = Math.PI * D * D / 4, V = Q / A, L = HP.pipeLen(p);
      const hf = Q > 0 ? 10.67 * L * Math.pow(Q, 1.852) / (Math.pow(DS.C, 1.852) * Math.pow(D, 4.87)) : 0;
      const k = Kof(p), hm = k.K * V * V / (2 * G) + k.hFix, dz = HP.zB(p) - HP.zA(p);
      const Pout = Pin - hf - hm - dz;
      const r = { p, uc: UC[p.id], Q: Q * 1000, D, V, L, hf, hm, K: k.K, items: k.items, dz, Pin, Pout, fix: served.get(p.id) || [] };
      rows.set(p.id, r);
      kids.get(p.id).forEach(kd => {
        const t = kd.t, Pt = t >= 1 ? Pout : Pin - (hf + hm) * t - (HP.zA(kd.q) - HP.zA(p));
        calc(kd.q, Pt);
      });
    };
    pipes.filter(p => !parent.has(p.id)).forEach(p => calc(p, sys === 'AC' ? DS.P0AC : DS.P0));
    // sugerencia de diámetro: el menor comercial con V ≤ velocidad recomendada
    pipes.forEach(p => { const r = rows.get(p.id); if (!r) return;
      r.dSug = HP.DIAMS.find(d => { const Di = HP.dOut(d) * DINT_P; return d >= 0.5 && (r.Q / 1000) / (Math.PI * Di * Di / 4) <= DS.vrec; }) || p.d; out.push(r); });
    out.sort((a, b) => P.pipes.indexOf(a.p) - P.pipes.indexOf(b.p));
    // aparato más desfavorable
    let worst = null; out.forEach(r => r.fix.forEach(f => { if (!worst || r.Pout < worst.P) worst = { f, P: r.Pout, r }; }));
    return { sys, rows: out, worst, sources: pipes.filter(p => !parent.has(p.id)).length };
  };

  // ---------- sanitaria: flujo parcial (Manning) con caudal de Hunter ----------
  HP.partialFlow = function (Q, D, S, n) { // Q m3/s → {yD, V, Qfull, ok}
    const full = (1 / n) * (Math.PI * D * D / 4) * Math.pow(D / 4, 2 / 3) * Math.sqrt(S);
    if (Q <= 0) return { yD: 0, V: 0, Qfull: full, ok: true };
    const qf = th => { const A = D * D / 8 * (th - Math.sin(th)), Pm = D * th / 2; return (1 / n) * A * Math.pow(A / Pm, 2 / 3) * Math.sqrt(S); };
    if (Q > qf(5.278)) return { yD: 1, V: Q / (Math.PI * D * D / 4), Qfull: full, ok: false };
    let lo = 1e-4, hi = 5.278; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; qf(m) < Q ? lo = m : hi = m; }
    const th = (lo + hi) / 2, A = D * D / 8 * (th - Math.sin(th));
    return { yD: (1 - Math.cos(th / 2)) / 2, V: Q / A, Qfull: full, ok: true };
  };
  HP.sanCalc = function () {
    const DS = HP.D(), UD = HP.computeUD();
    return HP.P.pipes.filter(p => HP.SYS[p.sys].gravity && !p.vert).map(p => {
      const ud = UD[p.id] || 0, Q = p.sys === 'SAN' ? HP.hunter(ud) : 0, D = HP.dInt(p), S = Math.max(1e-4, (p.slope || 0) / 100);
      const pf = HP.partialFlow(Q / 1000, D, S, DS.n);
      return { p, ud, Q, D, S, yD: pf.yD, V: pf.V, Qfull: pf.Qfull * 1000, ok: pf.ok };
    });
  };

  // ---------- revisión de diseño (se suma a HP.checks) ----------
  HP.designChecks = function () {
    const DS = HP.D(), out = [], tag = p => `${HP.SYS[p.sys].short}-${HP.P.pipes.indexOf(p) + 1}`;
    ['AF', 'AC', 'RCI', 'IMP'].forEach(sys => {
      const R = HP.supplyCalc(sys); if (!R) return;
      R.rows.forEach(r => {
        if (r.V > DS.vmax) out.push({ lvl: 'err', id: r.p.id, msg: `${tag(r.p)}: velocidad ${r.V.toFixed(2)} m/s > ${DS.vmax} m/s con ${r.Q.toFixed(2)} L/s. Usa Ø${HP.fmtD(r.dSug)}.` });
        else if (r.V > DS.vrec) out.push({ lvl: 'warn', id: r.p.id, msg: `${tag(r.p)}: velocidad ${r.V.toFixed(2)} m/s, mayor que la recomendada (${DS.vrec} m/s). Sugerido Ø${HP.fmtD(r.dSug)}.` });
        r.fix.forEach(f => { if (r.Pout < DS.Pmin) out.push({ lvl: 'err', id: f.id, msg: `${HP.FIX[f.type].name} (${(HP.lvById(f.lv) || {}).name}): presión residual ${r.Pout.toFixed(2)} m.c.a. < ${DS.Pmin} m.c.a. en ${HP.SYS[sys].short}. Aumenta diámetros o la presión de suministro (equipo de presión).` }); });
      });
    });
    HP.sanCalc().forEach(r => {
      if (r.p.sys !== 'SAN') return;
      if (!r.ok) out.push({ lvl: 'err', id: r.p.id, msg: `${tag(r.p)}: el caudal de diseño ${r.Q.toFixed(2)} L/s supera la capacidad del tubo (${r.Qfull.toFixed(2)} L/s). Aumenta Ø o pendiente.` });
      else if (r.yD > DS.yD) out.push({ lvl: 'warn', id: r.p.id, msg: `${tag(r.p)}: lámina y/D = ${(r.yD * 100).toFixed(0)} % > ${(DS.yD * 100).toFixed(0)} %. Deja espacio para ventilación.` });
    });
    return out;
  };
})(window.HP);
