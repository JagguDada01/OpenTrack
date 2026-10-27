import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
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
  Disc3,
  X
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';

export default function FullPlayerView({ isOpen, onClose }) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    isShuffle,
    repeatMode,
    queue,
    queueIndex,
    isLoading,
    isOfflineSource,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    nextTrack,
    previousTrack,
    toggleShuffle,
    toggleRepeat,
    playTrack,
    removeFromQueue,
  } = usePlayer();

  const {
    isLiked,
    toggleLike,
    isDownloaded,
    downloadTrack,
    downloadProgressMap,
  } = useLibrary();

  const [activeTab, setActiveTab] = useState('player'); // 'player' | 'lyrics' | 'queue'
  const [lyricsData, setLyricsData] = useState(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [isHoveringSeek, setIsHoveringSeek] = useState(false);
  const [seekingTime, setSeekingTime] = useState(null);
  const activeLyricRef = useRef(null);
  const lyricsContainerRef = useRef(null);

  const api = window.electronAPI;

  // Escape key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch lyrics when activeTab is lyrics or currentTrack changes
  useEffect(() => {
    if (!isOpen || !currentTrack) return;
    let isMounted = true;
    setLyricsLoading(true);

    if (api) {
      api.getLyrics(currentTrack.title, currentTrack.artist)
        .then((res) => {
          if (!isMounted) return;
          setLyricsData(res);
          setLyricsLoading(false);
        })
        .catch(() => {
          if (!isMounted) return;
          setLyricsData({ plainLyrics: 'Could not fetch lyrics.', syncedLyrics: null });
          setLyricsLoading(false);
        });
    }

    return () => { isMounted = false; };
  }, [isOpen, currentTrack, api]);

  // Parse synced lyrics
  const parsedSyncedLyrics = React.useMemo(() => {
    if (!lyricsData || !lyricsData.syncedLyrics) return null;
    const lines = lyricsData.syncedLyrics.split('\n');
    const result = [];
    const timeRegex = /\[(\d{2}):(\d{2})\.?(\d{2,3})?\]/;

    lines.forEach((line) => {
      const match = line.match(timeRegex);
      if (match) {
        const mins = parseInt(match[1], 10);
        const secs = parseInt(match[2], 10);
        const ms = match[3] ? parseInt(match[3], 10) / (match[3].length === 2 ? 100 : 1000) : 0;
        const total = mins * 60 + secs + ms;
        const text = line.replace(timeRegex, '').trim();
        if (text) result.push({ time: total, text });
      }
    });

    return result.length > 0 ? result : null;
  }, [lyricsData]);

  let activeIndex = -1;
  if (parsedSyncedLyrics) {
    for (let i = 0; i < parsedSyncedLyrics.length; i++) {
      if (currentTime >= parsedSyncedLyrics[i].time) {
        activeIndex = i;
      } else {
        break;
      }
    }
  }

  // Smoothly center the active lyric line with bulge animation
  useEffect(() => {
    if (activeLyricRef.current && lyricsContainerRef.current) {
      const container = lyricsContainerRef.current;
      const activeEl = activeLyricRef.current;
      const targetScroll = activeEl.offsetTop - (container.clientHeight / 2) + (activeEl.clientHeight / 2);
      container.scrollTo({
        top: Math.max(0, targetScroll),
        behavior: 'smooth',
      });
    }
  }, [activeIndex, activeTab]);

  if (!isOpen || !currentTrack) return null;

  const formatTime = (secs) => {
    if (!secs || isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const displayTime = seekingTime !== null ? seekingTime : currentTime;
  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;
  const trackLiked = isLiked(currentTrack.id);
  const trackDownloaded = isDownloaded(currentTrack.id);
  const downloadProgress = downloadProgressMap[currentTrack.id];
  const upcomingQueue = queue.slice(queueIndex + 1);

  return (
    <div className="fixed inset-0 bg-gradient-to-b from-[#1b2b2b] via-[#12181b] to-[#121212] z-50 flex flex-col select-none overflow-hidden animate-in fade-in duration-200">
      {/* Top Header / Collapse Bar */}
      <div className="h-16 px-8 flex items-center justify-between border-b border-white/10 drag-region">
        {/* Collapse button */}
        <button
          onClick={onClose}
          className="no-drag flex items-center gap-2 text-[#b3b3b3] hover:text-white transition px-3 py-1.5 rounded-full hover:bg-white/10"
          title="Collapse Player (Esc)"
        >
          <ChevronDown className="w-5 h-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">Collapse</span>
        </button>

        {/* Center Mode Switcher Tabs */}
        <div className="no-drag flex items-center gap-1 bg-black/40 p-1 rounded-full border border-white/10">
          <button
            onClick={() => setActiveTab('player')}
            className={`px-4 py-1 rounded-full text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'player' ? 'bg-[#1db954] text-black shadow' : 'text-[#b3b3b3] hover:text-white'
            }`}
          >
            <Disc3 className="w-3.5 h-3.5" />
            <span>Now Playing</span>
          </button>
          <button
            onClick={() => setActiveTab('lyrics')}
            className={`px-4 py-1 rounded-full text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'lyrics' ? 'bg-[#1db954] text-black shadow' : 'text-[#b3b3b3] hover:text-white'
            }`}
          >
            <Mic2 className="w-3.5 h-3.5" />
            <span>Lyrics</span>
          </button>
          <button
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-1 rounded-full text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'queue' ? 'bg-[#1db954] text-black shadow' : 'text-[#b3b3b3] hover:text-white'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>Queue ({upcomingQueue.length})</span>
          </button>
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="no-drag w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 flex items-center justify-center text-[#b3b3b3] hover:text-white transition"
          title="Close (Esc)"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto px-8 py-6 flex flex-col items-center justify-center max-w-4xl mx-auto w-full">
        {/* TAB 1: PLAYER VIEW */}
        {activeTab === 'player' && (
          <div className="w-full max-w-lg flex flex-col items-center space-y-6">
            {/* Big Album Artwork */}
            <div className="relative group w-72 h-72 sm:w-80 sm:h-80 rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.8)] border border-white/10 bg-[#1e1e1e]">
              <img
                src={currentTrack.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400'}
                alt={currentTrack.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              {isOfflineSource && (
                <div className="absolute top-3 left-3 px-2.5 py-1 bg-black/80 backdrop-blur rounded-full flex items-center gap-1.5 text-xs font-bold text-[#1db954] border border-[#1db954]/40">
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>OFFLINE DISK</span>
                </div>
              )}
            </div>

            {/* Song Meta & Actions */}
            <div className="w-full flex items-center justify-between pt-2">
              <div className="min-w-0 flex-1 pr-4">
                <h2 className="text-2xl font-black text-white truncate tracking-tight">
                  {currentTrack.title}
                </h2>
                <p className="text-sm font-semibold text-[#a7a7a7] truncate mt-0.5">
                  {currentTrack.artist}
                </p>
                {currentTrack.album && (
                  <p className="text-xs text-[#777] truncate mt-0.5">
                    {currentTrack.album}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {/* Download Offline Button */}
                {downloadProgress ? (
                  <div
                    className="w-9 h-9 rounded-full bg-[#1db954]/20 flex items-center justify-center text-[#1db954]"
                    title={`Downloading: ${Math.round(downloadProgress.progress || 0)}%`}
                  >
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                ) : trackDownloaded ? (
                  <div
                    className="p-2 text-[#1db954]"
                    title="Saved offline on your Mac"
                  >
                    <CheckCircle2 className="w-6 h-6 fill-[#1db954]/20" />
                  </div>
                ) : (
                  <button
                    onClick={() => downloadTrack(currentTrack)}
                    className="p-2 rounded-full text-[#b3b3b3] hover:text-white hover:bg-white/10 transition"
                    title="Download offline to Mac"
                  >
                    <ArrowDownToLine className="w-6 h-6" />
                  </button>
                )}

                {/* Like Button */}
                <button
                  onClick={() => toggleLike(currentTrack)}
                  className="p-2 rounded-full transition hover:scale-110 active:scale-95"
                  title={trackLiked ? 'Remove from Liked' : 'Save to Liked'}
                >
                  <Heart
                    className={`w-6 h-6 transition ${
                      trackLiked ? 'text-[#1db954] fill-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Scrubber Progress Slider */}
            <div className="w-full space-y-1">
              <div
                className="relative w-full h-4 flex items-center cursor-pointer group"
                onMouseEnter={() => setIsHoveringSeek(true)}
                onMouseLeave={() => setIsHoveringSeek(false)}
                onClick={(e) => {
                  if (!duration) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  seek(pct * duration);
                }}
              >
                <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden pointer-events-none">
                  <div
                    className={`h-full transition-all duration-75 ${
                      isHoveringSeek ? 'bg-[#1db954]' : 'bg-white'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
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
              <div className="flex items-center justify-between text-xs font-mono text-[#a7a7a7]">
                <span>{formatTime(displayTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Big Playback Controls */}
            <div className="flex items-center justify-between w-full max-w-sm pt-2">
              {/* Shuffle */}
              <button
                onClick={toggleShuffle}
                className={`p-2 transition relative ${
                  isShuffle ? 'text-[#1db954]' : 'text-[#a7a7a7] hover:text-white'
                }`}
                title={isShuffle ? 'Disable Shuffle' : 'Enable Shuffle'}
              >
                <Shuffle className="w-5 h-5" />
                {isShuffle && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1db954] absolute bottom-0 left-1/2 -translate-x-1/2" />
                )}
              </button>

              {/* Previous */}
              <button
                onClick={previousTrack}
                className="text-[#b3b3b3] hover:text-white transition p-2 hover:scale-110 active:scale-95"
                title="Previous (Cmd+Left)"
              >
                <SkipBack className="w-7 h-7 fill-current" />
              </button>

              {/* Huge Play/Pause Button */}
              <button
                onClick={togglePlay}
                className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 shadow-2xl"
                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              >
                {isLoading ? (
                  <Loader2 className="w-7 h-7 animate-spin text-black" />
                ) : isPlaying ? (
                  <Pause className="w-7 h-7 fill-black" />
                ) : (
                  <Play className="w-7 h-7 fill-black ml-1" />
                )}
              </button>

              {/* Next */}
              <button
                onClick={nextTrack}
                className="text-[#b3b3b3] hover:text-white transition p-2 hover:scale-110 active:scale-95"
                title="Next (Cmd+Right)"
              >
                <SkipForward className="w-7 h-7 fill-current" />
              </button>

              {/* Repeat */}
              <button
                onClick={toggleRepeat}
                className={`p-2 transition relative ${
                  repeatMode !== 'off' ? 'text-[#1db954]' : 'text-[#a7a7a7] hover:text-white'
                }`}
                title={`Repeat: ${repeatMode}`}
              >
                {repeatMode === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
                {repeatMode !== 'off' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1db954] absolute bottom-0 left-1/2 -translate-x-1/2" />
                )}
              </button>
            </div>

            {/* Bottom Volume Slider */}
            <div className="flex items-center gap-3 w-64 pt-2">
              <button onClick={toggleMute} className="text-[#a7a7a7] hover:text-white transition">
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-5 h-5 text-red-400" />
                ) : volume < 0.5 ? (
                  <Volume1 className="w-5 h-5" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-[#4d4d4d] rounded-lg cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* TAB 2: SYNCHRONIZED LYRICS VIEW */}
        {activeTab === 'lyrics' && (
          <div
            ref={lyricsContainerRef}
            className="w-full max-w-3xl flex-1 overflow-y-auto no-scrollbar lyrics-mask py-[38vh] px-4 text-center select-none"
          >
            {lyricsLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-[#a7a7a7]">
                <Loader2 className="w-8 h-8 animate-spin text-[#1db954]" />
                <p className="text-sm">Loading synchronized lyrics...</p>
              </div>
            ) : parsedSyncedLyrics ? (
              <div className="space-y-3 w-full">
                {parsedSyncedLyrics.map((item, idx) => {
                  const distance = activeIndex >= 0 ? Math.abs(idx - activeIndex) : 999;
                  let lineClass = 'lyrics-line-far';
                  if (distance === 0) lineClass = 'lyrics-line-active';
                  else if (distance === 1) lineClass = 'lyrics-line-near';
                  else if (distance === 2) lineClass = 'lyrics-line-mid';

                  return (
                    <p
                      key={idx}
                      ref={idx === activeIndex ? activeLyricRef : null}
                      onClick={() => seek(item.time)}
                      className={`lyrics-line ${lineClass} text-2xl sm:text-3xl my-6 leading-relaxed cursor-pointer hover:opacity-90 hover:scale-[1.04]`}
                    >
                      {item.text}
                    </p>
                  );
                })}
              </div>
            ) : lyricsData && lyricsData.plainLyrics ? (
              <div className="whitespace-pre-line text-lg font-medium text-white/80 leading-loose py-8">
                {lyricsData.plainLyrics}
              </div>
            ) : (
              <p className="text-[#777] text-sm py-20">No lyrics found for this song.</p>
            )}
          </div>
        )}

        {/* TAB 3: QUEUE VIEW */}
        {activeTab === 'queue' && (
          <div className="w-full max-w-xl flex-1 flex flex-col space-y-4 py-4">
            <h3 className="text-sm font-bold text-[#a7a7a7] uppercase tracking-wider">
              Now Playing
            </h3>
            <div className="flex items-center gap-3 p-3 bg-white/10 rounded-xl">
              <img
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                className="w-12 h-12 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-white text-sm truncate text-[#1db954]">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-[#a7a7a7] truncate">{currentTrack.artist}</p>
              </div>
            </div>

            <h3 className="text-sm font-bold text-[#a7a7a7] uppercase tracking-wider pt-2">
              Next In Queue ({upcomingQueue.length})
            </h3>

            {upcomingQueue.length === 0 ? (
              <p className="text-xs text-[#777] text-center py-8">No more upcoming songs.</p>
            ) : (
              <div className="space-y-1 overflow-y-auto max-h-[340px] pr-2">
                {upcomingQueue.map((t, i) => {
                  const actualIdx = queueIndex + 1 + i;
                  return (
                    <div
                      key={`${t.id}-${actualIdx}`}
                      onClick={() => playTrack(t)}
                      className="group flex items-center justify-between p-2.5 rounded-lg hover:bg-white/10 cursor-pointer transition"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <img
                          src={t.thumbnail}
                          alt={t.title}
                          className="w-10 h-10 rounded-md object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-white text-xs truncate group-hover:text-[#1db954]">
                            {t.title}
                          </p>
                          <p className="text-[11px] text-[#a7a7a7] truncate">{t.artist}</p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFromQueue(actualIdx);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-[#777] hover:text-red-400 transition"
                        title="Remove from Queue"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
