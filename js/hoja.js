/* Civil A3D — hojas de impresión A0–A4 con cajetín y convenciones automáticas.
   La hoja es un SVG en milímetros: el dibujo sale del mismo motor de planta (sin cambiar sus dimensiones),
   el cajetín y las convenciones se generan aquí. El PDF sale por impresión del navegador con el tamaño de papel fijado. */
(function (HP) {
  'use strict';
  const PAPER = { A0: [1189, 841], A1: [841, 594], A2: [594, 420], A3: [420, 297], A4: [297, 210] };
  const SCALES = [20, 25, 50, 75, 100, 200];
  const BLOCK_W = 78, STRIP_H = 40, GREEN = '#0f4d42', LINE = '#17695a', GREY = '#5d6f6a', PH = '#9aa7a3';

  HP.sheetFormHTML = function () {
    return `<h4>Hoja de impresión (PDF)</h4>
    <div class="fg">
      <label>Papel <select data-hoja="paper">${Object.keys(PAPER).map(k => `<option${k === 'A1' ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
      <label>Orientación <select data-hoja="orient"><option value="h" selected>Horizontal</option><option value="v">Vertical</option></select></label>
      <label>Escala <select data-hoja="escala"><option value="auto" selected>Ajustar a la hoja</option>${SCALES.map(s => `<option value="${s}">1 : ${s}</option>`).join('')}</select></label>
      <label>Márgenes (mm) <input type="number" data-hoja="margen" value="10" min="0" max="40" style="width:70px"></label>
      <label>Cajetín <select data-hoja="pos"><option value="der" selected>A la derecha</option><option value="izq">A la izquierda</option><option value="abajo">Abajo</option></select></label>
    </div>
    `;
  };

  // Lee las opciones de la hoja desde el diálogo. Los campos del rótulo se leen en vivo (data-ex), así la vista previa los refleja.
  function readOpts(root) {
    const v = k => { const el = root.querySelector(`[data-hoja="${k}"]`); return el ? el.value : null; };
    const ex = k => { const el = root.querySelector(`[data-ex="${k}"]`); return el ? el.value.trim() : null; };
    const I = HP.P.info || {};
    return {
      paper: v('paper') || 'A1', orient: v('orient') || 'h', escala: v('escala') || 'auto',
      margen: Math.max(0, Math.min(40, +(v('margen') || 10))), pos: v('pos') || 'der',
      rotulo: {
        proyecto: ex('proj') ?? HP.P.name, vivienda: ex('viv') ?? I.vivienda, cliente: ex('cli') ?? I.cliente,
        direccion: ex('dir') ?? I.direccion, disenador: ex('dis') ?? I.disenador, plano: ex('plano') ?? I.plano, hoja: ex('hoja') ?? (I.hoja || '1')
      }
    };
  }

  function convenciones() {
    const sys = [...new Set(HP.P.pipes.map(p => p.sys))].filter(s => HP.SYS[s]);
    const apar = [...new Set(HP.P.fixtures.map(f => f.type))].filter(t => HP.FIX[t] && ['san', 'coc'].includes(HP.FIX[t].cat));
    return { sys, apar: apar.map(t => HP.FIX[t].name || t) };
  }

  // Dibuja el plano dentro de un área (mm) a la escala pedida. El motor de planta trabaja en píxeles:
  // se dibuja en un espacio virtual y se reduce con F mm por píxel, para que textos y líneas salgan del tamaño de impresión.
  const F = 0.3;
  function drawPlan(ax, ay, aw, ah, escala) {
    const plan = HP.plan;
    let b = HP.bounds(false, HP.P.cur);
    if (!isFinite(b.x0)) b = { x0: 0, y0: 0, x1: 7, y1: 7 };
    const wM = b.x1 - b.x0 + 2, hM = b.y1 - b.y0 + 2;
    const kMM = escala === 'auto' ? Math.min(aw / wM, ah / hM) : 1000 / +escala; // mm por metro sobre el papel
    const overflow = wM * kMM > aw + 0.5 || hM * kMM > ah + 0.5;
    const save = { view: Object.assign({}, plan.view), W: plan.W, H: plan.H, sel: plan.sel };
    plan.view = { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, k: kMM / F }; plan.W = aw / F; plan.H = ah / F; plan.sel = null;
    let body = '';
    try { body = plan.svgBody(true); } finally { plan.view = save.view; plan.W = save.W; plan.H = save.H; plan.sel = save.sel; plan.dirty = true; }
    const svg = `<svg x="${ax}" y="${ay}" width="${aw}" height="${ah}" viewBox="0 0 ${aw} ${ah}" overflow="hidden" font-family="IBM Plex Sans, Segoe UI, Arial, sans-serif"><g transform="scale(${F})">${body}</g></svg>`;
    return { svg, scale: Math.round(1000 / kMM), overflow };
  }

  function txt(x, y, s, size, o = {}) {
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${o.fill || '#1d2b28'}" font-weight="${o.bold ? 700 : 400}" letter-spacing="${o.ls || 0}" font-family="IBM Plex Sans, Segoe UI, Arial, sans-serif">${HP.esc(String(s ?? ''))}</text>`;
  }
  const logo = (x, y, s) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})"><polygon points="22,3 40,13 40,31 22,41 4,31 4,13" fill="none" stroke="#fff" stroke-width="2.6"/><polygon points="22,12 32,18 32,28 22,34 12,28 12,18" fill="#fff" opacity=".45"/></g>`;

  function fieldBox(x, y, w, h, label, value, o = {}) {
    const empty = !value;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#cfe0db" stroke-width=".3"/>`
      + txt(x + 2.5, y + 4.2, label.toUpperCase(), 2.5, { fill: GREY, ls: .2 })
      + txt(x + 2.5, y + h - 2.8, empty ? 'Por definir' : value, o.size || 3.9, { bold: !empty && !o.plain, fill: empty ? PH : '#1d2b28' });
  }

  function legendBlock(x, y, w, h, horizontal) {
    const c = convenciones();
    let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f6faf9"/>` + txt(x + 3, y + 5.5, 'CONVENCIONES', 2.7, { bold: true, fill: GREEN, ls: .4 });
    const sysX = x + 3, aparX = horizontal ? x + w / 2 + 2 : x + 3;
    let yy = y + 11, ya = horizontal ? y + 11 : 0;
    if (!c.sys.length) out += txt(sysX, yy, 'Sin tuberías en el plano', 2.4, { fill: PH });
    c.sys.forEach(s => {
      const d = HP.SYS[s].dash || '';
      out += `<line x1="${sysX}" y1="${yy - 1}" x2="${sysX + 11}" y2="${yy - 1}" stroke="${HP.sysColor(s)}" stroke-width="1.1" ${d ? `stroke-dasharray="${d.replace(/ /g, ',')}"` : ''}/>` + txt(sysX + 14, yy, HP.SYS[s].name, 2.8);
      yy += 5;
    });
    if (c.apar.length) {
      if (!horizontal) { yy += 2; ya = yy; out += txt(aparX, ya, 'APARATOS', 2.7, { bold: true, fill: GREEN, ls: .4 }); ya += 6; }
      else out += txt(aparX, ya, 'APARATOS', 2.7, { bold: true, fill: GREEN, ls: .4 });
      const base = horizontal ? ya + 6 : ya;
      c.apar.slice(0, horizontal ? 4 : 8).forEach((n, i) => { out += txt(aparX, base + i * 4.8, '•  ' + n, 2.8); });
    }
    return out;
  }

  // Documento SVG completo de la hoja. forPrint: tamaño físico en mm y disparo de impresión.
  HP.sheetSVG = function (o) {
    let [W, H] = PAPER[o.paper] || PAPER.A1;
    if (o.orient === 'v') [W, H] = [H, W];
    const m = o.margen, R = o.rotulo;
    let ax = m, ay = m, aw = W - 2 * m, ah = H - 2 * m, out = '';
    const sideX = o.pos === 'izq' ? m : W - m - BLOCK_W;
    if (o.pos === 'der') aw -= BLOCK_W;
    if (o.pos === 'izq') { ax += BLOCK_W; aw -= BLOCK_W; }
    if (o.pos === 'abajo') ah -= STRIP_H;
    const plan = drawPlan(ax, ay, aw, ah, o.escala);
    const vac = [['Cliente', R.cliente], ['Diseñador', R.disenador]].filter(([, v]) => !v).map(x => x[0]);
    HP._hojaInfo = { overflow: plan.overflow, scale: plan.scale, pipes: HP.P.pipes.length, empties: vac };
    out += `<rect x="${m}" y="${m}" width="${W - 2 * m}" height="${H - 2 * m}" fill="none" stroke="${LINE}" stroke-width=".6"/>`;
    out += plan.svg;
    if (plan.overflow) out += `<rect x="${ax}" y="${ay}" width="${aw}" height="${ah}" fill="none" stroke="#d9473b" stroke-width=".6" stroke-dasharray="3 2"/>` + txt(ax + 2, ay + 4, 'El dibujo no cabe en la hoja a esta escala: revisa el recorte', 2.6, { fill: '#d9473b', bold: true });
    const scaleTxt = o.escala === 'auto' ? `1 : ${plan.scale}` : `1 : ${o.escala}`;
    const fecha = new Date().toLocaleDateString('es-CO');
    if (o.pos === 'abajo') {
      const y0 = H - m - STRIP_H, lw = 44, cw = 92, fx = m + lw, fw = W - 2 * m - lw - cw;
      out += `<rect x="${m}" y="${y0}" width="${W - 2 * m}" height="${STRIP_H}" fill="#fff" stroke="${LINE}" stroke-width=".6"/>`;
      out += `<rect x="${m}" y="${y0}" width="${lw}" height="${STRIP_H}" fill="${GREEN}"/>` + logo(m + lw / 2 - 4, y0 + 4, .22) + txt(m + lw / 2, y0 + 21, 'CIVIL A3D', 4.6, { bold: true, fill: '#fff', ls: .3 }).replace('<text', '<text text-anchor="middle"') + txt(m + lw / 2, y0 + 25.5, 'TREPALACE', 2.3, { fill: '#cfe9e1', ls: .8 }).replace('<text', '<text text-anchor="middle"');
      const cols = [['Proyecto', R.proyecto], ['Cliente', R.cliente], ['Contenido', 'Planta arquitectónica'], ['Escala · hoja', scaleTxt + ' · ' + R.hoja], ['Fecha', fecha], ['Diseñador', R.disenador]];
      const cw2 = fw / cols.length;
      cols.forEach(([l, v], i) => { out += fieldBox(fx + i * cw2, y0, cw2, STRIP_H, l, v, { size: 3.6 }); });
      out += `<rect x="${fx + fw}" y="${y0}" width="${cw}" height="${STRIP_H}" fill="#f6faf9" stroke="${LINE}" stroke-width=".4"/>` + legendBlock(fx + fw, y0, cw, STRIP_H, true).replace(/<rect[^>]*fill="#f6faf9"\/>/, '');
      out += `<rect x="${W - m - 26}" y="${y0 - 0}" width="0" height="0"/>`;
    } else {
      const y0 = m, bh = H - 2 * m, bw = BLOCK_W;
      out += `<rect x="${sideX}" y="${y0}" width="${bw}" height="${bh}" fill="#fff" stroke="${LINE}" stroke-width=".6"/>`;
      out += `<rect x="${sideX}" y="${y0}" width="${bw}" height="26" fill="${GREEN}"/>` + logo(sideX + bw / 2 - 5, y0 + 3.5, .26)
        + txt(sideX + bw / 2, y0 + 18, 'CIVIL A3D', 6, { bold: true, fill: '#fff', ls: .3 }).replace('<text', '<text text-anchor="middle"')
        + txt(sideX + bw / 2, y0 + 23.5, 'TREPALACE', 2.4, { fill: '#cfe9e1', ls: .8 }).replace('<text', '<text text-anchor="middle"');
      let yy = y0 + 26;
      const rows = [['Proyecto', R.proyecto, 13], ['Cliente', R.cliente, 13], ['Plano', R.plano, 13], ['Contenido', 'Planta arquitectónica', 13]];
      rows.forEach(([l, v, h]) => { out += fieldBox(sideX, yy, bw, h, l, v, { size: l === 'Plano' ? 6.5 : 3.9 }); yy += h; });
      out += fieldBox(sideX, yy, bw / 2, 13, 'Escala', scaleTxt, { size: 3.9 }) + fieldBox(sideX + bw / 2, yy, bw / 2, 13, 'Hoja', R.hoja, { size: 3.9 }); yy += 13;
      out += fieldBox(sideX, yy, bw, 13, 'Fecha', fecha) + fieldBox(sideX, yy + 13, bw, 13, 'Diseñador', R.disenador);
      yy += 26;
      out += `<rect x="${sideX}" y="${yy}" width="${bw}" height="${y0 + bh - yy}" fill="#f6faf9" stroke="${LINE}" stroke-width=".4"/>` + legendBlock(sideX, yy, bw, y0 + bh - yy).replace(/<rect[^>]*fill="#f6faf9"\/>/, '');
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">${out}</svg>`;
  };

  function sheetDoc(o, forPrint) {
    let [W, H] = PAPER[o.paper] || PAPER.A1;
    if (o.orient === 'v') [W, H] = [H, W];
    const title = HP.esc((HP.P.name || 'Plano') + ' · hoja ' + o.paper);
    const css = forPrint
      ? `@page{size:${W}mm ${H}mm;margin:0}html,body{margin:0;width:${W}mm;height:${H}mm;background:#fff}svg{display:block;width:${W}mm;height:${H}mm}`
      : `html,body{margin:0;height:100%;background:#fff}svg{display:block;width:100%;height:100%}`;
    const script = forPrint ? `<script>window.addEventListener('load',function(){setTimeout(function(){window.print();},250);});</script>` : '';
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${HP.sheetSVG(o)}${script}</body></html>`;
  }

  HP.sheetDoc = sheetDoc;
  HP.sheetPreview = function (root) {
    const box = root && root.querySelector('#hojaPrev'); if (!box) return;
    const o = readOpts(root), zs = (root.querySelector('[data-cxzoom]') || {}).value || 'fit';
    let [W, H] = PAPER[o.paper] || PAPER.A1; if (o.orient === 'v') [W, H] = [H, W];
    if (!box.querySelector('iframe')) box.innerHTML = '<iframe title="Vista previa de la hoja" style="display:block;border:1px solid #cfe0db;border-radius:10px;background:#fff;box-shadow:0 6px 24px rgba(15,77,66,.12)"></iframe>';
    const fr = box.querySelector('iframe');
    fr.srcdoc = sheetDoc(o, false);
    fr.style.width = zs === 'fit' ? '100%' : zs + '%';
    fr.style.aspectRatio = W + ' / ' + H;
    const out = root.querySelector('#cxChecks'); const i = HP._hojaInfo || {};
    if (out) {
      const it = [];
      if (i.overflow) it.push(['err', 'El dibujo no cabe a esta escala. Usa “Ajustar a la hoja” o un papel más grande.']);
      if (!i.pipes) it.push(['info', 'El plano no tiene tuberías: la leyenda de redes sale vacía.']);
      if (i.empties && i.empties.length) it.push(['info', 'Campos sin llenar (salen como “Por definir”): ' + i.empties.join(', ') + '.']);
      if (!it.some(x => x[0] === 'err')) it.unshift(['ok', 'Hoja lista · escala 1 : ' + i.scale + ' · ' + o.paper + (o.orient === 'v' ? ' vertical' : ' horizontal') + '.']);
      const ico = { ok: '✔', err: '⛔', info: 'ℹ' }, col = { ok: '#17695a', err: '#b3261e', info: '#5d6f6a' };
      out.innerHTML = '<b style="color:#0f4d42">Antes de exportar</b><ul style="list-style:none;padding:0;margin:6px 0 0;display:grid;gap:4px">' + it.map(([k, t]) => `<li style="color:${col[k]}">${ico[k]} ${HP.esc(t)}</li>`).join('') + '</ul>';
    }
  };

  // PDF de la hoja: se rasteriza el SVG de la hoja a JPEG (escala por mm según el papel) y se incrusta en una página del tamaño del papel.
  HP.sheetPDF = async function (root, back) {
    const o = readOpts(root);
    let [W, H] = PAPER[o.paper] || PAPER.A1; if (o.orient === 'v') [W, H] = [H, W];
    const k = Math.min(5, Math.sqrt(16e6 / (W * H)));
    const pxW = Math.round(W * k), pxH = Math.round(H * k);
    const svg = HP.sheetSVG(o).replace('width="100%" height="100%"', `width="${pxW}" height="${pxH}"`);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const c = await HP.canvasFromUrl(url);
      const r = await HP.pdfFromCanvas(c, W * 72 / 25.4, H * 72 / 25.4);
      const i = HP._hojaInfo || {};
      HP.pdfPreview('Hoja ' + o.paper + ' · PDF', [{ name: HP.safeName() + '_hoja_' + o.paper + '.pdf', pdf: r.pdf, img: r.jpeg,
        note: `${o.paper} ${o.orient === 'v' ? 'vertical' : 'horizontal'} · escala 1 : ${i.scale} · ${pxW}×${pxH} px` }], back);
    } finally { URL.revokeObjectURL(url); }
  };

  HP.sheetPrint = function (root) {
    const o = readOpts(root);
    const blob = new Blob([sheetDoc(o, true)], { type: 'text/html' });
    const w = window.open(URL.createObjectURL(blob), '_blank');
    if (!w) HP.toast('El navegador bloqueó la ventana. Permite las ventanas emergentes para imprimir la hoja');
    else HP.toast('Se abre la hoja: elige “Guardar como PDF” en la impresora. El tamaño del papel ya viene fijado');
  };
})(window.HP);
