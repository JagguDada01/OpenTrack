import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { useLibrary } from './LibraryContext';
import { apiBridge } from '../services/apiBridge';
import { youtubePlayer } from '../services/youtubePlayer';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const { isDownloaded } = useLibrary();

  const [currentTrack, setCurrentTrack] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_last_playback');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.track) return parsed.track;
      }
    } catch {}
    return null;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_last_playback');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.currentTime) return parsed.currentTime;
      }
    } catch {}
    return 0;
  });
  const [duration, setDuration] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_last_playback');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.duration) return parsed.duration;
      }
    } catch {}
    return 0;
  });
  const [volume, setVolumeState] = useState(() => {
    try {
      const saved = localStorage.getItem('opentrack_volume');
      if (saved !== null) return parseFloat(saved);
    } catch {}
    return 0.8;
  });
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('off'); // 'off' | 'all' | 'one'
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isOfflineSource, setIsOfflineSource] = useState(false);
  const [errorNotice, setErrorNotice] = useState(null);

  const audioRef = useRef(null);
  const api = apiBridge;

  // Refs to avoid stale closures in audio event listeners
  const queueRef = useRef([]);
  const queueIndexRef = useRef(0);
  const repeatModeRef = useRef('off');
  const isShuffleRef = useRef(false);
  const currentTrackRef = useRef(null);
  const durationRef = useRef(0);
  const isPlayingRef = useRef(false);
  const playRequestIdRef = useRef(0);
  const playbackSourceRef = useRef('html5'); // 'html5' | 'youtube'
  const isTransitioningRef = useRef(false);
  const prematureRetryCountRef = useRef(0);

  // Ref bridges to eliminate stale closures for hardware media keys, tray, and timers
  const playTrackRef = useRef();
  const togglePlayRef = useRef();
  const nextTrackRef = useRef();
  const previousTrackRef = useRef();
  const seekRef = useRef();

  // Sleep Timer state
  // sleepTimerMode: null | number (minutes) | 'end_of_track'
  const [sleepTimerMode, setSleepTimerMode] = useState(null);
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState(null);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState(null);
  const [sleepTimerFormatted, setSleepTimerFormatted] = useState(null);
  const sleepTimerTimeoutRef = useRef(null);
  const sleepTimerModeRef = useRef(null);

  // Settings-connected Playback Engine states
  const [autoplay, setAutoplay] = useState(true);
  const [crossfade, setCrossfade] = useState(0); // 0-12s
  const [normalizeVolume, setNormalizeVolume] = useState(false);
  const [rememberPosition, setRememberPosition] = useState(true);

  const autoplayRef = useRef(true);
  const crossfadeRef = useRef(0);
  const normalizeVolumeRef = useRef(false);
  const rememberPositionRef = useRef(true);
  const volumeRef = useRef(0.8);
  const isMutedRef = useRef(false);
  const lastSavedPosRef = useRef(0);

  const updateAutoplay = useCallback((val) => {
    setAutoplay(val);
    autoplayRef.current = val;
    apiBridge.updateSettings({ autoplay: val });
  }, []);

  const updateCrossfade = useCallback((val) => {
    setCrossfade(val);
    crossfadeRef.current = val;
    apiBridge.updateSettings({ crossfade: val });
  }, []);

  const updateNormalizeVolume = useCallback((val) => {
    setNormalizeVolume(val);
    normalizeVolumeRef.current = val;
    apiBridge.updateSettings({ normalizeVolume: val });
    if (audioRef.current) {
      const baseVol = val ? volumeRef.current * 0.88 : volumeRef.current;
      audioRef.current.volume = baseVol;
    }
  }, []);

  const updateRememberPosition = useCallback((val) => {
    setRememberPosition(val);
    rememberPositionRef.current = val;
    apiBridge.updateSettings({ rememberPosition: val });
  }, []);

  // Load settings & restore playback position
  useEffect(() => {
    apiBridge.getSettings().then((s) => {
      if (!s) return;
      if (typeof s.autoplay === 'boolean') {
        setAutoplay(s.autoplay);
        autoplayRef.current = s.autoplay;
      }
      if (typeof s.crossfade === 'number') {
        setCrossfade(s.crossfade);
        crossfadeRef.current = s.crossfade;
      }
      if (typeof s.normalizeVolume === 'boolean') {
        setNormalizeVolume(s.normalizeVolume);
        normalizeVolumeRef.current = s.normalizeVolume;
      }
      if (typeof s.rememberPosition === 'boolean') {
        setRememberPosition(s.rememberPosition);
        rememberPositionRef.current = s.rememberPosition;
      }
      if (typeof s.volume === 'number') {
        setVolumeState(s.volume);
        volumeRef.current = s.volume;
        try { localStorage.setItem('opentrack_volume', String(s.volume)); } catch {}
      }
    });

    try {
      const saved = localStorage.getItem('opentrack_last_playback');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.track && !currentTrackRef.current) {
          setCurrentTrack(parsed.track);
          currentTrackRef.current = parsed.track;
          if (parsed.currentTime) setCurrentTime(parsed.currentTime);
          if (parsed.duration) setDuration(parsed.duration);
        }
      }
    } catch (e) {}
  }, []);

  const stopPlayback = useCallback(() => {
    if (!apiBridge.isElectron() && apiBridge.nativePlugin) {
      try { apiBridge.nativePlugin.pause(); } catch (e) {}
    }
    if (audioRef.current) {
      try { audioRef.current.pause(); } catch (e) {}
    }
    try {
      youtubePlayer.pause();
    } catch (e) {}
    setIsPlaying(false);
  }, []);

  const setSleepTimer = useCallback((value) => {
    if (sleepTimerTimeoutRef.current) {
      clearTimeout(sleepTimerTimeoutRef.current);
      sleepTimerTimeoutRef.current = null;
    }

    if (!value || value === 0 || value === 'off') {
      setSleepTimerMode(null);
      sleepTimerModeRef.current = null;
      setSleepTimerEndsAt(null);
      setSleepTimerRemaining(null);
      setSleepTimerFormatted(null);
      return;
    }

    if (value === 'end_of_track') {
      setSleepTimerMode('end_of_track');
      sleepTimerModeRef.current = 'end_of_track';
      setSleepTimerEndsAt(null);
      setSleepTimerFormatted('End of Track');
      return;
    }

    const mins = Number(value);
    if (!isNaN(mins) && mins > 0) {
      const endsAt = Date.now() + mins * 60 * 1000;
      setSleepTimerMode(mins);
      sleepTimerModeRef.current = mins;
      setSleepTimerEndsAt(endsAt);
      setSleepTimerRemaining(mins * 60);
      setSleepTimerFormatted(`${mins}:00`);

      sleepTimerTimeoutRef.current = setTimeout(() => {
        stopPlayback();
        setSleepTimerMode(null);
        sleepTimerModeRef.current = null;
        setSleepTimerEndsAt(null);
        setSleepTimerRemaining(null);
        setSleepTimerFormatted(null);
        sleepTimerTimeoutRef.current = null;
      }, mins * 60 * 1000);
    }
  }, [stopPlayback]);

  // Live sleep timer countdown updater
  useEffect(() => {
    if (!sleepTimerMode) {
      setSleepTimerRemaining(null);
      setSleepTimerFormatted(null);
      return;
    }

    const updateRemaining = () => {
      if (sleepTimerModeRef.current === 'end_of_track') {
        const total = durationRef.current || currentTrackRef.current?.duration || 0;
        const cur = audioRef.current?.currentTime || currentTime || 0;
        const rem = Math.max(0, Math.round(total - cur));
        setSleepTimerRemaining(rem);
        setSleepTimerFormatted('End of Track');
      } else if (sleepTimerEndsAt) {
        const diff = Math.max(0, Math.round((sleepTimerEndsAt - Date.now()) / 1000));
        setSleepTimerRemaining(diff);
        const m = Math.floor(diff / 60);
        const s = diff % 60;
        setSleepTimerFormatted(`${m}:${s < 10 ? '0' : ''}${s}`);
        if (diff <= 0) {
          stopPlayback();
          setSleepTimer(0);
        }
      }
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    return () => clearInterval(interval);
  }, [sleepTimerMode, sleepTimerEndsAt, currentTime, stopPlayback, setSleepTimer]);

  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { queueIndexRef.current = queueIndex; }, [queueIndex]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { isShuffleRef.current = isShuffle; }, [isShuffle]);
  useEffect(() => { currentTrackRef.current = currentTrack; }, [currentTrack]);
  useEffect(() => { durationRef.current = duration; }, [duration]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);

  if (!audioRef.current) {
    audioRef.current = new Audio();
    audioRef.current.preload = 'auto';
  }

  // Set initial volume
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMutedRef.current
        ? 0
        : (normalizeVolumeRef.current ? volume * 0.88 : volume);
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
      // Loop around to first track so user can always advance
      nextIdx = 0;
    }

    const nextTr = q[nextIdx];
    if (nextTr && playTrackRef.current) {
      queueIndexRef.current = nextIdx;
      setQueueIndex(nextIdx);
      playTrackRef.current(nextTr);
    }
  }, []);

  // Previous Track logic
  const previousTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      if (seekRef.current) {
        seekRef.current(0);
      } else {
        audio.currentTime = 0;
        setCurrentTime(0);
      }
      return;
    }

    const q = queueRef.current;
    if (!q || q.length === 0) return;

    let prevIdx = queueIndexRef.current - 1;
    if (prevIdx < 0) {
      prevIdx = q.length - 1; // Wrap around to last track
    }

    const prevTr = q[prevIdx];
    if (prevTr && playTrackRef.current) {
      queueIndexRef.current = prevIdx;
      setQueueIndex(prevIdx);
      playTrackRef.current(prevTr);
    }
  }, []);

  // Keep callback refs synced
  nextTrackRef.current = nextTrack;
  previousTrackRef.current = previousTrack;

  // Audio event listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (isTransitioningRef.current) return;

      const cur = audio.currentTime;
      const total = durationRef.current || currentTrackRef.current?.duration || 0;

      // GUARD: Check if the audio stream cut off prematurely (network dropout / stream truncation)
      // If currentTime is more than 15 seconds before expected end on a track longer than 30s:
      if (total > 30 && cur > 0 && cur < total - 15) {
        if (prematureRetryCountRef.current < 2) {
          prematureRetryCountRef.current += 1;
          console.warn(`[PlayerContext] Stream cut off prematurely at ${cur.toFixed(1)}s/${total}s. Attempting resume from current position...`);
          audio.currentTime = cur;
          audio.play().catch(() => {
            if (currentTrackRef.current) {
              playTrackRef.current(currentTrackRef.current);
            }
          });
          return;
        }
      }
      prematureRetryCountRef.current = 0;

      isTransitioningRef.current = true;
      setTimeout(() => { isTransitioningRef.current = false; }, 800);

      // Check if Sleep Timer was set for "End of Track"
      if (sleepTimerModeRef.current === 'end_of_track') {
        stopPlayback();
        setSleepTimer(0);
        return;
      }

      if (repeatModeRef.current === 'one') {
        audio.currentTime = 0;
        setCurrentTime(0);
        audio.play().catch(console.error);
        return;
      }

      // Autoplay: if repeat is off and autoplay is disabled when queue reaches end, stop
      if (repeatModeRef.current === 'off' && !autoplayRef.current && queueIndexRef.current >= queueRef.current.length - 1) {
        stopPlayback();
        return;
      }

      nextTrackRef.current?.();
    };

    const handleTimeUpdate = () => {
      const cur = audio.currentTime;
      const total = durationRef.current || currentTrackRef.current?.duration || 0;

      // Crossfade handling: smoothly fade volume as song nears completion
      if (crossfadeRef.current > 0 && total > 0) {
        const timeLeft = total - cur;
        if (timeLeft <= crossfadeRef.current && timeLeft >= 0) {
          const fadeFactor = Math.max(0.05, timeLeft / crossfadeRef.current);
          const baseVol = normalizeVolumeRef.current ? volumeRef.current * 0.88 : volumeRef.current;
          audio.volume = Math.max(0, Math.min(1, baseVol * fadeFactor));
        }
      }

      // Throttled persistence for Remember Playback Position
      if (rememberPositionRef.current && cur > 0 && Math.abs(cur - lastSavedPosRef.current) > 2) {
        lastSavedPosRef.current = cur;
        try {
          localStorage.setItem('opentrack_last_playback', JSON.stringify({
            track: currentTrackRef.current,
            currentTime: cur,
            duration: total,
          }));
        } catch (e) {}
      }

      setCurrentTime(cur);
    };

    const handleDurationChange = () => {
      if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        durationRef.current = audio.duration;
      }
    };

    const handleWaiting = () => setIsLoading(true);
    const handlePlaying = () => {
      setIsLoading(false);
      setIsPlaying(true);
    };
    const handlePause = () => setIsPlaying(false);

    const handleError = () => {
      const cur = audio.currentTime;
      const total = durationRef.current || currentTrackRef.current?.duration || 0;
      if (total > 30 && cur > 0 && cur < total - 15) {
        if (prematureRetryCountRef.current < 2) {
          prematureRetryCountRef.current += 1;
          console.warn(`[PlayerContext] Audio error at ${cur.toFixed(1)}s/${total}s. Recovering...`);
          audio.currentTime = cur;
          audio.play().catch(() => {
            if (currentTrackRef.current) {
              playTrackRef.current(currentTrackRef.current);
            }
          });
          return;
        }
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
    };
  }, [nextTrack]);

  // Initialize YouTube Audio Engine for mobile/web online playback
  useEffect(() => {
    youtubePlayer.init({
      onStateChange: ({ isPlaying: yPlaying, isLoading: yLoading, currentTime: yTime, duration: yDur, error }) => {
        if (playbackSourceRef.current === 'youtube') {
          if (typeof yPlaying === 'boolean') {
            setIsPlaying(yPlaying);
            if (!apiBridge.isElectron() && apiBridge.nativePlugin) {
              apiBridge.nativePlugin.setOnlinePlaybackState({ isPlaying: yPlaying });
            }
          }
          if (typeof yLoading === 'boolean') setIsLoading(yLoading);
          if (typeof yTime === 'number') setCurrentTime(yTime);
          if (typeof yDur === 'number' && yDur > 0) {
            setDuration(yDur);
            durationRef.current = yDur;
          }
          if (error) {
            setErrorNotice('Playback notice: Track audio stream unavailable. Try another song.');
          }
        }
      },
      onTrackEnded: () => {
        if (playbackSourceRef.current === 'youtube') {
          if (sleepTimerModeRef.current === 'end_of_track') {
            stopPlayback();
            setSleepTimer(0);
            return;
          }
          if (repeatModeRef.current === 'one') {
            youtubePlayer.seekTo(0);
            youtubePlayer.resume();
          } else {
            nextTrackRef.current?.();
          }
        }
      },
    });
  }, [stopPlayback, setSleepTimer]);

  // Play a track and optionally set a new playlist/queue
  const playTrack = async (track, newQueue = null) => {
    if (!track) return;
    const requestId = ++playRequestIdRef.current;
    isTransitioningRef.current = false;

    setErrorNotice(null);
    setIsLoading(true);
    setIsPlaying(false);

    // CRITICAL: Immediately pause playing audio so the previous song
    // stops cleanly while the new track's stream is fetching.
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (e) {
        console.warn('Audio reset error:', e);
      }
    }

    try {
      youtubePlayer.stop();
    } catch (e) {}

    if (newQueue && Array.isArray(newQueue) && newQueue.length > 0) {
      setQueue(newQueue);
      queueRef.current = newQueue;
      const idx = newQueue.findIndex((t) => t.id === track.id);
      const activeIdx = idx >= 0 ? idx : 0;
      setQueueIndex(activeIdx);
      queueIndexRef.current = activeIdx;
    } else if (queueRef.current && queueRef.current.length > 0) {
      const idx = queueRef.current.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        setQueueIndex(idx);
        queueIndexRef.current = idx;
      } else {
        const updated = [...queueRef.current, track];
        setQueue(updated);
        queueRef.current = updated;
        setQueueIndex(updated.length - 1);
        queueIndexRef.current = updated.length - 1;
      }
    } else {
      setQueue([track]);
      queueRef.current = [track];
      setQueueIndex(0);
      queueIndexRef.current = 0;
    }

    setCurrentTrack(track);
    currentTrackRef.current = track;

    try {
      apiBridge.addToHistory(track);
    } catch (e) {}

    prematureRetryCountRef.current = 0;

    // Set initial duration from metadata immediately, parsing durationFormatted if duration was default 210
    let initialDur = track.duration || 0;
    if ((!initialDur || initialDur === 210) && track.durationFormatted && track.durationFormatted !== '3:30') {
      const parts = track.durationFormatted.split(':').map(Number);
      if (parts.length === 2 && !parts.some(isNaN)) {
        initialDur = parts[0] * 60 + parts[1];
      } else if (parts.length === 3 && !parts.some(isNaN)) {
        initialDur = parts[0] * 3600 + parts[1] * 60 + parts[2];
      }
    }
    setDuration(initialDur);
    durationRef.current = initialDur;
    setCurrentTime(0);

    try {
      let streamSource = '';
      let isLocal = false;
      let playbackMode = 'html5';

      // Check if track is already downloaded locally
      if (track.localAudioPath || isDownloaded(track.id)) {
        const filePath = track.localAudioPath || (await api?.getDownloadedTracks())?.find((t) => t.id === track.id)?.localAudioPath;
        if (filePath) {
          streamSource = `opentrack-media://${filePath}`;
          isLocal = true;
        }
      }

      // If not local, stream from yt-dlp or YouTube engine
      if (!streamSource) {
        if (api) {
          const res = await api.getStreamUrl(
            track.id,
            false,
            track.query || `${track.artist} - ${track.title}`,
            track.videoId
          );
          if (res) {
            streamSource = res.url;
            isLocal = res.isOffline;
            if (res.videoId) {
              track.videoId = res.videoId;
            }
            if (!streamSource && res.videoId) {
              playbackMode = 'youtube';
              streamSource = res.videoId;
            }
          }
        }
      }

      // If streamSource is still empty, resolve videoId and use YouTube Audio Engine
      if (!streamSource) {
        let vidId = track.videoId || (/^[a-zA-Z0-9_-]{11}$/.test(track.id) ? track.id : null);
        if (!vidId) {
          try {
            vidId = await youtubePlayer.searchVideoId(track.query || `${track.artist} - ${track.title}`);
            if (vidId) track.videoId = vidId;
          } catch (e) {}
        }
        if (vidId) {
          playbackMode = 'youtube';
          streamSource = vidId;
        } else {
          throw new Error('Could not get audio stream');
        }
      }

      // Check if user switched to another track while fetching
      if (requestId !== playRequestIdRef.current) {
        return;
      }

      setIsOfflineSource(isLocal);
      playbackSourceRef.current = playbackMode;

      if (playbackMode === 'youtube') {
        youtubePlayer.playVideo(streamSource);
        if (!apiBridge.isElectron() && apiBridge.nativePlugin) {
          await apiBridge.nativePlugin.playTrack({
            trackId: track.id,
            streamUrl: '',
            title: track.title,
            artist: track.artist,
            thumbnail: track.thumbnail,
            isOffline: false,
          });
        }
      } else if (!apiBridge.isElectron() && apiBridge.nativePlugin) {
        // Native Android Background Media Playback with MediaSession & Notification!
        await apiBridge.nativePlugin.playTrack({
          trackId: track.id,
          streamUrl: streamSource,
          title: track.title,
          artist: track.artist,
          thumbnail: track.thumbnail,
          query: track.query || `${track.artist} - ${track.title}`,
          isOffline: isLocal,
        });
      } else {
        setErrorNotice(null);
        // Restore target volume in case a previous track crossfaded out
        audio.volume = isMutedRef.current
          ? 0
          : (normalizeVolumeRef.current ? volumeRef.current * 0.88 : volumeRef.current);
        audio.src = streamSource;
        audio.load();

        const playAudioPromise = () => {
          return new Promise((resolve, reject) => {
            if (audio.readyState >= 2) {
              audio.play().then(resolve).catch(reject);
              return;
            }

            let done = false;
            const onReady = () => {
              if (done) return;
              cleanup();
              audio.play().then(resolve).catch(reject);
            };

            const onError = () => {
              if (done) return;
              cleanup();
              const mediaErr = audio.error ? new Error(audio.error.message || 'Media source error') : new Error('The element has no supported sources.');
              reject(mediaErr);
            };

            const cleanup = () => {
              done = true;
              audio.removeEventListener('canplay', onReady);
              audio.removeEventListener('loadeddata', onReady);
              audio.removeEventListener('loadedmetadata', onReady);
              audio.removeEventListener('error', onError);
              clearTimeout(timeoutId);
            };

            audio.addEventListener('canplay', onReady, { once: true });
            audio.addEventListener('loadeddata', onReady, { once: true });
            audio.addEventListener('loadedmetadata', onReady, { once: true });
            audio.addEventListener('error', onError, { once: true });

            const timeoutId = setTimeout(() => {
              if (!done) {
                cleanup();
                audio.play().then(resolve).catch(reject);
              }
            }, 750);

            // Immediate play attempt
            audio.play().then(() => {
              if (!done) {
                cleanup();
                resolve();
              }
            }).catch((err) => {
              cleanup();
              reject(err);
            });
          });
        };

        try {
          await playAudioPromise();
        } catch (initialPlayErr) {
          if (initialPlayErr.name === 'AbortError' || requestId !== playRequestIdRef.current) return;
          console.warn('Initial play attempt failed, retrying smoothly...', initialPlayErr.message);

          let freshSuccess = false;
          // 1. If it failed on an online stream, fetch a fresh un-cached stream URL
          if (!isLocal && api?.getStreamUrl) {
            try {
              console.log('Fetching fresh stream URL directly (bypassing cache)...');
              const freshRes = await api.getStreamUrl(
                track.id,
                false,
                track.query || `${track.artist} - ${track.title}`,
                track.videoId,
                true
              );
              if (freshRes?.videoId) track.videoId = freshRes.videoId;
              if (freshRes && freshRes.url && requestId === playRequestIdRef.current) {
                audio.src = freshRes.url;
                audio.load();
                await new Promise((r) => setTimeout(r, 200));
                if (requestId === playRequestIdRef.current) {
                  await playAudioPromise();
                  freshSuccess = true;
                  setErrorNotice(null);
                  return;
                }
              }
            } catch (freshErr) {
              console.warn('Fresh stream fetch failed:', freshErr?.message);
            }
          }

          // 2. Seamless Fallback: if HTML5 audio fails, use YouTube Player engine
          if (!freshSuccess && requestId === playRequestIdRef.current) {
            let vidId = track.videoId || (/^[a-zA-Z0-9_-]{11}$/.test(track.id) ? track.id : null);
            if (!vidId) {
              try {
                vidId = await youtubePlayer.searchVideoId(track.query || `${track.artist} - ${track.title}`);
                if (vidId) track.videoId = vidId;
              } catch (e) {}
            }

            if (vidId && requestId === playRequestIdRef.current) {
              console.log('[PlayerContext] Seamlessly falling back to YouTube Player engine for videoId:', vidId);
              playbackSourceRef.current = 'youtube';
              youtubePlayer.playVideo(vidId);
              setErrorNotice(null);
              setIsPlaying(true);
              setIsLoading(false);
              return;
            }

            throw initialPlayErr;
          }
        }
      }

      if (requestId !== playRequestIdRef.current) {
        try {
          if (playbackMode === 'youtube') youtubePlayer.pause();
          else if (!apiBridge.isElectron() && apiBridge.nativePlugin) apiBridge.nativePlugin.pause();
          else audio.pause();
        } catch (e) {}
        return;
      }

      setIsPlaying(true);
      setIsLoading(false);

      // macOS Media Session integration
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new window.MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: track.album || 'OpenTrack',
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
      if (err.name === 'AbortError' || requestId !== playRequestIdRef.current) {
        return;
      }
      console.error('Play track failed:', err);
      setIsLoading(false);
      setIsPlaying(false);
      setErrorNotice(`Playback failed: ${err.message || 'Network or audio error'}`);
    }
  };

  playTrackRef.current = playTrack;

  // Background Stream & Audio Buffer Pre-loader
  const preloadedAudioMap = useRef(new Map());

  const prefetchTrack = useCallback((track) => {
    if (!track || !track.id) return;
    if (track.localAudioPath || isDownloaded(track.id)) return;
    if (preloadedAudioMap.current.has(track.id)) return;

    if (api?.prefetchStream) {
      api.prefetchStream(
        track.id,
        false,
        track.query || `${track.artist} - ${track.title}`,
        track.videoId
      ).then((res) => {
        if (res?.url && !preloadedAudioMap.current.has(track.id)) {
          try {
            const preAudio = new Audio();
            preAudio.preload = 'auto';
            preAudio.src = res.url;
            preloadedAudioMap.current.set(track.id, preAudio);
            // Free cached audio instance after 5 minutes
            setTimeout(() => {
              try { preAudio.src = ''; } catch (e) {}
              preloadedAudioMap.current.delete(track.id);
            }, 5 * 60 * 1000);
          } catch (e) {}
        }
      }).catch(() => {});
    }
  }, [isDownloaded]);

  // Predictive Next-Track Pre-loading:
  // When a track starts playing, pre-resolve and buffer the upcoming queue items
  useEffect(() => {
    if (!currentTrack || !isPlaying) return;
    const q = queueRef.current;
    if (!q || q.length === 0) return;

    const timer = setTimeout(() => {
      const curIdx = queueIndexRef.current;
      // 1. Next track in queue
      if (curIdx + 1 < q.length) {
        prefetchTrack(q[curIdx + 1]);
      }
      // 2. Track after next
      if (curIdx + 2 < q.length) {
        prefetchTrack(q[curIdx + 2]);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [currentTrack, isPlaying, queueIndex, prefetchTrack]);

  const togglePlay = useCallback(() => {
    if (!currentTrackRef.current) return;

    if (!isPlayingRef.current) {
      const audio = audioRef.current;
      const isHtml5Unset = !audio || !audio.src || audio.src === '' || audio.src === window.location.href;
      if (isHtml5Unset) {
        if (playTrackRef.current && currentTrackRef.current) {
          playTrackRef.current(currentTrackRef.current);
          return;
        }
      }
    }

    if (playbackSourceRef.current === 'youtube') {
      if (isPlayingRef.current) {
        youtubePlayer.pause();
        if (!apiBridge.isElectron() && apiBridge.nativePlugin) apiBridge.nativePlugin.pause();
        setIsPlaying(false);
      } else {
        youtubePlayer.resume();
        if (!apiBridge.isElectron() && apiBridge.nativePlugin) apiBridge.nativePlugin.resume();
        setIsPlaying(true);
      }
      return;
    }

    if (!apiBridge.isElectron() && apiBridge.nativePlugin) {
      if (isPlayingRef.current) {
        apiBridge.nativePlugin.pause();
        setIsPlaying(false);
      } else {
        apiBridge.nativePlugin.resume();
        setIsPlaying(true);
      }
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (isPlayingRef.current) {
      audio.pause();
    } else {
      audio.play().catch(console.error);
    }
  }, []);

  togglePlayRef.current = togglePlay;

  // Android Native Background Media Playback Listener
  useEffect(() => {
    if (apiBridge.isElectron() || !apiBridge.nativePlugin) return;

    let subState, subEnd, subAction;

    apiBridge.nativePlugin.addListener('playbackStateChange', (info) => {
      setIsPlaying(Boolean(info.isPlaying));
      if (typeof info.position === 'number' && info.position >= 0) {
        setCurrentTime(info.position / 1000);
      }
      if (typeof info.duration === 'number' && info.duration > 0) {
        setDuration(info.duration / 1000);
        durationRef.current = info.duration / 1000;
      }
      setIsLoading(false);
    }).then((h) => { subState = h; });

    apiBridge.nativePlugin.addListener('trackEnded', () => {
      if (sleepTimerModeRef.current === 'end_of_track') {
        stopPlayback();
        setSleepTimer(0);
        return;
      }
      nextTrackRef.current?.();
    }).then((h) => { subEnd = h; });

    apiBridge.nativePlugin.addListener('notificationAction', (data) => {
      if (data.action === 'play' || data.action === 'pause') togglePlayRef.current?.();
      else if (data.action === 'next') nextTrackRef.current?.();
      else if (data.action === 'prev') previousTrackRef.current?.();
    }).then((h) => { subAction = h; });

    return () => {
      if (subState && typeof subState.remove === 'function') subState.remove();
      if (subEnd && typeof subEnd.remove === 'function') subEnd.remove();
      if (subAction && typeof subAction.remove === 'function') subAction.remove();
    };
  }, [stopPlayback, setSleepTimer]);

  // Sync playback status with macOS Menu Bar Tray and Popover
  useEffect(() => {
    const updateFn = api?.updatePlaybackStatus || window.electronAPI?.updatePlaybackStatus;
    if (updateFn) {
      updateFn({
        title: currentTrack?.title || '',
        artist: currentTrack?.artist || currentTrack?.author || '',
        thumbnail: currentTrack?.artworkHigh || currentTrack?.thumbnail || '',
        isPlaying: !!isPlaying,
        currentTime: Math.round(currentTime || 0),
        duration: Math.round(duration || 0),
      });
    }
  }, [currentTrack, isPlaying, Math.floor(currentTime), duration]);

  // Handle Tray, Popover, and global media actions
  useEffect(() => {
    const subscribeTray = api?.onTrayAction || window.electronAPI?.onTrayAction;
    if (!subscribeTray) return;

    const cleanup = subscribeTray((action, payload) => {
      if (action === 'toggle') {
        const active = document.activeElement;
        const tag = active?.tagName?.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          active?.isContentEditable ||
          Boolean(active?.closest?.('input, textarea, select, [contenteditable="true"], .search-container'))
        ) {
          // Never toggle playback while the user is typing in a search bar or input
          return;
        }
        togglePlayRef.current?.();
      } else if (action === 'next') {
        nextTrackRef.current?.();
      } else if (action === 'prev') {
        previousTrackRef.current?.();
      } else if (action === 'seek' && typeof payload === 'number') {
        seek(payload);
      } else if (action === 'set-sleep-timer') {
        setSleepTimer(payload);
      } else if (action === 'volume-up') {
        setVolume((v) => Math.min(1, v + 0.05));
      } else if (action === 'volume-down') {
        setVolume((v) => Math.max(0, v - 0.05));
      }
    });

    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [setSleepTimer]);

  // Handle Sleep Timer trigger from macOS Application Menu and Tray
  useEffect(() => {
    const subscribeSleep = api?.onSleepTimerAction || window.electronAPI?.onSleepTimerAction;
    if (!subscribeSleep) return;

    const cleanup = subscribeSleep((minutes) => {
      setSleepTimer(minutes);
    });

    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [setSleepTimer]);

  const seek = (seconds) => {
    const maxDur = durationRef.current || currentTrackRef.current?.duration || 100;
    const clamped = Math.max(0, Math.min(maxDur, seconds));
    setCurrentTime(clamped);

    if (playbackSourceRef.current === 'youtube') {
      youtubePlayer.seekTo(clamped);
      return;
    }

    if (!apiBridge.isElectron() && apiBridge.nativePlugin) {
      apiBridge.nativePlugin.seekTo({ positionMs: Math.round(clamped * 1000) });
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = clamped;
    } catch (err) {
      console.warn('Seek error:', err);
    }
  };

  seekRef.current = seek;

  // macOS Media Session integration (Mac keyboard media keys F7/F8/F9, Control Center, TouchBar)
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    try {
      navigator.mediaSession.setActionHandler('play', () => {
        togglePlayRef.current?.();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        togglePlayRef.current?.();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        previousTrackRef.current?.();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        nextTrackRef.current?.();
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details?.seekTime === 'number') {
          seekRef.current?.(details.seekTime);
        }
      });
    } catch (e) {
      console.warn('MediaSession handler registration failed:', e);
    }
  }, []);

  // Live MediaSession metadata & position synchronization
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    if (currentTrack) {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.title || 'Unknown Track',
        artist: currentTrack.artist || 'Unknown Artist',
        album: currentTrack.album || 'OpenTrack',
        artwork: [
          {
            src: currentTrack.artworkHigh || currentTrack.thumbnail || '',
            sizes: '512x512',
            type: 'image/jpeg',
          },
        ],
      });
    }

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

    if (duration > 0 && typeof navigator.mediaSession.setPositionState === 'function') {
      try {
        navigator.mediaSession.setPositionState({
          duration: Math.max(1, duration),
          playbackRate: 1,
          position: Math.min(duration, Math.max(0, currentTime)),
        });
      } catch (e) {}
    }
  }, [currentTrack, isPlaying, duration, currentTime]);

  const setVolume = (val) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    volumeRef.current = clamped;
    try { localStorage.setItem('opentrack_volume', String(clamped)); } catch {}
    youtubePlayer.setVolume(clamped);

    if (!apiBridge.isElectron() && apiBridge.nativePlugin) {
      apiBridge.nativePlugin.setVolume({ volume: clamped });
    }

    const audio = audioRef.current;
    if (audio) {
      const effectiveVol = normalizeVolumeRef.current ? clamped * 0.88 : clamped;
      audio.volume = effectiveVol;
      if (clamped > 0 && isMuted) setIsMuted(false);
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    const nextMuted = !isMuted;
    const targetVol = nextMuted
      ? 0
      : (normalizeVolumeRef.current ? volumeRef.current * 0.88 : volumeRef.current);

    if (audio) {
      audio.volume = targetVol;
    }
    youtubePlayer.setVolume(nextMuted ? 0 : volumeRef.current);
    if (!apiBridge.isElectron() && apiBridge.nativePlugin) {
      apiBridge.nativePlugin.setVolume({ volume: nextMuted ? 0 : volumeRef.current });
    }
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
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
      const target = e.target;
      const targetTag = target?.tagName?.toLowerCase();
      const active = document.activeElement;
      const activeTag = active?.tagName?.toLowerCase();

      // Disable play/pause & shortcuts when typing in search bar or any input/textarea
      const isInput =
        targetTag === 'input' ||
        targetTag === 'textarea' ||
        targetTag === 'select' ||
        target?.isContentEditable ||
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        active?.isContentEditable ||
        Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"], .search-container, [role="search"], [role="searchbox"]')) ||
        Boolean(active?.closest?.('input, textarea, select, [contenteditable="true"], .search-container, [role="search"], [role="searchbox"]'));

      if (isInput) {
        return;
      }

      if (e.code === 'Space' || e.key === ' ' || e.keyCode === 32) {
        e.preventDefault();
        togglePlayRef.current?.();
      } else if (e.metaKey && e.code === 'ArrowRight') {
        e.preventDefault();
        nextTrackRef.current?.();
      } else if (e.metaKey && e.code === 'ArrowLeft') {
        e.preventDefault();
        previousTrackRef.current?.();
      } else if (e.metaKey && e.code === 'ArrowUp') {
        e.preventDefault();
        setVolume((v) => Math.min(1, v + 0.05));
      } else if (e.metaKey && e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => Math.max(0, v - 0.05));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
        prefetchTrack,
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
        sleepTimerMode,
        sleepTimerMinutes: sleepTimerMode,
        sleepTimerEndsAt,
        sleepTimerRemaining,
        sleepTimerFormatted,
        setSleepTimer,
        autoplay,
        updateAutoplay,
        crossfade,
        updateCrossfade,
        normalizeVolume,
        updateNormalizeVolume,
        rememberPosition,
        updateRememberPosition,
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
