/**
 * Desktop shell for VK Play — loads the Vite build from dist/index.html.
 */
const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

const DEV_SERVER = process.env.VITE_DEV_SERVER_URL;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    autoHideMenuBar: true,
    fullscreen: true,
    title: 'Багровая Башня Demo',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  let flushing = false;
  win.on('close', (e) => {
    if (flushing || win.isDestroyed()) return;
    e.preventDefault();
    flushing = true;
    void win.webContents
      .executeJavaScript(
        'typeof window.__endPlaytestSession === "function" && window.__endPlaytestSession()',
      )
      .catch(() => {})
      .then(() => new Promise((resolve) => setTimeout(resolve, 500)))
      .finally(() => {
        if (!win.isDestroyed()) win.destroy();
      });
  });

  if (DEV_SERVER) {
    void win.loadURL(DEV_SERVER);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    void win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
