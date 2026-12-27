/* Civil A3D — exportación 3D y dibujos isométricos.
   DXF 3D (3DFACE por capas, abre en AutoCAD), Collada .dae para SketchUp (zip con texturas), glTF .glb, OBJ+MTL (zip),
   isométricos de redes en SVG y DXF. Todo se genera en el navegador, sin librerías. */
(function (HP) {
  'use strict';

  // ---------- caras del modelo (a partir de la escena 3D completa) ----------
  HP.modelFaces = function () {
    const prims = HP.v3.build(true), faces = [];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    prims.forEach(pr => {
      if (pr.k === 'q') {
        if (pr.holes) return; // caras con huecos (bordes de piscinas/tanques) no se triangulan
        const p = pr.p; let uv = null;
        if (pr.tex && p.length === 4) {
          const U = sub(p[1], p[0]), Vv = sub(p[3], p[0]), Lu = Math.hypot(...U), Lv = Math.hypot(...Vv);
          if (Lu > 1e-6 && Lv > 1e-6) { const uh = U.map(c => c / Lu), vh = Vv.map(c => c / Lv); uv = p.map(q => [dot(sub(q, p[0]), uh) + (pr.u0 || 0), dot(sub(q, p[0]), vh) + (pr.v0 || 0)]); }
        }
        const n = nrm(pr.n && Math.hypot(...pr.n) > 0.5 ? pr.n : cross(sub(p[1], p[0]), sub(p[2], p[0])));
        faces.push({ pts: p, uv, n, col: pr.col || '#cccccc', tex: uv ? pr.tex : null, glass: !!pr.glass, cat: pr.cat || 'GENERAL' });
      } else if (pr.k === 't') {
        const a = pr.a, b = pr.b, t = nrm(sub(b, a)), ref = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
        const e1 = nrm(cross(t, ref)), e2 = cross(t, e1), N = 10, r = pr.r;
        const ring = c => Array.from({ length: N }, (_, i) => { const an = i / N * Math.PI * 2; return [0, 1, 2].map(k => c[k] + r * (Math.cos(an) * e1[k] + Math.sin(an) * e2[k])); });
        const A = ring(a), B = ring(b);
        for (let i = 0; i < N; i++) { const j = (i + 1) % N, am = (i + 0.5) / N * Math.PI * 2;
          faces.push({ pts: [A[i], A[j], B[j], B[i]], n: [0, 1, 2].map(k => Math.cos(am) * e1[k] + Math.sin(am) * e2[k]), col: pr.col, cat: pr.cat || 'REDES' }); }
      } else if (pr.k === 'b') {
        const c = pr.p, r = pr.r, la = 4, lo = 8, P = (i, j) => { const th = i / la * Math.PI, ph = j / lo * Math.PI * 2; return [c[0] + r * Math.sin(th) * Math.cos(ph), c[1] + r * Math.sin(th) * Math.sin(ph), c[2] + r * Math.cos(th)]; };
        for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) {
          const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], m = nrm(sub(P(i + 0.5, j + 0.5), c));
          faces.push({ pts: i === 0 ? [q[0], q[1], q[2]] : i === la - 1 ? [q[0], q[1], q[3]] : q, n: m, col: pr.col, cat: pr.cat || 'REDES' });
        }
      }
    });
    return faces;
  };
  // agrupación por material
  function groups(faces) {
    const G = {};
    faces.forEach(f => {
      const key = f.glass ? 'vidrio' : f.tex ? 'tex_' + f.tex.replace(/[^a-z0-9_]/gi, '') : 'col_' + (f.col || '#cccccc').slice(1).toLowerCase();
      (G[key] = G[key] || { key, tex: f.glass ? null : f.tex, col: f.col, glass: f.glass, faces: [] }).faces.push(f);
    });
    return Object.values(G);
  }
  const hex3 = h => { const n = parseInt((h || '#cccccc').slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const pngBytes = name => { const u = HP.texCanvas(name).toDataURL('image/png'), b = atob(u.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const enc = s => new TextEncoder().encode(s);

  // ---------- ZIP (sin compresión) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = d => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  HP.zip = function (files) {
    const parts = [], cen = []; let off = 0;
    const dt = new Date(), time = (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1), date = ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate();
    files.forEach(f => {
      const name = enc(f.name), data = typeof f.data === 'string' ? enc(f.data) : f.data, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2], [28, 0, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]].forEach(([o, v, s]) => s === 4 ? c.setUint32(o, v, true) : c.setUint16(o, v, true));
      cen.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    const cl = cen.reduce((s, a) => s + a.length, 0), e = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, cl, 4], [16, off, 4], [20, 0, 2]].forEach(([o, v, s]) => s === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true));
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
  };

  // ---------- colores ACI (AutoCAD) ----------
  const ACI = (() => {
    const t = { 1: [255, 0, 0], 2: [255, 255, 0], 3: [0, 255, 0], 4: [0, 255, 255], 5: [0, 0, 255], 6: [255, 0, 255], 7: [255, 255, 255], 8: [128, 128, 128], 9: [192, 192, 192] };
    const V = [255, 165, 127, 76, 38];
    for (let a = 10; a < 250; a++) {
      const h = Math.floor((a - 10) / 10) * 15, k = (a - 10) % 10, v = V[k >> 1] / 255, s = k % 2 ? 0.5 : 1;
      const f = (n) => { const kk = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(kk, 4 - kk, 1)); };
      t[a] = [f(5), f(3), f(1)].map(x => Math.round(x * 255));
    }
    [51, 91, 132, 173, 214, 255].forEach((g, i) => { t[250 + i] = [g, g, g]; });
    return t;
  })();
  HP.aci = function (hex) {
    const [r, g, b] = hex3(hex).map(x => x * 255); let best = 7, bd = 1e9;
    for (const k in ACI) { if (k == 7) continue; const c = ACI[k], d = (c[0] - r) ** 2 * 0.3 + (c[1] - g) ** 2 * 0.59 + (c[2] - b) ** 2 * 0.11; if (d < bd) { bd = d; best = +k; } }
    return best;
  };

  // ---------- DXF 3D (AutoCAD) ----------
  HP.exportDXF3D = function () {
    const faces = HP.modelFaces(), o = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
    const memo = {}, n = v => (+v).toFixed(4);
    const face = (lay, col, a, b, c, d) => o.push('0', '3DFACE', '8', lay, '62', col, '10', n(a[0]), '20', n(a[1]), '30', n(a[2]), '11', n(b[0]), '21', n(b[1]), '31', n(b[2]), '12', n(c[0]), '22', n(c[1]), '32', n(c[2]), '13', n(d[0]), '23', n(d[1]), '33', n(d[2]));
    faces.forEach(f => {
      const hex = f.glass ? '#7fc7e0' : (f.tex ? (HP.TEXBASE[f.tex] || (f.tex.startsWith('pintura:') ? f.tex.slice(8) : f.col)) : f.col);
      const col = memo[hex] || (memo[hex] = HP.aci(hex)), lay = 'A3D_' + f.cat, p = f.pts;
      if (p.length === 3) face(lay, col, p[0], p[1], p[2], p[2]);
      else if (p.length === 4) face(lay, col, p[0], p[1], p[2], p[3]);
      else for (let i = 1; i + 1 < p.length; i++) face(lay, col, p[0], p[i], p[i + 1], p[i + 1]);
    });
    o.push('0', 'ENDSEC', '0', 'EOF');
    return { text: o.join('\r\n'), faces: faces.length };
  };

  // ---------- Collada .dae (SketchUp) ----------
  HP.exportDAE = function () {
    const G = groups(HP.modelFaces()), imgs = {}, esc = HP.esc;
    let geo = '', mats = '', effs = '', nodes = '', images = '';
    G.forEach((g, gi) => {
      const id = 'g' + gi, mid = 'm_' + g.key;
      let pos = [], nor = [], uv = [], idx = [], vc = 0;
      g.faces.forEach(f => { const p = f.pts; for (let i = 1; i + 1 < p.length; i++) [p[0], p[i], p[i + 1]].forEach((q, k) => {
        pos.push(q[0].toFixed(4), q[1].toFixed(4), q[2].toFixed(4)); nor.push(f.n[0].toFixed(3), f.n[1].toFixed(3), f.n[2].toFixed(3));
        const t = f.uv ? f.uv[k === 0 ? 0 : (k === 1 ? i : i + 1)] : [0, 0]; uv.push(t[0].toFixed(4), t[1].toFixed(4)); idx.push(vc, vc, vc); vc++; }); });
      geo += `<geometry id="${id}"><mesh><source id="${id}-p"><float_array id="${id}-pa" count="${pos.length}">${pos.join(' ')}</float_array><technique_common><accessor source="#${id}-pa" count="${vc}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>
<source id="${id}-n"><float_array id="${id}-na" count="${nor.length}">${nor.join(' ')}</float_array><technique_common><accessor source="#${id}-na" count="${vc}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>
<source id="${id}-t"><float_array id="${id}-ta" count="${uv.length}">${uv.join(' ')}</float_array><technique_common><accessor source="#${id}-ta" count="${vc}" stride="2"><param name="S" type="float"/><param name="T" type="float"/></accessor></technique_common></source>
<vertices id="${id}-v"><input semantic="POSITION" source="#${id}-p"/></vertices><triangles material="mat" count="${vc / 3}"><input semantic="VERTEX" source="#${id}-v" offset="0"/><input semantic="NORMAL" source="#${id}-n" offset="1"/><input semantic="TEXCOORD" source="#${id}-t" offset="2" set="0"/><p>${idx.join(' ')}</p></triangles></mesh></geometry>\n`;
      if (!mats.includes(`id="${mid}"`)) {
        const c = hex3(g.glass ? '#a9d4e8' : g.col).map(x => x.toFixed(3)).join(' ');
        let diff = `<color>${c} 1</color>`, extra = '';
        if (g.tex) { const file = 'texturas/' + g.tex.replace(/[^a-z0-9_]/gi, '') + '.png'; imgs[g.tex] = file;
          images += `<image id="i_${g.key}"><init_from>${file}</init_from></image>`;
          diff = `<texture texture="s_${g.key}" texcoord="UV"/>`;
          extra = `<newparam sid="f_${g.key}"><surface type="2D"><init_from>i_${g.key}</init_from></surface></newparam><newparam sid="s_${g.key}"><sampler2D><source>f_${g.key}</source></sampler2D></newparam>`; }
        const tr = g.glass ? '<transparent opaque="A_ONE"><color>1 1 1 0.35</color></transparent><transparency><float>0.35</float></transparency>' : '';
        effs += `<effect id="e_${g.key}"><profile_COMMON>${extra}<technique sid="c"><lambert><diffuse>${diff}</diffuse>${tr}</lambert></technique></profile_COMMON></effect>\n`;
        mats += `<material id="${mid}" name="${esc(g.key)}"><instance_effect url="#e_${g.key}"/></material>\n`;
      }
      nodes += `<instance_geometry url="#${id}"><bind_material><technique_common><instance_material symbol="mat" target="#${mid}"><bind_vertex_input semantic="UV" input_semantic="TEXCOORD" input_set="0"/></instance_material></technique_common></bind_material></instance_geometry>`;
    });
    const dae = `<?xml version="1.0" encoding="utf-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><contributor><authoring_tool>Civil A3D</authoring_tool></contributor><created>${new Date().toISOString()}</created><modified>${new Date().toISOString()}</modified><unit name="meter" meter="1"/><up_axis>Z_UP</up_axis></asset>
<library_images>${images}</library_images><library_effects>${effs}</library_effects><library_materials>${mats}</library_materials><library_geometries>${geo}</library_geometries>
<library_visual_scenes><visual_scene id="escena" name="${esc(HP.P.name)}"><node id="modelo" name="${esc(HP.P.name)}">${nodes}</node></visual_scene></library_visual_scenes><scene><instance_visual_scene url="#escena"/></scene></COLLADA>`;
    const files = [{ name: 'modelo.dae', data: dae }];
    Object.entries(imgs).forEach(([t, f]) => files.push({ name: f, data: pngBytes(t) }));
    files.push({ name: 'LEEME.txt', data: 'Civil A3D — modelo para SketchUp\r\n\r\nSketchUp: Archivo > Importar > modelo.dae (deja la carpeta texturas junto al .dae).\r\nUnidades: metros. Eje Z hacia arriba.\r\n' });
    return HP.zip(files);
  };

  // ---------- OBJ + MTL (zip) ----------
  HP.exportOBJzip = function () {
    const G = groups(HP.modelFaces()), o = ['# Civil A3D — ' + HP.P.name, 'mtllib modelo.mtl'], m = [], imgs = {};
    let v = 1, vt = 1;
    G.forEach(g => {
      o.push('g ' + g.key, 'usemtl ' + g.key);
      g.faces.forEach(f => {
        const ids = f.pts.map((q, i) => { o.push(`v ${q[0].toFixed(4)} ${q[2].toFixed(4)} ${(-q[1]).toFixed(4)}`); const t = f.uv ? f.uv[i] : [0, 0]; o.push(`vt ${t[0].toFixed(4)} ${t[1].toFixed(4)}`); return [v++, vt++]; });
        o.push('f ' + ids.map(([a, b]) => a + '/' + b).join(' '));
      });
      const c = hex3(g.glass ? '#a9d4e8' : g.col).map(x => x.toFixed(3)).join(' ');
      m.push('newmtl ' + g.key, 'Kd ' + c, 'Ka 0.2 0.2 0.2', g.glass ? 'd 0.35' : 'd 1');
      if (g.tex) { const f = 'texturas/' + g.tex.replace(/[^a-z0-9_]/gi, '') + '.png'; imgs[g.tex] = f; m.push('map_Kd ' + f); }
      m.push('');
    });
    const files = [{ name: 'modelo.obj', data: o.join('\n') }, { name: 'modelo.mtl', data: m.join('\n') }];
    Object.entries(imgs).forEach(([t, f]) => files.push({ name: f, data: pngBytes(t) }));
    return HP.zip(files);
  };

  // ---------- glTF binario (.glb) ----------
  HP.exportGLB = function () {
    const G = groups(HP.modelFaces()), json = { asset: { version: '2.0', generator: 'Civil A3D' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: HP.P.name }],
      meshes: [{ primitives: [] }], materials: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }], images: [], textures: [], samplers: [{ wrapS: 10497, wrapT: 10497 }] };
    const chunks = []; let len = 0;
    const pushBuf = (u8, target) => { const pad = (4 - (len % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); len += pad; } const bv = { buffer: 0, byteOffset: len, byteLength: u8.byteLength }; if (target) bv.target = target; json.bufferViews.push(bv); chunks.push(u8); len += u8.byteLength; return json.bufferViews.length - 1; };
    const texIdx = {};
    G.forEach(g => {
      const pos = [], nor = [], uv = [];
      g.faces.forEach(f => { const p = f.pts; for (let i = 1; i + 1 < p.length; i++) [0, i, i + 1].forEach(k => { const q = p[k]; pos.push(q[0], q[2], -q[1]); nor.push(f.n[0], f.n[2], -f.n[1]); const t = f.uv ? f.uv[k] : [0, 0]; uv.push(t[0], -t[1]); }); });
      const P = new Float32Array(pos), N = new Float32Array(nor), T = new Float32Array(uv), cnt = pos.length / 3;
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { mn[i % 3] = Math.min(mn[i % 3], pos[i]); mx[i % 3] = Math.max(mx[i % 3], pos[i]); }
      json.accessors.push({ bufferView: pushBuf(new Uint8Array(P.buffer), 34962), componentType: 5126, count: cnt, type: 'VEC3', min: mn, max: mx });
      const pa = json.accessors.length - 1;
      json.accessors.push({ bufferView: pushBuf(new Uint8Array(N.buffer), 34962), componentType: 5126, count: cnt, type: 'VEC3' });
      const na = json.accessors.length - 1;
      const attrs = { POSITION: pa, NORMAL: na };
      const c = hex3(g.glass ? '#a9d4e8' : g.col);
      const mat = { name: g.key, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [c[0], c[1], c[2], g.glass ? 0.35 : 1], metallicFactor: 0, roughnessFactor: 0.85 } };
      if (g.glass) mat.alphaMode = 'BLEND';
      if (g.tex) {
        json.accessors.push({ bufferView: pushBuf(new Uint8Array(T.buffer), 34962), componentType: 5126, count: cnt, type: 'VEC2' }); attrs.TEXCOORD_0 = json.accessors.length - 1;
        if (texIdx[g.tex] === undefined) { json.images.push({ bufferView: pushBuf(pngBytes(g.tex)), mimeType: 'image/png', name: g.tex }); json.textures.push({ source: json.images.length - 1, sampler: 0 }); texIdx[g.tex] = json.textures.length - 1; }
        mat.pbrMetallicRoughness.baseColorTexture = { index: texIdx[g.tex] }; mat.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, 1];
      }
      json.materials.push(mat);
      json.meshes[0].primitives.push({ attributes: attrs, material: json.materials.length - 1, mode: 4 });
    });
    if (!json.images.length) { delete json.images; delete json.textures; }
    const padTo = (n, m) => (4 - (n % 4)) % 4;
    const bin = new Uint8Array(len + padTo(len)); let off = 0; chunks.forEach(c => { bin.set(c, off); off += c.byteLength; });
    json.buffers[0].byteLength = bin.byteLength;
    let js = enc(JSON.stringify(json)); const jp = padTo(js.length); if (jp) { const t = new Uint8Array(js.length + jp); t.set(js); t.fill(0x20, js.length); js = t; }
    const head = new DataView(new ArrayBuffer(12)); head.setUint32(0, 0x46546c67, true); head.setUint32(4, 2, true); head.setUint32(8, 12 + 8 + js.length + 8 + bin.length, true);
    const ch = (l, t) => { const d = new DataView(new ArrayBuffer(8)); d.setUint32(0, l, true); d.setUint32(4, t, true); return new Uint8Array(d.buffer); };
    return new Blob([new Uint8Array(head.buffer), ch(js.length, 0x4e4f534a), js, ch(bin.length, 0x004e4942), bin], { type: 'model/gltf-binary' });
  };

  // ---------- isométrico de redes ----------
  const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
  HP.isoDrawing = function (systems) {
    const P = HP.P, segs = [], texts = [], marks = [];
    const pr = (x, y, z) => [(x - y) * C30, (x + y) * S30 + z * 1.2];
    const UD = HP.computeUD();
    P.pipes.forEach((p, i) => {
      if (!systems.includes(p.sys)) return;
      const a = pr(p.a.x, p.a.y, HP.zA(p)), b = pr(p.b.x, p.b.y, HP.zB(p)), col = HP.pipeColor(p), S = HP.SYS[p.sys];
      segs.push({ a, b, col, sys: p.sys, w: Math.max(1.4, Math.min(4, 1 + p.d * 0.6)) });
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
      const t = p.vert ? `${S.short}-${i + 1} Ø${HP.fmtD(p.d)}` : `${S.short}-${i + 1} Ø${HP.fmtD(p.d)} L=${HP.pipeLen(p).toFixed(2)}${S.gravity ? ' S=' + p.slope + '%' : ''}${UD[p.id] ? ' ' + UD[p.id] + 'UD' : ''}`;
      if (HP.pipeLen(p) > 0.4) texts.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, t, col, ang: p.vert ? 90 : ang, size: 0.13 });
    });
    HP.fitNodes().forEach(n => { if (!systems.includes(n.sys) || n.kind === 'union') return; const q = pr(n.x, n.y, n.z); marks.push({ x: q[0], y: q[1], kind: n.kind, col: HP.sysColor(n.sys), name: n.name, d: n.d }); });
    P.fixtures.forEach(f => { const T = HP.FIX[f.type]; if (!T || T.cat === 'mob') return; if (!T.ud && !['caja', 'trampa', 'tanque', 'medidor', 'registro', 'calentador', 'bomba'].includes(f.type)) return;
      const o = HP.fixOutlet(f); if (!P.pipes.some(p => systems.includes(p.sys) && p.lv === f.lv && (HP.dist(p.a, o) < 0.7 || HP.dist(p.b, o) < 0.7))) return;
      const q = pr(o.x, o.y, HP.lvZ(f)); texts.push({ x: q[0] + 0.1, y: q[1] + 0.25, t: T.name, col: '#33413d', ang: 0, size: 0.14, fix: true }); });
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    segs.forEach(s => [s.a, s.b].forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }));
    return { segs, texts, marks, ext: { x0, y0, x1, y1 }, empty: !segs.length };
  };
  HP.isoSVG = function (systems, title) {
    const D = HP.isoDrawing(systems); if (D.empty) return null;
    const m = 1.4, e = D.ext, Wm = e.x1 - e.x0 + 2 * m, Hm = e.y1 - e.y0 + 2 * m, k = Math.min(1400 / Wm, 1000 / Hm), W = Wm * k, H = Hm * k + 60;
    const X = x => ((x - e.x0 + m) * k).toFixed(1), Y = y => ((e.y1 + m - y) * k + 50).toFixed(1);
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" width="${W.toFixed(0)}" height="${H.toFixed(0)}" font-family="IBM Plex Sans, Segoe UI, Arial, sans-serif"><rect width="100%" height="100%" fill="#fff"/>`;
    s += `<text x="20" y="32" font-size="20" font-weight="700" fill="#0f4d42">${HP.esc(title)}</text><text x="20" y="50" font-size="12" fill="#5c6f6a">${HP.esc(HP.P.name)} · sin escala · cotas a la batea</text>`;
    D.segs.forEach(g => s += `<line x1="${X(g.a[0])}" y1="${Y(g.a[1])}" x2="${X(g.b[0])}" y2="${Y(g.b[1])}" stroke="${g.col}" stroke-width="${g.w}" stroke-linecap="round"/>`);
    D.marks.forEach(mk => { const x = X(mk.x), y = Y(mk.y);
      if (mk.kind === 'elbow') s += `<circle cx="${x}" cy="${y}" r="4" fill="${mk.col}" stroke="#fff" stroke-width="1.2"/>`;
      else if (mk.kind === 'tee') s += `<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" transform="rotate(45 ${x} ${y})" fill="${mk.col}" stroke="#fff" stroke-width="1.2"/>`;
      else if (mk.kind === 'red') s += `<path d="M${x - 5} ${+y + 4}l5 -9l5 9z" fill="${mk.col}"/>`;
      else if (mk.kind === 'end') s += `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff" stroke="${mk.col}" stroke-width="1.5"/>`; });
    D.texts.forEach(t => s += `<text x="${X(t.x)}" y="${Y(t.y)}" font-size="${t.fix ? 11.5 : 10.5}" font-weight="${t.fix ? 700 : 600}" fill="${t.col}" transform="rotate(${(-t.ang).toFixed(1)} ${X(t.x)} ${Y(t.y)})" text-anchor="middle" dy="-5" paint-order="stroke" stroke="#fff" stroke-width="3">${HP.esc(t.t)}</text>`);
    const sys = [...new Set(D.segs.map(g => g.sys))]; let lx = 20;
    sys.forEach(k => { s += `<rect x="${lx}" y="${H - 26}" width="22" height="5" rx="2" fill="${HP.sysColor(k)}"/><text x="${lx + 28}" y="${H - 19}" font-size="11" fill="#33413d">${HP.SYS[k].name}</text>`; lx += 170; });
    return s + '</svg>';
  };
  HP.isoDXF = function (systems) {
    const D = HP.isoDrawing(systems); if (D.empty) return null;
    const o = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
    D.segs.forEach(g => o.push('0', 'LINE', '8', 'ISO_' + HP.SYS[g.sys].layer, '62', HP.aci(g.col), '10', g.a[0].toFixed(4), '20', g.a[1].toFixed(4), '30', '0', '11', g.b[0].toFixed(4), '21', g.b[1].toFixed(4), '31', '0'));
    D.marks.forEach(m => { if (m.kind !== 'end') o.push('0', 'CIRCLE', '8', 'ISO_ACCESORIOS', '62', HP.aci(m.col), '10', m.x.toFixed(4), '20', m.y.toFixed(4), '30', '0', '40', '0.04'); });
    D.texts.forEach(t => o.push('0', 'TEXT', '8', 'ISO_TEXTOS', '62', t.fix ? '7' : String(HP.aci(t.col)), '10', t.x.toFixed(4), '20', (t.y + 0.04).toFixed(4), '30', '0', '40', String(t.size), '1', t.t.replace(/Ø/g, '%%c'), '50', t.ang.toFixed(2), '72', '1', '11', t.x.toFixed(4), '21', (t.y + 0.04).toFixed(4), '31', '0'));
    o.push('0', 'ENDSEC', '0', 'EOF'); return o.join('\r\n');
  };
  HP.SANSYS = ['SAN', 'GRI', 'VEN', 'ALL'];
  HP.HIDSYS = ['AF', 'AC', 'TQE', 'RIE', 'RCI', 'GAS', 'IMP'];
})(window.HP);
