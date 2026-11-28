import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Play,
  FolderOpen,
  Search,
  HardDrive,
  Trash2,
  CheckCircle2,
  Sparkles,
  Music2
} from 'lucide-react';
import SongRow from '../components/SongRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { isElectron } from '../services/apiBridge';

export default function DownloadedView({ setView }) {
  const {
    downloadedTracks,
    storageStats,
    openDownloadsFolder,
    refreshLibrary
  } = useLibrary();

  const { playTrack } = usePlayer();
  const [filterQuery, setFilterQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'title' | 'artist' | 'size'

  // Filter & sort
  const filtered = downloadedTracks.filter((t) => {
    if (!filterQuery) return true;
    const q = filterQuery.toLowerCase();
    return (
      (t.title && t.title.toLowerCase().includes(q)) ||
      (t.artist && t.artist.toLowerCase().includes(q)) ||
      (t.album && t.album.toLowerCase().includes(q))
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
    if (sortBy === 'artist') return (a.artist || '').localeCompare(b.artist || '');
    if (sortBy === 'size') return (b.fileSize || 0) - (a.fileSize || 0);
    // default recent
    return new Date(b.downloadedAt || 0) - new Date(a.downloadedAt || 0);
  });

  const handlePlayAll = () => {
    if (sorted.length > 0) {
      playTrack(sorted[0], sorted);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto select-none overflow-x-hidden max-w-full w-full">
      {/* Hero Header */}
      <div className="bg-gradient-to-b from-[#0a522c] via-[#0d3b23] to-[#121212] px-4 md:px-8 pt-6 md:pt-8 pb-4 md:pb-6 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 md:gap-6">
          {/* Cover / Icon */}
          <div className="w-24 h-24 sm:w-36 sm:h-36 md:w-48 md:h-48 rounded-xl bg-gradient-to-br from-[#1db954] to-emerald-900 shadow-2xl flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-12 h-12 sm:w-16 sm:h-16 md:w-24 md:h-24 text-black drop-shadow-md" />
          </div>

          <div className="space-y-1.5 md:space-y-2 min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] md:text-xs uppercase font-extrabold tracking-wider text-emerald-300 bg-black/40 px-2.5 py-0.5 md:py-1 rounded-full border border-emerald-400/30 inline-block">
                Offline Library • Local Storage
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
              Downloaded Songs
            </h1>
            <p className="text-xs text-white/80 max-w-xl">
              Songs saved directly on this device. Play anytime without internet or buffering.
            </p>
            <div className="flex items-center gap-2 md:gap-3 text-xs text-[#d1d5db] pt-1">
              <span className="font-bold text-white">OpenTrack Offline</span>
              <span>•</span>
              <span>{downloadedTracks.length} songs</span>
              {storageStats.totalFormatted && (
                <>
                  <span>•</span>
                  <span className="font-semibold text-[#1db954]">{storageStats.totalFormatted} saved</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="px-3 md:px-8 py-4 md:py-6 space-y-4 md:space-y-6 max-w-full overflow-x-hidden">
        {/* Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
          <div className="flex items-center gap-3">
            {/* Play Button */}
            <button
              onClick={handlePlayAll}
              disabled={sorted.length === 0}
              className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition disabled:opacity-40 shrink-0"
              title="Play all offline songs"
            >
              <Play className="w-5 h-5 md:w-6 md:h-6 fill-black ml-0.5" />
            </button>

            {/* Reveal in Finder Button (macOS only) */}
            {isElectron() && (
              <button
                onClick={openDownloadsFolder}
                className="px-4 py-2 rounded-full bg-[#242424] hover:bg-[#2e2e2e] text-white text-xs font-semibold flex items-center gap-2 transition border border-white/10 shrink-0"
                title="Open ~/Music/OpenTrack/downloads in macOS Finder"
              >
                <FolderOpen className="w-4 h-4 text-[#1db954]" />
                <span>Reveal in Finder</span>
              </button>
            )}
          </div>

          {/* Search within downloads + Sort */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-44">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#777]" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.code === 'Space') {
                    e.stopPropagation();
                    e.nativeEvent?.stopImmediatePropagation?.();
                  }
                }}
                placeholder="Filter downloads..."
                className="bg-[#242424] text-white text-xs rounded-full pl-8 pr-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-white transition placeholder-[#666] w-full"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[#242424] text-white text-xs rounded-full px-3 py-1.5 focus:outline-none border border-transparent focus:border-white/20 transition cursor-pointer shrink-0 text-xs"
            >
              <option value="recent">Recent</option>
              <option value="title">Title</option>
              <option value="artist">Artist</option>
              <option value="size">Size</option>
            </select>
          </div>
        </div>

        {/* Storage path notice */}
        <div className="bg-[#181818] border border-[#282828] p-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs text-[#a7a7a7] overflow-hidden w-full">
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            <HardDrive className="w-4 h-4 text-[#1db954] shrink-0" />
            <span className="truncate">
              Saved on device: <span className="text-white font-mono text-[11px]">{storageStats.downloadPath ? 'Device Storage' : 'Internal Storage'}</span>
            </span>
          </div>
          <span className="text-[#1db954] font-medium shrink-0">Ready for offline listening</span>
        </div>

        {/* Songs List */}
        {sorted.length === 0 ? (
          <div className="text-center py-16 space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#181818] flex items-center justify-center mx-auto text-[#777]">
              <ArrowDownToLine className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">No downloaded songs yet</h3>
              <p className="text-xs text-[#a7a7a7] mt-1 max-w-sm mx-auto">
                Search for your favorite tracks or browse playlists, then click download to save them offline on this device.
              </p>
            </div>
            <button
              onClick={() => setView('search')}
              className="px-6 py-2.5 rounded-full bg-white text-black font-bold text-xs hover:scale-105 active:scale-95 transition"
            >
              Find songs to download
            </button>
          </div>
        ) : (
          <div>
            <div className="hidden md:grid grid-cols-[16px_4fr_3fr_2fr_minmax(120px,1fr)] gap-4 px-4 py-2 text-xs font-semibold text-[#a7a7a7] border-b border-[#282828] uppercase tracking-wider">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span>Local Size</span>
              <span className="text-right">Duration</span>
            </div>
            <div className="divide-y divide-transparent mt-2">
              {sorted.map((t, idx) => (
                <SongRow
                  key={t.id}
                  track={t}
                  index={idx}
                  playlist={sorted}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
