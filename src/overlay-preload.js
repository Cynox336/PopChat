const { contextBridge, ipcRenderer } = require('electron');

// Only exists in the window over the game, not in OBS.
contextBridge.exposeInMainWorld('gameWindow', {
  resize: (step) => ipcRenderer.send('resize', step),
});
