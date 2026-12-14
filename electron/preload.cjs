/** Minimal preload: exposes only a version string; the renderer needs no Node APIs. */
const { contextBridge } = require('electron');
const { app } = require('electron');

contextBridge.exposeInMainWorld('chesspro', {
  version: app.getVersion(),
  platform: process.platform,
});
