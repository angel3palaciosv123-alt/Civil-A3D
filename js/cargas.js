/* Civil A3D — ventana de carga de archivos (clic o arrastrar) y bienvenida de un dibujo nuevo */
(function (HP) {
  'use strict';
  const $ = s => document.querySelector(s);
  const svg = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const IC = {
    cad: 'M6 3h8l5 5v13H6zM14 3v5h5M9 17l3-6 3 6M10 15h4',
    img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01',
    project: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 17v-6M9.5 13.5 12 11l2.5 2.5',
    up: 'M12 16V4M7 9l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    blank: 'M6 3h12v18H6zM9 12h6M12 9v6'
  };
  const KIND = {
    cad: { input: '#fCad', title: 'Importar plano de AutoCAD', sub: 'El plano entra como referencia para calcar muros y tuberías.', ext: ['dxf', 'dwg'], tag: ['DXF', 'DWG'], btn: 'Elegir plano' },
    img: { input: '#fImg', title: 'Importar imagen del plano', sub: 'Luego la escalas tocando dos puntos de una medida conocida.', ext: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'], tag: ['JPG', 'PNG'], btn: 'Elegir imagen' },
    project: { input: '#fJson', title: 'Abrir proyecto', sub: 'Archivo de Civil A3D que guardaste antes.', ext: ['json'], tag: ['JSON'], btn: 'Elegir proyecto' }
  };
  const el = document.createElement('div'); el.id = 'carga'; el.hidden = true;
  el.innerHTML = '<div class="cg-box" role="dialog" aria-modal="true" aria-labelledby="cgTitle"><button class="cg-x" aria-label="Cerrar">✕</button><div class="cg-body"></div></div>';
  document.body.appendChild(el);
  const body = el.querySelector('.cg-body');
  let allowed = [];
  const close = () => { el.hidden = true; document.body.classList.remove('cargando'); };
  const extOf = n => (n.split('.').pop() || '').toLowerCase();
  const kindOf = f => Object.keys(KIND).find(k => KIND[k].ext.includes(extOf(f.name))) || (/^image\//.test(f.type) ? 'img' : null);
  function send(file) {
    const k = kindOf(file);
    if (!k || !allowed.includes(k)) { const m = body.querySelector('.cg-err'); if (m) m.textContent = `“${file.name}” no sirve aquí. Formatos: ${allowed.flatMap(a => KIND[a].tag).join(', ')}.`; return; }
    const input = $(KIND[k].input), dt = new DataTransfer();
    dt.items.add(file); input.files = dt.files; close(); input.dispatchEvent(new Event('change'));
  }
  const drop = (title, tags) => `<button class="cg-drop" data-pick="${allowed.join(' ')}"><i>${svg(IC.up)}</i><b>${title}</b><small>o toca para buscarlo en tu equipo</small><span>${tags.map(t => `<em>${t}</em>`).join('')}</span></button><p class="cg-err" role="alert"></p>`;
  const head = (icon, title, sub) => `<header><i>${svg(IC[icon])}</i><div><h3 id="cgTitle">${title}</h3><p>${sub}</p></div></header>`;
  function show(html) {
    if (!$('#modal').hidden) $('#mClose').click();
    body.innerHTML = html; el.hidden = false; document.body.classList.add('cargando');
  }
  HP.upload = function (kind) {
    allowed = kind === 'any' ? ['cad', 'img', 'project'] : [kind];
    const K = KIND[kind] || { title: 'Cargar archivo', sub: 'Plano, imagen o proyecto de Civil A3D.' };
    show(head(kind === 'any' ? 'up' : kind, K.title, K.sub) + drop('Arrastra tu archivo aquí', allowed.flatMap(a => KIND[a].tag)));
  };
  HP.welcome = function () {
    allowed = ['cad', 'img'];
    show(head('blank', 'Nuevo dibujo', 'Tu hoja en blanco está lista. Puedes importar una imagen o un plano de AutoCAD para calcar encima.')
      + drop('Arrastra aquí tu plano o imagen', ['DXF', 'DWG', 'JPG', 'PNG'])
      + `<div class="cg-opts"><button data-pick="cad">${svg(IC.cad)}<b>Plano de AutoCAD</b><small>DXF · DWG</small></button><button data-pick="img">${svg(IC.img)}<b>Imagen del plano</b><small>JPG · PNG</small></button></div>
      <button class="cg-blank" data-blank>Empezar en la hoja en blanco</button>`);
  };
  el.addEventListener('click', e => {
    if (e.target === el || e.target.closest('.cg-x,[data-blank]')) return close();
    const b = e.target.closest('[data-pick]'); if (!b) return;
    const ks = b.dataset.pick.split(' ');
    // un solo selector del sistema: acepta todos los formatos permitidos y después se reparte
    const i = document.createElement('input'); i.type = 'file';
    if (!(ks.length > 1 && ks.includes('img'))) i.accept = ks.flatMap(k => KIND[k].ext.map(x => '.' + x)).join(',') + (ks.includes('img') ? ',image/*' : '') + (ks.includes('project') ? ',application/json' : '');
    i.onchange = () => { if (i.files[0]) send(i.files[0]); i.remove(); };
    i.style.display = 'none'; el.appendChild(i); i.click();
  });
  const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  window.addEventListener('dragover', e => {
    if (!hasFiles(e)) return; e.preventDefault();
    if (el.hidden) HP.upload('any');
    el.classList.add('over');
  });
  window.addEventListener('dragleave', e => { if (!e.relatedTarget) el.classList.remove('over'); });
  window.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); el.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f && !el.hidden) send(f); });
  window.addEventListener('keydown', e => { if (el.hidden) return; e.stopPropagation(); if (e.key === 'Escape') close(); }, true);
})(window.HP);
