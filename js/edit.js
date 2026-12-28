// Edición en conjunto: selección múltiple, mover, copiar/pegar y borrar (estilo AutoCAD)
(function (HP) {
  'use strict';

  const ARR = { wall: 'walls', pipe: 'pipes', fixture: 'fixtures', floor: 'floors', dim: 'dims', text: 'texts', solid: 'solids', opening: 'openings' };
  const PFX = { wall: 'w', pipe: 'p', fixture: 'f', floor: 'f', dim: 'd', text: 't', solid: 's', opening: 'o' };

  // desplaza un elemento (dx, dy en metros); las aberturas siguen a su muro
  HP.moveRef = function (ref, dx, dy) {
    const o = HP.findAny(ref.kind, ref.id); if (!o) return;
    if (ref.kind === 'opening') return;
    if (ref.kind === 'floor') { o.x1 += dx; o.x2 += dx; o.y1 += dy; o.y2 += dy; return; }
    if (ref.kind === 'solid') {
      if (o.kind === 'cyl') { const seen = new Set(); [o.a, o.b].forEach(q => { if (q && !seen.has(q)) { seen.add(q); q[0] += dx; q[1] += dy; } }); return; }
      (o.faces || []).forEach(f => (f.loops || []).forEach(L => L.forEach(q => { q[0] += dx; q[1] += dy; })));
      return;
    }
    if (o.a) { o.a.x += dx; o.a.y += dy; if (o.b && o.b !== o.a) { o.b.x += dx; o.b.y += dy; } return; }
    if (o.x !== undefined) { o.x += dx; o.y += dy; }
  };

  // ----- puertas y ventanas: espacio libre a cada lado (hasta la cara del muro vecino) -----
  HP.opGaps = function (o) {
    const w = HP.wallById(o.wall); if (!w) return null;
    const L = HP.dist(w.a, w.b), ex = HP.wallExt(w), dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, hor = Math.abs(dx) >= Math.abs(dy);
    const inv = hor ? dx < 0 : dy < 0; // inv: el inicio del muro está a la derecha o arriba
    const s = o.at - o.w / 2 - ex.ea, e = L - o.at - o.w / 2 - ex.eb;
    return { w, L, ea: ex.ea, eb: ex.eb, inv, nombres: hor ? ['izquierda', 'derecha'] : ['abajo', 'arriba'], lados: inv ? [e, s] : [s, e] };
  };
  HP.opClash = (o, wall, at, wd) => HP.P.openings.some(q => q !== o && q.wall === wall && Math.abs(q.at - at) < (q.w + wd) / 2 - 0.01);
  // ubica el vano en un muro, sin salirse ni montarse sobre otro
  HP.opPlace = function (o, w, at) {
    const L = HP.dist(w.a, w.b), wd = Math.min(o.w, L - 0.05); at = HP.r3(Math.max(wd / 2, Math.min(L - wd / 2, at)));
    if (HP.opClash(o, w.id, at, wd)) return false;
    o.wall = w.id; o.lv = w.lv; o.w = wd; o.at = at; return true;
  };
  // lado: 0 = izquierda/abajo, 1 = derecha/arriba
  HP.opSetGap = function (o, lado, v) {
    const g = HP.opGaps(o); if (!g || !(v >= 0)) return false;
    const desdeInicio = (lado === 0) !== g.inv;
    return HP.opPlace(o, g.w, desdeInicio ? g.ea + v + o.w / 2 : g.L - g.eb - v - o.w / 2);
  };
  HP.opCenter = o => { const g = HP.opGaps(o); return !!g && HP.opPlace(o, g.w, (g.ea + g.L - g.eb) / 2); };

  // gira 90° un elemento alrededor de (cx, cy); devuelve false si ese tipo no se puede girar
  HP.rotateRef = function (ref, cx, cy) {
    const o = HP.findAny(ref.kind, ref.id); if (!o) return false;
    const R = p => ({ x: cx - (p.y - cy), y: cy + (p.x - cx) });
    if (ref.kind === 'solid') { HP.rotateSolid(o, 90, cx, cy); return true; }
    if (ref.kind === 'fixture') { const q = R({ x: o.x, y: o.y }); o.x = q.x; o.y = q.y; o.rot = ((o.rot || 0) + 90) % 360; return true; }
    if (ref.kind === 'text') { const q = R({ x: o.x, y: o.y }); o.x = q.x; o.y = q.y; return true; }
    if (ref.kind === 'wall' || ref.kind === 'dim') {
      const a = R(o.a), b = o.b === o.a ? a : R(o.b); o.a.x = a.x; o.a.y = a.y;
      if (o.b !== o.a) { o.b.x = b.x; o.b.y = b.y; }
      return true;
    }
    return false; // recintos y pisos no se giran; las aberturas siguen a su muro
  };

  // caja envolvente de un elemento en metros (x0, y0, x1, y1)
  HP.refBox = function (ref) {
    const o = HP.findAny(ref.kind, ref.id); if (!o) return null;
    let pts = [];
    if (ref.kind === 'wall') { const t = (o.t || 0.15) / 2; pts = [[o.a.x - t, o.a.y - t], [o.a.x + t, o.a.y + t], [o.b.x - t, o.b.y - t], [o.b.x + t, o.b.y + t]]; }
    else if (ref.kind === 'floor') pts = [[o.x1, o.y1], [o.x2, o.y2]];
    else if (ref.kind === 'solid') { const r = o.r || 0; pts = HP.solidPts(o).map(q => [q[0] - r, q[1] - r]).concat(HP.solidPts(o).map(q => [q[0] + r, q[1] + r])); }
    else if (ref.kind === 'fixture') { const T = HP.FIX[o.type] || {}, h = Math.max(T.w || 0.5, T.l || 0.5) / 2; pts = [[o.x - h, o.y - h], [o.x + h, o.y + h]]; }
    else if (ref.kind === 'opening') {
      const wl = HP.wallById(o.wall); if (!wl) return null;
      const L = HP.dist(wl.a, wl.b) || 1, u = { x: (wl.b.x - wl.a.x) / L, y: (wl.b.y - wl.a.y) / L }, c = { x: wl.a.x + u.x * o.at, y: wl.a.y + u.y * o.at }, hw = (o.w || 0.9) / 2 + 0.05;
      pts = [[c.x - hw, c.y - hw], [c.x + hw, c.y + hw]];
    }
    else if (o.a) pts = [[o.a.x, o.a.y], [o.b.x, o.b.y]];
    else if (o.x !== undefined) pts = [[o.x - 0.25, o.y - 0.25], [o.x + 0.25, o.y + 0.25]];
    if (!pts.length) return null;
    return { x0: Math.min(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])), x1: Math.max(...pts.map(p => p[0])), y1: Math.max(...pts.map(p => p[1])) };
  };

  // elementos dentro (ventana: todo dentro) o que tocan (cruce) el rectángulo
  HP.refsInBox = function (x0, y0, x1, y1, crossing) {
    const minx = Math.min(x0, x1), maxx = Math.max(x0, x1), miny = Math.min(y0, y1), maxy = Math.max(y0, y1);
    const P = HP.vis(), out = [];
    const kinds = ['wall', 'pipe', 'fixture', 'floor', 'dim', 'text', 'solid'];
    kinds.forEach(kind => (P[ARR[kind]] || []).forEach(o => {
      const ref = { kind, id: o.id };
      if (HP.isLocked(kind, o.id)) return;
      const b = HP.refBox(ref); if (!b) return;
      const hit = crossing ? (b.x0 <= maxx && b.x1 >= minx && b.y0 <= maxy && b.y1 >= miny)
        : (b.x0 >= minx && b.x1 <= maxx && b.y0 >= miny && b.y1 <= maxy);
      if (hit) out.push(ref);
    }));
    return out;
  };

  // centro del conjunto (para pegar relativo a un punto)
  HP.refsCenter = function (refs) {
    const bs = refs.map(HP.refBox).filter(Boolean); if (!bs.length) return null;
    return { x: (Math.min(...bs.map(b => b.x0)) + Math.max(...bs.map(b => b.x1))) / 2, y: (Math.min(...bs.map(b => b.y0)) + Math.max(...bs.map(b => b.y1))) / 2 };
  };

  // portapapeles de elementos: se guardan copias y, con los muros, sus aberturas
  HP.clip = null;
  HP.copyRefs = function (refs) {
    const walls = new Set(refs.filter(r => r.kind === 'wall').map(r => r.id));
    const all = refs.filter(r => r.kind !== 'opening').concat(HP.P.openings.filter(op => walls.has(op.wall)).map(op => ({ kind: 'opening', id: op.id })));
    HP.clip = all.map(r => { const o = HP.findAny(r.kind, r.id); return o ? { kind: r.kind, obj: HP.clone(o) } : null; }).filter(Boolean);
    return HP.clip.length;
  };

  // inserta copias del portapapeles desplazadas (dx, dy); devuelve las nuevas referencias
  HP.pasteClip = function (dx, dy) {
    if (!HP.clip || !HP.clip.length) return [];
    const P = HP.P, map = {}, out = [];
    HP.clip.filter(c => c.kind !== 'opening').forEach(c => {
      const o = HP.clone(c.obj), id = HP.uid(PFX[c.kind] || 'e');
      map[c.obj.id] = id; o.id = id; o.lv = P.cur; // las copias caen en el nivel activo
      P[ARR[c.kind]] = P[ARR[c.kind]] || []; P[ARR[c.kind]].push(o);
      out.push({ kind: c.kind, id });
    });
    HP.clip.filter(c => c.kind === 'opening').forEach(c => {
      const o = HP.clone(c.obj), id = HP.uid('o');
      if (!map[c.obj.wall]) return;
      o.id = id; o.wall = map[c.obj.wall]; P.openings.push(o); out.push({ kind: 'opening', id });
    });
    out.forEach(r => HP.moveRef(r, dx, dy));
    return out;
  };

  // borra elementos y las aberturas de los muros borrados
  HP.deleteRefs = function (refs) {
    const walls = new Set(refs.filter(r => r.kind === 'wall').map(r => r.id));
    refs.forEach(r => HP.removeAny(r.kind, r.id));
    if (walls.size) HP.P.openings = HP.P.openings.filter(op => !walls.has(op.wall));
    return refs.length;
  };
})(window.HP);
