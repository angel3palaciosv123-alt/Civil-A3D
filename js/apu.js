/* Civil A3D — cantidades por área, APU editable y presupuesto.
   Las cantidades salen de los elementos del dibujo. Los precios y rendimientos los ingresa el usuario: no hay precios de referencia.
   Cambiar el dibujo no modifica precios ni cantidades aprobadas: solo muestra la cantidad sugerida y la diferencia. */
(function (HP) {
  'use strict';
  const num = v => { const n = Number(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const r2 = v => Math.round(v * 100) / 100;
  const money = v => (Math.round(v * 100) / 100).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const UNID = ['m', 'm²', 'm³', 'und', 'kg', 'gl', 'pto', 'h', 'día'];

  HP.apuData = function () {
    const P = HP.P;
    P.apu = P.apu || {};
    const A = P.apu;
    A.acts = A.acts || []; A.lines = A.lines || []; A.prices = A.prices || {};
    return A;
  };

  // Cantidades separadas por área. Cada fila: [concepto, unidad, cantidad].
  HP.cantidadesArea = function () {
    const P = HP.P, q = HP.quantities(), out = [];
    const red = [], arq = [];
    Object.values(q.pipes).sort((a, b) => a.sys.localeCompare(b.sys) || a.d - b.d).forEach(t => red.push([`Tubería ${HP.SYS[t.sys].name} Ø ${HP.fmtD(t.d)}`, 'm', r2(t.len)]));
    HP.fittings().forEach(a => red.push([`${a.name} · ${HP.SYS[a.sys].name} Ø ${HP.fmtD(a.d)}`, 'und', a.n]));
    Object.entries(q.fixtures).forEach(([k, c]) => { const F = HP.FIX[k]; if (F && ['san', 'coc', 'red'].includes(F.cat)) red.push([F.name, 'und', c]); });
    arq.push(['Longitud de muros', 'm', r2(q.walls.len)], ['Área neta de muros', 'm²', r2(q.walls.area)]);
    const doors = {}, wins = {};
    P.openings.forEach(o => { const map = o.type === 'door' ? doors : wins, name = o.type === 'door' ? (HP.DOOR[o.style] || o.style) : (HP.WIN[o.style] || o.style); map[name] = (map[name] || 0) + 1; });
    Object.entries(doors).forEach(([n, c]) => arq.push([`Puerta · ${n}`, 'und', c]));
    Object.entries(wins).forEach(([n, c]) => arq.push([`Ventana · ${n}`, 'und', c]));
    Object.entries(q.floors).forEach(([m, a]) => arq.push([`Piso · ${(HP.FLOORMAT || {})[m] || m}`, 'm²', r2(a)]));
    Object.entries(q.fixtures).forEach(([k, c]) => { const F = HP.FIX[k]; if (F && F.cat === 'mob') arq.push([`Mobiliario · ${F.name}`, 'und', c]); });
    out.push({ area: 'Redes sanitarias', rows: red }, { area: 'Muros y elementos arquitectónicos', rows: arq });
    return out;
  };

  // Precio unitario de una actividad: el que se escribe en el APU (con respaldo para datos anteriores).
  HP.apuCalc = function (a) {
    const pu = a.pu !== undefined ? num(a.pu) : a.costo !== undefined ? num(a.costo) : ['mat', 'mo', 'eq', 'tr', 'otros'].reduce((s, k) => s + num(a[k]), 0);
    return { pu };
  };

  // Texto con el que se busca y se muestra una actividad del APU en el presupuesto.
  function actLabel(a) { return (a.code ? a.code + ' · ' : '') + (a.desc || 'Sin descripción'); }

  // Fila de cantidad sugerida: busca el concepto en las cantidades por área.
  function sugerido(concepto) {
    let found = null;
    HP.cantidadesArea().forEach(s => s.rows.forEach(r => { if (!found && r[0] === concepto) found = r; }));
    return found;
  }

  function flatConceptos() {
    const L = [];
    HP.cantidadesArea().forEach(s => s.rows.forEach(r => L.push({ area: s.area, label: r[0], unidad: r[1], cantidad: r[2] })));
    return L;
  }

  function tabsHTML(t) {
    const T = [['apu', 'Análisis de precios unitarios'], ['pres', 'Presupuesto'], ['cant', 'Cantidades por área']];
    return `<div class="apu-tabs" style="display:flex;gap:6px;margin:4px 0 12px">${T.map(([k, l]) => `<button class="chip${t === k ? ' on' : ''}" data-apu-tab="${k}"${t === k ? ' aria-current="true"' : ''}>${l}</button>`).join('')}</div>`;
  }

  function apuTable() {
    const A = HP.apuData();
    const rows = A.acts.map(a => {
      const inp = (k, v, w) => `<td><input type="text" ${k === 'pu' ? 'inputmode="decimal" ' : ''}data-apu="${k}" data-id="${a.id}" value="${HP.esc(v ?? '')}" style="width:${w || 84}px"></td>`;
      return `<tr>${inp('code', a.code, 64)}${inp('desc', a.desc, 260)}<td><select data-apu="unit" data-id="${a.id}">${UNID.map(u => `<option${u === a.unit ? ' selected' : ''}>${u}</option>`).join('')}</select></td>${inp('pu', a.pu ?? a.costo ?? '', 130)}<td><button class="btn" data-apu-del="${a.id}">Quitar</button></td></tr>`;
    }).join('');
    return `<p class="cxnote" style="margin:0 0 8px">Escribe la descripción, la unidad y el precio unitario de cada actividad. En Presupuesto eliges la actividad que corresponde a cada concepto.</p><div style="overflow:auto"><table class="apu-t" style="border-collapse:collapse;width:100%;font-size:12px">
      <thead><tr><th>Código</th><th>Descripción</th><th>Unidad</th><th>Precio unitario</th><th></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="5" class="muted" style="padding:10px">Aún no hay actividades. Agrega la primera con el botón de abajo.</td></tr>`}</tbody></table></div>
      <div class="btns" style="margin-top:8px"><button class="btn pri" data-apu-add>Agregar actividad</button></div>`;
  }

  // Conceptos del presupuesto: salen solos de las cantidades del dibujo. El usuario solo escribe el precio.
  HP.presRows = function () {
    const A = HP.apuData();
    return HP.cantidadesArea().flatMap(s => s.rows.map(r => {
      const key = s.area + '|' + r[0], cant = num(r[2]);
      const act = A.links && A.links[key] ? A.acts.find(a => a.id === A.links[key]) : null;
      const pu = act ? HP.apuCalc(act).pu : num(A.prices[key]);
      return { key, area: s.area, desc: r[0], unit: r[1], cant, pu, parcial: pu * cant, act: act || null, actLabel: act ? actLabel(act) : '' };
    }));
  };
  HP.presTotals = function (rows) {
    return { total: rows.reduce((t, r) => t + r.parcial, 0) };
  };
  function presTable() {
    const A = HP.apuData(), rows = HP.presRows(), t = HP.presTotals(rows);
    let body = '', last = null;
    rows.forEach(r => {
      if (r.area !== last) { body += `<tr class="sec"><td colspan="6">${HP.esc(r.area)}</td></tr>`; last = r.area; }
      const opts = A.acts.map(a => `<option value="${a.id}"${r.act && r.act.id === a.id ? ' selected' : ''}>${HP.esc(actLabel(a))}</option>`).join('');
      const sel = `<select data-prcl="${HP.esc(r.key)}" style="width:250px"><option value="">— sin actividad —</option>${opts}</select>`;
      const manual = r.act ? `<span class="small muted">según APU</span>` : `<input type="text" inputmode="decimal" data-prc="${HP.esc(r.key)}" value="${HP.esc(A.prices[r.key] ?? '')}" placeholder="0" style="width:110px">`;
      body += `<tr><td>${HP.esc(r.desc)}</td><td style="text-align:center">${HP.esc(r.unit)}</td><td class="num">${money(r.cant)}</td><td>${sel}</td><td>${manual}</td><td class="num"><b>${money(r.parcial)}</b></td></tr>`;
    });
    return `<p class="cxnote" style="margin:0 0 8px">Elige en cada concepto la actividad del APU. Su precio unitario se usa en el cálculo. Si el concepto no tiene actividad, escribe el precio a mano.</p>
      <div style="overflow:auto"><table class="apu-t" style="border-collapse:collapse;width:100%;font-size:12px">
      <thead><tr><th>Concepto</th><th>Unidad</th><th>Cantidad (dibujo)</th><th>Actividad del APU</th><th>Precio manual</th><th>Parcial</th></tr></thead>
      <tbody>${body || `<tr><td colspan="6" class="muted" style="padding:10px">Dibuja el plano: aquí aparecen solos los conceptos y sus cantidades.</td></tr>`}</tbody></table></div>
      <table class="apu-t" style="border-collapse:collapse;margin-top:12px;font-size:13px;min-width:320px">
        <tr><th>Valor total</th><th class="num">${money(t.total)}</th></tr>
      </table>
      <div class="btns" style="margin-top:8px"><button class="btn" data-apu-csv>CSV</button><button class="btn pri" data-apu-pdf>Ver PDF</button></div>`;
  }

  function cantTable() {
    return HP.cantidadesArea().map(s => `<h4 style="margin:12px 0 6px;color:#0f4d42">${HP.esc(s.area)}</h4>
      <table class="apu-t" style="border-collapse:collapse;width:100%;font-size:12px"><thead><tr><th style="text-align:left">Concepto</th><th>Unidad</th><th>Cantidad</th></tr></thead>
      <tbody>${s.rows.map(r => `<tr><td>${HP.esc(r[0])}</td><td style="text-align:center">${r[1]}</td><td class="num">${money(r[2])}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Sin elementos en esta área</td></tr>'}</tbody></table>`).join('')
      + `<p class="small muted" style="margin-top:8px">Las cantidades salen de los elementos del dibujo. Cuando cambies el plano, aquí se actualizan y el presupuesto muestra “≠ dibujo” en las líneas vinculadas.</p>`;
  }

  HP.apuHTML = function (tab) {
    const body = tab === 'pres' ? presTable() : tab === 'cant' ? cantTable() : apuTable();
    return tabsHTML(tab) + body;
  };

  HP.openAPU = function (tab) {
    HP.apuData();
    $m('APU y presupuesto', HP.apuHTML(tab || 'apu'));
    const box = document.querySelector('#modal > *'); if (box) box.style.maxWidth = 'min(1120px, 96vw)';
    wire();
  };
  function $m(title, html) { document.getElementById('mTitle').textContent = title; document.getElementById('mBody').innerHTML = html; document.getElementById('modal').hidden = false; }
  function rerender(tab) { const b = document.getElementById('mBody'); const sc = b.scrollTop; b.innerHTML = HP.apuHTML(tab); b.scrollTop = sc; }
  function curTab() { const on = document.querySelector('[data-apu-tab][aria-current="true"]'); return on ? on.dataset.apuTab : 'apu'; }

  function wire() {
    const b = document.getElementById('mBody');
    if (b._apu) return; b._apu = true;
    b.addEventListener('click', e => {
      const t = e.target.closest('[data-apu-tab],[data-apu-add],[data-apu-del],[data-apul-add],[data-apul-del],[data-apu-csv],[data-apu-pdf]'); if (!t) return;
      const A = HP.apuData();
      if (t.dataset.apuTab) return rerender(t.dataset.apuTab);
      if (t.hasAttribute('data-apu-add')) { A.acts.push({ id: HP.uid('a'), code: String(A.acts.length + 1).padStart(3, '0'), desc: '', unit: 'm', pu: '' }); HP.commit(); return rerender('apu'); }
      if (t.dataset.apuDel) { A.acts = A.acts.filter(x => x.id !== t.dataset.apuDel); A.lines = A.lines.filter(l => l.actId !== t.dataset.apuDel); Object.keys(A.links || {}).forEach(k => { if (A.links[k] === t.dataset.apuDel) delete A.links[k]; }); HP.commit(); return rerender('apu'); }
      if (t.hasAttribute('data-apul-add')) { A.lines.push({ id: HP.uid('l'), actId: '', fuente: '', cantidad: '' }); HP.commit(); return rerender('pres'); }
      if (t.dataset.apulDel) { A.lines = A.lines.filter(l => l.id !== t.dataset.apulDel); HP.commit(); return rerender('pres'); }
      if (t.hasAttribute('data-apu-csv')) return HP.download(HP.safeName() + '_presupuesto.csv', presupuestoCSV(), 'text/csv');
      if (t.hasAttribute('data-apu-pdf')) return presupuestoPDF(() => HP.openAPU('pres'));
    });
    b.addEventListener('change', e => {
      const A = HP.apuData(), el = e.target;
      if (el.dataset.prc) { HP.apuData().prices[el.dataset.prc] = el.value; HP.commit(); return rerender('pres'); }
      if (el.dataset.prcl) { A.links = A.links || {}; if (el.value) A.links[el.dataset.prcl] = el.value; else delete A.links[el.dataset.prcl]; HP.commit(); return rerender('pres'); }
      if (el.dataset.apu) { const a = A.acts.find(x => x.id === el.dataset.id); if (a) a[el.dataset.apu] = el.value; HP.commit(); return rerender('apu'); }
      if (el.dataset.apul) { const l = A.lines.find(x => x.id === el.dataset.id); if (!l) return; l[el.dataset.apul] = el.value; if (el.dataset.apul === 'cantidad') l.cantidad = el.value; HP.commit(); return rerender('pres'); }
    });
  }

  HP.presupuestoCSV = function () { return presupuestoCSV(); };
  HP.apuCSV = function () { return HP.apuCSVExport(); };
  HP.presupuestoPDF = function (back) { return presupuestoPDF(back); };
  function presupuestoRows() { return HP.presRows(); }
  function presupuestoCSV() {
    const n = v => String(r2(v)).replace('.', ',');
    const R = HP.presRows(), t = HP.presTotals(R);
    const rows = [['Civil A3D — Presupuesto', HP.P.name], [], ['Área', 'Concepto', 'Unidad', 'Cantidad', 'Precio unitario', 'Costo parcial']];
    R.forEach(r => rows.push([r.area, r.desc, r.unit, n(r.cant), n(r.pu), n(r.parcial)]));
    rows.push([], ['', '', '', '', 'Valor total', n(t.total)]);
    return '﻿' + rows.map(r => r.map(c => { c = String(c ?? ''); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';')).join('\r\n');
  }
  // Presupuesto en PDF real (tabla A4 con Helvetica). No abre la ventana de impresión.
  function presupuestoPDFFile() {
    const R = HP.presRows(), t = HP.presTotals(R);
    const rows = R.map(r => [r.desc, r.unit, money(r.cant), money(r.pu), money(r.parcial)]);
    const pdf = HP.pdfTable({
      title: 'Presupuesto de obra',
      sub: HP.P.name + ' · ' + new Date().toLocaleDateString('es-CO'),
      cols: [{ h: 'Concepto', w: 210, al: 'l' }, { h: 'Unidad', w: 50, al: 'c' }, { h: 'Cantidad', w: 70, al: 'r' }, { h: 'Precio unitario', w: 80, al: 'r' }, { h: 'Parcial', w: 90, al: 'r' }],
      rows, total: ['Valor total', money(t.total)]
    });
    return { name: HP.safeName() + '_presupuesto.pdf', pdf };
  }
  HP.presupuestoPDFFile = presupuestoPDFFile;
  // Vista previa del PDF del presupuesto; "back" vuelve a la pantalla anterior
  function presupuestoPDF(back) {
    const f = presupuestoPDFFile();
    HP.pdfPreview('Presupuesto · PDF', [{ name: f.name, pdf: f.pdf, img: null, note: 'Tabla A4 con cantidades, precios unitarios y costo parcial' }], back);
  }
})(window.HP);

/* Paquete completo por carpetas. Solo se incluyen los archivos que se generan; las carpetas vacías no se crean. */
(function (HP) {
  'use strict';
  HP.buildPaquete = async function (v3, plan) {
    const P = HP.P, base = HP.safeName(), carpetas = {};
    const add = (dir, name, data) => { if (data == null || data === '') return; (carpetas[dir] = carpetas[dir] || []).push({ name: dir + '/' + name, data }); };
    // 01 Planos: la hoja se entrega como página lista para imprimir a PDF (el navegador genera el PDF con el tamaño de papel fijado).
    try { add('01_PLANOS_PDF', base + '_hoja_A1_imprimir.html', HP.sheetDoc({ paper: 'A1', orient: 'h', escala: 'auto', margen: 10, pos: 'der', rotulo: { proyecto: P.name, vivienda: (P.info || {}).vivienda, cliente: (P.info || {}).cliente, direccion: (P.info || {}).direccion, disenador: (P.info || {}).disenador, plano: (P.info || {}).plano, hoja: (P.info || {}).hoja || '1' } }, true)); } catch (e) { }
    // 02 CAD
    try { add('02_PLANOS_CAD', base + '_2D.dxf', HP.exportDXF(false)); } catch (e) { }
    [[HP.SANSYS, 'sanitario'], [HP.HIDSYS, 'hidraulico']].forEach(([sy, f]) => { const d = HP.isoDXF(sy); if (d) add('02_PLANOS_CAD', base + '_iso_' + f + '.dxf', d); });
    // 03 Imágenes
    try { add('03_IMAGENES', base + '_planta.svg', plan.exportSVG()); } catch (e) { }
    try { const url = v3.snapshot(1400, 900, 2); const buf = await (await fetch(url)).arrayBuffer(); add('03_IMAGENES', base + '_3D.png', new Uint8Array(buf)); } catch (e) { }
    // 04 Documentación
    const I = P.info || {};
    const doc = ['Civil A3D — paquete del proyecto', '', 'Proyecto: ' + P.name, 'Vivienda / plano: ' + (I.vivienda || ''), 'Cliente: ' + (I.cliente || ''), 'Dirección: ' + (I.direccion || ''), 'Diseñó: ' + (I.disenador || ''), 'Código del plano: ' + (I.plano || ''), 'Fecha: ' + new Date().toLocaleDateString('es-CO'), '', 'Los campos vacíos figuran como “Por definir”; complétalos antes de firmar.'].join('\r\n');
    add('04_DOCUMENTACION', 'LEEME.txt', doc);
    // 05 Cantidades
    try { add('05_CANTIDADES_DE_OBRA', base + '_cantidades.csv', HP.exportCSV()); } catch (e) { }
    // 06 APU y presupuesto
    const A = HP.apuData();
    if (A.lines.length) add('06_APU_Y_PRESUPUESTO', base + '_presupuesto.csv', presupuestoCSVExport());
    if (A.acts.length) add('06_APU_Y_PRESUPUESTO', base + '_APU.csv', apuCSVExport());
    const files = [];
    Object.values(carpetas).forEach(list => list.forEach(f => files.push(f)));
    if (!files.length) { HP.toast('No hay archivos para empaquetar todavía'); return; }
    HP.download(base + '_paquete.zip', HP.zip(files));
    HP.toast(`Paquete con ${files.length} archivo(s) en ${Object.keys(carpetas).length} carpeta(s)`);
  };
  function apuCSVExport() {
    const A = HP.apuData(), n = v => String(Math.round(v * 100) / 100).replace('.', ','), rows = [['Código', 'Descripción', 'Unidad', 'Precio unitario']];
    A.acts.forEach(a => rows.push([a.code, a.desc, a.unit, n(HP.apuCalc(a).pu)]));
    return '﻿' + rows.map(r => r.map(c => { c = String(c ?? ''); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';')).join('\r\n');
  }
  function presupuestoCSVExport() { return HP.presupuestoCSV(); }
  HP.apuCSVExport = apuCSVExport;
})(window.HP);
