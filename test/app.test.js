const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { Popchat } = require('../src/controller');
const { Emotes } = require('../src/emotes');
const { OverlayServer } = require('../src/server');
const { TwitchAuth, Events, REDEMPTION } = require('../src/twitch');
const { DEFAULTS, clean } = require('../src/config');
const { TokenStore } = require('../src/token-store');

const cfg = (extra) => ({ ...DEFAULTS, rewardId: 'r1', ...extra });
const msg = (extra) => ({ id: 'a', userId: '1', login: 'ana', text: 'hola', ...extra });
const tickAsync = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const json = (status, body) => ({ status, ok: status < 300, json: async () => body });

test('solo la recompensa elegida muestra el chat, y se oculta sola', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const c = new Popchat(() => cfg({ seconds: 60 }));
  assert.equal(c.redeem({ rewardId: 'otra', user: 'Ana' }), false);
  assert.equal(c.visible, false);
  c.redeem({ rewardId: 'r1', user: 'Ana' });
  t.mock.timers.tick(59_999);
  assert.equal(c.visible, true);
  t.mock.timers.tick(1);
  assert.equal(c.visible, false);
});

test('sin recompensa elegida no reacciona', () => {
  const c = new Popchat(() => cfg({ rewardId: '' }));
  assert.equal(c.redeem({ rewardId: '', user: 'Ana' }), false);
});

test('un segundo canje suma tiempo hasta el máximo, o reinicia', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const settings = cfg({ seconds: 60, maxSeconds: 100 });
  const c = new Popchat(() => settings);
  c.activate('Ana');
  t.mock.timers.tick(30_000);
  c.activate('Beto');
  assert.equal(c.until - Date.now(), 90_000);
  c.activate('Caro');
  assert.equal(c.until - Date.now(), 100_000);
  settings.repeat = 'restart';
  c.activate('Dani');
  assert.equal(c.until - Date.now(), 60_000);
  c.hide();
  assert.equal(c.visible, false);
});

test('filtros y borrado de moderación', () => {
  const c = new Popchat(() => cfg({ blockedWords: 'spoiler, año' }));
  assert.equal(c.addMessage(msg({ text: '!comando' })), false);
  assert.equal(c.addMessage(msg({ login: 'Nightbot' })), false);
  assert.equal(c.addMessage(msg({ text: 'Gran SPOILER!' })), false);
  assert.equal(c.addMessage(msg({ text: 'qué año' })), false);
  assert.equal(c.addMessage(msg({ text: 'sin spoilers' })), true);
  c.removeWhere((m) => m.userId === '1');
  assert.equal(c.messages.length, 0);
});

test('convierte emotes de Twitch y externos', () => {
  const e = new Emotes();
  e.map.set('KEKW', 'https://cdn.7tv.app/x');
  const m = e.fromEvent({
    message_id: '1', chatter_user_id: '2', chatter_user_login: 'ana', chatter_user_name: 'Ana', color: '',
    message: {
      text: '\u0001ACTION hola Kappa KEKW\u0001',
      fragments: [
        { type: 'text', text: '\u0001ACTION hola ' },
        { type: 'emote', text: 'Kappa', emote: { id: '25' } },
        { type: 'text', text: ' KEKW\u0001' },
      ],
    },
  });
  assert.equal(m.text, 'hola Kappa KEKW');
  assert.deepEqual(m.parts.map((p) => p.text), ['hola ', 'Kappa', ' ', 'KEKW']);
  assert.ok(m.parts[3].emote);
});

test('descarta ajustes inválidos', () => {
  assert.deepEqual(clean({ seconds: 'x', maxSeconds: 99999, accent: 'red', sound: 'mal', otro: 1 }), { maxSeconds: 7200 });
});

test('renueva la sesión una sola vez aunque haya llamadas simultáneas', async () => {
  let refreshes = 0;
  let saved = { access: 'viejo', refresh: 'r' };
  const auth = new TwitchAuth({
    getClientId: () => 'id',
    store: { load: () => saved, save: (t) => { saved = t; } },
    fetchFn: async (url, opts) => {
      if (url.includes('/token')) { refreshes++; return json(200, { access_token: 'nuevo', refresh_token: 'r2' }); }
      return opts.headers.Authorization === 'Bearer nuevo' ? json(200, { data: [] }) : json(401, {});
    },
  });
  const results = await Promise.all([auth.api('a'), auth.api('b'), auth.api('c')]);
  assert.deepEqual(results.map((r) => r.status), [200, 200, 200]);
  assert.equal(refreshes, 1);
  assert.deepEqual(saved, { access: 'nuevo', refresh: 'r2' });
});

function fakeTwitch(status = 202) {
  const sockets = [];
  const calls = [];
  class WS {
    constructor(url) { this.url = url; sockets.push(this); }
    close() { this.closed = true; }
    say(type, payload = {}, extra = {}) {
      this.onmessage({ data: JSON.stringify({ metadata: { message_type: type, message_id: 'm', ...extra }, payload }) });
    }
  }
  const auth = { api: async (_p, body) => { calls.push(body); return { status, body: {} }; } };
  const sub = new Events({ auth, userId: '7', WebSocketClass: WS });
  return { sub, sockets, calls };
}

test('Events: se suscribe, entrega canjes sin repetir y cambia de servidor', async () => {
  const { sub, sockets, calls } = fakeTwitch();
  const events = [];
  const statuses = [];
  sub.on('event', (type, e) => events.push([type, e.user_name]));
  sub.on('status', (s) => statuses.push(s));
  sub.start();
  sockets[0].say('session_welcome', { session: { id: 's1', keepalive_timeout_seconds: 10 } });
  await tickAsync();
  assert.equal(calls.length, 5);
  assert.deepEqual(statuses, ['connected']);
  const redeem = { subscription: { type: REDEMPTION }, event: { user_name: 'Ana' } };
  sockets[0].say('notification', redeem, { message_id: 'x' });
  sockets[0].say('notification', redeem, { message_id: 'x' });
  assert.deepEqual(events, [[REDEMPTION, 'Ana']]);
  sockets[0].say('session_reconnect', { session: { reconnect_url: 'wss://nuevo' } });
  assert.equal(sockets[1].url, 'wss://nuevo');
  assert.ok(!sockets[0].closed);
  sockets[1].say('session_welcome', { session: { id: 's1' } });
  assert.ok(sockets[0].closed);
  assert.equal(calls.length, 5);
  sub.stop();
});

test('Events: si se corta la conexión, vuelve a conectar', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { sub, sockets } = fakeTwitch();
  sub.start();
  sockets[0].say('session_welcome', { session: { id: 's1', keepalive_timeout_seconds: 10 } });
  await tickAsync();
  t.mock.timers.tick(15_000); // total silence
  t.mock.timers.tick(1_000);
  assert.equal(sockets.length, 2);
  sub.stop();
});

test('servidor: entrega el estado y rechaza otros dominios', async (t) => {
  const server = new OverlayServer({ port: 0, snapshot: () => ({ ok: 1 }) });
  await server.listen();
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.port}`;
  assert.equal((await fetch(`${base}/overlay`)).status, 200);
  assert.equal((await fetch(`${base}/../package.json`)).status, 404);
  const status = await new Promise((resolve) => require('node:http')
    .get(`${base}/overlay`, { headers: { Host: 'malo.com' } }, (r) => { r.resume(); resolve(r.statusCode); }));
  assert.equal(status, 403);
  const res = await fetch(`${base}/events`);
  const reader = res.body.getReader();
  const first = new TextDecoder().decode((await reader.read()).value);
  assert.match(first, /event: snapshot\ndata: {"ok":1,"build":"[0-9a-f]{12}"}/);
  assert.match(await (await fetch(`${base}/overlay`)).text(), /data-build="[0-9a-f]{12}"/);
  assert.equal(server.count('obs'), 1);
  await reader.cancel();
});

test('actualizaciones: avisa, y solo descarga cuando el usuario acepta', async () => {
  const { Updater } = require('../src/updater');
  const calls = [];
  let fail = false;
  const auto = Object.assign(new (require('node:events'))(), {
    checkForUpdates: async () => ({ isUpdateAvailable: true, updateInfo: { version: '9.0.0' } }),
    downloadUpdate: async () => { calls.push('download'); if (fail) throw new Error('red'); },
    quitAndInstall: () => calls.push('install'),
  });
  const u = new Updater({ autoUpdater: auto, onChange() {} });
  await u.install();
  assert.deepEqual(calls, []);
  await u.check();
  assert.equal(u.state.phase, 'available');
  assert.deepEqual(calls, []);
  fail = true;
  await u.install();
  assert.equal(u.state.phase, 'downloadFailed');
  fail = false;
  await u.install();
  assert.deepEqual(calls, ['download', 'download', 'install']);
});

test('actualizaciones: sin internet no molesta, salvo si el usuario preguntó', async () => {
  const { Updater } = require('../src/updater');
  const auto = Object.assign(new (require('node:events'))(), { checkForUpdates: async () => { throw new Error('red'); } });
  const u = new Updater({ autoUpdater: auto, onChange() {} });
  await u.check();
  assert.equal(u.state.phase, 'idle');
  await u.check(true);
  assert.equal(u.state.phase, 'checkFailed');
});

test('tamaño con el ratón: respeta los límites y no mueve el lado contrario', () => {
  const { resizeBounds } = require('../src/resize');
  const start = { x: 100, y: 100, width: 400, height: 500 };
  assert.deepEqual(resizeBounds(start, 'move', -30, 15), { x: 70, y: 115, width: 400, height: 500 });
  assert.deepEqual(resizeBounds(start, 'se', 50, -20), { x: 100, y: 100, width: 450, height: 480 });
  assert.deepEqual(resizeBounds(start, 'nw', 50, 20), { x: 150, y: 120, width: 350, height: 480 });
  assert.deepEqual(resizeBounds(start, 'w', 9999, 0), { x: 280, y: 100, width: 220, height: 500 });
  assert.deepEqual(resizeBounds(start, 'n', 5, 9999), { x: 100, y: 440, width: 400, height: 160 });
});

test('inicio de sesión: abre Twitch, valida la respuesta y guarda la sesión', async () => {
  const { createHash } = require('node:crypto');
  let saved = null;
  let sent;
  const auth = new TwitchAuth({
    getClientId: () => 'id',
    store: { load: () => null, save: (v) => { saved = v; } },
    fetchFn: async (_url, opts) => { sent = opts.body; return json(200, { access_token: 'a', refresh_token: 'r' }); },
  });
  let url;
  const done = auth.login('http://localhost:4747/auth', (u) => { url = new URL(u); });
  assert.equal(url.origin, 'https://id.twitch.tv');
  assert.equal(auth.finishLogin(new URLSearchParams({ state: 'falso', code: 'x' })), 'invalid');
  const reply = new URLSearchParams({ state: url.searchParams.get('state'), code: 'c' });
  assert.equal(auth.finishLogin(reply), 'ok');
  assert.equal(auth.finishLogin(reply), 'invalid');
  assert.equal(await done, true);
  assert.deepEqual(saved, { access: 'a', refresh: 'r' });
  const challenge = createHash('sha256').update(sent.get('code_verifier')).digest('base64url');
  assert.equal(challenge, url.searchParams.get('code_challenge'));

  const canceled = auth.login('http://localhost:4747/auth', () => {});
  auth.cancelLogin();
  assert.equal(await canceled, false);
  const denied = auth.login('http://localhost:4747/auth', (u) => { url = new URL(u); });
  assert.equal(auth.finishLogin(new URLSearchParams({ state: url.searchParams.get('state'), error: 'access_denied' })), 'denied');
  await assert.rejects(denied, /No se autorizó/);
});

test('ajustes: muchos cambios seguidos se guardan una vez, y siempre al cerrar', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { Config } = require('../src/config');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'popchat-'));
  const file = path.join(dir, 'ajustes.json');
  const config = new Config(file);
  for (let i = 0; i <= 50; i++) config.patch({ volume: i });
  assert.equal(config.data.volume, 50);
  assert.equal(fs.existsSync(file), false);
  config.save();
  assert.equal(new Config(file).data.volume, 50);
  fs.rmSync(dir, { recursive: true });
});

test('emotes: desactivarlos durante la carga no los vuelve a activar', async () => {
  const emotes = new Emotes(async () => json(200, [{ code: 'KEKW', id: '1' }]));
  const loading = emotes.load('1');
  emotes.clear();
  await loading;
  assert.equal(emotes.map.size, 0);
  await emotes.load('1');
  assert.equal(emotes.map.has('KEKW'), true);
});

test('desconectar: anula el acceso en Twitch, aunque haya vencido', async () => {
  const run = async (answers) => {
    const calls = [];
    let saved = { access: 'viejo', refresh: 'r' };
    const auth = new TwitchAuth({
      getClientId: () => 'id',
      store: { load: () => saved, save: (v) => { saved = v; } },
      fetchFn: async (url, opts) => {
        calls.push(`${url.split('/').pop()}:${opts.body.get('token') || opts.body.get('refresh_token')}`);
        return answers.shift();
      },
    });
    const result = auth.logout();
    assert.equal(saved, null); // forgotten right away, without waiting for Twitch
    await result;
    return calls;
  };
  assert.deepEqual(await run([json(200, {})]), ['revoke:viejo']);
  assert.deepEqual(
    await run([json(400, {}), json(200, { access_token: 'nuevo' }), json(200, {})]),
    ['revoke:viejo', 'token:r', 'revoke:nuevo'],
  );
  assert.deepEqual(await run([json(400, {}), json(400, {})]), ['revoke:viejo', 'token:r']);
  await assert.rejects(run([json(503, {})]), /503/);
});

test('GIF: apagados de inicio y solo se aceptan los de Giphy', () => {
  const event = (url) => ({
    message_id: '1', chatter_user_id: '2', chatter_user_login: 'a', chatter_user_name: 'A', color: '',
    message: { text: 'mira gato', fragments: [{ type: 'text', text: 'mira ' }, { type: 'gif', text: 'gato', gif: { gif_id: 'x', url } }] },
  });
  const last = (url) => new Emotes().fromEvent(event(url)).parts.at(-1);
  const ok = 'https://media4.giphy.com/media/x/giphy.gif?cid=1';
  assert.deepEqual(last(ok), { gif: ok, text: 'gato' });
  for (const bad of ['http://media4.giphy.com/x.gif', 'https://giphy.com.malo.com/x.gif', 'https://malo.com/giphy.com/x.gif', undefined]) {
    assert.deepEqual(last(bad), { text: 'gato' });
  }
  assert.equal(DEFAULTS.showGifs, false);
});

test('sesión: guarda en orden, vale la última y avisa si falla', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'popchat-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const delays = [30, 1, 1, 1];
  const errors = [];
  let broken = false;
  const safeStorage = {
    encryptStringAsync: async (s) => {
      await new Promise((r) => setTimeout(r, delays.shift()));
      if (broken) throw new Error('x');
      return Buffer.from(s).reverse();
    },
    decryptStringAsync: async (b) => ({ result: Buffer.from(b).reverse().toString(), shouldReEncrypt: false }),
  };
  const store = new TokenStore({ file: path.join(dir, 's.bin'), safeStorage, onError: (e) => errors.push(e) });
  assert.equal(await store.load(), null);
  store.save({ access: '1' }); // the first takes longer, but must not overwrite the second
  const last = store.save({ access: '2' });
  assert.equal(store.busy, true);
  await last;
  assert.equal(store.busy, false);
  assert.deepEqual(await store.load(), { access: '2' });
  broken = true;
  await store.save({ access: '3' });
  assert.equal(errors.length, 1);
  assert.deepEqual(await store.load(), { access: '2' }); // a failure does not damage what was saved
  await store.save(null);
  assert.equal(await store.load(), null);
});

test('todos los textos tienen versión en inglés', () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const used = (text) => [...text.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]);
  const { EN } = require('../src/lang');
  const main = ['main', 'alerts', 'twitch', 'obs-script', 'server'].map((f) => read(`src/${f}.js`)).join('\n');
  const extra = [...main.matchAll(/^ {2}(?:ok|denied|invalid): \['(.+)', '(.+)'\],$/gm)].flatMap((m) => [m[1], m[2]]);
  const demo = [...main.matchAll(/^ {2}\['.+', '#\w+', '(.+)'\],$/gm)].map((m) => m[1]);
  assert.equal(extra.length, 6);
  assert.equal(demo.length, 5);
  for (const text of [...used(main), ...extra, ...demo]) assert.ok(EN[text], `src: ${text}`);

  const source = read('panel/lang.js');
  const PANEL = new Function(`${source.slice(0, source.indexOf('let language'))}return EN;`)();
  const html = read('panel/panel.html').replace(/[^]*<body>/, '').replace(/<!--[^]*?-->/g, '').replace(/&gt;/g, '>');
  const same = ['+', '.', 'Español', 'English', 'Idioma / Language', 'http://localhost:4747/auth'];
  const texts = html.replaceAll('Herramientas > Scripts', 'Herramientas @ Scripts').split(/<[^>]+>/)
    .map((s) => s.trim().replace('@', '>')).filter((s) => s && !same.includes(s));
  const status = [...read('panel/panel.js').matchAll(/^ {2}\w+: '(.+)',$/gm)].map((m) => m[1]);
  assert.equal(status.length, 9);
  for (const text of [...used(read('panel/panel.js')), ...status, ...texts]) assert.ok(PANEL[text], `panel: ${text}`);
  for (const [es, en] of [...Object.entries(EN), ...Object.entries(PANEL)]) {
    assert.deepEqual(en.match(/\{\d\}/g), es.match(/\{\d\}/g), es);
  }
});

test('las páginas de autorización salen en el idioma elegido', async (t) => {
  const { setLanguage } = require('../src/lang');
  const server = new OverlayServer({ port: 0, snapshot: () => ({}), onClients: () => {}, onAuth: () => 'denied' });
  await server.listen();
  t.after(() => { setLanguage('es'); server.close(); });
  const page = async () => (await fetch(`http://127.0.0.1:${server.port}/auth`)).text();
  assert.match(await page(), /lang="es"[^]*No se autorizó el programa/);
  setLanguage('en');
  assert.match(await page(), /lang="en"[^]*The program was not authorized/);
});

test('un canal sin puntos recibe el error marcado, para poder ocultarlo', async () => {
  const auth = new TwitchAuth({
    getClientId: () => 'c', store: { load: () => ({ access: 'a', refresh: 'r' }), save: () => {} },
    fetchFn: async () => json(403, { message: 'not a partner or affiliate' }),
  });
  await assert.rejects(auth.rewards('7'), { noPoints: true });

  const problems = [];
  class WS { close() {} }
  const answer = async (_path, body) => ({ status: body.type === REDEMPTION ? 403 : 202, body: {} });
  const sub = new Events({ auth: { api: answer }, userId: '7', WebSocketClass: WS });
  sub.on('problem', (text, noPoints) => problems.push(noPoints));
  sub.on('status', (status) => problems.push(status));
  sub.ws = new WS();
  await sub.subscribe(sub.ws, 's');
  assert.deepEqual(problems, [true, 'connected']);
});

test('el enlace de las alertas se completa y se rechaza si no es seguro', () => {
  const { alertsLink } = require('../src/config');
  assert.equal(alertsLink(' https://streamlabs.com/alert-box/v3/ABC '), 'https://streamlabs.com/alert-box/v3/ABC');
  assert.equal(alertsLink('streamlabs.com/alert-box/v3/ABC'), 'https://streamlabs.com/alert-box/v3/ABC');
  assert.equal(alertsLink('http://127.0.0.1:9000/alertas'), 'http://127.0.0.1:9000/alertas');
  for (const bad of ['', 'hola', 'http://streamlabs.com/x', 'file:///C:/x.html', 'javascript:alert(1)']) assert.equal(alertsLink(bad), '', bad);
  assert.deepEqual(clean({ alertsUrl: 'file:///C:/x' }), {});
  assert.deepEqual(clean({ alertsUrl: '' }), { alertsUrl: '' });
});

test('la alerta siempre tiene sitio de sobra, sea cual sea la ventana', () => {
  const { alertsZoom } = require('../src/resize');
  assert.equal(alertsZoom(800, 600), 1);
  for (const [w, h] of [[200, 150], [910, 274], [300, 900], [1600, 1200], [3840, 2160]]) {
    const zoom = alertsZoom(w, h);
    assert.ok(w / zoom >= 799.9 && h / zoom >= 599.9, `${w} x ${h}`);
  }
});
