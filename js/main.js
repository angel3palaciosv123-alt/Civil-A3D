/* Civil A3D — interfaz: herramientas, panel de propiedades, tablas, revisión, capas, archivos */
(function (HP) {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const plan = new HP.Plan2D($('#plan')), v3 = new HP.View3D($('#c3d'));
  HP.plan = plan; HP.v3 = v3;
  HP.layers = { walls: true, floors: true, fixtures: true, openings: true, labels: true, ref: true, bg: true, fittings: true, solids: true, furniture: true }; Object.keys(HP.SYS).forEach(k => HP.layers[k] = true);
  let tab = 'props', tableTab = 'walls', sel = null, dlgTool = null;

  // ---------- aviso ----------
  let tt = 0;
  HP.toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3200); };
  const modal = (title, html) => { $('#mTitle').textContent = title; $('#mBody').innerHTML = html; $('#modal').hidden = false; };
  const closeModal = () => { $('#modal').hidden = true; };
  // diálogos propios (el navegador de vista previa bloquea prompt/confirm)
  HP.ask = (title, label, value, ok) => new Promise(res => {
    modal(title, `<div class="fg"><label class="full">${HP.esc(label)}<input type="text" id="askV" value="${HP.esc(value ?? '')}"></label></div><div class="btns"><button class="btn pri" id="askOk">${HP.esc(ok || 'Aceptar')}</button><button class="btn" id="askNo">Cancelar</button></div>`);
    const i = $('#askV'); setTimeout(() => { i.focus(); i.select(); }, 30); let done = false;
    const fin = v => { if (done) return; done = true; closeModal(); res(v); };
    $('#askOk').onclick = () => fin(i.value); $('#askNo').onclick = () => fin(null);
    i.onkeydown = e => { if (e.key === 'Enter') fin(i.value); if (e.key === 'Escape') fin(null); };
    HP._askCancel = () => fin(null);
  });
  HP.confirmBox = (title, msg, ok) => new Promise(res => {
    modal(title, `<p>${HP.esc(msg)}</p><div class="btns"><button class="btn pri" id="cfOk">${HP.esc(ok || 'Continuar')}</button><button class="btn" id="cfNo">Cancelar</button></div>`);
    let done = false; const fin = v => { if (done) return; done = true; closeModal(); res(v); };
    $('#cfOk').onclick = () => fin(true); $('#cfNo').onclick = () => fin(false); HP._askCancel = () => fin(false);
  });
  $('#mClose').onclick = () => { if (HP._askCancel) { const f = HP._askCancel; HP._askCancel = null; f(); } closeModal(); }; $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

  // ---------- herramientas ----------
  const I = {
    select: 'M5 3l13 7.5-5.5 1.5L10 18z', pan: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
    wall: 'M3 8h18v7H3zM7 8l-3 7M12 8l-3 7M17 8l-3 7M21 9l-2.5 6', room: 'M4 4h16v16H4zM4 4h16v2.5H4z',
    door: 'M4 20h16M6 20V5l7 1.5V20M6 5a13 13 0 0 1 13 13M10.5 13h.01', window: 'M4 4h16v16H4zM12 4v16M4 12h16',
    floor: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18', pipe: 'M2 8h11a6 6 0 0 1 6 6v8M2 14h10a1 1 0 0 1 1 1v7',
    riser: 'M10 2v20M14 2v20M7 2h10M7 22h10M10 9h4M10 15h4', fixture: 'M7 3h8v5H7zM5 8h13a6 6 0 0 1-6 6H9zM9.5 14l-1 6h6l-1-6',
    dim: 'M4 6v12M20 6v12M4 12h16M7 9l-3 3 3 3M17 9l3 3-3 3', text: 'M5 7V4h14v3M12 4v16M9 20h6',
    erase: 'M20 20H9l-5-5L14 5l6 6-9 9M14 5l5 5', calib: 'M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2'
  };
  // iconos adicionales (columnas, sólidos y acciones de la cinta)
  const I2 = {
    column: 'M8 3h8v18H8z M6 3h12 M6 21h12', reja: 'M3 5h18v14H3z M7 5v14 M11 5v14 M15 5v14 M3 12h18', solid: 'M12 3l7 4v10l-7 4-7-4V7z M12 11l7-4 M12 11v10 M12 11L5 7',
    furniture: 'M4 11v5h16v-5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2zM6 16v3M18 16v3', copy: 'M9 9h10v10H9z M5 15V5h10', rotate: 'M20 12a8 8 0 1 1-2.3-5.6 M20 4v4h-4', tables: 'M3 4h18v16H3z M3 10h18 M9 4v16'
  };
  const ic = id => I[id] || I2[id];
  // dos barras independientes: Arquitectura y Redes
  const GRP = { A: [['wall', 'Muro'], ['room', 'Recinto'], ['door', 'Puerta'], ['window', 'Ventana'], ['reja', 'Reja'], ['floor', 'Piso'], ['furniture', 'Mobiliario'], ['column', 'Columna'], ['solid', 'Sólido']], R: [['pipe', 'Tubería'], ['riser', 'Bajante'], ['fixture', 'Aparato']] };
  const BAR = { A: 'Arquitectura', R: 'Redes' };
  ['A', 'R'].forEach(k => {
    $('#tools' + k).innerHTML = `<div class="tstrip"><button class="tcol" title="Ocultar la barra de ${BAR[k]}">‹</button><div class="tgrp">${BAR[k]}</div></div><div class="tbody">` + GRP[k].map(([id, l]) =>
      `<button class="tool" data-tool="${id}" title="${l}"><svg viewBox="0 0 24 24"><path d="${ic(id)}"/></svg>${l}</button>`).join('') + '</div>';
  });
  // barra de edición bajo la línea verde: edición, anotación y capas
  const rbTool = (id, l) => `<button class="rb" data-tool="${id}" title="${l}"><svg viewBox="0 0 24 24"><path d="${ic(id)}"/></svg>${l}</button>`;
  const rbAct = (a, l) => `<button class="rb" data-act="${a}" title="${l}"><svg viewBox="0 0 24 24"><path d="${ic(a)}"/></svg>${l}</button>`;
  $('#ribbon').innerHTML = [['select', 'Seleccionar'], ['pan', 'Mover'], ['erase', 'Borrar']].map(([id, l]) => rbTool(id, l)).join('') +
    `<span class="rsep"></span>` + rbAct('copy', 'Copiar') + rbAct('rotate', 'Girar') + `<button class="rb" data-act="viewrot" title="Gira la vista del plano 90° (no cambia el dibujo)"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/></svg>Girar plano</button>` +
    `<span class="rsep"></span>` + [['dim', 'Acotar'], ['text', 'Texto'], ['calib', 'Escalar']].map(([id, l]) => rbTool(id, l)).join('') +
    `<span class="rsep"></span><div class="menu"><button class="rb" data-tab="lay" title="Mostrar u ocultar muros, redes, aparatos y más"><svg viewBox="0 0 24 24"><path d="M12 3 3 8l9 5 9-5z"/><path d="m3 13 9 5 9-5"/></svg>Capas</button><div class="dd lay" id="mLay"></div></div>` +
    `<span class="rsep"></span>` + `<button class="rb" data-tab="tables" title="Ver tablas de cantidades"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM4 10h16M10 5v14"/></svg>Tablas</button>` +
    `<span class="rsep"></span><button class="rb" data-tab="props" title="Ver propiedades del elemento seleccionado o del proyecto"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>Propiedades</button><button class="rb" data-tab="review" title="Ver revisión y alertas del proyecto"><svg viewBox="0 0 24 24"><path d="M5 12l4 4 10-10"/></svg>Revisión<i id="nWarn"></i></button>`;
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('#bInfo').onclick = () => { HP.emit('select', null); showTab('props'); };
  // cada barra izquierda se pliega con su pestaña propia (muestra su nombre cuando está oculta)
  const BAR_KEY = { A: 'civila3d.barAoff', R: 'civila3d.barRoff' };
  const setBar = (k, off) => { document.body.classList.toggle('off' + k, off); try { off ? localStorage.setItem(BAR_KEY[k], '1') : localStorage.removeItem(BAR_KEY[k]); } catch (e) {} };
  ['A', 'R'].forEach(k => {
    $('#tab' + k).onclick = () => setBar(k, false);
    $('#tools' + k + ' .tcol').onclick = () => setBar(k, true);
    try { if (localStorage.getItem(BAR_KEY[k])) document.body.classList.add('off' + k); } catch (e) {}
  });
  // acciones de la cinta: copiar, girar y abrir la pestaña Tablas
  const showTab = t => {
    tab = t; renderTabs(); renderPanel();
    if (matchMedia('(max-width: 900px)').matches) $('#side').classList.add('open');
    else if (document.body.classList.contains('side-off')) { document.body.classList.remove('side-off'); try { localStorage.removeItem('civila3d.sideOff'); } catch (e) {} }
  };
  // gira 90° la selección alrededor de su centro (muros, cotas, aparatos y sólidos)
  function rotateSel() {
    if (!plan.sel) return HP.toast('Selecciona primero un muro, aparato, sólido o cota para girarlo');
    const { kind, id } = plan.sel, o = HP.findAny(kind, id);
    if (!o) return;
    if (kind === 'fixture') o.rot = ((o.rot || 0) + 90) % 360;
    else if (kind === 'wall' || kind === 'dim') {
      const cx = (o.a.x + o.b.x) / 2, cy = (o.a.y + o.b.y) / 2;
      const R = q => { const x = q.x - cx, y = q.y - cy; return { x: cx - y, y: cy + x }; };
      o.a = R(o.a); o.b = R(o.b);
    } else if (kind === 'solid') {
      const pts = HP.solidPts(o), cx = (Math.min(...pts.map(q => q[0])) + Math.max(...pts.map(q => q[0]))) / 2, cy = (Math.min(...pts.map(q => q[1])) + Math.max(...pts.map(q => q[1]))) / 2;
      HP.rotateSolid(o, 90, cx, cy);
    } else return HP.toast('Este elemento no se gira: las tuberías se ajustan desde sus extremos');
    HP.commit(); plan.dirty = true; renderPanel(); HP.toast('Girado 90°');
  }
  $('#ribbon').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'copy') duplicate(); else if (a === 'rotate') rotateSel(); else if (a === 'tables') showTab('tables'); else if (a === 'viewrot') plan.rotView();
  });
  // globo de información al pasar el cursor (o tocar) el ícono "i"
  const infoTip = document.createElement('div'); infoTip.id = 'infoTip'; document.body.appendChild(infoTip);
  const showTip = i => { infoTip.innerHTML = `<b>${HP.esc(i.dataset.name)}</b>${HP.esc(i.dataset.tip)}`; const r = i.getBoundingClientRect(); infoTip.style.left = Math.max(8, Math.min(innerWidth - 276, r.left + r.width / 2 - 130)) + 'px'; infoTip.style.top = Math.max(8, r.top - infoTip.offsetHeight - 10) + 'px'; infoTip.classList.add('on'); };
  document.addEventListener('mouseover', e => { const i = e.target.closest && e.target.closest('.inf'); if (i) showTip(i); });
  document.addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('.inf')) infoTip.classList.remove('on'); });
  document.addEventListener('click', e => { const i = e.target.closest && e.target.closest('.inf'); if (i) { showTip(i); setTimeout(() => infoTip.classList.remove('on'), 3500); } });
  function setTitle() { document.title = 'Civil A3D'; }
  const sysOpts = sel => Object.entries(HP.SYS).map(([k, s]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${s.short} · ${s.name}</option>`).join('');
  const dOpts = d => HP.DIAMS.map(v => `<option value="${v}" ${v == d ? 'selected' : ''}>Ø ${HP.fmtD(v)}</option>`).join('');
  const matOpts = (M, m) => Object.entries(M).map(([k, n]) => `<option value="${k}" ${k === m ? 'selected' : ''}>${n}</option>`).join('');
  const fixOpts = f => Object.entries(HP.FIXCAT).map(([c, cn]) => `<optgroup label="${cn}">` + Object.entries(HP.FIX).filter(([, t]) => t.cat === c).map(([k, t]) => `<option value="${k}" ${k === f ? 'selected' : ''}>${t.name}</option>`).join('') + '</optgroup>').join('');
  const styOpts = (M, v) => Object.entries(M).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('');
  const frOpts = v => Object.entries(HP.FRAME).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n[0]}</option>`).join('');
  const lvOpts = v => HP.P.levels.map(l => `<option value="${l.id}" ${l.id === v ? 'selected' : ''}>${HP.esc(l.name)}</option>`).join('');
  const TO = {
    wall: { t: 0.15, h: 0, mat: 'pintura', col: '#f3efe6', mat2: 'ladrillo' }, room: { t: 0.12, h: 0, mat: 'pintura', col: '#f3efe6', mat2: 'pintura', withFloor: true, fmat: 'ceramica' },
    door: { w: 0.9, oh: 2.1, style: 'tablero', frame: 'madera' }, window: { w: 1.2, oh: 1.1, sill: 0.9, style: 'corrediza', frame: 'aluminio' }, floor: { mat: 'ceramica' },
    pipe: { sys: 'SAN', d: 4, slope: 2, z: -0.4, col: '' }, riser: { sys: 'SAN', d: 4, zTop: 2.4, zBot: -0.4, toLv: 'manual' },
    fixture: { fix: 'inodoro' }, furniture: { fix: 'cama' }, dim: { off: 0.5 },
    column: { w: 0.3, l: 0.3, h: 0, round: false, col: '#d9d4c7' },
    reja: { tipo: 'ventana', h: 1.1, z: 0, sz: 0.012, sp: 0.12, col: '#3d4447' },
    solid: { fig: 'caja', w: 0.5, l: 0.5, h: 0.5, hollow: false, t: 0.05, col: '#b9c4c0' }
  };
  try { Object.assign(TO, JSON.parse(localStorage.getItem('civila3d.tools') || '{}')); } catch (e) {}
  const N = (k, v, step, lbl, w) => `<label>${lbl} <input type="number" data-o="${k}" value="${v}" step="${step}" style="${w ? 'width:' + w + 'px' : ''}"></label>`;
  function optbar() {
    const t = plan.tool, o = TO[t] || {}; let h = '';
    const tip = () => '';
    switch (t) {
      case 'select': h = `<span class="ttl">Seleccionar</span>${tip('Toca un elemento para editarlo · arrastra para moverlo · arrastra las asas naranjas para cambiar extremos · arrastra el vacío para desplazarte')}`; break;
      case 'pan': h = `<span class="ttl">Mover vista</span>${tip('Arrastra para desplazar · rueda o pellizco para zoom')}`; break;
      case 'erase': h = `<span class="ttl">Borrar</span>${tip('Toca el elemento que quieres eliminar')}`; break;
      case 'wall': case 'room':
        h = `<span class="ttl">${t === 'wall' ? 'Muro' : 'Recinto'}</span>${N('t', o.t, 0.01, 'Espesor')}${N('h', o.h || HP.curLv().h, 0.05, 'Altura')}<label>Cara A <select data-o="mat">${matOpts(HP.WALLMAT, o.mat)}</select></label>${o.mat === 'pintura' ? `<input type="color" data-o="col" value="${o.col || '#f3efe6'}" title="Color cara A">` : ''}<label>Cara B <select data-o="mat2">${matOpts(HP.WALLMAT, o.mat2 || o.mat)}</select></label>${(o.mat2 || o.mat) === 'pintura' ? `<input type="color" data-o="col2" value="${o.col2 || o.col || '#f3efe6'}" title="Color cara B">` : ''}` +
          (t === 'room' ? `<label class="ck"><input type="checkbox" data-o="withFloor" ${o.withFloor ? 'checked' : ''}> con piso</label><select data-o="fmat">${matOpts(HP.FLOORMAT, o.fmat)}</select>${tip('Dos toques: esquinas opuestas')}` : tip('Cara A = izquierda del sentido de dibujo · doble toque o “Terminar” para cortar'));
        break;
      case 'door': case 'window':
        h = `<span class="ttl">${t === 'door' ? 'Puerta' : 'Ventana'}</span><label>Diseño <select data-o="style">${styOpts(t === 'door' ? HP.DOOR : HP.WIN, o.style)}</select></label><label>Marco <select data-o="frame">${frOpts(o.frame)}</select></label>${N('w', o.w, 0.05, 'Ancho')}${N('oh', o.oh, 0.05, 'Alto')}` + (t === 'window' ? N('sill', o.sill, 0.05, 'Antepecho') : '') + tip('Toca sobre un muro'); break;
      case 'floor': h = `<span class="ttl">Piso</span><label>Acabado <select data-o="mat">${matOpts(HP.FLOORMAT, o.mat)}</select></label>${tip('Dos toques: esquinas opuestas')}`; break;
      case 'pipe': {
        const S = HP.SYS[o.sys];
        h = `<span class="ttl" style="color:${S.color}">● Tubería</span><label>Sistema <select data-o="sys">${sysOpts(o.sys)}</select></label><label>Diámetro <select data-o="d">${dOpts(o.d)}</select></label>` +
          (S.gravity ? N('slope', o.slope, 0.5, 'Pendiente %', 60) : '') + N('z', o.z, 0.05, 'Cota inicial (m)', 70) + `<label>Color <input type="color" data-o="col" value="${o.col || HP.sysColor(o.sys)}"></label>` + (o.col ? `<button class="chip" data-o-reset="col">Color del sistema</button>` : '') + tip('Dibuja en el sentido del flujo · empieza en la salida (punto café) de un aparato');
        break;
      }
      case 'riser': h = `<span class="ttl">Bajante / vertical</span><label>Sistema <select data-o="sys">${sysOpts(o.sys)}</select></label><label>Diámetro <select data-o="d">${dOpts(o.d)}</select></label>${N('zTop', o.zTop, 0.1, 'Cota inicio', 64)}<label>Baja hasta <select data-o="toLv"><option value="manual">cota manual</option>${lvOpts(o.toLv)}</select></label>${o.toLv === 'manual' || !o.toLv ? N('zBot', o.zBot, 0.1, 'Cota final', 64) : ''}${tip('Cotas relativas al piso activo · elige un piso y llega sola a su red')}`; break;
      case 'fixture': h = `<span class="ttl">Aparato</span><label>Tipo <select data-o="fix">${fixOpts(o.fix)}</select></label>${tip('Toca cerca de un muro: el aparato se apoya y gira solo')}`; break;
      case 'reja':
        h = `<span class="ttl">Reja</span>${N('h', o.h, 0.05, 'Altura (m)', 70)}${N('z', o.z, 0.05, 'Altura base (m)', 70)}${N('sp', o.sp, 0.01, 'Separación (m)', 70)}`;
        break;
      case 'column':
        h = `<span class="ttl">Columna</span><label class="ck"><input type="checkbox" data-o="round" ${o.round ? 'checked' : ''}> redonda</label>${N('w', o.w, 0.05, o.round ? 'Diámetro (m)' : 'Ancho (m)', 80)}${o.round ? '' : N('l', o.l, 0.05, 'Largo (m)', 80)}${N('h', o.h || HP.curLv().h, 0.05, 'Altura (m)', 80)}<label>Color <input type="color" data-o="col" value="${o.col}"></label>${tip('Toca el plano donde va el centro de la columna')}`;
        break;
      case 'solid': {
        const f = o.fig || 'caja', hol = ['caja', 'cilindro', 'prisma', 'piramide', 'esfera'].includes(f);
        h = `<span class="ttl">Sólido</span><label>Figura <select data-o="fig">${Object.entries(HP.SOLFIG).map(([k, n]) => `<option value="${k}" ${k === f ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` +
          N('w', o.w, 0.05, f === 'esfera' || f === 'cilindro' ? 'Diámetro (m)' : 'Ancho (m)', 80) + (f === 'caja' ? N('l', o.l, 0.05, 'Largo (m)', 80) : '') + (f === 'esfera' ? '' : N('h', o.h, 0.05, 'Altura (m)', 80)) +
          (hol ? `<label class="ck"><input type="checkbox" data-o="hollow" ${o.hollow ? 'checked' : ''}> hueco</label>` + (o.hollow ? N('t', o.t, 0.01, 'Espesor pared (m)', 80) : '') : '') +
          `<label>Color <input type="color" data-o="col" value="${o.col}"></label>${tip('Toca el plano donde va el centro del sólido')}`;
        break;
      }
      case 'furniture': h = `<span class="ttl">Mobiliario</span>${tip('Elige el mueble en el cuadro y toca el plano para colocarlo')}`; break;
      case 'dim': h = `<span class="ttl">Cota</span>${N('off', o.off, 0.1, 'Separación')}${tip('Dos toques: inicio y fin')}`; break;
      case 'text': h = `<span class="ttl">Texto</span>${tip('Toca donde quieres el rótulo')}`; break;
      case 'calib': h = `<span class="ttl">Escalar imagen de fondo</span>${tip('Toca dos puntos de una medida conocida del plano y escribe la distancia real')}`; break;
    }
    $('#optbar').innerHTML = h;
    plan.opt = Object.assign({}, o);
  }
  const optChange = e => {
    const k = e.target.dataset.o; if (!k) return; const t = plan.tool, o = TO[t] = TO[t] || {};
    let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (e.target.type === 'number' || k === 'd') v = parseFloat(String(v).replace(',', '.'));
    o[k] = v;
    if (k === 'sys') { const S = HP.SYS[v]; o.d = S.d; o.col = ''; if (t === 'pipe') { o.slope = S.slope; o.z = S.z; } if (t === 'riser') { o.zTop = v === 'VEN' ? -0.3 : 2.4; o.zBot = v === 'VEN' ? 3.0 : -0.4; } }
    if (k === 'style') { if (t === 'window') { const d = { celosia: [0.6, 0.5, 1.6], fija: [1.6, 1.3, 0.8], proyectante: [1.0, 0.9, 1.1] }[v]; if (d) { o.w = d[0]; o.oh = d[1]; o.sill = d[2]; } } else if (v === 'doble') o.w = 1.4; else if (v === 'bano') o.w = 0.7; }
    try { localStorage.setItem('civila3d.tools', JSON.stringify(TO)); } catch (er) {}
    optbar(); plan.dirty = true; if (dlgTool) renderDlg();
  };
  const optClick = e => { const r = e.target.dataset.oReset; if (r) { TO[plan.tool][r] = ''; optbar(); if (dlgTool) renderDlg(); } };
  $('#optbar').addEventListener('change', optChange);
  $('#optbar').addEventListener('click', optClick);

  // ---------- diálogo de opciones de cada herramienta (reemplaza la barra superior) ----------
  const DLG = { wall: 'Muro', room: 'Recinto', door: 'Puerta', window: 'Ventana', reja: 'Reja', floor: 'Piso', pipe: 'Tubería', riser: 'Bajante', fixture: 'Aparato', furniture: 'Mobiliario', column: 'Columna', solid: 'Sólido', dim: 'Cota' };
  const DLG_TOOLS = Object.keys(DLG);
  const BASE_OPEN = '<path d="M0 22H10M30 22H40" stroke-width="2.4"/>';
  const ILL_DOOR = {
    tablero: '<path d="M10 22V6"/><path d="M10 6A16 16 0 0 1 26 22" stroke-dasharray="2 2"/><path d="M14 10h8M14 14h8M14 18h8" stroke-width=".7"/>',
    lisa: '<path d="M10 22V6"/><path d="M10 6A16 16 0 0 1 26 22" stroke-dasharray="2 2"/>',
    vidriera: '<path d="M10 22V6"/><path d="M12.5 22V8" stroke-width=".7"/><path d="M10 6A16 16 0 0 1 26 22" stroke-dasharray="2 2"/>',
    doble: '<path d="M10 22V6M30 22V6"/><path d="M10 6A16 16 0 0 1 26 22M30 6A16 16 0 0 0 14 22" stroke-dasharray="2 2"/>',
    corrediza: '<path d="M10 18h20M10 21h20" stroke-width="1.4"/>',
    metalica: '<path d="M10 22V6" stroke-width="3"/><path d="M10 6A16 16 0 0 1 26 22" stroke-dasharray="2 2"/>',
    bano: '<path d="M10 22V6"/><path d="M10 6A16 16 0 0 1 26 22" stroke-dasharray="2 2"/><path d="M14 9h8M14 13h8M14 17h8" stroke-width=".7"/>',
    reja: '<path d="M10 22V6"/><path d="M10 6A16 16 0 0 1 26 22" stroke-dasharray="2 2"/><path d="M13 8v14M16 8v14M19 8v14M22 8v14M25 8v14" stroke-width=".7"/>'
  };
  const ILL_WIN = {
    corrediza: '<path d="M10 20H30M10 23H30"/>', batiente: '<path d="M10 22H30"/><path d="M10 22L20 14L30 22" stroke-dasharray="2 2"/>',
    fija: '<path d="M10 19H30M10 22H30"/>', celosia: '<path d="M10 16H30M10 18.5H30M10 21H30M10 23.5H30" stroke-width=".9"/>',
    proyectante: '<path d="M10 22L30 15M10 22H30" stroke-dasharray="2 2"/>',
    reja: '<path d="M10 22H30"/><path d="M13 16v8M16 16v8M19 16v8M22 16v8M25 16v8M28 16v8" stroke-width=".8"/>'
  };
  const ILL_SOL = {
    caja: '<rect x="8" y="9" width="24" height="16"/>', cilindro: '<ellipse cx="20" cy="10" rx="10" ry="3"/><path d="M10 10v12M30 10v12M10 22a10 3 0 0 0 20 0"/>',
    prisma: '<path d="M20 6L34 24H6z"/>', piramide: '<path d="M8 24L20 6L32 24Z"/><path d="M20 6v18" stroke-dasharray="2 2"/>',
    esfera: '<circle cx="20" cy="15" r="9"/><path d="M11 15a9 3 0 0 0 18 0" stroke-dasharray="2 2"/>'
  };
  const illGrid = (kind, map, cur, art, base) => `<div class="lib">${Object.entries(map).map(([k, n]) =>
    `<button class="libi ${cur === k ? 'on' : ''}" data-ill="${kind}:${k}" title="${HP.esc(n)}"><svg viewBox="0 0 40 30">${base || ''}${art[k] || ''}</svg><span>${HP.esc(n)}</span></button>`).join('')}</div>`;
  const fixGrid = (sel, cats) => Object.entries(HP.FIXCAT).filter(([c]) => cats.includes(c)).map(([c, cn]) => `<div class="dlgsub">${cn}</div><div class="lib">${Object.entries(HP.FIX).filter(([, T]) => T.cat === c).map(([k, T]) =>
    `<button class="libi ${sel === k ? 'on' : ''}" data-ill="fix:${k}" title="${HP.esc(T.name)}"><svg viewBox="${-T.w / 2 - 0.08} ${-T.l / 2 - 0.08} ${T.w + 0.16} ${T.l + 0.16}"><g transform="scale(1,-1)" fill="#fff" stroke="#17695a" stroke-width="${Math.max(T.w, T.l) / 60}">${T.sym}</g></svg><span>${HP.esc(T.name)}</span></button>`).join('')}</div>`).join('');
  function dlgHTML(t) {
    const grid = t === 'door' ? illGrid('door', Object.fromEntries(Object.entries(HP.DOORDEF).map(([k, v]) => [k, v.name])), TO.door.style, Object.fromEntries(Object.entries(HP.DOORDEF).map(([k, v]) => [k, v.ico])), BASE_OPEN)
      : t === 'reja' ? illGrid('reja', Object.fromEntries(Object.entries(HP.REJA).map(([k, v]) => [k, v.name])), TO.reja.tipo, Object.fromEntries(Object.entries(HP.REJA).map(([k, v]) => [k, v.ico])), '') : t === 'window' ? illGrid('window', HP.WIN, TO.window.style, ILL_WIN, BASE_OPEN)
      : t === 'fixture' ? fixGrid(TO.fixture && TO.fixture.fix, ['san', 'coc', 'red']) : t === 'furniture' ? fixGrid(TO.furniture.fix, ['mob']) : t === 'solid' ? illGrid('solid', HP.SOLFIG, TO.solid.fig, ILL_SOL, '') : '';
    return `<div class="dlgbar">${$('#optbar').innerHTML}</div>${grid}<div class="btns"><button class="btn pri" data-dlg="ok">Aceptar</button></div>`;
  }
  function renderDlg() { optbar(); $('#mBody').innerHTML = dlgHTML(dlgTool); }
  function openDlg(t) { dlgTool = t; $('#mTitle').textContent = DLG[t] + ' · opciones'; renderDlg(); $('#modal').hidden = false; }
  $('#mBody').addEventListener('change', e => { if (dlgTool && !$('#modal').hidden) optChange(e); });
  $('#mBody').addEventListener('click', e => {
    if (!dlgTool || $('#modal').hidden) return;
    if (e.target.closest('[data-dlg="ok"]')) { dlgTool = null; $('#modal').hidden = true; return; }
    const b = e.target.closest('[data-ill]');
    if (b) { const [k, v] = b.dataset.ill.split(':'); optChange({ target: { dataset: { o: k === 'fix' ? 'fix' : k === 'solid' ? 'fig' : k === 'reja' ? 'tipo' : 'style' }, type: 'select-one', value: v } }); return; }
    optClick(e);
  });
  $('#mClose').addEventListener('click', () => { dlgTool = null; });
  function setTool(t) {
    plan.setTool(t); $$('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    $('#plan').style.cursor = t === 'select' ? 'default' : t === 'pan' ? 'grab' : 'crosshair';
    // herramientas de dibujo: el cuadro de opciones aparece al elegirlas; al aceptar, el puntero queda activo
    if (DLG_TOOLS.includes(t)) openDlg(t); else { dlgTool = null; optbar(); }
    if (t !== 'select' && t !== 'pan' && $('#views').classList.contains('v-3d')) setView(innerWidth > 900 ? 'split' : '2d');
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
  HP.on('chain', () => optbar());
  HP.on('tool', t => setTool(t));

  // ---------- vistas ----------
  function setView(v) {
    $('#views').className = 'v-' + v; $$('#viewseg button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    plan.dirty = true; v3.dirty = true;
    setTimeout(() => { if (v !== '2d') v3.fit(); if (v !== '3d' && !plan._fitted) { plan.fit(); plan._fitted = true; } }, 30);
  }
  $('#viewseg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); });
  $('#modeseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; v3.opts.mode = b.dataset.m; $$('#modeseg button').forEach(x => x.classList.toggle('on', x === b)); v3.dirty = true; });
  $('#camseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; v3.setView(b.dataset.c); });
  $('#navseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; v3.nav = b.dataset.nav; $$('#navseg button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#rCut').oninput = e => { v3.opts.cut = +e.target.value; $('#oCut').textContent = (+e.target.value).toFixed(2) + ' m'; v3.dirty = true; };
  $('#rFloor').oninput = e => { v3.opts.floorAlpha = +e.target.value; v3.dirty = true; };
  $('#cLbl').onchange = e => { v3.opts.labels = e.target.checked; v3.dirty = true; };
  $('#cPersp').onchange = e => { v3.cam.persp = e.target.checked; v3.dirty = true; };
  $('#cEdges').onchange = e => { v3.opts.edges = e.target.checked; v3.dirty = true; };
  $('#cShadow').onchange = e => { v3.opts.shadows = e.target.checked; v3.dirty = true; };
  $('#cTerrain').onchange = e => { v3.opts.terrain = e.target.checked; v3.dirty = true; };
  $('#cFit').onchange = e => { v3.opts.fittings = e.target.checked; v3.dirty = true; };
  $('#cDepth').onchange = e => { v3.opts.depth = e.target.checked; v3.dirty = true; };
  // escala real: 96 px por pulgada → 3779.5 px por metro a 1:1
  const PXM = 3779.5;
  $('#sScale').onchange = e => { const sc = +e.target.value; HP.P.settings.scale = sc; plan.view.k = PXM / sc; plan.dirty = true; HP.toast(`Planta a escala 1:${sc} en pantalla (a 100 % de zoom del navegador). El SVG y el PDF salen a esa escala.`); };
  setInterval(() => { const t = '≈1:' + Math.round(PXM / plan.view.k); if ($('#stScale').textContent !== t) $('#stScale').textContent = t; }, 400);
  $('#cFurn').onchange = e => { v3.opts.show.furniture = e.target.checked; v3.dirty = true; };
  $('#sLv').onchange = e => { v3.opts.levels = e.target.value; v3.dirty = true; };
  $('#m3dopt').addEventListener('click', e => e.stopPropagation());
  // ---------- pisos ----------
  function renderLevels() {
    $('#lvbar').innerHTML = HP.P.levels.map(l => `<button data-lv="${l.id}" class="${l.id === HP.P.cur ? 'on' : ''}" title="${HP.esc(l.name)} · N+${l.z.toFixed(2)}">${HP.esc(l.name)}<small>+${l.z.toFixed(2)}</small></button>`).join('') +
      `<button data-lv="+" title="Agregar piso">＋ Piso</button>` + (HP.P.levels.length > 1 ? `<button data-lv="ghost" class="gh ${plan.ghostAll ? 'on' : ''}" title="Ver los demás pisos en tenue">Ver otros<small>${plan.ghostAll ? 'activado' : 'apagado'}</small></button>` : '');
    // selector de pisos del 3D: todos, uno solo o hasta uno
    const sl = $('#sLv'), cur = v3.opts.levels;
    let h = '<option value="all">Todos los pisos</option>' + HP.P.levels.map(l => `<option value="only:${l.id}">Solo ${HP.esc(l.name)}</option>`).join('');
    HP.P.levels.slice(1, -1).forEach(l => h += `<option value="upto:${l.id}">Hasta ${HP.esc(l.name)}</option>`);
    sl.innerHTML = h; sl.value = [...sl.options].some(o => o.value === cur) ? cur : 'all';
    if (sl.value !== cur) v3.opts.levels = sl.value;
  }
  $('#lvbar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lv === '+') return addLevelDialog();
    if (b.dataset.lv === 'ghost') { plan.ghostAll = !plan.ghostAll; renderLevels(); plan.dirty = true; return; }
    HP.P.cur = b.dataset.lv; plan.finishChain(); HP.emit('select', null);
    if (/^only:/.test(v3.opts.levels)) v3.opts.levels = 'only:' + HP.P.cur; // el 3D sigue al piso que estás dibujando
    renderLevels(); plan.dirty = true; v3.dirty = true; optbar();
  });
  function addLevelDialog() {
    const last = HP.P.levels[HP.P.levels.length - 1], n = HP.P.levels.length + 1;
    modal('Agregar piso', `<div class="fg"><label>Nombre<input type="text" id="nlN" value="Piso ${n}"></label><label>Altura libre (m)<input type="number" id="nlH" step="0.05" value="${last.h}"></label>
      <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="nlW" checked> Copiar los muros exteriores del piso activo</label>
      <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="nlA"> Copiar todos los muros, puertas y ventanas</label></div>
      <p class="small">El nuevo piso queda a N+${(last.z + last.h).toFixed(2)}. Las bajantes de otros pisos se ven punteadas para conectarlas.</p><div class="btns"><button class="btn pri" id="nlGo">Crear piso</button></div>`);
    $('#nlGo').onclick = () => {
      const id = HP.uid('L'), h = +$('#nlH').value || 2.6, src = HP.P.cur;
      HP.P.levels.push({ id, name: $('#nlN').value || 'Piso ' + n, z: 0, h }); HP.restack();
      if ($('#nlW').checked || $('#nlA').checked) {
        const all = $('#nlA').checked, map = {};
        const ws = HP.P.walls.filter(w => w.lv === src);
        const ext = all ? ws : ws.filter(w => w.t >= 0.149 || w.mat2 === 'ladrillo');
        ext.forEach(w => { const c = HP.clone(w); c.id = HP.uid('w'); c.lv = id; c.h = h; map[w.id] = c.id; HP.P.walls.push(c); });
        if (all) HP.P.openings.filter(o => map[o.wall]).forEach(o => { const c = HP.clone(o); c.id = HP.uid('o'); c.wall = map[o.wall]; c.lv = id; if (c.type === 'door' && c.w > 0.95) return; HP.P.openings.push(c); });
      }
      HP.P.cur = id; closeModal(); HP.commit(); renderLevels(); plan.dirty = true; v3.fit(); HP.toast('Piso creado: ' + HP.curLv().name);
    };
  }
  $('#bFit3d').onclick = () => v3.fit();
  $('#bFit2d').onclick = () => plan.fit();

  // ---------- barra de estado ----------
  HP.on('cursor', w => { $('#stXY').textContent = `x ${w.x.toFixed(2)} · y ${w.y.toFixed(2)} m`; });
  const st = () => HP.P.settings;
  $('#sGrid').onchange = e => { st().grid = e.target.checked; plan.dirty = true; };
  $('#sOrtho').onchange = e => { st().ortho = e.target.checked; };
  $('#sOsnap').onchange = e => { st().osnap = e.target.checked; };
  $('#sStep').onchange = e => { st().snap = +e.target.value; };
  const syncStatus = () => { if (!localStorage.getItem('civila3d.snap1')) { st().snap = 0.01; try { localStorage.setItem('civila3d.snap1', '1'); } catch (e) {} } setTitle(); $('#sScale').value = String(st().scale || 50); $('#sGrid').checked = st().grid; $('#sOrtho').checked = st().ortho; $('#sOsnap').checked = st().osnap; $('#sStep').value = String(st().snap); };

  // ---------- selección ----------
  HP.on('select', ref => {
    sel = ref && HP.findAny(ref.kind, ref.id) ? ref : null;
    plan.select(sel); v3.sel = sel; v3.dirty = true;
    if (tab !== 'tables' || !sel) { tab = sel ? 'props' : tab; }
    renderTabs(); renderPanel();
    if (sel && innerWidth <= 900 && tab === 'props') $('#side').classList.add('open');
  });
  HP.on('change', () => { renderLevels(); plan._udCache = HP.computeUD(); plan.dirty = true; v3.dirty = true; if (sel && !HP.findAny(sel.kind, sel.id)) sel = null; renderPanel(); updWarn(); });
  HP.on('live', () => { v3.dirty = true; });
  HP.on('load', () => { renderLevels(); sel = null; plan.sel = null; v3.sel = null; $('#pname').value = HP.P.name; plan._udCache = HP.computeUD(); syncStatus(); plan.fit(); v3.fit(); renderPanel(); updWarn(); });

  // ---------- panel ----------
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; renderTabs(); renderPanel(); });
  function renderTabs() { $$('#tabs button, #ribbon [data-tab]').forEach(b => b.classList.toggle('on', (b.dataset.t || b.dataset.tab) === tab)); }
  function updWarn() { const n = HP.checks().list.filter(c => c.lvl !== 'ok').length; $('#nWarn').textContent = n || ''; }
  function renderPanel() {
    const el = $('#panel');
    if (tab === 'props') el.innerHTML = sel ? propsHTML() : projectHTML();
    else if (tab === 'tables') el.innerHTML = tablesHTML();
    else if (tab === 'review') el.innerHTML = reviewHTML();
    else if (tab === 'lib') el.innerHTML = libHTML();
    else el.innerHTML = layersHTML();
  }
  const fmt = (v, d) => (v === undefined || v === null || isNaN(v)) ? '–' : (+v).toFixed(d ?? 2);
  const inp = (f, v, step, lbl, full) => `<label class="${full ? 'full' : ''}">${lbl}<input type="number" step="${step}" data-f="${f}" value="${fmt(v, 3).replace(/\.?0+$/, '') || 0}"></label>`;
  const ro = (lbl, v, full) => `<label class="${full ? 'full' : ''}">${lbl}<div class="ro">${v}</div></label>`;

  function projectHTML() {
    const P = HP.P, q = HP.quantities();
    const tl = Object.values(q.pipes).reduce((s, t) => s + t.len, 0);
    const L = HP.curLv();
    return `<div class="card"><h3>Piso activo</h3><div class="fg"><label>Nombre<input type="text" data-lvf="name" value="${HP.esc(L.name)}"></label><label>Altura libre (m)<input type="number" step="0.05" data-lvf="h" value="${L.h}"></label>
      ${ro('Nivel de piso', 'N+' + L.z.toFixed(2))}${ro('Pisos del proyecto', HP.P.levels.length)}</div><div class="btns"><button class="btn" data-a="lvadd">Agregar piso</button><button class="btn" data-a="autodim">Acotar este piso</button>${HP.P.levels.length > 1 ? '<button class="btn del" data-a="lvdel">Eliminar este piso</button>' : ''}</div></div>
      <div class="card"><h3>Datos del plano (rótulo)</h3><div class="fg">${[['cliente', 'Cliente / propietario'], ['direccion', 'Dirección'], ['disenador', 'Diseñó'], ['matricula', 'Matrícula profesional'], ['plano', 'Código del plano']].map(([k, l]) => `<label>${l}<input type="text" data-inf="${k}" value="${HP.esc(HP.P.info[k] || '')}"></label>`).join('')}</div></div>
      <div class="card"><h3>Resumen del proyecto</h3><div class="fg">
      ${ro('Muros', P.walls.length + ' · ' + q.walls.len.toFixed(1) + ' m')}${ro('Tuberías', P.pipes.length + ' · ' + tl.toFixed(1) + ' m')}
      ${ro('Aparatos', P.fixtures.length)}${ro('Puertas / ventanas', P.openings.length)}</div></div>
      <div class="card"><h3>Convenciones</h3><div class="legend">${Object.values(HP.SYS).map(s => `<span><i class="sw" style="background:${s.color}"></i>${s.short} · ${s.name}</span>`).join('')}</div></div>
      <div class="card"><h3>Cómo trabajar</h3><div class="small">
      1. <b>Importa tu plano</b> (Archivo → DXF/DWG o imagen) o dibuja con <b>Muro</b> / <b>Recinto</b>.<br>
      2. Ubica <b>Puertas</b>, <b>Ventanas</b>, <b>Pisos</b> y <b>Aparatos</b> (se apoyan solos al muro).<br>
      3. Traza la <b>Tubería</b> desde la salida café de cada aparato, en el sentido del flujo: la cota baja según la pendiente.<br>
      4. Mira el <b>3D</b>, revisa la pestaña <b>Revisión</b> y exporta el <b>Reporte PDF</b> o el <b>DXF</b>.<br><br>
      Atajos: <kbd>Esc</kbd> terminar · <kbd>Supr</kbd> borrar · <kbd>Ctrl</kbd>+<kbd>Z</kbd> deshacer · <kbd>R</kbd> girar aparato · <kbd>Espacio</kbd>+arrastrar mover vista.</div></div>`;
  }
  function propsHTML() {
    const o = HP.findAny(sel.kind, sel.id); if (!o) return projectHTML();
    const del = `<button class="btn" data-a="dup">Duplicar</button><button class="btn del" data-a="del">Eliminar</button>`;
    switch (sel.kind) {
      case 'wall': {
        const L = HP.dist(o.a, o.b), ops = HP.P.openings.filter(x => x.wall === o.id).length;
        return `<div class="card"><h3>Muro ${HP.P.walls.indexOf(o) + 1}</h3><div class="fg">
          ${inp('len', L, 0.01, 'Longitud (m)')}${inp('h', o.h, 0.05, 'Altura (m)')}${inp('t', o.t, 0.01, 'Espesor (m)')}
          <label>Cara A<select data-f="mat">${matOpts(HP.WALLMAT, o.mat)}</select></label>${o.mat === 'pintura' ? `<label>Color A<input type="color" data-f="col" value="${o.col || '#f3efe6'}"></label>` : ''}
          <label>Cara B<select data-f="mat2">${matOpts(HP.WALLMAT, o.mat2 || o.mat)}</select></label>${(o.mat2 || o.mat) === 'pintura' ? `<label>Color B<input type="color" data-f="col2" value="${o.col2 || o.col || '#f3efe6'}"></label>` : ''}
          ${ro('Área neta', (L * o.h - HP.P.openings.filter(x => x.wall === o.id).reduce((s, x) => s + x.w * Math.min(x.h, o.h), 0)).toFixed(2) + ' m²')}${ro('Vanos', ops)}
          ${inp('ax', o.a.x, 0.01, 'Inicio x')}${inp('ay', o.a.y, 0.01, 'Inicio y')}${inp('bx', o.b.x, 0.01, 'Fin x')}${inp('by', o.b.y, 0.01, 'Fin y')}
          </div><div class="btns">${del}</div></div>`;
      }
      case 'opening': {
        const w = HP.wallById(o.wall);
        return `<div class="card"><h3>${o.type === 'door' ? 'Puerta' : 'Ventana'}</h3><div class="fg">
          <label>Tipo<select data-f="type"><option value="door" ${o.type === 'door' ? 'selected' : ''}>Puerta</option><option value="window" ${o.type === 'window' ? 'selected' : ''}>Ventana</option></select></label>
          <label>Diseño<select data-f="style">${styOpts(o.type === 'door' ? HP.DOOR : HP.WIN, o.style)}</select></label><label>Marco<select data-f="frame">${frOpts(o.frame || (o.type === 'door' ? 'madera' : 'aluminio'))}</select></label>
          ${inp('w', o.w, 0.05, 'Ancho (m)')}${inp('h', o.h, 0.05, 'Alto (m)')}${o.type === 'window' ? inp('sill', o.sill, 0.05, 'Antepecho (m)') : inp('open', o.open ?? 35, 5, 'Apertura (°)')}
          ${inp('at', o.at, 0.01, 'Eje desde inicio del muro (m)', true)}${ro('Muro', w ? 'Muro ' + (HP.P.walls.indexOf(w) + 1) + ' · ' + HP.dist(w.a, w.b).toFixed(2) + ' m' : '–', true)}
          </div><div class="btns">${o.type === 'door' ? '<button class="btn" data-a="flip">Invertir giro</button>' : ''}${del}</div></div>`;
      }
      case 'pipe': {
        const S = HP.SYS[o.sys], UD = HP.computeUD()[o.id], i = HP.P.pipes.indexOf(o) + 1;
        const zEdit = o.vert || !S.gravity;
        return `<div class="card"><h3><i class="dot" style="background:${S.color}"></i>${o.vert ? 'Bajante' : 'Tramo'} ${S.short}-${i}</h3><div class="fg">
          <label>Sistema<select data-f="sys">${sysOpts(o.sys)}</select></label><label>Diámetro<select data-f="d">${dOpts(o.d)}</select></label>
          <label>Color<input type="color" data-f="col" value="${HP.pipeColor(o)}"></label>${ro('Piso', HP.esc((HP.lvById(o.lv) || {}).name || ''))}
          ${o.vert ? '' : inp('len', HP.pipeLenH(o), 0.01, 'Longitud planta (m)')}
          ${S.gravity && !o.vert ? inp('slope', o.slope, 0.1, 'Pendiente (%)') : ro('Longitud real', HP.pipeLen(o).toFixed(2) + ' m')}
          ${inp('za', o.za, 0.01, 'Cota inicial (m)')}${zEdit ? inp('zb', o.zb, 0.01, 'Cota final (m)') : ro('Cota final', o.zb.toFixed(3) + ' m')}
          ${ro('Desnivel', (o.za - o.zb).toFixed(3) + ' m')}${S.gravity && !o.vert ? ro('Tubo lleno (Manning n=0.009)', (() => { const h = HP.hyd(o); return `V ${h.V.toFixed(2)} m/s · Q ${h.Q.toFixed(1)} L/s`; })(), true) : ''}
          ${ro('Ø exterior real', (HP.dOut(o.d) * 1000).toFixed(1) + ' mm')}${(() => {
            if (['AF', 'AC'].includes(o.sys)) { const R = HP.supplyCalc(o.sys), r = R && R.rows.find(x => x.p === o); if (!r) return '';
              return ro('Caudal probable', `${r.Q.toFixed(2)} L/s · ${HP.r2(r.uc)} UC`) + ro('Velocidad', `${r.V.toFixed(2)} m/s`) + ro('Pérdidas hf + hm', `${(r.hf + r.hm).toFixed(3)} m`) + ro('Presión fin', `${r.Pout.toFixed(2)} m.c.a.`); }
            if (o.sys === 'SAN' && !o.vert) { const r = HP.sanCalc().find(x => x.p === o); if (!r) return '';
              return ro('Caudal de diseño', `${r.Q.toFixed(2)} L/s`) + ro('Lámina y/D', `${(r.yD * 100).toFixed(0)} %`) + ro('Velocidad real', `${r.V.toFixed(2)} m/s`) + ro('Capacidad a tubo lleno', `${r.Qfull.toFixed(2)} L/s`); }
            return ''; })()}${UD !== undefined ? ro('UD acumuladas', UD) : ro('Longitud real', HP.pipeLen(o).toFixed(2) + ' m')}
          </div><div class="btns">${o.col ? '<button class="btn" data-a="sysc">Color del sistema</button>' : ''}${o.vert ? '' : '<button class="btn" data-a="rev">Invertir sentido</button>'}<button class="btn" data-a="prop">Propagar cotas aguas abajo</button>${del}</div>
          <p class="small">Con pendiente, la cota final se calcula sola: z<sub>fin</sub> = z<sub>ini</sub> − L·S. Las cotas son a la batea respecto al piso terminado (0.00).</p></div>`;
      }
      case 'fixture': {
        const T = HP.FIX[o.type], out = HP.fixOutlet(o);
        return `<div class="card"><h3>${T.name}</h3><div class="fg">
          <label>Tipo<select data-f="type">${fixOpts(o.type)}</select></label>${inp('rot', o.rot || 0, 15, 'Rotación (°)')}
          ${inp('x', o.x, 0.01, 'x (m)')}${inp('y', o.y, 0.01, 'y (m)')}
          ${T.box ? inp('depth', o.depth || 0.8, 0.05, 'Profundidad (m)') : ro('Unidades de descarga', T.ud ? T.ud + ' UD' : '–')}
          ${ro('Ø mínimo sugerido', T.dmin ? HP.fmtD(T.dmin) : '–')}${ro('Salida (x, y)', out.x.toFixed(2) + ', ' + out.y.toFixed(2), true)}
          </div><div class="btns"><button class="btn" data-a="rot90">Girar 90°</button><button class="btn" data-a="dup">Duplicar</button>${T.ud ? '<button class="btn pri" data-a="drawFrom">Trazar desagüe desde aquí</button>' : ''}${del}</div></div>`;
      }
      case 'floor': {
        const a = Math.abs((o.x2 - o.x1) * (o.y2 - o.y1));
        return `<div class="card"><h3>Piso</h3><div class="fg"><label class="full">Acabado<select data-f="mat">${matOpts(HP.FLOORMAT, o.mat)}</select></label>
          ${ro('Dimensiones', Math.abs(o.x2 - o.x1).toFixed(2) + ' × ' + Math.abs(o.y2 - o.y1).toFixed(2) + ' m')}${ro('Área', a.toFixed(2) + ' m²')}</div><div class="btns">${del}</div></div>`;
      }
      case 'solid': {
        const pts = HP.solidPts(o), xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), zs = pts.map(q => q[2]), r = o.r || 0;
        const dim = `${(Math.max(...xs) - Math.min(...xs) + 2 * r).toFixed(2)} × ${(Math.max(...ys) - Math.min(...ys) + 2 * r).toFixed(2)} × ${(Math.max(...zs) - Math.min(...zs) + (o.kind === 'cyl' && Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) > 0.01 ? 2 * r : 0)).toFixed(2)} m`;
        return `<div class="card"><h3><i class="dot" style="background:${o.col}"></i>${HP.esc(o.name)}</h3><div class="fg"><label class="full">Nombre<input type="text" data-f="name" value="${HP.esc(o.name)}"></label>
          <label>Color<input type="color" data-f="col" value="${o.col}"></label>${ro('Capa de origen', HP.esc(o.layer || '—'))}${ro('Dimensiones', dim, true)}${ro('Cota inferior', 'N' + (Math.min(...zs) >= 0 ? '+' : '') + Math.min(...zs).toFixed(2), false)}${ro('Cota superior', 'N+' + Math.max(...zs).toFixed(2))}</div>
          <p class="small">${o.user ? 'Sólido creado en Civil A3D. Puedes girarlo con Girar, copiarlo o eliminarlo.' : 'Elemento importado del DWG (sólido 3D). Se ve en 2D, 3D y en las exportaciones; para editar su forma, modifícalo en AutoCAD y vuelve a importarlo.'}</p><div class="btns">${del}</div></div>`;
      }
      case 'dim': return `<div class="card"><h3>Cota</h3><div class="fg">${ro('Medida', HP.dist(o.a, o.b).toFixed(2) + ' m')}${inp('off', o.off, 0.1, 'Separación (m)')}</div><div class="btns">${del}</div></div>`;
      case 'text': return `<div class="card"><h3>Texto</h3><div class="fg"><label class="full">Texto<input type="text" data-f="t" value="${HP.esc(o.t)}"></label>${inp('h', o.h || 0.2, 0.05, 'Altura (m)')}</div><div class="btns">${del}</div></div>`;
    }
    return '';
  }
  $('#panel').addEventListener('change', e => {
    const f = e.target.dataset.f; if (!f || !sel) return;
    const o = HP.findAny(sel.kind, sel.id); if (!o) return;
    let v = e.target.value; const num = parseFloat(String(v).replace(',', '.'));
    const isNum = e.target.type === 'number' || f === 'd';
    if (isNum && isNaN(num)) return renderPanel();
    if (isNum) v = num;
    if (f === 'len') { const L = sel.kind === 'pipe' ? HP.pipeLenH(o) : HP.dist(o.a, o.b); if (L > 0 && v > 0) { o.b.x = HP.r3(o.a.x + (o.b.x - o.a.x) * v / L); o.b.y = HP.r3(o.a.y + (o.b.y - o.a.y) * v / L); } }
    else if (['ax', 'ay', 'bx', 'by'].includes(f)) o[f[0]][f[1]] = v;
    else o[f] = v;
    if (f === 'h' && sel.kind === 'level') { o.h = v; HP.restack(); }
    if (sel.kind === 'pipe') { if (f === 'sys' && !HP.SYS[v].gravity) o.slope = 0; if (f === 'sys' && HP.SYS[v].gravity && !o.slope && !o.vert) o.slope = HP.SYS[v].slope; HP.normPipe(o); HP.propagate(o); }
    if (sel.kind === 'opening' && f === 'type' && v === 'window' && !o.sill) { o.sill = 0.9; o.h = 1.1; }
    HP.commit();
  });
  $('#panel').addEventListener('click', e => {
    const b = e.target.closest('[data-a],[data-sel],[data-tt],[data-lay],[data-rl],[data-rw]'); if (!b) return;
    if (b.dataset.sel) { const [k, id] = b.dataset.sel.split(':'); HP.emit('select', { kind: k, id }); tab = b.dataset.keep ? tab : tab; renderTabs(); renderPanel(); return; }
    if (b.dataset.tt) { tableTab = b.dataset.tt; renderPanel(); return; }
    if (b.dataset.rw !== undefined) { const li = +b.dataset.rw; HP.ask('Convertir capa en muros', 'Espesor de los muros (m)', '0.15', 'Crear muros').then(v => { const t = parseFloat(String(v || '').replace(',', '.')); if (t > 0) { const n = HP.layerToWalls(li, t, HP.curLv().h); HP.toast(n + ' muros creados desde la capa'); } }); return; }
    const a = b.dataset.a; if (!a) return;
    const o = sel && HP.findAny(sel.kind, sel.id);
    switch (a) {
      case 'slall': HP.solidOff = {}; syncLayers(); renderPanel(); break;
      case 'slnone': HP.solidOff = {}; (HP.P.solids || []).forEach(x => HP.solidOff[x.layer || 'SÓLIDOS'] = true); syncLayers(); renderPanel(); break;
      case 'del': if (o) { HP.removeAny(sel.kind, sel.id); HP.emit('select', null); HP.commit(); } break;
      case 'flip': o.flip = !o.flip; HP.commit(); break;
      case 'sysc': delete o.col; HP.commit(); break;
      case 'dup': duplicate(); break;
      case 'lvdel': delLevel(); break;
      case 'rev': { const t = o.a; o.a = o.b; o.b = t; if (HP.SYS[o.sys].gravity) { o.za = o.zb; HP.normPipe(o); } else { const z = o.za; o.za = o.zb; o.zb = z; } HP.commit(); break; }
      case 'prop': HP.propagate(o); HP.commit(); HP.toast('Cotas propagadas aguas abajo'); break;
      case 'rot90': o.rot = ((o.rot || 0) + 90) % 360; HP.commit(); break;
      case 'drawFrom': { const p = HP.fixOutlet(o); setTool('pipe'); TO.pipe.sys = 'SAN'; TO.pipe.d = Math.max(HP.FIX[o.type].dmin, 1.5); optbar(); plan.chain = { mode: 'line', last: p, z: TO.pipe.z }; plan.hover = p; plan.dirty = true; optbar(); HP.toast('Toca el siguiente punto del desagüe'); if (innerWidth <= 900) $('#side').classList.remove('open'); break; }
      case 'csv': HP.download(HP.safeName() + '_cantidades.csv', HP.exportCSV(), 'text/csv'); break;
      case 'lvadd': addLevelDialog(); break;
      case 'memo': report(); break;
      case 'autodim': { const n = HP.autoDims(); HP.toast(n ? `${n} cotas creadas (ejes de muros y total)` : 'Dibuja muros primero'); break; }
      case 'bgdel': HP.P.bg = null; HP.commit(); break;
      case 'bgcal': setTool('calib'); if (innerWidth <= 900) $('#side').classList.remove('open'); break;
      case 'refdel': HP.P.ref = { segs: [], texts: [], layers: [] }; HP.commit(); renderPanel(); break;
    }
  });
  $('#panel').addEventListener('change', e => {
    const f = e.target.dataset.lvf; if (!f) return; const L = HP.curLv();
    if (f === 'name') L.name = e.target.value || L.name; else { const v = parseFloat(String(e.target.value).replace(',', '.')); if (v > 0) { L.h = v; HP.restack(); } }
    HP.commit(); renderLevels();
  });
  $('#panel').addEventListener('change', e => { const k = e.target.dataset.inf; if (!k) return; HP.P.info[k] = e.target.value; HP.commit(); setTitle(); });
  function delLevel() {
    const L = HP.curLv(); if (HP.P.levels.length < 2) return;
    ['walls', 'openings', 'pipes', 'fixtures', 'floors', 'dims', 'texts'].forEach(k => HP.P[k] = HP.P[k].filter(o => o.lv !== L.id));
    HP.P.levels = HP.P.levels.filter(l => l !== L); HP.restack(); HP.P.cur = HP.P.levels[0].id; HP.commit(); renderLevels(); HP.toast('Piso eliminado (puedes deshacer)');
  }
  function duplicate() {
    if (!sel) return; const o = HP.findAny(sel.kind, sel.id); if (!o) return;
    const c = HP.clone(o); c.id = HP.uid(sel.kind[0]); const d = 0.5;
    if (c.a) { c.a.x += d; c.a.y -= d; c.b.x += d; c.b.y -= d; } else if (c.x1 !== undefined) { c.x1 += d; c.x2 += d; } else if (c.x !== undefined) { c.x += d; c.y -= d; } else if (c.at !== undefined) c.at += c.w + 0.2;
    const arr = { wall: 'walls', pipe: 'pipes', fixture: 'fixtures', opening: 'openings', floor: 'floors', dim: 'dims', text: 'texts' }[sel.kind];
    HP.P[arr].push(c); HP.commit(); HP.emit('select', { kind: sel.kind, id: c.id });
  }
  const layInput = e => {
    if (e.target.dataset.lay) { HP.layers[e.target.dataset.lay] = e.target.checked; syncLayers(); if (tab === 'lay') renderPanel(); }
    if (e.target.dataset.sl !== undefined) { HP.solidOff = HP.solidOff || {}; HP.solidOff[e.target.dataset.sl] = !e.target.checked; syncLayers(); }
    if (e.target.dataset.rl !== undefined) { HP.P.ref.layers[+e.target.dataset.rl].visible = e.target.checked; plan.dirty = true; }
    if (e.target.id === 'bgOp' && HP.P.bg) { HP.P.bg.op = +e.target.value; plan.dirty = true; }
    if (e.target.dataset.sc) { HP.P.sysColors[e.target.dataset.sc] = e.target.value; plan.dirty = true; v3.dirty = true; }
  };
  $('#panel').addEventListener('input', layInput); $('#mLay').addEventListener('input', layInput);
  const layChange = e => { if (e.target.id === 'bgOp' || e.target.dataset.sc || e.target.dataset.rl !== undefined) HP.commit(); };
  $('#panel').addEventListener('change', layChange); $('#mLay').addEventListener('change', layChange);
  $('#mLay').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const k = b.dataset.a;
    if (k === 'slall') { HP.solidOff = {}; }
    if (k === 'slnone') { HP.solidOff = {}; (HP.P.solids || []).forEach(x => HP.solidOff[x.layer || 'SÓLIDOS'] = true); }
    if (k === 'bgcal') setTool('calib');
    if (k === 'bgdel') { HP.P.bg = null; plan.dirty = true; HP.commit(); }
    if (k.startsWith('sl')) { syncLayers(); $('#mLay').innerHTML = layersHTML(); }
  });
  function syncLayers() { ['walls', 'floors', 'fixtures', 'openings'].forEach(k => { v3.opts.show[k] = HP.layers[k] !== false; }); plan.dirty = true; v3.dirty = true; }

  function tablesHTML() {
    const P = HP.P, UD = HP.computeUD();
    const c = (k, l, n) => `<button data-tt="${k}" class="${tableTab === k ? 'on' : ''}">${l}<b>${n}</b></button>`;
    let h = `<div class="chips">${c('walls', 'Muros', P.walls.length)}${c('pipes', 'Tuberías', P.pipes.length)}${c('fix', 'Aparatos', P.fixtures.length)}${c('ops', 'Vanos', P.openings.length)}${c('floors', 'Pisos', P.floors.length)}${c('sum', 'Resumen', '∑')}</div>`;
    const S = (k, id) => sel && sel.kind === k && sel.id === id ? 'sel' : '';
    const row = (k, id, cells) => `<tr class="${S(k, id)}" data-sel="${k}:${id}">${cells.map(x => `<td>${x}</td>`).join('')}</tr>`;
    const tbl = (head, rows) => `<table class="t"><thead><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">Sin elementos</td></tr>`}</tbody></table>`;
    if (tableTab === 'walls') h += tbl(['Muro', 'Longitud', 'Altura', 'Material'], P.walls.map((w, i) => row('wall', w.id, ['Muro ' + (i + 1), HP.dist(w.a, w.b).toFixed(2) + ' m', w.h.toFixed(2) + ' m', (HP.WALLMAT[w.mat] || '').split(' ')[0]])));
    else if (tableTab === 'pipes') h += tbl(['Tramo', 'Ø', 'L (m)', 'S %', 'z ini → fin', 'UD'], P.pipes.map((p, i) => { const s = HP.SYS[p.sys];
      return row('pipe', p.id, [`<i class="sw" style="background:${s.color}"></i>${s.short}-${i + 1}`, HP.fmtD(p.d), HP.pipeLen(p).toFixed(2), p.vert ? 'vert.' : (s.gravity ? p.slope : '–'), `${p.za.toFixed(2)} → ${p.zb.toFixed(2)}`, UD[p.id] ?? '–']); }));
    else if (tableTab === 'fix') h += tbl(['Aparato', 'UD', 'Conexión'], P.fixtures.map(f => { const T = HP.FIX[f.type], o = HP.fixOutlet(f);
      const ok = !T.ud || P.pipes.some(q => q.sys === 'SAN' && (HP.dist(o, q.a) < 0.12 || HP.projSeg(o, q.a, q.b).d < 0.06));
      return row('fixture', f.id, [T.name, T.ud || '–', ok ? '<span style="color:#17695a">✓ conectado</span>' : '<span style="color:#a15c00">⚠ sin desagüe</span>']); }));
    else if (tableTab === 'ops') h += tbl(['Vano', 'Ancho', 'Alto', 'Antepecho'], P.openings.map(o => row('opening', o.id, [o.type === 'door' ? 'Puerta' : 'Ventana', o.w.toFixed(2), o.h.toFixed(2), o.type === 'window' ? (o.sill || 0).toFixed(2) : '–'])));
    else if (tableTab === 'floors') h += tbl(['Piso', 'Dimensiones', 'Área'], P.floors.map(f => row('floor', f.id, [HP.FLOORMAT[f.mat] || f.mat, Math.abs(f.x2 - f.x1).toFixed(2) + '×' + Math.abs(f.y2 - f.y1).toFixed(2), Math.abs((f.x2 - f.x1) * (f.y2 - f.y1)).toFixed(2) + ' m²'])));
    else {
      const q = HP.quantities(), fit = HP.fittings();
      h += `<div class="card"><h3>Tubería por sistema y diámetro</h3>${tbl(['Sistema', 'Ø', 'Longitud', 'Tubos 6 m'], Object.values(q.pipes).map(t => `<tr><td><i class="sw" style="background:${HP.SYS[t.sys].color}"></i>${HP.SYS[t.sys].short}</td><td>${HP.fmtD(t.d)}</td><td>${t.len.toFixed(2)} m</td><td>${Math.ceil(t.len * 1.05 / 6)}</td></tr>`))}</div>`;
      h += `<div class="card"><h3>Accesorios (automático)</h3>${tbl(['Sistema', 'Accesorio', 'Ø', 'Cant.'], fit.map(a => `<tr><td><i class="sw" style="background:${HP.SYS[a.sys].color}"></i>${HP.SYS[a.sys].short}</td><td>${a.name}</td><td>${HP.fmtD(a.d)}</td><td>${a.n}</td></tr>`))}</div>`;
      h += `<div class="card"><h3>Obra civil</h3>${tbl(['Ítem', 'Cantidad'], [`<tr><td>Muros (longitud)</td><td>${q.walls.len.toFixed(2)} m</td></tr>`, `<tr><td>Muros (área neta)</td><td>${q.walls.area.toFixed(2)} m²</td></tr>`].concat(Object.entries(q.floors).map(([k, a]) => `<tr><td>Piso ${HP.FLOORMAT[k] || k}</td><td>${a.toFixed(2)} m²</td></tr>`)))}
        <div class="btns"><button class="btn pri" data-a="csv">⬇ Descargar CSV (Excel)</button></div></div>`;
    }
    return h;
  }
  function libHTML() {
    const card = (k, T) => `<button class="libi ${TO.fixture && TO.fixture.fix === k && plan.tool === 'fixture' ? 'on' : ''}" data-lib="${k}" title="${HP.esc(T.name)}"><svg viewBox="${-T.w / 2 - 0.08} ${-T.l / 2 - 0.08} ${T.w + 0.16} ${T.l + 0.16}"><g transform="scale(1,-1)" fill="#fff" stroke="#17695a" stroke-width="${Math.max(T.w, T.l) / 60}">${T.sym}</g></svg><span>${HP.esc(T.name)}</span></button>`;
    let h = Object.entries(HP.FIXCAT).map(([c, cn]) => `<div class="card"><h3>${cn}</h3><div class="lib">${Object.entries(HP.FIX).filter(([, T]) => T.cat === c).map(([k, T]) => card(k, T)).join('')}</div></div>`).join('');
    const sty = (type, M) => `<div class="lib">${Object.entries(M).map(([k, n]) => `<button class="libi txt" data-libop="${type}:${k}">${n}</button>`).join('')}</div>`;
    h += `<div class="card"><h3>Puertas</h3>${sty('door', HP.DOOR)}</div><div class="card"><h3>Ventanas</h3>${sty('window', HP.WIN)}</div>`;
    return `<p class="small" style="margin:0 0 10px">Toca un elemento y luego toca el plano. Los aparatos se apoyan solos contra el muro más cercano.</p>` + h;
  }
  $('#panel').addEventListener('click', e => {
    const b = e.target.closest('[data-lib],[data-libop]'); if (!b) return; e.stopPropagation();
    if (b.dataset.lib) { TO.fixture = TO.fixture || {}; TO.fixture.fix = b.dataset.lib; setTool('fixture'); }
    else { const [t, st] = b.dataset.libop.split(':'); TO[t].style = st; setTool(t); }
    if (innerWidth <= 900) $('#side').classList.remove('open'); renderPanel(); HP.toast('Toca el plano para ubicarlo');
  }, true);
  // ---------- memoria de cálculo (pestaña Revisión) ----------
  HP.calcTables = function () { // tablas reutilizadas por el panel, el reporte y el CSV
    const DS = HP.D(), P = HP.P, tg = p => `${HP.SYS[p.sys].short}-${P.pipes.indexOf(p) + 1}`, lvn = p => P.levels.length > 1 ? (HP.lvById(p.lv) || {}).name : '';
    const sup = ['AF', 'AC'].map(k => HP.supplyCalc(k)).filter(Boolean).map(R => ({
      sys: R.sys, worst: R.worst,
      head: ['Tramo', 'Piso', 'UC', 'Q L/s', 'Ø', 'V m/s', 'L m', 'hf m', 'hm m', 'ΔZ m', 'P ini', 'P fin', 'Aparatos'],
      rows: R.rows.map(r => ({ id: r.p.id, cls: r.V > DS.vmax || r.fix.length && r.Pout < DS.Pmin ? 'bad' : r.V > DS.vrec ? 'mid' : '',
        cells: [tg(r.p), lvn(r.p), HP.r2(r.uc), r.Q.toFixed(2), HP.fmtD(r.p.d), r.V.toFixed(2), r.L.toFixed(2), r.hf.toFixed(3), r.hm.toFixed(3), r.dz.toFixed(2), r.Pin.toFixed(2), r.Pout.toFixed(2), r.fix.map(f => HP.FIX[f.type].name).join(', ')] }))
    }));
    const san = HP.sanCalc().filter(r => r.p.sys === 'SAN');
    const sanT = { head: ['Tramo', 'Piso', 'Ø', 'S %', 'UD', 'Q dis. L/s', 'Q lleno L/s', 'y/D %', 'V m/s'],
      rows: san.map(r => ({ id: r.p.id, cls: !r.ok ? 'bad' : r.yD > DS.yD ? 'mid' : '', cells: [tg(r.p), lvn(r.p), HP.fmtD(r.p.d), r.p.slope, r.ud, r.Q.toFixed(2), r.Qfull.toFixed(2), (r.yD * 100).toFixed(0), r.V.toFixed(2)] })) };
    return { DS, sup, sanT };
  };
  const tableHTML = (T, sel) => `<div class="scroll"><table class="t calc"><thead><tr>${T.head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${T.rows.map(r => `<tr class="${r.cls} ${sel && sel.id === r.id ? 'sel' : ''}" data-sel="pipe:${r.id}">${r.cells.map(c => `<td>${HP.esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function reviewHTML() {
    const r = HP.checks(), P = HP.P, C = HP.calcTables(), DS = C.DS;
    const tot = P.fixtures.reduce((s, f) => s + (HP.FIX[f.type].ud || 0), 0);
    const err = r.list.filter(c => c.lvl === 'err').length, warn = r.list.length - err;
    const N = (k, l, st, u) => `<label>${l}<input type="number" step="${st}" data-ds="${k}" value="${DS[k]}"><small class="muted">${u}</small></label>`;
    let h = `<div class="card verdict ${err ? 'bad' : warn ? 'mid' : 'ok'}"><h3>${err ? `${err} error(es) de diseño` : warn ? `${warn} advertencia(s)` : 'Diseño sin observaciones'}</h3>
      <div class="fg">${ro('UD sanitarias', tot)}${C.sup[0] && C.sup[0].worst ? ro('Aparato más desfavorable (AF)', `${HP.FIX[C.sup[0].worst.f.type].name} · ${C.sup[0].worst.P.toFixed(2)} m.c.a.`) : ro('Agua fría', 'sin red')}</div>
      <div class="btns"><button class="btn pri" data-a="memo">Memoria de cálculo (PDF)</button><button class="btn" data-a="csv">CSV</button></div></div>`;
    h += `<ul class="chk">${r.list.length ? r.list.map(c => `<li class="${c.lvl}" ${c.id ? `data-sel="${P.pipes.some(p => p.id === c.id) ? 'pipe' : 'fixture'}:${c.id}"` : ''}>${c.lvl === 'err' ? '⛔' : '⚠'} ${HP.esc(c.msg)}</li>`).join('') : '<li class="ok">✓ Sin observaciones.</li>'}</ul>`;
    C.sup.forEach(T => h += `<div class="card"><h3><i class="dot" style="background:${HP.sysColor(T.sys)}"></i>${HP.SYS[T.sys].name} — Hunter + Hazen-Williams</h3>${tableHTML(T, sel)}</div>`);
    h += `<div class="card"><h3><i class="dot" style="background:${HP.sysColor('SAN')}"></i>Sanitaria — Hunter + Manning (flujo parcial)</h3>${tableHTML(C.sanT, sel)}</div>`;
    h += `<div class="card"><h3>Parámetros de diseño</h3><div class="fg">${N('P0', 'Presión en el medidor', 0.5, 'm.c.a.')}${N('P0AC', 'Presión salida calentador', 0.5, 'm.c.a.')}${N('Pmin', 'Presión mínima en aparatos', 0.5, 'm.c.a.')}${N('hMed', 'Pérdida en el medidor', 0.5, 'm')}
      ${N('C', 'Hazen-Williams C', 5, 'PVC 150')}${N('n', 'Manning n', 0.001, 'PVC 0.009')}${N('vmax', 'V máxima a presión', 0.1, 'm/s')}${N('vrec', 'V recomendada', 0.1, 'm/s')}${N('vminSan', 'V mínima sanitaria (lleno)', 0.05, 'm/s')}${N('yD', 'y/D máximo', 0.05, 'fracción')}</div>
      <p class="small">Agua: caudal probable por Hunter con las unidades de consumo de cada aparato (uso privado), pérdidas por fricción con Hazen-Williams sobre el diámetro interno (≈ 90 % del exterior, RDE 21) y pérdidas locales K·V²/2g (codo 0.9, tee paso 0.6, tee lateral 1.8, reducción 0.5, registro 0.2) + pérdida fija del medidor. La presión se recorre desde cada fuente restando hf, hm y el desnivel. Los caudales de un tramo con derivaciones se toman completos en toda su longitud (criterio conservador).<br>
      Sanitaria: caudal de diseño por Hunter con las UD acumuladas; profundidad y velocidad reales por Manning en sección parcial. Valores de referencia tipo NTC 1500: verifícalos con la norma vigente.</p></div>`;
    return h;
  }
  $('#panel').addEventListener('change', e => {
    const k = e.target.dataset.ds; if (!k) return; const v = parseFloat(String(e.target.value).replace(',', '.'));
    if (!(v > 0)) return renderPanel(); HP.P.design = HP.P.design || {}; HP.P.design[k] = v; HP.commit();
  });
  // ojo (ocultar/mostrar) y candado (bloquear selección) por capa
  const EYE_SVG = '<svg class="ic" viewBox="0 0 24 24"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const LOCK_SVG = '<svg class="ic" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const lkBtn = k => `<button type="button" class="lk ${HP.locks[k] ? 'on' : ''}" data-lock="${k}" title="Bloquear: no se puede seleccionar, mover ni borrar">${LOCK_SVG}<span class="lt">${HP.locks[k] ? 'Desbloquear' : 'Bloquear'}</span></button>`;
  const visTxt = k => `<span class="vt">${(HP.layers[k] !== false) ? 'Ocultar' : 'Mostrar'}</span>`;
  $('#panel').addEventListener('click', e => {
    const b = e.target.closest('[data-lock]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    const k = b.dataset.lock; HP.locks[k] = !HP.locks[k]; b.classList.toggle('on', !!HP.locks[k]); plan.dirty = true;
    b.querySelector('.lt').textContent = HP.locks[k] ? 'Desbloquear' : 'Bloquear';
    HP.toast(HP.locks[k] ? 'Capa bloqueada: no se puede seleccionar ni mover' : 'Capa desbloqueada');
  });
  function layersHTML() {
    const L = HP.layers, P = HP.P;
    const t = (k, l, sw) => `<label class="lyr"><input type="checkbox" data-lay="${k}" ${L[k] !== false ? 'checked' : ''}><span class="eye">${EYE_SVG}</span>${visTxt(k)}${sw ? `<i class="sw" style="background:${sw}"></i>` : ''}<span class="nm">${l}</span>${lkBtn(k)}</label>`;
    let h = `<div class="card"><h3>Elementos</h3>${t('walls', 'Muros')}${t('openings', 'Puertas y ventanas (3D)')}${t('floors', 'Pisos')}${t('fixtures', 'Aparatos sanitarios y cocina')}${t('furniture', 'Mobiliario (camas, sofás, mesas…)')}${t('solids', 'Estructuras y elementos importados')}${t('fittings', 'Símbolos de accesorios (planta)')}${t('labels', 'Etiquetas de tubería (planta)')}${t('zlabels', 'Cotas de batea en extremos (planta)')}</div>`;
    h += `<div class="card"><h3>Redes y colores</h3><div class="netgrid">${Object.entries(HP.SYS).map(([k, s]) => `<div class="lyr"><input type="checkbox" data-lay="${k}" ${L[k] !== false ? 'checked' : ''}><span class="eye">${EYE_SVG}</span>${visTxt(k)}<input type="color" data-sc="${k}" value="${HP.sysColor(k)}" title="Color del sistema"><span class="nm">${s.short} · ${s.name}</span>${lkBtn(k)}</div>`).join('')}</div><p class="small">Cambia el color de cada sistema aquí, o el de una tubería puntual desde sus propiedades.</p></div>`;
    const sl = [...new Set((P.solids || []).map(s => s.layer || 'SÓLIDOS'))].sort();
    if (sl.length) { HP.solidOff = HP.solidOff || {}; h += `<div class="card"><h3>Capas del modelo importado</h3>${sl.map(l => { const c = (P.solids.find(s => (s.layer || 'SÓLIDOS') === l) || {}).col || '#999', n = P.solids.filter(s => (s.layer || 'SÓLIDOS') === l).length; return `<label class="lyr"><input type="checkbox" data-sl="${HP.esc(l)}" ${HP.solidOff[l] ? '' : 'checked'}><i class="sw" style="background:${c}"></i><span class="nm">${HP.esc(l.replace(/^3D-/, '').toLowerCase().replace(/^./, m => m.toUpperCase()))} <span class="small">(${n})</span></span></label>`; }).join('')}<div class="btns"><button class="btn" data-a="slall">Mostrar todas</button><button class="btn" data-a="slnone">Ocultar todas</button></div></div>`; }
    if (P.bg) h += `<div class="card"><h3>Imagen de fondo</h3>${t('bg', 'Mostrar imagen')}<label class="lyr">Opacidad <input id="bgOp" type="range" min="0.05" max="1" step="0.05" value="${P.bg.op ?? 0.5}" style="flex:1;accent-color:#17695a"></label>
      <div class="btns"><button class="btn pri" data-a="bgcal">Escalar con 2 puntos</button><button class="btn del" data-a="bgdel">Quitar</button></div></div>`;
    if (P.ref.segs.length) h += `<div class="card"><h3>Plano CAD importado</h3>${t('ref', 'Mostrar plano de referencia')}
      ${P.ref.layers.map((l, i) => `<div class="lyr"><input type="checkbox" data-rl="${i}" ${l.visible !== false ? 'checked' : ''}><span class="nm" title="${HP.esc(l.name)}">${HP.esc(l.name)}</span><button class="btn" data-rw="${i}" title="Crear muros desde las líneas de esta capa (ejes)" style="padding:3px 8px">→ muros</button></div>`).join('')}
      <p class="small">El imán se pega a los extremos de estas líneas: calca los muros con la herramienta Muro. “→ muros” convierte una capa de ejes en muros.</p>
      <div class="btns"><button class="btn del" data-a="refdel">Quitar plano CAD</button></div></div>`;
    return h;
  }

  // ---------- menús y archivos ----------
  $$('[data-menu]').forEach(b => b.onclick = e => { e.stopPropagation(); const m = $('#' + b.dataset.menu), o = m.classList.contains('open'); $$('.dd').forEach(x => x.classList.remove('open')); if (!o) m.classList.add('open'); });
  document.addEventListener('click', () => $$('.dd').forEach(x => x.classList.remove('open')));
  $$('.dd button').forEach(b => b.onclick = () => act(b.dataset.act));
  $('#bInstall').onclick = () => act('install');
  $('#bUndo').onclick = () => HP.undo(); $('#bRedo').onclick = () => HP.redo();
  const sideToggle = () => { if (matchMedia('(max-width: 900px)').matches) $('#side').classList.toggle('open'); else { const c = document.body.classList.toggle('side-off'); try { localStorage.setItem('civila3d.sideOff', c ? '1' : ''); } catch (e) {} plan.dirty = true; v3.dirty = true; } };
  try { if (localStorage.getItem('civila3d.sideOff')) document.body.classList.add('side-off'); } catch (e) {}
  $('#bSheet').onclick = sideToggle; $('#sideTab').onclick = sideToggle;
  $('.sheetgrip').onclick = () => $('#side').classList.remove('open');
  $('#bHelp').onclick = help;
  $('#pname').onchange = e => { HP.P.name = e.target.value || 'Proyecto'; HP.commit(); };

  // ---------- Exportar: pregunta qué archivos, vistas y rótulo antes de generar ----------
  const EX_VIEWS = { iso: ['Isométrico', [45, 35.264]], persp: ['Perspectiva 3-4', [-35, 28]], front: ['Frente', [0, 8]], side: ['Lado', [90, 8]], top: ['Superior', [0, 89.9]], back: ['Atrás', [180, 20]] };
  function openExport() {
    const I = HP.P.info || {};
    const f = (k, l, v, w) => `<label>${l} <input type="text" data-ex="${k}" value="${HP.esc(v ?? '')}" style="${w ? 'width:' + w : ''}"></label>`;
    const ck = (k, l) => `<label class="ck"><input type="checkbox" data-exc="${k}"> ${l}</label>`;
    const EXL = [['walls', 'Muros'], ['openings', 'Puertas y ventanas'], ['floors', 'Pisos'], ['fixtures', 'Aparatos sanitarios y cocina'], ['furniture', 'Mobiliario'], ['solids', 'Estructuras y sólidos'], ['fittings', 'Símbolos de accesorios'], ['labels', 'Etiquetas y cotas']];
    const lay = `<h4>Capas a incluir (solo se exportan las marcadas)</h4><div class="exc">${EXL.map(([k, l]) => `<label class="ck"><input type="checkbox" data-exl="${k}" ${HP.layers[k] !== false ? 'checked' : ''}> ${l}</label>`).join('')}</div>`;
    modal('Exportar', `<div class="exg"><h4>Rótulo del plano (sale en el PDF, DXF y SVG)</h4><div class="fg">${f('proj', 'Proyecto', HP.P.name)}${f('viv', 'Vivienda / plano', I.vivienda)}${f('cli', 'Cliente', I.cliente)}${f('dir', 'Dirección', I.direccion)}${f('dis', 'Diseñó', I.disenador)}${f('mat', 'Matrícula', I.matricula)}${f('plano', 'Código del plano', I.plano)}${f('hoja', 'Número de hoja', I.hoja || '1', '70px')}</div>
      ${lay}<h4>Planos 2D</h4><div class="exc">${ck('report', 'Reporte PDF (plantas, isométricos y cantidades)')}${ck('dxf', 'AutoCAD DXF 2D en metros')}${ck('dxfmm', 'AutoCAD DXF 2D en milímetros')}${ck('svg', 'Planta del piso activo (SVG)')}${ck('isodxf', 'Isométricos de redes (DXF)')}${ck('isosvg', 'Isométricos de redes (SVG)')}</div>
      <h4>Modelo 3D editable</h4><div class="exc">${ck('dxf3d', 'AutoCAD DXF 3D (caras por capas)')}${ck('dae', 'SketchUp .dae con texturas (zip)')}${ck('glb', 'glTF .glb (Blender, Windows, web)')}${ck('objzip', 'OBJ + MTL + texturas (zip)')}</div>
      <h4>Vistas 3D como imagen PNG</h4><div class="exc">${Object.entries(EX_VIEWS).map(([k, [n]]) => ck('view:' + k, n)).join('')}</div>
      <div class="btns"><button class="btn pri" data-exgo>Exportar lo marcado</button></div></div>`);
  }
  function runExport() {
    const body = $('#mBody'), v = k => body.querySelector(`[data-ex="${k}"]`).value.trim(), P = HP.P;
    const jobs = [...body.querySelectorAll('[data-exc]:checked')].map(i => i.dataset.exc);
    if (!jobs.length) return HP.toast('Marca al menos un archivo o vista para exportar');
    P.name = v('proj') || P.name; P.info = Object.assign(P.info || {}, { vivienda: v('viv'), cliente: v('cli'), direccion: v('dir'), disenador: v('dis'), matricula: v('mat'), plano: v('plano'), hoja: v('hoja') });
    HP.commit(); $('#pname').value = P.name; setTitle(); closeModal();
    const savedL = Object.assign({}, HP.layers);
    body.querySelectorAll('[data-exl]').forEach(i => { HP.layers[i.dataset.exl] = i.checked; });
    syncLayers();
    setTimeout(() => { Object.assign(HP.layers, savedL); syncLayers(); plan.dirty = true; }, jobs.length * 500 + 1200);
    jobs.forEach((j, n) => setTimeout(() => {
      if (j.startsWith('view:')) { const k = j.slice(5), [nm, ang] = EX_VIEWS[k]; HP.download(HP.safeName() + '_3D_' + nm.replace(/\W+/g, '_') + '.png', dataURLtoBlob(v3.snapshot(1400, 900, 2, ang))); }
      else act(j);
    }, n * 500));
    HP.toast(`Exportando ${jobs.length} archivo(s). Si el navegador pregunta, permite las descargas múltiples.`);
  }
  // coordenadas por teclado mientras se dibuja: x;y absoluta · @dx;dy relativa · @largo<ángulo
  $('#cmdXY').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const s = e.target.value.trim().replace(/\s+/g, ' ');
    if (['select', 'pan', 'erase', 'calib'].includes(plan.tool)) return HP.toast('Elige primero una herramienta de dibujo (Muro, Tubería, Recinto…)');
    const last = plan.chain ? plan.chain.last : { x: 0, y: 0 };
    let pt = null, m;
    if ((m = s.match(/^@\s*([\d.]+)\s*<\s*(-?[\d.]+)$/))) { const L = +m[1], a = +m[2] * Math.PI / 180; pt = { x: last.x + L * Math.cos(a), y: last.y + L * Math.sin(a) }; }
    else if ((m = s.match(/^(@?)\s*(-?[\d.]+)\s*[;, ]\s*(-?[\d.]+)$/))) { const x = +m[2], y = +m[3]; pt = m[1] ? { x: last.x + x, y: last.y + y } : { x, y }; }
    if (!pt || isNaN(pt.x) || isNaN(pt.y)) return HP.toast('Formato: x;y  ·  @dx;dy  ·  @largo<ángulo');
    plan.click(pt); plan.dirty = true; e.target.value = '';
    HP.toast(`Punto en x ${pt.x.toFixed(2)} · y ${pt.y.toFixed(2)} m`);
  });
  $('#bExport').onclick = openExport;
  $('#mBody').addEventListener('click', e => { if (e.target.closest('[data-exgo]')) runExport(); });

  function act(a) {
    switch (a) {
      case 'viewrot': plan.rotView(); break;
      case 'new': HP.confirmBox('Proyecto nuevo', 'Se borrará el proyecto actual de este navegador. Guárdalo antes si lo necesitas (Archivo → Guardar proyecto).', 'Crear proyecto nuevo').then(ok => { if (ok) { HP.loadProject(HP.newProject()); setTool('room'); HP.toast('Empieza con Recinto: toca dos esquinas opuestas'); } }); break;
      case 'open': $('#fJson').click(); break;
      case 'save': HP.download(HP.safeName() + '.hidroplan.json', JSON.stringify(HP.P), 'application/json'); break;
      case 'importcad': $('#fCad').click(); break;
      case 'importimg': $('#fImg').click(); break;
      case 'dxf': HP.download(HP.safeName() + '.dxf', HP.exportDXF(false), 'application/dxf'); HP.toast('DXF en metros: capas MUROS, RED_SANITARIA, AGUA_FRIA… con cotas Z en las tuberías'); break;
      case 'dxfmm': HP.download(HP.safeName() + '_mm.dxf', HP.exportDXF(true), 'application/dxf'); break;
      case 'svg': HP.download(HP.safeName() + '_planta.svg', plan.exportSVG(), 'image/svg+xml'); break;
      case 'png': HP.download(HP.safeName() + '_3D.png', dataURLtoBlob(v3.snapshot(1400, 900, 2))); break;
      case 'dxf3d': { const r = HP.exportDXF3D(); HP.download(HP.safeName() + '_3D.dxf', r.text, 'application/dxf'); HP.toast(`DXF 3D con ${r.faces.toLocaleString('es-CO')} caras. En AutoCAD usa el estilo visual “Realista” u “Conceptual”`); break; }
      case 'dae': HP.download(HP.safeName() + '_SketchUp.zip', HP.exportDAE()); HP.toast('En SketchUp: Archivo → Importar → modelo.dae'); break;
      case 'glb': HP.download(HP.safeName() + '.glb', HP.exportGLB()); break;
      case 'objzip': HP.download(HP.safeName() + '_OBJ.zip', HP.exportOBJzip()); break;
      case 'isosvg': { let n = 0; [[HP.SANSYS, 'Isométrico sanitario', 'sanitario'], [HP.HIDSYS, 'Isométrico hidráulico', 'hidraulico']].forEach(([sy, t, f]) => { const s2 = HP.isoSVG(sy, t); if (s2) { n++; HP.download(HP.safeName() + '_iso_' + f + '.svg', s2, 'image/svg+xml'); } }); if (!n) HP.toast('No hay tuberías para el isométrico'); break; }
      case 'isodxf': { let n = 0; [[HP.SANSYS, 'sanitario'], [HP.HIDSYS, 'hidraulico']].forEach(([sy, f]) => { const d = HP.isoDXF(sy); if (d) { n++; HP.download(HP.safeName() + '_iso_' + f + '.dxf', d, 'application/dxf'); } }); if (!n) HP.toast('No hay tuberías para el isométrico'); break; }
      case 'csv': HP.download(HP.safeName() + '_cantidades.csv', HP.exportCSV(), 'text/csv'); break;
      case 'report': report(); break;
      case 'help': help(); break;
      case 'install': if (HP._installEvt) { HP._installEvt.prompt(); HP._installEvt.userChoice.finally(() => { HP._installEvt = null; $('#bInstall').hidden = true; }); }
        else modal('Instalar Civil A3D', `<p>Para tenerla como aplicación con su ícono:</p><ul><li><b>Android (Chrome):</b> menú ⋮ → <i>Instalar aplicación</i> o <i>Agregar a la pantalla principal</i>.</li><li><b>iPhone (Safari):</b> botón Compartir → <i>Agregar a inicio</i>.</li><li><b>PC (Chrome o Edge):</b> ícono de instalar en la barra de direcciones, o menú → <i>Instalar Civil A3D</i>.</li></ul><p class="small">Funciona cuando la página está publicada (por ejemplo en GitHub Pages). Después de instalarla abre sin internet.</p>`); break;
    }
  }
  function report() {
    {
      const png = v3.snapshot(1300, 820, 1.6, [45, 35.264]);
      const m0 = v3.opts.mode; v3.opts.mode = 'xray';
      const png2 = v3.snapshot(1300, 820, 1.6, [45, 35.264]); v3.opts.mode = m0;
      const cur = HP.P.cur, plans = HP.P.levels.map(l => { HP.P.cur = l.id; return { name: 'Planta ' + l.name + ' (N+' + l.z.toFixed(2) + ')', svg: plan.exportSVG() }; }); HP.P.cur = cur;
      const html = HP.reportHTML(plans[0].svg, png, png2, HP.isoSVG(HP.SANSYS, 'Isométrico sanitario'), HP.isoSVG(HP.HIDSYS, 'Isométrico hidráulico'), plans, HP.calcTables());
      const w = window.open('', '_blank');
      if (w) { w.document.open(); w.document.write(html); w.document.close(); }
      else { HP.download(HP.safeName() + '_reporte.html', html, 'text/html'); HP.toast('Abre el reporte descargado y usa Imprimir → Guardar como PDF'); }
    }
  }
  $('#fJson').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { HP.loadProject(JSON.parse(await f.text())); HP.toast('Proyecto abierto: ' + HP.P.name); } catch (er) { HP.toast('No se pudo leer el archivo JSON'); } };
  $('#fImg').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const img = new Image(); img.onload = () => {
      const m = 2200, s = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const src = c.toDataURL('image/jpeg', 0.85), w = 12;
      HP.P.bg = { src, x: 0, y: 0, w, h: w * c.height / c.width, op: 0.55 }; HP.commit(); plan.fit(); setView(innerWidth > 900 ? 'split' : '2d');
      tab = 'props'; renderTabs(); renderPanel(); setTool('calib');
      HP.toast('Imagen cargada. Ahora escálala: toca dos puntos de una medida conocida');
      URL.revokeObjectURL(img.src);
    }; img.src = URL.createObjectURL(f); };
  $('#fCad').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const buf = await f.arrayBuffer();
    if (HP.isDWG(buf) || /\.dwg$/i.test(f.name)) return dwgHelp(f.name, HP.isDWG(buf) ? HP.dwgVersion(buf) : '');
    let text; try { text = new TextDecoder('utf-8').decode(buf); } catch (er) { text = new TextDecoder('latin1').decode(buf); }
    if (text.startsWith('AutoCAD Binary DXF')) return HP.toast('DXF binario no soportado: guárdalo como DXF ASCII');
    let d; try { d = HP.parseDXF(text); } catch (er) { console.error(er); return HP.toast('No se pudo leer el DXF'); }
    if (!d.segs.length) return HP.toast('El DXF no tiene líneas legibles en ENTITIES');
    const U = HP.DXF_UNITS, sz = (k) => ((d.ext.x1 - d.ext.x0) * U[k][1]).toFixed(2) + ' × ' + ((d.ext.y1 - d.ext.y0) * U[k][1]).toFixed(2) + ' m';
    modal('Importar ' + f.name, `<p><b>${d.segs.length.toLocaleString('es-CO')}</b> segmentos · <b>${d.layers.length}</b> capas · <b>${d.texts.length}</b> textos${d.truncated ? ' (recortado por tamaño)' : ''}.</p>
      <div class="fg"><label>Unidades del dibujo<select id="dxU">${Object.entries(U).map(([k, u]) => `<option value="${k}" ${+k === d.guess ? 'selected' : ''}>${u[0]}</option>`).join('')}</select></label>
      <label>Tamaño resultante<div class="ro" id="dxS">${sz(d.guess)}</div></label>
      <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="dxO" checked> Llevar el dibujo al origen (0,0)</label></div>
      <p class="small">${d.insunits ? 'Unidades leídas del encabezado ($INSUNITS).' : 'El archivo no declara unidades: se estimaron por el tamaño. Si una casa sale de 8000 m, elige milímetros.'}<br>El plano queda como <b>referencia</b> (gris). Calca encima con Muro y Tubería; el imán se pega a sus extremos.</p>
      <div class="btns"><button class="btn pri" id="dxGo">Importar plano</button></div>`);
    $('#dxU').onchange = () => { $('#dxS').textContent = sz(+$('#dxU').value); };
    $('#dxGo').onclick = () => { HP.applyDXF(d, U[+$('#dxU').value][1], $('#dxO').checked); closeModal(); plan.fit(); setView(innerWidth > 900 ? 'split' : '2d'); tab = 'props'; renderTabs(); renderPanel(); setTool('wall'); HP.toast('Plano importado. Calca los muros con la herramienta Muro'); };
  };
  function dwgHelp(name, ver) {
    modal('Archivo DWG', `<p><b>${HP.esc(name)}</b>${ver ? ' (' + ver + ')' : ''} es un formato binario cerrado de Autodesk que los navegadores no pueden leer sin un conversor pesado. Conviértelo a <b>DXF</b> (es el mismo dibujo, en formato abierto) y ábrelo aquí:</p>
      <ol><li><b>AutoCAD</b>: comando <kbd>GUARDARCOMO</kbd> (SAVEAS) → Tipo: <i>AutoCAD 2013 DXF (*.dxf)</i>.</li>
      <li><b>ODA File Converter</b> (gratis, Windows/Mac/Linux): carpeta de entrada → salida, formato <i>DXF ASCII</i>.</li>
      <li><b>LibreCAD / QCAD / DraftSight</b>: abrir el DWG y Guardar como DXF.</li></ol>
      <p class="small">Consejo: antes de exportar, deja solo las capas de muros y ejes; el plano se verá más limpio y liviano. HidroPlan devuelve el resultado como DXF que AutoCAD abre directamente.</p>
      <div class="btns"><button class="btn pri" onclick="document.getElementById('fCad').click()">Elegir el DXF</button></div>`);
  }
  function help() {
    modal('Guía rápida — Civil A3D', `<ol>
      <li><b>Plano base</b>: Archivo → Importar DXF (o imagen y luego “Escalar” con una medida conocida). También puedes dibujar desde cero.</li>
      <li><b>Muros</b>: herramienta Muro, toca punto a punto (Orto 45° ayuda a ir recto). “Recinto” crea 4 muros de una vez.</li>
      <li><b>Puertas y ventanas</b>: toca sobre el muro. Se recortan solas en el 3D.</li>
      <li><b>Aparatos</b>: toca cerca del muro; se apoyan y giran solos. El punto café es su salida de desagüe.</li>
      <li><b>Tuberías</b>: elige sistema, diámetro y pendiente; empieza en la salida del aparato y dibuja en el sentido del flujo. La cota baja con la pendiente y el siguiente tramo arranca donde terminó el anterior. Terminar sobre otra tubería crea el empalme (yee).</li>
      <li><b>Bajantes</b>: un toque crea un tubo vertical (cota inicio → cota final).</li>
      <li><b>3D</b>: Realista (texturas), Esquema (paredes translúcidas) o Rayos X (solo redes). Usa “Corte” para bajar los muros y “Piso” para ver las redes enterradas.</li>
      <li><b>Revisión</b>: unidades de descarga acumuladas, diámetros y pendientes mínimas, aparatos sin conectar.</li>
      <li><b>Ver un solo piso</b>: en el 3D usa el selector “Todos los pisos / Solo Piso 1 / Solo Piso 2 / Hasta…”. En la planta, toca el piso en la barra; “Ver otros” muestra los demás en tenue.</li>
      <li><b>Escala real</b>: tuberías, codos y yees se dibujan con su diámetro exterior real (2" = 60.3 mm). En la barra inferior elige 1:50, 1:100… para ver la planta a esa escala; el SVG y el PDF salen a esa escala y llevan barra de escala gráfica.</li>
      <li><b>Pisos</b>: en la barra de la planta toca “＋ Piso”. Puedes copiar los muros del piso activo. El piso de abajo se ve punteado para alinear y las bajantes de otros pisos aparecen para conectarlas.</li>
      <li><b>Exportar</b>: DXF 2D (todas las plantas) y DXF 3D para AutoCAD, .dae para SketchUp, .glb, OBJ, isométricos sanitario e hidráulico, reporte PDF y CSV.</li></ol>
      <p class="small">Atajos: V seleccionar · W muro · P tubería · B bajante · D puerta · N ventana · A aparato · F piso · C cota · E borrar · Ctrl+D duplicar.</p>
      <p class="small">Todo se guarda automáticamente en este navegador. Para llevarlo a otro equipo usa Archivo → Guardar proyecto (.json).</p>`);
  }
  function dataURLtoBlob(u) { const [h, b] = u.split(','), bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: h.slice(5, h.indexOf(';')) }); }

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); HP._installEvt = e; const b = $('#bInstall'); if (b) b.hidden = false; });
  window.addEventListener('appinstalled', () => HP.toast('Civil A3D quedó instalada con su ícono'));
  // ---------- teclado ----------
  window.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) {
      if (e.key === 'Enter' && e.target.closest('#optbar')) { e.target.blur(); if (plan.chain || plan.calib) plan.finishChain(); }
      return;
    }
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? HP.redo() : HP.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); HP.redo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); act('save'); return; }
    if (k === 'escape' || k === 'enter') { if (plan.chain || plan.calib) plan.finishChain(); else { HP.emit('select', null); setTool('select'); } }
    if ((k === 'delete' || k === 'backspace') && sel) { HP.removeAny(sel.kind, sel.id); HP.emit('select', null); HP.commit(); }
    if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicate(); return; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) { const m = { v: 'select', w: 'wall', p: 'pipe', d: 'door', n: 'window', a: 'fixture', b: 'riser', e: 'erase', c: 'dim', f: 'floor' }[k]; if (m) { setTool(m); return; } }
    if (k === 'r' && sel && sel.kind === 'fixture') { const o = HP.findAny('fixture', sel.id); o.rot = ((o.rot || 0) + 90) % 360; HP.commit(); }
  });

  // ---------- inicio ----------
  let saved = null; try { saved = localStorage.getItem('civila3d.v3.autosave'); } catch (e) {}
  try { if (saved && JSON.parse(saved).walls) HP.loadProject(JSON.parse(saved)); else HP.loadProject(HP.newProject()); }
  catch (e) { HP.loadProject(HP.newProject()); }
  // estado vacío: invitación a empezar
  const isEmpty = () => !HP.P.walls.length && !HP.P.pipes.length && !(HP.P.solids || []).length && !HP.P.fixtures.length && !HP.P.ref.segs.length && !HP.P.bg;
  const updEmpty = () => { $('#empty').hidden = !isEmpty(); };
  HP.on('change', updEmpty); HP.on('load', updEmpty); updEmpty();
  $('#empty').addEventListener('click', e => { const b = e.target.closest('[data-start]'); if (!b) return; const k = b.dataset.start;
    if (k === 'room' || k === 'wall') { setTool(k); HP.toast(k === 'room' ? 'Toca dos esquinas opuestas del recinto' : 'Toca punto a punto; doble toque para terminar'); $('#empty').hidden = true; }
    else act({ open: 'open', cad: 'importcad', img: 'importimg' }[k]); });
  setTool('select'); setView(innerWidth > 900 ? 'split' : (isEmpty() ? '2d' : '3d')); renderTabs();
  requestAnimationFrame(() => { plan.fit(); v3.fit(); if ($('#plan').clientWidth) plan._fitted = true; });
})(window.HP);
