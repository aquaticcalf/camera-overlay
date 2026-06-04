import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  openControlPanel: () => ipcRenderer.send('open-control-panel'),
  setShape: (shape: string) => ipcRenderer.send('set-shape', shape),
  onShapeChange: (callback: (shape: string) => void) => {
    ipcRenderer.on('shape-changed', (_event, shape) => callback(shape));
  },
  setWindowSize: (w: number, h: number) => ipcRenderer.send('set-window-size', w, h),
});
