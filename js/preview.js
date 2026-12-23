/* Civil A3D — vista previa isométrica de puertas y ventanas.
   HP.isoPreview(kind, style) devuelve un SVG (viewBox 0 0 80 60) con el elemento
   montado en un trozo de muro, en proyección isométrica, para ver cómo queda antes de colocarlo. */
(function (HP) {
  'use strict';
  const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
  // proyección: x a lo largo del muro, y profundidad, z altura (metros)
  const SC = 20, OX = 30, OY = 82;
  const P = (x, y, z) => [((x - y) * C30) * SC + OX, -((x + y) * S30) * SC - z * SC + OY];
  const poly = (pts, fill, stroke, extra) => {
    const d = pts.map((p, i) => (i ? 'L' : 'M') + P(p[0], p[1], p[2]).map(v => v.toFixed(2)).join(' ')).join('') + 'Z';
    return `<path d="${d}" fill="${fill}" stroke="${stroke || '#2b3432'}" stroke-width=".35" stroke-linejoin="round" ${extra || ''}/>`;
  };
  // caja: cara frontal (y=y0) y superior, lateral derecha (x=x1)
  const box = (x0, x1, y0, y1, z0, z1, c) => {
    const top = [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    const front = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    const side = [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]];
    return poly(front, c[0]) + poly(side, c[1]) + poly(top, c[2]);
  };
  const SHADE = c => [c, shade(c, -22), shade(c, 14)];
  function shade(hex, pct) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = v => Math.max(0, Math.min(255, Math.round(v + (pct / 100) * (pct < 0 ? v : 255 - v))));
    return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  // muro con hueco (x de 0.6 a 1.8 m, altura de piso al dintel)
  function wallWithHole(hz0, hz1) {
    const W = 2.4, T = 0.2, H = 2.6, a = 0.6, b = 1.8;
    const outer = [[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]];
    const hole = [[a, 0, hz0], [b, 0, hz0], [b, 0, hz1], [a, 0, hz1]];
    const front = `<path fill-rule="evenodd" d="${[outer, hole].map(loop => loop.map((p, i) => (i ? 'L' : 'M') + P(p[0], p[1], p[2]).map(v => v.toFixed(2)).join(' ')).join('') + 'Z').join('')}" fill="#e7e2d8" stroke="#8c877c" stroke-width=".35"/>`;
    const top = poly([[0, 0, H], [W, 0, H], [W, T, H], [0, T, H]], '#f6f3ec', '#8c877c');
    const side = poly([[W, 0, 0], [W, T, 0], [W, T, H], [W, 0, H]], '#cfc8ba', '#8c877c');
    return side + top + front;
  }
  const LEAF = '#b98b5a', GLASS = '#bfe3f0', FRAME = '#e8ecee', METAL = '#9aa5ab', DARK = '#5b6265';
  function glassPane(x0, x1, z0, z1, y) {
    return poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], GLASS, '#5d7f8c', 'fill-opacity=".85"');
  }
  function frameBox(x0, x1, z0, z1, y0, y1) { return box(x0, x1, y0, y1, z0, z1, SHADE(FRAME)); }

  function doorSvg(def, st) {
    const a = 0.6, b = 1.8, zh = 2.1, y = 0.05;
    let inner = '';
    const sole = def.deco;
    const leafCol = def.col || (def.tex === 'metal' ? METAL : LEAF);
    if (def.mode === 'roll') {
      // enrollable / estera: lámina o caña enrollada en el dintel
      inner += box(a, b, 0.0, 0.05, zh - 0.25, zh, SHADE(DARK));
      for (let z = 0.15; z < zh - 0.3; z += 0.12) inner += poly([[a, 0.02, z], [b, 0.02, z], [b, 0.02, z + 0.1], [a, 0.02, z + 0.1]], shade(leafCol, z * 10 % 20 - 6), '#6b5a46', 'stroke-width=".2"');
      return inner;
    }
    if (def.mode === 'sect') {
      for (let z = 0; z < zh - 0.05; z += 0.42) inner += poly([[a, y, z], [b, y, z], [b, y, z + 0.38], [a, y, z + 0.38]], shade(leafCol, 2), '#55606a', 'stroke-width=".25"');
      return inner;
    }
    if (def.mode === 'slide') {
      // hoja corrediza delante del muro, a la derecha
      const xm = (a + b) / 2;
      const isGlass = def.glass || sole === 'vidriera';
      inner += isGlass ? glassPane(a, xm + 0.15, 0.05, zh - 0.05, 0.12) : box(a, xm + 0.15, 0.1, 0.14, 0.05, zh - 0.05, SHADE(leafCol));
      if (def.mode === 'double') { }
      return inner;
    }
    // abatible / doble / plegable
    const leaves = def.mode === 'double' ? [[a, (a + b) / 2], [(a + b) / 2, b]] : def.mode === 'fold' ? [[a, a + 0.3], [a + 0.3, a + 0.6], [a + 0.6, a + 0.9], [a + 0.9, b]] : [[a, b]];
    leaves.forEach(([x0, x1], i) => {
      const shift = def.mode === 'fold' ? (i % 2 ? -0.05 : 0.05) : 0;
      const yy = 0.05 + shift;
      if (sole === 'vidriera' || sole === 'principal' || sole === 'ventana_sup' || sole === 'ojo') {
        inner += box(x0, x1, yy - 0.02, yy + 0.04, 0.02, zh, SHADE(leafCol));
        inner += glassPane(x0 + 0.08, x1 - 0.08, 0.6, zh - 0.25, yy + 0.05);
        if (sole === 'ojo') inner += `<circle cx="${P((x0 + x1) / 2, yy + 0.05, 1.5)[0].toFixed(2)}" cy="${P((x0 + x1) / 2, yy + 0.05, 1.5)[1].toFixed(2)}" r="2.2" fill="${GLASS}" stroke="#5d7f8c" stroke-width=".3"/>`;
      } else if (sole === 'louver') {
        inner += box(x0, x1, yy - 0.02, yy + 0.04, 0.02, zh, SHADE(leafCol));
        for (let z = 0.4; z < zh - 0.2; z += 0.2) inner += poly([[x0 + 0.06, yy + 0.05, z], [x1 - 0.06, yy + 0.05, z], [x1 - 0.06, yy + 0.05, z + 0.06], [x0 + 0.06, yy + 0.05, z + 0.06]], DARK, null);
      } else if (sole === 'panel' || sole === 'tablero') {
        inner += box(x0, x1, yy - 0.02, yy + 0.04, 0.02, zh, SHADE(leafCol));
        const tz = sole === 'panel' ? [[0.1, 1.0], [1.1, zh - 0.12]] : [[0.12, 0.78], [0.9, 1.45], [1.57, zh - 0.12]];
        tz.forEach(([z0, z1]) => { inner += poly([[x0 + 0.1, yy + 0.05, z0], [x1 - 0.1, yy + 0.05, z0], [x1 - 0.1, yy + 0.05, z1], [x0 + 0.1, yy + 0.05, z1]], shade(leafCol, -10), '#6b5a46', 'stroke-width=".2"'); });
      } else {
        inner += box(x0, x1, yy - 0.02, yy + 0.04, 0.02, zh, SHADE(leafCol));
        if (sole === 'nervios') for (let x = x0 + 0.15; x < x1 - 0.1; x += 0.15) inner += poly([[x, yy + 0.05, 0.1], [x + 0.03, yy + 0.05, 0.1], [x + 0.03, yy + 0.05, zh - 0.1], [x, yy + 0.05, zh - 0.1]], DARK, null);
        if (sole === 'emerg') inner += box(x0 + 0.1, x1 - 0.1, yy + 0.04, yy + 0.08, 0.98, 1.02, SHADE('#c9ced1'));
      }
    });
    return inner;
  }

  function winSvg(style) {
    const a = 0.6, b = 1.8, z0 = 0.9, z1 = 2.0, y = 0.05, mid = (a + b) / 2;
    let s = frameBox(a - 0.04, b + 0.04, z0 - 0.04, z1 + 0.04, 0.0, 0.1);
    if (style === 'corrediza') {
      s += glassPane(a, mid + 0.02, z0 + 0.04, z1 - 0.04, y + 0.02) + glassPane(mid - 0.02, b, z0 + 0.04, z1 - 0.04, y - 0.06);
    } else if (style === 'batiente') {
      s += glassPane(a + 0.03, b - 0.03, z0 + 0.04, z1 - 0.04, y);
      s += box(mid - 0.02, mid + 0.02, 0.0, 0.1, z0 + 0.04, z1 - 0.04, SHADE(FRAME));
    } else if (style === 'fija') {
      s += glassPane(a + 0.03, b - 0.03, z0 + 0.04, z1 - 0.04, y);
    } else if (style === 'proyectante') {
      s += glassPane(a + 0.03, b - 0.03, z0 + 0.04, z1 - 0.04, y);
      s += box(a + 0.03, b - 0.03, 0.0, 0.1, z0 + 0.5, z0 + 0.54, SHADE(FRAME));
    } else if (style === 'celosia' || style === 'persiana') {
      for (let z = z0 + 0.05; z < z1 - 0.05; z += 0.1) s += poly([[a + 0.03, y, z], [b - 0.03, y, z], [b - 0.03, y, z + 0.05], [a + 0.03, y, z + 0.05]], style === 'persiana' ? METAL : DARK, null);
      if (style === 'persiana') s = frameBox(a - 0.04, b + 0.04, z1, z1 + 0.22, -0.02, 0.14) + s;
    } else if (style === 'guillotina') {
      const zm = (z0 + z1) / 2;
      s += glassPane(a + 0.03, b - 0.03, z0 + 0.04, zm - 0.02, y - 0.02) + glassPane(a + 0.03, b - 0.03, zm + 0.02, z1 - 0.04, y + 0.02);
      s += box(a, b, -0.02, 0.1, zm - 0.02, zm + 0.02, SHADE(FRAME));
    } else if (style === 'oscilo') {
      s += glassPane(a + 0.03, b - 0.03, z0 + 0.04, z1 - 0.04, y);
      s += box(a + 0.03, b - 0.03, 0.0, 0.1, z0 + 0.04, z0 + 0.1, SHADE(DARK));
    } else if (style === 'francesa') {
      s += glassPane(a + 0.03, mid, z0 + 0.04, z1 - 0.04, y + 0.02) + glassPane(mid, b - 0.03, z0 + 0.04, z1 - 0.04, y - 0.02);
      s += box(mid - 0.02, mid + 0.02, 0.0, 0.1, z0 + 0.04, z1 - 0.04, SHADE(FRAME));
    } else if (style === 'ventanal') {
      const a1 = a + (b - a) / 3, b1 = a + 2 * (b - a) / 3;
      s += glassPane(a1 + 0.02, b1 - 0.02, z0 + 0.04, z1 - 0.04, y) + glassPane(a + 0.03, b1 + 0.02, z0 + 0.04, z1 - 0.04, y + 0.02) + glassPane(a1 - 0.02, b - 0.03, z0 + 0.04, z1 - 0.04, y - 0.06);
      s += box(a1 - 0.02, a1 + 0.02, 0.0, 0.1, z0, z1, SHADE(FRAME)) + box(b1 - 0.02, b1 + 0.02, 0.0, 0.1, z0, z1, SHADE(FRAME));
    } else if (style === 'basculante') {
      const zm = z0 + (z1 - z0) * 0.5;
      s += glassPane(a + 0.03, b - 0.03, zm + 0.02, z1 - 0.04, y) + glassPane(a + 0.03, b - 0.03, z0 + 0.04, zm - 0.02, y - 0.07);
      s += box(a, b, 0.0, 0.1, zm - 0.02, zm + 0.02, SHADE(FRAME));
    } else if (style === 'pivotante') {
      s += glassPane(a + 0.03, b - 0.03, z0 + 0.04, z1 - 0.04, y);
      s += box(mid - 0.02, mid + 0.02, 0.0, 0.1, z0 + 0.04, z1 - 0.04, SHADE(FRAME));
    } else {
      s += glassPane(a + 0.03, b - 0.03, z0 + 0.04, z1 - 0.04, y);
    }
    return s;
  }

  HP.isoPreview = function (kind, style) {
    let inner;
    if (kind === 'window') {
      const st = style === 'persiana' ? 'persiana' : style;
      inner = wallWithHole(0.9, 2.0) + winSvg(st);
    } else {
      const def = (HP.DOORDEF || {})[style] || HP.DOORDEF.tablero;
      inner = wallWithHole(0.0, 2.1) + doorSvg(def, style);
    }
    return `<svg viewBox="0 0 100 90" class="iso">${inner}</svg>`;
  };
})(window.HP);

/* Vista previa isométrica de aparatos, cocina y mobiliario: dibuja las piezas 3D del catálogo
   (cajas 'b' y cilindros 'c' aproximados como cajas) ajustadas al recuadro. */
(function (HP) {
  'use strict';
  // Vista isométrica de un aparato: dibuja TODAS sus piezas con su forma real
  // (cajas, placas, cilindros y elipses como prismas, y vidrios translúcidos).
  HP.isoFixture = function (type) {
    const T = HP.FIX[type];
    if (!T || !T.parts) return HP.isoPreview('window', 'fija');
    const pr = (x, y, z) => [(x - y) * Math.cos(Math.PI / 6), -(x + y) * 0.5 - z];
    const N = 18, ang = Array.from({ length: N }, (_, i) => i / N * Math.PI * 2);
    const prims = [];
    T.parts.forEach(p => {
      const k = p[0];
      if (k === 'b') prims.push({ kind: 'box', x0: p[1], y0: p[2], x1: p[3], y1: p[4], z0: p[5], z1: p[6], c: p[7] });
      else if (k === 'p') prims.push({ kind: 'box', x0: p[1], y0: p[2], x1: p[3], y1: p[4], z0: p[5], z1: p[5] + 0.004, c: p[6] });
      else if (k === 'c') prims.push({ kind: 'ell', cx: p[1], cy: p[2], rx: p[3], ry: p[3], z0: p[4], z1: p[5], c: p[6] });
      else if (k === 'e') prims.push({ kind: 'ell', cx: p[1], cy: p[2], rx: p[3], ry: p[4], z0: p[5], z1: p[6], c: p[7] });
      else if (k === 'gx') prims.push({ kind: 'glass', axis: 'x', a0: p[1], a1: p[2], at: p[3], z0: p[4], z1: p[5] });
      else if (k === 'gy') prims.push({ kind: 'glass', axis: 'y', a0: p[1], a1: p[2], at: p[3], z0: p[4], z1: p[5] });
    });
    if (!prims.length) return '';
    // puntos 3D de cada pieza (para ajustar el encuadre)
    const pts3 = prim => {
      if (prim.kind === 'box') return [prim.x0, prim.x1].flatMap(x => [prim.y0, prim.y1].flatMap(y => [prim.z0, prim.z1].map(z => [x, y, z])));
      if (prim.kind === 'ell') return ang.flatMap(a => [prim.z0, prim.z1].map(z => [prim.cx + prim.rx * Math.cos(a), prim.cy + prim.ry * Math.sin(a), z]));
      if (prim.axis === 'x') return [[prim.a0, prim.at, prim.z0], [prim.a1, prim.at, prim.z1]];
      return [[prim.at, prim.a0, prim.z0], [prim.at, prim.a1, prim.z1]];
    };
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    prims.forEach(pr3 => pts3(pr3).forEach(([x, y, z]) => { const q = pr(x, y, z); mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]); }));
    const s = Math.min(84 / (mxx - mnx || 1), 70 / (mxy - mny || 1));
    const tx = 50 - (mnx + mxx) / 2 * s, ty = 45 - (mny + mxy) / 2 * s;
    const pt = (x, y, z) => { const q = pr(x, y, z); return [(q[0] * s + tx).toFixed(2), (q[1] * s + ty).toFixed(2)]; };
    const sh = (hex, f) => { const n = parseInt(String(hex).replace('#', ''), 16); const g = v => Math.max(0, Math.min(255, Math.round(v * f))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => g(v).toString(16).padStart(2, '0')).join(''); };
    const path = (pts, fill, extra) => `<path d="M${pts.map(q => q.join(' ')).join('L')}Z" fill="${fill}" stroke="#2b3432" stroke-width=".3" stroke-linejoin="round"${extra || ''}/>`;
    // pintar de atrás hacia delante (orden por x+y+z, como en las cajas)
    // profundidad por el centro de cada pieza: una tapa siempre se pinta después de las patas que tiene debajo
    // el observador está en −x, −y y arriba: lo más lejano es lo de mayor x+y−z; se pinta primero
    const depth = prim => {
      if (prim.kind === 'box') return (prim.x0 + prim.x1 + prim.y0 + prim.y1 - prim.z0 - prim.z1) / 2;
      if (prim.kind === 'ell') return prim.cx + prim.cy - (prim.z0 + prim.z1) / 2;
      const mx = prim.axis === 'x' ? (prim.a0 + prim.a1) / 2 : prim.at, my = prim.axis === 'x' ? prim.at : (prim.a0 + prim.a1) / 2;
      return mx + my - (prim.z0 + prim.z1) / 2;
    };
    const order = [...prims].sort((a, b) => depth(b) - depth(a));
    let out = '';
    order.forEach(prim => {
      if (prim.kind === 'box') {
        const b = prim;
        out += path([pt(b.x0, b.y0, b.z0), pt(b.x1, b.y0, b.z0), pt(b.x1, b.y0, b.z1), pt(b.x0, b.y0, b.z1)], sh(b.c, 0.82));
        // cara lateral visible: la del lado -x (la proyección mira desde -x, -y y arriba)
        out += path([pt(b.x0, b.y0, b.z0), pt(b.x0, b.y1, b.z0), pt(b.x0, b.y1, b.z1), pt(b.x0, b.y0, b.z1)], sh(b.c, 0.92));
        out += path([pt(b.x0, b.y0, b.z1), pt(b.x1, b.y0, b.z1), pt(b.x1, b.y1, b.z1), pt(b.x0, b.y1, b.z1)], sh(b.c, 1.08));
      } else if (prim.kind === 'ell') {
        // caras laterales visibles (normal con componente hacia +x y -y) + tapa superior
        for (let i = 0; i < N; i++) {
          const a0 = ang[i], a1 = ang[(i + 1) % N], am = (a0 + a1) / 2;
          const nx = Math.cos(am) / prim.rx, ny = Math.sin(am) / prim.ry, vis = (nx - ny) / Math.hypot(nx, ny);
          if (vis < -0.05) continue;
          const P = (a, z) => [prim.cx + prim.rx * Math.cos(a), prim.cy + prim.ry * Math.sin(a), z];
          const f = sh(prim.c, 0.8 + 0.14 * Math.max(-1, Math.min(1, vis)));
          out += `<path d="M${[P(a0, prim.z0), P(a1, prim.z0), P(a1, prim.z1), P(a0, prim.z1)].map(q => pt(...q).join(' ')).join('L')}Z" fill="${f}" stroke="${f}" stroke-width=".3"/>`;
        }
        out += path(ang.map(a => pt(prim.cx + prim.rx * Math.cos(a), prim.cy + prim.ry * Math.sin(a), prim.z1)), sh(prim.c, 1.06));
      } else {
        // vidrio: panel vertical translúcido
        const quad = prim.axis === 'x'
          ? [[prim.a0, prim.at, prim.z0], [prim.a1, prim.at, prim.z0], [prim.a1, prim.at, prim.z1], [prim.a0, prim.at, prim.z1]]
          : [[prim.at, prim.a0, prim.z0], [prim.at, prim.a1, prim.z0], [prim.at, prim.a1, prim.z1], [prim.at, prim.a0, prim.z1]];
        out += path(quad.map(q => pt(...q)), '#cfe8f0', ' fill-opacity=".55"');
      }
    });
    return `<svg viewBox="0 0 100 90" class="iso">${out}</svg>`;
  };
})(window.HP);
