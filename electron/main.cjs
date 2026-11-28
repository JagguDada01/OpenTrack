const { app, BrowserWindow, ipcMain, protocol, net, shell, Tray, Menu, nativeImage, globalShortcut, TouchBar, dialog, session } = require('electron');
const { TouchBarButton, TouchBarLabel, TouchBarSpacer } = TouchBar;
const path = require('path');
const fs = require('fs');
const { Readable } = require('stream');
const { pathToFileURL } = require('url');
const musicService = require('./musicService.cjs');

// Register custom protocol for local media streaming
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'opentrack-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
    },
  },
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
let tray = null;
let trayPopoverWindow = null;
let trayContextMenu = null;
let isQuitting = false;
let currentPlayback = {
  title: '',
  artist: '',
  thumbnail: '',
  isPlaying: false,
  currentTime: 0,
  duration: 0,
};
let touchBarPlayBtn = null;
let touchBarTitleLabel = null;

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  try {
    globalShortcut.unregisterAll();
  } catch (e) {}
});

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
      backgroundThrottling: false, // Ensures audio & timers continue seamlessly in background
    },
    show: false,
  });

  let saveBoundsTimeout = null;
  const saveBounds = () => {
    if (saveBoundsTimeout) clearTimeout(saveBoundsTimeout);
    saveBoundsTimeout = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized()) return;
      try {
        const currentBounds = mainWindow.getBounds();
        const currentSettings = musicService.readJson('settings.json') || {};
        currentSettings.windowBounds = currentBounds;
        musicService.writeJson('settings.json', currentSettings);
      } catch (e) {}
    }, 300);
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
    setupTouchBar();
    updateTrayMenu();
  });

  // Intercept window close (Red 'X' button): keep app and audio running in background
  mainWindow.on('close', (event) => {
    if (saveBoundsTimeout) {
      clearTimeout(saveBoundsTimeout);
      saveBoundsTimeout = null;
      if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isMaximized()) {
        try {
          const currentBounds = mainWindow.getBounds();
          const currentSettings = musicService.readJson('settings.json') || {};
          currentSettings.windowBounds = currentBounds;
          musicService.writeJson('settings.json', currentSettings);
        } catch (e) {}
      }
    }
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      updateTrayMenu();
      return false;
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function toggleMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    mainWindow.show();
    mainWindow.focus();
  }
  updateTrayMenu();
}

function createTrayPopoverWindow() {
  if (trayPopoverWindow && !trayPopoverWindow.isDestroyed()) return;

  trayPopoverWindow = new BrowserWindow({
    width: 334,
    height: 246,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    fullscreenable: false,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    transparent: true,
    vibrancy: 'under-window',
    visualEffectState: 'active',
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
    },
  });

  trayPopoverWindow.loadFile(path.join(__dirname, 'popover.html'));

  trayPopoverWindow.on('blur', () => {
    trayPopoverWindow?.hide();
  });

  trayPopoverWindow.on('closed', () => {
    trayPopoverWindow = null;
  });
}

function toggleTrayPopover() {
  if (!trayPopoverWindow || trayPopoverWindow.isDestroyed()) {
    createTrayPopoverWindow();
  }

  if (trayPopoverWindow.isVisible()) {
    trayPopoverWindow.hide();
    return;
  }

  if (!tray) return;

  const trayBounds = tray.getBounds();
  const windowBounds = trayPopoverWindow.getBounds();

  // Position directly centered under tray icon
  const x = Math.round(trayBounds.x + (trayBounds.width / 2) - (windowBounds.width / 2));
  const y = Math.round(trayBounds.y + trayBounds.height + 4);

  trayPopoverWindow.setPosition(x, y, false);
  trayPopoverWindow.show();
  trayPopoverWindow.focus();

  if (!trayPopoverWindow.isDestroyed()) {
    const isWindowVisible = !!(mainWindow && mainWindow.isVisible());
    trayPopoverWindow.webContents.send('popover:update', {
      ...currentPlayback,
      isWindowVisible,
    });
  }
}

function setupTray() {
  if (tray) return;

  const candidatePaths = [
    path.join(__dirname, 'assets/trayTemplate.png'),
    path.join(__dirname, '../build/trayTemplate.png'),
    path.join(process.resourcesPath, 'build/trayTemplate.png'),
  ];

  const trayIconPath = candidatePaths.find((p) => fs.existsSync(p));
  let icon;
  if (trayIconPath) {
    icon = nativeImage.createFromPath(trayIconPath);
    icon.setTemplateImage(true);
  } else {
    const iconPng = path.join(__dirname, '../build/icon.png');
    icon = nativeImage.createFromPath(iconPng).resize({ width: 18, height: 18 });
  }

  tray = new Tray(icon);
  tray.setToolTip('OpenTrack');

  // Left click: Toggle Control Center style mini player popup
  tray.on('click', () => {
    toggleTrayPopover();
  });

  // Right click: Flat context menu with single-click actions
  tray.on('right-click', () => {
    if (trayContextMenu) {
      tray.popUpContextMenu(trayContextMenu);
    }
  });

  tray.on('double-click', () => {
    toggleMainWindow();
  });

  createTrayPopoverWindow();
  updateTrayMenu();
}

function setupTouchBar() {
  if (process.platform !== 'darwin' || !mainWindow) return;

  try {
    touchBarPlayBtn = new TouchBarButton({
      label: '▶ Play',
      backgroundColor: '#1db954',
      click: () => {
        mainWindow?.webContents.send('tray:action', 'toggle');
      },
    });

    const prevBtn = new TouchBarButton({
      label: '⏮ Prev',
      click: () => {
        mainWindow?.webContents.send('tray:action', 'prev');
      },
    });

    const nextBtn = new TouchBarButton({
      label: '⏭ Next',
      click: () => {
        mainWindow?.webContents.send('tray:action', 'next');
      },
    });

    touchBarTitleLabel = new TouchBarLabel({
      label: 'OpenTrack',
    });

    const touchBar = new TouchBar({
      items: [
        prevBtn,
        touchBarPlayBtn,
        nextBtn,
        new TouchBarSpacer({ size: 'small' }),
        touchBarTitleLabel,
      ],
    });

    mainWindow.setTouchBar(touchBar);
  } catch (e) {
    console.warn('TouchBar setup skipped:', e);
  }
}

function registerMediaShortcuts() {
  try {
    globalShortcut.register('MediaPlayPause', () => {
      mainWindow?.webContents.send('tray:action', 'toggle');
    });
    globalShortcut.register('MediaNextTrack', () => {
      mainWindow?.webContents.send('tray:action', 'next');
    });
    globalShortcut.register('MediaPreviousTrack', () => {
      mainWindow?.webContents.send('tray:action', 'prev');
    });
  } catch (e) {
    console.warn('Could not register global media shortcuts:', e);
  }
}

function setupApplicationMenu() {
  if (process.platform !== 'darwin') return;

  const template = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        {
          label: 'Preferences...',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            mainWindow?.webContents.send('navigate:view', 'settings');
            if (mainWindow?.isMinimized()) mainWindow.restore();
            mainWindow?.show();
            mainWindow?.focus();
          },
        },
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
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'Controls',
      submenu: [
        {
          label: 'Play / Pause',
          click: () => mainWindow?.webContents.send('tray:action', 'toggle'),
        },
        {
          label: 'Next Track',
          accelerator: 'CmdOrCtrl+Right',
          click: () => mainWindow?.webContents.send('tray:action', 'next'),
        },
        {
          label: 'Previous Track',
          accelerator: 'CmdOrCtrl+Left',
          click: () => mainWindow?.webContents.send('tray:action', 'prev'),
        },
        { type: 'separator' },
        {
          label: 'Volume Up',
          accelerator: 'CmdOrCtrl+Up',
          click: () => mainWindow?.webContents.send('tray:action', 'volume-up'),
        },
        {
          label: 'Volume Down',
          accelerator: 'CmdOrCtrl+Down',
          click: () => mainWindow?.webContents.send('tray:action', 'volume-down'),
        },
        { type: 'separator' },
        {
          label: 'Sleep Timer',
          submenu: [
            {
              label: '15 Minutes',
              click: () => mainWindow?.webContents.send('player:set-sleep-timer', 15),
            },
            {
              label: '30 Minutes',
              click: () => mainWindow?.webContents.send('player:set-sleep-timer', 30),
            },
            {
              label: '45 Minutes',
              click: () => mainWindow?.webContents.send('player:set-sleep-timer', 45),
            },
            {
              label: '1 Hour',
              click: () => mainWindow?.webContents.send('player:set-sleep-timer', 60),
            },
            {
              label: 'End of Current Track',
              click: () => mainWindow?.webContents.send('player:set-sleep-timer', 'end_of_track'),
            },
            { type: 'separator' },
            {
              label: 'Turn Off Timer',
              click: () => mainWindow?.webContents.send('player:set-sleep-timer', 0),
            },
          ],
        },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        {
          label: 'Close Window',
          accelerator: 'CmdOrCtrl+W',
          click: () => mainWindow?.hide(),
        },
        { role: 'front' },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function updateTrayMenu(status) {
  if (status) {
    currentPlayback = { ...currentPlayback, ...status };
  }

  const isPlaying = !!currentPlayback.isPlaying;
  const trackTitle = currentPlayback.title ? currentPlayback.title : 'OpenTrack Music';
  const trackArtist = currentPlayback.artist ? currentPlayback.artist : 'Ready to play';

  // Update Mac TouchBar live status
  if (touchBarPlayBtn) {
    touchBarPlayBtn.label = isPlaying ? '⏸ Pause' : '▶ Play';
  }
  if (touchBarTitleLabel) {
    touchBarTitleLabel.label = trackTitle ? `${trackTitle} - ${trackArtist}`.substring(0, 32) : 'OpenTrack';
  }

  const isWindowVisible = !!(mainWindow && mainWindow.isVisible());

  // Update Popover window live
  if (trayPopoverWindow && !trayPopoverWindow.isDestroyed()) {
    trayPopoverWindow.webContents.send('popover:update', {
      ...currentPlayback,
      isWindowVisible,
    });
  }

  const menuTemplate = [
    {
      label: trackTitle.length > 36 ? trackTitle.substring(0, 34) + '...' : trackTitle,
      sublabel: trackArtist,
      enabled: false,
    },
    { type: 'separator' },
    {
      label: isPlaying ? '⏸  Pause' : '▶  Play',
      enabled: !!currentPlayback.title,
      click: () => mainWindow?.webContents.send('tray:action', 'toggle'),
    },
    {
      label: '⏮  Previous Song',
      enabled: !!currentPlayback.title,
      click: () => mainWindow?.webContents.send('tray:action', 'prev'),
    },
    {
      label: '⏭  Next Song',
      enabled: !!currentPlayback.title,
      click: () => mainWindow?.webContents.send('tray:action', 'next'),
    },
    { type: 'separator' },
    {
      label: '⏳ Sleep Timer',
      submenu: [
        {
          label: '15 Minutes',
          click: () => mainWindow?.webContents.send('player:set-sleep-timer', 15),
        },
        {
          label: '30 Minutes',
          click: () => mainWindow?.webContents.send('player:set-sleep-timer', 30),
        },
        {
          label: '45 Minutes',
          click: () => mainWindow?.webContents.send('player:set-sleep-timer', 45),
        },
        {
          label: '1 Hour',
          click: () => mainWindow?.webContents.send('player:set-sleep-timer', 60),
        },
        {
          label: 'End of Track',
          click: () => mainWindow?.webContents.send('player:set-sleep-timer', 'end_of_track'),
        },
        { type: 'separator' },
        {
          label: 'Turn Off Timer',
          click: () => mainWindow?.webContents.send('player:set-sleep-timer', 0),
        },
      ],
    },
    { type: 'separator' },
    {
      label: isWindowVisible ? 'Hide OpenTrack Window' : 'Open OpenTrack',
      click: () => {
        toggleMainWindow();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit OpenTrack',
      accelerator: 'CmdOrCtrl+Q',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ];

  trayContextMenu = Menu.buildFromTemplate(menuTemplate);

  if (currentPlayback.title) {
    tray.setToolTip(`${currentPlayback.title} • ${currentPlayback.artist}`);
  } else {
    tray.setToolTip('OpenTrack - Music for Mac');
  }
  try {
    tray.setTitle('');
  } catch (e) {}
}

function startApp() {
  if (process.platform === 'darwin' && app.dock) {
    const iconPng = path.join(__dirname, '../build/icon.png');
    try {
      app.dock.setIcon(iconPng);
    } catch (e) {}
    app.dock.show();
  }

  const mediaHandler = (request) => {
    try {
      let urlPart = request.url.replace(/^(opentrack|dipufy)-media:\/\//, '');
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
      console.error('Error handling media protocol:', e);
      return new Response('File not found', { status: 404 });
    }
  };

  protocol.handle('opentrack-media', mediaHandler);
  protocol.handle('dipufy-media', mediaHandler);

  // Ensure streaming audio requests to YouTube googlevideo CDN are never blocked by Origin / Referer
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['*://*.googlevideo.com/*'] },
    (details, callback) => {
      delete details.requestHeaders['Origin'];
      delete details.requestHeaders['Referer'];
      details.requestHeaders['User-Agent'] =
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
      callback({ cancel: false, requestHeaders: details.requestHeaders });
    }
  );

  session.defaultSession.webRequest.onHeadersReceived(
    { urls: ['*://*.googlevideo.com/*'] },
    (details, callback) => {
      const responseHeaders = { ...details.responseHeaders };
      responseHeaders['Access-Control-Allow-Origin'] = ['*'];
      responseHeaders['Access-Control-Allow-Methods'] = ['GET, HEAD, OPTIONS'];
      responseHeaders['Access-Control-Allow-Headers'] = ['*'];
      callback({ cancel: false, responseHeaders });
    }
  );

  setupIpcHandlers();
  setupApplicationMenu();
  registerMediaShortcuts();
  setupTray();
  createWindow();

  app.on('activate', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    } else {
      createWindow();
    }
    updateTrayMenu();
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
  ipcMain.on('window:close', () => {
    if (!isQuitting && mainWindow) {
      mainWindow.hide();
      updateTrayMenu();
    } else {
      mainWindow?.close();
    }
  });

  // Tray & Playback Sync
  ipcMain.on('player:status-update', (event, status) => {
    updateTrayMenu(status);
  });

  ipcMain.on('tray:action', (event, action, payload) => {
    if (action === 'quit') {
      isQuitting = true;
      app.quit();
      return;
    }
    if (action === 'set-sleep-timer') {
      mainWindow?.webContents.send('player:set-sleep-timer', payload);
      return;
    }
    mainWindow?.webContents.send('tray:action', action, payload);
  });

  ipcMain.on('tray:open-main-window', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    } else {
      createWindow();
    }
    trayPopoverWindow?.hide();
  });

  ipcMain.on('tray:toggle-main-window', () => {
    toggleMainWindow();
    trayPopoverWindow?.hide();
  });

  // Search & Suggestions
  ipcMain.handle('music:search', async (event, query, limit = 20, offset = 0) => {
    return await musicService.searchTracks(query, limit, offset);
  });

  ipcMain.handle('music:getSuggestions', async (event, query) => {
    return await musicService.getSearchSuggestions(query);
  });

  // Streaming URL & Prefetching
  ipcMain.handle('music:getStreamUrl', async (event, trackId, isOfflineMode, queryHint, videoId, forceFresh = false) => {
    return await musicService.getStreamUrl(trackId, isOfflineMode, queryHint, videoId, forceFresh);
  });

  ipcMain.handle('music:prefetchStream', async (event, trackId, isOfflineMode, queryHint, videoId) => {
    return await musicService.prefetchStream(trackId, isOfflineMode, queryHint, videoId);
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

  // Fast Unified Initial Data for instantaneous startup
  ipcMain.handle('music:getInitialData', async () => {
    const downloadedTracks = musicService.getDownloadedTracks();
    const storageStats = musicService.getStorageStats();
    const playlists = musicService.getPlaylists();
    const likedSongs = musicService.getLikedSongs();
    const settings = musicService.readJson('settings.json') || {};
    return {
      downloadedTracks,
      storageStats,
      playlists,
      likedSongs,
      settings,
    };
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

  ipcMain.handle('music:recognizeAudio', async (event, audioData) => {
    return await musicService.recognizeAudio(audioData);
  });

  ipcMain.handle('music:transcribeVoiceQuery', async (event, audioData, customApiKey) => {
    return await musicService.transcribeVoiceQuery(audioData, customApiKey);
  });

  ipcMain.handle('music:getChart', async (event, chartId, forceFresh) => {
    return await musicService.getChart(chartId, forceFresh);
  });

  ipcMain.handle('music:getHomeCharts', async (event, forceFresh) => {
    return await musicService.getHomeCharts(forceFresh);
  });

  // Playlists
  ipcMain.handle('playlists:getAll', async () => {
    return musicService.getPlaylists();
  });

  ipcMain.handle('playlists:create', async (event, name, description, cover) => {
    return musicService.createPlaylist(name, description, cover);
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

  ipcMain.handle('playlists:parseUrl', async (event, url) => {
    return await musicService.parsePlaylistFromUrl(url);
  });

  ipcMain.handle('playlists:import', async (event, data) => {
    return musicService.saveImportedPlaylist(data);
  });

  // Liked songs
  ipcMain.handle('liked:getAll', async () => {
    return musicService.getLikedSongs();
  });

  ipcMain.handle('liked:toggle', async (event, track) => {
    return musicService.toggleLikeSong(track);
  });

  // Lyrics
  ipcMain.handle('music:getLyrics', async (event, trackOrId, title, artist, duration = 210, forceAI = false) => {
    return await musicService.getLyrics(trackOrId, title, artist, duration, forceAI);
  });

  ipcMain.handle('music:generateAILyrics', async (event, title, artist, duration = 210, customApiKey = null, trackId = null) => {
    return await musicService.generateAILyrics(title, artist, duration, customApiKey, trackId);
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

  // Directory Selection
  ipcMain.handle('music:selectDownloadDirectory', async () => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Select OpenTrack Download Directory',
        properties: ['openDirectory', 'createDirectory'],
        defaultPath: musicService.downloadsDir,
      });
      if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
        const newPath = result.filePaths[0];
        musicService.downloadsDir = newPath;
        const current = musicService.readJson('settings.json') || {};
        musicService.writeJson('settings.json', { ...current, storagePath: newPath });
        return { success: true, path: newPath };
      }
      return { success: false, canceled: true };
    } catch (err) {
      console.error('Failed to select directory:', err);
      return { success: false, error: err.message };
    }
  });

  // Safe Cache Clearing (Never deletes downloaded music or playlists)
  ipcMain.handle('music:clearCache', async () => {
    try {
      if (session && session.defaultSession) {
        await session.defaultSession.clearCache();
      }
      musicService.writeJson('lyrics_cache.json', {});
      musicService.writeJson('stream_cache.json', {});
      musicService.streamCache.clear();
      musicService.searchCache.clear();
      return { success: true };
    } catch (err) {
      console.error('Error clearing cache:', err);
      return { success: false, error: err.message };
    }
  });

  // Playback History
  ipcMain.handle('music:getHistory', async () => {
    try {
      return musicService.getHistory();
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle('music:addToHistory', async (e, track) => {
    try {
      return musicService.addToHistory(track);
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle('music:clearHistory', async () => {
    try {
      return musicService.clearHistory();
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Reset Settings to Default (Never touches library or playlists)
  ipcMain.handle('music:resetSettings', async () => {
    try {
      const defaults = {
        downloadQuality: '320',
        audioFormat: 'mp3',
        storagePath: musicService.downloadsDir,
        volume: 0.8,
        autoplay: true,
        crossfade: 0,
        normalizeVolume: false,
        rememberPosition: true,
        streamingQuality: 'auto',
        theme: 'dark',
        ambientBackground: true,
        accentColor: 'green',
        ambientTheme: 'default',
        launchAtLogin: false,
        geminiApiKey: '',
        autoAILyrics: true,
        preferredModel: 'gemini-2.5-flash',
      };
      musicService.writeJson('settings.json', defaults);
      if (app.setLoginItemSettings) {
        app.setLoginItemSettings({ openAtLogin: false });
      }
      return { success: true, settings: defaults };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Login Item Settings (macOS Auto-Start)
  ipcMain.handle('app:getLoginItemSettings', async () => {
    try {
      if (app.getLoginItemSettings) {
        return app.getLoginItemSettings();
      }
      return { openAtLogin: false };
    } catch (e) {
      return { openAtLogin: false };
    }
  });

  ipcMain.handle('app:setLoginItemSettings', async (event, openAtLogin) => {
    try {
      if (app.setLoginItemSettings) {
        app.setLoginItemSettings({
          openAtLogin: Boolean(openAtLogin),
          openAsHidden: false,
        });
        return { success: true, openAtLogin: Boolean(openAtLogin) };
      }
      return { success: false, error: 'Not supported on this platform' };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });
}

module.exports = { setupIpcHandlers };
