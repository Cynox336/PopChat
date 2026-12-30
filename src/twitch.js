const { EventEmitter } = require('node:events');
const { createHash, randomBytes } = require('node:crypto');
const { t } = require('./lang');

const SCOPES = 'user:read:chat channel:read:redemptions';
const REDEMPTION = 'channel.channel_points_custom_reward_redemption.add';
const CHAT_TYPES = [
  'channel.chat.message',
  'channel.chat.message_delete',
  'channel.chat.clear_user_messages',
  'channel.chat.clear',
];
const WS_URL = 'wss://eventsub.wss.twitch.tv/ws';
const LOGIN_TIME = 10 * 60_000;

class Loginerror extends Error {}

// Browser sign-in (no password or client secret) and API calls.
class TwitchAuth extends EventEmitter {
  constructor({ getClientId, store, fetchFn = fetch }) {
    super();
    this.getClientId = getClientId;
    this.store = store;
    this.fetch = fetchFn;
    this.token = store.load();
    this.refreshing = null;
    this.loginRun = 0;
    this.pending = null;
  }

  async post(url, params) {
    const res = await this.fetch(url, {
      method: 'POST',
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(15000),
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }

  setToken(token) {
    this.token = token;
    this.store.save(token);
  }

  // Opens Twitch in the browser and waits for it to return to redirectUri (PKCE flow, no client secret).
  // Returns false if it was cancelled.
  async login(redirectUri, openUrl) {
    this.cancelLogin();
    const verifier = randomBytes(48).toString('base64url');
    const state = randomBytes(24).toString('base64url');
    const answer = new Promise((resolve) => { this.pending = { state, resolve }; });
    const timer = setTimeout(() => this.cancelLogin({ expired: true }), LOGIN_TIME);
    openUrl(`https://id.twitch.tv/oauth2/authorize?${new URLSearchParams({
      client_id: this.getClientId(),
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: SCOPES,
      state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      force_verify: 'true', // lets the user pick another account
    })}`);
    const { code, error, expired } = await answer;
    clearTimeout(timer);
    if (expired) throw new Error(t('Se acabó el tiempo para autorizar. Vuelve a pulsar Conectar.'));
    if (error) throw new Error(t('No se autorizó el programa en Twitch.'));
    if (!code) return false;
    const run = this.loginRun;
    const res = await this.post('https://id.twitch.tv/oauth2/token', {
      client_id: this.getClientId(),
      code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    });
    if (run !== this.loginRun) return false;
    if (res.status !== 200) throw new Error(t('Twitch rechazó el inicio de sesión ({0}).', res.body.message || res.status));
    this.setToken({ access: res.body.access_token, refresh: res.body.refresh_token });
    return true;
  }

  // Browser response. Only valid if it carries the state of the sign-in in progress.
  finishLogin(params) {
    if (!this.pending || params.get('state') !== this.pending.state) return 'invalid';
    const { resolve } = this.pending;
    this.pending = null;
    const code = params.get('code');
    resolve(code ? { code } : { error: true });
    return code ? 'ok' : 'denied';
  }

  cancelLogin(result = {}) {
    this.loginRun++;
    this.pending?.resolve(result);
    this.pending = null;
  }

  // Forgets the session on this PC, then revokes access on Twitch. Fails if there is no connection.
  async logout() {
    this.cancelLogin();
    const token = this.token;
    this.setToken(null);
    if (!token) return;
    const client_id = this.getClientId();
    const revoke = (access) => this.post('https://id.twitch.tv/oauth2/revoke', { client_id, token: access });
    let res = await revoke(token.access);
    if (res.status === 400) {
      // Access lasts 4 hours: if it has expired, renew it so it can be revoked.
      const fresh = await this.post('https://id.twitch.tv/oauth2/token', {
        client_id, grant_type: 'refresh_token', refresh_token: token.refresh,
      });
      if (fresh.status === 400 || fresh.status === 401) return; // Twitch had already revoked it
      if (fresh.status === 200) res = await revoke(fresh.body.access_token);
    }
    if (res.status !== 200) throw new Error(t('Twitch respondió {0}', res.status));
  }

  // The refresh token is single-use, so two refreshes never run at once.
  refresh() {
    this.refreshing ??= (async () => {
      const old = this.token;
      if (!old) throw new Loginerror();
      const res = await this.post('https://id.twitch.tv/oauth2/token', {
        client_id: this.getClientId(),
        grant_type: 'refresh_token',
        refresh_token: old.refresh,
      });
      if (this.token !== old) throw new Loginerror();
      if (res.status === 200) {
        this.setToken({ access: res.body.access_token, refresh: res.body.refresh_token || old.refresh });
        return;
      }
      if (res.status === 400 || res.status === 401) {
        this.setToken(null);
        this.emit('signedout');
        throw new Loginerror(t('La sesión de Twitch venció. Vuelve a conectar tu cuenta.'));
      }
      throw new Error(t('Twitch respondió {0}', res.status));
    })().finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  async authed(send) {
    for (let attempt = 0; ; attempt++) {
      if (!this.token) throw new Loginerror();
      const used = this.token;
      const res = await send(used.access);
      if (res.status !== 401 || attempt) return res;
      if (this.token === used) await this.refresh();
    }
  }

  // Twitch requires validating the token on startup and every hour.
  async validate() {
    const res = await this.authed((access) => this.fetch('https://id.twitch.tv/oauth2/validate', {
      headers: { Authorization: `OAuth ${access}` }, signal: AbortSignal.timeout(15000),
    }));
    if (!res.ok) throw new Error(t('Twitch respondió {0}', res.status));
    const body = await res.json();
    return { id: body.user_id, login: body.login };
  }

  async api(path, body) {
    const res = await this.authed((access) => this.fetch(`https://api.twitch.tv/helix/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${access}`,
        'Client-Id': this.getClientId(),
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    }));
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }

  async rewards(userId) {
    const res = await this.api(`channel_points/custom_rewards?broadcaster_id=${userId}`);
    if (res.status === 403) {
      throw Object.assign(new Error(t('Twitch no dejó leer las recompensas. Comprueba que tu canal tenga activados los puntos de canal. Puede que Twitch también exija ser Afiliado o Partner.')), { noPoints: true });
    }
    if (res.status !== 200) throw new Error(t('No se pudieron leer las recompensas ({0}).', res.body.message || res.status));
    return res.body.data.map((r) => ({ id: r.id, title: r.title, cost: r.cost, enabled: r.is_enabled }));
  }
}

// Live connection to Twitch. Events: status, problem(text, noPoints), event(type, data).
class Events extends EventEmitter {
  constructor({ auth, userId, WebSocketClass = WebSocket, minDelay = 1000 }) {
    super();
    Object.assign(this, { auth, userId, WebSocketClass, minDelay });
    this.ws = null;
    this.stopped = false;
    this.failures = 0;
    this.retry = null;
    this.seen = new Set();
    this.sockets = new Set();
  }

  start() { this.open(WS_URL, false); }

  stop() {
    this.stopped = true;
    clearTimeout(this.retry);
    for (const ws of this.sockets) this.drop(ws);
    this.ws = null;
  }

  drop(ws) {
    clearTimeout(ws.watchdog);
    this.sockets.delete(ws);
    try { ws.close(); } catch { /* already closed */ }
  }

  open(url, resume) {
    if (this.stopped) return;
    const ws = new this.WebSocketClass(url);
    this.sockets.add(ws);
    if (!resume) this.ws = ws;
    let patience = 15000;
    const alive = () => {
      clearTimeout(ws.watchdog);
      ws.watchdog = setTimeout(() => this.lost(ws), patience);
    };
    alive();
    ws.onmessage = ({ data }) => {
      if (!this.sockets.has(ws)) return;
      const { metadata, payload } = JSON.parse(data);
      if (metadata.message_type === 'session_welcome') {
        patience = ((payload.session.keepalive_timeout_seconds || 10) + 5) * 1000;
        if (resume) {
          const old = this.ws;
          this.ws = ws;
          if (old && old !== ws) this.drop(old);
        } else {
          this.subscribe(ws, payload.session.id);
        }
      } else if (metadata.message_type === 'session_reconnect') {
        this.open(payload.session.reconnect_url, true);
      } else if (metadata.message_type === 'notification') {
        this.notify(metadata, payload);
      } else if (metadata.message_type === 'revocation') {
        this.emit('problem', t('Twitch retiró un permiso. Desconecta tu cuenta y vuelve a conectarla.'));
      }
      alive();
    };
    ws.onerror = () => {};
    ws.onclose = () => this.lost(ws);
  }

  lost(ws) {
    if (!this.sockets.has(ws)) return;
    this.drop(ws);
    if (this.stopped || ws !== this.ws) return;
    this.ws = null;
    this.emit('status', 'reconnecting');
    const delay = Math.min(60000, this.minDelay * 2 ** this.failures++);
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.open(WS_URL, false), delay);
  }

  notify(metadata, payload) {
    // Twitch may send the same notification twice.
    if (this.seen.has(metadata.message_id)) return;
    this.seen.add(metadata.message_id);
    if (this.seen.size > 500) this.seen.delete(this.seen.values().next().value);
    this.emit('event', payload.subscription.type, payload.event);
  }

  async subscribe(ws, sessionId) {
    const one = async (type) => {
      const condition = { broadcaster_user_id: this.userId };
      if (type !== REDEMPTION) condition.user_id = this.userId;
      const res = await this.auth.api('eventsub/subscriptions', {
        type, version: '1', condition, transport: { method: 'websocket', session_id: sessionId },
      });
      return { type, status: res.status, message: res.body.message, ok: res.status === 202 || res.status === 409 };
    };
    try {
      const results = await Promise.all([REDEMPTION, ...CHAT_TYPES].map(one));
      if (ws !== this.ws) return;
      const failed = results.filter((r) => !r.ok);
      if (failed.some((r) => r.status >= 500 || r.status === 429)) return this.lost(ws);
      if (failed.some((r) => r.type === REDEMPTION)) {
        const r = failed.find((f) => f.type === REDEMPTION);
        this.emit('problem', r.status === 403
          ? t('Twitch no dejó leer los canjes. Comprueba que tu canal tenga activados los puntos de canal. Puede que Twitch también exija ser Afiliado o Partner.')
          : t('No se pudieron escuchar los canjes ({0}).', r.message || r.status), r.status === 403);
      } else if (failed.length) {
        this.emit('problem', t('No se pudo leer el chat ({0}).', failed[0].message || failed[0].status));
      }
      if (failed.length < results.length) {
        this.failures = 0;
        this.emit('status', 'connected');
      }
    } catch (error) {
      if (error instanceof Loginerror) this.stop();
      else this.lost(ws);
    }
  }
}

module.exports = { TwitchAuth, Events, Loginerror, REDEMPTION };
