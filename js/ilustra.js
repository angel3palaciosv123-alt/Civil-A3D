/* Civil A3D — ilustraciones técnicas de los cuadros de herramientas: muro, tubería y columna */
(function (HP) {
  'use strict';
  const INK = '#22403a', DIM = '#2f7d6c';
  const r1 = v => Math.round(v * 10) / 10;
  const hex = h => { const n = parseInt(String(h || '#cccccc').slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const sh = (h, f) => `rgb(${hex(h).map(c => Math.max(0, Math.min(255, Math.round(f > 1 ? c + (255 - c) * (f - 1) : c * f)))).join(',')})`;
  const poly = (pts, fill, stroke, sw, extra) => `<path d="M${pts.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L')}Z" fill="${fill}" stroke="${stroke || 'none'}" stroke-width="${sw || 0}" stroke-linejoin="round" ${extra || ''}/>`;
  const line = (a, b, col, sw, extra) => `<path d="M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}" stroke="${col}" stroke-width="${sw}" fill="none" ${extra || ''}/>`;
  const text = (x, y, t, o) => { o = o || {}; return `<text x="${r1(x)}" y="${r1(y)}" font-family="IBM Plex Sans,system-ui,sans-serif" font-size="${o.size || 11}" font-weight="${o.w || 600}" fill="${o.col || DIM}" text-anchor="${o.a || 'middle'}" ${o.rot ? `transform="rotate(${o.rot} ${r1(x)} ${r1(y)})"` : ''}>${HP.esc(t)}</text>`; };
  const tick = (p, ang) => line([p[0] - 3.5 * Math.cos(ang), p[1] - 3.5 * Math.sin(ang)], [p[0] + 3.5 * Math.cos(ang), p[1] + 3.5 * Math.sin(ang)], DIM, 1.4);
  // cota: línea con marcas y rótulo
  const dim = (a, b, label, off) => {
    const an = Math.atan2(b[1] - a[1], b[0] - a[0]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let deg = an * 180 / Math.PI; if (deg > 90) deg -= 180; if (deg < -90) deg += 180;
    return line(a, b, DIM, 1) + tick(a, an - Math.PI / 4) + tick(b, an - Math.PI / 4) + text(m[0] + off[0], m[1] + off[1], label, { rot: deg, size: 10.5 });
  };
  const fig = (body, W, H, cap) => `<figure class="art"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${HP.esc(cap)}">${body}</svg><figcaption>${HP.esc(cap)}</figcaption></figure>`;

  // ---------- muro: perspectiva isométrica con el aparejo de la cara y el corte por capas ----------
  const PAT = { ladrillo: [0.07, 0.24], bloque: [0.2, 0.4], piedra: [0.18, 0.3], enchape: [0.25, 0.3], porcelanato_m: [0.5, 0.6], ceramica: [0.3, 0.3], madera_m: [2.6, 0.14], concreto_m: [1.3, 1.25] };
  function wallSvg(mat, col, t, h) {
    const base = HP.matColor(mat, col), K = 104, L = 2.0, H = 1.35, T = Math.max(0.16, Math.min(0.42, t * 1.9));
    const P = (u, v, z) => [58 + (u * 0.866 + v * 0.866) * K, 164 + (u * 0.36 - v * 0.36) * K - z * K * 0.86];
    let g = `<ellipse cx="162" cy="238" rx="132" ry="20" fill="#0b3b33" opacity=".07"/>`;
    const face = [P(0, 0, 0), P(L, 0, 0), P(L, 0, H), P(0, 0, H)];
    const pat = PAT[mat];
    if (pat) {
      const [bh, bw] = pat, mortar = mat === 'madera_m' ? sh(base, 0.72) : mat === 'concreto_m' ? sh(base, 0.82) : '#e7e3da';
      g += poly(face, mortar);
      const rows = Math.ceil(H / bh - 0.01);
      for (let j = 0; j < rows; j++) {
        const z0 = j * bh, z1 = Math.min(H, z0 + bh - (mat === 'concreto_m' ? 0.008 : 0.014)), shift = (mat === 'ladrillo' || mat === 'bloque' || mat === 'piedra' || mat === 'madera_m') && j % 2 ? bw / 2 : 0;
        for (let i = -1; i * bw + shift < L; i++) {
          const u0 = Math.max(0, i * bw + shift), u1 = Math.min(L, (i + 1) * bw + shift - 0.014); if (u1 - u0 < 0.02) continue;
          const tone = 1 + (((i * 7 + j * 13) % 5) - 2) * (mat === 'porcelanato_m' || mat === 'concreto_m' ? 0.012 : 0.045);
          g += poly([P(u0, 0, z0), P(u1, 0, z0), P(u1, 0, z1), P(u0, 0, z1)], sh(base, tone));
          if (mat === 'concreto_m') g += [0.18, 0.82].map(q => `<circle cx="${r1(P(u0 + (u1 - u0) * q, 0, (z0 + z1) / 2)[0])}" cy="${r1(P(u0 + (u1 - u0) * q, 0, (z0 + z1) / 2)[1])}" r="1.8" fill="${sh(base, 0.7)}"/>`).join('');
        }
      }
    } else {
      g += poly(face, base);
      // acabado liso: un reflejo suave (y grano fino en el pañete)
      g += poly([P(0.25, 0, 0), P(0.65, 0, 0), P(1.25, 0, H), P(0.85, 0, H)], '#fff', 'none', 0, 'opacity=".22"');
      if (mat === 'panete') for (let i = 0; i < 60; i++) { const u = (i * 0.6180339) % 1 * (L - 0.08) + 0.04, z = (i * 0.6472) % 1 * (H - 0.08) + 0.04, p = P(u, 0, z); g += `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r=".8" style="fill:#000;stroke:none;opacity:.14"/>`; }
    }
    g += poly(face, 'none', INK, 1);
    // corte del extremo: acabado – núcleo – acabado
    const e = Math.min(0.05, T * 0.2), seg = (v0, v1, c) => poly([P(L, v0, 0), P(L, v1, 0), P(L, v1, H), P(L, v0, H)], c, INK, 0.8);
    g += seg(0, e, sh(base, 0.95)) + seg(e, T - e, '#c4785a') + seg(T - e, T, '#d9d5cb');
    for (let z = 0.12; z < H; z += 0.14) g += line(P(L, e, z), P(L, T - e, z), '#8f4f38', 0.7);
    g += poly([P(0, 0, H), P(L, 0, H), P(L, T, H), P(0, T, H)], '#f1eee7', INK, 1);
    for (let u = 0.1; u < L; u += 0.16) g += line(P(u, 0.015, H), P(u + 0.08, T - 0.015, H), '#b9b2a3', 0.7);
    g += dim(P(0, 0, -0.2), P(L, 0, -0.2), 'largo libre', [-2, 14]);
    const x = P(0, 0, 0)[0] - 13; g += dim([x, P(0, 0, 0)[1]], [x, P(0, 0, H)[1]], h.toFixed(2) + ' m', [-8, 0]);
    g += dim(P(0, 0, H + 0.2), P(0, T, H + 0.2), 'e = ' + t.toFixed(2), [-9, -7]);
    return g;
  }
  HP.artWall = function (o) {
    const mA = o.mat || 'panete', mB = o.mat2 || mA, t = +o.t || 0.12, h = +o.h || HP.curLv().h;
    return `<div class="arts">${fig(wallSvg(mA, o.col, t, h), 320, 280, 'Cara A · ' + HP.WALLMAT[mA])}${fig(wallSvg(mB, o.col2 || o.col, t, h), 320, 280, 'Cara B · ' + HP.WALLMAT[mB])}</div>`;
  };

  // ---------- tubería: tramo con campana, boca, flujo y detalle en planta ----------
  HP.artPipe = function (o) {
    const S = HP.SYS[o.sys], col = o.col || HP.sysColor(o.sys), d = +o.d || S.d, R = Math.max(13, Math.min(34, 9 + d * 5.6)), y = 62;
    const inch = d === 0.5 ? '½' : d === 0.75 ? '¾' : d === 1.25 ? '1¼' : d === 1.5 ? '1½' : String(d);
    const rx = R * 0.36;
    const tube = (x0, x1, r) => `<path d="M${x0} ${y - r}H${x1}A${rx * r / R} ${r} 0 0 1 ${x1} ${y + r}H${x0}A${rx * r / R} ${r} 0 0 1 ${x0} ${y - r}Z" fill="${sh(col, 1)}" stroke="${sh(col, 0.45)}" stroke-width="1"/>`
      // volumen: brillo arriba y sombra abajo
      + `<path d="M${x0} ${y - r * 0.68}H${x1}V${y - r * 0.28}H${x0}Z" fill="#fff" opacity=".3"/><path d="M${x0} ${y + r * 0.36}H${x1}V${y + r * 0.96}H${x0}Z" fill="#000" opacity=".2"/>`;
    let g = `<ellipse cx="160" cy="${y + R + 17}" rx="122" ry="7" fill="#0b3b33" opacity=".08"/><g transform="rotate(-7 160 ${y})">`;
    g += tube(56, 266, R) + tube(46, 84, R * 1.2);
    g += `<ellipse cx="46" cy="${y}" rx="${rx * 1.2}" ry="${R * 1.2}" fill="${sh(col, 0.9)}" stroke="${sh(col, 0.45)}"/><ellipse cx="46" cy="${y}" rx="${rx * 0.95}" ry="${R * 0.95}" fill="${sh(col, 0.35)}"/>`;
    g += line([84, y - R * 1.2], [84, y + R * 1.2], sh(col, 0.5), 1.2);
    g += `<ellipse cx="266" cy="${y}" rx="${rx}" ry="${R}" fill="${sh(col, 1.25)}" stroke="${sh(col, 0.45)}"/><ellipse cx="266" cy="${y}" rx="${rx * 0.76}" ry="${R * 0.76}" fill="${sh(col, 0.38)}"/>`;
    g += line([122, y], [206, y], '#fff', 2.2, 'stroke-linecap="round" stroke-dasharray="9 7"') + poly([[206, y - 6], [220, y], [206, y + 6]], '#fff');
    g += `</g>`;
    // cota del diámetro
    g += dim([297, y - R - 12], [297, y + R - 12], 'Ø ' + inch + '"', [13, 0]);
    // detalle en planta
    const py = 148, w = Math.max(5, R * 0.45);
    g += line([10, py - 30], [310, py - 30], '#dcebe6', 1);
    g += text(14, py - 17, 'EN PLANTA', { a: 'start', size: 9.5, col: '#7c9a92' });
    g += `<rect x="40" y="${py - w}" width="240" height="${2 * w}" fill="${col}" opacity=".16"/>` + line([40, py - w], [280, py - w], col, 1.8) + line([40, py + w], [280, py + w], col, 1.8);
    g += line([28, py], [292, py], INK, 0.8, 'stroke-dasharray="12 4 2 4"') + poly([[196, py - 4.5], [208, py], [196, py + 4.5]], INK);
    g += `<circle cx="40" cy="${py}" r="4.5" fill="#fff" stroke="${col}" stroke-width="2"/><circle cx="280" cy="${py}" r="4.5" fill="#fff" stroke="${col}" stroke-width="2"/>`;
    g += text(120, py - w - 5, 'Ø ' + inch + '"' + (S.gravity ? '  ·  S = ' + (+o.slope || 0) + ' %' : '  ·  a presión'), { size: 10.5 });
    return `<div class="arts one">${fig(g, 320, 172, S.name || 'Tubería')}</div>`;
  };

  // ---------- columna: concreto con refuerzo a la vista ----------
  HP.artColumn = function (o) {
    const round = !!o.round, w = +o.w || 0.3, l = round ? w : (+o.l || w), h = +o.h || HP.curLv().h, col = o.col || '#cfc9bb';
    let g = `<ellipse cx="150" cy="180" rx="70" ry="10" fill="#0b3b33" opacity=".09"/>`;
    const k = 62 / Math.max(w, l, 0.3), top = 42, bot = 162, cx = 150;
    const bar = (x, y) => line([x, y], [x, y - 24], '#59656a', 3.4, 'stroke-linecap="round"') + line([x - 0.8, y], [x - 0.8, y - 23], '#aab4b8', 1);
    if (round) {
      const rx = w * k / 2 * 1.1, ry = rx * 0.42;
      g += `<defs><linearGradient id="cg" x1="0" x2="1"><stop offset="0" stop-color="${sh(col, 0.72)}"/><stop offset=".4" stop-color="${sh(col, 1.2)}"/><stop offset="1" stop-color="${sh(col, 0.66)}"/></linearGradient></defs>`;
      g += `<path d="M${cx - rx} ${top}V${bot}A${rx} ${ry} 0 0 0 ${cx + rx} ${bot}V${top}Z" fill="url(#cg)" stroke="${INK}"/><ellipse cx="${cx}" cy="${top}" rx="${rx}" ry="${ry}" fill="${sh(col, 1.3)}" stroke="${INK}"/><ellipse cx="${cx}" cy="${top}" rx="${rx * 0.7}" ry="${ry * 0.7}" fill="none" stroke="#6d777b" stroke-width="1.6"/>`;
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; g += bar(cx + Math.cos(a) * rx * 0.7, top + Math.sin(a) * ry * 0.7); }
      g += dim([cx - rx, bot + 26], [cx + rx, bot + 26], 'Ø ' + w.toFixed(2) + ' m', [0, 13]);
      g += dim([cx + rx + 22, top], [cx + rx + 22, bot], 'h = ' + h.toFixed(2) + ' m', [13, 0]);
    } else {
      const a = w * k * 0.866, b = l * k * 0.866, ha = a * 0.5, hb = b * 0.5;
      const F = [cx - a / 2 + b / 2, top + (ha + hb) / 2], Lf = [F[0] - b, F[1] - hb], Rt = [F[0] + a, F[1] - ha], Bk = [Lf[0] + a, Lf[1] - ha];
      const dn = p => [p[0], p[1] + bot - top];
      g += poly([Lf, F, dn(F), dn(Lf)], sh(col, 0.82), INK, 1) + poly([F, Rt, dn(Rt), dn(F)], sh(col, 1.08), INK, 1) + poly([Lf, Bk, Rt, F], sh(col, 1.35), INK, 1);
      const at = (s, t) => [Lf[0] + (F[0] - Lf[0]) * s + (Rt[0] - F[0]) * t, Lf[1] + (F[1] - Lf[1]) * s + (Rt[1] - F[1]) * t];
      g += poly([at(0.18, 0.18), at(0.82, 0.18), at(0.82, 0.82), at(0.18, 0.82)], 'none', '#6d777b', 1.6);
      [[0.18, 0.18], [0.18, 0.82], [0.82, 0.18], [0.82, 0.82]].forEach(([s, t]) => { const p = at(s, t); g += bar(p[0], p[1]); });
      g += dim([Lf[0], dn(Lf)[1] + 17], [F[0], dn(F)[1] + 17], w === l ? w.toFixed(2) : l.toFixed(2), [-6, 12]);
      g += dim([F[0], dn(F)[1] + 17], [Rt[0], dn(Rt)[1] + 17], w.toFixed(2) + ' m', [8, 12]);
      g += dim([Rt[0] + 20, Rt[1]], [Rt[0] + 20, dn(Rt)[1]], 'h = ' + h.toFixed(2) + ' m', [13, 0]);
    }
    return `<div class="arts one">${fig(g, 300, 212, 'Columna ' + (round ? 'redonda' : 'rectangular') + ' · concreto reforzado')}</div>`;
  };
})(window.HP);
