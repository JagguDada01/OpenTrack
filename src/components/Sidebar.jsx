import React, { useState } from 'react';
import {
  Home,
  Search,
  Library,
  Plus,
  Heart,
  ArrowDownToLine,
  Music,
  FolderOpen,
  WifiOff,
  Trash2,
  ListMusic
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export default function Sidebar({ currentView, setView, setSelectedPlaylistId, onOpenCreateModal }) {
  const {
    playlists,
    likedSongs,
    downloadedTracks,
    storageStats,
    openDownloadsFolder,
    isOfflineOnly,
    toggleOfflineOnly,
    deletePlaylist
  } = useLibrary();
  const { currentTrack, isPlaying } = usePlayer();
  const [filterType, setFilterType] = useState('all'); // 'all' | 'playlists' | 'downloaded'

  return (
    <aside className="w-64 bg-black flex flex-col h-full border-r border-[#222] select-none text-sm z-20">
      {/* Mac Traffic Lights spacer & Logo */}
      <div className="h-14 drag-region w-full flex items-center justify-between px-4 pt-1">
        <div className="w-16" /> {/* Spacer for Mac traffic lights */}
        <div className="flex items-center gap-2 no-drag">
          <img src="./logo.png" alt="Dipufy" className="w-7 h-7 rounded-full shadow-md" />
          <span className="font-extrabold text-white text-sm tracking-tight">Dipufy</span>
        </div>
        <div className="w-4" />
      </div>

      {/* Main Top Nav */}
      <div className="bg-[#121212] mx-2 rounded-lg p-3 space-y-3">
        <button
          onClick={() => setView('home')}
          className={`flex items-center gap-4 w-full font-semibold transition px-2 py-1.5 rounded-md ${
            currentView === 'home'
              ? 'text-white bg-[#282828]'
              : 'text-[#b3b3b3] hover:text-white hover:bg-[#1a1a1a]'
          }`}
        >
          <Home className="w-6 h-6" />
          <span>Home</span>
        </button>

        <button
          onClick={() => setView('search')}
          className={`flex items-center gap-4 w-full font-semibold transition px-2 py-1.5 rounded-md ${
            currentView === 'search'
              ? 'text-white bg-[#282828]'
              : 'text-[#b3b3b3] hover:text-white hover:bg-[#1a1a1a]'
          }`}
        >
          <Search className="w-6 h-6" />
          <span>Search</span>
        </button>
      </div>

      {/* Library Container */}
      <div className="bg-[#121212] mx-2 mt-2 rounded-lg flex-1 flex flex-col overflow-hidden">
        {/* Library Header */}
        <div className="p-3 flex items-center justify-between border-b border-[#202020]">
          <button
            onClick={() => setView('library')}
            className="flex items-center gap-2 text-[#b3b3b3] hover:text-white transition font-semibold"
          >
            <Library className="w-6 h-6" />
            <span>Your Library</span>
          </button>
          <div className="flex items-center gap-1">
            <button
              onClick={onOpenCreateModal}
              title="Create playlist"
              className="p-1.5 rounded-full text-[#b3b3b3] hover:text-white hover:bg-[#282828] transition"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="px-3 py-2 flex items-center gap-2">
          <button
            onClick={() => setFilterType(filterType === 'playlists' ? 'all' : 'playlists')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition ${
              filterType === 'playlists'
                ? 'bg-white text-black'
                : 'bg-[#232323] text-white hover:bg-[#2a2a2a]'
            }`}
          >
            Playlists
          </button>
          <button
            onClick={() => setFilterType(filterType === 'downloaded' ? 'all' : 'downloaded')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition flex items-center gap-1.5 ${
              filterType === 'downloaded'
                ? 'bg-[#1db954] text-black font-semibold'
                : 'bg-[#232323] text-white hover:bg-[#2a2a2a]'
            }`}
          >
            <ArrowDownToLine className="w-3 h-3" />
            <span>Downloaded</span>
          </button>
        </div>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
          {/* Pinned: Liked Songs */}
          {(filterType === 'all' || filterType === 'playlists') && (
            <div
              onClick={() => setView('liked')}
              className={`flex items-center gap-3 p-2 rounded-md cursor-pointer transition ${
                currentView === 'liked' ? 'bg-[#282828]' : 'hover:bg-[#1a1a1a]'
              }`}
            >
              <div className="w-12 h-12 rounded bg-gradient-to-br from-[#450af5] to-[#8e8ee5] flex items-center justify-center shrink-0 shadow">
                <Heart className="w-5 h-5 text-white fill-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`font-medium truncate ${currentView === 'liked' ? 'text-[#1db954]' : 'text-white'}`}>
                  Liked Songs
                </p>
                <p className="text-xs text-[#a7a7a7] truncate">
                  Playlist • {likedSongs.length} songs
                </p>
              </div>
            </div>
          )}

          {/* Pinned: Offline Downloads */}
          {(filterType === 'all' || filterType === 'downloaded') && (
            <div
              onClick={() => setView('downloaded')}
              className={`flex items-center gap-3 p-2 rounded-md cursor-pointer transition ${
                currentView === 'downloaded' ? 'bg-[#282828]' : 'hover:bg-[#1a1a1a]'
              }`}
            >
              <div className="w-12 h-12 rounded bg-[#1db954]/20 border border-[#1db954]/40 flex items-center justify-center shrink-0">
                <ArrowDownToLine className="w-6 h-6 text-[#1db954]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`font-medium truncate ${currentView === 'downloaded' ? 'text-[#1db954]' : 'text-white'}`}>
                  Downloaded Tracks
                </p>
                <p className="text-xs text-[#a7a7a7] truncate">
                  Offline • {downloadedTracks.length} songs
                </p>
              </div>
            </div>
          )}

          {/* User & Curated Playlists */}
          {filterType !== 'downloaded' &&
            playlists.map((pl) => (
              <div
                key={pl.id}
                onClick={() => {
                  setSelectedPlaylistId(pl.id);
                  setView('playlist');
                }}
                className={`group flex items-center justify-between p-2 rounded-md cursor-pointer transition ${
                  currentView === 'playlist' && pl.id === setSelectedPlaylistId
                    ? 'bg-[#282828]'
                    : 'hover:bg-[#1a1a1a]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {pl.cover ? (
                    <img
                      src={pl.cover}
                      alt={pl.name}
                      className="w-12 h-12 rounded object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded bg-[#282828] flex items-center justify-center shrink-0">
                      <ListMusic className="w-6 h-6 text-[#a7a7a7]" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-white truncate group-hover:text-white">
                      {pl.name}
                    </p>
                    <p className="text-xs text-[#a7a7a7] truncate">
                      Playlist • {(pl.tracks || []).length} songs
                    </p>
                  </div>
                </div>

                {/* Delete button if custom user playlist */}
                {pl.id.startsWith('pl_') && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Delete playlist "${pl.name}"?`)) {
                        deletePlaylist(pl.id);
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 text-[#a7a7a7] hover:text-red-400 p-1 rounded transition"
                    title="Delete playlist"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
        </div>

        {/* Offline Status & Mac Storage Footer */}
        <div className="p-3 bg-[#181818] border-t border-[#252525] space-y-2">
          {/* Offline Mode Switch */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <WifiOff className={`w-4 h-4 ${isOfflineOnly ? 'text-[#1db954]' : 'text-[#a7a7a7]'}`} />
              <span className="text-xs font-medium text-[#ccc]">Offline Mode</span>
            </div>
            <button
              onClick={toggleOfflineOnly}
              className={`w-9 h-5 rounded-full transition relative p-0.5 ${
                isOfflineOnly ? 'bg-[#1db954]' : 'bg-[#3e3e3e]'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition transform ${
                  isOfflineOnly ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Storage on Mac */}
          <div className="flex items-center justify-between text-[11px] text-[#888] pt-1">
            <span>Mac Storage: {storageStats.totalFormatted}</span>
            <button
              onClick={openDownloadsFolder}
              title="Reveal offline songs in Finder"
              className="flex items-center gap-1 text-[#1db954] hover:underline"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Finder</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
