const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isMac: process.platform === 'darwin',

  // Music operations
  searchTracks: (query) => ipcRenderer.invoke('music:search', query),
  getStreamUrl: (trackId, isOfflineMode) => ipcRenderer.invoke('music:getStreamUrl', trackId, isOfflineMode),
  downloadTrack: (track) => ipcRenderer.invoke('music:downloadTrack', track),
  deleteDownloadedTrack: (trackId) => ipcRenderer.invoke('music:deleteDownloadedTrack', trackId),
  getDownloadedTracks: () => ipcRenderer.invoke('music:getDownloadedTracks'),
  getStorageStats: () => ipcRenderer.invoke('music:getStorageStats'),
  openDownloadsFolder: () => ipcRenderer.invoke('music:openDownloadsFolder'),

  // Playlists
  getPlaylists: () => ipcRenderer.invoke('playlists:getAll'),
  createPlaylist: (name, description) => ipcRenderer.invoke('playlists:create', name, description),
  deletePlaylist: (playlistId) => ipcRenderer.invoke('playlists:delete', playlistId),
  addTrackToPlaylist: (playlistId, track) => ipcRenderer.invoke('playlists:addTrack', playlistId, track),
  removeTrackFromPlaylist: (playlistId, trackId) => ipcRenderer.invoke('playlists:removeTrack', playlistId, trackId),

  // Liked Songs
  getLikedSongs: () => ipcRenderer.invoke('liked:getAll'),
  toggleLikeSong: (track) => ipcRenderer.invoke('liked:toggle', track),

  // Lyrics
  getLyrics: (title, artist) => ipcRenderer.invoke('music:getLyrics', title, artist),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (settings) => ipcRenderer.invoke('settings:update', settings),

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

  // Window Controls
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
});
