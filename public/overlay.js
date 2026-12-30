const mode = new URLSearchParams(location.search).get('mode') === 'game' ? 'game' : 'obs';
const $ = (id) => document.getElementById(id);
const MAX = 40;
let cfg = {};
let state = {};
let pinned = false; // chat always visible
const TEXTS = {
  es: { by: 'Canjeado por', help: 'Arrastra para mover el chat.\nTira de un borde o esquina para cambiar el tamaño.' },
  en: { by: 'Redeemed by', help: 'Drag to move the chat.\nPull an edge or corner to resize it.' },
};
let text = TEXTS.es;
let layout = null;
let barAnimation;

// Lightens very dark name colors so they are readable on the background.
function readable(color) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return cfg.accent;
  let rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const light = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  while (light(rgb) < 125) rgb = rgb.map((v) => Math.round(v + (255 - v) * 0.15 + 1));
  return `rgb(${rgb.join(',')})`;
}

// Shows the GIF or just its text. With the option off, the image is not downloaded.
function drawGif(span) {
  if (!cfg.showGifs) return span.replaceChildren(span.dataset.text);
  const img = document.createElement('img');
  img.alt = span.dataset.text;
  img.onerror = () => span.replaceChildren(span.dataset.text);
  img.src = span.dataset.gif;
  span.replaceChildren(img);
}

function addMessage(m, animate) {
  const li = document.createElement('li');
  li.dataset.id = m.id;
  if (animate) li.className = 'new';
  const name = document.createElement('b');
  name.textContent = m.name;
  name.style.color = readable(m.color);
  li.append(name, ': ');
  for (const part of m.parts) {
    if (part.emote) {
      const img = document.createElement('img');
      img.src = part.emote;
      img.alt = part.text;
      li.append(img);
    } else if (part.gif) {
      const span = document.createElement('span');
      span.className = 'gif';
      span.dataset.gif = part.gif;
      span.dataset.text = part.text;
      drawGif(span);
      li.append(span);
    } else li.append(part.text);
  }
  $('list').append(li);
  while ($('list').children.length > MAX) $('list').firstChild.remove();
}

function render() {
  const enabled = mode === 'game' ? cfg.showInGame : cfg.showInObs;
  const redeemed = Boolean(state.visible && enabled);
  const fixed = Boolean(pinned && enabled);
  $('chat').classList.toggle('on', redeemed || fixed);
  if (redeemed || fixed) $('chat').classList.toggle('idle', !redeemed);
  if (!redeemed) return;
  $('by').textContent = `${text.by} ${state.by}`;
  const left = Math.max(0, state.until - Date.now());
  barAnimation?.cancel();
  barAnimation = $('bar').animate(
    [{ transform: `scaleX(${Math.min(1, left / state.total)})` }, { transform: 'scaleX(0)' }],
    { duration: left, fill: 'forwards' },
  );
}

// In OBS, a canvas-sized source places the chat where it is on the monitor.
// A small or vertical source is filled entirely by the chat.
function place() {
  const full = mode === 'obs' && layout && innerWidth >= 1000 && innerWidth > innerHeight;
  const box = $('chat').style;
  const scale = full ? innerWidth / layout.screenWidth : 1;
  document.documentElement.style.setProperty('--size', `${cfg.fontSize * scale}px`);
  $('chat').classList.toggle('placed', Boolean(full));
  if (!full) return box.removeProperty('inset');
  const inside = (start, size) => Math.max(0, Math.min(start, 1 - size));
  const left = inside(layout.x, layout.width);
  const top = inside(layout.y, layout.height);
  const pct = (n) => `${(n * 100).toFixed(3)}%`;
  box.inset = [top, 1 - left - layout.width, 1 - top - layout.height, left].map((n) => pct(Math.max(0, n))).join(' ');
}
addEventListener('resize', place);

function applyConfig(next) {
  cfg = next;
  text = TEXTS[cfg.language] || TEXTS.es;
  document.documentElement.lang = cfg.language || 'es';
  $('help').textContent = text.help;
  const root = document.documentElement.style;
  root.setProperty('--accent', cfg.accent);
  root.setProperty('--bg', cfg.background / 100);
  place();
}

let audio;
function chime() {
  if (cfg.sound !== mode || !cfg.volume) return;
  const peak = 0.6 * (cfg.volume / 100) ** 1.6; // hearing does not perceive volume linearly
  audio ??= new AudioContext();
  [659, 988].forEach((freq, i) => {
    const at = audio.currentTime + i * 0.11;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.5);
  });
}

const setEdit = (on) => { $('edit').hidden = !(on && mode === 'game'); };

const showSize = () => { $('size').textContent = `${innerWidth} × ${innerHeight}`; };
addEventListener('resize', showSize);
showSize();
for (const handle of document.querySelectorAll('[data-edge]')) {
  let from = null;
  const send = (phase, e) => window.gameWindow?.resize({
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
    if (from) send('end', e);
    from = null;
  });
}

// Older page cached in OBS: reload once to use the current program's page.
function outdated(build) {
  if (build === document.documentElement.dataset.build || sessionStorage.build === build) return false;
  sessionStorage.build = build;
  location.reload();
  return true;
}

const handlers = {
  snapshot(s) {
    if (outdated(s.build)) return;
    layout = s.layout;
    applyConfig(s.config);
    state = s.state;
    pinned = s.pinned;
    $('list').replaceChildren();
    s.messages.forEach((m) => addMessage(m, false));
    setEdit(s.edit);
    render();
  },
  config(c) {
    const gifs = cfg.showGifs;
    applyConfig(c);
    if (gifs !== cfg.showGifs) document.querySelectorAll('.gif').forEach(drawGif);
    render();
  },
  state(s) {
    state = s;
    render();
    // On this PC it plays even if the chat is only shown in OBS.
    if (s.fresh && cfg.soundOn && (mode === 'game' || cfg.showInObs)) chime();
  },
  message: (m) => addMessage(m, true),
  remove(ids) {
    for (const li of [...$('list').children]) if (ids.includes(li.dataset.id)) li.remove();
  },
  chime,
  layout(l) { layout = l; place(); },
  edit: setEdit,
  pinned(p) { pinned = p; render(); },
};

// Connects to the program and, if it is closed, keeps retrying every 2 seconds.
function connect() {
  const source = new EventSource(`/events?mode=${mode}`);
  for (const [event, fn] of Object.entries(handlers)) {
    source.addEventListener(event, (e) => fn(JSON.parse(e.data)));
  }
  source.onerror = () => {
    source.close();
    // The chat must not stay stuck on stream if the program closes.
    state = { visible: false };
    pinned = false;
    render();
    setTimeout(connect, 2000);
  };
}
connect();
if (mode === 'obs') navigator.serviceWorker?.register('/sw.js').catch(() => {});
