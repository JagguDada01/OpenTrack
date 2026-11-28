import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiBridge } from '../services/apiBridge';

const LibraryContext = createContext(null);

export function LibraryProvider({ children }) {
  const [playlists, setPlaylists] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_cached_playlists');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [likedSongs, setLikedSongs] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_cached_liked');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [downloadedTracks, setDownloadedTracks] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_cached_downloads');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [recentTracks, setRecentTracks] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_cached_history');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [storageStats, setStorageStats] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_cached_storage');
      return saved ? JSON.parse(saved) : { count: 0, totalFormatted: '0 MB', downloadPath: '' };
    } catch { return { count: 0, totalFormatted: '0 MB', downloadPath: '' }; }
  });
  const [downloadProgressMap, setDownloadProgressMap] = useState({}); // trackId -> { progress, speed, eta, status }
  const [isDownloadingAny, setIsDownloadingAny] = useState(false);

  const downloadQueueRef = React.useRef([]);
  const activeDownloadsCountRef = React.useRef(0);
  const MAX_CONCURRENT_DOWNLOADS = 2;

  const api = apiBridge;

  const refreshLibrary = useCallback(async () => {
    if (!api) return;
    try {
      const tracks = await api.getDownloadedTracks();
      const safeTracks = tracks || [];
      setDownloadedTracks(safeTracks);
      try { localStorage.setItem('opentrack_cached_downloads', JSON.stringify(safeTracks)); } catch {}

      const stats = await api.getStorageStats();
      const safeStats = stats || { count: 0, totalFormatted: '0 MB', downloadPath: '' };
      setStorageStats(safeStats);
      try { localStorage.setItem('opentrack_cached_storage', JSON.stringify(safeStats)); } catch {}
    } catch (e) {
      console.error('Error refreshing library:', e);
    }
  }, [api]);

  const refreshPlaylists = useCallback(async () => {
    if (!api) return;
    try {
      const pls = await api.getPlaylists();
      const safePls = pls || [];
      setPlaylists(safePls);
      try { localStorage.setItem('opentrack_cached_playlists', JSON.stringify(safePls)); } catch {}
    } catch (e) {
      console.error('Error refreshing playlists:', e);
    }
  }, [api]);

  const refreshLikedSongs = useCallback(async () => {
    if (!api) return;
    try {
      const liked = await api.getLikedSongs();
      const safeLiked = liked || [];
      setLikedSongs(safeLiked);
      try { localStorage.setItem('opentrack_cached_liked', JSON.stringify(safeLiked)); } catch {}
    } catch (e) {
      console.error('Error refreshing liked songs:', e);
    }
  }, [api]);

  const refreshRecents = useCallback(async () => {
    if (!api) return;
    try {
      const recents = await api.getHistory();
      const safeRecents = recents || [];
      setRecentTracks(safeRecents);
      try { localStorage.setItem('opentrack_cached_history', JSON.stringify(safeRecents)); } catch {}
    } catch (e) {
      console.error('Error refreshing recents:', e);
    }
  }, [api]);

  const addTrackToHistory = useCallback(async (track) => {
    if (!api || !track) return;
    try {
      const updated = await api.addToHistory(track);
      if (updated && Array.isArray(updated)) {
        setRecentTracks(updated);
        try { localStorage.setItem('opentrack_cached_history', JSON.stringify(updated)); } catch {}
      }
    } catch (e) {
      console.error('Error adding track to history:', e);
    }
  }, [api]);

  const clearPlaybackHistory = useCallback(async () => {
    if (!api) return;
    try {
      await api.clearHistory();
      setRecentTracks([]);
      try { localStorage.removeItem('opentrack_cached_history'); } catch {}
    } catch (e) {
      console.error('Error clearing playback history:', e);
    }
  }, [api]);

  const processDownloadQueue = useCallback(() => {
    if (!api) return;
    while (activeDownloadsCountRef.current < MAX_CONCURRENT_DOWNLOADS && downloadQueueRef.current.length > 0) {
      const track = downloadQueueRef.current.shift();
      if (!track || !track.id) continue;
      activeDownloadsCountRef.current += 1;
      setIsDownloadingAny(true);
      setDownloadProgressMap((prev) => ({
        ...prev,
        [track.id]: { trackId: track.id, progress: 1, status: 'starting' },
      }));

      api.downloadTrack(track).catch((err) => {
        console.error('Download error for queued track:', track.id, err);
        activeDownloadsCountRef.current = Math.max(0, activeDownloadsCountRef.current - 1);
        setDownloadProgressMap((prev) => {
          const next = { ...prev };
          delete next[track.id];
          setIsDownloadingAny(Object.keys(next).length > 0 || downloadQueueRef.current.length > 0);
          return next;
        });
        processDownloadQueue();
      });
    }
  }, [api]);

  useEffect(() => {
    // 1. Single blazing fast unified startup IPC call
    api.getInitialData()
      .then((data) => {
        if (!data) return;
        if (data.downloadedTracks) {
          setDownloadedTracks(data.downloadedTracks);
          try { localStorage.setItem('opentrack_cached_downloads', JSON.stringify(data.downloadedTracks)); } catch {}
        }
        if (data.storageStats) {
          setStorageStats(data.storageStats);
          try { localStorage.setItem('opentrack_cached_storage', JSON.stringify(data.storageStats)); } catch {}
        }
        if (data.playlists) {
          setPlaylists(data.playlists);
          try { localStorage.setItem('opentrack_cached_playlists', JSON.stringify(data.playlists)); } catch {}
        }
        if (data.likedSongs) {
          setLikedSongs(data.likedSongs);
          try { localStorage.setItem('opentrack_cached_liked', JSON.stringify(data.likedSongs)); } catch {}
        }
      })
      .catch(() => {
        refreshLibrary();
        refreshPlaylists();
        refreshLikedSongs();
      });

    refreshRecents();

    if (!api) return;

    // Listen for download events from main process
    const unsubProgress = api.onDownloadProgress((data) => {
      setDownloadProgressMap((prev) => ({
        ...prev,
        [data.trackId]: data,
      }));
      setIsDownloadingAny(true);
    });

    const unsubComplete = api.onDownloadComplete((data) => {
      const finishedId = data.id || data.trackId;
      activeDownloadsCountRef.current = Math.max(0, activeDownloadsCountRef.current - 1);
      setDownloadProgressMap((prev) => {
        const next = { ...prev };
        delete next[finishedId];
        setIsDownloadingAny(Object.keys(next).length > 0 || downloadQueueRef.current.length > 0);
        return next;
      });
      refreshLibrary();
      processDownloadQueue();
    });

    const unsubError = api.onDownloadError((data) => {
      activeDownloadsCountRef.current = Math.max(0, activeDownloadsCountRef.current - 1);
      setDownloadProgressMap((prev) => {
        const next = { ...prev };
        delete next[data.trackId];
        setIsDownloadingAny(Object.keys(next).length > 0 || downloadQueueRef.current.length > 0);
        return next;
      });
      processDownloadQueue();
      console.error('Download error:', data.error);
    });

    return () => {
      if (unsubProgress) unsubProgress();
      if (unsubComplete) unsubComplete();
      if (unsubError) unsubError();
    };
  }, [api, refreshLibrary, refreshPlaylists, refreshLikedSongs, processDownloadQueue]);

  // Check if track is liked
  const isLiked = useCallback((trackId) => {
    return likedSongs.some((t) => t.id === trackId);
  }, [likedSongs]);

  // Check if track is downloaded
  const isDownloaded = useCallback((trackId) => {
    return downloadedTracks.some((t) => t.id === trackId && t.isDownloaded);
  }, [downloadedTracks]);

  // Download track (queued)
  const downloadTrack = useCallback((track) => {
    if (!api || !track || !track.id) return;
    if (downloadProgressMap[track.id] || isDownloaded(track.id)) return;
    if (downloadQueueRef.current.some((t) => t.id === track.id)) return;

    downloadQueueRef.current.push(track);
    setDownloadProgressMap((prev) => ({
      ...prev,
      [track.id]: { trackId: track.id, progress: 0, status: 'queued' },
    }));
    setIsDownloadingAny(true);
    processDownloadQueue();
  }, [api, downloadProgressMap, isDownloaded, processDownloadQueue]);

  // Download multiple tracks (queued batch)
  const downloadTracks = useCallback((tracks) => {
    if (!api || !Array.isArray(tracks)) return;
    let added = 0;
    tracks.forEach((track) => {
      if (!track || !track.id) return;
      if (downloadProgressMap[track.id] || isDownloaded(track.id)) return;
      if (downloadQueueRef.current.some((t) => t.id === track.id)) return;

      downloadQueueRef.current.push(track);
      added++;
      setDownloadProgressMap((prev) => ({
        ...prev,
        [track.id]: { trackId: track.id, progress: 0, status: 'queued' },
      }));
    });
    if (added > 0) {
      setIsDownloadingAny(true);
      processDownloadQueue();
    }
  }, [api, downloadProgressMap, isDownloaded, processDownloadQueue]);

  // Delete downloaded track
  const deleteDownloadedTrack = async (trackId) => {
    if (!api) return;
    downloadQueueRef.current = downloadQueueRef.current.filter((t) => t.id !== trackId);
    try {
      await api.deleteDownloadedTrack(trackId);
      await refreshLibrary();
    } catch (e) {
      console.error('Delete download failed:', e);
    }
  };

  // Toggle like
  const toggleLike = async (track) => {
    if (!api) return;
    try {
      const result = await api.toggleLikeSong(track);
      if (result && result.likedSongs) {
        setLikedSongs(result.likedSongs);
      }
    } catch (e) {
      console.error('Toggle like failed:', e);
    }
  };

  // Playlist actions
  const createPlaylist = async (name, description, cover) => {
    if (!api) return;
    const newPl = await api.createPlaylist(name, description, cover);
    await refreshPlaylists();
    return newPl;
  };

  const importPlaylist = async (data) => {
    if (!api) return;
    const newPl = await api.importPlaylist(data);
    await refreshPlaylists();
    return newPl;
  };

  const deletePlaylist = async (playlistId) => {
    if (!api) return;
    await api.deletePlaylist(playlistId);
    await refreshPlaylists();
  };

  const addTrackToPlaylist = async (playlistId, track) => {
    if (!api) return;
    await api.addTrackToPlaylist(playlistId, track);
    await refreshPlaylists();
  };

  const removeTrackFromPlaylist = async (playlistId, trackId) => {
    if (!api) return;
    await api.removeTrackFromPlaylist(playlistId, trackId);
    await refreshPlaylists();
  };

  const openDownloadsFolder = async () => {
    if (api) await api.openDownloadsFolder();
  };

  return (
    <LibraryContext.Provider
      value={{
        playlists,
        likedSongs,
        downloadedTracks,
        recentTracks,
        storageStats,
        downloadProgressMap,
        isDownloadingAny,
        isLiked,
        isDownloaded,
        downloadTrack,
        downloadTracks,
        deleteDownloadedTrack,
        toggleLike,
        createPlaylist,
        importPlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        openDownloadsFolder,
        refreshLibrary,
        refreshPlaylists,
        refreshLikedSongs,
        refreshRecents,
        addTrackToHistory,
        clearPlaybackHistory,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const context = useContext(LibraryContext);
  if (!context) throw new Error('useLibrary must be used within LibraryProvider');
  return context;
}
