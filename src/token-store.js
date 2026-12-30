const fs = require('node:fs');

// Stores the Twitch session encrypted by Windows. Saves run in order: the last one wins.
class TokenStore {
  constructor({ file, safeStorage, onError = () => {} }) {
    Object.assign(this, { file, safeStorage, onError });
    this.busy = false; // a save is still in progress
    this.queue = Promise.resolve();
  }

  async load() {
    try {
      const { result, shouldReEncrypt } = await this.safeStorage.decryptStringAsync(fs.readFileSync(this.file));
      const token = JSON.parse(result);
      if (shouldReEncrypt) this.save(token); // Windows changed the key
      return token;
    } catch { return null; }
  }

  save(token) {
    this.busy = true;
    const mine = this.queue.then(() => this.write(token)).catch(this.onError).then(() => {
      if (this.queue === mine) this.busy = false;
    });
    this.queue = mine;
    return mine;
  }

  async write(token) {
    if (!token) return fs.rmSync(this.file, { force: true });
    const data = await this.safeStorage.encryptStringAsync(JSON.stringify(token));
    // Written separately and swapped in one step, so a half-written file is never left behind.
    fs.writeFileSync(`${this.file}.tmp`, data);
    fs.renameSync(`${this.file}.tmp`, this.file);
  }
}

module.exports = { TokenStore };
