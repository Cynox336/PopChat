const fs = require('node:fs');
const path = require('node:path');

const DEFAULTS = {
  language: '', // es or en; empty = not chosen yet
  clientId: '',
  rewardId: '',
  rewardTitle: '',
  seconds: 60,
  maxSeconds: 600,
  repeat: 'add', // add = extends the time, restart = resets the countdown
  showInObs: true,
  showInGame: true,
  alwaysInGame: false, // also visible without redemptions, on screen and in OBS
  hideFromCapture: true,
  soundOn: true,
  volume: 50,
  sound: 'game', // game = everyone (plays on this PC), obs = stream only
  fontSize: 20,
  background: 70,
  accent: '#ffb52e',
  gameWidth: 380,
  gameHeight: 520,
  panelWidth: 900,
  panelHeight: 760,
  panelMaximized: false,
  keepRunning: true, // keep running in the tray when the panel is closed
  trayNotice: false, // the "still running" notice was already shown
  gameX: null,
  gameY: null,
  hideCommands: true,
  ignoredUsers: 'nightbot, streamelements, streamlabs, moobot',
  blockedWords: '',
  thirdPartyEmotes: true,
  showGifs: false, // off by default: chatters choose them and they take more room than an emote
  panicKey: 'CommandOrControl+Shift+H',
  alertsOn: false,
  alertsUrl: '', // private: whoever has it can see the user's alerts, so only its own OBS page gets it, with alertsInObs
  alertsSound: false, // off by default: the stream already has the sound from OBS
  alertsVolume: 100, // only on this PC; 100 = as set in the alerts page
  alertsHideFromCapture: true,
  alertsWidth: 800,
  alertsHeight: 600,
  alertsX: null,
  alertsY: null,
  alertsInObs: false, // off by default: most users already have an alerts source in OBS
};

const RANGES = {
  seconds: [5, 3600],
  maxSeconds: [5, 7200],
  fontSize: [12, 48],
  background: [0, 100],
  volume: [0, 100],
  alertsVolume: [0, 100],
  panelWidth: [360, 8000],
  panelHeight: [360, 8000],
  gameWidth: [220, 1200],
  gameHeight: [160, 2000],
  alertsWidth: [200, 3840],
  alertsHeight: [150, 2160],
};
const CHOICES = { language: ['es', 'en'], repeat: ['add', 'restart'], sound: ['obs', 'game'] };

const POSITIONS = ['gameX', 'gameY', 'alertsX', 'alertsY'];

// Full address of an alerts page, or '' if it is not valid. Only https, except on this PC.
function alertsLink(text) {
  const value = String(text).trim();
  let url;
  try { url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`); } catch { return ''; }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return '';
  return local || url.hostname.includes('.') ? url.href : '';
}

// Returns only known fields with valid values.
function clean(input) {
  const out = {};
  for (const [key, value] of Object.entries(input || {})) {
    if (!Object.hasOwn(DEFAULTS, key)) continue;
    if (RANGES[key]) {
      const n = Number(value);
      if (value === '' || !Number.isFinite(n)) continue;
      out[key] = Math.round(Math.min(RANGES[key][1], Math.max(RANGES[key][0], n)));
    } else if (CHOICES[key]) {
      if (CHOICES[key].includes(value)) out[key] = value;
    } else if (POSITIONS.includes(key)) {
      if (value === null || Number.isInteger(value)) out[key] = value;
    } else if (key === 'alertsUrl') {
      if (value === '' || alertsLink(value)) out[key] = value && alertsLink(value);
    } else if (key === 'accent') {
      if (/^#[0-9a-f]{6}$/i.test(value)) out[key] = value;
    } else if (typeof value === typeof DEFAULTS[key]) {
      out[key] = typeof value === 'string' ? value.trim() : value;
    }
  }
  return out;
}

class Config {
  constructor(file) {
    this.file = file;
    this.timer = null;
    let saved = {};
    try { saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first run */ }
    this.data = { ...DEFAULTS, ...clean(saved) };
  }

  patch(changes) {
    Object.assign(this.data, clean(changes));
    // Dragging a slider sends many changes in a row: save only once.
    this.timer ??= setTimeout(() => this.save(), 300);
    return this.data;
  }

  save() {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.data, null, 2));
    fs.renameSync(this.file + '.tmp', this.file);
  }
}

module.exports = { Config, DEFAULTS, RANGES, clean, alertsLink };
