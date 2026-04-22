const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
  minimizeWindow: () => ipcRenderer.invoke('window-minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window-maximize'),
  closeWindow: () => ipcRenderer.invoke('window-close'),
  onWindowStateChange: (callback) => {
    ipcRenderer.on('window-state-change', (_event, isMaximized) => callback(isMaximized));
  },
  openExternal: (url) => ipcRenderer.invoke('open-external', url)
});
