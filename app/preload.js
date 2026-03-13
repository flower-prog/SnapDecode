const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('photosAgent', {
  onOverlayInit(callback) {
    ipcRenderer.on('overlay:init', (_event, payload) => callback(payload));
  },
  completeSelection(payload) {
    ipcRenderer.send('overlay:complete', payload);
  },
  cancelSelection() {
    ipcRenderer.send('overlay:cancel');
  },
  onResultInit(callback) {
    ipcRenderer.on('result:init', (_event, payload) => callback(payload));
  },
  onResultUpdate(callback) {
    ipcRenderer.on('result:update', (_event, payload) => callback(payload));
  },
  copyText(text) {
    return ipcRenderer.invoke('result:copy', text);
  },
  retry(mode) {
    ipcRenderer.send('result:retry', { mode });
  },
  closeWindow() {
    ipcRenderer.send('window:close');
  },
});
