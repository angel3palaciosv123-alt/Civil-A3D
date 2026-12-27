/* Civil A3D — texturas procedurales (sin imágenes externas). Escala: TEX_K píxeles por metro */
(function (HP) {
  'use strict';
  const K = HP.TEX_K = 160;

  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function noise(g, w, h, amt, seed, dark) {
    const r = rng(seed); const img = g.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n * (dark ? 1.1 : 0.9); }
    g.putImageData(img, 0, 0);
  }
  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, r * f)); g = Math.max(0, Math.min(255, g * f)); b = Math.max(0, Math.min(255, b * f));
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  };

  const makers = {
    // ladrillo tolete: 4 piezas por metro, 12 hiladas por metro
    ladrillo() {
      const W = K, H = K, c = canvas(W, H), g = c.getContext('2d'), r = rng(7);
      g.fillStyle = '#d9d2c5'; g.fillRect(0, 0, W, H);
      const rows = 12, bw = W / 4, bh = H / rows, m = 2;
      for (let j = 0; j < rows; j++) for (let i = -1; i < 5; i++) {
        const x = i * bw + (j % 2 ? bw / 2 : 0), y = j * bh;
        g.fillStyle = shade('#b4593a', 0.82 + r() * 0.3);
        g.fillRect(x + m / 2, y + m / 2, bw - m, bh - m);
      }
      noise(g, W, H, 26, 3); return c;
    },
    bloque() {
      const W = K, H = K, c = canvas(W, H), g = c.getContext('2d'), r = rng(11);
      g.fillStyle = '#9a9a94'; g.fillRect(0, 0, W, H);
      const bw = W / 2.5, bh = H / 5;
      for (let j = 0; j < 5; j++) for (let i = -1; i < 4; i++) {
        const x = i * bw + (j % 2 ? bw / 2 : 0);
        g.fillStyle = shade('#b9b8b1', 0.9 + r() * 0.15); g.fillRect(x + 1.5, j * bh + 1.5, bw - 3, bh - 3);
      }
      noise(g, W, H, 40, 5); return c;
    },
    panete() {
      const c = canvas(K, K), g = c.getContext('2d');
      g.fillStyle = '#f1ede4'; g.fillRect(0, 0, K, K); noise(g, K, K, 12, 9); return c;
    },
    enchape() {
      const c = canvas(K, K), g = c.getContext('2d');
      g.fillStyle = '#c9d3d1'; g.fillRect(0, 0, K, K);
      const tw = K / 4, th = K / 2.5;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
        const gr = g.createLinearGradient(i * tw, j * th, (i + 1) * tw, (j + 1) * th);
        gr.addColorStop(0, '#fbfdfc'); gr.addColorStop(1, '#e3ecea');
        g.fillStyle = gr; g.fillRect(i * tw + 1, j * th + 1, tw - 2, th - 2);
      }
      noise(g, K, K, 6, 13); return c;
    },
    ceramica() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(21);
      g.fillStyle = '#b9a98f'; g.fillRect(0, 0, K, K);
      const t = K / 2; // 0.50 m
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { g.fillStyle = shade('#e7dcc6', 0.95 + r() * 0.07); g.fillRect(i * t + 1, j * t + 1, t - 2, t - 2); }
      noise(g, K, K, 14, 17); return c;
    },
    baldosa() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(31);
      g.fillStyle = '#7f8a88'; g.fillRect(0, 0, K, K);
      const t = K / 3;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { g.fillStyle = shade('#c3cbc9', 0.9 + r() * 0.12); g.fillRect(i * t + 1, j * t + 1, t - 2, t - 2); }
      noise(g, K, K, 12, 19); return c;
    },
    madera() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(41);
      const pw = K / 6.5;
      for (let i = 0; i < 7; i++) {
        const base = shade('#a8743f', 0.85 + r() * 0.3); g.fillStyle = base; g.fillRect(0, i * pw, K, pw);
        g.strokeStyle = 'rgba(70,40,15,.18)'; g.lineWidth = 1;
        for (let k = 0; k < 5; k++) { g.beginPath(); const y = i * pw + r() * pw; g.moveTo(0, y); g.bezierCurveTo(K / 3, y + (r() - .5) * 4, 2 * K / 3, y + (r() - .5) * 4, K, y); g.stroke(); }
        g.fillStyle = 'rgba(50,28,10,.45)'; g.fillRect(0, i * pw, K, 1);
        const cut = r() * K; g.fillRect(cut, i * pw, 1, pw);
      }
      noise(g, K, K, 10, 23); return c;
    },
    concreto() {
      const c = canvas(K, K), g = c.getContext('2d');
      g.fillStyle = '#b3b1aa'; g.fillRect(0, 0, K, K); noise(g, K, K, 34, 29); return c;
    },
    grama() {
      const c = canvas(K, K), g = c.getContext('2d');
      g.fillStyle = '#6c9a4f'; g.fillRect(0, 0, K, K); noise(g, K, K, 50, 37, true); return c;
    },
    piedra() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(51);
      g.fillStyle = '#6d6a63'; g.fillRect(0, 0, K, K);
      for (let k = 0; k < 26; k++) {
        const x = r() * K, y = r() * K, w = 18 + r() * 34, h = 12 + r() * 20;
        for (const [ox, oy] of [[0, 0], [-K, 0], [0, -K], [-K, -K]]) {
          g.fillStyle = shade(['#a49e92', '#8f8a7f', '#b5ad9d', '#9b9486'][k % 4], 0.85 + r() * 0.3);
          g.beginPath(); g.ellipse(x + ox, y + oy, w / 2, h / 2, r() * 0.6, 0, Math.PI * 2); g.fill();
        }
      }
      noise(g, K, K, 30, 53); return c;
    },
    estuco() { const c = canvas(K, K), g = c.getContext('2d'); g.fillStyle = '#ece4d4'; g.fillRect(0, 0, K, K); noise(g, K, K, 26, 57); return c; },
    concreto_m() {
      const c = canvas(K, K), g = c.getContext('2d'); g.fillStyle = '#a9a8a2'; g.fillRect(0, 0, K, K); noise(g, K, K, 28, 59);
      g.strokeStyle = 'rgba(60,60,58,.25)'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, K - 1, K / 2 - 1); g.strokeRect(0.5, K / 2 + 0.5, K - 1, K / 2 - 1);
      g.fillStyle = 'rgba(60,60,58,.3)'; [[.2, .25], [.8, .25], [.2, .75], [.8, .75]].forEach(([x, y]) => { g.beginPath(); g.arc(x * K, y * K, 2, 0, 7); g.fill(); }); return c;
    },
    porcelanato_m() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(61); g.fillStyle = '#8b908f'; g.fillRect(0, 0, K, K);
      const tw = K / 1.67, th = K / 3.33;
      for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { g.fillStyle = shade('#a8acab', 0.92 + r() * 0.1); g.fillRect(i * tw + (j % 2 ? tw / 2 : 0) + 1, j * th + 1, tw - 2, th - 2); }
      noise(g, K, K, 12, 63); return c;
    },
    madera_m() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(67), pw = K / 10;
      for (let i = 0; i < 10; i++) { g.fillStyle = shade('#b07c4a', 0.85 + r() * 0.25); g.fillRect(i * pw, 0, pw, K); g.fillStyle = 'rgba(50,28,10,.4)'; g.fillRect(i * pw, 0, 1, K); }
      noise(g, K, K, 12, 69); return c;
    },
    porcelanato() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(71); g.fillStyle = '#7f8483'; g.fillRect(0, 0, K, K);
      const t = K / 1.67;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { g.fillStyle = shade('#b4b8b6', 0.93 + r() * 0.1); g.fillRect(i * t + 1, j * t + 1, t - 1.5, t - 1.5); }
      noise(g, K, K, 8, 73); return c;
    },
    marmol() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(79); g.fillStyle = '#f1efea'; g.fillRect(0, 0, K, K);
      g.strokeStyle = 'rgba(120,120,125,.35)';
      for (let k = 0; k < 7; k++) { g.lineWidth = 0.5 + r() * 1.4; g.beginPath(); let x = r() * K, y = 0; g.moveTo(x, y); while (y < K) { x += (r() - 0.5) * 18; y += 8 + r() * 10; g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(160,160,160,.6)'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, K / 2, K / 2); g.strokeRect(K / 2 + .5, K / 2 + .5, K / 2, K / 2);
      noise(g, K, K, 6, 83); return c;
    },
    gres() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(89); g.fillStyle = '#7a4a33'; g.fillRect(0, 0, K, K);
      const t = K / 3.33;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = shade('#b0623f', 0.85 + r() * 0.25); g.fillRect(i * t + 1.5, j * t + 1.5, t - 3, t - 3); }
      noise(g, K, K, 16, 97); return c;
    },
    adoquin() {
      const c = canvas(K, K), g = c.getContext('2d'), r = rng(101); g.fillStyle = '#5d5a55'; g.fillRect(0, 0, K, K);
      const bw = K / 5, bh = K / 10;
      for (let j = 0; j < 10; j++) for (let i = -1; i < 6; i++) { g.fillStyle = shade(j % 3 ? '#a24c36' : '#8a8780', 0.85 + r() * 0.25); g.fillRect(i * bw + (j % 2 ? bw / 2 : 0) + 1.5, j * bh + 1.5, bw - 3, bh - 3); }
      noise(g, K, K, 20, 103); return c;
    },
    puerta_tablero() {
      const c = canvas(K, K), g = c.getContext('2d'); g.fillStyle = '#7a4a28'; g.fillRect(0, 0, K, K);
      g.strokeStyle = 'rgba(40,20,5,.22)';
      for (let x = 0; x < K; x += 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 3, K); g.stroke(); }
      noise(g, K, K, 14, 107); return c;
    },
    metal() {
      const c = canvas(K, K), g = c.getContext('2d'); g.fillStyle = '#6f7a7e'; g.fillRect(0, 0, K, K);
      for (let y = 0; y < K; y += K / 8) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y, K, 3); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y + 3, K, 2); }
      noise(g, K, K, 10, 109); return c;
    },
    madera_puerta() {
      const c = canvas(K, K), g = c.getContext('2d');
      g.fillStyle = '#8a5a32'; g.fillRect(0, 0, K, K);
      g.strokeStyle = 'rgba(40,20,5,.25)';
      for (let y = 0; y < K; y += 3) { g.beginPath(); g.moveTo(y % 7, 0); g.lineTo(y % 7 + 2, K); g.globalAlpha = .4; g.stroke(); }
      g.globalAlpha = 1; noise(g, K, K, 12, 43); return c;
    }
  };

  const cache = {};
  const paint = hex => { const c = canvas(K, K), g = c.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, K, K); noise(g, K, K, 9, 113); return c; };
  HP.texCanvas = name => cache[name] || (cache[name] = (/^pintura:/.test(name) ? paint(name.slice(8)) : (makers[name] || makers.panete)()));
  HP.TEXNAMES = () => Object.keys(makers);
  HP.texPattern = function (ctx, name) {
    const key = '_p_' + name;
    if (!ctx[key]) ctx[key] = ctx.createPattern(HP.texCanvas(name), 'repeat');
    return ctx[key];
  };
  HP.TEXBASE = { ladrillo: '#b4593a', bloque: '#b0afa8', panete: '#efebe2', enchape: '#e8eeec', ceramica: '#e2d6bf', baldosa: '#bcc4c2', madera: '#a8743f', concreto: '#b3b1aa', grama: '#6c9a4f',
    piedra: '#9b9486', estuco: '#ece4d4', concreto_m: '#a9a8a2', porcelanato_m: '#a8acab', madera_m: '#b07c4a', porcelanato: '#b4b8b6', marmol: '#f1efea', gres: '#b0623f', adoquin: '#a24c36', puerta_tablero: '#7a4a28', metal: '#6f7a7e', madera_puerta: '#8a5a32' };
  HP.matKey = (mat, col) => mat === 'pintura' ? 'pintura:' + (col || '#f3efe6') : mat;
  HP.matColor = (mat, col) => mat === 'pintura' ? (col || '#f3efe6') : (HP.TEXBASE[mat] || '#e8e8e8');
})(window.HP);
