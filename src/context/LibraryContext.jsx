import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const LibraryContext = createContext(null);

export function LibraryProvider({ children }) {
  const [playlists, setPlaylists] = useState([]);
  const [likedSongs, setLikedSongs] = useState([]);
  const [downloadedTracks, setDownloadedTracks] = useState([]);
  const [storageStats, setStorageStats] = useState({ count: 0, totalFormatted: '0 MB', downloadPath: '' });
  const [downloadProgressMap, setDownloadProgressMap] = useState({}); // trackId -> { progress, speed, eta, status }
  const [isOfflineOnly, setIsOfflineOnly] = useState(false);
  const [isDownloadingAny, setIsDownloadingAny] = useState(false);

  const api = window.electronAPI;

  const refreshLibrary = useCallback(async () => {
    if (!api) return;
    try {
      const tracks = await api.getDownloadedTracks();
      setDownloadedTracks(tracks || []);
      const stats = await api.getStorageStats();
      setStorageStats(stats || { count: 0, totalFormatted: '0 MB', downloadPath: '' });
    } catch (e) {
      console.error('Error refreshing library:', e);
    }
  }, [api]);

  const refreshPlaylists = useCallback(async () => {
    if (!api) return;
    try {
      const pls = await api.getPlaylists();
      setPlaylists(pls || []);
    } catch (e) {
      console.error('Error refreshing playlists:', e);
    }
  }, [api]);

  const refreshLikedSongs = useCallback(async () => {
    if (!api) return;
    try {
      const liked = await api.getLikedSongs();
      setLikedSongs(liked || []);
    } catch (e) {
      console.error('Error refreshing liked songs:', e);
    }
  }, [api]);

  useEffect(() => {
    refreshLibrary();
    refreshPlaylists();
    refreshLikedSongs();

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
      setDownloadProgressMap((prev) => {
        const next = { ...prev };
        delete next[data.id || data.trackId];
        return next;
      });
      refreshLibrary();
      setIsDownloadingAny(false);
    });

    const unsubError = api.onDownloadError((data) => {
      setDownloadProgressMap((prev) => {
        const next = { ...prev };
        delete next[data.trackId];
        return next;
      });
      setIsDownloadingAny(false);
      console.error('Download error:', data.error);
    });

    return () => {
      if (unsubProgress) unsubProgress();
      if (unsubComplete) unsubComplete();
      if (unsubError) unsubError();
    };
  }, [api, refreshLibrary, refreshPlaylists, refreshLikedSongs]);

  // Check if track is liked
  const isLiked = useCallback((trackId) => {
    return likedSongs.some((t) => t.id === trackId);
  }, [likedSongs]);

  // Check if track is downloaded
  const isDownloaded = useCallback((trackId) => {
    return downloadedTracks.some((t) => t.id === trackId && t.isDownloaded);
  }, [downloadedTracks]);

  // Download track
  const downloadTrack = async (track) => {
    if (!api) return;
    setDownloadProgressMap((prev) => ({
      ...prev,
      [track.id]: { trackId: track.id, progress: 1, status: 'starting' },
    }));
    try {
      await api.downloadTrack(track);
    } catch (e) {
      console.error('Download failed:', e);
    }
  };

  // Delete downloaded track
  const deleteDownloadedTrack = async (trackId) => {
    if (!api) return;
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
  const createPlaylist = async (name, description) => {
    if (!api) return;
    const newPl = await api.createPlaylist(name, description);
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

  const toggleOfflineOnly = () => {
    setIsOfflineOnly((prev) => !prev);
  };

  return (
    <LibraryContext.Provider
      value={{
        playlists,
        likedSongs,
        downloadedTracks,
        storageStats,
        downloadProgressMap,
        isDownloadingAny,
        isOfflineOnly,
        isLiked,
        isDownloaded,
        downloadTrack,
        deleteDownloadedTrack,
        toggleLike,
        createPlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        openDownloadsFolder,
        toggleOfflineOnly,
        refreshLibrary,
        refreshPlaylists,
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
