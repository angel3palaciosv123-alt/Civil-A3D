/* Civil A3D — casa de ejemplo 7 × 12 m (planta, muros, puertas, ventanas, aparatos, mobiliario y tuberías).
   Es un esquema de muestra para revisar la presentación de planos; no es un diseño real. */
(function (HP) {
  'use strict';
  HP.sampleHouse = function () {
    const P = HP.newProject(), L = 'L1', H = 2.6;
    P.name = 'Casa de ejemplo 7 × 12 m';
    P.info = { vivienda: 'Casa de ejemplo 7 × 12 m', cliente: '', direccion: '', disenador: '', matricula: '', plano: 'A-01', hoja: '1' };
    P.levels = [{ id: L, name: 'Piso 1', z: 0, h: H }]; P.cur = L;
    const ext = (id, a, b) => ({ id, a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, t: 0.15, h: H, mat: 'pintura', col: '#f3efe6', lv: L });
    const int = (id, a, b) => ({ id, a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, t: 0.10, h: H, mat: 'panete', lv: L });
    P.walls = [
      ext('ext_s', [0, 0], [7, 0]), ext('ext_e', [7, 0], [7, 12]), ext('ext_n', [7, 12], [0, 12]), ext('ext_w', [0, 12], [0, 0]),
      int('p_v1', [3.5, 0], [3.5, 12]), int('p_h1', [0, 4], [7, 4]), int('p_h2', [0, 8], [3.5, 8]),
      int('p_v2', [5.2, 0], [5.2, 4]), int('p_h3', [3.5, 2.6], [5.2, 2.6]), int('p_h4', [3.5, 9.5], [7, 9.5])
    ];
    const door = (id, wall, at, w, frame) => ({ id, wall, type: 'door', at, w, h: 2.1, sill: 0, style: 'lisa', frame: frame || 'madera', lv: L, flip: false, open: 90 });
    const win = (id, wall, at, w, sill) => ({ id, wall, type: 'window', at, w, h: 1.2, sill: sill || 0.9, style: 'corrediza', frame: 'aluminio', lv: L, flip: false, open: 0 });
    P.openings = [
      door('d_ent', 'ext_e', 6.0, 0.9), door('d_h1', 'p_h1', 1.75, 0.8), door('d_h2', 'p_h2', 1.75, 0.8),
      door('d_sala', 'p_v1', 6.0, 0.8), door('d_bano', 'p_h3', 0.85, 0.7), door('d_coc', 'p_v2', 3.0, 0.8),
      door('d_lav', 'p_h4', 1.2, 0.8), door('d_hp', 'ext_n', 1.2, 0.9),
      win('w_hp', 'ext_n', 2.8, 1.4), win('w_h1', 'ext_w', 10, 1.0), win('w_h2', 'ext_w', 6, 1.0),
      win('w_sala', 'ext_e', 7.5, 1.6), win('w_coc', 'ext_e', 2, 1.0), win('w_bano', 'ext_s', 4.4, 0.6, 1.5), win('w_lav', 'ext_e', 10.6, 0.8)
    ];
    const fx = (id, type, x, y, rot) => ({ id, type, x, y, rot: rot || 0, depth: 0, lv: L, aw: 0, al: 0 });
    const F = [
      ['cama', 1.75, 2.0, 0], ['closet', 0.35, 1.0, 90], ['cama_s', 1.75, 6.0, 0], ['cama', 1.75, 10.0, 0], ['closet', 0.35, 11.2, 90],
      ['inodoro', 4.8, 0.55, 0], ['lavamanos', 3.85, 1.25, 90], ['ducha', 4.6, 2.0, 0],
      ['lavaplatos', 6.2, 0.5, 0], ['estufa', 5.5, 0.5, 0], ['nevera', 6.55, 3.2, 0],
      ['comedor_6', 5.0, 6.5, 0], ['sofa', 6.1, 8.7, 180], ['planta', 6.7, 4.5, 0],
      ['lavadero', 4.5, 11.5, 0], ['lavadora', 6.4, 11.5, 0]
    ].filter(f => HP.FIX[f[0]]);
    P.fixtures = F.map((f, i) => fx('fx' + (i + 1), f[0], f[1], f[2], f[3]));
    const pipe = (id, sys, a, b, z) => ({ id, sys, a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, za: z[0], zb: z[1], d: HP.SYS[sys].d || 1, slope: 0, vert: false });
    P.pipes = [
      pipe('t_af1', 'AF', [3.6, 1.9], [4.9, 1.9], [0.5, 0.5]), pipe('t_ac1', 'AC', [3.7, 1.7], [4.9, 1.7], [0.6, 0.6]),
      pipe('t_af2', 'AF', [4.9, 1.9], [6.2, 1.9], [0.5, 0.5]), pipe('t_ac2', 'AC', [4.9, 1.7], [6.2, 1.7], [0.6, 0.6]),
      pipe('t_san1', 'SAN', [4.8, 0.6], [4.8, 3.2], [-0.3, -0.4]), pipe('t_san2', 'SAN', [4.8, 3.2], [6.4, 3.2], [-0.4, -0.5]),
      pipe('t_ven', 'VEN', [5.0, 0.3], [5.0, 2.6], [0.0, 0.0])
    ];
    P.floors = [{ id: 'fl1', x1: 0, y1: 0, x2: 7, y2: 12, mat: 'ceramica' }];
    P.settings = Object.assign({}, P.settings, { scale: 50 });
    HP.tidyWater(P);
    return P;
  };
})(window.HP);
