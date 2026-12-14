/** Minimal preload: exposes a version string and native fullscreen control. */
const { contextBridge, ipcRenderer } = require('electron');
const { app } = require('electron');

contextBridge.exposeInMainWorld('chesspro', {
  version: app.getVersion(),
  platform: process.platform,
  toggleFullscreen: () => ipcRenderer.invoke('fullscreen:toggle'),
  exitFullscreen: () => ipcRenderer.invoke('fullscreen:exit'),
  isFullscreen: () => ipcRenderer.invoke('fullscreen:is'),
  onFullscreenChange: (callback: (full: boolean) => void) =>
    ipcRenderer.on('fullscreen-change', (_event, full: boolean) => callback(full)),
});
