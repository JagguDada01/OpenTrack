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
  X,
  Sparkles,
  Key,
  MoreVertical,
  Timer,
  ListPlus,
  Trash2,
  Check
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { apiBridge } from '../services/apiBridge';

export default function FullPlayerView({ isOpen, onClose, onOpenSettings }) {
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
    addToQueue,
    sleepTimerMinutes,
    sleepTimerEndsAt,
    setSleepTimer,
    clearQueue,
  } = usePlayer();

  const {
    isLiked,
    toggleLike,
    isDownloaded,
    downloadTrack,
    deleteDownloadedTrack,
    downloadProgressMap,
    playlists,
    addTrackToPlaylist,
  } = useLibrary();

  const [activeTab, setActiveTab] = useState('player'); // 'player' | 'lyrics' | 'queue'
  const [lyricsData, setLyricsData] = useState(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [inlineApiKey, setInlineApiKey] = useState('');
  const [showInlineKeyInput, setShowInlineKeyInput] = useState(false);
  const [isHoveringSeek, setIsHoveringSeek] = useState(false);
  const [seekingTime, setSeekingTime] = useState(null);
  const activeLyricRef = useRef(null);
  const lyricsContainerRef = useRef(null);
  const activeAiRequestId = useRef(0);

  // Bottom drawer options state
  const [isMenuDrawerOpen, setIsMenuDrawerOpen] = useState(false);
  const [drawerSubView, setDrawerSubView] = useState('menu'); // 'menu' | 'playlists' | 'timer'
  const [drawerNotice, setDrawerNotice] = useState(null);

  const api = apiBridge;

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
    activeAiRequestId.current += 1;
    setIsGeneratingAI(false);
    setAiError(null);
    setShowInlineKeyInput(false);
    setLyricsLoading(true);

    if (api) {
      const dur = duration || currentTrack.duration || 210;
      api.getLyrics(currentTrack.id, currentTrack.title, currentTrack.artist, dur)
        .then((res) => {
          if (!isMounted) return;
          setLyricsData(res);
          setLyricsLoading(false);
        })
        .catch(() => {
          if (!isMounted) return;
          setLyricsData({ plainLyrics: null, syncedLyrics: null });
          setLyricsLoading(false);
        });
    }

    return () => { isMounted = false; };
  }, [isOpen, currentTrack, api, duration]);

  const handleGenerateAILyrics = async (customKey = null) => {
    if (!currentTrack || !api) return;
    const reqId = ++activeAiRequestId.current;
    setIsGeneratingAI(true);
    setAiError(null);
    try {
      const dur = duration || currentTrack.duration || 210;
      let res;
      if (customKey) {
        await api.updateSettings({ geminiApiKey: customKey.trim() });
        res = await api.generateAILyrics(currentTrack.title, currentTrack.artist, dur, customKey.trim(), currentTrack.id);
      } else {
        res = await api.generateAILyrics(currentTrack.title, currentTrack.artist, dur, null, currentTrack.id);
      }

      if (activeAiRequestId.current !== reqId) return;

      if (res && (res.syncedLyrics || res.plainLyrics)) {
        setLyricsData(res);
        setShowInlineKeyInput(false);
      } else if (res && res.error === 'NO_API_KEY') {
        setShowInlineKeyInput(true);
        setAiError('A free Google Gemini API key is required to generate AI lyrics.');
      } else {
        setAiError(res?.error || 'Could not generate lyrics with AI.');
      }
    } catch (err) {
      if (activeAiRequestId.current !== reqId) return;
      const msg = err.message || '';
      if (msg.includes('NO_API_KEY')) {
        setShowInlineKeyInput(true);
        setAiError('A free Google Gemini API key is required to generate AI lyrics.');
      } else {
        setAiError(msg || 'AI lyrics generation failed.');
      }
    } finally {
      if (activeAiRequestId.current === reqId) {
        setIsGeneratingAI(false);
      }
    }
  };

  const handleCancelAILyrics = () => {
    activeAiRequestId.current += 1;
    setIsGeneratingAI(false);
    setAiError(null);
  };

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
      const containerRect = container.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      const relativeTop = activeRect.top - containerRect.top + container.scrollTop;
      const targetScroll = relativeTop - (container.clientHeight / 2) + (activeEl.clientHeight / 2);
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
      <div className="min-h-[calc(3.5rem+max(env(safe-area-inset-top),34px))] md:min-h-16 pt-[max(env(safe-area-inset-top),34px)] md:pt-0 pb-2 md:pb-0 px-4 sm:px-6 flex items-center justify-between border-b border-white/10 shrink-0 drag-region">
        {/* Left: Mac window controls spacer + Collapse button */}
        <div className="flex items-center gap-2 shrink-0 no-drag">
          {apiBridge.isElectron() && <div className="hidden md:block w-16 shrink-0" />}
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/15 active:scale-90 flex items-center justify-center text-white transition cursor-pointer"
            title="Collapse Player (Esc)"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
        </div>

        {/* Center: Mode Switcher Tabs (Now Playing | Lyrics | Queue) */}
        <div className="no-drag flex items-center gap-1 bg-black/40 p-1 rounded-full border border-white/10 shadow-md">
          <button
            onClick={() => setActiveTab('player')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'player' ? 'bg-[#1db954] text-black shadow' : 'text-[#b3b3b3] hover:text-white'
            }`}
          >
            <Disc3 className="w-3.5 h-3.5" />
            <span>Now Playing</span>
          </button>
          <button
            onClick={() => setActiveTab('lyrics')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'lyrics' ? 'bg-[#1db954] text-black shadow' : 'text-[#b3b3b3] hover:text-white'
            }`}
          >
            <Mic2 className="w-3.5 h-3.5" />
            <span>Lyrics</span>
          </button>
          <button
            onClick={() => setActiveTab('queue')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'queue' ? 'bg-[#1db954] text-black shadow' : 'text-[#b3b3b3] hover:text-white'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>Queue ({upcomingQueue.length})</span>
          </button>
        </div>

        {/* Right: 3-dots Menu Button + Balancer spacer for Mac */}
        <div className="flex items-center gap-2 shrink-0 justify-end no-drag">
          <button
            onClick={() => {
              setIsMenuDrawerOpen(true);
              setDrawerSubView('menu');
              setDrawerNotice(null);
            }}
            className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/15 active:scale-90 flex items-center justify-center text-white transition cursor-pointer"
            title="Options"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
          {apiBridge.isElectron() && <div className="hidden md:block w-16 shrink-0" />}
        </div>
      </div>

      {/* Main Body: full width scrolling container so scrollbar is anchored at the far-right screen edge */}
      <div className="flex-1 overflow-y-auto w-full relative scrollbar-thin">
        <div className={`max-w-4xl mx-auto px-6 sm:px-8 pt-6 md:pt-10 pb-8 md:pb-12 flex flex-col items-center min-h-full w-full ${
          activeTab === 'player' ? 'justify-center' : 'justify-start'
        }`}>
          {/* TAB 1: PLAYER VIEW */}
        {activeTab === 'player' && (
          <div className="w-full max-w-lg flex flex-col items-center space-y-6 md:space-y-7 mt-auto mb-2 md:mb-6">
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
          </div>
        )}

        {/* TAB 2: SYNCHRONIZED LYRICS VIEW */}
        {activeTab === 'lyrics' && (
          <div
            ref={lyricsContainerRef}
            className="relative w-full max-w-3xl flex-1 overflow-y-auto no-scrollbar lyrics-mask py-[38vh] px-4 text-center select-none"
          >
            {lyricsLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-[#a7a7a7]">
                <Loader2 className="w-8 h-8 animate-spin text-[#1db954]" />
                <p className="text-sm">Loading synchronized lyrics...</p>
              </div>
            ) : parsedSyncedLyrics ? (
              <div className="space-y-3 w-full">
                {lyricsData?.isAiGenerated && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 mb-6 rounded-full bg-gradient-to-r from-purple-500/20 to-indigo-500/20 border border-purple-500/30 text-purple-300 text-xs font-semibold shadow-sm">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    <span>AI Generated Lyrics (Gemini)</span>
                  </div>
                )}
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
            ) : lyricsData && lyricsData.plainLyrics && lyricsData.plainLyrics !== 'Lyrics not found for this song.' ? (
              <div className="space-y-4 py-8">
                {lyricsData?.isAiGenerated && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 mb-4 rounded-full bg-gradient-to-r from-purple-500/20 to-indigo-500/20 border border-purple-500/30 text-purple-300 text-xs font-semibold shadow-sm">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    <span>AI Generated Lyrics (Gemini)</span>
                  </div>
                )}
                <div className="whitespace-pre-line text-lg font-medium text-white/80 leading-loose max-w-xl mx-auto">
                  {lyricsData.plainLyrics}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 px-4 max-w-md mx-auto space-y-4">
                <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-purple-600/20 to-indigo-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shadow-inner">
                  <Sparkles className="w-7 h-7" />
                </div>
                <div className="text-center space-y-1">
                  <h4 className="text-lg font-bold text-white">No Official Lyrics Found</h4>
                  <p className="text-xs text-[#a7a7a7] leading-relaxed max-w-sm">
                    Online databases don't have lyrics for this track yet. Gemini AI can listen to the song audio and transcribe real synchronized lyrics!
                  </p>
                </div>

                {showInlineKeyInput ? (
                  <div className="w-full bg-[#1e1e1e] border border-purple-500/30 rounded-xl p-4 space-y-3 mt-2 text-left">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-purple-300 flex items-center gap-1.5">
                        <Key className="w-3.5 h-3.5" /> Enter Gemini API Key
                      </span>
                      <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-purple-400 hover:underline"
                      >
                        Get Free Key ↗
                      </a>
                    </div>
                    <input
                      type="password"
                      value={inlineApiKey}
                      onChange={(e) => setInlineApiKey(e.target.value)}
                      placeholder="Paste Gemini API Key (AIzaSy...)"
                      className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-[#666] outline-none font-mono focus:border-purple-500"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleGenerateAILyrics(inlineApiKey)}
                        disabled={!inlineApiKey.trim() || isGeneratingAI}
                        className="flex-1 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold transition disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isGeneratingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        <span>Save & Generate</span>
                      </button>
                      <button
                        onClick={() => setShowInlineKeyInput(false)}
                        className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#aaa] text-xs font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 mt-2 w-full">
                    {isGeneratingAI ? (
                      <div className="flex items-center gap-2">
                        <button
                          disabled
                          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-purple-600/70 text-white text-xs font-bold shadow opacity-90 cursor-wait"
                        >
                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                          <span>Generating with Gemini AI...</span>
                        </button>
                        <button
                          onClick={handleCancelAILyrics}
                          className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition border border-white/10 hover:border-white/20 cursor-pointer"
                          title="Stop generation"
                        >
                          Cancel / Reset
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleGenerateAILyrics()}
                        className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold transition shadow-lg hover:scale-105 active:scale-95 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Generate AI Lyrics (Gemini)</span>
                      </button>
                    )}
                    {onOpenSettings && (
                      <button
                        onClick={onOpenSettings}
                        className="text-[11px] text-[#777] hover:text-[#aaa] transition pt-1 cursor-pointer"
                      >
                        Configure Gemini API Key in Settings
                      </button>
                    )}
                  </div>
                )}

                {aiError && (
                  <div className="flex flex-col items-center gap-2 w-full max-w-sm">
                    <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-lg text-center w-full">
                      {aiError}
                    </p>
                    <button
                      onClick={handleCancelAILyrics}
                      className="text-[11px] text-[#888] hover:text-white underline cursor-pointer"
                    >
                      Clear & Try Again
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: QUEUE VIEW */}
        {activeTab === 'queue' && (
          <div className="w-full max-w-3xl flex-1 flex flex-col space-y-6 py-2 pb-8">
            {/* Now Playing Header & Card */}
            <div>
              <div className="flex items-center justify-between mb-2.5 px-1">
                <span className="text-[11px] font-bold text-[#1db954] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#1db954] animate-pulse" />
                  Now Playing
                </span>
                <span className="text-xs text-[#a7a7a7] font-mono">
                  {formatTime(displayTime)} / {formatTime(duration || currentTrack.duration)}
                </span>
              </div>

              <div className="flex items-center gap-4 p-3.5 bg-white/10 hover:bg-white/[0.14] border border-white/10 rounded-2xl shadow-xl transition group">
                <div className="relative w-14 h-14 rounded-xl overflow-hidden shadow shrink-0 bg-[#222]">
                  <img
                    src={currentTrack.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100'}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                  <button
                    onClick={togglePlay}
                    className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? (
                      <Pause className="w-6 h-6 text-white fill-white" />
                    ) : (
                      <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                    )}
                  </button>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-bold text-white text-sm sm:text-base truncate text-[#1db954]">
                    {currentTrack.title}
                  </p>
                  <p className="text-xs sm:text-sm text-[#a7a7a7] truncate mt-0.5">
                    {currentTrack.artist}
                  </p>
                </div>

                {/* Live soundwave equalizer indicator when playing */}
                {isPlaying && (
                  <div className="flex items-end gap-1 h-5 px-2">
                    <span className="w-1 bg-[#1db954] rounded-full animate-bounce [animation-delay:-0.3s] h-4" />
                    <span className="w-1 bg-[#1db954] rounded-full animate-bounce [animation-delay:-0.15s] h-5" />
                    <span className="w-1 bg-[#1db954] rounded-full animate-bounce h-3" />
                  </div>
                )}

                {/* Like Button */}
                <button
                  onClick={() => toggleLike(currentTrack)}
                  className="p-2 text-[#a7a7a7] hover:text-white transition cursor-pointer"
                  title={trackLiked ? 'Unlike song' : 'Like song'}
                >
                  <Heart className={`w-5 h-5 ${trackLiked ? 'text-[#1db954] fill-[#1db954]' : ''}`} />
                </button>
              </div>
            </div>

            {/* Next In Queue Section */}
            <div>
              <div className="flex items-center justify-between mb-2.5 px-1">
                <span className="text-[11px] font-bold text-[#a7a7a7] uppercase tracking-wider">
                  Next In Queue ({upcomingQueue.length})
                </span>
                {upcomingQueue.length > 0 && (
                  <button
                    onClick={clearQueue}
                    className="text-xs text-[#a7a7a7] hover:text-red-400 transition flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 hover:bg-white/10 cursor-pointer"
                    title="Clear upcoming songs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Queue</span>
                  </button>
                )}
              </div>

              {upcomingQueue.length === 0 ? (
                <div className="text-center py-16 px-4 bg-white/5 border border-white/5 rounded-2xl">
                  <ListMusic className="w-10 h-10 text-[#555] mx-auto mb-2" />
                  <p className="text-sm font-semibold text-[#888]">Queue is empty</p>
                  <p className="text-xs text-[#666] mt-1">Play an album or add songs from search to line them up next.</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {upcomingQueue.map((t, i) => {
                    const actualIdx = queueIndex + 1 + i;
                    const isTrackLiked = isLiked(t.id);
                    return (
                      <div
                        key={`${t.id}-${actualIdx}`}
                        onClick={() => playTrack(t)}
                        className="group flex items-center justify-between p-2.5 rounded-xl hover:bg-white/10 cursor-pointer transition border border-transparent hover:border-white/5"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <span className="text-xs font-semibold text-[#666] w-5 text-right shrink-0 group-hover:text-white">
                            {i + 1}
                          </span>

                          <div className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 shadow bg-[#222]">
                            <img
                              src={t.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=80'}
                              alt={t.title}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                              <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                            </div>
                          </div>

                          <div className="min-w-0 flex-1 pr-3">
                            <p className="font-semibold text-white text-sm truncate group-hover:text-[#1db954] transition">
                              {t.title}
                            </p>
                            <p className="text-xs text-[#a7a7a7] truncate mt-0.5">
                              {t.artist}
                            </p>
                          </div>
                        </div>

                        {/* Right side: duration and actions */}
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-[#777] font-mono mr-1">
                            {t.durationFormatted || formatTime(t.duration)}
                          </span>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLike(t);
                            }}
                            className={`p-1.5 rounded-full hover:bg-white/10 transition cursor-pointer opacity-0 group-hover:opacity-100 ${
                              isTrackLiked ? 'opacity-100 text-[#1db954]' : 'text-[#777] hover:text-white'
                            }`}
                            title={isTrackLiked ? 'Unlike' : 'Like'}
                          >
                            <Heart className={`w-4 h-4 ${isTrackLiked ? 'fill-[#1db954]' : ''}`} />
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromQueue(actualIdx);
                            }}
                            className="p-1.5 rounded-full hover:bg-white/10 text-[#777] hover:text-red-400 transition cursor-pointer opacity-0 group-hover:opacity-100"
                            title="Remove from Queue"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Slide-from-bottom smooth options drawer */}
      {isMenuDrawerOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 animate-in fade-in duration-200"
            onClick={() => setIsMenuDrawerOpen(false)}
          />
          <div className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto bg-[#181818] border-t border-[#333] rounded-t-3xl p-5 z-50 animate-in slide-in-from-bottom duration-300 pb-[max(env(safe-area-inset-bottom),1.5rem)] shadow-2xl">
            {/* Pill drag handle */}
            <div className="w-12 h-1.5 bg-[#444] rounded-full mx-auto mb-4" />

            {/* Notification / Toast */}
            {drawerNotice && (
              <div className="mb-4 bg-[#1db954]/20 border border-[#1db954]/40 text-[#1db954] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-between">
                <span>{drawerNotice}</span>
                <Check className="w-4 h-4" />
              </div>
            )}

            {/* Track Info Header inside drawer */}
            <div className="flex items-center gap-3 pb-4 mb-3 border-b border-white/10">
              <img
                src={currentTrack.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100'}
                alt={currentTrack.title}
                className="w-12 h-12 rounded-lg object-cover shadow bg-[#222]"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-white font-bold text-sm truncate">{currentTrack.title}</h4>
                <p className="text-[#a7a7a7] text-xs truncate mt-0.5">{currentTrack.artist}</p>
              </div>
              <button
                onClick={() => toggleLike(currentTrack)}
                className="p-2 text-[#a7a7a7] hover:text-white"
              >
                <Heart className={`w-5 h-5 ${trackLiked ? 'text-[#1db954] fill-[#1db954]' : ''}`} />
              </button>
            </div>

            {/* SUB-VIEW 1: Main Menu */}
            {drawerSubView === 'menu' && (
              <div className="space-y-1">
                <button
                  onClick={() => setDrawerSubView('playlists')}
                  className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/5 active:bg-white/10 text-white text-sm font-semibold transition cursor-pointer"
                >
                  <ListPlus className="w-5 h-5 text-[#1db954]" />
                  <span>Add to Playlist</span>
                </button>

                <button
                  onClick={() => {
                    addToQueue(currentTrack);
                    setDrawerNotice('Added to Queue');
                    setTimeout(() => setDrawerNotice(null), 2000);
                  }}
                  className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/5 active:bg-white/10 text-white text-sm font-semibold transition cursor-pointer"
                >
                  <ListMusic className="w-5 h-5 text-blue-400" />
                  <span>Add to Queue</span>
                </button>

                <button
                  onClick={() => setDrawerSubView('timer')}
                  className="w-full flex items-center justify-between px-3 py-3 rounded-xl hover:bg-white/5 active:bg-white/10 text-white text-sm font-semibold transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <Timer className="w-5 h-5 text-amber-400" />
                    <span>Sleep Timer</span>
                  </div>
                  {sleepTimerMinutes ? (
                    <span className="text-xs bg-amber-400/20 text-amber-300 border border-amber-400/40 px-2 py-0.5 rounded-full font-bold">
                      {sleepTimerMinutes}m active
                    </span>
                  ) : (
                    <span className="text-xs text-[#777]">Off</span>
                  )}
                </button>

                {!trackDownloaded ? (
                  <button
                    onClick={() => {
                      downloadTrack(currentTrack);
                      setDrawerNotice('Download started');
                      setTimeout(() => setDrawerNotice(null), 2000);
                    }}
                    className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/5 active:bg-white/10 text-white text-sm font-semibold transition cursor-pointer"
                  >
                    <ArrowDownToLine className="w-5 h-5 text-emerald-400" />
                    <span>Download Offline</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      deleteDownloadedTrack(currentTrack.id);
                      setDrawerNotice('Removed from offline files');
                      setTimeout(() => setDrawerNotice(null), 2000);
                    }}
                    className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/5 active:bg-white/10 text-red-400 text-sm font-semibold transition cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5 text-red-400" />
                    <span>Delete Offline File</span>
                  </button>
                )}

                <div className="pt-2">
                  <button
                    onClick={() => setIsMenuDrawerOpen(false)}
                    className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition active:scale-95 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            {/* SUB-VIEW 2: Playlist Selection */}
            {drawerSubView === 'playlists' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-white/5">
                  <h5 className="text-white font-bold text-xs uppercase tracking-wider">Select Playlist</h5>
                  <button
                    onClick={() => setDrawerSubView('menu')}
                    className="text-xs text-[#1db954] font-semibold cursor-pointer"
                  >
                    ← Back
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1">
                  {playlists.length === 0 ? (
                    <p className="text-xs text-[#777] py-4 text-center">No playlists created yet.</p>
                  ) : (
                    playlists.map((pl) => (
                      <button
                        key={pl.id}
                        onClick={() => {
                          addTrackToPlaylist(pl.id, currentTrack);
                          setDrawerNotice(`Added to "${pl.name}"`);
                          setTimeout(() => {
                            setDrawerNotice(null);
                            setIsMenuDrawerOpen(false);
                          }, 900);
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 text-white text-xs font-semibold flex items-center justify-between transition cursor-pointer"
                      >
                        <span className="truncate">{pl.name}</span>
                        <span className="text-[10px] text-[#777] shrink-0">{pl.tracks?.length || 0} tracks</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* SUB-VIEW 3: Sleep Timer Selection */}
            {drawerSubView === 'timer' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-white/5">
                  <h5 className="text-white font-bold text-xs uppercase tracking-wider">Set Sleep Timer</h5>
                  <button
                    onClick={() => setDrawerSubView('menu')}
                    className="text-xs text-[#1db954] font-semibold cursor-pointer"
                  >
                    ← Back
                  </button>
                </div>
                <div className="space-y-1.5 pt-1">
                  {[
                    { label: 'Turn Off Timer', minutes: 0 },
                    { label: '15 Minutes', minutes: 15 },
                    { label: '30 Minutes', minutes: 30 },
                    { label: '45 Minutes', minutes: 45 },
                    { label: '60 Minutes (1 Hour)', minutes: 60 },
                    { label: 'End of Track', minutes: 'end_of_track' },
                  ].map((item) => (
                    <button
                      key={String(item.minutes)}
                      onClick={() => {
                        setSleepTimer(item.minutes);
                        setDrawerNotice(
                          item.minutes === 0
                            ? 'Sleep timer cancelled'
                            : item.minutes === 'end_of_track'
                            ? 'Timer set: Stops at end of song'
                            : `Timer set for ${item.minutes} min`
                        );
                        setTimeout(() => {
                          setDrawerNotice(null);
                          setIsMenuDrawerOpen(false);
                        }, 800);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        (item.minutes === 0 && !sleepTimerMinutes) || sleepTimerMinutes === item.minutes
                          ? 'bg-[#1db954] text-black shadow'
                          : 'bg-[#222] hover:bg-[#2c2c2c] text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      {sleepTimerMinutes === item.minutes && <Check className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
