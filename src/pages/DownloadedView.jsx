import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Play,
  FolderOpen,
  WifiOff,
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

export default function DownloadedView({ setView }) {
  const {
    downloadedTracks,
    storageStats,
    openDownloadsFolder,
    isOfflineOnly,
    toggleOfflineOnly,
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
    <div className="flex-1 overflow-y-auto select-none">
      {/* Hero Header */}
      <div className="bg-gradient-to-b from-[#0a522c] via-[#0d3b23] to-[#121212] px-8 pt-8 pb-6">
        <div className="flex items-end gap-6">
          {/* Cover / Icon */}
          <div className="w-48 h-48 rounded-xl bg-gradient-to-br from-[#1db954] to-emerald-900 shadow-2xl flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-24 h-24 text-black drop-shadow-md" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-extrabold tracking-wider text-emerald-300 bg-black/40 px-2.5 py-1 rounded-full border border-emerald-400/30">
                Offline Library • macOS Local Storage
              </span>
            </div>
            <h1 className="text-5xl font-black text-white tracking-tight">
              Downloaded Songs
            </h1>
            <p className="text-xs text-white/80 max-w-xl">
              Songs saved directly on your Mac. Play anytime without internet or buffering.
            </p>
            <div className="flex items-center gap-3 text-xs text-[#d1d5db] pt-1">
              <span className="font-bold text-white">Dipufy Offline</span>
              <span>•</span>
              <span>{downloadedTracks.length} songs</span>
              <span>•</span>
              <span className="font-semibold text-[#1db954]">{storageStats.totalFormatted} on Mac</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="px-8 py-6 space-y-6">
        {/* Action Bar */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            {/* Play Button */}
            <button
              onClick={handlePlayAll}
              disabled={sorted.length === 0}
              className="w-14 h-14 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition disabled:opacity-40"
              title="Play all offline songs"
            >
              <Play className="w-6 h-6 fill-black ml-0.5" />
            </button>

            {/* Reveal in Finder Button */}
            <button
              onClick={openDownloadsFolder}
              className="px-4 py-2.5 rounded-full bg-[#242424] hover:bg-[#2e2e2e] text-white text-xs font-semibold flex items-center gap-2 transition border border-white/10"
              title="Open ~/Music/Dipufy/downloads in macOS Finder"
            >
              <FolderOpen className="w-4 h-4 text-[#1db954]" />
              <span>Reveal in Finder</span>
            </button>

            {/* Offline-Only Mode Switch */}
            <button
              onClick={toggleOfflineOnly}
              className={`px-4 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 transition border ${
                isOfflineOnly
                  ? 'bg-[#1db954] text-black border-[#1db954]'
                  : 'bg-[#242424] hover:bg-[#2e2e2e] text-white border-white/10'
              }`}
              title="Toggle Offline-Only Playback"
            >
              <WifiOff className="w-4 h-4" />
              <span>{isOfflineOnly ? 'Offline Mode (Active)' : 'Enable Offline Only'}</span>
            </button>
          </div>

          {/* Search within downloads + Sort */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#777]" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Filter downloaded songs..."
                className="bg-[#242424] text-white text-xs rounded-full pl-8 pr-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-white transition placeholder-[#666] w-48"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[#242424] text-white text-xs rounded-full px-3 py-1.5 focus:outline-none border border-transparent focus:border-white/20 transition cursor-pointer"
            >
              <option value="recent">Recently Added</option>
              <option value="title">Title</option>
              <option value="artist">Artist</option>
              <option value="size">File Size</option>
            </select>
          </div>
        </div>

        {/* Storage path notice */}
        <div className="bg-[#181818] border border-[#282828] p-3 rounded-lg flex items-center justify-between text-xs text-[#a7a7a7]">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#1db954]" />
            <span>
              Saved at: <code className="text-white font-mono">{storageStats.downloadPath || '~/Music/Dipufy/downloads'}</code>
            </span>
          </div>
          <span className="text-[#1db954] font-medium">Ready for offline listening</span>
        </div>

        {/* Songs List */}
        {sorted.length === 0 ? (
          <div className="text-center py-20 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#181818] flex items-center justify-center mx-auto text-[#777]">
              <ArrowDownToLine className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">No downloaded songs yet</h3>
              <p className="text-xs text-[#a7a7a7] mt-1 max-w-sm mx-auto">
                Search for your favorite tracks or browse playlists, then click the download button to save songs offline on your Mac.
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
            <div className="grid grid-cols-[16px_4fr_3fr_2fr_minmax(120px,1fr)] gap-4 px-4 py-2 text-xs font-semibold text-[#a7a7a7] border-b border-[#282828] uppercase tracking-wider">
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
