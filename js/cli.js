/* Civil A3D — línea de comandos estilo AutoCAD: comandos, distancia directa, coordenadas y ayuda paso a paso. */
(function (HP) {
  'use strict';
  const $ = s => document.querySelector(s), { plan, setTool } = HP.ui;
  const inp = $('#cmdXY'), msg = $('#cliMsg'), sug = $('#cliSug'), dirs = $('#cliDir');
  const act = a => () => { const b = document.querySelector(`#ribbon [data-act="${a}"]`); if (b) b.click(); };
  const tool = t => () => {
    setTool(t);
    // por comando no se abre el cuadro de opciones: se dibuja de una con lo último elegido
    const ok = $('#modal:not([hidden]) [data-dlg="ok"]'); if (ok) ok.click();
  };
  // [nombre, atajos, acción]
  const CMDS = [['muro', 'mu w l linea', tool('wall')], ['recinto', 'rec', tool('room')], ['puerta', 'pu d', tool('door')], ['ventana', 've n', tool('window')], ['reja', 're', tool('reja')], ['piso', 'pi f', tool('floor')],
    ['tuberia', 'tu p', tool('pipe')], ['bajante', 'baj b', tool('riser')], ['aparato', 'ap a', tool('fixture')], ['mueble', 'mob', tool('furniture')], ['columna', 'col', tool('column')], ['escalera', 'esc', tool('stair')],
    ['mover', 'm', tool('move')], ['copiar', 'co', () => plan.copyGroup()], ['pegar', 'pg', tool('paste')], ['borrar', 'e del supr', () => plan.deleteGroup()], ['girar', 'ro gi', act('rotate')],
    ['acotar', 'cota ac c', tool('dim')], ['texto', 't', tool('text')], ['escalar', 'sc es', tool('calib')], ['escalarimagen', 'ei', () => { setTool('calib'); plan.soloImg = true; }],
    ['seleccionar', 'v sel', tool('select')], ['todo', 'sa', () => plan.selectAll()], ['mano', 'pan h', tool('pan')], ['ajustar', 'z zoom', () => plan.fit()], ['deshacer', 'u', () => HP.undo()], ['rehacer', 'y', () => HP.redo()]];
  const find = s => CMDS.find(c => c[0] === s || c[1].split(' ').includes(s));
  const DRAW = { wall: 'Muro', room: 'Recinto', floor: 'Piso', pipe: 'Tubería', reja: 'Reja', dim: 'Cota' };
  let lastCmd = null, lastDir = null;

  const base = () => plan.chain ? plan.chain.last : plan.tool === 'move' && plan.mv ? plan.mv.base : null;
  const selWall = () => plan.tool === 'select' && plan.sel && plan.sel.kind === 'wall' ? HP.findAny('wall', plan.sel.id) : null;
  // dirección: la del cursor respecto al último punto (con Orto, a pasos de 45°)
  function cursorDir(b) {
    const h = plan.hover; if (!h || Math.hypot(h.x - b.x, h.y - b.y) < 0.03) return null;
    let a = Math.atan2(h.y - b.y, h.x - b.x);
    if (HP.P.settings.ortho) a = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
    return a;
  }
  function go(pt) { pt.kind = 'grid'; plan._raw = pt; plan.click(pt); plan.hover = pt; plan.dirty = true; refresh(); }
  function atDistance(L, a) { const b = base(); lastDir = a; go({ x: b.x + L * Math.cos(a), y: b.y + L * Math.sin(a) }); HP.toast(L.toFixed(2) + ' m'); }

  // cambia la longitud del muro seleccionado (y arrastra los muros unidos a ese extremo)
  function setLength(w, L) {
    const d = HP.dist(w.a, w.b); if (d < 1e-6) return;
    const old = { x: w.b.x, y: w.b.y }, nb = { x: w.a.x + (w.b.x - w.a.x) / d * L, y: w.a.y + (w.b.y - w.a.y) / d * L };
    // como estirar en AutoCAD: el muro que cierra la esquina se desplaza entero y el recinto sigue a escuadra
    const dx = nb.x - old.x, dy = nb.y - old.y, otros = HP.P.walls.filter(q => q !== w && q.lv === w.lv), hechos = new Set();
    const mover = (q, e) => { if (!hechos.has(q.id + e)) { hechos.add(q.id + e); q[e] = { x: q[e].x + dx, y: q[e].y + dy }; } };
    otros.forEach(q => ['a', 'b'].forEach(e => {
      if (HP.dist(q[e], old) > 0.02 || hechos.has(q.id + e)) return;
      const f = e === 'a' ? 'b' : 'a', lq = HP.dist(q.a, q.b) || 1;
      const cruzado = Math.abs((q.b.x - q.a.x) * dx + (q.b.y - q.a.y) * dy) < 0.2 * lq * (Math.hypot(dx, dy) || 1);
      if (cruzado) { const far = { x: q[f].x, y: q[f].y }; otros.forEach(z => z !== q && ['a', 'b'].forEach(g => { if (HP.dist(z[g], far) < 0.02) mover(z, g); })); mover(q, f); }
      mover(q, e);
    }));
    w.b = nb;
    HP.P.openings.filter(o => o.wall === w.id).forEach(o => { o.w = Math.min(o.w, L - 0.05); o.at = Math.max(o.w / 2, Math.min(L - o.w / 2, o.at)); });
    HP.commit(); plan.dirty = true; HP.emit('select', plan.sel); HP.toast('Muro de ' + L.toFixed(2) + ' m');
  }

  function run(raw) {
    const s = raw.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); sug.textContent = '';
    if (!s) { // Enter vacío: termina el trazo o repite el último comando
      if (plan.chain) plan.finishChain(); else if (lastCmd) lastCmd[2](); return refresh();
    }
    const c = find(s);
    if (c) { inp.value = ''; lastCmd = c; c[2](); return refresh(); }
    const num = v => +v.replace(',', '.'), b = base();
    let m;
    if ((m = s.match(/^(\d*[.,]?\d+)\s*(m|cm)?$/))) {
      const L = num(m[1]) / (m[2] === 'cm' ? 100 : 1); if (!(L > 0)) return;
      const w = selWall();
      if (w && !b) { inp.value = ''; setLength(w, L); return refresh(); }
      const op = !b && plan.sel && plan.sel.kind === 'opening' && HP.findAny('opening', plan.sel.id);
      if (op) { inp.value = ''; const g = HP.opGaps(op); if (HP.opSetGap(op, 0, L)) { HP.commit(); plan.dirty = true; HP.emit('select', plan.sel); HP.toast('A ' + L.toFixed(2) + ' m ' + (g.nombres[0] === 'abajo' ? 'de la esquina de abajo' : 'de la esquina izquierda')); } else HP.toast('Ahí no cabe'); return refresh(); }
      if (!b) return HP.toast('Primero marca el punto de partida (o selecciona un muro)');
      const a = cursorDir(b);
      if (a === null) { dirs.hidden = false; return HP.toast('Toca la flecha hacia donde va'); }
      inp.value = ''; return atDistance(L, a);
    }
    if (['select', 'pan', 'erase'].includes(plan.tool)) return HP.toast('No conozco ese comando. Escribe muro, mover, puerta…');
    let pt = null;
    if (plan.chain && plan.chain.mode === 'rect' && (m = s.match(/^(\d*[.,]?\d+)\s*[x*; ]\s*(\d*[.,]?\d+)$/))) {
      const h = plan.hover || b; pt = { x: b.x + num(m[1]) * (h.x < b.x ? -1 : 1), y: b.y + num(m[2]) * (h.y < b.y ? -1 : 1) };
    } else if ((m = s.match(/^@?\s*([\d.]+)\s*<\s*(-?[\d.]+)$/))) { const o = b || { x: 0, y: 0 }, a = +m[2] * Math.PI / 180; pt = { x: o.x + +m[1] * Math.cos(a), y: o.y + +m[1] * Math.sin(a) }; }
    else if ((m = s.match(/^(@?)\s*(-?[\d.]+)\s*[; ]\s*(-?[\d.]+)$/))) { const o = m[1] ? b || { x: 0, y: 0 } : { x: 0, y: 0 }; pt = { x: o.x + +m[2], y: o.y + +m[3] }; }
    if (!pt || isNaN(pt.x) || isNaN(pt.y)) return HP.toast('Escribe un comando, una distancia (5) o un punto (x;y)');
    inp.value = ''; go(pt);
  }

  // qué pide el programa en cada momento
  function prompt() {
    const t = plan.tool, b = base();
    if (t === 'move') return plan.group && plan.group.length === 1 && plan.group[0].kind === 'opening' ? 'MOVER · toca el muro donde va' : !plan.groupRefs().length ? 'MOVER · toca el objeto' : !plan.mv ? 'MOVER · indica el punto base' : 'MOVER · destino, o escribe la distancia';
    if (t === 'calib') return (plan.soloImg ? 'ESCALAR IMAGEN' : 'ESCALAR') + (plan.calib ? ' · segundo punto' : ' · primer punto de una medida conocida');
    if (DRAW[t]) return DRAW[t].toUpperCase() + (!b ? ' · indica el primer punto' : plan.chain.mode === 'rect' ? ' · esquina opuesta, o ancho x largo' : ' · siguiente punto, o escribe el largo');
    if (t === 'select') return selWall() ? 'Muro de ' + HP.dist(selWall().a, selWall().b).toFixed(2) + ' m · escribe el nuevo largo' : 'Comando:';
    const c = CMDS.find(q => q[0] === ({ door: 'puerta', window: 'ventana', fixture: 'aparato', furniture: 'mueble', stair: 'escalera', column: 'columna', riser: 'bajante', text: 'texto', paste: 'pegar' })[t]);
    return c ? c[0].toUpperCase() + ' · toca donde va' : 'Comando:';
  }
  function refresh() {
    const p = prompt(); if (msg.textContent !== p) msg.textContent = p;
    const need = !!base(); if (!need) dirs.hidden = true; else if (matchMedia('(pointer:coarse)').matches) dirs.hidden = false;
  }
  setInterval(refresh, 200); refresh();

  function suggest() {
    const s = inp.value.trim().toLowerCase(); sug.textContent = '';
    if (!s || /^[\d@.,-]/.test(s)) return;
    const l = CMDS.filter(c => c[1].split(' ').includes(s)).concat(CMDS.filter(c => c[0].startsWith(s) && !c[1].split(' ').includes(s))).slice(0, 6);
    l.forEach(c => { const x = document.createElement('button'); x.type = 'button'; x.innerHTML = `<span>${c[0].toUpperCase()}</span><kbd>${c[1].split(' ')[0]}</kbd>`; x.onclick = () => { inp.value = ''; sug.textContent = ''; lastCmd = c; c[2](); refresh(); }; sug.append(x); });
  }
  inp.addEventListener('input', suggest);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' || (e.key === ' ' && find(inp.value.trim().toLowerCase()))) {
      e.preventDefault();
      const first = sug.querySelector('button');
      if (inp.value.trim() && !find(inp.value.trim().toLowerCase()) && first) first.click(); else run(inp.value);
    } else if (e.key === 'Escape') { inp.value = ''; sug.textContent = ''; plan.cancelMode(); tool('select')(); inp.blur(); }
  });
  $('#cliGo').onclick = () => run(inp.value);
  dirs.addEventListener('click', e => {
    const d = e.target.closest('[data-dir]'); if (!d) return;
    const L = +inp.value.replace(',', '.'); if (!(L > 0)) { inp.focus(); return HP.toast('Escribe primero el largo, por ejemplo 5'); }
    inp.value = ''; atDistance(L, +d.dataset.dir * Math.PI / 180);
  });
  // como en AutoCAD: se puede escribir sin hacer clic en la línea
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const ini = $('#inicio'); if ((ini && !ini.hidden) || !$('#modal').hidden) return;
    if (e.key === 'Enter' && !plan.chain && !plan.mv && lastCmd) { e.preventDefault(); e.stopImmediatePropagation(); lastCmd[2](); return refresh(); }
    if (e.key.length === 1 && /[a-z0-9@.]/i.test(e.key)) { e.stopImmediatePropagation(); inp.focus(); }
  }, true);
})(window.HP);
