// OpenTrack YouTube Audio Engine
// Provides high-fidelity, unblocked, direct playback for online tracks across Android & Web.

let ytPlayer = null;
let isPlayerReady = false;
let queuedVideoId = null;
let queuedStartSeconds = 0;
let stateChangeCallback = null;
let trackEndedCallback = null;
let timePollInterval = null;

const videoIdCache = new Map();

// Helper to wait until YT API is ready
export function initYouTubePlayer({ onStateChange, onTrackEnded }) {
  stateChangeCallback = onStateChange;
  trackEndedCallback = onTrackEnded;

  if (ytPlayer && isPlayerReady) return;

  const tryCreatePlayer = () => {
    if (typeof window !== 'undefined' && window.YT && window.YT.Player) {
      try {
        ytPlayer = new window.YT.Player('opentrack-yt-player', {
          height: '1',
          width: '1',
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin || 'https://localhost',
          },
          events: {
            onReady: (event) => {
              isPlayerReady = true;
              if (queuedVideoId) {
                event.target.loadVideoById({
                  videoId: queuedVideoId,
                  startSeconds: queuedStartSeconds,
                });
                queuedVideoId = null;
              }
            },
            onStateChange: (event) => {
              // -1: unstarted, 0: ended, 1: playing, 2: paused, 3: buffering, 5: cued
              if (event.data === 1) { // Playing
                startTimePolling();
                if (stateChangeCallback) stateChangeCallback({ isPlaying: true, isLoading: false });
              } else if (event.data === 2) { // Paused
                stopTimePolling();
                if (stateChangeCallback) stateChangeCallback({ isPlaying: false, isLoading: false });
              } else if (event.data === 3) { // Buffering
                if (stateChangeCallback) stateChangeCallback({ isLoading: true });
              } else if (event.data === 0) { // Ended
                stopTimePolling();
                if (stateChangeCallback) stateChangeCallback({ isPlaying: false, isLoading: false });
                if (trackEndedCallback) trackEndedCallback();
              }
            },
            onError: (err) => {
              console.warn('YouTube Player error code:', err.data);
              stopTimePolling();
              if (stateChangeCallback) stateChangeCallback({ isPlaying: false, isLoading: false, error: err.data });
            },
          },
        });
      } catch (e) {
        console.warn('Error instantiating YT.Player:', e);
      }
    } else {
      setTimeout(tryCreatePlayer, 200);
    }
  };

  if (typeof window !== 'undefined') {
    if (window.YT && window.YT.Player) {
      tryCreatePlayer();
    } else {
      window.onYouTubeIframeAPIReady = tryCreatePlayer;
      setTimeout(tryCreatePlayer, 500);
    }
  }
}

function startTimePolling() {
  if (timePollInterval) clearInterval(timePollInterval);
  timePollInterval = setInterval(() => {
    if (ytPlayer && typeof ytPlayer.getCurrentTime === 'function' && stateChangeCallback) {
      try {
        const cur = ytPlayer.getCurrentTime();
        const dur = ytPlayer.getDuration();
        stateChangeCallback({ currentTime: cur, duration: dur });
      } catch (e) {}
    }
  }, 250);
}

function stopTimePolling() {
  if (timePollInterval) {
    clearInterval(timePollInterval);
    timePollInterval = null;
  }
}

// Search YouTube video ID using YouTube InnerTube API
export async function searchYouTubeVideoId(query) {
  if (!query) return null;
  const clean = query.trim();
  if (videoIdCache.has(clean)) {
    return videoIdCache.get(clean);
  }

  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20240101.00.00',
          },
        },
        query: clean,
      }),
    });

    if (res.ok) {
      const text = await res.text();
      const matches = [...new Set([...text.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1]))];
      if (matches.length > 0) {
        const found = matches[0];
        videoIdCache.set(clean, found);
        return found;
      }
    }
  } catch (err) {
    console.warn('YouTube search error:', err);
  }

  return null;
}

export const youtubePlayer = {
  init: initYouTubePlayer,
  searchVideoId: searchYouTubeVideoId,

  playVideo(videoId, startSeconds = 0) {
    if (!videoId) return;
    if (ytPlayer && isPlayerReady && typeof ytPlayer.loadVideoById === 'function') {
      ytPlayer.loadVideoById({
        videoId: videoId,
        startSeconds: startSeconds,
      });
      ytPlayer.playVideo();
    } else {
      queuedVideoId = videoId;
      queuedStartSeconds = startSeconds;
      initYouTubePlayer({});
    }
  },

  pause() {
    stopTimePolling();
    if (ytPlayer && isPlayerReady && typeof ytPlayer.pauseVideo === 'function') {
      try {
        ytPlayer.pauseVideo();
      } catch (e) {}
    }
  },

  resume() {
    if (ytPlayer && isPlayerReady && typeof ytPlayer.playVideo === 'function') {
      try {
        ytPlayer.playVideo();
      } catch (e) {}
    }
  },

  seekTo(seconds) {
    if (ytPlayer && isPlayerReady && typeof ytPlayer.seekTo === 'function') {
      try {
        ytPlayer.seekTo(seconds, true);
      } catch (e) {}
    }
  },

  setVolume(vol) {
    // vol: 0.0 to 1.0 -> 0 to 100
    if (ytPlayer && isPlayerReady && typeof ytPlayer.setVolume === 'function') {
      try {
        ytPlayer.setVolume(Math.round(vol * 100));
      } catch (e) {}
    }
  },

  getCurrentTime() {
    if (ytPlayer && isPlayerReady && typeof ytPlayer.getCurrentTime === 'function') {
      try {
        return ytPlayer.getCurrentTime() || 0;
      } catch (e) {}
    }
    return 0;
  },

  getDuration() {
    if (ytPlayer && isPlayerReady && typeof ytPlayer.getDuration === 'function') {
      try {
        return ytPlayer.getDuration() || 0;
      } catch (e) {}
    }
    return 0;
  },

  stop() {
    stopTimePolling();
    if (ytPlayer && isPlayerReady && typeof ytPlayer.stopVideo === 'function') {
      try {
        ytPlayer.stopVideo();
      } catch (e) {}
    }
  },
};
