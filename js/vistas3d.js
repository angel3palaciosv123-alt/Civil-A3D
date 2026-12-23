/* Civil A3D — piezas 3D de arquitectura y redes para el panel de propiedades.
   Cada elemento (muro, piso, tubería) se convierte en prismas con sus medidas reales;
   HP.isoFaces lo dibuja en isométrica y HP.footSvg en planta. */
(function (HP) {
  'use strict';
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map(c => c / l); };

  // Cara con normal hacia afuera (el sólido se mide desde su centro)
  function face(q, C) {
    let n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0])));
    const c = [0, 1, 2].map(i => q.reduce((s, p) => s + p[i], 0) / q.length);
    if (n[0] * (c[0] - C[0]) + n[1] * (c[1] - C[1]) + n[2] * (c[2] - C[2]) < 0) n = n.map(v => -v);
    return { n, loops: [q] };
  }
  function solidOf(quads, col) {
    const pts = quads.flat(), C = [0, 1, 2].map(i => pts.reduce((s, p) => s + p[i], 0) / pts.length);
    return { faces: quads.map(q => face(q, C)), col };
  }

  // Caja alineada con los ejes
  HP.boxSolid = function (x0, y0, x1, y1, z0, z1, col) {
    const p = (x, y, z) => [x, y, z];
    const q = [
      [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)],
      [p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0)],
      [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)],
      [p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)],
      [p(x0, y0, z0), p(x0, y1, z0), p(x0, y1, z1), p(x0, y0, z1)],
      [p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)]
    ];
    return solidOf(q, col);
  };

  // Prisma de sección rectangular a lo largo de a→b (en planta).
  // za y zb son los centros en z de cada extremo; hw es el semiancho en planta y hh el semialto.
  HP.prismSolid = function (a, b, za, zb, hw, hh, col) {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
    if (L < 1e-6) return HP.boxSolid(a.x - hw, a.y - hw, a.x + hw, a.y + hw, Math.min(za, zb) - hh, Math.max(za, zb) + hh, col);
    const px = -dy / L * hw, py = dx / L * hw;
    const A = (s, t) => [a.x + s * px, a.y + s * py, za + t * hh];
    const B = (s, t) => [b.x + s * px, b.y + s * py, zb + t * hh];
    return solidOf([
      [A(1, 1), A(-1, 1), B(-1, 1), B(1, 1)],
      [A(1, -1), A(-1, -1), B(-1, -1), B(1, -1)],
      [A(1, 1), B(1, 1), B(1, -1), A(1, -1)],
      [A(-1, 1), B(-1, 1), B(-1, -1), A(-1, -1)],
      [A(1, 1), A(-1, 1), A(-1, -1), A(1, -1)],
      [B(1, 1), B(-1, 1), B(-1, -1), B(1, -1)]
    ], col);
  };

  // Muro: su tramo a→b con el espesor y la altura del nivel
  HP.wallSolid = function (o) {
    const z = HP.lvZ(o), h = +o.h || 2.6;
    return HP.prismSolid(o.a, o.b, z + h / 2, z + h / 2, (+o.t || 0.15) / 2, h / 2, HP.matColor(o.mat || 'panete', o.col));
  };
  // Tubería: diámetro exterior de la tabla y cotas de sus extremos
  HP.pipeSolid = function (p) {
    const L = HP.lvZ(p), r = HP.dOut(p.d) / 2;
    const za = L + (+p.za || 0), zb = L + (+(p.zb ?? p.za) || 0);
    return HP.prismSolid(p.a, p.b, za, zb, r, r, HP.sysColor(p.sys));
  };
  // Piso: losa del acabado sobre el nivel
  HP.floorSolid = function (o) {
    const z = HP.lvZ(o);
    return HP.boxSolid(Math.min(o.x1, o.x2), Math.min(o.y1, o.y2), Math.max(o.x1, o.x2), Math.max(o.y1, o.y2), z - 0.02, z + 0.01, '#d9d2c3');
  };
})(window.HP);
