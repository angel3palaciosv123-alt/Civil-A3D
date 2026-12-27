/* Civil A3D — pantalla de inicio, modelos, recientes y tutoriales guiados */
(function (HP) {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEY = 'civila3d.v3.autosave', REC = 'civila3d.recientes', BAK = 'civila3d.practica.copia', WHEN = 'civila3d.editado';
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const json = (k, d) => { try { return JSON.parse(store.get(k)) || d; } catch (e) { return d; } };
  const hasWork = p => !!(p && ((p.walls || []).length || (p.pipes || []).length || (p.fixtures || []).length || (p.solids || []).length || (p.ref && p.ref.segs.length) || p.bg));
  const NET = { AF: ['#3579a8', 'Agua fría'], AC: ['#b5564f', 'Agua caliente'], SAN: ['#a87a32', 'Sanitaria'], VEN: ['#2a9a82', 'Ventilación'] };
  const netCol = s => (NET[s] || [(HP.SYS[s] || {}).color || '#17695a'])[0];
  let practicing = false;

  // si quedó un tutorial a medias, se recupera el proyecto del usuario
  { const b = store.get(BAK); if (b) { try { HP.loadProject(JSON.parse(b)); } catch (e) {} store.del(BAK); } }

  // ---------- recientes: antes de reemplazar un proyecto se guarda una copia ----------
  const load0 = HP.loadProject;
  HP.loadProject = function (obj) {
    if (!practicing && hasWork(HP.P) && HP.P.name !== (obj && obj.name)) {
      const s = JSON.stringify(HP.P);
      if (s.length < 1500000) {
        const list = json(REC, []).filter(r => r.name !== HP.P.name);
        list.unshift({ name: HP.P.name, t: +store.get(WHEN) || Date.now(), data: s });
        store.set(REC, JSON.stringify(list.slice(0, 4)));
      }
    }
    const r = load0.apply(this, arguments);
    if (!practicing) store.set(WHEN, Date.now());
    return r;
  };
  HP.on('change', () => { if (!practicing) store.set(WHEN, Date.now()); });

  // ---------- dibujo de casas (mismo motor 3D de la aplicación) ----------
  let R = null;
  const renderer = () => R || (R = new HP.View3D(document.createElement('canvas')));
  function withP(p, fn) {
    const keep = HP.P, lay = Object.assign({}, HP.layers);
    HP.P = p; Object.keys(HP.layers).forEach(k => { HP.layers[k] = true; });
    try { return fn(); } finally { HP.P = keep; Object.assign(HP.layers, lay); }
  }
  // copia del proyecto con los pisos separados (vista explotada)
  function explode(p, gap) {
    const q = JSON.parse(JSON.stringify(p)), dz = {};
    q.levels.forEach((l, i) => { dz[l.id] = i * gap; l.z += i * gap; });
    (q.solids || []).forEach(s => {
      const d = dz[s.lv] || 0; if (!d) return;
      (s.faces || []).forEach(f => f.loops.forEach(L => L.forEach(pt => { pt[2] += d; })));
    });
    return q;
  }
  // calcula la cámara para que todo el proyecto quepa en el lienzo
  function camera(p, W, H, th, ph) {
    const pts = [];
    p.levels.forEach(l => {
      const ws = p.walls.filter(w => w.lv === l.id);
      ws.forEach(w => [w.a, w.b].forEach(a => pts.push([a.x, a.y, l.z - 0.2], [a.x, a.y, l.z + Math.min(w.h, 2.7)])));
    });
    // en los modelos con exteriores, el encuadre incluye pisos, rejas y escaleras
    if (p.vista) {
      p.floors.forEach(f => { const z = (p.levels.find(l => l.id === f.lv) || { z: 0 }).z; pts.push([f.x1, f.y1, z], [f.x2, f.y1, z], [f.x2, f.y2, z], [f.x1, f.y2, z]); });
      (p.solids || []).forEach(s => (s.faces || []).forEach(f => f.loops[0].forEach(q => pts.push(q))));
    }
    p.fixtures.forEach(f => pts.push([f.x, f.y, (p.levels.find(l => l.id === f.lv) || { z: 0 }).z]));
    if (!pts.length) pts.push([0, 0, 0], [8, 8, 3]);
    const cam = { th, ph, s: 1, px: 0, py: 0, t: { x: 0, y: 0, z: 0 }, persp: false, dist: 60 };
    const r = renderer(); r.cam = cam; r.W = 0; r.H = 0;
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    pts.forEach(q => { const s = r.proj(q[0], q[1], q[2]); a = Math.min(a, s[0]); b = Math.max(b, s[0]); c = Math.min(c, s[1]); d = Math.max(d, s[1]); });
    cam.s = Math.min((W * 0.94) / (b - a || 1), (H * 0.94) / (d - c || 1));
    cam.px = -(a + b) / 2 * cam.s; cam.py = -(c + d) / 2 * cam.s;
    return cam;
  }
  // dibuja en un lienzo (o en uno nuevo) con la cámara dada
  function paint(p, cv, W, H, cam, o) {
    o = o || {};
    const dpr = o.dpr || Math.min(window.devicePixelRatio || 1, 2);
    cv = cv || document.createElement('canvas');
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    withP(p, () => {
      const r = renderer(), s = r.opts;
      Object.assign(s, { mode: 'real', cut: o.cut || 1.35, floorAlpha: 1, labels: false, dims: false, depth: false, edges: true, shadows: false, terrain: false, fittings: false, noBg: true, levels: o.level ? 'only:' + o.level : 'all',
        show: { walls: true, floors: true, fixtures: o.furn !== false, openings: o.open !== false, furniture: o.furn !== false, solids: o.furn !== false } });
      r.cam = cam; r.W = W; r.H = H; r.sel = null;
      const pipes = p.pipes; p.pipes = [];          // las redes se dibujan encima, animadas
      try { r.build(); r.draw(cv.getContext('2d'), dpr); } finally { p.pipes = pipes; }
    });
    return cv;
  }
  // recorridos de las redes en coordenadas de pantalla
  function routes(p, W, H, cam, level) {
    const r = renderer(); r.cam = cam; r.W = W; r.H = H;
    return p.pipes.filter(t => !level || t.lv === level).map(t => {
      const z = (p.levels.find(l => l.id === t.lv) || { z: 0 }).z;
      const a = r.proj(t.a.x, t.a.y, z + t.za), b = r.proj(t.b.x, t.b.y, z + t.zb);
      return { sys: t.sys, a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) };
    }).filter(s => s.len > 1);
  }
  function drawNet(cv, W, H, segs, k, t) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (k <= 0) return;
    const wd = Math.max(1.4, Math.min(3.6, W / 190));
    g.lineCap = 'round';
    const n = segs.length * k;
    segs.forEach((s, i) => {
      const f = Math.max(0, Math.min(1, n - i)); if (!f) return;
      const x = s.a[0] + (s.b[0] - s.a[0]) * f, y = s.a[1] + (s.b[1] - s.a[1]) * f;
      const line = (col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.lineDashOffset = -(t || 0) / 55; g.beginPath(); g.moveTo(s.a[0], s.a[1]); g.lineTo(x, y); g.stroke(); };
      line('rgba(255,255,255,.95)', wd + 2.6); line(netCol(s.sys), wd); line('rgba(255,255,255,.9)', wd * 0.4, [2, 12]);
      g.setLineDash([]); g.fillStyle = netCol(s.sys); g.beginPath(); g.arc(x, y, wd * 0.85, 0, 7); g.fill();
    });
  }

  // ---------- estructura ----------
  const icon = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const LOGO = `<svg class="logo" viewBox="0 0 32 32"><path class="l1" d="M6 21 16 26 26 21 16 16z" fill="#9fe3cf"/><path class="l2" d="M6 15.5 16 20.5 26 15.5 16 10.5z" fill="#2a9a82"/><path class="l3" d="M6 10 16 15 26 10 16 5z" fill="#0f4d42"/></svg>`;
  const H1 = 'Civil A3D'.split('').map((c, i) => `<i style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</i>`).join('');
  const LESSON_CARDS = [['muros', 'Muros, puertas y ventanas', 'Del recinto vacío a una planta con vanos.', 'M3 6h18v12H3zM3 12h18M9 6v6M15 12v6'],
    ['mob', 'Mobiliario y aparatos', 'Elige la pieza y tócala en el plano.', 'M4 11V7h16v4M2 11h20v5H2zM5 16v3M19 16v3'],
    ['redes', 'Trazar la red', 'Tuberías con diámetro y pendiente.', 'M4 4v7a5 5 0 0 0 5 5h11M4 4h4M20 13v6'],
    ['vista', 'Ver en 3D', 'Gira la casa y revisa los niveles.', 'M12 3 21 8v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8'],
    ['export', 'Imprimir y exportar', 'PDF, AutoCAD, SketchUp y más.', 'M7 9V4h10v5M5 9h14v8h-3v3H8v-3H5z'],
    ['import', 'Importar y guardar', 'Trae un DXF, una imagen o tu proyecto.', 'M12 15V4M7 9l5-5 5 5M4 17v3h16v-3']];
  const el = document.createElement('div'); el.id = 'inicio'; el.hidden = true;
  el.innerHTML = `
  <nav class="in-nav" aria-label="Secciones">
    <div class="in-brand">${LOGO}<b>Civil A3D</b></div>
    <button data-go="home" class="on">${icon('M4 11 12 4l8 7M6 10v10h12V10')}<span>Inicio</span></button>
    <button data-go="mods">${icon('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z')}<span>Modelos</span></button>
    <button data-go="help">${icon('M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v6M12 7.5h.01')}<span>Cómo usar</span></button>
  </nav>
  <div class="in-scroll">
    <section class="in-view" data-view="home">
      <div class="hero">
        <div class="hero-txt"><p class="hello" id="inHello"></p><h1>¿Qué diseñaremos hoy?</h1></div>
        <div class="stage3d" id="hero" role="img" aria-label="Casa de un piso en 3D. Arrastra para girarla"><canvas></canvas><canvas></canvas></div>
      </div>
      <div class="block rv"><div class="cards2">
        <button class="act new" data-new>${icon('M12 5v14M5 12h14')}<span><b>Nuevo proyecto</b><small>Cuadrícula en blanco</small></span></button>
        <button class="act open" data-open>${icon('M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z')}<span><b>Abrir proyecto</b><small>Archivo .json guardado</small></span></button>
      </div></div>
      <div class="block rv"><h2>Continuar trabajando</h2><div class="recents" id="inRec"></div></div>
      <section class="build" id="story"><div class="pin">
        <h2>Del plano a la casa</h2>
        <div class="bstage"><canvas></canvas><canvas></canvas></div>
        <div class="bcap" aria-live="polite"><em></em><h3></h3><p></p></div>
        <div class="bdots">${[0, 1, 2, 3, 4, 5].map(i => `<button data-step="${i}" aria-label="Paso ${i + 1}"><i></i></button>`).join('')}</div>
      </div></section>
      <div class="block rv end"><h2>Empieza desde un modelo</h2><p>Catorce viviendas armadas, con sus redes. Las abres y las cambias a tu gusto.</p><button class="pill" data-go="mods">Ver los modelos</button></div>
    </section>
    <section class="in-view" data-view="mods" hidden>
      <header class="vh"><h1>Modelos</h1><p>Esquemas de partida: revisa dimensiones y redes antes de construir.</p></header>
      <div class="filters" id="inFil"></div><div class="grid" id="inMods"></div>
    </section>
    <section class="in-view" data-view="help" hidden>
      <header class="vh"><h1>Cómo usar</h1><p>Practicas en la aplicación real. Tu proyecto se guarda aparte y vuelve al terminar.</p></header>
      <button class="act all" data-lesson="all">${icon('M8 5v14l11-7z')}<span><b>Tutorial completo</b><small>Muros, mobiliario, redes, 3D y exportación</small></span></button>
      <div class="grid help">${LESSON_CARDS.map(([k, t, d, p]) => `<button class="hcard rv" data-lesson="${k}">${icon(p)}<b>${t}</b><small>${d}</small><em>Practicar</em></button>`).join('')}</div>
    </section>
  </div>
  <div class="in-det" id="inDet" hidden><div class="det">
    <header><div><h3 id="dName"></h3><p id="dInfo"></p></div><button class="x" data-dx aria-label="Cerrar">✕</button></header>
    <div class="stage3d" id="dStage"></div>
    <div class="chips" id="dChips"></div>
    <button class="pill big" id="dUse">Usar este modelo</button>
  </div></div>`;
  document.body.appendChild(el);
  const scroller = el.querySelector('.in-scroll');

  // escena por capas: un nivel por capa (dibujo + redes encima)
  function layered(host, p, o) {
    o = o || {};
    const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return null;
    host.textContent = '';
    const th = o.th ?? 36, ph = o.ph ?? 38;
    let q = p, cam;
    if (o.gap) {
      // separa los pisos todo lo que permita el alto disponible, para que se vea cada planta y la escalera
      q = explode(p, o.gap); cam = camera(q, W, H, th, ph);
      for (let g = o.gap + 0.4; g <= 6.4; g += 0.4) { const q2 = explode(p, g), c2 = camera(q2, W, H, th, ph); if (c2.s < cam.s * 0.9) break; q = q2; cam = c2; }
    } else cam = camera(q, W, H, th, ph);
    const layers = q.levels.filter(l => !o.level || l.id === o.level).map((l, i) => {
      const d = document.createElement('div'); d.className = 'layer'; d.style.setProperty('--i', i);
      const base = paint(q, null, W, H, cam, { level: l.id, cut: o.cut, furn: o.furn, open: o.open });
      const net = document.createElement('canvas'); d.append(base, net); host.append(d);
      return { net, segs: o.net === false ? [] : routes(q, W, H, cam, l.id) };
    });
    return { W, H, draw: (k, t) => layers.forEach(y => drawNet(y.net, W, H, y.segs, k, t)) };
  }

  // ---------- portada: casita de un piso que se gira con el dedo o el ratón ----------
  const dprMax = () => Math.min(window.devicePixelRatio || 1, 2);
  let home3d = null; const portada = () => home3d || (home3d = HP.buildPortada());
  // encuadre: la escala sirve para cualquier giro, así la casa no salta al rotarla
  const fits = {};
  function orbit(p, W, H, th, ph) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const pts = [];
    p.floors.forEach(f => [[f.x1, f.y1], [f.x2, f.y1], [f.x2, f.y2], [f.x1, f.y2]].forEach(([x, y]) => { pts.push([x, y, 0]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
    p.walls.forEach(w => [w.a, w.b].forEach(a => pts.push([a.x, a.y, 1.5])));
    const cam = { th, ph, s: 1, px: 0, py: 0, t: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: 0.5 }, persp: false, dist: 60 };
    const r = renderer(); r.cam = cam; r.W = 0; r.H = 0;
    const ext = a => { cam.th = a; let mx = 0, lo = 1e9, hi = -1e9; pts.forEach(q => { const v = r.proj(q[0], q[1], q[2]); mx = Math.max(mx, Math.abs(v[0])); lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]); }); return { mx, lo, hi }; };
    const key = [W, H, ph].join();
    const fitE = e => Math.min(W * 0.98 / (2 * e.mx), H * 0.96 / (e.hi - e.lo));
    if (!fits[key]) { let s = 1e9; for (let a = 0; a < 360; a += 15) s = Math.min(s, fitE(ext(a))); fits[key] = s; }
    // aprovecha el espacio de cada ángulo, sin que el acercamiento cambie demasiado al girar
    const e = ext(th); cam.th = th; cam.s = Math.min(fitE(e), fits[key] * 1.4); cam.py = -(e.lo + e.hi) / 2 * cam.s;
    return cam;
  }
  const hv = { th: innerWidth < innerHeight ? 197 : 215, ph: innerWidth < innerHeight ? 48 : 40, dirty: true, fine: true, auto: !REDUCE, net: true, ms: 0, cam: null, segs: [], t0: 0, last: 0, drag: null, idle: 0 };
  const heroBox = () => $('#hero');
  function drawHero(t) {
    const box = heroBox(), W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    const r = box.getBoundingClientRect(); if (r.bottom < 0) return;
    // giro lento mientras nadie la toca (solo si el equipo dibuja con soltura)
    const dt = Math.min(80, t - (hv.last || t)); hv.last = t;
    if (hv.auto && !hv.drag && hv.ms < 28 && t > hv.idle) { hv.th += dt * 0.006; hv.dirty = true; hv.fine = false; }
    const [base, net] = box.children;
    if (hv.W !== W || hv.H !== H) { hv.W = W; hv.H = H; hv.dirty = true; }
    if (hv.dirty) {
      hv.dirty = false; const a = performance.now();
      hv.cam = orbit(portada(), W, H, hv.th, hv.ph);
      paint(portada(), base, W, H, hv.cam, { cut: 1.35, dpr: hv.fine ? dprMax() : Math.min(1.4, dprMax()) });
      hv.segs = routes(portada(), W, H, hv.cam);
      hv.ms = performance.now() - a;
    }
    drawNet(net, W, H, hv.segs, hv.net ? (REDUCE ? 1 : Math.max(0, Math.min(1, (t - hv.t0 - 700) / 2000))) : 0, REDUCE ? 0 : t);
  }
  function buildHero(replay) {
    hv.dirty = true; hv.fine = true;
    if (replay) { hv.t0 = performance.now(); const h = heroBox(); h.classList.remove('drop'); void h.offsetWidth; if (!REDUCE) h.classList.add('drop'); }
  }
  const rest = () => { hv.idle = performance.now() + 3500; };
  heroBox().addEventListener('pointerdown', e => { hv.drag = { x: e.clientX, y: e.clientY, th: hv.th, ph: hv.ph, mouse: e.pointerType === 'mouse' }; heroBox().setPointerCapture(e.pointerId); });
  heroBox().addEventListener('pointermove', e => {
    const d = hv.drag; if (!d) return;
    hv.th = d.th + (e.clientX - d.x) * 0.45;
    if (d.mouse) hv.ph = Math.max(20, Math.min(80, Math.round(d.ph + (e.clientY - d.y) * 0.3)));
    hv.dirty = true; hv.fine = false;
  });
  const drop = () => { if (!hv.drag) return; hv.drag = null; rest(); hv.dirty = true; hv.fine = true; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => heroBox().addEventListener(n, drop));
  function greet() { const h = new Date().getHours(); $('#inHello').textContent = h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches'; }

  // ---------- recientes ----------
  const ago = t => { if (!t) return 'En este equipo'; const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'Hace un momento' : m < 60 ? `Hace ${m} min` : m < 1440 ? `Hace ${Math.round(m / 60)} h` : `Hace ${Math.round(m / 1440)} día${m < 2160 ? '' : 's'}`; };
  const info = p => `${p.levels.length} nivel${p.levels.length > 1 ? 'es' : ''} · ${p.walls.length} muros · ${p.pipes.length} tramos`;
  const queue = []; let busy = false;
  const later = fn => { queue.push(fn); if (!busy) pump(); };
  function pump() { const f = queue.shift(); busy = !!f; if (!f) return; setTimeout(() => { try { f(); } catch (e) { console.error(e); } pump(); }, 16); }
  function thumb(cv, p) {
    later(() => {
      const W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
      const q = p.levels.length > 1 ? explode(p, 1.6) : p, cam = camera(q, W, H, p.vista || 36, 36);
      paint(q, cv, W, H, cam); cv.classList.add('ok');
    });
  }
  function card(name, sub, p, onclick, cls) {
    const b = document.createElement('button'); b.className = 'mcard ' + (cls || '');
    b.innerHTML = `<canvas></canvas><span><b></b><small></small></span>`;
    b.querySelector('b').textContent = name; b.querySelector('small').textContent = sub; b.onclick = onclick;
    thumb(b.firstChild, p); return b;
  }
  function renderRecents() {
    const box = $('#inRec'); box.textContent = '';
    if (hasWork(HP.P)) box.append(card(HP.P.name, `${ago(+store.get(WHEN))} · ${info(HP.P)}`, HP.P, () => close(), 'cur'));
    json(REC, []).filter(r => r.name !== HP.P.name).slice(0, 3).forEach(r => {
      let p; try { p = JSON.parse(r.data); } catch (e) { return; }
      box.append(card(r.name, `${ago(r.t)} · ${info(p)}`, p, () => { HP.loadProject(p); close(true); }));
    });
    if (!box.children.length) box.innerHTML = '<p class="none">Todavía no hay proyectos. Crea uno nuevo o parte de un modelo.</p>';
  }

  // ---------- del plano a la casa: la construcción avanza con el desplazamiento ----------
  const STEPS = [['El plano', 'Se trazan los muros con sus medidas sobre la cuadrícula.'], ['Se levantan los muros', 'Cada muro sube con su espesor y su acabado.'], ['Puertas y ventanas', 'Los vanos se abren solos sobre cada muro.'],
    ['Entra el mobiliario', 'Alcobas, sala, comedor y jardín, a escala real.'], ['Aparatos sanitarios y cocina', 'Duchas, inodoros, lavamanos, cocina y ropas.'], ['Se conectan las redes', 'Agua fría, agua caliente, sanitaria y ventilación.']];
  const G = [['cama', 'cama_s', 'mesa_noche', 'closet'], ['sofa', 'mueble_tv', 'mesa_centro', 'comedor_6', 'mesa'], ['planta', 'mesa_r', 'silla'], ['ducha', 'inodoro', 'lavamanos', 'lavamanos_m'], ['lavaplatos', 'estufa', 'nevera', 'lavadero', 'lavadora', 'caja', 'medidor']];
  const upTo = n => new Set(G.slice(0, n).flat());
  const FR = [...[0.08, 0.3, 0.55, 0.8, 1.05, 1.35].map(cut => ({ cut, open: false, n: 0 })), { cut: 1.35, open: true, n: 0 }, ...[1, 2, 3, 4, 5].map(n => ({ cut: 1.35, open: true, n }))];
  const bd = { W: 0, H: 0, frames: [], cam: null, p: 0, step: -1, sig: '' };
  const build = () => $('#story');
  function buildStory() {
    const h = scroller.clientHeight; if (!h) return;
    const sec = build(); sec.firstElementChild.style.height = h + 'px'; sec.style.height = Math.round(h * 4.6) + 'px';
    const box = sec.querySelector('.bstage'), W = box.clientWidth, H = box.clientHeight;
    if (W !== bd.W || H !== bd.H) { bd.W = W; bd.H = H; bd.frames = []; bd.cam = null; bd.sig = ''; }
  }
  function frameOf(i) {
    if (bd.frames[i]) return bd.frames[i];
    const f = FR[i], p = portada(), keep = upTo(f.n), q = Object.assign({}, p, { fixtures: p.fixtures.filter(x => keep.has(x.type)) });
    return (bd.frames[i] = paint(q, null, bd.W, bd.H, bd.cam, { cut: f.cut, open: f.open, dpr: Math.min(1.6, dprMax()) }));
  }
  function blueprint(g, W, H, p, prog) {
    const r = renderer(); r.cam = bd.cam; r.W = W; r.H = H;
    const P = (x, y) => r.proj(x, y, 0), line = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
    g.lineCap = 'round'; g.strokeStyle = 'rgba(23,105,90,.13)'; g.lineWidth = 1;
    for (let x = -1; x <= 8.01; x += 1) line(P(x, -2), P(x, 13));
    for (let y = -2; y <= 13.01; y += 1) line(P(-1, y), P(8, y));
    const walls = p.walls.filter(w => w.lv === 'L1'), k = bd.cam.s;
    walls.forEach((w, i) => { const f = Math.max(0, Math.min(1, prog * walls.length - i)); if (!f) return; g.strokeStyle = '#0f4d42'; g.lineWidth = Math.max(2, w.t * k); line(P(w.a.x, w.a.y), P(w.a.x + (w.b.x - w.a.x) * f, w.a.y + (w.b.y - w.a.y) * f)); });
    g.globalAlpha = Math.max(0, Math.min(1, (prog - 0.7) * 3.4));
    p.openings.forEach(o => {
      const w = walls.find(q => q.id === o.wall); if (!w) return;
      const L = HP.dist(w.a, w.b), u = [(w.b.x - w.a.x) / L, (w.b.y - w.a.y) / L], at = d => [w.a.x + u[0] * d, w.a.y + u[1] * d];
      const a = at(o.at - o.w / 2), b = at(o.at + o.w / 2);
      g.lineCap = 'butt'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, w.t * k + 2); line(P(...a), P(...b));
      g.strokeStyle = '#2a9a82'; g.lineWidth = 1.5;
      if (o.type === 'window') line(P(...a), P(...b));
      else { const an = Math.atan2(b[1] - a[1], b[0] - a[0]); g.beginPath(); g.moveTo(...P(...a)); for (let j = 0; j <= 10; j++) { const q = an + j / 10 * Math.PI / 2; g.lineTo(...P(a[0] + Math.cos(q) * o.w, a[1] + Math.sin(q) * o.w)); } g.stroke(); }
    });
    // cotas
    g.strokeStyle = '#5c8a7e'; g.fillStyle = '#17695a'; g.lineWidth = 1; g.font = '600 11.5px "IBM Plex Sans",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [[P(0, -0.9), P(7, -0.9), '7.00 m'], [P(-0.9, 0), P(-0.9, 12), '12.00 m']].forEach(([a, b, t]) => {
      line(a, b); [a, b].forEach(q => { g.beginPath(); g.arc(q[0], q[1], 2.2, 0, 7); g.fill(); });
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, w = g.measureText(t).width + 10; g.fillStyle = '#fff'; g.fillRect(x - w / 2, y - 9, w, 18); g.fillStyle = '#17695a'; g.fillText(t, x, y);
    });
    g.globalAlpha = 1;
  }
  const c01 = v => Math.max(0, Math.min(1, v));
  function drawStory(t) {
    const sec = build(), pin = sec.firstElementChild;
    const top = sec.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    if (top > scroller.clientHeight || top < -sec.offsetHeight) return;
    if (!bd.W) buildStory();
    const W = bd.W, H = bd.H; if (!W || !H) return;
    bd.cam = bd.cam || orbit(portada(), W, H, H > W * 1.05 ? 196 : 215, H > W * 1.05 ? 52 : 43);
    const goal = c01(-top / Math.max(1, sec.offsetHeight - pin.offsetHeight));
    bd.p = REDUCE ? goal : bd.p + (goal - bd.p) * 0.14; if (Math.abs(goal - bd.p) < 0.0005) bd.p = goal;
    const u = bd.p * 6, step = Math.min(5, Math.floor(u)), k = c01((u - step) / 0.8);
    const c = step === 0 ? -1 : step === 1 ? -1 + 6 * k : step === 2 ? 5 + k : step === 3 ? 6 + 3 * k : step === 4 ? 9 + 2 * k : 11;
    // entre que llega la sección y se fija, el plano se va dibujando
    const intro = c01(1 - top / scroller.clientHeight);
    const planP = step === 0 ? c01(0.1 + intro * 0.45 + k * 0.55) : 1;
    const i = Math.floor(c), f = c - i;
    const [cv, net] = sec.querySelector('.bstage').children, dpr = dprMax();
    if (step !== bd.step) {
      bd.step = step; const cap = sec.querySelector('.bcap');
      cap.children[0].textContent = `Paso ${step + 1} de 6`; cap.children[1].textContent = STEPS[step][0]; cap.children[2].textContent = STEPS[step][1];
      cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in');
      sec.querySelectorAll('.bdots button').forEach((b, j) => { b.classList.toggle('on', j === step); b.classList.toggle('done', j < step); });
    }
    const sig = [c.toFixed(3), planP.toFixed(3), W, H].join();
    if (sig !== bd.sig) {
      bd.sig = sig;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      if (i < 0) blueprint(g, W, H, portada(), planP); else g.drawImage(frameOf(i), 0, 0, W, H);
      if (f > 0.001 && i + 1 < FR.length) { g.globalAlpha = f * f * (3 - 2 * f); g.drawImage(frameOf(i + 1), 0, 0, W, H); g.globalAlpha = 1; }
    } else {
      // con la pantalla quieta se van preparando las siguientes etapas, una por cuadro
      const next = FR.findIndex((_, j) => !bd.frames[j] && j <= i + 3); if (next >= 0) frameOf(next);
    }
    drawNet(net, W, H, routes(portada(), W, H, bd.cam), step === 5 ? k : 0, REDUCE ? 0 : t);
  }
  el.querySelector('.bdots').addEventListener('click', e => {
    const b = e.target.closest('[data-step]'); if (!b) return; const sec = build();
    const y = scroller.scrollTop + sec.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTo({ top: y + (sec.offsetHeight - sec.firstElementChild.offsetHeight) * (+b.dataset.step + 0.88) / 6, behavior: REDUCE ? 'auto' : 'smooth' });
  });

  // ---------- animación ----------
  let raf = 0;
  function tick(t) {
    raf = 0; if (el.hidden) return;
    if (current === 'home') { drawHero(t); drawStory(t); }
    if (det && det.scene) det.scene.draw(det.net ? 1 : 0, REDUCE ? 0 : t);
    raf = requestAnimationFrame(tick);
  }
  const run = () => { if (!raf) raf = requestAnimationFrame(tick); };

  // ---------- modelos ----------
  const built = {}, model = k => built[k] || (built[k] = HP.buildModel(k));
  const FIL = [['Todos', () => true], ['1 piso', m => m.floors === 1], ['2 pisos', m => m.floors === 2], ['3 pisos', m => m.floors === 3], ['Apartamentos', m => /aparta|apto|duo|tres|edificio|estudio/i.test(m.key + m.name)], ['Con rejas', m => m.x.rejas], ['Sin rejas', m => !m.x.rejas], ['Con balcón', m => m.x.balcon], ['Con patio', m => m.x.side || m.x.front || m.x.porche], ['Con azotea', m => m.roof]];
  let filled = false;
  function fillModels(i) {
    queue.length = 0; filled = true;
    $$('#inFil button').forEach((b, j) => b.classList.toggle('on', i === j));
    const box = $('#inMods'); box.textContent = '';
    HP.MODELOS.filter(FIL[i][1]).forEach((m, j) => { const c = card(m.name, HP.modelInfo(m), model(m.key), () => openDet(m)); c.style.setProperty('--i', j); box.append(c); });
  }
  FIL.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => fillModels(i); $('#inFil').append(b); });

  let det = null;
  function drawDet() {
    if (!det) return;
    const p = model(det.m.key);
    det.scene = layered($('#dStage'), p, { gap: det.level ? 0 : 2.6, level: det.level, furn: det.furn, net: det.net, th: det.th, ph: det.level ? 48 : 40 });
  }
  function chips() {
    const box = $('#dChips'); box.textContent = '';
    const add = (t, on, fn) => { const b = document.createElement('button'); b.textContent = t; if (on) b.className = 'on'; b.onclick = () => { fn(); chips(); drawDet(); }; box.append(b); };
    add('Redes', det.net, () => { det.net = !det.net; });
    add('Mobiliario', det.furn, () => { det.furn = !det.furn; });
    add('Girar ⟳', false, () => { det.th += 90; });
    const p = model(det.m.key);
    if (p.levels.length > 1) { add('Todo', !det.level, () => { det.level = null; }); p.levels.forEach(l => add(l.name, det.level === l.id, () => { det.level = l.id; })); }
  }
  function openDet(m) {
    det = { m, net: true, furn: true, level: null, th: model(m.key).vista || 36 };
    $('#dName').textContent = m.name; $('#dInfo').textContent = [HP.modelInfo(m), HP.modelExtras(m)].filter(Boolean).join(' · ');
    $('#inDet').hidden = false; chips(); requestAnimationFrame(() => { drawDet(); run(); });
  }
  const shutDet = () => { $('#inDet').hidden = true; det = null; };
  $('#inDet').addEventListener('click', e => { if (e.target.id === 'inDet' || e.target.closest('[data-dx]')) shutDet(); });
  async function replaceOk(title, ok) {
    if (!hasWork(HP.P)) return true;
    return HP.confirmBox(title, `“${HP.P.name}” quedará guardado en “Continuar trabajando”. Si quieres una copia en archivo, usa Archivo → Guardar proyecto.`, ok);
  }
  $('#dUse').onclick = async () => {
    const m = det.m; if (!await replaceOk('Usar ' + m.name, 'Abrir el modelo')) return;
    shutDet(); HP.loadProject(HP.buildModel(m.key)); close(true); HP.toast('Modelo abierto. Todo se puede editar.');
  };

  // ---------- navegación ----------
  let current = 'home';
  function show(v) {
    current = v;
    el.querySelectorAll('.in-view').forEach(s => { s.hidden = s.dataset.view !== v; });
    el.querySelectorAll('.in-nav [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === v));
    scroller.scrollTop = 0; queue.length = 0;
    if (v === 'mods') requestAnimationFrame(() => fillModels(0));
    if (v === 'home') requestAnimationFrame(() => { greet(); renderRecents(); buildHero(true); buildStory(); });
    run();
  }
  function open(v) {
    if (!$('#modal').hidden) $('#mClose').click();
    el.hidden = false; el.classList.remove('out'); document.body.classList.add('en-inicio'); show(v || 'home');
  }
  function close(fit) {
    if (el.hidden) return;
    queue.length = 0; busy = false; shutDet(); el.classList.add('out'); document.body.classList.remove('en-inicio');
    setTimeout(() => { if (el.classList.contains('out')) el.hidden = true; }, 320);
    const ui = HP.ui; if (!ui) return;
    if (fit) { ui.setView(innerWidth > 900 ? 'split' : (hasWork(HP.P) ? '3d' : '2d')); if (innerWidth <= 900) $('#side').classList.remove('open'); }
    requestAnimationFrame(() => { ui.plan.dirty = true; ui.v3.dirty = true; if (fit) { ui.plan.fit(); ui.v3.fit(); } });
  }
  el.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.go) return show(t.dataset.go);
    if (t.dataset.lesson) return tutorial(t.dataset.lesson);
    if (t.hasAttribute('data-open')) return HP.upload('project');
    if (t.hasAttribute('data-new')) {
      if (!await replaceOk('Proyecto nuevo', 'Crear proyecto nuevo')) return;
      const p = HP.newProject(); p.name = 'Proyecto nuevo'; HP.loadProject(p); close(true); HP.ui.setTool('select'); HP.ui.setView(innerWidth > 900 ? 'split' : '2d'); HP.welcome();
    }
  });
  $('#fJson').addEventListener('change', () => { if (!el.hidden) { const off = () => { close(true); }; const prev = HP.P; let n = 0; const w = setInterval(() => { if (HP.P !== prev) { clearInterval(w); off(); } else if (++n > 40) clearInterval(w); }, 100); } });
  // con la portada abierta, las teclas del CAD no deben actuar sobre el plano
  window.addEventListener('keydown', e => {
    if (el.hidden || tut || !$('#modal').hidden || document.body.classList.contains('cargando')) return;
    if (e.key === 'Escape') { if (det) shutDet(); else close(); }
    if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopPropagation();
  }, true);
  let rz = 0, lastW = innerWidth;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (el.hidden || Math.abs(innerWidth - lastW) < 8) return; lastW = innerWidth; if (current === 'home') { buildHero(); buildStory(); renderRecents(); } else if (current === 'mods') fillModels($$('#inFil button').findIndex(b => b.classList.contains('on'))); drawDet(); }, 250); });

  // ---------- tutoriales guiados sobre la aplicación real ----------
  let tut = null;
  const vis = q => { const e = typeof q === 'string' ? document.querySelector(q) : q; return e && e.getClientRects().length ? e : null; };
  const barOff = k => document.body.classList.contains('off' + k);
  // en teléfono la barra de herramientas tapa parte del plano: se pliega mientras se dibuja
  const hideBars = () => { if (innerWidth <= 900) ['A', 'R'].forEach(k => document.body.classList.add('off' + k)); };
  const dlgOpen = () => !$('#modal').hidden && !!$('#mBody [data-dlg="ok"]');
  const cnt = () => ({ w: HP.P.walls.length, o: HP.P.openings.length, f: HP.P.fixtures.length, p: HP.P.pipes.length });
  const openBar = (k, name) => ({ start: () => $('#side').classList.remove('open'), at: '#tab' + k, text: `Abre la barra de <b>${name}</b>.`, done: () => !barOff(k), skip: () => !barOff(k) });
  const pick = (t, label) => ({ start: () => $('#side').classList.remove('open'), at: `.tools [data-tool="${t}"]`, text: `Toca <b>${label}</b>.`, done: () => HP.ui.plan.tool === t });
  const accept = text => ({ at: '#mBody [data-dlg="ok"]', box: '#modal .mbox', text, done: () => !dlgOpen(), skip: () => !dlgOpen() });
  const added = (k, text) => ({ at: '#pane2d', text, start: () => { tut.base = cnt()[k]; hideBars(); }, done: () => cnt()[k] > tut.base, low: true });
  const pointer = () => ({ at: '.tools [data-tool="select"], #ribbon [data-tool="select"]', text: 'Toca <b>Seleccionar</b> para soltar la herramienta.', done: () => HP.ui.plan.tool === 'select', skip: () => HP.ui.plan.tool === 'select' });
  const LESSONS = {
    muros: () => [openBar('A', 'Arquitectura'), pick('room', 'Recinto'), accept('Aquí eliges espesor y altura. Cuando estés listo, toca <b>Aceptar</b>.'),
      added('w', 'Toca una esquina y luego la <b>esquina opuesta</b> para formar el recinto.'), openBar('A', 'Arquitectura'), pick('door', 'Puerta'), accept('Elige el estilo de puerta y toca <b>Aceptar</b>.'), added('o', 'Toca <b>sobre un muro</b> para poner la puerta.'), pointer()],
    mob: () => [openBar('A', 'Arquitectura'), pick('furniture', 'Mobiliario'), accept('Elige un mueble del cuadro y toca <b>Aceptar</b>.'), added('f', 'Toca dentro del recinto para <b>colocarlo</b>.'), pointer()],
    redes: () => [openBar('R', 'Redes'), pick('pipe', 'Tubería'), accept('Elige la red y el diámetro. Luego toca <b>Aceptar</b>.'), added('p', 'Toca el <b>inicio</b> del tramo y después el <b>final</b>.'), pointer()],
    vista: () => [{ at: '#viewseg [data-v="3d"]', text: 'Toca <b>3D</b> para ver tu dibujo levantado.', done: () => $('#views').classList.contains('v-3d'), start: () => HP.ui.setView('2d') },
      { at: '#pane3d', text: '<b>Arrastra</b> para girar. Con dos dedos o la rueda acercas y alejas.', next: 'Seguir', low: true }],
    export: () => [{ at: '#bExport', text: 'Toca <b>Exportar</b>.', done: () => !$('#modal').hidden && $('#modal').classList.contains('cx') },
      { at: '#modal .mbox', text: 'Aquí están el PDF con rótulo, AutoCAD (DXF), SketchUp, imágenes y cantidades. Mira las pestañas.', next: 'Entendido', low: true, after: () => { $('#mClose').click(); } }],
    import: () => [{ at: '[data-menu="mFile"]', text: 'Toca <b>Archivo</b>.', done: () => !!vis('#mFile button') },
      { at: '#mFile', text: '<b>Guardar</b> descarga tu proyecto y <b>Abrir</b> lo recupera. También puedes importar un DXF o una imagen de fondo para calcar.', next: 'Entendido', after: () => document.body.click() }]
  };
  const sample = key => {
    const p = HP.newProject(); p.name = 'Práctica';
    if (key === 'muros') return p;
    const w = (ax, ay, bx, by, i) => ({ id: 'tw' + i, a: { x: ax, y: ay }, b: { x: bx, y: by }, t: 0.15, h: 2.6, mat: 'pintura', lv: 'L1' });
    p.walls = [w(0, 0, 5, 0, 1), w(5, 0, 5, 4, 2), w(5, 4, 0, 4, 3), w(0, 4, 0, 0, 4)];
    p.floors = [{ id: 'tf', x1: 0, y1: 0, x2: 5, y2: 4, mat: 'ceramica', lv: 'L1' }];
    p.fixtures = [{ id: 'tx', type: 'inodoro', x: 4.4, y: 0.5, rot: 0, depth: 0, lv: 'L1', aw: 0, al: 0 }];
    return p;
  };
  const shade = document.createElement('div'); shade.id = 'tour'; shade.hidden = true;
  shade.innerHTML = '<div class="sh"></div><div class="sh"></div><div class="sh"></div><div class="sh"></div><div class="ring"></div><div class="coach"><small></small><p></p><div><button class="quit">Salir</button><button class="next"></button></div></div>';
  document.body.appendChild(shade);
  const coach = shade.querySelector('.coach'), shs = [...shade.querySelectorAll('.sh')], ring = shade.querySelector('.ring');
  function tutorial(key) {
    const keys = key === 'all' ? ['muros', 'mob', 'redes', 'vista', 'export'] : [key];
    store.set(BAK, JSON.stringify(HP.P)); practicing = true;
    HP.loadProject(sample(keys[0]));
    const steps = keys.flatMap(k => LESSONS[k]());
    close(); HP.ui.setTool('select'); HP.ui.setView('2d');
    $('#side').classList.remove('open');
    tut = { steps, i: -1, bars: ['A', 'R'].map(barOff) }; shade.hidden = false; hideBars();
    setTimeout(() => { HP.ui.plan.fit(); HP.ui.v3.fit(); next(); frame(); }, 120);
  }
  function next() {
    const prev = tut.steps[tut.i]; if (prev && prev.after) prev.after();
    do { tut.i++; } while (tut.steps[tut.i] && tut.steps[tut.i].skip && tut.steps[tut.i].skip());
    const s = tut.steps[tut.i];
    if (!s) return finish();
    if (s.start) s.start();
    coach.querySelector('small').textContent = `Paso ${tut.i + 1} de ${tut.steps.length}`;
    coach.querySelector('p').innerHTML = s.text;
    const b = coach.querySelector('.next'); b.hidden = !s.next; b.textContent = s.next || '';
    tut.since = performance.now(); tut.scrolled = false;
  }
  function frame() {
    if (!tut) return;
    const s = tut.steps[tut.i];
    const dlg = !!(s && /^#(modal|mBody)/.test(s.at) && !$('#modal').hidden);
    document.body.classList.toggle('tour-dlg', dlg);
    const e = s && vis((s.box && vis(s.box)) || s.at);
    if (e) {
      if (!tut.scrolled) { tut.scrolled = true; if (!/^#(pane|modal)/.test(s.at)) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      const r = e.getBoundingClientRect(), W = innerWidth, H = innerHeight, m = 3;
      const x0 = Math.max(0, r.left - m), y0 = Math.max(0, r.top - m), x1 = Math.min(W, r.right + m), y1 = Math.min(H, r.bottom + m);
      [[0, 0, W, y0], [0, y1, W, H - y1], [0, y0, x0, y1 - y0], [x1, y0, W - x1, y1 - y0]].forEach(([x, y, w, h], i) => Object.assign(shs[i].style, { left: x + 'px', top: y + 'px', width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px' }));
      Object.assign(ring.style, { left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
      const ch = coach.offsetHeight, cw = coach.offsetWidth;
      let cy = y1 + 12; if (cy + ch > H - 8) cy = y0 - ch - 12; if (cy < 8) cy = s.low || (y0 + y1) / 2 < H / 2 ? H - ch - 10 : 10;
      const cx = Math.max(8, Math.min(W - cw - 8, (x0 + x1) / 2 - cw / 2));
      coach.style.left = cx + 'px'; coach.style.top = (dlg ? 8 : cy) + 'px';
    }
    if (s && s.done && performance.now() - tut.since > 250 && s.done()) next();
    if (tut) requestAnimationFrame(frame);
  }
  function restore() {
    const b = store.get(BAK);
    if (b) { try { load0.call(HP, JSON.parse(b)); } catch (e) {} store.del(BAK); }
    practicing = false;
  }
  function endTour() { if (tut) ['A', 'R'].forEach((k, i) => document.body.classList.toggle('off' + k, tut.bars[i])); document.body.classList.remove('tour-dlg'); tut = null; shade.hidden = true; if (!$('#modal').hidden) $('#mClose').click(); $('#side').classList.remove('open'); HP.ui.setTool('select'); restore(); open('help'); }
  function finish() { endTour(); HP.toast('¡Muy bien! Tu proyecto volvió como estaba.'); }
  coach.querySelector('.quit').onclick = endTour;
  coach.querySelector('.next').onclick = () => next();

  // ---------- presentación ----------
  function splash() {
    const s = document.createElement('div'); s.id = 'splash';
    s.innerHTML = `${LOGO}<h1>${H1}</h1><p>Arquitectura y redes hidrosanitarias</p><div class="load"><i></i></div>`;
    document.body.appendChild(s);
    let done = false; const end = () => { if (done) return; done = true; s.classList.add('out'); setTimeout(() => s.remove(), 450); if (current === 'home' && !el.hidden) buildHero(true); };
    s.onclick = end; setTimeout(end, REDUCE ? 300 : 1900);
  }

  // acceso desde la aplicación
  const brand = $('#top .brand'); brand.setAttribute('role', 'button'); brand.tabIndex = 0; brand.title = 'Ir a la pantalla de inicio';
  brand.onclick = () => open(); brand.onkeydown = e => { if (e.key === 'Enter') open(); };
  const home = document.createElement('button'); home.className = 'ib'; home.id = 'bHome'; home.title = 'Pantalla de inicio'; home.innerHTML = icon('M4 11 12 4l8 7M6 10v10h12V10'); home.onclick = () => open();
  brand.after(home);

  HP.inicio = { open, close, start() { splash(); open('home'); } };
})(window.HP);
