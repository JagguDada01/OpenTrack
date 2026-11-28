const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isMac: process.platform === 'darwin',

  // Music operations
  searchTracks: (query, limit = 20, offset = 0) => ipcRenderer.invoke('music:search', query, limit, offset),
  getSearchSuggestions: (query) => ipcRenderer.invoke('music:getSuggestions', query),
  getStreamUrl: (trackId, isOfflineMode, queryHint, videoId, forceFresh) => ipcRenderer.invoke('music:getStreamUrl', trackId, isOfflineMode, queryHint, videoId, forceFresh),
  prefetchStream: (trackId, isOfflineMode, queryHint, videoId) => ipcRenderer.invoke('music:prefetchStream', trackId, isOfflineMode, queryHint, videoId),
  downloadTrack: (track) => ipcRenderer.invoke('music:downloadTrack', track),
  deleteDownloadedTrack: (trackId) => ipcRenderer.invoke('music:deleteDownloadedTrack', trackId),
  getDownloadedTracks: () => ipcRenderer.invoke('music:getDownloadedTracks'),
  getStorageStats: () => ipcRenderer.invoke('music:getStorageStats'),
  getInitialData: () => ipcRenderer.invoke('music:getInitialData'),
  openDownloadsFolder: () => ipcRenderer.invoke('music:openDownloadsFolder'),
  recognizeAudio: (audioData) => ipcRenderer.invoke('music:recognizeAudio', audioData),
  transcribeVoiceQuery: (audioData, customApiKey) => ipcRenderer.invoke('music:transcribeVoiceQuery', audioData, customApiKey),
  getChart: (chartId, forceFresh) => ipcRenderer.invoke('music:getChart', chartId, forceFresh),
  getHomeCharts: (forceFresh) => ipcRenderer.invoke('music:getHomeCharts', forceFresh),

  // Playlists
  getPlaylists: () => ipcRenderer.invoke('playlists:getAll'),
  createPlaylist: (name, description, cover) => ipcRenderer.invoke('playlists:create', name, description, cover),
  deletePlaylist: (playlistId) => ipcRenderer.invoke('playlists:delete', playlistId),
  addTrackToPlaylist: (playlistId, track) => ipcRenderer.invoke('playlists:addTrack', playlistId, track),
  removeTrackFromPlaylist: (playlistId, trackId) => ipcRenderer.invoke('playlists:removeTrack', playlistId, trackId),
  parsePlaylistUrl: (url) => ipcRenderer.invoke('playlists:parseUrl', url),
  importPlaylist: (data) => ipcRenderer.invoke('playlists:import', data),

  // Liked Songs
  getLikedSongs: () => ipcRenderer.invoke('liked:getAll'),
  toggleLikeSong: (track) => ipcRenderer.invoke('liked:toggle', track),
  toggleLike: (track) => ipcRenderer.invoke('liked:toggle', track),

  // Lyrics
  getLyrics: (trackOrId, title, artist, duration = 210, forceAI = false) => ipcRenderer.invoke('music:getLyrics', trackOrId, title, artist, duration, forceAI),
  generateAILyrics: (title, artist, duration = 210, customApiKey = null, trackId = null) => ipcRenderer.invoke('music:generateAILyrics', title, artist, duration, customApiKey, trackId),

  // Settings & Storage Actions
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (settings) => ipcRenderer.invoke('settings:update', settings),
  selectDownloadDirectory: () => ipcRenderer.invoke('music:selectDownloadDirectory'),
  clearCache: () => ipcRenderer.invoke('music:clearCache'),
  getHistory: () => ipcRenderer.invoke('music:getHistory'),
  addToHistory: (track) => ipcRenderer.invoke('music:addToHistory', track),
  clearHistory: () => ipcRenderer.invoke('music:clearHistory'),
  resetSettings: () => ipcRenderer.invoke('music:resetSettings'),
  getLoginItemSettings: () => ipcRenderer.invoke('app:getLoginItemSettings'),
  setLoginItemSettings: (openAtLogin) => ipcRenderer.invoke('app:setLoginItemSettings', openAtLogin),

  // Events / Listeners
  onDownloadProgress: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('download:progress', subscription);
    return () => ipcRenderer.removeListener('download:progress', subscription);
  },
  onDownloadComplete: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('download:complete', subscription);
    return () => ipcRenderer.removeListener('download:complete', subscription);
  },
  onDownloadError: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('download:error', subscription);
    return () => ipcRenderer.removeListener('download:error', subscription);
  },

  // Window & System Tray Controls
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  openMainWindow: () => ipcRenderer.send('tray:open-main-window'),
  toggleMainWindow: () => ipcRenderer.send('tray:toggle-main-window'),
  updatePlaybackStatus: (status) => ipcRenderer.send('player:status-update', status),
  sendTrayAction: (action, payload) => ipcRenderer.send('tray:action', action, payload),
  onPopoverUpdate: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('popover:update', subscription);
    return () => ipcRenderer.removeListener('popover:update', subscription);
  },
  onTrayAction: (callback) => {
    const subscription = (event, action, payload) => callback(action, payload);
    ipcRenderer.on('tray:action', subscription);
    return () => ipcRenderer.removeListener('tray:action', subscription);
  },
  onSleepTimerAction: (callback) => {
    const subscription = (event, minutes) => callback(minutes);
    ipcRenderer.on('player:set-sleep-timer', subscription);
    return () => ipcRenderer.removeListener('player:set-sleep-timer', subscription);
  },
  onNavigateView: (callback) => {
    const subscription = (event, view) => callback(view);
    ipcRenderer.on('navigate:view', subscription);
    return () => ipcRenderer.removeListener('navigate:view', subscription);
  },
});
