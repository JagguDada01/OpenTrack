import React from 'react';
import { Play, Heart, ArrowDownToLine, Flame, Sparkles, Disc } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export default function HomeView({ setView, setSelectedPlaylistId }) {
  const { playlists, likedSongs, downloadedTracks } = useLibrary();
  const { playTrack } = usePlayer();

  // Dynamic greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6 space-y-8 select-none">
      {/* Top Banner / Greeting */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">
          {getGreeting()}
        </h1>
      </div>

      {/* 6 Quick-Access Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {/* Liked Songs Quick Card */}
        <div
          onClick={() => setView('liked')}
          className="group flex items-center justify-between bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition relative"
        >
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="w-16 h-16 bg-gradient-to-br from-[#450af5] to-[#8e8ee5] flex items-center justify-center shrink-0">
              <Heart className="w-7 h-7 text-white fill-white" />
            </div>
            <span className="font-bold text-white text-sm truncate">Liked Songs</span>
          </div>
          {likedSongs.length > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                playTrack(likedSongs[0], likedSongs);
              }}
              className="mr-3 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 shadow-xl transition-all duration-200 transform translate-y-1 group-hover:translate-y-0 hover:scale-105 shrink-0"
            >
              <Play className="w-5 h-5 fill-black ml-0.5" />
            </button>
          )}
        </div>

        {/* Downloaded Songs Quick Card */}
        <div
          onClick={() => setView('downloaded')}
          className="group flex items-center justify-between bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition relative"
        >
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="w-16 h-16 bg-gradient-to-br from-[#004d40] to-[#1db954] flex items-center justify-center shrink-0">
              <ArrowDownToLine className="w-7 h-7 text-white" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-white text-sm truncate block">Offline Downloads</span>
              <span className="text-[11px] text-[#a7a7a7] block">{downloadedTracks.length} saved songs</span>
            </div>
          </div>
          {downloadedTracks.length > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                playTrack(downloadedTracks[0], downloadedTracks);
              }}
              className="mr-3 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 shadow-xl transition-all duration-200 transform translate-y-1 group-hover:translate-y-0 hover:scale-105 shrink-0"
            >
              <Play className="w-5 h-5 fill-black ml-0.5" />
            </button>
          )}
        </div>

        {/* Playlists Quick Cards */}
        {playlists.slice(0, 4).map((pl) => (
          <div
            key={pl.id}
            onClick={() => {
              setSelectedPlaylistId(pl.id);
              setView('playlist');
            }}
            className="group flex items-center justify-between bg-white/5 hover:bg-white/10 rounded-md overflow-hidden cursor-pointer transition relative"
          >
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <img
                src={pl.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100'}
                alt={pl.name}
                className="w-16 h-16 object-cover shrink-0"
              />
              <span className="font-bold text-white text-sm truncate">{pl.name}</span>
            </div>
            {pl.tracks && pl.tracks.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  playTrack(pl.tracks[0], pl.tracks);
                }}
                className="mr-3 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 shadow-xl transition-all duration-200 transform translate-y-1 group-hover:translate-y-0 hover:scale-105 shrink-0"
              >
                <Play className="w-5 h-5 fill-black ml-0.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Offline Highlights Row (if any tracks are downloaded) */}
      {downloadedTracks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white hover:underline cursor-pointer flex items-center gap-2">
                <ArrowDownToLine className="w-5 h-5 text-[#1db954]" />
                <span>Downloaded Offline on Mac</span>
              </h2>
              <p className="text-xs text-[#a7a7a7]">Ready to play instantly with zero internet</p>
            </div>
            <button
              onClick={() => setView('downloaded')}
              className="text-xs font-bold text-[#b3b3b3] hover:text-white transition uppercase tracking-wider"
            >
              Show all
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {downloadedTracks.slice(0, 6).map((t) => (
              <div
                key={t.id}
                onClick={() => playTrack(t, downloadedTracks)}
                className="group bg-[#181818] hover:bg-[#282828] p-3 rounded-lg cursor-pointer transition relative flex flex-col"
              >
                <div className="relative mb-3 aspect-square rounded-md overflow-hidden shadow-lg bg-[#222]">
                  <img
                    src={t.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200'}
                    alt={t.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-black/80 backdrop-blur rounded text-[9px] font-bold text-[#1db954] border border-[#1db954]/40">
                    OFFLINE
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      playTrack(t, downloadedTracks);
                    }}
                    className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 shadow-xl transition-all duration-200 transform translate-y-2 group-hover:translate-y-0 hover:scale-105"
                  >
                    <Play className="w-5 h-5 fill-black ml-0.5" />
                  </button>
                </div>
                <h3 className="font-semibold text-white text-sm truncate">{t.title}</h3>
                <p className="text-xs text-[#a7a7a7] truncate mt-1">{t.artist}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Curated Playlists section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white hover:underline cursor-pointer flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#1db954]" />
              <span>Featured Playlists</span>
            </h2>
            <p className="text-xs text-[#a7a7a7]">Handpicked songs and albums for your day</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => {
                setSelectedPlaylistId(pl.id);
                setView('playlist');
              }}
              className="group bg-[#181818] hover:bg-[#282828] p-3 rounded-lg cursor-pointer transition relative flex flex-col"
            >
              <div className="relative mb-3 aspect-square rounded-md overflow-hidden shadow-lg bg-[#222]">
                <img
                  src={pl.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300'}
                  alt={pl.name}
                  className="w-full h-full object-cover"
                />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (pl.tracks && pl.tracks.length > 0) {
                      playTrack(pl.tracks[0], pl.tracks);
                    }
                  }}
                  className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 shadow-xl transition-all duration-200 transform translate-y-2 group-hover:translate-y-0 hover:scale-105"
                >
                  <Play className="w-5 h-5 fill-black ml-0.5" />
                </button>
              </div>
              <h3 className="font-semibold text-white text-sm truncate">{pl.name}</h3>
              <p className="text-xs text-[#a7a7a7] line-clamp-2 mt-1">
                {pl.description || `Playlist • ${(pl.tracks || []).length} songs`}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
