const { EventEmitter } = require('node:events');

const KEEP = 30;
const list = (text) => text.split(/[,\n]/).map((s) => s.trim().toLowerCase()).filter(Boolean);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Decides when the chat is visible and keeps the latest messages.
class Popchat extends EventEmitter {
  constructor(getConfig) {
    super();
    this.getConfig = getConfig;
    this.messages = [];
    this.visible = false;
    this.until = 0;
    this.total = 0;
    this.by = '';
    this.timer = null;
  }

  state() {
    return { visible: this.visible, until: this.until, total: this.total, by: this.by };
  }

  redeem({ rewardId, user }) {
    const { rewardId: wanted } = this.getConfig();
    if (!wanted || rewardId !== wanted) return false;
    this.activate(user);
    return true;
  }

  activate(by) {
    const { seconds, maxSeconds, repeat } = this.getConfig();
    const now = Date.now();
    const wasVisible = this.visible;
    const base = wasVisible && repeat === 'add' ? Math.max(this.until, now) : now;
    this.until = Math.min(base + seconds * 1000, now + Math.max(seconds, maxSeconds) * 1000);
    this.total = this.until - now;
    this.by = by;
    this.visible = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.hide(), this.total);
    this.emit('state', { ...this.state(), fresh: !wasVisible });
  }

  hide() {
    clearTimeout(this.timer);
    if (!this.visible) return;
    this.visible = false;
    this.until = 0;
    this.emit('state', this.state());
  }

  isAllowed({ login, text }) {
    const cfg = this.getConfig();
    if (cfg.hideCommands && text.trimStart().startsWith('!')) return false;
    if (list(cfg.ignoredUsers).includes(login.toLowerCase())) return false;
    return !list(cfg.blockedWords).some((word) =>
      new RegExp(`(?<![\\p{L}\\p{N}])${escape(word)}(?![\\p{L}\\p{N}])`, 'iu').test(text));
  }

  addMessage(message) {
    if (!this.isAllowed(message)) return false;
    this.messages.push(message);
    if (this.messages.length > KEEP) this.messages.shift();
    this.emit('message', message);
    return true;
  }

  // test: function that returns true for the messages to remove.
  removeWhere(test) {
    const ids = this.messages.filter(test).map((m) => m.id);
    if (!ids.length) return;
    this.messages = this.messages.filter((m) => !ids.includes(m.id));
    this.emit('remove', ids);
  }
}

module.exports = { Popchat };
