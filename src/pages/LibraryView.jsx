import React, { useState } from 'react';
import { Plus, Heart, ArrowDownToLine, Music, ListMusic, Sparkles, Play, FolderInput } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export default function LibraryView({ setView, onOpenCreateModal, onOpenImportModal }) {
  const { playlists, likedSongs, downloadedTracks } = useLibrary();
  const { playTrack } = usePlayer();
  const [filter, setFilter] = useState('all'); // 'all' | 'playlists' | 'downloads'

  return (
    <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-6 select-none pb-28 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-white">Your Library</h1>
          <p className="text-xs text-[#a7a7a7] mt-0.5">
            Playlists, favorites, and downloaded music
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onOpenImportModal && (
            <button
              onClick={onOpenImportModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#242424] hover:bg-[#2e2e2e] text-white border border-white/10 text-xs font-bold shadow hover:scale-105 active:scale-95 transition cursor-pointer"
            >
              <FolderInput className="w-3.5 h-3.5 text-[#1db954]" />
              <span>Import</span>
            </button>
          )}
          {onOpenCreateModal && (
            <button
              onClick={onOpenCreateModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1db954] text-black text-xs font-bold shadow hover:scale-105 active:scale-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Create</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'all', label: 'All' },
          { id: 'playlists', label: 'Playlists' },
          { id: 'downloads', label: 'Downloaded' },
        ].map((p) => (
          <button
            key={p.id}
            onClick={() => setFilter(p.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              filter === p.id
                ? 'bg-white text-black font-bold'
                : 'bg-[#242424] text-[#b3b3b3] hover:text-white'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Top 2 Cards: Liked Songs & Offline Downloads */}
      {(filter === 'all' || filter === 'playlists') && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
          {/* Liked Songs */}
          <div
            onClick={() => setView('liked')}
            className="group flex items-center justify-between bg-gradient-to-r from-[#450af5]/30 to-[#8e8ee5]/20 hover:from-[#450af5]/40 hover:to-[#8e8ee5]/30 p-3.5 rounded-xl border border-white/10 cursor-pointer transition shadow-md"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#450af5] to-[#8e8ee5] flex items-center justify-center shadow">
                <Heart className="w-6 h-6 text-white fill-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-white text-sm truncate">Liked Songs</h3>
                <p className="text-xs text-[#a7a7a7] mt-0.5">{likedSongs.length} songs</p>
              </div>
            </div>
            {likedSongs.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  playTrack(likedSongs[0], likedSongs);
                }}
                className="w-9 h-9 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow"
              >
                <Play className="w-4 h-4 fill-black ml-0.5" />
              </button>
            )}
          </div>

          {/* Downloads Card */}
          <div
            onClick={() => setView('downloaded')}
            className="group flex items-center justify-between bg-gradient-to-r from-[#004d40]/40 to-[#1db954]/20 hover:from-[#004d40]/50 hover:to-[#1db954]/30 p-3.5 rounded-xl border border-white/10 cursor-pointer transition shadow-md"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#004d40] to-[#1db954] flex items-center justify-center shadow">
                <ArrowDownToLine className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-white text-sm truncate">Downloaded Music</h3>
                <p className="text-xs text-[#a7a7a7] mt-0.5">{downloadedTracks.length} offline songs</p>
              </div>
            </div>
            {downloadedTracks.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  playTrack(downloadedTracks[0], downloadedTracks);
                }}
                className="w-9 h-9 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow"
              >
                <Play className="w-4 h-4 fill-black ml-0.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Playlists Grid */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <ListMusic className="w-4 h-4 text-[#1db954]" />
          <span>All Playlists ({playlists.length})</span>
        </h2>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 sm:gap-4">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => setView('playlist', pl.id)}
              className="group bg-[#181818] hover:bg-[#252525] p-3 rounded-xl cursor-pointer transition flex flex-col relative"
            >
              <div className="aspect-square w-full rounded-lg overflow-hidden shadow-md bg-[#222] mb-2.5 relative">
                <img
                  src={pl.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300'}
                  alt={pl.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  loading="lazy"
                />
                {pl.badge && (
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-black/80 text-[#1db954] border border-[#1db954]/40">
                    {pl.badge}
                  </span>
                )}
                {pl.tracks && pl.tracks.length > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      playTrack(pl.tracks[0], pl.tracks);
                    }}
                    className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 shadow-xl transition hover:scale-105"
                  >
                    <Play className="w-4 h-4 fill-black ml-0.5" />
                  </button>
                )}
              </div>
              <h3 className="font-bold text-white text-xs truncate">{pl.name}</h3>
              <p className="text-[11px] text-[#a7a7a7] truncate mt-0.5">
                {(pl.tracks || []).length} songs
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
