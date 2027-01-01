const path = require('node:path');
const fs = require('node:fs');
const {
  app, BrowserWindow, ipcMain, safeStorage, shell, globalShortcut, dialog, screen, clipboard,
  Tray, Menu,
} = require('electron');
const { CLIENT_ID } = require('./app-info');
const { AlertsWindow } = require('./alerts');
const { Config, DEFAULTS, RANGES, alertsLink } = require('./config');
const { Popchat } = require('./controller');
const { Emotes } = require('./emotes');
const { OverlayServer } = require('./server');
const { isOnScreen, boxOf, placeBox } = require('./place');
const { resizeBounds } = require('./resize');
const { obsScript } = require('./obs-script');
const { TokenStore } = require('./token-store');
const { Updater } = require('./updater');
const { t, setLanguage } = require('./lang');
const { TwitchAuth, Events, REDEMPTION } = require('./twitch');

// When installed, data goes to the user's folder. From source, to "datos".
const DATA = process.env.POPCHAT_DATOS || (app.isPackaged
  ? path.join(app.getPath('appData'), 'PopChat Overlay')
  : path.join(__dirname, '..', 'datos'));
const PORT = Number(process.env.POPCHAT_PUERTO) || 4747;
fs.mkdirSync(DATA, { recursive: true });
app.setPath('userData', DATA);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const tokenFile = path.join(DATA, 'sesion.bin');
// Kept with the data, not next to the program, because every update replaces that folder.
const obsScriptFile = () => path.join(DATA, t('Abrir PopChat con OBS.lua'));
// Written by the installer with the language chosen there.
const INSTALLER_LANGUAGE = path.join(DATA, 'language.txt');
const tokenStore = new TokenStore({
  file: tokenFile,
  safeStorage,
  onError() {
    ui.problem = t('No se pudo guardar la sesión de Twitch. Puede que tengas que volver a conectar la próxima vez.');
    refreshPanel();
  },
});

let config, controller, emotes, server, auth, live, panel, game, alerts, tray;
let updater = null; // only exists in the installed version
let quitting = false;
let editing = false;
let pinnedHidden = false; // the user has hidden the pinned chat for now
let demoTimer = null;
let hideTimer = null;
let validateTimer = null;
let retryTimer = null;
let session = 0; // changes on connect or disconnect; discards stale responses
const ui = { status: 'out', login: '', problem: '', rewards: [], keyError: '', alertsError: '' };

const clientId = () => CLIENT_ID || config.data.clientId;
const isPinned = () => config.data.alwaysInGame && !pinnedHidden;

const panelState = () => ({
  ...ui,
  config: config.data,
  chat: controller.state(),
  version: app.getVersion(),
  update: updater?.state ?? null,
  builtInId: Boolean(CLIENT_ID),
  startsWithWindows: startsWithWindows(),
  obsScript: { name: path.basename(obsScriptFile()), folder: DATA, ready: fs.existsSync(obsScriptFile()) },
  editing,
  alerts: alerts.state(),
  boxes: { game: boxOf(gameBounds()), alerts: boxOf(alerts.bounds()) },
  pinned: isPinned(),
  pinnedHidden,
  obs: server.count('obs'),
  obsAlerts: server.count('alerts'),
  url: `http://127.0.0.1:${server.port}/overlay`,
  alertsUrl: `http://127.0.0.1:${server.port}/alerts`,
});
function refreshPanel() {
  updateTray();
  if (panel && !panel.isDestroyed()) panel.webContents.send('state', panelState());
}

// ---------- Window over the game ----------

function gameBounds() {
  const { gameX, gameY, gameWidth: width, gameHeight: height } = config.data;
  const bounds = { x: gameX, y: gameY, width, height };
  if (isOnScreen(bounds)) return bounds;
  const a = screen.getPrimaryDisplay().workArea;
  return { ...bounds, x: a.x + a.width - width - 24, y: a.y + Math.max(0, Math.round((a.height - height) / 2)) };
}

// Chat position within the monitor, as proportions, to mirror it on the OBS canvas.
function layout() {
  if (!game || game.isDestroyed()) return null;
  const b = game.getBounds();
  const d = screen.getDisplayMatching(b).bounds;
  return {
    x: (b.x - d.x) / d.width,
    y: (b.y - d.y) / d.height,
    width: b.width / d.width,
    height: b.height / d.height,
    screenWidth: d.width,
  };
}
const sendLayout = () => server.send('layout', layout());

function createGameWindow() {
  game = new BrowserWindow({
    ...gameBounds(),
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    title: 'PopChat Overlay sobre el juego',
    webPreferences: { backgroundThrottling: false, preload: path.join(__dirname, 'overlay-preload.js') },
  });
  game.setAlwaysOnTop(true, 'screen-saver');
  game.setIgnoreMouseEvents(true);
  game.setContentProtection(config.data.hideFromCapture);
  game.loadURL(`http://127.0.0.1:${server.port}/overlay?mode=game`);
  game.webContents.once('did-finish-load', updateGameWindow); // shows the pinned chat on startup
  game.on('close', (event) => { // Alt+F4 while moving: just stop moving it
    if (quitting) return;
    event.preventDefault();
    setEditing(false);
    refreshPanel();
  });
  game.on('move', sendLayout);
  game.on('resize', sendLayout);
  sendLayout();
}

// Move or resize with the mouse. The page sends the distance moved since the press.
let resizing = null;
ipcMain.on('resize', (event, { phase, edge, dx, dy }) => {
  if (!/^(move|[ns]?[ew]?)$/.test(edge) || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
  if (alerts?.owns(event.sender)) return alerts.resize({ phase, edge, dx, dy });
  if (event.sender !== game?.webContents || !editing) return;
  if (phase === 'start') {
    resizing = { edge, start: game.getBounds(), now: null };
  } else if (phase === 'move' && resizing) {
    resizing.now = resizeBounds(resizing.start, resizing.edge, dx, dy);
    game.setBounds(resizing.now);
  } else if (phase === 'end') saveResize();
});

ipcMain.on('alerts-volume', (event) => { event.returnValue = alerts?.showsPage(event.sender) ? alerts.volume() : 1; });

function saveResize() {
  const bounds = resizing?.now;
  resizing = null;
  if (!bounds) return;
  config.patch({ gameX: bounds.x, gameY: bounds.y, gameWidth: bounds.width, gameHeight: bounds.height });
  refreshPanel();
}

function updatePinned() {
  server.send('pinned', isPinned());
  updateGameWindow();
  refreshPanel();
}

// Hides everything. If the pinned chat was already hidden and nothing is redeemed, shows it again.
function toggleHidden() {
  if (config.data.alwaysInGame) {
    pinnedHidden = controller.visible || !pinnedHidden;
    updatePinned();
  }
  controller.hide();
}

function updateGameWindow() {
  if (game.isDestroyed()) return;
  clearTimeout(hideTimer);
  if (editing || (config.data.showInGame && (isPinned() || controller.visible))) {
    game.showInactive();
    game.setAlwaysOnTop(true, 'screen-saver');
    game.moveTop();
  } else {
    hideTimer = setTimeout(() => { if (!game.isDestroyed()) game.hide(); }, 500); // let the animation finish
  }
}

function setEditing(on) {
  saveResize();
  editing = on;
  game.setFocusable(on); // without focus, Windows does not deliver clicks; while playing, it must not steal focus from the game
  game.setSkipTaskbar(true);
  game.setIgnoreMouseEvents(!on);
  server.send('edit', on);
  updateGameWindow();
}

// What the chat page receives. The alerts link is private: see pageAlerts.
function pageConfig() {
  const { alertsUrl, ...rest } = config.data;
  return rest;
}

// Link for the alerts page of OBS, or '' if they are not shown there.
const pageAlerts = () => (config.data.alertsInObs ? config.data.alertsUrl : '');
const sendAlerts = () => server.sendAlerts('alerts', pageAlerts());

// ---------- Twitch ----------

function stopLive() {
  session++;
  clearInterval(validateTimer);
  clearTimeout(retryTimer);
  live?.stop();
  live = null;
}

function signedOut(problem = '') {
  stopLive();
  controller.removeWhere(() => true);
  Object.assign(ui, { status: 'out', login: '', rewards: [], problem });
  refreshPanel();
}

// Channels without channel points can still use the pinned chat, so they only get the notice if it matters.
async function loadRewards(userId, manual = false) {
  try { ui.rewards = await auth.rewards(userId); } catch (e) {
    if (!e.noPoints || manual || config.data.rewardId) ui.problem = e.message;
  }
  refreshPanel();
}

function loadEmotes(userId) {
  if (config.data.thirdPartyEmotes) emotes.load(userId);
  else emotes.clear();
}

let userId = '';
async function connect() {
  stopLive();
  const mine = session;
  Object.assign(ui, { status: 'connecting', problem: '' });
  refreshPanel();
  try {
    const user = await auth.validate();
    if (mine !== session) return;
    userId = user.id;
    ui.login = user.login;
  } catch (e) {
    if (mine !== session || !auth.token) return;
    ui.problem = t('No hay conexión con Twitch. Reintentando…');
    refreshPanel();
    retryTimer = setTimeout(connect, 10000);
    return;
  }
  loadRewards(userId);
  loadEmotes(userId);
  validateTimer = setInterval(() => auth.validate().catch(() => {}), 3600_000);
  live = new Events({ auth, userId });
  live.on('status', (status) => { ui.status = status; refreshPanel(); });
  live.on('problem', (problem, noPoints) => {
    if (noPoints && !config.data.rewardId) return;
    ui.problem = problem;
    refreshPanel();
  });
  live.on('event', onTwitchEvent);
  live.start();
}

function onTwitchEvent(type, event) {
  if (type === REDEMPTION) {
    controller.redeem({ rewardId: event.reward.id, user: event.user_name });
  } else if (type === 'channel.chat.message') {
    controller.addMessage(emotes.fromEvent(event));
  } else if (type === 'channel.chat.message_delete') {
    controller.removeWhere((m) => m.id === event.message_id);
  } else if (type === 'channel.chat.clear_user_messages') {
    controller.removeWhere((m) => m.userId === event.target_user_id);
  } else if (type === 'channel.chat.clear') {
    controller.removeWhere(() => true);
  }
}

// ---------- Demo ----------

const DEMO = [
  ['Luna_plays', '#1e90ff', 'holaaa, ya se ve el chat'],
  ['Teo', '#8a2be2', 'cuidado atrás'],
  ['ramen_nocturno', '#00c78c', 'esa jugada estuvo buenísima'],
  ['Kiwi22', '#ff6b4a', '¿cuánto dura el chat en pantalla?'],
  ['Luna_plays', '#1e90ff', 'jajajaja no puede ser, otra vez en el mismo lugar'],
];

function runDemo() {
  clearInterval(demoTimer);
  controller.removeWhere((m) => m.demo);
  let i = 0;
  const next = () => {
    if (i >= DEMO.length) return clearInterval(demoTimer);
    const [name, color, text] = DEMO[i++];
    controller.addMessage({
      id: `demo-${Date.now()}-${i}`, demo: true, userId: '', login: name.toLowerCase(), name, color, text: t(text), parts: [{ text: t(text) }],
    });
  };
  controller.activate(t('Prueba'));
  next();
  demoTimer = setInterval(next, 900);
}

// ---------- Panel ----------

function registerPanicKey() {
  globalShortcut.unregisterAll();
  ui.keyError = '';
  const key = config.data.panicKey;
  if (!key) return;
  let ok = false;
  try { ok = globalShortcut.register(key, toggleHidden); } catch { /* invalid key */ }
  if (!ok) ui.keyError = t('Ese atajo no es válido o lo usa otro programa.');
}

const actions = {
  state: () => {},
  async login() {
    if (!clientId()) throw new Error(t('Primero pega el Client ID.'));
    stopLive();
    Object.assign(ui, { status: 'login', problem: '' });
    refreshPanel();
    auth.login(`http://localhost:${server.port}/auth`, (url) => shell.openExternal(url))
      .then((ok) => ok && connect(), (e) => signedOut(e.message));
  },
  async logout() {
    const done = auth.logout();
    signedOut();
    try { await done; } catch {
      ui.problem = t('Se cerró la sesión en esta PC, pero no se pudo avisar a Twitch. Quita PopChat Overlay en Twitch, en Configuración > Conexiones.');
    }
  },
  startWithWindows(on) {
    app.setLoginItemSettings({ ...LOGIN_ITEM, openAtLogin: Boolean(on) });
  },
  rewards: () => auth.token && userId && loadRewards(userId, true),
  test: runDemo,
  playSound: () => server.send('chime', true),
  checkUpdate: () => updater?.check(true),
  installUpdate: () => { updater?.install(); },
  hide: toggleHidden,
  edit: (on) => setEditing(Boolean(on)),
  // Creates the script and copies its path, ready to paste into OBS.
  obsScript() {
    fs.writeFileSync(obsScriptFile(), obsScript(LOGIN_ITEM.path, LOGIN_ITEM.args));
    clipboard.writeText(obsScriptFile());
  },
  showObsScript: () => shell.showItemInFolder(obsScriptFile()),
  copyUrl: () => clipboard.writeText(panelState().url),
  console: () => shell.openExternal('https://dev.twitch.tv/console/apps/create'),
  resetPosition() {
    config.patch({ gameX: null, gameY: null });
    game.setBounds(gameBounds());
  },
  alertsLink(text) {
    const link = alertsLink(text);
    ui.alertsError = text.trim() && !link ? t('Ese enlace no es válido. Cópialo entero; empieza por https://') : '';
    if (ui.alertsError) return;
    const first = link && !config.data.alertsUrl;
    config.patch({ alertsUrl: text.trim() && link, ...(first && { alertsOn: true }) });
    alerts.sync();
    sendAlerts();
  },
  alertsEdit: (on) => alerts.setEditing(Boolean(on)),
  // Position or size typed in pixels, for the chat or the alerts.
  place({ target, ...typed }) {
    if (target === 'alerts') return alerts.place(typed);
    const b = placeBox(gameBounds(), typed, RANGES.gameWidth, RANGES.gameHeight);
    config.patch({ gameX: b.x, gameY: b.y, gameWidth: b.width, gameHeight: b.height });
    game.setBounds(b);
  },
  alertsReset: (part) => alerts.reset(part),
  // Real alerts can only be sent from the user's account on that site.
  alertsSite() {
    const { origin, hostname } = new URL(config.data.alertsUrl);
    shell.openExternal({ 'streamlabs.com': 'https://streamlabs.com/dashboard#/alertbox', 'streamelements.com': 'https://streamelements.com/dashboard' }[hostname] || origin);
  },
  copyAlertsUrl: () => clipboard.writeText(panelState().alertsUrl),
  alertsReload() { alerts.reload(); server.sendAlerts('alertsReload', true); },
  resetAll() { actions.resetSize(); actions.resetPosition(); },
  resetSize: () => actions.config({ gameWidth: DEFAULTS.gameWidth, gameHeight: DEFAULTS.gameHeight }),
  config(changes) {
    const before = { ...config.data };
    const now = config.patch(changes);
    const changed = (key) => before[key] !== now[key];
    server.send('config', pageConfig());
    if (changed('gameWidth') || changed('gameHeight')) game.setBounds(gameBounds());
    if (changed('hideFromCapture')) game.setContentProtection(now.hideFromCapture);
    if (['alertsOn', 'alertsSound', 'alertsVolume', 'alertsHideFromCapture'].some(changed)) alerts.sync();
    if (changed('alertsInObs')) sendAlerts();
    if (changed('showInGame') || changed('alwaysInGame')) {
      pinnedHidden = false;
      updatePinned();
    }
    if (changed('language')) setLanguage(now.language);
    if (changed('panicKey') || changed('language')) registerPanicKey();
    if (changed('language')) updateTray();
    if (changed('thirdPartyEmotes') && userId) loadEmotes(userId);
    if (['hideCommands', 'ignoredUsers', 'blockedWords'].some(changed)) {
      controller.removeWhere((m) => !controller.isAllowed(m));
    }
  },
};

ipcMain.handle('panel', async (event, action, value) => {
  if (event.sender !== panel?.webContents || !Object.hasOwn(actions, action)) return null;
  try { await actions[action](value); } catch (e) { ui.problem = e.message; }
  return panelState();
});

// ---------- Background ----------

const BACKGROUND = '--segundo-plano';
const LOGIN_ITEM = {
  name: 'PopChat Overlay',
  path: process.execPath,
  args: app.isPackaged ? [BACKGROUND] : [app.getAppPath(), BACKGROUND],
};
const startsWithWindows = () => app.getLoginItemSettings(LOGIN_ITEM).launchItems
  .some((item) => item.name === LOGIN_ITEM.name && item.enabled);

let trayState = '';
function updateTray() {
  if (!tray) return;
  const shown = controller.visible || isPinned();
  const canToggle = shown || pinnedHidden;
  const text = `PopChat Overlay: ${ui.status === 'connected' ? t('conectado a Twitch') : t('sin conexión con Twitch')}`;
  if (trayState === (trayState = `${text}|${shown}|${canToggle}`)) return;
  tray.setToolTip(text);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: t('Abrir PopChat Overlay'), click: openPanel },
    { label: shown || !canToggle ? t('Ocultar chat') : t('Mostrar chat'), enabled: canToggle, click: toggleHidden },
    { label: t('Probar'), click: runDemo },
    { type: 'separator' },
    { label: t('Salir'), click: () => app.quit() },
  ]));
}

function createTray() {
  tray = new Tray(path.join(__dirname, 'tray.png'));
  tray.on('click', openPanel);
  updateTray();
}

function openPanel() {
  if (!panel) return createPanel();
  if (panel.isMinimized()) panel.restore();
  panel.show();
  panel.focus();
}

// The panel is really closed to free memory; the chat keeps working.
function panelClosed() {
  panel = null;
  if (quitting) return;
  if (!config.data.keepRunning) return app.quit();
  if (editing) setEditing(false);
  alerts.setEditing(false);
  if (config.data.trayNotice) return;
  config.patch({ trayNotice: true });
  tray.displayBalloon({
    title: t('PopChat Overlay sigue abierto'),
    content: t('El chat seguirá funcionando. Para abrirlo o salir, usa el icono junto al reloj.'),
  });
}

function createPanel() {
  const { workAreaSize: area } = screen.getPrimaryDisplay();
  panel = new BrowserWindow({
    width: Math.min(config.data.panelWidth, area.width),
    height: Math.min(config.data.panelHeight, area.height),
    minWidth: 360,
    minHeight: 360,
    backgroundColor: '#15171c',
    autoHideMenuBar: true,
    title: 'PopChat Overlay',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  panel.removeMenu();
  if (config.data.panelMaximized) panel.maximize();
  panel.on('close', () => {
    const { width, height } = panel.getNormalBounds();
    config.patch({ panelWidth: width, panelHeight: height, panelMaximized: panel.isMaximized() });
  });
  panel.loadFile(path.join(__dirname, '..', 'panel', 'panel.html'));
  panel.on('closed', panelClosed);
}

// The language chosen in the installer wins; otherwise the saved one, or the one Windows uses.
function pickLanguage() {
  let chosen = '';
  try {
    chosen = fs.readFileSync(INSTALLER_LANGUAGE, 'utf8').trim();
    fs.rmSync(INSTALLER_LANGUAGE);
  } catch { /* not just installed */ }
  if (chosen) config.patch({ language: chosen });
  if (!config.data.language) config.patch({ language: app.getLocale().startsWith('es') ? 'es' : 'en' });
  setLanguage(config.data.language);
}

async function start() {
  config = new Config(path.join(DATA, 'ajustes.json'));
  pickLanguage();
  controller = new Popchat(() => config.data);
  emotes = new Emotes();
  const saved = await tokenStore.load();
  auth = new TwitchAuth({ getClientId: clientId, store: { load: () => saved, save: (token) => tokenStore.save(token) } });
  auth.on('signedout', () => signedOut(t('La sesión de Twitch venció. Vuelve a conectar tu cuenta.')));
  alerts = new AlertsWindow({ config, isQuitting: () => quitting, onChange: refreshPanel });
  server = new OverlayServer({
    port: PORT,
    snapshot: (mode) => (mode === 'alerts' ? { alerts: pageAlerts() } : { config: pageConfig(), state: controller.state(), messages: controller.messages, edit: editing, pinned: isPinned(), layout: layout() }),
    onClients: refreshPanel,
    onAuth: (params) => auth.finishLogin(params),
  });
  controller.on('state', (state) => {
    server.send('state', state);
    if (!state.visible) {
      clearInterval(demoTimer);
      setTimeout(() => { if (!controller.visible) controller.removeWhere((m) => m.demo); }, 500);
    }
    updateGameWindow();
    refreshPanel();
  });
  controller.on('message', (m) => server.send('message', m));
  controller.on('remove', (ids) => server.send('remove', ids));
  try {
    await server.listen();
  } catch (e) {
    dialog.showErrorBox('PopChat Overlay', e.code === 'EADDRINUSE'
      ? t('Otro programa está usando el puerto {0}. Ciérralo y vuelve a abrir PopChat Overlay.', PORT) : e.message);
    return app.quit();
  }
  createGameWindow();
  createTray();
  if (!process.argv.includes(BACKGROUND)) createPanel();
  registerPanicKey();
  alerts.sync();
  if (auth.token) connect();
  if (app.isPackaged) {
    updater = new Updater({ autoUpdater: require('electron-updater').autoUpdater, onChange: refreshPanel });
    updater.start();
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => {
    if (tray && !argv.includes(BACKGROUND)) openPanel(); // OBS or Windows must not open the panel
  });
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', (event) => {
    if (tokenStore.busy) { // finish saving the session before quitting
      event.preventDefault();
      return tokenStore.queue.then(() => app.quit());
    }
    config?.save();
    globalShortcut.unregisterAll();
    live?.stop();
    server?.close();
    tray?.destroy();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start);
}
