import React, { useState } from 'react';
import {
  Home,
  Search,
  Library,
  History,
  Plus,
  Heart,
  ArrowDownToLine,
  Music,
  FolderOpen,
  Trash2,
  ListMusic,
  FolderInput
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export default function Sidebar({ currentView, setView, selectedPlaylistId, onOpenCreateModal, onOpenImportModal, ambientTheme = 'default', isDark = true }) {
  const {
    playlists,
    likedSongs,
    downloadedTracks,
    recentTracks = [],
    storageStats,
    openDownloadsFolder,
    deletePlaylist
  } = useLibrary();
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const [filterType, setFilterType] = useState('all'); // 'all' | 'playlists' | 'downloaded'

  const sidebarBg = !isDark
    ? 'bg-[#eceef1] text-[#1f2937] border-r border-[#dcdfe4]'
    : ambientTheme === 'greenish'
    ? 'bg-[#08120c] text-white border-r border-white/5'
    : ambientTheme === 'midnight'
    ? 'bg-[#0b0813] text-white border-r border-white/5'
    : ambientTheme === 'ocean'
    ? 'bg-[#060e15] text-white border-r border-white/5'
    : ambientTheme === 'sunset'
    ? 'bg-[#10060c] text-white border-r border-white/5'
    : 'bg-[#0a0b0d] text-white border-r border-white/5';

  return (
    <aside className={`hidden md:flex w-64 ${sidebarBg} flex-col h-full select-none text-sm z-20 shrink-0 transition-colors duration-300`}>
      {/* Top spacer for macOS traffic lights */}
      <div className="h-10 pt-3.5 pl-4 drag-region w-full shrink-0" />

      {/* Big OpenTrack Brand Logo (Centered) */}
      <div className="flex items-center justify-center gap-3 px-4 mb-5 no-drag">
        <img
          src="./logo.png"
          alt="OpenTrack"
          loading="eager"
          decoding="sync"
          className="w-9 h-9 rounded-full shadow-[0_0_15px_rgba(29,185,84,0.35)] object-cover"
        />
        <span className={`font-extrabold text-xl tracking-tight ${!isDark ? 'text-[#111827]' : 'text-white'}`}>
          Open<span className="text-[#10b981]">Track</span>
        </span>
      </div>

      {/* Main Navigation List */}
      <div className="px-3 space-y-1.5 no-drag">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'search', label: 'Search', icon: Search },
          { id: 'library', label: 'Your Library', icon: Library },
          { id: 'recents', label: 'Recents', icon: History },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`flex items-center gap-3.5 w-full font-semibold transition px-3.5 py-2.5 rounded-xl text-sm cursor-pointer ${
                isActive
                  ? !isDark
                    ? 'bg-[#dcfce7] text-[#065f46] border border-[#a7f3d0] shadow-sm font-bold'
                    : 'bg-[#12281d] text-white border border-[#1ed760]/20 shadow-sm'
                  : !isDark
                  ? 'text-[#4b5563] hover:text-[#111827] hover:bg-black/5'
                  : 'text-[#a7a7a7] hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? (isDark ? 'text-[#1ed760]' : 'text-[#059669]') : (isDark ? 'text-[#a7a7a7]' : 'text-[#6b7280]')}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* PLAYLISTS Section Header */}
      <div className="pt-6 pb-2 px-4 flex items-center justify-between no-drag">
        <span className={`text-[11px] font-bold tracking-wider uppercase ${!isDark ? 'text-[#8a92a0]' : 'text-[#666]'}`}>PLAYLISTS</span>
        <div className="flex items-center gap-1">
          {onOpenImportModal && (
            <button
              onClick={onOpenImportModal}
              title="Import playlist (Spotify, YouTube, Apple Music, File)"
              className={`w-6 h-6 rounded-md flex items-center justify-center transition cursor-pointer ${!isDark ? 'bg-black/5 hover:bg-black/10 text-[#4b5563]' : 'bg-white/5 hover:bg-white/10 text-[#a7a7a7] hover:text-[#1ed760]'}`}
            >
              <FolderInput className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onOpenCreateModal}
            title="Create playlist"
            className={`w-6 h-6 rounded-md flex items-center justify-center transition cursor-pointer ${!isDark ? 'bg-black/5 hover:bg-black/10 text-[#4b5563]' : 'bg-white/5 hover:bg-white/10 text-[#a7a7a7] hover:text-white'}`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Playlists list */}
      <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1 no-drag">
        {/* Pinned: Liked Songs */}
        <div
          onClick={() => setView('liked')}
          className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition ${
            currentView === 'liked'
              ? !isDark ? 'bg-[#dce0e6]' : 'bg-[#18191c]'
              : !isDark ? 'hover:bg-black/5' : 'hover:bg-white/5'
          }`}
        >
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#450af5] to-[#8e8ee5] flex items-center justify-center shrink-0 shadow">
            <Heart className="w-5 h-5 text-white fill-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`font-semibold text-xs truncate ${currentView === 'liked' ? 'text-[#10b981]' : !isDark ? 'text-[#111827]' : 'text-white'}`}>
              Liked Songs
            </p>
            <p className={`text-[11px] truncate mt-0.5 ${!isDark ? 'text-[#6b7280]' : 'text-[#777]'}`}>
              Playlist • {likedSongs.length} songs
            </p>
          </div>
        </div>

        {/* Pinned: Offline Downloads */}
        <div
          onClick={() => setView('downloaded')}
          className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition ${
            currentView === 'downloaded'
              ? !isDark ? 'bg-[#dce0e6]' : 'bg-[#18191c]'
              : !isDark ? 'hover:bg-black/5' : 'hover:bg-white/5'
          }`}
        >
          <div className="w-10 h-10 rounded-lg bg-[#1db954]/20 border border-[#1db954]/40 flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-5 h-5 text-[#10b981]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`font-semibold text-xs truncate ${currentView === 'downloaded' ? 'text-[#10b981]' : !isDark ? 'text-[#111827]' : 'text-white'}`}>
              Downloaded Tracks
            </p>
            <p className={`text-[11px] truncate mt-0.5 ${!isDark ? 'text-[#6b7280]' : 'text-[#777]'}`}>
              Offline • {downloadedTracks.length} songs
            </p>
          </div>
        </div>

        {/* User Playlists */}
        {playlists.filter((pl) => !pl.id.startsWith('curated_')).map((pl) => (
          <div
            key={pl.id}
            onClick={() => {
              setView('playlist', pl.id);
            }}
            className={`group flex items-center justify-between p-2 rounded-xl cursor-pointer transition ${
              currentView === 'playlist' && pl.id === selectedPlaylistId
                ? !isDark ? 'bg-[#dce0e6]' : 'bg-[#18191c]'
                : !isDark ? 'hover:bg-black/5' : 'hover:bg-white/5'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {pl.cover ? (
                <img
                  src={pl.cover}
                  alt={pl.name}
                  className="w-10 h-10 rounded-lg object-cover shrink-0"
                />
              ) : (
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${!isDark ? 'bg-[#e5e7eb]' : 'bg-[#202124]'}`}>
                  <ListMusic className={`w-5 h-5 ${!isDark ? 'text-[#6b7280]' : 'text-[#777]'}`} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className={`font-semibold text-xs truncate ${
                  currentView === 'playlist' && pl.id === selectedPlaylistId
                    ? 'text-[#10b981]'
                    : !isDark ? 'text-[#111827]' : 'text-white'
                }`}>
                  {pl.name}
                </p>
                <p className={`text-[11px] truncate mt-0.5 ${!isDark ? 'text-[#6b7280]' : 'text-[#777]'}`}>
                  Playlist • {(pl.tracks || []).length} songs
                </p>
              </div>
            </div>

            {/* Delete playlist button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(`Delete playlist "${pl.name}"?`)) {
                  deletePlaylist(pl.id);
                }
              }}
              className="opacity-0 group-hover:opacity-100 text-[#777] hover:text-red-400 p-1 rounded transition cursor-pointer"
              title="Delete playlist"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        {/* Recently Played Songs List in Sidebar */}
        {recentTracks.length > 0 && (
          <div className={`pt-3 pb-2 border-t mt-2 ${!isDark ? 'border-[#dcdfe4]' : 'border-white/5'}`}>
            <div className="px-2 pb-1.5 flex items-center justify-between">
              <span className={`text-[10px] font-bold tracking-wider uppercase ${!isDark ? 'text-[#8a92a0]' : 'text-[#666]'}`}>RECENT SONGS</span>
              <button
                onClick={() => setView('recents')}
                className="text-[10px] text-[#10b981] hover:underline font-semibold cursor-pointer"
              >
                See all
              </button>
            </div>
            <div className="space-y-0.5">
              {recentTracks.slice(0, 5).map((t) => (
                <div
                  key={`side-rec-${t.id}`}
                  onClick={() => playTrack(t, recentTracks)}
                  className={`group flex items-center gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer transition ${!isDark ? 'hover:bg-black/5' : 'hover:bg-white/5'}`}
                  title={`Play "${t.title}"`}
                >
                  <img
                    src={t.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=80'}
                    alt={t.title}
                    className="w-7 h-7 rounded-md object-cover bg-[#222] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs truncate font-medium ${currentTrack?.id === t.id ? 'text-[#10b981]' : !isDark ? 'text-[#111827] group-hover:text-black' : 'text-white/80 group-hover:text-white'}`}>
                      {t.title}
                    </p>
                    <p className={`text-[10px] truncate ${!isDark ? 'text-[#6b7280]' : 'text-[#666]'}`}>
                      {t.artist}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mac Storage Footer */}
      <div className={`p-3 border-t shrink-0 no-drag ${!isDark ? 'bg-[#e4e6ea] border-[#dcdfe4] text-[#6b7280]' : 'bg-[#0a0b0d] border-white/5 text-[#666]'}`}>
        <div className="flex items-center justify-between text-[11px]">
          <span>Mac Storage: {storageStats.totalFormatted}</span>
          <button
            onClick={openDownloadsFolder}
            title="Reveal offline songs in Finder"
            className="flex items-center gap-1 text-[#10b981] hover:underline cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Finder</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
