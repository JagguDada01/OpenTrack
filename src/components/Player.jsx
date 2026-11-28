import React, { useState, useRef, useEffect } from 'react';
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
  Maximize2,
  Moon,
  Timer,
  Check,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';

export default function Player({
  onToggleLyrics,
  isLyricsOpen,
  onToggleQueue,
  isQueueOpen,
  onExpandPlayer,
  isExpandedPlayer,
  isDark = true,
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
    sleepTimerMode,
    sleepTimerFormatted,
    setSleepTimer,
  } = usePlayer();

  const { isLiked, toggleLike, isDownloaded, downloadTrack, downloadProgressMap } = useLibrary();

  const [isHoveringSeek, setIsHoveringSeek] = useState(false);
  const [seekingTime, setSeekingTime] = useState(null);
  const [isSleepMenuOpen, setIsSleepMenuOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('');
  const sleepMenuRef = useRef(null);

  // Close sleep menu when clicked outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sleepMenuRef.current && !sleepMenuRef.current.contains(e.target)) {
        setIsSleepMenuOpen(false);
      }
    };
    if (isSleepMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isSleepMenuOpen]);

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
    <footer className={`select-none relative z-40 shrink-0 w-full backdrop-blur-xl border-t transition-colors duration-300 ${
      isDark
        ? 'bg-[#121315]/95 border-white/10 text-white'
        : 'bg-white/95 border-[#e5e7eb] text-[#111827] shadow-[0_-4px_20px_rgba(0,0,0,0.03)]'
    }`}>
      {/* Playback Error Banner */}
      {errorNotice && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-red-600/90 text-white text-xs px-4 py-1.5 rounded-full flex items-center gap-2 shadow-lg backdrop-blur z-50">
          <AlertCircle className="w-3.5 h-3.5" />
          <span className="truncate max-w-[200px] sm:max-w-none">{errorNotice}</span>
          <button
            onClick={() => setErrorNotice(null)}
            className="ml-2 hover:opacity-75 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* --- MOBILE MINI PLAYER (< md) --- */}
      <div className={`flex md:hidden items-center justify-between w-full h-[64px] border-t px-3 relative ${
        isDark ? 'bg-[#181818] border-[#282828]' : 'bg-[#fcfcfd] border-[#e5e7eb]'
      }`}>
        {/* Top micro progress bar for mobile */}
        <div className={`absolute top-0 left-0 right-0 h-[2.5px] ${isDark ? 'bg-[#2a2a2a]' : 'bg-[#e5e7eb]'}`}>
          <div
            className="h-full bg-[#1db954] transition-all duration-150"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {currentTrack ? (
          <>
            <div
              onClick={onExpandPlayer}
              className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer pr-2"
            >
              <img
                src={currentTrack.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=120'}
                alt={currentTrack.title}
                className={`w-11 h-11 rounded-lg object-cover shadow shrink-0 ${isDark ? 'bg-[#222]' : 'bg-[#e5e7eb]'}`}
              />
              <div className="min-w-0 flex-1">
                <p className={`font-bold text-sm truncate ${isDark ? 'text-white' : 'text-[#111827]'}`}>
                  {currentTrack.title}
                </p>
                <p className={`text-xs truncate mt-0.5 ${isDark ? 'text-[#a7a7a7]' : 'text-[#6b7280]'}`}>
                  {currentTrack.artist}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => toggleLike(currentTrack)}
                className={`p-2 transition active:scale-95 cursor-pointer ${
                  isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
                }`}
              >
                <Heart
                  className={`w-5 h-5 ${trackIsLiked ? 'text-[#1db954] fill-[#1db954]' : ''}`}
                />
              </button>
              <button
                onClick={togglePlay}
                disabled={isLoading}
                className={`w-10 h-10 rounded-full flex items-center justify-center shadow hover:scale-105 active:scale-90 transition cursor-pointer ${
                  isDark ? 'bg-white text-black' : 'bg-[#111827] text-white hover:bg-black'
                }`}
              >
                {isLoading ? (
                  <Loader2 className={`w-5 h-5 animate-spin ${isDark ? 'text-black' : 'text-white'}`} />
                ) : isPlaying ? (
                  <Pause className={`w-5 h-5 ${isDark ? 'fill-black' : 'fill-white'}`} />
                ) : (
                  <Play className={`w-5 h-5 ml-0.5 ${isDark ? 'fill-black' : 'fill-white'}`} />
                )}
              </button>
            </div>
          </>
        ) : (
          <div className={`flex items-center gap-2 text-sm ${isDark ? 'text-[#777]' : 'text-[#6b7280]'}`}>
            <span>♪ Select a song to play</span>
          </div>
        )}
      </div>

      {/* --- DESKTOP PLAYER (>= md) --- */}
      <div className="hidden md:grid grid-cols-[1fr_minmax(320px,580px)_1fr] items-center w-full h-[74px] px-3 sm:px-4 relative">
        {/* Left: Track Information */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-3">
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
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg object-cover shadow bg-[#222]"
                />
                {/* Expand overlay on hover */}
                <div className="absolute inset-0 bg-black/60 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow">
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
                className="min-w-0 flex-1 cursor-pointer pr-1"
                title="Click to expand player view"
              >
                <div className="flex items-center gap-1.5">
                  <p className={`font-bold text-xs sm:text-sm truncate hover:underline hover:text-[#1db954] tracking-tight ${
                    isDark ? 'text-white' : 'text-[#111827]'
                  }`}>
                    {currentTrack.title}
                  </p>
                  {isOfflineSource && (
                    <span className="shrink-0 px-1 py-0.2 text-[8px] font-semibold bg-[#1db954]/20 text-[#1ed760] rounded border border-[#1ed760]/40">
                      OFFLINE
                    </span>
                  )}
                </div>
                <p className={`text-[11px] sm:text-xs truncate font-semibold mt-0.5 hover:underline ${
                  isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
                }`}>
                  {currentTrack.artist}
                </p>
              </div>

              {/* Like Heart */}
              <button
                onClick={() => toggleLike(currentTrack)}
                className={`p-1 transition shrink-0 hover:scale-110 active:scale-95 cursor-pointer ${
                  isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
                }`}
                title={trackIsLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
              >
                <Heart
                  className={`w-4.5 h-4.5 transition ${
                    trackIsLiked ? 'text-[#1ed760] fill-[#1ed760]' : ''
                  }`}
                />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${
                isDark ? 'bg-[#222] text-[#555]' : 'bg-[#e5e7eb] text-[#9ca3af]'
              }`}>
                ♪
              </div>
              <div>
                <p className={`text-xs ${isDark ? 'text-[#777]' : 'text-[#6b7280]'}`}>No track playing</p>
                <p className={`text-[10px] ${isDark ? 'text-[#555]' : 'text-[#9ca3af]'}`}>Select a song to start</p>
              </div>
            </div>
          )}
        </div>

        {/* Center: Controls & Progress Bar (Locked dead-center) */}
        <div className="flex flex-col items-center justify-center gap-1.5 w-full min-w-0 px-2 mx-auto">
          {/* Controls Row */}
          <div className="flex items-center gap-6">
            {/* Shuffle */}
            <button
              onClick={toggleShuffle}
              className={`transition relative cursor-pointer ${
                isShuffle ? 'text-[#1db954]' : isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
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
              className={`transition disabled:opacity-40 hover:scale-110 active:scale-95 cursor-pointer ${
                isDark ? 'text-[#b3b3b3] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
              }`}
              title="Previous (Cmd+Left)"
            >
              <SkipBack className="w-4.5 h-4.5 fill-current" />
            </button>

            {/* Play / Pause / Loading Button */}
            <button
              onClick={togglePlay}
              disabled={!currentTrack}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition hover:scale-105 active:scale-95 shadow-md disabled:opacity-40 cursor-pointer ${
                isDark ? 'bg-white text-black' : 'bg-[#111827] text-white hover:bg-black'
              }`}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {isLoading ? (
                <Loader2 className={`w-4 h-4 animate-spin ${isDark ? 'text-black' : 'text-white'}`} />
              ) : isPlaying ? (
                <Pause className={`w-4 h-4 ${isDark ? 'fill-black' : 'fill-white'}`} />
              ) : (
                <Play className={`w-4 h-4 ml-0.5 ${isDark ? 'fill-black' : 'fill-white'}`} />
              )}
            </button>

            {/* Next Track */}
            <button
              onClick={nextTrack}
              disabled={!currentTrack}
              className={`transition disabled:opacity-40 hover:scale-110 active:scale-95 cursor-pointer ${
                isDark ? 'text-[#b3b3b3] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
              }`}
              title="Next (Cmd+Right)"
            >
              <SkipForward className="w-4.5 h-4.5 fill-current" />
            </button>

            {/* Repeat */}
            <button
              onClick={toggleRepeat}
              className={`transition relative cursor-pointer ${
                repeatMode !== 'off' ? 'text-[#1db954]' : isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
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

          {/* Progress Slider Row */}
          <div className={`w-full flex items-center gap-2.5 text-[11px] font-medium font-mono ${
            isDark ? 'text-[#a7a7a7]' : 'text-[#6b7280]'
          }`}>
            <span className="w-8 text-right shrink-0">{formatTime(displayTime)}</span>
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
              <div className={`w-full h-1 rounded-full overflow-hidden pointer-events-none ${
                isDark ? 'bg-[#3a3b3e]' : 'bg-[#e5e7eb]'
              }`}>
                <div
                  className="h-full bg-[#1db954] transition-all duration-75"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* Circular thumb dot */}
              <div
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full shadow-md pointer-events-none transition-transform duration-75 group-hover:scale-125 ${
                  isDark ? 'bg-white' : 'bg-[#111827]'
                }`}
                style={{ left: `${progressPercent}%` }}
              />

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
            <span className="w-8 text-left shrink-0">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right: Actions, Download status, Volume */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 min-w-0 pl-3">
          {/* Lyrics Button */}
          <button
            onClick={onToggleLyrics}
            className={`p-1.5 rounded-full transition cursor-pointer ${
              isLyricsOpen ? 'text-[#1db954]' : isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
            }`}
            title="Lyrics"
          >
            <Mic2 className="w-4 h-4" />
          </button>

          {/* Queue Button */}
          <button
            onClick={onToggleQueue}
            className={`p-1.5 rounded-full transition cursor-pointer ${
              isQueueOpen ? 'text-[#1db954]' : isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
            }`}
            title="Queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          {/* Sleep Timer (Desktop / Mac) */}
          <div className="relative" ref={sleepMenuRef}>
            <button
              onClick={() => setIsSleepMenuOpen(!isSleepMenuOpen)}
              className={`px-2.5 py-1 rounded-full transition flex items-center gap-1.5 cursor-pointer ${
                sleepTimerMode
                  ? 'text-[#1db954] bg-[#1db954]/15 border border-[#1db954]/30 shadow-md ring-1 ring-[#1db954]/20'
                  : isDark ? 'text-[#a7a7a7] hover:text-white hover:bg-white/5' : 'text-[#6b7280] hover:text-[#111827] hover:bg-black/5'
              }`}
              title={sleepTimerMode ? `Sleep Timer: ${sleepTimerFormatted}` : 'Sleep Timer'}
            >
              <Moon className={`w-4 h-4 ${sleepTimerMode ? 'fill-[#1db954]' : ''}`} />
              {sleepTimerMode && (
                <span className="text-[11px] font-mono font-bold tracking-tight text-[#1db954]">
                  {sleepTimerFormatted || (typeof sleepTimerMode === 'number' ? `${sleepTimerMode}m` : 'Active')}
                </span>
              )}
            </button>

            {/* Sleep Timer Floating Dropdown */}
            {isSleepMenuOpen && (
              <div className={`absolute bottom-full mb-3 right-0 w-64 backdrop-blur-2xl border rounded-2xl p-3.5 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 ${
                isDark ? 'bg-[#1b1c20]/98 border-white/15 text-white' : 'bg-white/98 border-[#e5e7eb] text-[#111827] shadow-xl'
              }`}>
                <div className={`flex items-center justify-between pb-2 mb-2 border-b ${
                  isDark ? 'border-white/10' : 'border-[#e5e7eb]'
                }`}>
                  <div className="flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5 text-[#1db954] fill-[#1db954]" />
                    <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-white' : 'text-[#111827]'}`}>Sleep Timer</span>
                  </div>
                  {sleepTimerMode && (
                    <button
                      onClick={() => {
                        setSleepTimer(0);
                        setIsSleepMenuOpen(false);
                      }}
                      className="text-[11px] text-red-400 hover:text-red-300 font-semibold cursor-pointer"
                    >
                      Turn Off
                    </button>
                  )}
                </div>

                {sleepTimerMode && (
                  <div className="mb-2.5 px-3 py-2 bg-[#1db954]/15 border border-[#1db954]/25 rounded-xl flex items-center justify-between text-xs">
                    <span className={isDark ? 'text-white/80 font-medium' : 'text-gray-700 font-medium'}>Timer Active:</span>
                    <span className="text-[#1db954] font-bold font-mono text-sm tracking-wide">
                      {sleepTimerFormatted || (typeof sleepTimerMode === 'number' ? `${sleepTimerMode}m` : 'End of Track')}
                    </span>
                  </div>
                )}

                <div className="space-y-1">
                  {[
                    { label: '15 Minutes', val: 15 },
                    { label: '30 Minutes', val: 30 },
                    { label: '45 Minutes', val: 45 },
                    { label: '1 Hour', val: 60 },
                    { label: 'End of Track', val: 'end_of_track' },
                  ].map((item) => (
                    <button
                      key={String(item.val)}
                      onClick={() => {
                        setSleepTimer(item.val);
                        setIsSleepMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition cursor-pointer ${
                        sleepTimerMode === item.val
                          ? 'bg-[#1db954] text-black font-bold'
                          : isDark ? 'text-[#d4d4d4] hover:bg-white/10 hover:text-white' : 'text-[#4b5563] hover:bg-black/5 hover:text-[#111827]'
                      }`}
                    >
                      <span>{item.label}</span>
                      {sleepTimerMode === item.val && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>

                {/* Custom Minutes Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const mins = parseInt(customMinutes, 10);
                    if (!isNaN(mins) && mins > 0) {
                      setSleepTimer(mins);
                      setCustomMinutes('');
                      setIsSleepMenuOpen(false);
                    }
                  }}
                  className={`mt-2.5 pt-2 border-t flex items-center gap-1.5 ${isDark ? 'border-white/10' : 'border-[#e5e7eb]'}`}
                >
                  <input
                    type="number"
                    min="1"
                    max="480"
                    placeholder="Custom min"
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    className={`w-full border rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#1db954] ${
                      isDark ? 'bg-[#141414] border-white/10 text-white' : 'bg-[#f3f4f6] border-[#d1d5db] text-[#111827]'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={!customMinutes || parseInt(customMinutes, 10) <= 0}
                    className="px-3 py-1.5 bg-[#1db954] hover:bg-[#1aa34a] disabled:opacity-40 text-black font-bold text-xs rounded-lg transition shrink-0 cursor-pointer"
                  >
                    Set
                  </button>
                </form>
              </div>
            )}
          </div>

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
                  <CheckCircle2 className="w-4.5 h-4.5 fill-[#1db954]/20" />
                </div>
              ) : (
                <button
                  onClick={() => downloadTrack(currentTrack)}
                  className={`p-1 hover:scale-110 transition cursor-pointer ${
                    isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
                  }`}
                  title="Download offline to Mac"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Volume Controls (revealed when window has comfortable width >= 1100px) */}
          <div className="hidden min-[1100px]:flex items-center gap-2 group">
            <button
              onClick={toggleMute}
              className={`transition cursor-pointer ${
                isDark ? 'text-[#a7a7a7] hover:text-white' : 'text-[#6b7280] hover:text-[#111827]'
              }`}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : volume < 0.5 ? (
                <Volume1 className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <div className="w-18 sm:w-20 relative flex items-center h-3 cursor-pointer">
              {/* Background & filled track */}
              <div className={`w-full h-1 rounded-full overflow-hidden pointer-events-none ${
                isDark ? 'bg-[#3a3b3e]' : 'bg-[#e5e7eb]'
              }`}>
                <div
                  className="h-full bg-[#1db954] transition-all duration-75"
                  style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
                />
              </div>
              {/* Circular green thumb dot as in screenshot 4.01.22 */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#1db954] shadow pointer-events-none transition-transform duration-75 group-hover:scale-110"
                style={{ left: `${(isMuted ? 0 : volume) * 100}%` }}
              />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          {/* Expand / Maximize Full Player View Button */}
          {currentTrack && (
            <button
              onClick={onExpandPlayer}
              className={`p-1.5 rounded-full transition cursor-pointer ${
                isExpandedPlayer ? 'text-[#1db954]' : isDark ? 'text-[#a7a7a7] hover:text-white hover:bg-white/10' : 'text-[#6b7280] hover:text-[#111827] hover:bg-black/5'
              }`}
              title="Expand Full Player View"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
