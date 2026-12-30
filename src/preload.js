const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('app', {
  call: (action, value) => ipcRenderer.invoke('panel', action, value),
  onState: (fn) => ipcRenderer.on('state', (_e, state) => fn(state)),
});
