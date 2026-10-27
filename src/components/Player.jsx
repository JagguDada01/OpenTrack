import React, { useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  Volume1,
  VolumeX,
  Heart,
  ArrowDownToLine,
  CheckCircle2,
  ListMusic,
  Mic2,
  HardDrive,
  Loader2,
  AlertCircle,
  ChevronUp,
  Maximize2
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';

export default function Player({
  onToggleLyrics,
  isLyricsOpen,
  onToggleQueue,
  isQueueOpen,
  onExpandPlayer,
  isExpandedPlayer
}) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    isShuffle,
    repeatMode,
    isLoading,
    isOfflineSource,
    errorNotice,
    setErrorNotice,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    nextTrack,
    previousTrack,
    toggleShuffle,
    toggleRepeat,
  } = usePlayer();

  const { isLiked, toggleLike, isDownloaded, downloadTrack, downloadProgressMap } = useLibrary();

  const [isHoveringSeek, setIsHoveringSeek] = useState(false);
  const [seekingTime, setSeekingTime] = useState(null);

  const formatTime = (secs) => {
    if (!secs || isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const displayTime = seekingTime !== null ? seekingTime : currentTime;
  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;

  const trackIsLiked = currentTrack ? isLiked(currentTrack.id) : false;
  const trackIsDownloaded = currentTrack ? isDownloaded(currentTrack.id) : false;
  const downloadProgress = currentTrack ? downloadProgressMap[currentTrack.id] : null;

  return (
    <footer className="h-24 bg-[#181818] border-t border-[#282828] px-4 flex items-center justify-between select-none relative z-40">
      {/* Playback Error Banner */}
      {errorNotice && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-red-600/90 text-white text-xs px-4 py-1.5 rounded-full flex items-center gap-2 shadow-lg backdrop-blur">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>{errorNotice}</span>
          <button
            onClick={() => setErrorNotice(null)}
            className="ml-2 hover:opacity-75 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Left: Track Information */}
      <div className="flex items-center gap-3 w-1/4 min-w-[200px]">
        {currentTrack ? (
          <>
            <div
              onClick={onExpandPlayer}
              className="relative group shrink-0 cursor-pointer"
              title="Click to expand player view"
            >
              <img
                src={currentTrack.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100'}
                alt={currentTrack.title}
                className="w-14 h-14 rounded object-cover shadow"
              />
              {/* Expand overlay on hover */}
              <div className="absolute inset-0 bg-black/60 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow">
                <ChevronUp className="w-5 h-5 text-white" />
              </div>
              {isOfflineSource && (
                <div
                  className="absolute bottom-1 right-1 bg-black/80 rounded-full p-0.5"
                  title="Playing directly from local Mac storage"
                >
                  <HardDrive className="w-3 h-3 text-[#1db954]" />
                </div>
              )}
            </div>

            <div
              onClick={onExpandPlayer}
              className="min-w-0 flex-1 cursor-pointer"
              title="Click to expand player view"
            >
              <div className="flex items-center gap-1.5">
                <p className="font-medium text-white text-sm truncate hover:underline hover:text-[#1db954]">
                  {currentTrack.title}
                </p>
                {isOfflineSource && (
                  <span className="shrink-0 px-1.5 py-0.2 text-[9px] font-semibold bg-[#1db954]/20 text-[#1db954] rounded border border-[#1db954]/40">
                    OFFLINE
                  </span>
                )}
              </div>
              <p className="text-xs text-[#a7a7a7] truncate hover:underline hover:text-white">
                {currentTrack.artist}
              </p>
            </div>

            {/* Like Heart */}
            <button
              onClick={() => toggleLike(currentTrack)}
              className="text-[#a7a7a7] hover:text-white p-1 transition"
              title={trackIsLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            >
              <Heart
                className={`w-5 h-5 transition ${
                  trackIsLiked ? 'text-[#1db954] fill-[#1db954]' : 'hover:scale-110'
                }`}
              />
            </button>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded bg-[#282828] flex items-center justify-center text-[#555]">
              ♪
            </div>
            <div>
              <p className="text-xs text-[#777]">No track playing</p>
              <p className="text-[11px] text-[#555]">Select a song to start</p>
            </div>
          </div>
        )}
      </div>

      {/* Center: Controls & Progress Bar */}
      <div className="flex flex-col items-center gap-1.5 w-2/4 max-w-2xl">
        {/* Buttons */}
        <div className="flex items-center gap-5">
          {/* Shuffle */}
          <button
            onClick={toggleShuffle}
            className={`transition relative ${
              isShuffle ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
            }`}
            title={isShuffle ? 'Disable Shuffle' : 'Enable Shuffle'}
          >
            <Shuffle className="w-4 h-4" />
            {isShuffle && (
              <span className="w-1 h-1 rounded-full bg-[#1db954] absolute -bottom-1 left-1/2 -translate-x-1/2" />
            )}
          </button>

          {/* Previous Track */}
          <button
            onClick={previousTrack}
            disabled={!currentTrack}
            className="text-[#b3b3b3] hover:text-white transition disabled:opacity-40"
            title="Previous (Cmd+Left)"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          {/* Play / Pause / Loading */}
          <button
            onClick={togglePlay}
            disabled={!currentTrack}
            className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center transition hover:scale-105 active:scale-95 disabled:opacity-40"
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-black" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-black" />
            ) : (
              <Play className="w-4 h-4 fill-black ml-0.5" />
            )}
          </button>

          {/* Next Track */}
          <button
            onClick={nextTrack}
            disabled={!currentTrack}
            className="text-[#b3b3b3] hover:text-white transition disabled:opacity-40"
            title="Next (Cmd+Right)"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>

          {/* Repeat */}
          <button
            onClick={toggleRepeat}
            className={`transition relative ${
              repeatMode !== 'off' ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
            }`}
            title={`Repeat: ${repeatMode}`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
            {repeatMode !== 'off' && (
              <span className="w-1 h-1 rounded-full bg-[#1db954] absolute -bottom-1 left-1/2 -translate-x-1/2" />
            )}
          </button>
        </div>

        {/* Seek Progress Bar */}
        <div className="w-full flex items-center gap-2 text-[11px] text-[#a7a7a7] font-medium font-mono">
          <span className="w-9 text-right">{formatTime(displayTime)}</span>
          <div
            className="relative flex-1 h-3 flex items-center cursor-pointer group"
            onMouseEnter={() => setIsHoveringSeek(true)}
            onMouseLeave={() => setIsHoveringSeek(false)}
            onClick={(e) => {
              if (!duration) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              seek(pct * duration);
            }}
          >
            {/* Background track */}
            <div className="w-full h-1 bg-[#4d4d4d] rounded-full overflow-hidden pointer-events-none">
              <div
                className={`h-full transition-all duration-75 ${
                  isHoveringSeek ? 'bg-[#1db954]' : 'bg-white'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            {/* Range input overlay */}
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={displayTime}
              onPointerDown={() => setSeekingTime(currentTime)}
              onChange={(e) => setSeekingTime(parseFloat(e.target.value))}
              onPointerUp={(e) => {
                const val = parseFloat(e.target.value);
                seek(val);
                setSeekingTime(null);
              }}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
          <span className="w-9">{formatTime(duration)}</span>
        </div>
      </div>

      {/* Right: Actions, Download status, Volume */}
      <div className="flex items-center justify-end gap-3 w-1/4 min-w-[200px]">
        {/* Lyrics Button */}
        <button
          onClick={onToggleLyrics}
          className={`p-1.5 rounded-full transition ${
            isLyricsOpen ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
          }`}
          title="Lyrics"
        >
          <Mic2 className="w-4 h-4" />
        </button>

        {/* Queue Button */}
        <button
          onClick={onToggleQueue}
          className={`p-1.5 rounded-full transition ${
            isQueueOpen ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
          }`}
          title="Queue"
        >
          <ListMusic className="w-4 h-4" />
        </button>

        {/* Offline Download button */}
        {currentTrack && (
          <div>
            {downloadProgress ? (
              <div
                className="w-7 h-7 rounded-full bg-[#1db954]/20 flex items-center justify-center"
                title={`Downloading: ${Math.round(downloadProgress.progress || 0)}%`}
              >
                <Loader2 className="w-4 h-4 text-[#1db954] animate-spin" />
              </div>
            ) : trackIsDownloaded ? (
              <div
                className="p-1 text-[#1db954]"
                title="Downloaded offline to your Mac"
              >
                <CheckCircle2 className="w-5 h-5 fill-[#1db954]/20" />
              </div>
            ) : (
              <button
                onClick={() => downloadTrack(currentTrack)}
                className="text-[#b3b3b3] hover:text-white p-1 hover:scale-110 transition"
                title="Download offline to Mac"
              >
                <ArrowDownToLine className="w-5 h-5" />
              </button>
            )}
          </div>
        )}

        {/* Volume Controls */}
        <div className="flex items-center gap-2 group">
          <button
            onClick={toggleMute}
            className="text-[#b3b3b3] hover:text-white transition"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-red-400" />
            ) : volume < 0.5 ? (
              <Volume1 className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <div className="w-20 relative flex items-center">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-full h-1 bg-[#4d4d4d] rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* Expand / Maximize Full Player View Button */}
        {currentTrack && (
          <button
            onClick={onExpandPlayer}
            className={`p-1.5 rounded-full transition ${
              isExpandedPlayer ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white hover:bg-white/10'
            }`}
            title="Expand Full Player View"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </footer>
  );
}
