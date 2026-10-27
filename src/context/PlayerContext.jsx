import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { useLibrary } from './LibraryContext';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const { isDownloaded, isOfflineOnly } = useLibrary();

  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('off'); // 'off' | 'all' | 'one'
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isOfflineSource, setIsOfflineSource] = useState(false);
  const [errorNotice, setErrorNotice] = useState(null);

  const audioRef = useRef(null);
  const api = window.electronAPI;

  // Refs to avoid stale closures in audio event listeners
  const queueRef = useRef([]);
  const queueIndexRef = useRef(0);
  const repeatModeRef = useRef('off');
  const isShuffleRef = useRef(false);
  const currentTrackRef = useRef(null);
  const durationRef = useRef(0);

  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { queueIndexRef.current = queueIndex; }, [queueIndex]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { isShuffleRef.current = isShuffle; }, [isShuffle]);
  useEffect(() => { currentTrackRef.current = currentTrack; }, [currentTrack]);
  useEffect(() => { durationRef.current = duration; }, [duration]);

  if (!audioRef.current) {
    audioRef.current = new Audio();
    audioRef.current.preload = 'auto';
  }

  // Set initial volume
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  // Next Track logic
  const nextTrack = useCallback(() => {
    const q = queueRef.current;
    if (!q || q.length === 0) return;

    let nextIdx = queueIndexRef.current + 1;
    if (isShuffleRef.current && q.length > 1) {
      let rand = Math.floor(Math.random() * q.length);
      while (rand === queueIndexRef.current && q.length > 1) {
        rand = Math.floor(Math.random() * q.length);
      }
      nextIdx = rand;
    } else if (nextIdx >= q.length) {
      if (repeatModeRef.current === 'all') {
        nextIdx = 0;
      } else {
        return; // reached end of playlist
      }
    }

    const nextTr = q[nextIdx];
    if (nextTr) {
      queueIndexRef.current = nextIdx;
      setQueueIndex(nextIdx);
      playTrack(nextTr);
    }
  }, []);

  // Previous Track logic
  const previousTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const q = queueRef.current;
    if (!q || q.length === 0) return;

    let prevIdx = queueIndexRef.current - 1;
    if (prevIdx < 0) {
      prevIdx = repeatModeRef.current === 'all' ? q.length - 1 : 0;
    }

    const prevTr = q[prevIdx];
    if (prevTr) {
      queueIndexRef.current = prevIdx;
      setQueueIndex(prevIdx);
      playTrack(prevTr);
    }
  }, []);

  // Audio event listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (repeatModeRef.current === 'one') {
        audio.currentTime = 0;
        setCurrentTime(0);
        audio.play().catch(console.error);
        return;
      }
      nextTrack();
    };

    const handleTimeUpdate = () => {
      const cur = audio.currentTime;
      const total = durationRef.current || currentTrackRef.current?.duration || 0;

      // Autoplay next song if elapsed reaches or exceeds duration
      if (total > 0 && cur >= total) {
        setCurrentTime(total);
        handleEnded();
        return;
      }

      setCurrentTime(cur);
    };

    const handleDurationChange = () => {
      if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)) {
        const trackDur = currentTrackRef.current?.duration;
        if (!trackDur || Math.abs(audio.duration - trackDur) < 30) {
          setDuration(audio.duration);
          durationRef.current = audio.duration;
        } else if (trackDur) {
          setDuration(trackDur);
          durationRef.current = trackDur;
        }
      }
    };

    const handleWaiting = () => setIsLoading(true);
    const handlePlaying = () => {
      setIsLoading(false);
      setIsPlaying(true);
    };
    const handlePause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handlePause);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handlePause);
    };
  }, [nextTrack]);

  // Play a track and optionally set a new playlist/queue
  const playTrack = async (track, newQueue = null) => {
    if (!track) return;
    setErrorNotice(null);
    setIsLoading(true);

    if (newQueue && Array.isArray(newQueue)) {
      setQueue(newQueue);
      queueRef.current = newQueue;
      const idx = newQueue.findIndex((t) => t.id === track.id);
      const activeIdx = idx >= 0 ? idx : 0;
      setQueueIndex(activeIdx);
      queueIndexRef.current = activeIdx;
    }

    setCurrentTrack(track);
    currentTrackRef.current = track;

    // Set initial duration from metadata immediately
    const initialDur = track.duration || 0;
    setDuration(initialDur);
    durationRef.current = initialDur;
    setCurrentTime(0);

    try {
      const audio = audioRef.current;
      audio.currentTime = 0;
      let streamSource = '';
      let isLocal = false;

      // Check if track is already downloaded locally
      if (track.localAudioPath || isDownloaded(track.id)) {
        const filePath = track.localAudioPath || (await api?.getDownloadedTracks())?.find((t) => t.id === track.id)?.localAudioPath;
        if (filePath) {
          streamSource = `dipufy-media://${filePath}`;
          isLocal = true;
        }
      }

      // If not local, stream from yt-dlp
      if (!streamSource) {
        if (isOfflineOnly) {
          setIsLoading(false);
          setErrorNotice(`"${track.title}" is not downloaded for Offline Mode. Download it to listen offline.`);
          return;
        }

        if (api) {
          const res = await api.getStreamUrl(track.id, isOfflineOnly);
          streamSource = res.url;
          isLocal = res.isOffline;
        }
      }

      if (!streamSource) {
        throw new Error('Could not get audio stream');
      }

      setIsOfflineSource(isLocal);
      audio.src = streamSource;
      await audio.play();
      setIsPlaying(true);
      setIsLoading(false);

      // macOS Media Session integration
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new window.MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: track.album || 'Dipufy',
          artwork: [
            {
              src: track.thumbnail || '',
              sizes: '512x512',
              type: 'image/jpeg',
            },
          ],
        });
      }
    } catch (err) {
      console.error('Play track failed:', err);
      setIsLoading(false);
      setIsPlaying(false);
      setErrorNotice(`Playback failed: ${err.message || 'Network or audio error'}`);
    }
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play().catch(console.error);
    }
  };

  const seek = (seconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxDur = durationRef.current || currentTrackRef.current?.duration || 100;
    const clamped = Math.max(0, Math.min(maxDur, seconds));
    try {
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    } catch (err) {
      console.warn('Seek error:', err);
    }
  };

  const setVolume = (val) => {
    const audio = audioRef.current;
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (audio) {
      audio.volume = clamped;
      if (clamped > 0 && isMuted) setIsMuted(false);
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isMuted) {
      audio.volume = volume;
      setIsMuted(false);
    } else {
      audio.volume = 0;
      setIsMuted(true);
    }
  };

  const toggleShuffle = () => setIsShuffle((prev) => !prev);

  const toggleRepeat = () => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  };

  const addToQueue = (track) => {
    setQueue((prev) => [...prev, track]);
  };

  const removeFromQueue = (index) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
  };

  const clearQueue = () => {
    if (currentTrack) {
      setQueue([currentTrack]);
      setQueueIndex(0);
    } else {
      setQueue([]);
      setQueueIndex(0);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.metaKey && e.code === 'ArrowRight') {
        e.preventDefault();
        nextTrack();
      } else if (e.metaKey && e.code === 'ArrowLeft') {
        e.preventDefault();
        previousTrack();
      } else if (e.metaKey && e.code === 'ArrowUp') {
        e.preventDefault();
        setVolume(volume + 0.05);
      } else if (e.metaKey && e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume(volume - 0.05);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, currentTrack, volume, nextTrack, previousTrack]);

  return (
    <PlayerContext.Provider
      value={{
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
        errorNotice,
        setErrorNotice,
        playTrack,
        togglePlay,
        seek,
        setVolume,
        toggleMute,
        nextTrack,
        previousTrack,
        toggleShuffle,
        toggleRepeat,
        addToQueue,
        removeFromQueue,
        clearQueue,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer must be used within PlayerProvider');
  return context;
}
