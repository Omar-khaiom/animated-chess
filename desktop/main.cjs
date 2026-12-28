const { app, BrowserWindow, dialog } = require('electron');
const { spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const API_BASE = 'http://127.0.0.1:8000';
let backendProcess;
let mainWindow;
let rendererServer;

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function isApiReady() {
  try {
    const response = await fetch(`${API_BASE}/health`, {
      signal: AbortSignal.timeout(900),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function startBundledApi() {
  if (await isApiReady()) return;

  const executable = app.isPackaged
    ? path.join(process.resourcesPath, 'api', 'orbit-chess-api.exe')
    : path.join(__dirname, 'build-input', 'api', 'orbit-chess-api.exe');

  if (!fs.existsSync(executable)) {
    throw new Error(`The bundled game server is missing: ${executable}`);
  }

  backendProcess = spawn(executable, [], {
    cwd: app.getPath('userData'),
    windowsHide: true,
    stdio: 'ignore',
    env: { ...process.env, ORBIT_CHESS_HOST: '0.0.0.0' },
  });

  let spawnError;
  backendProcess.once('error', (error) => {
    spawnError = error;
  });

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (spawnError) throw spawnError;
    if (backendProcess.exitCode !== null) {
      throw new Error(`The game server exited with code ${backendProcess.exitCode}.`);
    }
    if (await isApiReady()) return;
    await delay(400);
  }

  throw new Error('The game server did not become ready on port 8000.');
}

function contentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
  }[extension] || 'application/octet-stream';
}

function startRendererServer() {
  const rendererRoot = path.resolve(__dirname, 'renderer');
  return new Promise((resolve, reject) => {
    rendererServer = http.createServer((request, response) => {
      let pathname;
      try {
        pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
      } catch {
        response.writeHead(400).end('Bad request');
        return;
      }

      const relativePath = pathname.replace(/^\/+/, '') || 'index.html';
      let filePath = path.resolve(rendererRoot, relativePath);
      const relative = path.relative(rendererRoot, filePath);
      if (relative.startsWith('..') || path.isAbsolute(relative)) {
        response.writeHead(403).end('Forbidden');
        return;
      }

      if (!path.extname(filePath)) filePath = path.join(rendererRoot, 'index.html');
      fs.readFile(filePath, (error, contents) => {
        if (error) {
          response.writeHead(404).end('Not found');
          return;
        }
        response.writeHead(200, { 'Content-Type': contentType(filePath) });
        response.end(contents);
      });
    });

    rendererServer.once('error', reject);
    rendererServer.listen(0, '127.0.0.1', () => {
      const address = rendererServer.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Could not start the desktop UI server.'));
        return;
      }
      resolve(`http://127.0.0.1:${address.port}/`);
    });
  });
}

function createWindow(rendererUrl) {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 900,
    minWidth: 800,
    minHeight: 700,
    backgroundColor: '#101116',
    title: 'Orbit Chess',
    icon: path.join(__dirname, 'assets', 'orbit-chess-icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.loadURL(rendererUrl);
  mainWindow.on('closed', () => {
    mainWindow = undefined;
  });
}

app.whenReady().then(async () => {
  let serverError;
  try {
    await startBundledApi();
  } catch (error) {
    serverError = error instanceof Error ? error.message : String(error);
  }

  const rendererUrl = await startRendererServer();
  createWindow(rendererUrl);

  if (serverError) {
    dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: 'Orbit Chess server could not start',
      message: 'The game window opened, but its local game server did not start.',
      detail: `${serverError}\n\nYou can still enter a reachable server address in the app.`,
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(rendererUrl);
  });
});

app.on('before-quit', () => {
  rendererServer?.close();
  if (backendProcess && backendProcess.exitCode === null) {
    backendProcess.kill();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
