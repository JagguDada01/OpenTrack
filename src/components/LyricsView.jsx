import React, { useEffect, useState, useRef } from 'react';
import { X, Mic2, Loader2 } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export default function LyricsView({ isOpen, onClose }) {
  const { currentTrack, currentTime } = usePlayer();
  const [lyricsData, setLyricsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const activeLineRef = useRef(null);

  const api = window.electronAPI;

  useEffect(() => {
    if (!isOpen || !currentTrack) return;

    let isMounted = true;
    setLoading(true);

    if (api) {
      api.getLyrics(currentTrack.title, currentTrack.artist)
        .then((res) => {
          if (!isMounted) return;
          setLyricsData(res);
          setLoading(false);
        })
        .catch(() => {
          if (!isMounted) return;
          setLyricsData({ plainLyrics: 'Could not fetch lyrics.', syncedLyrics: null });
          setLoading(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [isOpen, currentTrack, api]);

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

  // Auto scroll to active line
  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gradient-to-b from-[#1b2b34] via-[#121c21] to-[#121212] z-30 flex flex-col pb-24 pt-16 px-8 select-none overflow-hidden transition-all duration-500">
      {/* Top Header */}
      <div className="flex items-center justify-between py-4 border-b border-white/10">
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
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Lyrics Content */}
      <div className="flex-1 overflow-y-auto py-8 max-w-3xl mx-auto w-full text-center scrollbar-none">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-[#a7a7a7]">
            <Loader2 className="w-8 h-8 animate-spin text-[#1db954]" />
            <p className="text-sm">Fetching lyrics from LRCLIB...</p>
          </div>
        ) : parsedSyncedLyrics ? (
          <div className="space-y-6 py-12">
            {parsedSyncedLyrics.map((item, idx) => {
              const isActive = idx === activeIndex;
              const isPast = idx < activeIndex;

              return (
                <p
                  key={idx}
                  ref={isActive ? activeLineRef : null}
                  className={`text-2xl font-bold transition-all duration-300 leading-relaxed cursor-pointer ${
                    isActive
                      ? 'text-white scale-110 drop-shadow-[0_2px_12px_rgba(255,255,255,0.4)]'
                      : isPast
                      ? 'text-white/40 hover:text-white/70'
                      : 'text-white/30 hover:text-white/60'
                  }`}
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
          <div className="h-full flex items-center justify-center text-[#777] text-sm">
            No lyrics available for this song.
          </div>
        )}
      </div>
    </div>
  );
}
