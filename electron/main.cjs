const { app, BrowserWindow, ipcMain, protocol, net, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { Readable } = require('stream');
const { pathToFileURL } = require('url');
const musicService = require('./musicService.cjs');

// Register custom protocol for local media streaming
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'dipufy-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

let mainWindow = null;

function createWindow() {
  const iconPath = path.join(__dirname, '../build/icon.icns');
  const iconPng = path.join(__dirname, '../build/icon.png');

  const settings = musicService.readJson('settings.json') || {};
  const bounds = settings.windowBounds || { width: 960, height: 850 };

  mainWindow = new BrowserWindow({
    width: bounds.width || 960,
    height: bounds.height || 850,
    x: bounds.x,
    y: bounds.y,
    minWidth: 780,
    minHeight: 580,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    backgroundColor: '#121212',
    icon: process.platform === 'darwin' ? iconPath : iconPng,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
    },
    show: true,
  });

  const saveBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized()) return;
    try {
      const currentBounds = mainWindow.getBounds();
      const currentSettings = musicService.readJson('settings.json') || {};
      currentSettings.windowBounds = currentBounds;
      musicService.writeJson('settings.json', currentSettings);
    } catch (e) {}
  };

  mainWindow.on('resize', saveBounds);
  mainWindow.on('move', saveBounds);

  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    const devUrl = 'http://127.0.0.1:5173';
    mainWindow.loadURL(devUrl).catch(() => {
      mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function startApp() {
  if (process.platform === 'darwin' && app.dock) {
    const iconPng = path.join(__dirname, '../build/icon.png');
    try {
      app.dock.setIcon(iconPng);
    } catch (e) {}
    app.dock.show();
  }

  protocol.handle('dipufy-media', (request) => {
    try {
      let urlPart = request.url.replace(/^dipufy-media:\/\//, '');
      let filePath = decodeURIComponent(urlPart);
      if (!filePath.startsWith('/')) {
        filePath = '/' + filePath;
      }

      if (!fs.existsSync(filePath)) {
        return new Response('File not found', { status: 404 });
      }

      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const rangeHeader = request.headers.get('range');

      const ext = path.extname(filePath).toLowerCase();
      const contentType = ext === '.mp3' ? 'audio/mpeg' : ext === '.m4a' ? 'audio/mp4' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'audio/mpeg';

      if (rangeHeader) {
        const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
        if (match) {
          const start = parseInt(match[1], 10);
          const end = match[2] ? parseInt(match[2], 10) : fileSize - 1;
          const chunkSize = end - start + 1;

          const fileStream = fs.createReadStream(filePath, { start, end });
          const webStream = Readable.toWeb(fileStream);

          return new Response(webStream, {
            status: 206,
            statusText: 'Partial Content',
            headers: {
              'Content-Range': `bytes ${start}-${end}/${fileSize}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': String(chunkSize),
              'Content-Type': contentType,
            },
          });
        }
      }

      const fileStream = fs.createReadStream(filePath);
      const webStream = Readable.toWeb(fileStream);

      return new Response(webStream, {
        status: 200,
        headers: {
          'Content-Length': String(fileSize),
          'Accept-Ranges': 'bytes',
          'Content-Type': contentType,
        },
      });
    } catch (e) {
      console.error('Error handling dipufy-media protocol:', e);
      return new Response('File not found', { status: 404 });
    }
  });

  setupIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

app.whenReady().then(startApp);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

function setupIpcHandlers() {
  // Window control
  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });
  ipcMain.on('window:close', () => mainWindow?.close());

  // Search
  ipcMain.handle('music:search', async (event, query) => {
    return await musicService.searchTracks(query);
  });

  // Streaming URL
  ipcMain.handle('music:getStreamUrl', async (event, trackId, isOfflineMode) => {
    return await musicService.getStreamUrl(trackId, isOfflineMode);
  });

  // Download Track
  ipcMain.handle('music:downloadTrack', async (event, track) => {
    try {
      const result = await musicService.downloadTrack(track, (progressData) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('download:progress', progressData);
        }
      });
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('download:complete', result);
      }
      return { success: true, data: result };
    } catch (error) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('download:error', {
          trackId: track.id,
          error: error.message,
        });
      }
      return { success: false, error: error.message };
    }
  });

  // Delete Downloaded Track
  ipcMain.handle('music:deleteDownloadedTrack', async (event, trackId) => {
    return musicService.deleteDownloadedTrack(trackId);
  });

  // Library & Storage
  ipcMain.handle('music:getDownloadedTracks', async () => {
    return musicService.getDownloadedTracks();
  });

  ipcMain.handle('music:getStorageStats', async () => {
    return musicService.getStorageStats();
  });

  ipcMain.handle('music:openDownloadsFolder', async () => {
    return shell.openPath(musicService.downloadsDir);
  });

  // Playlists
  ipcMain.handle('playlists:getAll', async () => {
    return musicService.getPlaylists();
  });

  ipcMain.handle('playlists:create', async (event, name, description) => {
    return musicService.createPlaylist(name, description);
  });

  ipcMain.handle('playlists:delete', async (event, playlistId) => {
    return musicService.deletePlaylist(playlistId);
  });

  ipcMain.handle('playlists:addTrack', async (event, playlistId, track) => {
    return musicService.addTrackToPlaylist(playlistId, track);
  });

  ipcMain.handle('playlists:removeTrack', async (event, playlistId, trackId) => {
    return musicService.removeTrackFromPlaylist(playlistId, trackId);
  });

  // Liked songs
  ipcMain.handle('liked:getAll', async () => {
    return musicService.getLikedSongs();
  });

  ipcMain.handle('liked:toggle', async (event, track) => {
    return musicService.toggleLikeSong(track);
  });

  // Lyrics
  ipcMain.handle('music:getLyrics', async (event, title, artist) => {
    return await musicService.getLyrics(title, artist);
  });

  // Settings
  ipcMain.handle('settings:get', async () => {
    return musicService.readJson('settings.json');
  });

  ipcMain.handle('settings:update', async (event, newSettings) => {
    const current = musicService.readJson('settings.json') || {};
    const updated = { ...current, ...newSettings };
    musicService.writeJson('settings.json', updated);
    return updated;
  });
}

module.exports = { setupIpcHandlers };
