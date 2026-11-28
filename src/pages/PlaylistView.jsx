import React, { useState, useEffect, useCallback } from 'react';
import { Play, ArrowDownToLine, Trash2, ListMusic, Sparkles, RefreshCw, Loader2, Trophy } from 'lucide-react';
import SongRow from '../components/SongRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { getCuratedPlaylistById } from '../data/curatedPlaylists';
import { apiBridge } from '../services/apiBridge';

export default function PlaylistView({ playlistId, setView }) {
  const { playlists, downloadTrack, downloadTracks, isDownloaded, deletePlaylist } = useLibrary();
  const { playTrack, prefetchTrack } = usePlayer();

  const [dynamicChart, setDynamicChart] = useState(null);
  const [isLoadingChart, setIsLoadingChart] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadChart = useCallback(async (forceFresh = false) => {
    const isUserPlaylist = playlists.some((p) => p.id === playlistId);
    if (isUserPlaylist) return;

    if (forceFresh) setIsRefreshing(true);
    else setIsLoadingChart(true);

    try {
      const chart = await apiBridge.getChart(playlistId, forceFresh);
      if (chart && chart.tracks && chart.tracks.length > 0) {
        setDynamicChart(chart);
      }
    } catch (err) {
      console.warn('Could not fetch dynamic chart:', err);
    } finally {
      setIsLoadingChart(false);
      setIsRefreshing(false);
    }
  }, [playlistId, playlists]);

  useEffect(() => {
    loadChart(false);
  }, [loadChart]);

  const playlist = playlists.find((p) => p.id === playlistId) || dynamicChart || getCuratedPlaylistById(playlistId);

  useEffect(() => {
    if (playlist && playlist.tracks && playlist.tracks.length > 0 && prefetchTrack) {
      prefetchTrack(playlist.tracks[0]);
      if (playlist.tracks[1]) {
        setTimeout(() => prefetchTrack(playlist.tracks[1]), 800);
      }
    }
  }, [playlist, prefetchTrack]);

  if (isLoadingChart && !playlist) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-12 text-[#a7a7a7] space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#1ed760]" />
        <div>
          <h3 className="text-white font-bold text-sm">Loading Live Chart Rankings...</h3>
          <p className="text-xs text-[#777] mt-1">Fetching the latest official tracks and positions</p>
        </div>
      </div>
    );
  }

  if (!playlist) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#777]">
        <p>Playlist not found.</p>
        <button
          onClick={() => setView('home')}
          className="mt-4 px-4 py-2 rounded-full bg-[#242424] text-white text-xs font-semibold cursor-pointer"
        >
          Return to Home
        </button>
      </div>
    );
  }

  const tracks = playlist.tracks || [];

  const handlePlayAll = () => {
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    }
  };

  const handleDownloadAll = () => {
    const toDownload = tracks.filter((t) => !isDownloaded(t.id));
    if (toDownload.length > 0) {
      downloadTracks ? downloadTracks(toDownload) : toDownload.forEach((t) => downloadTrack(t));
    }
  };

  const isChart = playlist.isDynamicChart || playlistId.includes('top_') || playlistId.includes('chart');

  return (
    <div className="flex-1 overflow-y-auto select-none max-w-full overflow-x-hidden">
      {/* Hero Header */}
      <div className="bg-gradient-to-b from-[#2b3a42] via-[#1a2327] to-[#121212] px-4 md:px-8 pt-6 md:pt-8 pb-4 md:pb-6 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 md:gap-6">
          {playlist.cover ? (
            <img
              src={playlist.cover}
              alt={playlist.name}
              className="w-24 h-24 sm:w-36 sm:h-36 md:w-48 md:h-48 rounded-xl object-cover shadow-2xl shrink-0"
            />
          ) : (
            <div className="w-24 h-24 sm:w-36 sm:h-36 md:w-48 md:h-48 rounded-xl bg-[#282828] shadow-2xl flex items-center justify-center shrink-0">
              <ListMusic className="w-12 h-12 md:w-20 md:h-20 text-[#a7a7a7]" />
            </div>
          )}

          <div className="space-y-1.5 md:space-y-2 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              {playlist.badge && (
                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${playlist.badgeColor || 'bg-[#1ed760] text-black'}`}>
                  {playlist.badge}
                </span>
              )}
              <span className="text-[10px] md:text-xs uppercase font-extrabold tracking-wider text-[#1ed760] flex items-center gap-1.5">
                {playlist.source ? (
                  `Imported from ${playlist.source === 'spotify' ? 'Spotify' : playlist.source === 'youtube' ? 'YouTube' : playlist.source === 'apple' ? 'Apple Music' : playlist.source}`
                ) : isChart ? (
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#1ed760] animate-pulse" />
                    <span>Official Live Chart • Updated Daily</span>
                  </span>
                ) : (
                  <span className="text-slate-300">Playlist</span>
                )}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
              {playlist.name}
            </h1>
            {playlist.description && (
              <p className="text-xs text-white/70 max-w-xl">
                {playlist.description}
              </p>
            )}
            <div className="flex items-center gap-2 md:gap-3 text-xs text-[#d1d5db] pt-1">
              <span className="font-bold text-white">OpenTrack</span>
              <span>•</span>
              <span>{tracks.length} songs</span>
              <span>•</span>
              <span className="text-[#a7a7a7]">
                {Math.floor(tracks.reduce((a, t) => a + (t.duration || 0), 0) / 3600) > 0
                  ? `about ${Math.floor(tracks.reduce((a, t) => a + (t.duration || 0), 0) / 3600)} hr ${Math.floor((tracks.reduce((a, t) => a + (t.duration || 0), 0) % 3600) / 60)} min`
                  : `${Math.floor(tracks.reduce((a, t) => a + (t.duration || 0), 0) / 60)} min`}
              </span>
              {isChart && (
                <>
                  <span>•</span>
                  <span className="text-emerald-400 font-semibold text-[11px]">Ranked #1 to #{tracks.length}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-3 md:px-8 py-4 md:py-6 space-y-4 md:space-y-6 max-w-full overflow-x-hidden">
        {/* Actions Bar */}
        <div className="flex items-center gap-4 flex-wrap">
          <button
            onClick={handlePlayAll}
            disabled={tracks.length === 0}
            className="w-14 h-14 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition disabled:opacity-40 cursor-pointer"
            title="Play playlist"
          >
            <Play className="w-6 h-6 fill-black ml-0.5" />
          </button>

          {isChart && (
            <button
              onClick={() => loadChart(true)}
              disabled={isRefreshing}
              className="px-4 py-2.5 rounded-full bg-[#242424] hover:bg-[#2e2e2e] text-white text-xs font-semibold flex items-center gap-2 transition border border-white/10 cursor-pointer"
              title="Refresh live chart rankings from official source"
            >
              <RefreshCw className={`w-4 h-4 text-[#1db954] ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Updating Live Rankings...' : 'Refresh Live Chart'}</span>
            </button>
          )}

          {tracks.length > 0 && (
            <button
              onClick={handleDownloadAll}
              className="px-4 py-2.5 rounded-full bg-[#242424] hover:bg-[#2e2e2e] text-white text-xs font-semibold flex items-center gap-2 transition border border-white/10 cursor-pointer"
              title="Download all songs in this playlist for offline listening"
            >
              <ArrowDownToLine className="w-4 h-4 text-[#1db954]" />
              <span>Download Offline</span>
            </button>
          )}

          {playlist.id.startsWith('pl_') && (
            <button
              onClick={() => {
                if (confirm(`Delete playlist "${playlist.name}"?`)) {
                  deletePlaylist(playlist.id);
                  setView('home');
                }
              }}
              className="text-[#a7a7a7] hover:text-red-400 p-2 rounded-full hover:bg-[#282828] transition cursor-pointer"
              title="Delete Playlist"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Songs List */}
        {tracks.length === 0 ? (
          <div className="text-center py-20 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#181818] flex items-center justify-center mx-auto text-[#777]">
              <ListMusic className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">This chart has no tracks loaded yet</h3>
              <p className="text-xs text-[#a7a7a7] mt-1 max-w-sm mx-auto">
                Click refresh to fetch the latest songs from the live feeds.
              </p>
            </div>
            <button
              onClick={() => loadChart(true)}
              className="px-6 py-2.5 rounded-full bg-[#1db954] text-black font-bold text-xs hover:scale-105 active:scale-95 transition cursor-pointer"
            >
              Refresh Chart
            </button>
          </div>
        ) : (
          <div>
            <div className="hidden md:grid grid-cols-[16px_4fr_3fr_2fr_minmax(120px,1fr)] gap-4 px-4 py-2 text-xs font-semibold text-[#a7a7a7] border-b border-[#282828] uppercase tracking-wider">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span>Status</span>
              <span className="text-right">Duration</span>
            </div>
            <div className="divide-y divide-transparent mt-2">
              {tracks.map((t, idx) => (
                <SongRow
                  key={t.id || `track_${idx}`}
                  track={t}
                  index={idx}
                  playlist={tracks}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
