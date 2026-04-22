const { app, BrowserWindow, ipcMain, dialog, session, shell } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    frame: false,
    backgroundColor: '#080b14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false
    }
  });

  // Grant all media/audio permissions for both main renderer and webview
  const ses = session.defaultSession;

  ses.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = ['media', 'mediaKeySystem', 'audioCapture', 'speaker-selection'];
    callback(allowed.includes(permission) || permission === 'unknown');
  });

  ses.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    return true; // Allow all permission checks
  });

  mainWindow.loadFile('index.html');

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window-state-change', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window-state-change', false);
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ── IPC Handlers ──

ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Audio Files',
        extensions: ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'wma', 'webm']
      }
    ]
  });

  if (result.canceled) return [];

  return result.filePaths.map(fp => ({
    path: fp.replace(/\\/g, '/'),
    name: path.basename(fp)
  }));
});

ipcMain.handle('window-minimize', () => mainWindow.minimize());

ipcMain.handle('window-maximize', () => {
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});

ipcMain.handle('window-close', () => mainWindow.close());
ipcMain.handle('open-external', (_event, url) => shell.openExternal(url));
