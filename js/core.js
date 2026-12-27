/* Civil A3D — núcleo: modelo de datos, catálogos, geometría, historial y análisis */
window.HP = window.HP || {};
(function (HP) {
  'use strict';

  // ---------- Catálogos ----------
  HP.SYS = {
    SAN: { name: 'Sanitaria (residual)', short: 'AR',  color: '#8a5a2b', gravity: true,  d: 4,   slope: 2, z: -0.40, dash: '',      layer: 'RED_SANITARIA' },
    VEN: { name: 'Ventilación',          short: 'VEN', color: '#2f9e62', gravity: false, d: 2,   slope: 0, z: 0.00,  dash: '6 4',   layer: 'VENTILACION' },
    ALL: { name: 'Aguas lluvias',        short: 'ALL', color: '#6b52b8', gravity: true,  d: 3,   slope: 1, z: -0.40, dash: '10 3 2 3', layer: 'AGUAS_LLUVIAS' },
    AF:  { name: 'Agua fría',            short: 'AF',  color: '#1f7fd1', gravity: false, d: 0.5, slope: 0, z: -0.12, dash: '',      layer: 'AGUA_FRIA' },
    AC:  { name: 'Agua caliente',        short: 'AC',  color: '#d9473b', gravity: false, d: 0.5, slope: 0, z: -0.10, dash: '8 4',   layer: 'AGUA_CALIENTE' },
    RCI: { name: 'Red contra incendio',  short: 'RCI', color: '#a3122a', gravity: false, d: 2.5, slope: 0, z: 2.40,  dash: '14 4',  layer: 'RED_INCENDIO' },
    GAS: { name: 'Gas natural',          short: 'GAS', color: '#e0a800', gravity: false, d: 0.5, slope: 0, z: 0.30,  dash: '3 3',   layer: 'GAS_NATURAL' },
    IMP: { name: 'Impulsión / bombeo',   short: 'IMP', color: '#00897b', gravity: false, d: 1,   slope: 0, z: 0.40,  dash: '12 3 3 3', layer: 'IMPULSION' },
    GRI: { name: 'Aguas grises',         short: 'AG',  color: '#8d7a3a', gravity: true,  d: 2,   slope: 2, z: -0.35, dash: '',      layer: 'AGUAS_GRISES' },
    TQE: { name: 'Suministro tanque elevado', short: 'STE', color: '#0b7285', gravity: false, d: 0.75, slope: 0, z: 0.5, dash: '10 2', layer: 'SUMINISTRO_TANQUE' },
    RIE: { name: 'Riego agua tratada',   short: 'RIE', color: '#43a047', gravity: false, d: 0.75, slope: 0, z: -0.3, dash: '2 3', layer: 'RIEGO' }
  };
  HP.FONT = '"IBM Plex Sans", Inter, "Segoe UI", Roboto, system-ui, sans-serif';
  HP.sysColor = sys => (HP.P.sysColors && HP.P.sysColors[sys]) || HP.SYS[sys].color;
  HP.pipeColor = p => p.col || HP.sysColor(p.sys);
  HP.DIAMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 6, 8];
  const DLBL = { 0.5: '1/2"', 0.75: '3/4"', 1: '1"', 1.25: '1-1/4"', 1.5: '1-1/2"', 2: '2"', 2.5: '2-1/2"', 3: '3"', 4: '4"', 6: '6"', 8: '8"' };
  HP.fmtD = d => DLBL[d] || (d + '"');
  // diámetro exterior aproximado (m) para dibujo 3D
  // diámetro exterior real del tubo PVC (m) — el dibujo usa estas medidas a escala 1:1
  HP.OD = { 0.5: 21.3, 0.75: 26.7, 1: 33.4, 1.25: 42.2, 1.5: 48.3, 2: 60.3, 2.5: 73.0, 3: 88.9, 4: 114.3, 6: 168.3, 8: 219.1 };
  HP.dOut = d => (HP.OD[d] || d * 25.4 + 6) / 1000;

  // Capacidad orientativa de ramales horizontales (UD máximas) — referencia tipo NTC 1500 / IPC
  HP.UDCAP = { 1.5: 3, 2: 6, 2.5: 12, 3: 20, 4: 160, 6: 620, 8: 1400 };

  // ---------- Utilidades ----------
  let _id = Date.now() % 100000;
  HP.uid = p => (p || 'e') + (++_id).toString(36);
  HP.r2 = v => Math.round(v * 100) / 100;
  HP.r3 = v => Math.round(v * 1000) / 1000;
  HP.dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  HP.clone = o => JSON.parse(JSON.stringify(o));
  HP.esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // proyección de p sobre el segmento ab -> {t, d, x, y}
  HP.projSeg = function (p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
    let t = L2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const x = a.x + t * dx, y = a.y + t * dy;
    return { t, x, y, d: Math.hypot(p.x - x, p.y - y) };
  };

  // posición de la salida de un aparato en coordenadas globales
  HP.fixOutlet = function (f) {
    const T = HP.FIX[f.type]; const r = (f.rot || 0) * Math.PI / 180;
    const ox = T.out[0], oy = T.out[1];
    return { x: f.x + ox * Math.cos(r) - oy * Math.sin(r), y: f.y + ox * Math.sin(r) + oy * Math.cos(r) };
  };
  // escala propia: f.aw (ancho) y f.al (largo) en metros reemplazan las medidas del catálogo
  HP.fixScale = function (f) {
    const T = HP.FIX[f.type] || {};
    return [f.aw > 0 && T.w ? f.aw / T.w : 1, f.al > 0 && T.l ? f.al / T.l : 1];
  };
  HP.fixLocalToWorld = function (f, lx, ly) {
    const r = (f.rot || 0) * Math.PI / 180, sc = HP.fixScale(f);
    lx *= sc[0]; ly *= sc[1];
    return { x: f.x + lx * Math.cos(r) - ly * Math.sin(r), y: f.y + lx * Math.sin(r) + ly * Math.cos(r) };
  };

  // ---------- Proyecto ----------
  HP.newProject = function () {
    return {
      v: 2, name: 'Proyecto sin título', info: { cliente: '', direccion: '', disenador: '', matricula: '', plano: 'IHS-01' }, design: {}, levels: [{ id: 'L1', name: 'Piso 1', z: 0, h: 2.6 }], cur: 'L1', sysColors: {}, walls: [], openings: [], pipes: [], fixtures: [], floors: [], dims: [], texts: [],
      ref: { segs: [], texts: [], layers: [] }, bg: null, solids: [], groundZ: -0.12,
      settings: { snap: 0.01, ortho: true, osnap: true, grid: true, scale: 50 }, level: 0
    };
  };
  HP.P = HP.newProject();

  // ---------- niveles (pisos) ----------
  HP.lvById = id => HP.P.levels.find(l => l.id === id);
  HP.curLv = () => HP.lvById(HP.P.cur) || HP.P.levels[0];
  HP.lvZ = o => { const l = HP.lvById(o && o.lv); return l ? l.z : 0; };
  HP.zA = p => HP.lvZ(p) + p.za;
  HP.zB = p => HP.lvZ(p) + p.zb;
  HP.onCur = o => o.lv === HP.P.cur;
  HP.restack = function () { let z = HP.P.levels[0] ? HP.P.levels[0].z : 0; HP.P.levels.forEach(l => { l.z = HP.r3(z); z += l.h; }); };
  HP.pipeLen = p => Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y, p.zb - p.za);
  HP.pipeLenH = p => Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
  HP.isVert = p => HP.pipeLenH(p) < 0.005;

  // recalcula la cota final de una tubería por gravedad a partir de su pendiente
  HP.normPipe = function (p) {
    const S = HP.SYS[p.sys];
    if (HP.isVert(p)) { p.vert = true; return p; }
    p.vert = false;
    if (S.gravity) p.zb = HP.r3(p.za - HP.pipeLenH(p) * (p.slope || 0) / 100);
    else if (p.zb === undefined || p.zb === null) p.zb = p.za;
    return p;
  };

  // propaga cotas aguas abajo (redes por gravedad): la tubería que nace donde termina p arranca en p.zb
  HP.propagate = function (p, seen) {
    seen = seen || new Set(); if (seen.has(p.id)) return; seen.add(p.id);
    if (!HP.SYS[p.sys].gravity) return;
    HP.P.pipes.forEach(q => {
      if (q === p || q.sys !== p.sys || q.vert) return;
      if (HP.dist(q.a, p.b) < 0.03 && Math.abs(HP.zA(q) - HP.zB(p)) < 0.5 && HP.zA(q) > HP.zB(p) - 1e-4) { q.za = HP.r3(HP.zB(p) - HP.lvZ(q)); HP.normPipe(q); HP.propagate(q, seen); }
    });
  };

  HP.wallById = id => HP.P.walls.find(w => w.id === id);
  HP.findAny = function (kind, id) {
    const map = { wall: 'walls', pipe: 'pipes', fixture: 'fixtures', opening: 'openings', floor: 'floors', dim: 'dims', text: 'texts', solid: 'solids' };
    return (HP.P[map[kind]] || []).find(o => o.id === id);
  };
  HP.removeAny = function (kind, id) {
    const map = { wall: 'walls', pipe: 'pipes', fixture: 'fixtures', opening: 'openings', floor: 'floors', dim: 'dims', text: 'texts', solid: 'solids' };
    const arr = HP.P[map[kind]]; if (!arr) return;
    const i = arr.findIndex(o => o.id === id); if (i >= 0) arr.splice(i, 1);
    if (kind === 'wall') HP.P.openings = HP.P.openings.filter(o => o.wall !== id);
  };

  // ---------- Historial (deshacer / rehacer) + autoguardado ----------
  const undo = [], redo = [];
  let last = null;
  // vista filtrada al piso activo (para dibujar, seleccionar y capturar puntos)
  HP.vis = function () {
    const P = HP.P, c = P.cur, f = a => a.filter(o => o.lv === c);
    return { walls: f(P.walls), openings: f(P.openings), pipes: f(P.pipes), fixtures: f(P.fixtures), floors: f(P.floors), dims: f(P.dims), texts: f(P.texts), solids: f(P.solids || []), ref: P.ref, bg: P.bg, settings: P.settings };
  };
  HP.commit = function () {
    ['walls', 'openings', 'pipes', 'fixtures', 'floors', 'dims', 'texts', 'solids'].forEach(k => (HP.P[k] || []).forEach(o => { if (!o.lv) o.lv = HP.P.cur; }));
    const s = JSON.stringify(HP.P);
    if (s === last) return;
    if (last !== null) { undo.push(last); if (undo.length > 100) undo.shift(); }
    redo.length = 0; last = s;
    try { localStorage.setItem('civila3d.v3.autosave', s); } catch (e) { /* sin almacenamiento */ }
    HP.emit('change');
  };
  HP.resetHistory = function () { undo.length = 0; redo.length = 0; last = JSON.stringify(HP.P); try { localStorage.setItem('civila3d.v3.autosave', last); } catch (e) {} };
  HP.undo = function () { if (!undo.length) return; redo.push(last); last = undo.pop(); HP.P = JSON.parse(last); HP.emit('load'); };
  HP.redo = function () { if (!redo.length) return; undo.push(last); last = redo.pop(); HP.P = JSON.parse(last); HP.emit('load'); };
  HP.loadProject = function (obj) {
    const base = HP.newProject();
    HP.P = Object.assign(base, obj);
    HP.P.ref = Object.assign({ segs: [], texts: [], layers: [] }, obj.ref || {});
    HP.P.settings = Object.assign(base.settings, obj.settings || {});
    if (!Array.isArray(HP.P.levels) || !HP.P.levels.length) HP.P.levels = base.levels;
    if (!HP.lvById(HP.P.cur)) HP.P.cur = HP.P.levels[0].id;
    HP.P.sysColors = HP.P.sysColors || {}; HP.P.info = Object.assign(base.info, obj.info || {}); HP.P.design = obj.design || {};
    const l0 = HP.P.levels[0].id;
    ['walls', 'openings', 'pipes', 'fixtures', 'floors', 'dims', 'texts', 'solids'].forEach(k => (HP.P[k] = HP.P[k] || []).forEach(o => { if (!o.lv || !HP.lvById(o.lv)) o.lv = l0; }));
    if (HP.P.groundZ === undefined) HP.P.groundZ = -0.12;
    HP.P.fixtures = HP.P.fixtures.filter(f => HP.FIX[f.type]);
    HP.P.pipes.forEach(HP.normPipe);
    HP.resetHistory(); HP.emit('load');
  };

  // ---------- Eventos ----------
  const L = {};
  HP.on = (ev, fn) => (L[ev] = L[ev] || []).push(fn);
  HP.emit = (ev, d) => (L[ev] || []).forEach(fn => fn(d));

  // ---------- Geometría de muros ----------
  // extensión en los extremos que tocan otro muro (para cerrar esquinas)
  HP.wallExt = function (w) {
    const touch = p => HP.P.walls.some(o => o !== w && (HP.dist(o.a, p) < 0.02 || HP.dist(o.b, p) < 0.02));
    return { ea: touch(w.a) ? w.t / 2 : 0, eb: touch(w.b) ? w.t / 2 : 0 };
  };
  // tramos del muro separados por vanos: [{s0,s1,z0,z1,kind}] en coordenadas a lo largo del eje
  HP.wallPieces = function (w) {
    const L = HP.dist(w.a, w.b); const { ea, eb } = HP.wallExt(w);
    const ops = HP.P.openings.filter(o => o.wall === w.id)
      .map(o => ({ o, s0: Math.max(0, o.at - o.w / 2), s1: Math.min(L, o.at + o.w / 2) }))
      .sort((p, q) => p.s0 - q.s0);
    const out = []; let s = -ea;
    ops.forEach(({ o, s0, s1 }) => {
      if (s0 > s + 1e-4) out.push({ s0: s, s1: s0, z0: 0, z1: w.h, kind: 'solid' });
      const sill = o.type === 'window' ? (o.sill || 0) : 0, top = Math.min(w.h, sill + o.h);
      if (sill > 0) out.push({ s0, s1, z0: 0, z1: sill, kind: 'sill' });
      if (top < w.h - 1e-4) out.push({ s0, s1, z0: top, z1: w.h, kind: 'lintel' });
      s = Math.max(s, s1);
    });
    if (L + eb > s + 1e-4) out.push({ s0: s, s1: L + eb, z0: 0, z1: w.h, kind: 'solid' });
    return out;
  };

  // ---------- Análisis hidráulico ----------
  const TOL = 0.04;
  // unidades de descarga acumuladas por tubería (redes por gravedad)
  HP.computeUD = function () {
    const P = HP.P, memo = {}, busy = new Set();
    const ud = p => {
      if (memo[p.id] !== undefined) return memo[p.id];
      if (busy.has(p.id)) return 0; busy.add(p.id);
      let s = 0; const fx = [];
      P.fixtures.forEach(f => {
        if (!HP.FIX[f.type].ud) return;
        const o = HP.fixOutlet(f);
        if (f.lv !== p.lv) return;
        if (HP.dist(o, p.a) < 0.12 || (!p.vert && HP.projSeg(o, p.a, p.b).d < 0.06)) { s += HP.FIX[f.type].ud; fx.push(f); }
      });
      P.pipes.forEach(q => {
        if (q === p || q.sys !== p.sys) return;
        const endsAtStart = HP.dist(q.b, p.a) < TOL && Math.abs(HP.zB(q) - HP.zA(p)) < (p.vert || q.vert ? 0.6 : 0.5);
        let joinsSide = false;
        if (!p.vert && !endsAtStart && HP.dist(q.b, p.b) > TOL) {
          const pr = HP.projSeg(q.b, p.a, p.b); joinsSide = pr.d < TOL && pr.t > 0.001 && pr.t < 0.999 && Math.abs(HP.zB(q) - (HP.zA(p) + (HP.zB(p) - HP.zA(p)) * pr.t)) < 0.5;
        }
        // bajante que descarga en el inicio de p
        if (endsAtStart || joinsSide) s += ud(q);
      });
      busy.delete(p.id); memo[p.id] = s; return s;
    };
    const res = {};
    P.pipes.forEach(p => { if (HP.SYS[p.sys].gravity || p.sys === 'VEN') res[p.id] = ud(p); });
    return res;
  };

  // verificación orientativa
  // hidráulica a tubo lleno (Manning, PVC n = 0.009). Diámetro interno ≈ 94 % del exterior
  HP.hyd = function (p) {
    const n = HP.D ? HP.D().n : 0.009, D = HP.dOut(p.d) * 0.94, S = Math.max(0, (p.slope || 0) / 100), A = Math.PI * D * D / 4, R = D / 4;
    const V = S > 0 ? (1 / n) * Math.pow(R, 2 / 3) * Math.sqrt(S) : 0;
    return { D, A, V, Q: V * A * 1000 };
  };
  HP.checks = function () {
    const P = HP.P, UD = HP.computeUD(), out = [];
    const tagOf = p => { const i = P.pipes.indexOf(p); return `${HP.SYS[p.sys].short}-${i + 1}${P.levels.length > 1 ? ' · ' + ((HP.lvById(p.lv) || {}).name || '') : ''}`; };
    P.pipes.forEach(p => {
      const S = HP.SYS[p.sys]; if (!S.gravity || p.vert) return;
      const tag = tagOf(p), od = HP.dOut(p.d), h = HP.hyd(p);
      if (HP.zB(p) > HP.zA(p) + 0.002) out.push({ lvl: 'err', id: p.id, msg: `${tag}: contrapendiente, la batea final queda más alta que la inicial. Invierte el sentido o corrige las cotas.` });
      if (p.za > -od - 0.02 && p.lv === P.levels[0].id) out.push({ lvl: 'warn', id: p.id, msg: `${tag}: batea a ${p.za.toFixed(2)} m; el tubo de ${(od * 1000).toFixed(0)} mm no queda embebido bajo el piso. Baja la cota a ≤ ${(-od - 0.05).toFixed(2)} m.` });
      if (h.V > 0 && h.V < (HP.D ? HP.D().vminSan : 0.6)) out.push({ lvl: 'warn', id: p.id, msg: `${tag}: velocidad a tubo lleno ${h.V.toFixed(2)} m/s < ${HP.D ? HP.D().vminSan : 0.6} m/s (autolimpieza). Aumenta la pendiente.` });
      if (h.V > 5) out.push({ lvl: 'warn', id: p.id, msg: `${tag}: velocidad a tubo lleno ${h.V.toFixed(2)} m/s, muy alta para PVC.` });
      P.pipes.forEach(q => { // tramo aguas abajo
        if (q === p || q.sys !== p.sys || HP.dist(q.a, p.b) > TOL || Math.abs(HP.zA(q) - HP.zB(p)) > 0.6) return;
        if (q.d < p.d) out.push({ lvl: 'err', id: q.id, msg: `${tagOf(q)}: el diámetro se reduce en el sentido del flujo (${HP.fmtD(p.d)} → ${HP.fmtD(q.d)}). En desagües nunca se reduce aguas abajo.` });
        if (HP.zA(q) > HP.zB(p) + 0.005) out.push({ lvl: 'err', id: q.id, msg: `${tagOf(q)}: arranca ${((HP.zA(q) - HP.zB(p)) * 100).toFixed(1)} cm más alto que la llegada de ${tag}; el agua no puede subir. Usa “Propagar cotas”.` });
      });
      P.pipes.forEach(q => { // ramal que entra de lado
        if (q === p || q.sys !== p.sys || q.vert) return;
        const pr = HP.projSeg(q.b, p.a, p.b); if (pr.d > TOL || pr.t < 0.02 || pr.t > 0.98) return;
        const zm = HP.zA(p) + (HP.zB(p) - HP.zA(p)) * pr.t; if (Math.abs(HP.zB(q) - zm) > 0.6) return;
        if (HP.zB(q) < zm - 0.005) out.push({ lvl: 'err', id: q.id, msg: `${tagOf(q)}: llega ${((zm - HP.zB(q)) * 100).toFixed(1)} cm por debajo de la batea de ${tag}. El ramal debe empatar por encima del colector.` });
        if (q.d > p.d) out.push({ lvl: 'err', id: q.id, msg: `${tagOf(q)}: un ramal de Ø${HP.fmtD(q.d)} no puede descargar en un colector de Ø${HP.fmtD(p.d)}.` });
      });
    });
    P.fixtures.filter(f => f.type === 'inodoro').forEach(f => {
      const o = HP.fixOutlet(f), z0 = HP.lvZ(f);
      const near = P.pipes.some(q => q.sys === 'VEN' && q.vert && HP.dist(q.a, o) < 2.5 && Math.min(HP.zA(q), HP.zB(q)) <= z0 + 0.1 && Math.max(HP.zA(q), HP.zB(q)) >= z0);
      if (!near && P.pipes.some(q => q.sys === 'VEN')) out.push({ lvl: 'warn', id: f.id, msg: `Sanitario (${(HP.lvById(f.lv) || {}).name}): no hay ventilación a menos de 2.5 m de su desagüe.` });
    });
    P.pipes.forEach((p, i) => {
      const S = HP.SYS[p.sys], tag = `${S.short}-${i + 1}${HP.P.levels.length > 1 ? ' · ' + ((HP.lvById(p.lv) || {}).name || '') : ''}`;
      if (S.gravity && !p.vert) {
        const minS = p.d <= 3 ? 2 : 1;
        if ((p.slope || 0) < minS) out.push({ lvl: 'warn', id: p.id, msg: `${tag}: pendiente ${p.slope}% menor que la mínima sugerida (${minS}%) para Ø${HP.fmtD(p.d)}.` });
        if (p.slope > 10) out.push({ lvl: 'warn', id: p.id, msg: `${tag}: pendiente ${p.slope}% muy alta; revisa velocidad y autolimpieza.` });
      }
      if (p.sys === 'SAN') {
        const u = UD[p.id] || 0, cap = HP.UDCAP[p.d];
        if (cap !== undefined && u > cap) out.push({ lvl: 'err', id: p.id, msg: `${tag}: recibe ${u} UD y Ø${HP.fmtD(p.d)} admite ~${cap} UD. Aumenta el diámetro.` });
        if (cap === undefined && u > 0) out.push({ lvl: 'warn', id: p.id, msg: `${tag}: Ø${HP.fmtD(p.d)} no es usual para desagües.` });
      }
    });
    P.fixtures.forEach(f => {
      const T = HP.FIX[f.type]; if (!T.ud) return;
      const o = HP.fixOutlet(f);
      const p = P.pipes.find(q => q.sys === 'SAN' && q.lv === f.lv && (HP.dist(o, q.a) < 0.12 || HP.projSeg(o, q.a, q.b).d < 0.06));
      if (!p) out.push({ lvl: 'warn', id: f.id, msg: `${T.name} sin conexión a la red sanitaria (dibuja la tubería desde su salida).` });
      else if (p.d < T.dmin) out.push({ lvl: 'err', id: f.id, msg: `${T.name}: conectado con Ø${HP.fmtD(p.d)}; mínimo sugerido Ø${HP.fmtD(T.dmin)}.` });
    });
    if (HP.designChecks) out.push(...HP.designChecks());
    if (P.fixtures.some(f => f.type === 'inodoro') && !P.pipes.some(p => p.sys === 'VEN'))
      out.push({ lvl: 'warn', msg: 'Hay sanitarios pero ninguna tubería de ventilación.' });
    return { UD, list: out };
  };

  // nodos de accesorios: codos, tees/yees, reducciones, extremos (con posición, para dibujarlos)
  HP.fitNodes = function () {
    const P = HP.P, nodes = [], out = [];
    const key = (pt, z) => nodes.find(n => Math.hypot(n.x - pt.x, n.y - pt.y) < TOL && Math.abs(n.z - z) < 0.35);
    P.pipes.forEach(p => {
      [['a', HP.zA(p), 'b', HP.zB(p)], ['b', HP.zB(p), 'a', HP.zA(p)]].forEach(([e, z, o, zo]) => {
        const pt = p[e]; let n = key(pt, z);
        if (!n) { n = { x: pt.x, y: pt.y, z, list: [] }; nodes.push(n); }
        const v = [p[o].x - pt.x, p[o].y - pt.y, zo - z], L = Math.hypot(...v) || 1;
        n.list.push({ p, v: v.map(c => c / L), d: p.d, end: e });
      });
    });
    nodes.forEach(n => {
      const bySys = {};
      n.list.forEach(it => (bySys[it.p.sys] = bySys[it.p.sys] || []).push(it));
      Object.entries(bySys).forEach(([sys, l]) => {
        const dmax = Math.max(...l.map(i => i.p.d)), base = { x: n.x, y: n.y, z: n.z, sys, d: dmax, dirs: l.map(i => ({ v: i.v, d: i.d, pid: i.p.id, end: i.end })) };
        if (l.length === 1) { out.push(Object.assign(base, { name: 'Extremo', kind: 'end' })); return; }
        if (l.length === 2) {
          const c = l[0].v[0] * l[1].v[0] + l[0].v[1] * l[1].v[1] + l[0].v[2] * l[1].v[2];
          const dev = 180 - Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
          if (dev < 6) out.push(Object.assign(base, l[0].p.d !== l[1].p.d ? { name: 'Reducción', kind: 'red' } : { name: 'Unión', kind: 'union' }));
          else if (dev <= 30) out.push(Object.assign(base, { name: 'Codo 22.5°', kind: 'elbow' }));
          else if (dev <= 60) out.push(Object.assign(base, { name: 'Codo 45°', kind: 'elbow' }));
          else out.push(Object.assign(base, { name: 'Codo 90°', kind: 'elbow' }));
        } else out.push(Object.assign(base, { name: HP.SYS[sys].gravity ? 'Yee' : 'Tee', kind: 'tee' }));
      });
    });
    // empalmes a mitad de tubería
    P.pipes.forEach(p => {
      if (p.vert) return;
      const L = HP.pipeLen(p), u = [(p.b.x - p.a.x) / L, (p.b.y - p.a.y) / L, (p.zb - p.za) / L];
      P.pipes.forEach(q => {
        if (q === p || q.sys !== p.sys) return;
        [['a', HP.zA(q), 'b', HP.zB(q)], ['b', HP.zB(q), 'a', HP.zA(q)]].forEach(([e, ze, o, zo]) => {
          const pr = HP.projSeg(q[e], p.a, p.b);
          const z = HP.zA(p) + (HP.zB(p) - HP.zA(p)) * pr.t;
          if (pr.d < TOL && pr.t > 0.02 && pr.t < 0.98 && Math.abs(ze - z) < 0.6) { const v = [q[o].x - pr.x, q[o].y - pr.y, zo - z], Lv = Math.hypot(...v) || 1;
            out.push({ x: pr.x, y: pr.y, z, sys: p.sys, d: p.d, name: HP.SYS[p.sys].gravity ? 'Yee' : 'Tee', kind: 'tee',
              dirs: [{ v: u, d: p.d }, { v: u.map(c => -c), d: p.d }, { v: v.map(c => c / Lv), d: q.d }], mid: true, qz: ze });
          }
        });
      });
    });
    // quitar extremos que en realidad empalman a mitad de otra tubería
    return out.filter(n => n.kind !== 'end' || !out.some(m => m.mid && Math.hypot(m.x - n.x, m.y - n.y) < TOL && m.sys === n.sys));
  };
  HP.fittings = function () {
    const items = {};
    HP.fitNodes().forEach(n => {
      if (n.kind === 'end' || n.kind === 'union') return;
      const k = `${n.sys}|${n.name}|${n.d}`; items[k] = items[k] || { sys: n.sys, name: n.name, d: n.d, n: 0 }; items[k].n++;
    });
    // uniones cada 6 m (longitud comercial del tubo)
    HP.P.pipes.forEach(p => { const u = Math.floor(HP.pipeLen(p) / 6 - 1e-6); if (u > 0) { const k = `${p.sys}|Unión|${p.d}`; items[k] = items[k] || { sys: p.sys, name: 'Unión', d: p.d, n: 0 }; items[k].n += u; } });
    return Object.values(items).sort((a, b) => a.sys.localeCompare(b.sys) || a.name.localeCompare(b.name) || a.d - b.d);
  };

  // cantidades de obra
  HP.quantities = function () {
    const P = HP.P, q = { walls: { len: 0, area: 0 }, pipes: {}, fixtures: {}, floors: {} };
    P.walls.forEach(w => {
      const L = HP.dist(w.a, w.b); q.walls.len += L;
      const op = P.openings.filter(o => o.wall === w.id).reduce((s, o) => s + o.w * Math.min(o.h, w.h), 0);
      q.walls.area += L * w.h - op;
    });
    P.pipes.forEach(p => {
      const k = p.sys + '|' + p.d; q.pipes[k] = q.pipes[k] || { sys: p.sys, d: p.d, len: 0 };
      q.pipes[k].len += HP.pipeLen(p);
    });
    P.fixtures.forEach(f => q.fixtures[f.type] = (q.fixtures[f.type] || 0) + 1);
    P.floors.forEach(f => { const a = HP.floorCells(f, HP.stairHoles(P, f.lv)).reduce((t, c) => t + (c.x1 - c.x0) * (c.y1 - c.y0), 0); q.floors[f.mat] = (q.floors[f.mat] || 0) + a; });
    return q;
  };

  // acotado automático del piso activo: cadena de ejes de muros y cota total (abajo y a la derecha)
  HP.autoDims = function () {
    const P = HP.P, c = P.cur, ws = P.walls.filter(w => w.lv === c); if (!ws.length) return 0;
    P.dims = P.dims.filter(d => !(d.auto && d.lv === c));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ws.forEach(w => [w.a, w.b].forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }));
    const uniq = a => a.sort((p, q) => p - q).filter((v, i, s) => !i || v - s[i - 1] > 0.25);
    const xs = uniq(ws.flatMap(w => [w.a.x, w.b.x]).filter(x => x >= x0 - 1e-6 && x <= x1 + 1e-6));
    const ys = uniq(ws.flatMap(w => [w.a.y, w.b.y]).filter(y => y >= y0 - 1e-6 && y <= y1 + 1e-6));
    let n = 0; const add = (a, b, off) => { P.dims.push({ id: HP.uid('d'), lv: c, a, b, off, auto: true }); n++; };
    for (let i = 0; i + 1 < xs.length; i++) add({ x: xs[i], y: y0 }, { x: xs[i + 1], y: y0 }, -0.9);
    add({ x: x0, y: y0 }, { x: x1, y: y0 }, -1.5);
    for (let i = 0; i + 1 < ys.length; i++) add({ x: x1, y: ys[i] }, { x: x1, y: ys[i + 1] }, -0.9);
    add({ x: x1, y: y0 }, { x: x1, y: y1 }, -1.5);
    HP.commit(); return n;
  };

  // sólidos importados (estructuras, tanques, cerramientos…): puntos de su geometría
  HP.solidHidden = so => !!(HP.solidOff && HP.solidOff[so.layer || 'SÓLIDOS']);
  HP.solidPts = s => s.kind === 'cyl' ? [s.a, s.b] : (s.faces || []).flatMap(f => f.loops[0]);

  // extensión del proyecto
  HP.bounds = function (inclRef, lvId) {
    const P = lvId ? Object.assign({}, HP.P, HP.vis()) : HP.P; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const ad = p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); };
    P.walls.forEach(w => { ad(w.a); ad(w.b); });
    P.pipes.forEach(p => { ad(p.a); ad(p.b); });
    P.fixtures.forEach(f => ad(f));
    P.floors.forEach(f => { ad({ x: f.x1, y: f.y1 }); ad({ x: f.x2, y: f.y2 }); });
    (P.solids || []).forEach(s => HP.solidPts(s).forEach(q => ad({ x: q[0], y: q[1] })));
    if (inclRef !== false) P.ref.segs.forEach(s => { ad({ x: s[0], y: s[1] }); ad({ x: s[2], y: s[3] }); });
    if (P.bg) { ad({ x: P.bg.x, y: P.bg.y }); ad({ x: P.bg.x + P.bg.w, y: P.bg.y + P.bg.h }); }
    if (!isFinite(x0)) return { x0: -1, y0: -1, x1: 10, y1: 8 };
    return { x0, y0, x1, y1 };
  };
})(window.HP);
