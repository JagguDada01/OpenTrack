import React, { useState } from 'react';
import { Search, Loader2, Play, ArrowDownToLine, CheckCircle2, Sparkles } from 'lucide-react';
import SongRow from '../components/SongRow';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';

const GENRES = [
  { name: 'Pop', color: 'from-pink-600 to-purple-700', query: 'Top Pop Hits 2025' },
  { name: 'Hip-Hop', color: 'from-amber-600 to-orange-700', query: 'Hip Hop Classics' },
  { name: 'Rock', color: 'from-red-600 to-rose-900', query: 'Rock Anthems' },
  { name: 'Lo-Fi Beats', color: 'from-indigo-600 to-purple-900', query: 'Lofi Chill Beats' },
  { name: 'Indie & Alternative', color: 'from-teal-600 to-emerald-800', query: 'Indie Songs' },
  { name: 'Chill & Relax', color: 'from-blue-600 to-cyan-800', query: 'Chill Acoustic' },
  { name: 'Electronic / Dance', color: 'from-fuchsia-600 to-pink-800', query: 'EDM Party Hits' },
  { name: 'Focus & Study', color: 'from-slate-600 to-zinc-800', query: 'Ambient Study Music' },
  { name: 'Bollywood Hits', color: 'from-orange-500 to-yellow-600', query: 'Bollywood Top Hits' },
  { name: 'Punjabi Beats', color: 'from-red-500 to-amber-600', query: 'Punjabi Hits' },
];

export default function SearchView({
  searchQuery,
  searchResults,
  isSearching,
  onSearch,
}) {
  const { playTrack } = usePlayer();
  const { downloadTrack, isDownloaded, isLiked, toggleLike } = useLibrary();

  const topResult = searchResults.length > 0 ? searchResults[0] : null;

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6 space-y-8 select-none">
      {/* If Searching */}
      {isSearching && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-[#a7a7a7]">
          <Loader2 className="w-8 h-8 animate-spin text-[#1db954]" />
          <p className="text-sm">Searching millions of songs...</p>
        </div>
      )}

      {/* If Search Results Available */}
      {!isSearching && searchResults.length > 0 && (
        <div className="space-y-8">
          {/* Top Result + Top 4 Songs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Top Result Card */}
            {topResult && (
              <div className="lg:col-span-5 space-y-3">
                <h2 className="text-xl font-bold text-white">Top Result</h2>
                <div
                  onClick={() => playTrack(topResult, searchResults)}
                  className="group bg-[#181818] hover:bg-[#282828] p-5 rounded-xl cursor-pointer transition relative flex flex-col justify-between h-56"
                >
                  <img
                    src={topResult.thumbnail}
                    alt={topResult.title}
                    className="w-24 h-24 rounded-lg object-cover shadow-xl"
                  />
                  <div>
                    <h3 className="text-2xl font-black text-white truncate group-hover:text-[#1db954] transition">
                      {topResult.title}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs bg-black/60 px-2 py-0.5 rounded text-[#a7a7a7]">
                        Song
                      </span>
                      <span className="text-sm font-semibold text-[#b3b3b3]">
                        {topResult.artist}
                      </span>
                    </div>
                  </div>

                  {/* Play Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      playTrack(topResult, searchResults);
                    }}
                    className="absolute bottom-5 right-5 w-12 h-12 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-2xl transition-all duration-200 transform group-hover:scale-105"
                  >
                    <Play className="w-6 h-6 fill-black ml-0.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Songs Column */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">Songs</h2>
                <button
                  onClick={() => {
                    // Batch download top 5
                    searchResults.slice(0, 5).forEach((t) => {
                      if (!isDownloaded(t.id)) downloadTrack(t);
                    });
                  }}
                  className="text-xs font-semibold text-[#1db954] hover:underline flex items-center gap-1.5"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  <span>Download Top 5 Offline</span>
                </button>
              </div>

              <div className="space-y-1">
                {searchResults.slice(0, 5).map((t, idx) => (
                  <SongRow
                    key={t.id}
                    track={t}
                    index={idx}
                    playlist={searchResults}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Full Results Table */}
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-white">All Results</h2>
            <div className="border-t border-[#282828] pt-2">
              <div className="grid grid-cols-[16px_4fr_3fr_2fr_minmax(120px,1fr)] gap-4 px-4 py-2 text-xs font-semibold text-[#a7a7a7] border-b border-[#282828] uppercase tracking-wider">
                <span>#</span>
                <span>Title</span>
                <span>Album / Artist</span>
                <span>Offline Status</span>
                <span className="text-right">Duration</span>
              </div>
              <div className="divide-y divide-transparent">
                {searchResults.map((t, idx) => (
                  <SongRow
                    key={t.id}
                    track={t}
                    index={idx}
                    playlist={searchResults}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* If No Results and Not Searching: Browse All Genres */}
      {!isSearching && searchResults.length === 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-white">Browse All</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {GENRES.map((g) => (
              <div
                key={g.name}
                onClick={() => onSearch(g.query)}
                className={`h-36 rounded-xl bg-gradient-to-br ${g.color} p-4 cursor-pointer hover:scale-105 active:scale-95 transition-all duration-200 relative overflow-hidden shadow-lg`}
              >
                <h3 className="text-lg font-black text-white leading-tight">
                  {g.name}
                </h3>
                <div className="absolute -bottom-2 -right-2 w-16 h-16 rounded-full bg-white/10 blur-md pointer-events-none" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
