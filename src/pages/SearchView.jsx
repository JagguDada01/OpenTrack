import React, { useState } from 'react';
import {
  Search,
  Loader2,
  Play,
  ArrowDownToLine,
  CheckCircle2,
  Sparkles,
  ChevronDown,
  Music2,
  Film,
  ListMusic,
  Eye,
} from 'lucide-react';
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
  onLoadMore,
  isLoadingMore,
  hasMoreResults,
}) {
  const { playTrack, prefetchTrack } = usePlayer();
  const { downloadTrack, isDownloaded } = useLibrary();
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'songs' | 'videos'

  const topResult = searchResults.find((t) => t.isTopResult) || (searchResults.length > 0 ? searchResults[0] : null);
  const songResults = searchResults.filter((t) => t.type !== 'video' && (!t.isTopResult || t.type === 'song'));
  const videoResults = searchResults.filter((t) => t.type === 'video');

  React.useEffect(() => {
    if (topResult && prefetchTrack) {
      prefetchTrack(topResult);
    }
  }, [topResult, prefetchTrack]);

  return (
    <div className="flex-1 overflow-y-auto px-3 md:px-8 py-4 md:py-6 space-y-6 md:space-y-8 select-none max-w-full overflow-x-hidden">
      {/* If Searching */}
      {isSearching && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-[#a7a7a7]">
          <Loader2 className="w-8 h-8 animate-spin text-[#1db954]" />
          <p className="text-sm font-medium">Searching YouTube Music...</p>
        </div>
      )}

      {/* If Search Results Available */}
      {!isSearching && searchResults.length > 0 && (
        <div className="space-y-6">
          {/* YouTube Music style category filter chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'songs', label: 'Songs' },
              { id: 'videos', label: 'Videos' },
            ].map((chip) => {
              const isActive = activeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  onClick={() => setActiveFilter(chip.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-white text-black shadow-md scale-102'
                      : 'bg-[#242424] text-[#b3b3b3] hover:text-white hover:bg-[#2e2e2e]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* SECTION 1: TOP RESULT (shown on 'all') */}
          {activeFilter === 'all' && topResult && (
            <div className="space-y-3">
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">Top Result</h2>

              {/* Responsive YouTube Music Top Result Card */}
              <div
                onClick={() => playTrack(topResult, searchResults)}
                className="group bg-[#181818] hover:bg-[#222222] p-3.5 sm:p-5 rounded-2xl cursor-pointer transition border border-white/5 relative flex items-center justify-between shadow-xl"
              >
                <div className="flex items-center gap-3.5 sm:gap-5 min-w-0 flex-1 pr-3">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#242424] flex items-center justify-center relative shadow-lg shrink-0">
                    <Music2 className="w-8 h-8 text-[#555] absolute pointer-events-none" />
                    <img
                      src={topResult.artworkHigh || topResult.thumbnail || ''}
                      alt={topResult.title}
                      loading="eager"
                      onError={(e) => { e.currentTarget.style.opacity = '0'; }}
                      onLoad={(e) => { e.currentTarget.style.opacity = '1'; }}
                      className="w-full h-full object-cover relative z-10 transition-opacity duration-150"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#1db954] block mb-1">
                      {topResult.type === 'video' ? 'Video' : 'Song'}
                    </span>
                    <h3 className="text-base sm:text-xl font-bold text-white truncate group-hover:text-[#1db954] transition">
                      {topResult.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#b3b3b3] truncate mt-0.5">
                      {topResult.artist}
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#777] mt-1 flex-wrap">
                      {topResult.viewsFormatted && (
                        <>
                          <span className="text-[#1db954] font-semibold">{topResult.viewsFormatted} views</span>
                          <span>•</span>
                        </>
                      )}
                      <span>{topResult.durationFormatted || '3:30'}</span>
                    </div>
                  </div>
                </div>

                {/* Big YouTube Music Style Play Button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    playTrack(topResult, searchResults);
                  }}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-2xl transition-all duration-200 hover:scale-105 active:scale-90 shrink-0 cursor-pointer"
                  title={`Play ${topResult.title}`}
                >
                  <Play className="w-6 h-6 fill-black ml-0.5" />
                </button>
              </div>
            </div>
          )}

          {/* SECTION 2: SONGS */}
          {(activeFilter === 'all' || activeFilter === 'songs') && songResults.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">Songs</h2>
                <button
                  onClick={() => {
                    songResults.slice(0, 5).forEach((t) => {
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
                {(activeFilter === 'all' ? songResults.slice(0, 5) : songResults).map((t, idx) => (
                  <SongRow
                    key={`${t.id}_song_${idx}`}
                    track={t}
                    index={idx}
                    playlist={searchResults}
                  />
                ))}
              </div>
            </div>
          )}

          {/* SECTION 3: VIDEOS (YouTube Music Style Video Cards) */}
          {(activeFilter === 'all' || activeFilter === 'videos') && (videoResults.length > 0 || searchResults.length > 3) && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-[#1db954]" />
                  <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">Videos</h2>
                </div>
                {activeFilter === 'all' && (
                  <button
                    onClick={() => setActiveFilter('videos')}
                    className="text-xs font-bold text-[#b3b3b3] hover:text-white transition uppercase tracking-wider"
                  >
                    View All
                  </button>
                )}
              </div>

              <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3 sm:gap-4">
                {(activeFilter === 'videos'
                  ? (videoResults.length > 0 ? videoResults : searchResults)
                  : (videoResults.length > 0 ? videoResults.slice(0, 4) : searchResults.slice(2, 6))
                ).map((t) => (
                  <div
                    key={`${t.id}_video`}
                    onClick={() => playTrack(t, searchResults)}
                    className="group bg-[#181818] hover:bg-[#222222] p-2.5 sm:p-3 rounded-xl cursor-pointer transition flex flex-col hover:shadow-xl border border-white/5"
                  >
                    {/* 16:9 Video Thumbnail */}
                    <div className="relative aspect-video rounded-lg overflow-hidden bg-[#242424] mb-2.5 shadow">
                      <img
                        src={t.artworkHigh || t.thumbnail}
                        alt={t.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                      {/* Video Duration Badge */}
                      <div className="absolute bottom-1.5 right-1.5 bg-black/85 backdrop-blur-sm text-white font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold">
                        {t.durationFormatted || '3:30'}
                      </div>
                      {/* Play overlay */}
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-lg">
                          <Play className="w-5 h-5 fill-black ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <h4 className="font-semibold text-white text-xs sm:text-sm line-clamp-2 leading-snug group-hover:text-[#1db954] transition">
                      {t.title}
                    </h4>
                    <p className="text-[11px] text-[#a7a7a7] truncate mt-1">
                      {t.artist}
                    </p>
                    {t.viewsFormatted && (
                      <p className="text-[11px] text-[#1db954] font-medium mt-0.5">
                        {t.viewsFormatted} views
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 4: ALL RESULTS (shown when activeFilter === 'all' and more results available) */}
          {activeFilter === 'all' && songResults.length > 5 && (
            <div className="space-y-3 pt-2">
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">More Matches</h2>
              <div className="space-y-1">
                {songResults.slice(5).map((t, idx) => (
                  <SongRow
                    key={`${t.id}_more_${idx}`}
                    track={t}
                    index={idx + 5}
                    playlist={searchResults}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Load More Button */}
          {hasMoreResults && (
            <div className="flex justify-center pt-4 pb-8">
              <button
                onClick={onLoadMore}
                disabled={isLoadingMore}
                className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#222222] hover:bg-[#333333] active:scale-95 text-white text-xs font-bold uppercase tracking-wider transition border border-white/10 hover:border-white/20 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg cursor-pointer"
              >
                {isLoadingMore ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#1db954]" />
                    <span>Loading more songs...</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4 text-[#1db954]" />
                    <span>Load More Songs</span>
                  </>
                )}
              </button>
            </div>
          )}

          {!hasMoreResults && searchResults.length > 0 && (
            <div className="text-center py-6 text-xs text-[#757575] font-medium">
              Showing all {searchResults.length} results
            </div>
          )}
        </div>
      )}

      {/* If No Results and Not Searching: Browse All Genres */}
      {!isSearching && searchResults.length === 0 && (
        <div className="space-y-6">
          {/* Trending Searches quick pills */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#a7a7a7]">
              <Sparkles className="w-3.5 h-3.5 text-[#1db954]" />
              <span>Trending & Fast Searches</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                'Coldplay Yellow',
                'Arijit Singh Top Hits',
                'Taylor Swift Cruel Summer',
                'Diljit Dosanjh',
                'Lofi Hip Hop Chill',
                'The Weeknd Blinding Lights',
                'Billie Eilish Birds of a Feather',
                'Karan Aujla',
              ].map((term) => (
                <button
                  key={term}
                  onClick={() => onSearch(term)}
                  className="px-3.5 py-1.5 rounded-full bg-[#202020] hover:bg-[#2e2e2e] text-[#d4d4d4] hover:text-white text-xs font-medium transition cursor-pointer border border-white/5 hover:border-white/20 hover:scale-105 active:scale-95"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 pt-2">
            <h2 className="text-2xl font-bold text-white">Browse All</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3 sm:gap-4">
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
        </div>
      )}
    </div>
  );
}
