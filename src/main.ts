import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';

if (started) {
  app.quit();
}

let cameraWindow: BrowserWindow | null = null;

const createWindow = () => {
  cameraWindow = new BrowserWindow({
    width: 640,
    height: 480,
    title: 'Camera Overlay',
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: true,
    type: 'toolbar',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    cameraWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    cameraWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }
};

ipcMain.on('open-control-panel', () => {
  const controlWindow = new BrowserWindow({
    width: 260,
    height: 220,
    title: 'Control Panel',
    backgroundColor: '#111118',
    alwaysOnTop: true,
    resizable: false,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    controlWindow.loadURL(`${MAIN_WINDOW_VITE_DEV_SERVER_URL}?mode=control`);
  } else {
    controlWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
      { query: { mode: 'control' } },
    );
  }
});

ipcMain.on('set-window-size', (_event, w, h) => {
  if (cameraWindow) {
    cameraWindow.setSize(w, h);
  }
});

ipcMain.on('set-shape', (_event, shape) => {
  if (cameraWindow) {
    cameraWindow.webContents.send('shape-changed', shape);
    if (shape === 'circle' && cameraWindow) {
      const size = cameraWindow.getSize();
      const min = Math.min(size[0], size[1]);
      cameraWindow.setSize(min, min);
    }
  }
});

app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
