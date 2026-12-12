const { app, BrowserWindow, ipcMain, session, Notification, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const db = require('./db.cjs');

let mainWindow = null;

// Enforce single instance lock to prevent multiple instances consuming double RAM
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 380,
    minHeight: 600,
    backgroundColor: '#0a0f0c',
    title: 'GrowLedger — Count it. Grow it.',
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: true, // Crucial: Throttles CPU when window is hidden/minimized
      spellcheck: false, // Saves RAM
    },
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Memory optimization: clear cache on minimize/hide
  mainWindow.on('minimize', () => {
    try {
      if (global.gc) global.gc();
    } catch {}
  });

  const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.removeMenu();

    // Allow external HTTPS/mailto links to open in system default browser
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://') || url.startsWith('mailto:')) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
      if (url.startsWith('blob:') || url === 'about:blank') {
        return { action: 'allow' };
      }
      return { action: 'deny' };
    });
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith('file://')) {
        event.preventDefault();
        if (url.startsWith('https://') || url.startsWith('mailto:')) {
          shell.openExternal(url);
        }
      }
    });

    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// Register IPC handlers for Native SQLite
function registerIpcHandlers() {
  const userDataPath = app.getPath('userData');

  ipcMain.handle('db-init', async () => {
    return db.initDatabase(userDataPath);
  });

  ipcMain.handle('db-exec', async (event, sql, params) => {
    return db.execSql(sql, params);
  });

  ipcMain.handle('db-query', async (event, sql, params) => {
    return db.querySql(sql, params);
  });

  ipcMain.handle('db-get', async (event, sql, params) => {
    return db.getSql(sql, params);
  });

  ipcMain.handle('db-run', async (event, sql, params) => {
    return db.execSql(sql, params);
  });

  ipcMain.handle('db-batch-save', async (event, table, rows) => {
    return db.batchSave(table, rows);
  });

  ipcMain.handle('db-vacuum', async () => {
    return db.vacuumDatabase();
  });

  ipcMain.handle('db-export-backup', async () => {
    return db.exportBackup();
  });

  ipcMain.handle('db-import-backup', async (event, binaryData) => {
    return db.importBackup(binaryData);
  });

  ipcMain.handle('db-get-info', async () => {
    return db.getDbInfo();
  });

  // System & memory management handlers
  ipcMain.handle('system-memory-usage', async () => {
    const memory = process.memoryUsage();
    return {
      heapUsed: memory.heapUsed,
      heapTotal: memory.heapTotal,
      rss: memory.rss,
    };
  });

  ipcMain.handle('system-clear-cache', async () => {
    if (mainWindow && mainWindow.webContents && mainWindow.webContents.session) {
      await mainWindow.webContents.session.clearCache();
    }
    if (global.gc) {
      try { global.gc(); } catch {}
    }
    return { success: true };
  });

  ipcMain.handle('system-purge-memory', async () => {
    db.vacuumDatabase();
    if (session.defaultSession) {
      await session.defaultSession.clearCache();
    }
    if (global.gc) {
      try { global.gc(); } catch {}
    }
    return { success: true };
  });

  ipcMain.handle('show-notification', async (_event, options) => {
    try {
      if (Notification.isSupported()) {
        new Notification({
          title: options?.title || 'KhataGHAR',
          body: options?.body || '',
          icon: path.join(__dirname, '../build/icon.png'),
        }).show();
        return true;
      }
    } catch (e) {
      console.warn('Electron notification error:', e);
    }
    return false;
  });

  ipcMain.handle('open-external', async (_event, url) => {
    try {
      if (url && (url.startsWith('https://') || url.startsWith('mailto:'))) {
        await shell.openExternal(url);
        return true;
      }
    } catch (e) {
      console.warn('Electron open-external error:', e);
    }
    return false;
  });

  ipcMain.handle('save-auto-backup', async (_event, filename, content) => {
    try {
      const safeName = String(filename || 'GrowLedger-AutoBackup.growledger').replace(/[^a-zA-Z0-9._-]/g, '_');
      const backupsDir = path.join(app.getPath('documents'), 'GrowLedger Backups');
      fs.mkdirSync(backupsDir, { recursive: true });
      const targetPath = path.join(backupsDir, safeName);
      fs.writeFileSync(targetPath, String(content || ''), 'utf8');
      // Keep only the latest 10 auto-backups
      const files = fs
        .readdirSync(backupsDir)
        .filter((f) => f.startsWith('GrowLedger-AutoBackup-'))
        .sort()
        .reverse();
      for (const oldFile of files.slice(10)) {
        try {
          fs.unlinkSync(path.join(backupsDir, oldFile));
        } catch {}
      }
      return { ok: true, path: targetPath };
    } catch (e) {
      console.warn('Auto-backup write error:', e);
      return { ok: false };
    }
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
