// Frame to move and resize the alerts window. Opened without a language, it shows nothing.
const $ = (id) => document.getElementById(id);
const TEXTS = {
  es: 'Aquí verás tus alertas. Arrastra para moverlas.\nTira de un borde o esquina para cambiar el tamaño.',
  en: 'You will see your alerts here. Drag to move them.\nPull an edge or corner to resize them.',
};
const params = new URLSearchParams(location.search);
const language = params.get('language');
if (language) {
  document.documentElement.lang = language;
  document.documentElement.style.setProperty('--accent', params.get('accent'));
  $('help').textContent = TEXTS[language] || TEXTS.es;
  $('edit').hidden = false;
}
const showSize = () => { $('size').textContent = `${innerWidth} × ${innerHeight}`; };
addEventListener('resize', showSize);
showSize();

for (const handle of document.querySelectorAll('[data-edge]')) {
  let from = null;
  const send = (phase, e) => window.gameWindow.resize({
    phase, edge: handle.dataset.edge, dx: e.screenX - from.x, dy: e.screenY - from.y,
  });
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); // pulling an edge must not also move the window
    from = { x: e.screenX, y: e.screenY };
    handle.setPointerCapture(e.pointerId);
    send('start', e);
  });
  handle.addEventListener('pointermove', (e) => { if (from) send('move', e); });
  handle.addEventListener('lostpointercapture', (e) => {
    if (!from) return;
    send('end', e);
    from = null;
  });
}
