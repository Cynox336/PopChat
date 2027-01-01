const path = require('node:path');
const { BrowserWindow, WebContentsView, screen, session } = require('electron');
const { DEFAULTS, RANGES, alertsLink } = require('./config');
const { isOnScreen, placeBox } = require('./place');
const { alertsZoom, resizeBounds } = require('./resize');

const FRAME = path.join(__dirname, '..', 'public', 'alerts.html');
const RETRY = 15000;
// The same CSS that OBS adds to its browser sources: some alert pages rely on it to be transparent.
const OBS_CSS = 'body { background-color: rgba(0, 0, 0, 0); margin: 0; overflow: hidden; }';

// The user's alerts page (Streamlabs, StreamElements…) over the game.
// It is someone else's website, so it gets its own session, no permissions and no access to the program.
// The window itself is a page of ours with the frame used to move it; the alerts go on top, in a view.
class AlertsWindow {
  constructor({ config, isQuitting, onChange }) {
    Object.assign(this, { config, isQuitting, onChange });
    this.win = null;
    this.status = 'off'; // off, loading, ready, failed
    this.editing = false;
    this.resizing = null;
  }

  bounds() {
    const { alertsX: x, alertsY: y, alertsWidth: width, alertsHeight: height } = this.config.data;
    if (isOnScreen({ x, y, width, height })) return { x, y, width, height };
    const a = screen.getPrimaryDisplay().workArea;
    return { x: a.x + Math.round((a.width - width) / 2), y: a.y + 24, width, height };
  }

  state() { return { status: this.status, editing: this.editing }; }

  setStatus(status) {
    if (this.status === status) return;
    this.status = status;
    this.onChange();
  }

  // Creates, updates or closes the window to match the settings.
  sync() {
    const { alertsOn, alertsUrl, alertsSound, alertsHideFromCapture } = this.config.data;
    if (!alertsOn || !alertsUrl) return this.close();
    if (!this.win) this.create();
    this.win.setContentProtection(alertsHideFromCapture);
    this.view.webContents.setAudioMuted(!alertsSound);
    this.sendVolume();
    if (this.url !== alertsUrl) this.load();
  }

  create() {
    this.win = new BrowserWindow({
      ...this.bounds(),
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      maximizable: false,
      skipTaskbar: true,
      focusable: false,
      hasShadow: false,
      title: 'PopChat Overlay: alertas',
      webPreferences: { preload: path.join(__dirname, 'overlay-preload.js') },
    });
    this.win.setAlwaysOnTop(true, 'screen-saver');
    this.win.setIgnoreMouseEvents(true);
    this.win.on('close', (event) => { // Alt+F4 while moving: just stop moving it
      if (this.isQuitting()) return;
      event.preventDefault();
      this.setEditing(false);
    });
    this.win.on('resize', () => this.fitView());

    const own = session.fromPartition('alertas'); // in memory: leaves nothing on disk
    own.setPermissionRequestHandler((_wc, _permission, done) => done(false));
    own.setPermissionCheckHandler(() => false);
    own.removeAllListeners('will-download');
    own.on('will-download', (event) => event.preventDefault());

    this.view = new WebContentsView({ webPreferences: {
      session: own,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'alerts-preload.js'),
      nodeIntegrationInSubFrames: true, // runs only the preload in the frames inside; it does not give them Node
    } });
    this.view.setBackgroundColor('#00000000');
    const page = this.view.webContents;
    page.setWindowOpenHandler(() => ({ action: 'deny' }));
    page.on('will-navigate', (event) => { if (!alertsLink(event.url)) event.preventDefault(); });
    page.on('dom-ready', () => page.insertCSS(OBS_CSS).catch(() => {}));
    page.on('did-navigate', (_e, _url, code) => { this.httpError = code >= 400; this.fitView(); }); // the zoom is kept per site
    page.on('did-finish-load', () => (this.httpError ? this.failed() : this.setStatus('ready')));
    page.on('did-fail-load', (_e, code, _text, _url, isMainFrame) => {
      if (isMainFrame && code !== -3) this.failed(); // -3: replaced by another load
    });
    page.on('render-process-gone', () => this.failed());
    this.win.contentView.addChildView(this.view);
    this.fitView();
    this.win.showInactive();
  }

  volume() { return (this.config.data.alertsVolume / 100) ** 1.6; } // hearing does not perceive volume linearly

  sendVolume() {
    for (const frame of this.view.webContents.mainFrame.framesInSubtree) frame.send('alerts-volume', this.volume());
  }

  showsPage(sender) { return Boolean(this.view) && sender === this.view.webContents; }

  fitView() {
    const { width, height } = this.win.getContentBounds();
    this.view.setBounds({ x: 0, y: 0, width, height });
    this.view.webContents.setZoomFactor(alertsZoom(width, height));
  }

  load() {
    clearTimeout(this.retry);
    this.url = this.config.data.alertsUrl;
    this.httpError = false;
    this.setStatus('loading');
    this.view.webContents.loadURL(this.url).catch(() => {}); // handled in did-fail-load
  }

  reload() { if (this.win) this.load(); }

  failed() {
    if (!this.win) return;
    this.setStatus('failed');
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.load(), RETRY);
  }

  close() {
    clearTimeout(this.retry);
    const { win, view } = this;
    this.win = this.view = this.url = this.resizing = null;
    this.editing = false;
    if (win) {
      view.webContents.close();
      win.destroy();
    }
    this.setStatus('off');
  }

  // While moving it, the alerts are hidden and the frame is shown instead.
  setEditing(on) {
    if (!this.win || this.editing === on) return;
    this.saveResize();
    this.editing = on;
    const { language, accent } = this.config.data;
    this.win.loadFile(FRAME, { query: on ? { language, accent } : {} });
    this.view.setVisible(!on);
    this.win.setFocusable(on); // without focus, Windows does not deliver clicks
    this.win.setSkipTaskbar(true);
    this.win.setIgnoreMouseEvents(!on);
    this.win.showInactive();
    this.win.setAlwaysOnTop(true, 'screen-saver');
    this.win.moveTop();
    this.onChange();
  }

  owns(sender) { return Boolean(this.win) && sender === this.win.webContents; }

  resize({ phase, edge, dx, dy }) {
    if (!this.editing) return;
    if (phase === 'start') this.resizing = { edge, start: this.win.getBounds(), now: null };
    else if (phase === 'move' && this.resizing) {
      this.resizing.now = resizeBounds(this.resizing.start, this.resizing.edge, dx, dy, RANGES.alertsWidth, RANGES.alertsHeight);
      this.win.setBounds(this.resizing.now);
    } else if (phase === 'end') this.saveResize();
  }

  saveResize() {
    const b = this.resizing?.now;
    this.resizing = null;
    if (b) this.move(b);
  }

  move({ x, y, width, height }) {
    this.config.patch({ alertsX: x, alertsY: y, alertsWidth: width, alertsHeight: height });
    this.win?.setBounds(this.bounds());
    this.onChange();
  }

  place(typed) { this.move(placeBox(this.bounds(), typed, RANGES.alertsWidth, RANGES.alertsHeight)); }

  // part: position, size or all.
  reset(part) {
    const { x, y, width, height } = this.bounds();
    this.move({
      ...(part === 'size' ? { x, y } : { x: null, y: null }),
      ...(part === 'position' ? { width, height } : { width: DEFAULTS.alertsWidth, height: DEFAULTS.alertsHeight }),
    });
  }
}

module.exports = { AlertsWindow };
