/**
 * ChessPro Electron shell.
 *
 * The production build is a static Vite application. To keep the bundled Stockfish
 * WASM worker working reliably outside a browser origin, Electron serves the built
 * `dist` folder from a loopback-only static server started by this process. There is
 * no dev server, no external network request and no separately installed web server.
 */
const { app, BrowserWindow, Menu, shell, dialog, ipcMain } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { applyUserDataOverride } = require('./startup.cjs');

const DIST_ROOT = path.join(__dirname, '..', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

let staticServer = null;
let mainWindow = null;
let isQuitting = false;
let logPath = null;
const STATIC_PORT = Number(process.env.CHESSPRO_PORT || 3111);

function log(message, err) {
  const line = `${new Date().toISOString()} [main] ${message}${err ? ` :: ${err.stack || err}` : ''}`;
  console.log(line);
  if (logPath) {
    try {
      fs.appendFileSync(logPath, `${line}\n`);
    } catch {
      // Logging must never take the application down.
    }
  }
}

function initLogging() {
  try {
    logPath = path.join(app.getPath('userData'), 'chesspro-main.log');
  } catch (err) {
    log('Could not initialize the log file', err);
  }
}

function toggleFullscreen() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setFullScreen(!mainWindow.isFullScreen());
  log(`Fullscreen ${mainWindow.isFullScreen() ? 'enabled' : 'disabled'}`);
  mainWindow.webContents.send('fullscreen-change', mainWindow.isFullScreen());
}

ipcMain.handle('fullscreen:toggle', () => {
  toggleFullscreen();
  return mainWindow?.isFullScreen() ?? false;
});

ipcMain.handle('fullscreen:exit', () => {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFullScreen()) {
    mainWindow.setFullScreen(false);
  }
  return false;
});

ipcMain.handle('fullscreen:is', () => mainWindow?.isFullScreen() ?? false);

function startStaticServer() {
  if (!fs.existsSync(path.join(DIST_ROOT, 'index.html'))) {
    return Promise.reject(new Error(`Missing application shell: ${path.join(DIST_ROOT, 'index.html')}`));
  }

  staticServer = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      let pathname = decodeURIComponent(url.pathname);
      if (pathname === '/') pathname = '/index.html';
      const file = path.resolve(DIST_ROOT, '.' + pathname);
      if (!file.startsWith(path.resolve(DIST_ROOT))) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      fs.createReadStream(file).pipe(res);
    } catch (err) {
      log('Static request failed', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Internal server error');
      } else {
        res.destroy();
      }
    }
  });

  return new Promise((resolve, reject) => {
    const onListening = () => {
      staticServer.removeListener('error', onError);
      const port = staticServer.address().port;
      // Handle runtime server failures without crashing the whole process silently.
      staticServer.on('error', (err) => {
        log('Static server runtime error', err);
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
        app.quit();
      });
      resolve(port);
    };
    const onError = (err) => {
      staticServer.removeListener('listening', onListening);
      reject(err);
    };

    staticServer.once('listening', onListening);
    staticServer.once('error', onError);
    // A stable port is required: Chromium scopes localStorage by origin, so a random
    // port on every launch would put the saved game on a different origin than the
    // previous launch and make the unfinished game invisible. 3111 is the app's fixed
    // loopback port; never fall back to a random port.
    staticServer.listen(STATIC_PORT, '127.0.0.1');
  });
}

async function createWindow() {
  // Start and verify the static server before creating or loading the window.
  const port = await startStaticServer();
  const url = `http://127.0.0.1:${port}/`;

  const icon = path.join(__dirname, '..', 'build', 'icon.png');
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: 'ChessPro',
    backgroundColor: '#0d1110',
    icon: fs.existsSync(icon) ? icon : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  mainWindow = win;
  log(`Static server ready at ${url}; serving ${DIST_ROOT}`);

  win.loadURL(url).catch((err) => {
    log('Failed to load the application URL', err);
    dialog.showErrorBox('ChessPro could not start', `Could not load ${url}\n\n${err.message || err}`);
  });

  win.webContents.on('did-finish-load', () => log(`Page loaded: ${win.getURL()}`));
  win.webContents.on('did-fail-load', (_event, code, description, loadedUrl) => {
    log(`Page load failed: ${code} ${description} (${loadedUrl})`);
  });
  win.on('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });

  win.on('close', () => {
    if (isQuitting) return;
    log('Window close requested');
  });
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
    log('Window closed');
  });

  return win;
}

async function boot() {
  // Configure the profile before Electron readiness so the default session and
  // localStorage use the same userData path as the log and application window.
  const userDataOverride = applyUserDataOverride(app, process.env);
  await app.whenReady();
  initLogging();
  log(`UserData profile: ${userDataOverride.path || app.getPath('userData')}`);
  log(`Boot started (platform=${process.platform}, arch=${process.arch})`);

  try {
    await createWindow();

    const template = [
      { label: 'File', submenu: [{ role: 'quit' }] },
      {
        label: 'View',
        submenu: [
          { role: 'reload' },
          { label: 'Full Screen', accelerator: 'F11', click: () => toggleFullscreen() },
          { role: 'toggleDevTools' },
          { type: 'separator' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { role: 'resetZoom' },
        ],
      },
      {
        label: 'Help',
        submenu: [
          {
            label: 'About ChessPro',
            click: () =>
              dialog.showMessageBox(mainWindow, {
                title: 'ChessPro',
                message: 'ChessPro 1.1 — offline-first chess for Windows and Android.',
                detail: 'Built with React, TypeScript, Vite and Stockfish 19.',
              }),
          },
        ],
      },
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow().catch((err) => log('Failed to recreate window', err));
    });

    log('Application boot complete');
  } catch (err) {
    log('Startup failed', err);
    dialog.showErrorBox('ChessPro could not start', String(err?.stack || err));
    app.quit();
  }
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  isQuitting = true;
  log('Quit requested');

  if (!staticServer) {
    process.exit(0);
    return;
  }

  staticServer.close(() => {
    log('Static server closed');
    process.exit(0);
  });
  setTimeout(() => {
    log('Static server close timed out; exiting');
    process.exit(0);
  }, 1500).unref();
});

if (!app.requestSingleInstanceLock()) {
  log('Another instance is already running; exiting');
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  boot().catch((err) => {
    log('Unhandled boot error', err);
    dialog.showErrorBox('ChessPro could not start', String(err?.stack || err));
    app.quit();
  });
}
