const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { t, language } = require('./lang');

const PUBLIC = path.join(__dirname, '..', 'public');
const FILES = {
  '/overlay': ['overlay.html', 'text/html; charset=utf-8'],
  '/auth.css': ['auth.css', 'text/css; charset=utf-8'],
  '/overlay.css': ['overlay.css', 'text/css; charset=utf-8'],
  '/sw.js': ['sw.js', 'text/javascript; charset=utf-8'],
  '/alerts': ['obs-alerts.html', 'text/html; charset=utf-8'],
  '/obs-alerts.js': ['obs-alerts.js', 'text/javascript; charset=utf-8'],
  '/overlay.js': ['overlay.js', 'text/javascript; charset=utf-8'],
};
// Page shown in the browser when Twitch returns: title and text.
const AUTH = {
  ok: ['Listo, ya puedes cerrar esta pestaña', 'Vuelve a PopChat Overlay y elige la recompensa que mostrará el chat.'],
  denied: ['No se autorizó el programa', 'Para usar PopChat Overlay, vuelve al programa y pulsa «Conectar con Twitch» otra vez.'],
  invalid: ['Este enlace ya no sirve', 'Vuelve a PopChat Overlay y pulsa «Conectar con Twitch».'],
};

// OBS adds its own CSS inside the page, so inline styles are allowed.
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src https://static-cdn.jtvnw.net https://cdn.7tv.app https://cdn.betterttv.net https://*.giphy.com";

const ALERTS_CSP = `${CSP}; frame-src https: http://127.0.0.1:* http://localhost:*`;

// Identifies this version of the pages, so OBS reloads if it had an older one.
const BUILD = createHash('sha256')
  .update(['overlay.html', 'overlay.css', 'overlay.js', 'obs-alerts.html', 'obs-alerts.js', 'sw.js'].map((f) => fs.readFileSync(path.join(PUBLIC, f))).join(''))
  .digest('hex').slice(0, 12);

// Serves the chat page on this PC only and sends it live changes.
class OverlayServer {
  constructor({ port, snapshot, onClients = () => {}, onAuth = () => 'invalid' }) {
    Object.assign(this, { port, snapshot, onClients, onAuth });
    this.clients = new Set();
    this.server = http.createServer((req, res) => this.handle(req, res));
  }

  listen() {
    return new Promise((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(this.port, '127.0.0.1', () => {
        this.port = this.server.address().port;
        this.heartbeat = setInterval(() => this.write(': hola\n\n'), 20000);
        resolve();
      });
    });
  }

  handle(req, res) {
    // Stops other websites from reaching this server through a domain that points to this PC.
    if (![`127.0.0.1:${this.port}`, `localhost:${this.port}`].includes(req.headers.host)) {
      return res.writeHead(403).end();
    }
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/events') return this.stream(url, res);
    const auth = url.pathname === '/auth' && AUTH[this.onAuth(url.searchParams)]; // Twitch returns here after authorization
    const file = auth ? ['auth.html', 'text/html; charset=utf-8'] : FILES[url.pathname];
    if (!file) return res.writeHead(404).end();
    res.writeHead(200, {
      'Content-Type': file[1],
      'Cache-Control': 'no-store',
      'Content-Security-Policy': url.pathname === '/alerts' ? ALERTS_CSP : CSP,
      'Referrer-Policy': 'no-referrer',
    });
    const content = fs.readFileSync(path.join(PUBLIC, file[0]));
    if (auth) {
      const values = { LANG: language(), TITLE: t(auth[0]), TEXT: t(auth[1]) };
      return res.end(String(content).replace(/__(LANG|TITLE|TEXT)__/g, (_, key) => values[key]));
    }
    res.end(['/overlay', '/alerts'].includes(url.pathname) ? String(content).replace('__BUILD__', BUILD) : content);
  }

  stream(url, res) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    const asked = url.searchParams.get('mode');
    const client = { res, mode: ['game', 'alerts'].includes(asked) ? asked : 'obs' };
    this.clients.add(client);
    res.write(`event: snapshot\ndata: ${JSON.stringify({ ...this.snapshot(client.mode), build: BUILD })}\n\n`);
    this.onClients();
    res.on('close', () => { this.clients.delete(client); this.onClients(); });
  }

  write(text, wanted = () => true) { for (const c of this.clients) if (wanted(c.mode)) c.res.write(text); }
  send(event, data) { this.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`, (mode) => mode !== 'alerts'); }
  sendAlerts(event, data) { this.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`, (mode) => mode === 'alerts'); }
  count(mode) { return [...this.clients].filter((c) => c.mode === mode).length; }

  close() {
    clearInterval(this.heartbeat);
    for (const { res } of this.clients) res.end();
    this.server.close();
  }
}

module.exports = { OverlayServer };
