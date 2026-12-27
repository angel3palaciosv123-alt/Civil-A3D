/* Civil A3D — PDF generados dentro de la app (sin ventana de impresión).
   - HP.pdfFromJpeg: una página con una imagen JPEG (vistas 3D y hojas de plano).
   - HP.pdfTable: tabla de texto en A4 (presupuesto), con Helvetica.
   - HP.pdfPreview: muestra el PDF antes de descargarlo. */
(function (HP) {
  'use strict';
  const enc = new TextEncoder();
  const T = s => enc.encode(s);
  const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; };
  const stream = (dict, bytes) => cat(T('<< ' + dict + ' /Length ' + bytes.length + ' >>\nstream\n'), bytes, T('\nendstream'));
  const L1 = s => String(s ?? '').replace(/[^\x00-\xff]/g, '?');
  const esc = s => L1(s).replace(/[\\()]/g, '\\$&');
  const bytesOf = str => Uint8Array.from(str, c => c.charCodeAt(0) & 255);

  // Ensambla objetos PDF 1.4 con tabla xref
  function assemble(objs) {
    const parts = [], offs = []; let len = 0;
    const push = u => { parts.push(u); len += u.length; };
    push(T('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'));
    objs.forEach((b, i) => { offs.push(len); push(T((i + 1) + ' 0 obj\n')); push(b); push(T('\nendobj\n')); });
    const xr = len;
    let x = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offs.forEach(o => { x += String(o).padStart(10, '0') + ' 00000 n \n'; });
    push(T(x + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF\n'));
    return new Blob(parts, { type: 'application/pdf' });
  }

  // Una página con la imagen JPEG centrada y ajustada (W y H en puntos)
  HP.pdfFromJpeg = function (jpeg, pxW, pxH, W, H) {
    const m = 18, s = Math.min((W - 2 * m) / pxW, (H - 2 * m) / pxH), dw = pxW * s, dh = pxH * s, x = (W - dw) / 2, y = (H - dh) / 2;
    return assemble([
      T('<< /Type /Catalog /Pages 2 0 R >>'),
      T('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
      T(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> /ProcSet [/PDF /ImageC] >> /Contents 5 0 R >>`),
      stream(`/Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, jpeg),
      stream('', T(`q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`))
    ]);
  };

  // Tabla en A4 vertical: cols [{h, w, al}], rows [[...]], total [etiqueta, valor]
  HP.pdfTable = function (o) {
    const W = 595.28, H = 841.89, M = 40, GREEN = [0.06, 0.30, 0.26], LIGHT = [0.91, 0.96, 0.94], GRID = [0.78, 0.86, 0.84], TXT = [0.12, 0.16, 0.15], GREY = [0.36, 0.43, 0.42], WHITE = [1, 1, 1];
    const tot = o.cols.reduce((s, c) => s + c.w, 0), k = (W - 2 * M) / tot, wd = o.cols.map(c => c.w * k);
    const xs = []; wd.reduce((x, w) => { xs.push(x); return x + w; }, M);
    const pages = []; let ops, y;
    const col = c => `${c[0]} ${c[1]} ${c[2]} rg`;
    const tx = (s, x, yy, size, b, c) => ops.push(`${col(c || TXT)} BT ${b ? '/F2' : '/F1'} ${size} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td (${esc(s)}) Tj ET`);
    const tw = (s, size, b) => L1(s).length * size * (b ? 0.56 : 0.5);
    const cell = (s, i, yy, size, b, c, al) => {
      const cx = xs[i], w = wd[i];
      const x = al === 'r' ? cx + w - 4 - tw(s, size, b) : al === 'c' ? cx + (w - tw(s, size, b)) / 2 : cx + 4;
      tx(s, x, yy, size, b, c);
    };
    const newPage = () => { ops = []; pages.push(ops); y = H - M - 44; };
    const header = () => {
      ops.push(`${col(GREEN)} ${M} ${(y - 18).toFixed(2)} ${(W - 2 * M).toFixed(2)} 18 re f`);
      o.cols.forEach((c, i) => cell(c.h, i, y - 12, 8.5, true, WHITE, c.al));
      y -= 18;
    };
    newPage();
    tx(o.title, M, H - M - 12, 16, true, GREEN);
    tx(o.sub || '', M, H - M - 28, 9, false, GREY);
    header();
    o.rows.forEach((r, n) => {
      if (y - 16 < M + 34) { newPage(); header(); }
      if (n % 2) ops.push(`${col(LIGHT)} ${M} ${(y - 16).toFixed(2)} ${(W - 2 * M).toFixed(2)} 16 re f`);
      r.forEach((v, i) => cell(v, i, y - 11, 8.5, false, TXT, o.cols[i].al));
      ops.push(`${col(GRID)} RG 0.4 w ${M} ${(y - 16).toFixed(2)} m ${(W - M).toFixed(2)} ${(y - 16).toFixed(2)} l S`);
      y -= 16;
    });
    if (o.total) {
      if (y - 22 < M + 34) { newPage(); header(); }
      ops.push(`${col(LIGHT)} ${M} ${(y - 20).toFixed(2)} ${(W - 2 * M).toFixed(2)} 20 re f`);
      tx(o.total[0], xs[0] + 4, y - 13, 9.5, true, GREEN);
      cell(o.total[1], o.cols.length - 1, y - 13, 9.5, true, GREEN, 'r');
      y -= 20;
    }
    pages.forEach((p, i) => { p.push(`${col(GREY)} BT /F1 7.5 Tf ${(W - M - 60).toFixed(2)} ${(M - 18).toFixed(2)} Td (Página ${i + 1} de ${pages.length}) Tj ET`); });
    const objs = [T('<< /Type /Catalog /Pages 2 0 R >>'), T(`<< /Type /Pages /Kids [${pages.map((_, i) => (5 + 2 * i) + ' 0 R').join(' ')}] /Count ${pages.length} >>`),
      T('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), T('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')];
    pages.forEach((p, i) => {
      objs.push(T(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + 2 * i} 0 R >>`));
      objs.push(stream('', bytesOf(p.join('\n'))));
    });
    return assemble(objs);
  };

  // Canvas desde una imagen (data URL o blob URL), sobre fondo blanco
  HP.canvasFromUrl = function (url) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); res(c); };
      im.onerror = () => rej(new Error('No se pudo leer la imagen'));
      im.src = url;
    });
  };
  HP.canvasToJpeg = function (c, q) {
    return new Promise((res, rej) => c.toBlob(b => b ? b.arrayBuffer().then(a => res(new Uint8Array(a)), rej) : rej(new Error('Canvas vacío')), 'image/jpeg', q || 0.9));
  };
  // Canvas -> { pdf, jpeg } en una página W×H puntos
  HP.pdfFromCanvas = async function (c, W, H) {
    const jpeg = await HP.canvasToJpeg(c, 0.9);
    return { pdf: HP.pdfFromJpeg(jpeg, c.width, c.height, W, H), jpeg: new Blob([jpeg], { type: 'image/jpeg' }) };
  };

  // Vista previa: imágenes (JPEG) o PDF embebido; descargar y abrir en pestaña
  HP.pdfPreview = function (title, items, back) {
    HP._pdfItems = items.map(it => ({ ...it, pdfUrl: URL.createObjectURL(it.pdf), imgUrl: it.img ? URL.createObjectURL(it.img) : null }));
    const $ = s => document.querySelector(s);
    $('#modal').classList.remove('cx');
    $('#modal').classList.remove('tool'); $('#modal').classList.add('pv');
    $('#mTitle').textContent = title;
    $('#mBody').innerHTML = `<div class="pvgal">${HP._pdfItems.map((it, i) => `<figure class="pvit">
        <div class="pvview">${it.imgUrl ? `<img src="${it.imgUrl}" alt="Vista previa de ${HP.esc(it.name)}">` : `<iframe src="${it.pdfUrl}" title="Vista previa PDF"></iframe>`}</div>
        <figcaption><b>${HP.esc(it.name)}</b><span class="pvnote">${HP.esc(it.note || '')}</span>
          <div class="pvbtns"><button class="btn pri" data-pdfdl="${i}">Descargar PDF</button><button class="btn" data-pdfopen="${i}">Abrir en pestaña</button></div></figcaption></figure>`).join('')}</div>
      <div class="btns" style="padding:0 4px 6px">${back ? '<button class="btn" data-pdfback>Volver</button>' : ''}</div>`;
    $('#mBody').onclick = e => {
      const d = e.target.closest('[data-pdfdl]'), o = e.target.closest('[data-pdfopen]'), b = e.target.closest('[data-pdfback]');
      if (d) { const it = HP._pdfItems[+d.dataset.pdfdl]; HP.download(it.name, it.pdf, 'application/pdf'); }
      if (o) window.open(HP._pdfItems[+o.dataset.pdfopen].pdfUrl, '_blank');
      if (b) back();
    };
    $('#modal').hidden = false;
  };
})(window.HP);
