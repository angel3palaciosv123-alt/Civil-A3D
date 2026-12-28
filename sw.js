/* Civil A3D — funcionamiento sin internet: guarda la aplicación en el dispositivo la primera vez que se abre. */
const CACHE = 'civila3d-v49';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/inicio.css', 'js/modelos.js', 'js/cargas.js', 'js/ilustra.js', 'js/inicio.js',
  'js/catalog.js', 'js/catalog2.js', 'js/core.js', 'js/hydraulics.js', 'js/textures.js', 'js/view3d.js', 'js/plan2d.js', 'js/io.js', 'js/export3d.js', 'js/solids.js', 'js/edit.js',
  'js/preview.js', 'js/aparatos.js', 'js/detalles.js', 'js/rejas.js', 'js/muebles.js', 'js/meson.js', 'js/ejemplo.js', 'js/tamanos.js', 'js/pdf.js', 'js/vistas3d.js', 'js/hoja.js', 'js/apu.js', 'js/vistas.js', 'js/main.js', 'js/cli.js', 'js/redes.js',
  'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
// red primero (para recibir actualizaciones), y si no hay internet se usa la copia guardada
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
