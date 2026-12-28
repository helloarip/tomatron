const { app, BrowserWindow, Tray, Menu, Notification, nativeImage, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { createSessionLog } = require('./sessionLog.cjs');
const { migrateLegacyData } = require('./dataMigration.cjs');

// Must run before anything reads app.getPath('userData') (dev and packaged use the same name and folder).
app.setName('Tomatron');
app.setPath('userData', path.join(app.getPath('appData'), 'Tomatron'));

// 1x1 transparent PNG, used so the Tray has an (invisible) icon and only
// its text title is visible in the macOS menu bar.
const TRANSPARENT_PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

let mainWindow = null;
let tray = null;
// Set once a real quit starts; until then, closing the main window only hides it.
let isQuitting = false;

// --- Settings store: single source of truth, persisted as JSON in userData ---

// The selectable pets - shared with the renderer (src/app/settings.ts). Add a
// pet here (plus its sprite files) and both sides pick it up.
const PET_OPTIONS = require('./pets.json').options;

// Defaults, validation and settings.json parsing: single source of truth for the
// main process, also used directly by tests/*.test.ts (see electron/settingsStore.cjs).
const { DEFAULT_SETTINGS, resolveSettings, sanitize } = require('./settingsStore.cjs');

const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');

// One-time migration for the rename to "Tomatron": copies settings.json, sessions.json
// (and pets.json, if present) from the old app folders into the new userData folder.
// Copy-only and never overwrites; see dataMigration.cjs. Must run before settings and
// the session log are first read.
function migrateLegacySettings() {
  try {
    migrateLegacyData({ appData: app.getPath('appData'), userData: app.getPath('userData') });
  } catch {
    // ignore: the defaults are used
  }
}
let settings = { ...DEFAULT_SETTINGS };
let saveTimer = null;

function loadSettings() {
  let rawJson;
  try {
    rawJson = fs.readFileSync(settingsPath(), 'utf8');
  } catch {
    rawJson = undefined;
  }
  const resolved = resolveSettings(rawJson);
  settings = resolved.settings;
  // A pet or sound no longer offered (older version) is dropped by sanitize(),
  // which leaves the default; write that back so the file is corrected too.
  if (resolved.needsRewrite) saveSettingsNow();
}

function saveSettingsNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const file = settingsPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(settings, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}

// Debounced so dragging a slider doesn't write the file on every step.
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSettingsNow, 250);
}

ipcMain.handle('settings:get', () => settings);

ipcMain.handle('settings:update', (event, partial) => {
  settings = { ...settings, ...sanitize(partial) };
  scheduleSave();
  // The sender already applied the change locally; tell every other window.
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.webContents !== event.sender) win.webContents.send('settings:changed', settings);
  }
  return settings;
});

function loadRenderer(win) {
  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// ⌘, toggles the menu shown inside the LCD (there is no separate Settings window).
function toggleLcdMenu() {
  showMainWindow();
  if (mainWindow && !mainWindow.webContents.isLoading()) mainWindow.webContents.send('menu:toggle');
}

function buildAppMenu() {
  const template = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: () => toggleLcdMenu() },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'File',
      submenu: [
        {
          label: 'Close Window',
          accelerator: 'CmdOrCtrl+W',
          // The main window hides (the timer keeps running); others close.
          click: (_item, win) => {
            if (!win) return;
            if (win === mainWindow) hideMainWindow();
            else win.close();
          },
        },
      ],
    },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    {
      label: 'Window',
      submenu: [
        {
          // Not role: 'minimize' - that sends performMiniaturize:, which macOS
          // ignores for frameless windows (no minimize button to "click").
          label: 'Minimize',
          accelerator: 'CmdOrCtrl+M',
          click: (_item, win) => {
            if (win && win.isMinimizable()) win.minimize();
          },
        },
        { type: 'separator' },
        { role: 'front' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// Hide rather than close so a running timer keeps going; the Dock icon or
// tray brings the window back.
function hideMainWindow() {
  if (mainWindow) mainWindow.hide();
}

function showMainWindow() {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  } else {
    createWindow();
  }
}

ipcMain.on('window:hide', () => hideMainWindow());
ipcMain.on('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

function createWindow() {
  // Frameless and transparent: the window is shaped like the device. It is
  // resized to the rendered device (plus shadow margin) before it is shown.
  mainWindow = new BrowserWindow({
    // The 440 × 560 device body. Re-measured from the rendered shell before
    // showing; no margin is needed because the native shadow (hasShadow) is
    // drawn outside the window.
    width: 440,
    height: 560,
    useContentSize: true,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // The window is hidden (not closed) on ⌘W; keep the 1s countdown ticking
      // at full rate instead of Chromium's hidden-page timer throttling.
      backgroundThrottling: false,
    },
  });

  const win = mainWindow;
  win.webContents.once('did-finish-load', async () => {
    try {
      const size = await win.webContents.executeJavaScript(`new Promise((resolve) => {
        const measure = () => {
          const shell = document.querySelector('[data-device-shell]');
          if (!shell) return requestAnimationFrame(measure);
          const rect = shell.getBoundingClientRect();
          resolve({ width: Math.ceil(rect.width), height: Math.ceil(rect.height) });
        };
        measure();
      })`);
      if (!win.isDestroyed()) win.setContentSize(size.width, size.height);
    } catch {
      // Keep the default size if measuring fails.
    }
    if (!win.isDestroyed()) win.show();
  });

  loadRenderer(win);

  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const icon = nativeImage.createFromDataURL(TRANSPARENT_PIXEL);
  tray = new Tray(icon);
  tray.setTitle('25:00');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show App',
      click: () => showMainWindow(),
    },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);
  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow && mainWindow.isVisible()) {
      hideMainWindow();
    } else {
      showMainWindow();
    }
  });
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// sessionType is the timer phase: idle | focus | break | goalReached.
ipcMain.on('timer-update', (_event, { timeLeft, sessionType }) => {
  if (!tray) return;
  if (sessionType === 'goalReached') {
    tray.setTitle('Goal done');
    return;
  }
  const label = sessionType === 'break' ? 'Break' : 'Focus';
  tray.setTitle(`${label} ${formatTime(timeLeft)}`);
});

// --- Completed-focus-session log (see sessionLog.cjs) ---
const sessionLog = createSessionLog(() => app.getPath('userData'));
ipcMain.on('log-session', (_event, entry) => { sessionLog.append(entry); });
ipcMain.handle('get-sessions', () => sessionLog.list());
// Reset report: delete every saved session (sessions.json, plus a quarantined sessions.corrupt.json).
// Always resolves with { ok: true } or { ok: false, error }; settings.json is never touched.
ipcMain.handle('clear-sessions', async () => {
  try {
    return await sessionLog.clear();
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) };
  }
});

ipcMain.on('notify-session-complete', (_event, { title, body }) => {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
  }
});

app.whenReady().then(() => {
  // Development only: the packaged app gets its icon from the .icns that
  // electron-builder generates from build/icon.png.
  if (process.platform === 'darwin' && !app.isPackaged) {
    const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
    if (fs.existsSync(iconPath)) app.dock.setIcon(iconPath);
  }

  migrateLegacySettings();
  loadSettings();
  buildAppMenu();
  createWindow();
  createTray();

  // Dock icon click brings the (hidden) main window back.
  app.on('activate', () => showMainWindow());
});

app.on('before-quit', () => {
  isQuitting = true;
  if (saveTimer) saveSettingsNow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
