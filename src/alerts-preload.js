const { contextBridge, ipcRenderer, webFrame } = require('electron');

// Windows can draw a video directly on the screen, and then it paints black around it instead of leaving
// it transparent. A mask that hides nothing avoids it. As user style, it gives way to the page's own.
webFrame.insertCSS('video { mask-image: linear-gradient(#000, #000); }', { cssOrigin: 'user' });

// Electron can only mute a page, so the volume is applied inside it, before its own scripts run.
// Nothing is exposed to the page: it only notices that everything sounds lower.
function installVolume(initial) {
  let level = initial;

  // <audio> and <video>: the page keeps reading the volume it set; the real one is scaled.
  const media = HTMLMediaElement.prototype;
  const native = Object.getOwnPropertyDescriptor(media, 'volume');
  const wanted = new WeakMap();
  const routed = new WeakSet(); // sound that goes through an AudioContext is scaled there
  const known = new Set();
  const apply = (el) => {
    if (!wanted.has(el)) {
      wanted.set(el, native.get.call(el));
      known.add(new WeakRef(el));
    }
    native.set.call(el, routed.has(el) ? wanted.get(el) : wanted.get(el) * level);
  };
  Object.defineProperty(media, 'volume', {
    ...native,
    get() { return wanted.has(this) ? wanted.get(this) : native.get.call(this); },
    set(value) {
      native.set.call(this, value); // rejects wrong values like the original
      if (!wanted.has(this)) known.add(new WeakRef(this));
      wanted.set(this, native.get.call(this));
      apply(this);
    },
  });
  const play = media.play;
  media.play = function () { apply(this); return play.call(this); };
  document.addEventListener('play', (e) => { if (e.target instanceof HTMLMediaElement) apply(e.target); }, true); // autoplay

  // Web Audio: everything that goes to the speakers passes through a gain node of ours first.
  const { connect, disconnect } = AudioNode.prototype;
  const outputs = new WeakMap();
  const gains = new Set();
  const output = (node) => {
    if (!(node instanceof AudioDestinationNode)) return node;
    if (!outputs.has(node)) {
      const gain = new GainNode(node.context, { gain: level });
      connect.call(gain, node);
      outputs.set(node, gain);
      gains.add(new WeakRef(gain));
    }
    return outputs.get(node);
  };
  AudioNode.prototype.connect = function (to, ...rest) {
    const result = connect.call(this, output(to), ...rest);
    return to instanceof AudioNode ? to : result;
  };
  AudioNode.prototype.disconnect = function (to, ...rest) {
    return arguments.length ? disconnect.call(this, output(to), ...rest) : disconnect.call(this);
  };
  const createSource = AudioContext.prototype.createMediaElementSource;
  AudioContext.prototype.createMediaElementSource = function (el) {
    const source = createSource.call(this, el);
    routed.add(el);
    apply(el);
    return source;
  };

  const each = (refs, fn) => {
    for (const ref of refs) {
      const item = ref.deref();
      if (item) fn(item); else refs.delete(ref);
    }
  };
  return (next) => {
    level = next;
    each(known, apply);
    each(gains, (gain) => { gain.gain.value = level; });
  };
}

const setVolume = contextBridge.executeInMainWorld({ func: installVolume, args: [ipcRenderer.sendSync('alerts-volume')] });
ipcRenderer.on('alerts-volume', (_e, level) => setVolume(level));
