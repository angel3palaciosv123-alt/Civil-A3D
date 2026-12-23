/* Civil A3D — vistas de catálogo y de propiedades:
   - HP.isoFaces: isométrica a partir de caras 3D (escaleras, piscinas, rejas, sólidos).
   - HP.footSvg: planta (huella) a partir de las caras horizontales de esas mismas piezas.
   - HP.winPlanPaths: símbolo de planta de cada diseño de ventana (lo usa el plano y las vistas previas).
   - HP.opPlanSvg: símbolo de planta de una puerta o ventana, para el panel de propiedades. */
(function (HP) {
  'use strict';
  const C30 = Math.cos(Math.PI / 6);
  const pr = (x, y, z) => [(x - y) * C30, -(x + y) * 0.5 - z];
  // luz desde arriba y a la izquierda del observador
  const LG = (() => { const v = [-0.35, -0.55, 0.76], l = Math.hypot(v[0], v[1], v[2]); return v.map(c => c / l); })();
  const shade = (hex, f) => {
    const n = parseInt(String(hex || '#8a9598').replace('#', ''), 16) || 0;
    const g = v => Math.max(0, Math.min(255, Math.round(v * f)));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => g(v).toString(16).padStart(2, '0')).join('');
  };
  // acepta sólidos ({faces, col}), caras sueltas ({n, loops}) o listas de ambos
  const items = list => [].concat(...[].concat(list).filter(Boolean).map(x => (Array.isArray(x) ? x : [x])))
    .flatMap(s => s.faces ? s.faces.map(f => ({ f, col: s.col })) : (s.loops ? [{ f: s, col: s.col }] : []));
  const EMPTY = '<svg viewBox="0 0 100 90" class="iso"></svg>';
  function fitter(xs, ys, maxW, maxH) {
    const mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys);
    const s = Math.min(maxW / ((mxx - mnx) || 1), maxH / ((mxy - mny) || 1));
    const tx = 50 - (mnx + mxx) / 2 * s, ty = 45 - (mny + mxy) / 2 * s;
    return (x, y) => [(x * s + tx).toFixed(2), (y * s + ty).toFixed(2)];
  }

  // isométrica de caras 3D: ordena de lejos a cerca y pinta solo las caras que miran al observador
  HP.isoFaces = function (list) {
    const polys = [];
    items(list).forEach(({ f, col }) => {
      if (!f.n || !f.loops || !f.loops.length) return;
      if (-f.n[0] - f.n[1] + f.n[2] <= 0.001) return;               // el observador está en (-x, -y, +z)
      const all = f.loops.flat(), c = all.reduce((a, q) => [a[0] + q[0] / all.length, a[1] + q[1] / all.length, a[2] + q[2] / all.length], [0, 0, 0]);
      const lit = Math.max(0, f.n[0] * LG[0] + f.n[1] * LG[1] + f.n[2] * LG[2]);
      polys.push({ loops: f.loops.map(L => L.map(q => pr(q[0], q[1], q[2]))), depth: c[0] + c[1] - c[2], fill: shade(col, 0.72 + 0.34 * lit), stroke: shade(col, 0.5) });
    });
    if (!polys.length) return EMPTY;
    polys.sort((a, b) => b.depth - a.depth);
    const xs = [], ys = [];
    polys.forEach(p => p.loops.forEach(L => L.forEach(q => { xs.push(q[0]); ys.push(q[1]); })));
    const T = fitter(xs, ys, 84, 74);
    const path = p => p.loops.map(L => 'M' + L.map(q => T(q[0], q[1]).join(' ')).join('L') + 'Z').join('');
    return `<svg viewBox="0 0 100 90" class="iso">${polys.map(p => `<path d="${path(p)}" fill="${p.fill}" fill-rule="evenodd" stroke="${p.stroke}" stroke-width=".3" stroke-linejoin="round"/>`).join('')}</svg>`;
  };

  // planta: huella de las caras horizontales (vista desde arriba, mismo sentido que el plano)
  HP.footSvg = function (list) {
    const pl = [];
    items(list).forEach(({ f, col }) => { if (f.n && f.loops && f.loops.length && f.n[2] >= 0.9) pl.push({ loops: f.loops, col: col || '#8a9598' }); });
    if (!pl.length) return EMPTY;
    const xs = [], ys = [];
    pl.forEach(p => p.loops.forEach(L => L.forEach(q => { xs.push(q[0]); ys.push(q[1]); })));
    const T = fitter(xs, ys, 84, 74);
    return `<svg viewBox="0 0 100 90" class="iso">${pl.map(p => `<path d="${p.loops.map(L => 'M' + L.map(q => T(q[0], q[1]).join(' ')).join('L') + 'Z').join('')}" fill="${p.col}" fill-opacity=".6" fill-rule="evenodd" stroke="${shade(p.col, 0.6)}" stroke-width=".4"/>`).join('')}</svg>`;
  };

  // Símbolos de planta de ventanas. T(s, f): s a lo largo del vano desde su inicio (m);
  // f en fracciones del semiespesor del muro (1 = cara 1, -1 = cara 2). Devuelve trazos con sw (1 = normal) y blue.
  HP.winPlanPaths = function (style, w, T) {
    const m = w / 2, f3 = v => (+v).toFixed(3), seg = (a, b) => `M${f3(a[0])} ${f3(a[1])}L${f3(b[0])} ${f3(b[1])}`;
    const out = [];
    const add = (d, o) => out.push(Object.assign({ d, sw: 1, dash: '', blue: false }, o || {}));
    add(seg(T(0, 0), T(w, 0)), { sw: 0.6 });                                        // vidrio (eje)
    add(seg(T(0, 1), T(0, -1)) + seg(T(w, 1), T(w, -1)), { sw: 1.4 });               // jambas
    switch (style) {
      case 'corrediza':
        add(seg(T(0, 0.5), T(m + 0.05, 0.5)) + seg(T(m - 0.05, -0.5), T(w, -0.5)), { blue: true, sw: 1.6 });
        break;
      case 'batiente':
        add(seg(T(m, 1), T(m, -1)), { sw: 1.4 });
        break;
      case 'proyectante':
        add(seg(T(0, 0.9), T(m, 0)) + seg(T(w, 0.9), T(m, 0)), { blue: true, dash: '4 3' });
        break;
      case 'guillotina':
        add(seg(T(0, 0.5), T(w, 0.5)) + seg(T(0, -0.5), T(w, -0.5)), { blue: true, sw: 1.4 });
        break;
      case 'oscilo':
        add(seg(T(0, -1), T(m, 0)) + seg(T(w, -1), T(m, 0)), { dash: '4 3' });
        break;
      case 'francesa':
        add(seg(T(0, 1), T(m, 0.1)) + seg(T(w, 1), T(m, 0.1)), { sw: 1.3 });
        break;
      case 'ventanal':
        add(seg(T(w / 3, 1), T(w / 3, -1)) + seg(T(2 * w / 3, 1), T(2 * w / 3, -1)), { sw: 1.2 });
        add(seg(T(0, 0.5), T(2 * w / 3, 0.5)) + seg(T(w / 3, -0.5), T(w, -0.5)), { blue: true, sw: 1.6 });
        break;
      case 'basculante':
        add(seg(T(0, -0.6), T(w, -0.6)), { dash: '4 3' });
        add(seg(T(m - 0.05, -0.6), T(m + 0.05, -0.6)), { sw: 2 });
        break;
      case 'pivotante':
        add(seg(T(0, 1), T(w, -1)), { dash: '4 3' });
        add(seg(T(m - 0.04, 0), T(m + 0.04, 0)), { sw: 2 });
        break;
      case 'celosia':
      case 'persiana':
        add(seg(T(0.02, 0.5), T(w - 0.02, 0.5)) + seg(T(0.02, -0.5), T(w - 0.02, -0.5)), { blue: true, dash: '2 2' });
        break;
      default:
        break;   // fija: solo vidrio
    }
    return out;
  };

  // Símbolos de planta de puertas (en metros; s a lo largo del vano, p perpendicular, + hacia la cara 1)
  function doorPlan(mode, w, t) {
    const L = [], A = [];
    const h = t / 2;
    if (mode === 'double') {
      L.push(`M0 0L0 ${(w / 2).toFixed(3)}`, `M${w.toFixed(3)} 0L${w.toFixed(3)} ${(w / 2).toFixed(3)}`);
      A.push(`M0 ${(w / 2).toFixed(3)}A${(w / 2).toFixed(3)} ${(w / 2).toFixed(3)} 0 0 0 ${(w / 2).toFixed(3)} 0`, `M${w.toFixed(3)} ${(w / 2).toFixed(3)}A${(w / 2).toFixed(3)} ${(w / 2).toFixed(3)} 0 0 1 ${(w / 2).toFixed(3)} 0`);
    } else if (mode === 'slide') {
      L.push(`M0 ${(h / 2).toFixed(3)}L${(w * 0.55).toFixed(3)} ${(h / 2).toFixed(3)}`, `M${(w * 0.45).toFixed(3)} ${(-h / 2).toFixed(3)}L${w.toFixed(3)} ${(-h / 2).toFixed(3)}`);
      A.push(`M0 ${(-h).toFixed(3)}L${w.toFixed(3)} ${(-h).toFixed(3)}`);
    } else if (mode === 'fold') {
      const z = [[0, 0], [w / 4, w * 0.12], [w / 2, 0], [3 * w / 4, w * 0.12], [w, 0]];
      L.push('M' + z.map(q => q.map(v => v.toFixed(3)).join(' ')).join('L'));
    } else if (mode === 'roll' || mode === 'sect') {
      L.push(`M0 ${(-h).toFixed(3)}L${w.toFixed(3)} ${(-h).toFixed(3)}L${w.toFixed(3)} ${h.toFixed(3)}L0 ${h.toFixed(3)}Z`);
      A.push(`M0 0L${w.toFixed(3)} 0`);
    } else {
      // abatible (incluye madera, metal, vidriera, baño…): hoja desde la bisagra y arco de barrido
      L.push(`M0 0L0 ${w.toFixed(3)}`);
      A.push(`M0 ${w.toFixed(3)}A${w.toFixed(3)} ${w.toFixed(3)} 0 0 0 ${w.toFixed(3)} 0`);
    }
    return { L, A };
  }

  // Vista de planta de una puerta o ventana (para el panel de propiedades)
  HP.opPlanSvg = function (op, t) {
    const w = Math.max(0.3, +op.w || 0.9), th = t || 0.15, h = th / 2;
    const isDoor = op.type === 'door';
    const top = isDoor ? -w - 0.05 : -0.2, bot = isDoor ? h + 0.12 : 0.2;
    const vb = `${(-0.15).toFixed(3)} ${top.toFixed(3)} ${(w + 0.3).toFixed(3)} ${(bot - top).toFixed(3)}`;
    let body = `<rect x="-0.15" y="${(-h).toFixed(3)}" width="0.15" height="${th.toFixed(3)}" fill="#e7e2d8" stroke="#8c877c" stroke-width=".006"/>`
      + `<rect x="${w.toFixed(3)}" y="${(-h).toFixed(3)}" width="0.15" height="${th.toFixed(3)}" fill="#e7e2d8" stroke="#8c877c" stroke-width=".006"/>`;
    if (isDoor) {
      const { L, A } = doorPlan(op.style && HP.DOORDEF[op.style] ? HP.DOORDEF[op.style].mode : 'swing', w, th);
      body += L.map(d => `<path d="${d}" fill="none" stroke="#2b3432" stroke-width=".014"/>`).join('')
        + A.map(d => `<path d="${d}" fill="none" stroke="#5d7f8c" stroke-width=".008" stroke-dasharray=".03 .025"/>`).join('');
    } else {
      const T = (s, f) => [s, f * h];
      body += HP.winPlanPaths(op.style || 'corrediza', w, T).map(p => `<path d="${p.d}" fill="none" stroke="${p.blue ? '#4b9ec4' : '#2b3432'}" stroke-width="${(p.sw * 0.012).toFixed(4)}"${p.dash ? ` stroke-dasharray="${p.dash.split(' ').map(v => (+v * 0.012).toFixed(4)).join(' ')}"` : ''}/>`).join('');
    }
    return `<svg viewBox="${vb}" class="iso">${body}</svg>`;
  };
})(window.HP);
