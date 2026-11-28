import React, { useEffect, useState, useRef } from 'react';
import { X, Mic2, Loader2, Sparkles, Key } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { apiBridge } from '../services/apiBridge';

export default function LyricsView({ isOpen, onClose, onOpenSettings }) {
  const { currentTrack, currentTime, duration, seek } = usePlayer();
  const [lyricsData, setLyricsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [inlineApiKey, setInlineApiKey] = useState('');
  const [showInlineKeyInput, setShowInlineKeyInput] = useState(false);
  const activeLineRef = useRef(null);
  const containerRef = useRef(null);
  const activeAiRequestId = useRef(0);

  const api = apiBridge;

  useEffect(() => {
    if (!isOpen || !currentTrack) return;

    let isMounted = true;
    activeAiRequestId.current += 1;
    setIsGeneratingAI(false);
    setAiError(null);
    setShowInlineKeyInput(false);
    setLoading(true);

    if (api) {
      const dur = duration || currentTrack.duration || 210;
      api.getLyrics(currentTrack.id, currentTrack.title, currentTrack.artist, dur)
        .then((res) => {
          if (!isMounted) return;
          setLyricsData(res);
          setLoading(false);
        })
        .catch(() => {
          if (!isMounted) return;
          setLyricsData({ plainLyrics: null, syncedLyrics: null });
          setLoading(false);
        });
    }

    return () => {
      isMounted = false;
    };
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

  // Parse synced lyrics if available
  // Format: [00:12.34] Lyric line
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
        const totalSeconds = mins * 60 + secs + ms;
        const text = line.replace(timeRegex, '').trim();
        if (text) {
          result.push({ time: totalSeconds, text });
        }
      }
    });

    return result.length > 0 ? result : null;
  }, [lyricsData]);

  // Find active line index based on currentTime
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

  // Auto scroll to active line smoothly
  useEffect(() => {
    if (activeLineRef.current && containerRef.current) {
      const container = containerRef.current;
      const activeEl = activeLineRef.current;
      const targetScroll = activeEl.offsetTop - (container.clientHeight / 2) + (activeEl.clientHeight / 2);
      container.scrollTo({
        top: Math.max(0, targetScroll),
        behavior: 'smooth',
      });
    }
  }, [activeIndex]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gradient-to-b from-[#1b2b34] via-[#121c21] to-[#121212] z-50 flex flex-col pb-8 pt-[calc(2.5rem+max(env(safe-area-inset-top),34px))] md:pt-16 px-6 md:px-8 select-none overflow-hidden transition-all duration-500">
      {/* Top Header */}
      <div className="flex items-center justify-between py-4 border-b border-white/10 max-w-4xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <Mic2 className="w-6 h-6 text-[#1db954]" />
          <div>
            <h2 className="text-xl font-bold text-white">{currentTrack?.title}</h2>
            <p className="text-xs text-[#a7a7a7]">{currentTrack?.artist}</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-black/40 hover:bg-black/80 flex items-center justify-center text-white transition"
          title="Close (Esc)"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Lyrics Content with 3D Center Bulge and Fading Mask */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto no-scrollbar lyrics-mask py-[40vh] max-w-3xl mx-auto w-full text-center"
      >
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-[#a7a7a7]">
            <Loader2 className="w-8 h-8 animate-spin text-[#1db954]" />
            <p className="text-sm">Fetching lyrics from LRCLIB...</p>
          </div>
        ) : parsedSyncedLyrics ? (
          <div className="space-y-4 w-full">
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
                  ref={idx === activeIndex ? activeLineRef : null}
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
    </div>
  );
}
