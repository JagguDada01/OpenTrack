import React from 'react';
import { History, Play, Trash2, Music } from 'lucide-react';
import SongRow from '../components/SongRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export default function RecentsView({ setView }) {
  const { recentTracks, clearPlaybackHistory } = useLibrary();
  const { playTrack } = usePlayer();

  const handlePlayAll = () => {
    if (recentTracks.length > 0) {
      playTrack(recentTracks[0], recentTracks);
    }
  };

  const handleClearHistory = () => {
    if (window.confirm('Are you sure you want to clear your listening history?')) {
      clearPlaybackHistory();
    }
  };

  return (
    <div className="flex-1 overflow-y-auto select-none max-w-full overflow-x-hidden">
      {/* Hero Header */}
      <div className="bg-gradient-to-b from-[#0b3d2c] via-[#07241a] to-[#121212] px-4 md:px-8 pt-6 md:pt-8 pb-4 md:pb-6 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 md:gap-6">
          <div className="w-24 h-24 sm:w-36 sm:h-36 md:w-48 md:h-48 rounded-2xl bg-gradient-to-br from-[#10b981] via-[#059669] to-[#047857] shadow-2xl flex items-center justify-center shrink-0">
            <History className="w-12 h-12 sm:w-16 sm:h-16 md:w-24 md:h-24 text-white drop-shadow-md" />
          </div>

          <div className="space-y-1.5 md:space-y-2 min-w-0 flex-1">
            <span className="text-[10px] md:text-xs uppercase font-extrabold tracking-wider text-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 inline-block">
              Listening History
            </span>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
              Recently Played
            </h1>
            <div className="flex items-center gap-2 md:gap-3 text-xs text-[#d1d5db] pt-1">
              <span className="font-bold text-white">OpenTrack Recents</span>
              <span>•</span>
              <span>{recentTracks.length} tracks</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-3 md:px-8 py-4 md:py-6 space-y-4 md:space-y-6 max-w-full overflow-x-hidden">
        {/* Action Controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={handlePlayAll}
              disabled={recentTracks.length === 0}
              className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition disabled:opacity-40 cursor-pointer"
              title="Play all recent songs"
            >
              <Play className="w-5 h-5 md:w-6 md:h-6 fill-black ml-0.5" />
            </button>
          </div>

          {recentTracks.length > 0 && (
            <button
              onClick={handleClearHistory}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#888] hover:text-red-400 hover:bg-white/5 transition border border-transparent hover:border-red-500/20 cursor-pointer"
              title="Clear all listening history"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>

        {/* Tracks List */}
        {recentTracks.length > 0 ? (
          <div className="space-y-1">
            {recentTracks.map((track, idx) => (
              <SongRow
                key={`recent-${track.id}-${idx}`}
                track={track}
                index={idx}
                playlist={recentTracks}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center text-[#777]">
              <Music className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white">No Recent Songs Yet</h3>
            <p className="text-xs text-[#a7a7a7] max-w-sm">
              Songs you listen to will automatically show up here so you can easily replay your favorite recent tracks.
            </p>
            <button
              onClick={() => setView('home')}
              className="mt-2 px-5 py-2 rounded-full bg-[#1db954] text-black font-bold text-xs hover:scale-105 transition cursor-pointer"
            >
              Explore Music
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
