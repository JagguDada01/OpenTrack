import React from 'react';
import { Heart, Play, ArrowDownToLine, Music } from 'lucide-react';
import SongRow from '../components/SongRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export default function LikedSongsView({ setView }) {
  const { likedSongs, downloadTrack, downloadTracks, isDownloaded } = useLibrary();
  const { playTrack } = usePlayer();

  const handlePlayAll = () => {
    if (likedSongs.length > 0) {
      playTrack(likedSongs[0], likedSongs);
    }
  };

  const handleDownloadAll = () => {
    const toDownload = likedSongs.filter((t) => !isDownloaded(t.id));
    if (toDownload.length > 0) {
      downloadTracks ? downloadTracks(toDownload) : toDownload.forEach((t) => downloadTrack(t));
    }
  };

  return (
    <div className="flex-1 overflow-y-auto select-none max-w-full overflow-x-hidden">
      {/* Hero Header */}
      <div className="bg-gradient-to-b from-[#4a159d] via-[#2f0c66] to-[#121212] px-4 md:px-8 pt-6 md:pt-8 pb-4 md:pb-6 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 md:gap-6">
          <div className="w-24 h-24 sm:w-36 sm:h-36 md:w-48 md:h-48 rounded-xl bg-gradient-to-br from-[#450af5] to-[#8e8ee5] shadow-2xl flex items-center justify-center shrink-0">
            <Heart className="w-12 h-12 sm:w-16 sm:h-16 md:w-24 md:h-24 text-white fill-white drop-shadow-md" />
          </div>

          <div className="space-y-1.5 md:space-y-2 min-w-0 flex-1">
            <span className="text-[10px] md:text-xs uppercase font-extrabold tracking-wider text-purple-200">
              Playlist
            </span>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
              Liked Songs
            </h1>
            <div className="flex items-center gap-2 md:gap-3 text-xs text-[#d1d5db] pt-1">
              <span className="font-bold text-white">OpenTrack User</span>
              <span>•</span>
              <span>{likedSongs.length} songs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-3 md:px-8 py-4 md:py-6 space-y-4 md:space-y-6 max-w-full overflow-x-hidden">
        {/* Action Controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={handlePlayAll}
            disabled={likedSongs.length === 0}
            className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition disabled:opacity-40"
            title="Play all liked songs"
          >
            <Play className="w-5 h-5 md:w-6 md:h-6 fill-black ml-0.5" />
          </button>

          {likedSongs.length > 0 && (
            <button
              onClick={handleDownloadAll}
              className="px-4 py-2 rounded-full bg-[#242424] hover:bg-[#2e2e2e] text-white text-xs font-semibold flex items-center gap-2 transition border border-white/10"
              title="Download all liked songs for offline listening"
            >
              <ArrowDownToLine className="w-4 h-4 text-[#1db954]" />
              <span>Download All Offline</span>
            </button>
          )}
        </div>

        {/* Songs List */}
        {likedSongs.length === 0 ? (
          <div className="text-center py-16 space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#181818] flex items-center justify-center mx-auto text-[#777]">
              <Heart className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">Songs you like will appear here</h3>
              <p className="text-xs text-[#a7a7a7] mt-1 max-w-sm mx-auto">
                Save songs by tapping the heart icon anywhere in the app.
              </p>
            </div>
            <button
              onClick={() => setView('search')}
              className="px-6 py-2.5 rounded-full bg-white text-black font-bold text-xs hover:scale-105 active:scale-95 transition"
            >
              Find songs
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
              {likedSongs.map((t, idx) => (
                <SongRow
                  key={t.id}
                  track={t}
                  index={idx}
                  playlist={likedSongs}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
