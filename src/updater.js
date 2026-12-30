const EVERY = 6 * 3600_000;

// Looks for new versions on GitHub. Only downloads and installs when the user asks.
class Updater {
  constructor({ autoUpdater, onChange }) {
    this.auto = autoUpdater;
    this.onChange = onChange;
    this.state = { phase: 'idle', version: '', percent: 0 };
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.logger = null;
    autoUpdater.on('error', () => {}); // failures are handled in check() and install()
    autoUpdater.on('download-progress', ({ percent }) => this.set({ percent: Math.round(percent) }));
  }

  set(changes) {
    this.state = { ...this.state, ...changes };
    this.onChange();
  }

  start() {
    this.check();
    this.timer = setInterval(() => this.check(), EVERY);
  }

  // manual = the user asked, so also report when there is nothing new or it fails.
  async check(manual = false) {
    if (['checking', 'downloading', 'installing'].includes(this.state.phase)) return;
    const before = this.state;
    if (manual) this.set({ phase: 'checking' });
    try {
      const result = await this.auto.checkForUpdates();
      if (result?.isUpdateAvailable) this.set({ phase: 'available', version: result.updateInfo.version });
      else this.set({ phase: manual ? 'latest' : 'idle' });
    } catch {
      if (manual) this.set({ ...before, phase: before.version ? 'available' : 'checkFailed' });
    }
  }

  async install() {
    if (!['available', 'downloadFailed'].includes(this.state.phase)) return;
    this.set({ phase: 'downloading', percent: 0 });
    try {
      await this.auto.downloadUpdate();
      this.set({ phase: 'installing' });
      this.auto.quitAndInstall(true, true); // installs without prompts and reopens the program
    } catch {
      this.set({ phase: 'downloadFailed' });
    }
  }
}

module.exports = { Updater };
