import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  ArrowDownToLine,
  Settings,
  Sparkles,
  ArrowUpRight,
  Music2,
  Loader2,
  Bell,
  Radio,
  Mic,
  MicOff,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { apiBridge } from '../services/apiBridge';

export default function Navbar({
  currentView,
  setView,
  searchQuery,
  setSearchQuery,
  onPerformSearch,
  canGoBack,
  goBack,
  onOpenRecognitionModal,
  ambientTheme = 'default',
  isDark = true,
}) {
  const { downloadProgressMap, isDownloadingAny } = useLibrary();

  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isFetchingSuggestions, setIsFetchingSuggestions] = useState(false);
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [isVoiceProcessing, setIsVoiceProcessing] = useState(false);
  const [voiceCountdown, setVoiceCountdown] = useState(8);
  const [voiceFeedback, setVoiceFeedback] = useState(null);

  const searchContainerRef = useRef(null);
  const inputRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const hasSubmittedRef = useRef(false);

  // Audio recording hardware refs for voice search
  const voiceStreamRef = useRef(null);
  const voiceAudioCtxRef = useRef(null);
  const voiceProcessorRef = useRef(null);
  const voiceSourceRef = useRef(null);
  const voiceChunksRef = useRef([]);
  const voiceIntervalRef = useRef(null);
  const feedbackTimeoutRef = useRef(null);
  const api = apiBridge;

  // Cleanup voice recording hardware stream and context
  const cleanupVoiceRecording = () => {
    if (voiceIntervalRef.current) {
      clearInterval(voiceIntervalRef.current);
      voiceIntervalRef.current = null;
    }
    if (voiceProcessorRef.current) {
      try { voiceProcessorRef.current.disconnect(); } catch (e) {}
      voiceProcessorRef.current = null;
    }
    if (voiceSourceRef.current) {
      try { voiceSourceRef.current.disconnect(); } catch (e) {}
      voiceSourceRef.current = null;
    }
    if (voiceStreamRef.current) {
      try {
        voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch (e) {}
      voiceStreamRef.current = null;
    }
    if (voiceAudioCtxRef.current) {
      try { voiceAudioCtxRef.current.close(); } catch (e) {}
      voiceAudioCtxRef.current = null;
    }
    setIsVoiceListening(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupVoiceRecording();
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    };
  }, []);

  // Encode Int16Array PCM to standard 16-bit Mono WAV ArrayBuffer
  const encodeWAV = (samples, sampleRate = 16000) => {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeString = (v, offset, str) => {
      for (let i = 0; i < str.length; i++) {
        v.setUint8(offset + i, str.charCodeAt(i));
      }
    };
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true); // Block align
    view.setUint16(34, 16, true); // Bits per sample
    writeString(view, 36, 'data');
    view.setUint32(40, samples.length * 2, true);
    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      view.setInt16(offset, samples[i], true);
    }
    return buffer;
  };

  // Stop recording and send audio to be transcribed
  const stopAndTranscribeVoice = async () => {
    const chunks = [...voiceChunksRef.current];
    cleanupVoiceRecording();
    setIsVoiceProcessing(true);
    setVoiceFeedback('Transcribing speech...');

    let totalLength = 0;
    for (const chunk of chunks) {
      totalLength += chunk.length;
    }

    if (totalLength < 16000 * 0.4) {
      setIsVoiceProcessing(false);
      setVoiceFeedback('No speech heard. Try again.');
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = setTimeout(() => setVoiceFeedback(null), 2500);
      return;
    }

    const mergedSamples = new Int16Array(totalLength);
    let offset = 0;
    for (const chunk of chunks) {
      mergedSamples.set(chunk, offset);
      offset += chunk.length;
    }

    const wavBuffer = encodeWAV(mergedSamples, 16000);

    try {
      const res = await api.transcribeVoiceQuery(wavBuffer);
      if (res && res.success && res.text && res.text.trim()) {
        const query = res.text.trim();
        setSearchQuery(query);
        hasSubmittedRef.current = true;
        setShowSuggestions(false);
        setSuggestions([]);
        setVoiceFeedback(`Search: "${query}"`);
        if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
        feedbackTimeoutRef.current = setTimeout(() => setVoiceFeedback(null), 2500);
        if (currentView !== 'search') setView('search');
        onPerformSearch(query);
      } else {
        setVoiceFeedback('No speech recognized. Try again.');
        if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
        feedbackTimeoutRef.current = setTimeout(() => setVoiceFeedback(null), 2500);
      }
    } catch (err) {
      console.warn('Voice transcription error:', err);
      setVoiceFeedback(err.message === 'NO_API_KEY' ? 'Set Gemini API Key in Settings' : 'Could not transcribe speech.');
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = setTimeout(() => setVoiceFeedback(null), 3000);
    } finally {
      setIsVoiceProcessing(false);
    }
  };

  // Toggle or start voice search
  const startVoiceSearch = async () => {
    if (isVoiceProcessing) return;

    if (isVoiceListening) {
      // User tapped mic button again to finish speaking early
      await stopAndTranscribeVoice();
      return;
    }

    try {
      cleanupVoiceRecording();
      voiceChunksRef.current = [];
      setVoiceFeedback('Listening... Speak now');
      setIsVoiceListening(true);
      setVoiceCountdown(8);

      if (currentView !== 'search') setView('search');

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      voiceStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx({ sampleRate: 16000 });
      voiceAudioCtxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      voiceSourceRef.current = source;

      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      voiceProcessorRef.current = processor;

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        voiceChunksRef.current.push(pcm16);
      };

      source.connect(processor);
      processor.connect(audioCtx.destination);

      let remaining = 8;
      voiceIntervalRef.current = setInterval(() => {
        remaining -= 1;
        setVoiceCountdown(remaining);
        if (remaining <= 0) {
          if (voiceIntervalRef.current) clearInterval(voiceIntervalRef.current);
          stopAndTranscribeVoice();
        }
      }, 1000);
    } catch (err) {
      console.error('Microphone access error for voice search:', err);
      cleanupVoiceRecording();
      setIsVoiceListening(false);
      setVoiceFeedback(
        err.name === 'NotAllowedError'
          ? 'Microphone permission denied'
          : 'Could not access microphone'
      );
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = setTimeout(() => setVoiceFeedback(null), 3000);
    }
  };

  // Active downloads summary
  const activeDownloads = Object.values(downloadProgressMap);
  const currentDownloading = activeDownloads.length > 0 ? activeDownloads[0] : null;

  // Debounced search suggestions fetching
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // If user already pressed Enter or clicked search, do not search suggestions
    if (hasSubmittedRef.current) {
      return;
    }

    const trimmed = searchQuery.trim();
    if (!trimmed || trimmed.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      setHighlightedIndex(-1);
      return;
    }

    debounceTimerRef.current = setTimeout(async () => {
      if (hasSubmittedRef.current || !api?.getSearchSuggestions) return;
      setIsFetchingSuggestions(true);
      try {
        const results = await api.getSearchSuggestions(trimmed);
        if (hasSubmittedRef.current) {
          setShowSuggestions(false);
          return;
        }
        if (Array.isArray(results) && results.length > 0) {
          setSuggestions(results);
          setShowSuggestions(true);
          setHighlightedIndex(-1);
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } catch (err) {
        console.warn('Failed to load search suggestions:', err);
      } finally {
        setIsFetchingSuggestions(false);
      }
    }, 180);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchQuery]);

  // Click outside listener to dismiss suggestions dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Prevent spacebar from bubbling or triggering global play/pause shortcuts
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const preventSpaceConflict = (e) => {
      if (e.key === ' ' || e.code === 'Space' || e.keyCode === 32) {
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    };
    el.addEventListener('keydown', preventSpaceConflict, { capture: true });
    return () => el.removeEventListener('keydown', preventSpaceConflict, { capture: true });
  }, []);

  const handleSelectSuggestion = (suggestionText) => {
    hasSubmittedRef.current = true;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setSearchQuery(suggestionText);
    setSuggestions([]);
    setShowSuggestions(false);
    setHighlightedIndex(-1);
    inputRef.current?.blur();
    onPerformSearch(suggestionText);
  };

  const handleKeyDown = (e) => {
    if (showSuggestions && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
        return;
      }
      if (e.key === 'Escape') {
        setShowSuggestions(false);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        hasSubmittedRef.current = true;
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        setShowSuggestions(false);
        setSuggestions([]);
        setHighlightedIndex(-1);
        inputRef.current?.blur();

        if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
          const selected = suggestions[highlightedIndex];
          setSearchQuery(selected);
          onPerformSearch(selected);
        } else {
          onPerformSearch(searchQuery);
        }
        return;
      }
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      hasSubmittedRef.current = true;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      setShowSuggestions(false);
      setSuggestions([]);
      setHighlightedIndex(-1);
      inputRef.current?.blur();
      onPerformSearch(searchQuery);
    }
  };

  const navbarBg = !isDark
    ? 'bg-white/95 border-b border-[#e5e7eb] text-[#111827]'
    : ambientTheme === 'greenish'
    ? 'bg-[#08120c]/90'
    : ambientTheme === 'midnight'
    ? 'bg-[#0b0813]/90'
    : ambientTheme === 'ocean'
    ? 'bg-[#060e15]/90'
    : ambientTheme === 'sunset'
    ? 'bg-[#10060c]/90'
    : 'bg-[#0c0d0e]';

  return (
    <header className={`min-h-[calc(3.5rem+max(env(safe-area-inset-top),34px))] md:min-h-16 pt-[max(env(safe-area-inset-top),34px)] md:pt-3 pb-3 flex items-center justify-between px-3 md:px-6 ${navbarBg} backdrop-blur-md sticky top-0 z-40 drag-region select-none transition-colors duration-300`}>
      {/* Search Input & Navigation */}
      <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0 mr-4 no-drag">
        {/* Back navigation button (restored on left of search bar) */}
        <button
          onClick={goBack}
          disabled={!canGoBack}
          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition active:scale-95 ${
            canGoBack
              ? !isDark
                ? 'bg-[#f0f2f5] hover:bg-[#e4e7ec] text-[#111827] border border-[#dcdfe4] cursor-pointer shadow-sm'
                : 'bg-[#16171a] hover:bg-white/10 text-white border border-white/5 cursor-pointer shadow-sm'
              : !isDark
              ? 'bg-[#f0f2f5]/50 text-[#9ca3af] cursor-not-allowed border border-transparent'
              : 'bg-white/5 text-white/25 cursor-not-allowed border border-transparent'
          }`}
          title="Go back"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Search input with live suggestion dropdown */}
        <div ref={searchContainerRef} className="relative w-full max-w-sm sm:max-w-md">
          <div className={`absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none ${!isDark ? 'text-[#8a92a0]' : 'text-[#777]'}`}>
            {isFetchingSuggestions ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#10b981]" />
            ) : (
              <Search className="w-4 h-4" />
            )}
          </div>
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onFocus={() => {
              if (!hasSubmittedRef.current && suggestions.length > 0) setShowSuggestions(true);
            }}
            onChange={(e) => {
              hasSubmittedRef.current = false;
              setSearchQuery(e.target.value);
              if (currentView !== 'search') setView('search');
            }}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.code === 'Space' || e.keyCode === 32) {
                e.stopPropagation();
                e.nativeEvent?.stopImmediatePropagation?.();
              }
              handleKeyDown(e);
            }}
            placeholder={
              isVoiceListening
                ? `Listening... Speak now (${voiceCountdown}s)`
                : isVoiceProcessing
                ? "Transcribing your voice..."
                : "Search songs, artists, albums..."
            }
            className={`w-full text-xs rounded-full pl-10 pr-16 py-2.5 focus:outline-none focus:ring-1 focus:ring-[#10b981] transition ${
              isVoiceListening
                ? 'border-red-500/80 bg-red-500/10 text-white placeholder-red-300 ring-2 ring-red-500/40 animate-pulse'
                : isVoiceProcessing
                ? 'border-[#1ed760]/80 bg-[#1ed760]/10 text-white placeholder-[#1ed760] ring-2 ring-[#1ed760]/40'
                : !isDark
                ? 'bg-[#f0f2f5] text-[#111827] border border-[#dcdfe4] placeholder-[#8a92a0] hover:bg-[#e9ecf0] focus:bg-white'
                : 'bg-[#16171a] text-white border border-white/5 placeholder-[#666] hover:bg-[#1a1b1f]'
            }`}
          />

          {/* Right Action Icons: Clear & Voice Search Mic */}
          <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center gap-1">
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  hasSubmittedRef.current = false;
                  if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                  setSearchQuery('');
                  setSuggestions([]);
                  setShowSuggestions(false);
                  inputRef.current?.focus();
                }}
                className={`p-1 rounded-full cursor-pointer transition ${
                  !isDark ? 'text-[#9ca3af] hover:text-[#111827]' : 'text-[#a7a7a7] hover:text-white'
                }`}
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={startVoiceSearch}
              disabled={isVoiceProcessing}
              title={
                isVoiceListening
                  ? `Listening (${voiceCountdown}s)... Click to finish and search`
                  : isVoiceProcessing
                  ? "Transcribing audio..."
                  : "Search with voice"
              }
              className={`p-1.5 rounded-full cursor-pointer transition flex items-center justify-center ${
                isVoiceListening
                  ? 'bg-red-500 text-white animate-pulse shadow-[0_0_12px_rgba(239,68,68,0.7)]'
                  : isVoiceProcessing
                  ? 'bg-emerald-500/20 text-[#1ed760]'
                  : !isDark
                  ? 'text-[#6b7280] hover:text-[#10b981] hover:bg-black/5'
                  : 'text-[#a7a7a7] hover:text-[#1ed760] hover:bg-white/10'
              }`}
            >
              {isVoiceProcessing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Mic className={`w-3.5 h-3.5 ${isVoiceListening ? 'stroke-[2.5]' : ''}`} />
              )}
            </button>
          </div>

          {/* Voice Search Status & Control Pill */}
          {voiceFeedback && (
            <div className="absolute top-full left-0 right-0 mt-2 px-3 py-2 rounded-xl text-xs font-medium bg-[#141517]/95 border border-white/10 shadow-2xl backdrop-blur-md z-50 text-white flex items-center justify-between animate-in fade-in slide-in-from-top-1">
              <div className="flex items-center gap-2">
                {isVoiceListening && (
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                  </span>
                )}
                {isVoiceProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1ed760]" />}
                <span className="text-white/90">{voiceFeedback}</span>
              </div>
              {isVoiceListening && (
                <button
                  type="button"
                  onClick={stopAndTranscribeVoice}
                  className="px-2.5 py-1 rounded-full bg-[#1ed760] text-black font-semibold text-[11px] hover:bg-[#1fdf64] transition cursor-pointer"
                >
                  Done ({voiceCountdown}s)
                </button>
              )}
            </div>
          )}

          {/* Autocomplete Suggestion Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className={`absolute top-full left-0 right-0 mt-2 rounded-xl shadow-2xl overflow-hidden py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150 ${
              !isDark ? 'bg-white border border-[#e5e7eb] shadow-lg' : 'bg-[#18181a] border border-white/10'
            }`}>
              <div className={`px-3 py-1 flex items-center justify-between text-[10px] font-semibold tracking-wider uppercase border-b mb-1 ${
                !isDark ? 'text-[#6b7280] border-[#f0f2f5]' : 'text-[#757575] border-white/5'
              }`}>
                <span>Search Suggestions</span>
                <Sparkles className="w-3 h-3 text-[#1ed760]" />
              </div>
              <div className="max-h-72 overflow-y-auto no-scrollbar">
                {suggestions.map((item, index) => {
                  const isHighlighted = index === highlightedIndex;
                  return (
                    <div
                      key={item + index}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onClick={() => handleSelectSuggestion(item)}
                      className={`px-3 py-2 flex items-center justify-between cursor-pointer text-xs transition-colors ${
                        isHighlighted
                          ? !isDark ? 'bg-[#f3f4f6] text-[#111827]' : 'bg-[#282828] text-white'
                          : !isDark ? 'text-[#4b5563] hover:bg-[#f8f9fa] hover:text-[#111827]' : 'text-[#b3b3b3] hover:bg-[#242424] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate pr-2">
                        <Search className={`w-3.5 h-3.5 flex-shrink-0 ${isHighlighted ? 'text-[#1ed760]' : !isDark ? 'text-[#9ca3af]' : 'text-[#757575]'}`} />
                        <span className="truncate">{item}</span>
                      </div>
                      <ArrowUpRight className={`w-3.5 h-3.5 flex-shrink-0 transition-opacity ${isHighlighted ? 'opacity-100 text-[#1ed760]' : 'opacity-0'}`} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Center status indicators */}
      <div className="hidden xl:flex items-center gap-3 no-drag">
        {isDownloadingAny && currentDownloading && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#1db954]/20 border border-[#1db954]/40 text-[#1db954] text-xs font-medium">
            <ArrowDownToLine className="w-3.5 h-3.5 animate-bounce" />
            <span>
              Downloading: {Math.round(currentDownloading.progress || 0)}%
              {currentDownloading.speed ? ` (${currentDownloading.speed})` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 no-drag shrink-0">
        {/* Audio Recognition / Identify Song button */}
        {onOpenRecognitionModal && (
          <button
            onClick={onOpenRecognitionModal}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer shadow-sm ${
              !isDark
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                : 'bg-[#1ed760]/10 hover:bg-[#1ed760]/20 text-[#1ed760] border border-[#1ed760]/30'
            }`}
            title="Identify music playing around you"
          >
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span className="hidden sm:inline">Identify</span>
          </button>
        )}

        {/* Notification Bell */}
        <button
          className={`p-2 rounded-full transition cursor-pointer ${
            !isDark ? 'text-[#6b7280] hover:text-[#111827] hover:bg-black/5' : 'text-[#a7a7a7] hover:text-white hover:bg-white/5'
          }`}
          title="Notifications"
        >
          <Bell className="w-5 h-5" />
        </button>

        {/* Settings button */}
        <button
          onClick={() => setView('settings')}
          className={`p-2 rounded-full transition cursor-pointer ${
            currentView === 'settings'
              ? !isDark ? 'text-[#111827] bg-black/5 ring-1 ring-black/10' : 'text-white bg-white/10 ring-1 ring-white/10'
              : !isDark ? 'text-[#6b7280] hover:text-[#111827] hover:bg-black/5' : 'text-[#a7a7a7] hover:text-white hover:bg-white/5'
          }`}
          title="App Settings & Storage"
        >
          <Settings className="w-5 h-5" />
        </button>

        {/* Brand / Profile Pill */}
        <div
          onClick={() => setView('home')}
          className={`flex items-center gap-2 py-1 pl-1.5 pr-3 rounded-full cursor-pointer transition shadow-sm ${
            !isDark
              ? 'bg-[#f0f2f5] hover:bg-[#e4e7ec] border border-[#dcdfe4] text-[#111827]'
              : 'bg-[#16171a] hover:bg-[#202126] border border-white/5 text-white'
          }`}
        >
          <img
            src="./logo.png"
            alt="OpenTrack"
            loading="eager"
            decoding="sync"
            className="w-6 h-6 rounded-full object-cover"
          />
          <span className={`text-xs font-bold tracking-tight ${!isDark ? 'text-[#111827]' : 'text-white'}`}>
            Open<span className="text-[#1ed760]">Track</span>
          </span>
        </div>
      </div>
    </header>
  );
}
