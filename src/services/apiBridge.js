import { registerPlugin } from '@capacitor/core';
import { CURATED_PLAYLISTS } from '../data/curatedPlaylists';
import { searchYouTubeVideoId } from './youtubePlayer';

export const isElectron = () => typeof window !== 'undefined' && Boolean(window.electronAPI);
export const isAndroid = () => typeof window !== 'undefined' && !Boolean(window.electronAPI) && (
  Boolean(window.Capacitor?.isNativePlatform?.()) || /android/i.test(navigator.userAgent)
);

// Register native Android plugin ONLY if running natively in Android Capacitor (never in Electron / Mac)
let OpenTrackNative = null;
try {
  if (typeof window !== 'undefined' && !window.electronAPI && window.Capacitor?.isNativePlatform?.()) {
    OpenTrackNative = registerPlugin('OpenTrackNative');
  }
} catch (e) {
  console.warn('OpenTrackNative plugin not available in this environment:', e);
}

// Fallback public stream resolver instances (Invidious & Piped)
const STREAM_RESOLVERS = [
  'https://invidious.nerdvpn.de',
  'https://inv.nadeko.net',
  'https://yt.drgnz.club',
  'https://invidious.drgns.space',
  'https://pipedapi.kavin.rocks',
];

// Helper: Local storage for mobile playlists & likes
const getLocalJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
};

const setLocalJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
};

// Helper: format view counts into compact representations: 4k, 6M, 1.2B etc.
export function formatCompactViews(val) {
  if (val === null || val === undefined || val === '') return '';

  if (typeof val === 'string') {
    const compactMatch = val.match(/([\d.]+)\s*([kmbKMB])(?:\s*views?)?/i);
    if (compactMatch) {
      const num = compactMatch[1];
      const unit = compactMatch[2].toLowerCase() === 'k' ? 'k' : compactMatch[2].toUpperCase();
      return `${num}${unit}`;
    }
    const digits = val.replace(/[^0-9]/g, '');
    if (digits) {
      val = parseInt(digits, 10);
    } else {
      return '';
    }
  }

  if (typeof val === 'number' && !isNaN(val)) {
    if (val >= 1_000_000_000) {
      const b = (val / 1_000_000_000).toFixed(1).replace(/\.0$/, '');
      return `${b}B`;
    }
    if (val >= 1_000_000) {
      const m = (val / 1_000_000).toFixed(1).replace(/\.0$/, '');
      return `${m}M`;
    }
    if (val >= 1_000) {
      const k = (val / 1_000).toFixed(1).replace(/\.0$/, '');
      return `${k}k`;
    }
    return String(val);
  }

  return '';
}

// Memory cache for YouTube Music search & continuation tokens
const ytMusicSearchCache = new Map();

// Helper: Parse duration string (e.g. "3:45", "1:15:30") to integer seconds
export function parseDurationToSeconds(durationStr) {
  if (typeof durationStr === 'number' && !isNaN(durationStr) && durationStr > 0) {
    return Math.round(durationStr);
  }
  if (!durationStr || typeof durationStr !== 'string') return 210;
  const parts = durationStr.trim().split(':').map(Number);
  if (parts.some(isNaN)) return 210;
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  } else if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 210;
}

// Helper: Parse M3U, M3U8, CSV, JSON, and Text Playlist files/content
export function parsePlaylistFileOrText(text, filename = '') {
  const ext = (filename || '').split('.').pop().toLowerCase();
  const raw = (text || '').trim();
  if (!raw) return { title: 'Empty Playlist', tracks: [] };

  // 1. JSON
  if (ext === 'json' || raw.startsWith('{') || raw.startsWith('[')) {
    try {
      const data = JSON.parse(raw);
      if (Array.isArray(data)) {
        return {
          title: filename ? filename.replace(/\.[^/.]+$/, '') : 'Imported Playlist',
          description: 'Imported from JSON',
          source: 'file',
          tracks: data
            .map((t, idx) => ({
              id: `json_${Date.now()}_${idx}`,
              title: t.title || t.name || t.track || '',
              artist: t.artist || t.author || 'Artist',
              album: t.album || '',
              duration: typeof t.duration === 'number' ? t.duration : 210,
              durationFormatted:
                t.durationFormatted ||
                `${Math.floor((t.duration || 210) / 60)}:${((t.duration || 210) % 60).toString().padStart(2, '0')}`,
              thumbnail: t.thumbnail || t.cover || null,
              query: `${t.artist || ''} - ${t.title || t.name || ''} audio`.trim(),
            }))
            .filter((t) => t.title),
        };
      } else if (data && typeof data === 'object') {
        const tracksList = data.tracks || data.songs || data.items || [];
        return {
          title: data.name || data.title || (filename ? filename.replace(/\.[^/.]+$/, '') : 'Imported Playlist'),
          description: data.description || 'Imported from JSON',
          cover: data.cover || data.image || null,
          source: 'file',
          tracks: tracksList
            .map((t, idx) => ({
              id: `json_${Date.now()}_${idx}`,
              title: t.title || t.name || t.track || '',
              artist: t.artist || t.author || 'Artist',
              album: t.album || data.name || '',
              duration: typeof t.duration === 'number' ? t.duration : 210,
              durationFormatted:
                t.durationFormatted ||
                `${Math.floor((t.duration || 210) / 60)}:${((t.duration || 210) % 60).toString().padStart(2, '0')}`,
              thumbnail: t.thumbnail || t.cover || data.cover || null,
              query: `${t.artist || ''} - ${t.title || t.name || ''} audio`.trim(),
            }))
            .filter((t) => t.title),
        };
      }
    } catch (e) {}
  }

  // 2. M3U / M3U8
  if (ext === 'm3u' || ext === 'm3u8' || raw.includes('#EXTM3U') || raw.includes('#EXTINF:')) {
    const lines = raw.split(/\r?\n/);
    const tracks = [];
    let currentDuration = 210;
    let currentTitle = '';
    let currentArtist = '';

    for (let line of lines) {
      line = line.trim();
      if (!line || line.startsWith('#EXTM3U')) continue;
      if (line.startsWith('#EXTINF:')) {
        const info = line.substring(8);
        const commaIdx = info.indexOf(',');
        if (commaIdx !== -1) {
          const durStr = info.substring(0, commaIdx).trim();
          const parsedDur = parseInt(durStr, 10);
          if (!isNaN(parsedDur) && parsedDur > 0) currentDuration = parsedDur;
          const trackInfo = info.substring(commaIdx + 1).trim();
          if (trackInfo.includes(' - ')) {
            const parts = trackInfo.split(' - ');
            currentArtist = parts[0].trim();
            currentTitle = parts.slice(1).join(' - ').trim();
          } else {
            currentTitle = trackInfo;
            currentArtist = 'Artist';
          }
        }
      } else if (!line.startsWith('#')) {
        if (currentTitle) {
          const m = Math.floor(currentDuration / 60);
          const s = currentDuration % 60;
          tracks.push({
            id: `m3u_${Date.now()}_${tracks.length}`,
            title: currentTitle,
            artist: currentArtist || 'Artist',
            album: '',
            duration: currentDuration,
            durationFormatted: `${m}:${s < 10 ? '0' : ''}${s}`,
            query: `${currentArtist || ''} - ${currentTitle} audio`.trim(),
          });
          currentTitle = '';
          currentArtist = '';
          currentDuration = 210;
        } else {
          const cleanName = line.split(/[\\/]/).pop().replace(/\.[^/.]+$/, '');
          if (cleanName.includes(' - ')) {
            const parts = cleanName.split(' - ');
            const artist = parts[0].trim();
            const title = parts.slice(1).join(' - ').trim();
            tracks.push({
              id: `m3u_${Date.now()}_${tracks.length}`,
              title,
              artist,
              album: '',
              duration: 210,
              durationFormatted: '3:30',
              query: `${artist} - ${title} audio`.trim(),
            });
          } else {
            tracks.push({
              id: `m3u_${Date.now()}_${tracks.length}`,
              title: cleanName,
              artist: 'Artist',
              album: '',
              duration: 210,
              durationFormatted: '3:30',
              query: `${cleanName} audio`.trim(),
            });
          }
        }
      }
    }
    if (currentTitle) {
      const m = Math.floor(currentDuration / 60);
      const s = currentDuration % 60;
      tracks.push({
        id: `m3u_${Date.now()}_${tracks.length}`,
        title: currentTitle,
        artist: currentArtist || 'Artist',
        album: '',
        duration: currentDuration,
        durationFormatted: `${m}:${s < 10 ? '0' : ''}${s}`,
        query: `${currentArtist || ''} - ${currentTitle} audio`.trim(),
      });
    }

    return {
      title: filename ? filename.replace(/\.[^/.]+$/, '') : 'Imported M3U Playlist',
      description: 'Imported from M3U playlist file',
      source: 'file',
      tracks,
    };
  }

  // 3. CSV
  if (ext === 'csv' || (raw.split(/\r?\n/)[0].includes(',') && raw.split(/\r?\n/).length > 1)) {
    const lines = raw.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length > 1) {
      const header = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/["']/g, ''));
      const titleCol = header.findIndex((h) => h.includes('title') || h.includes('track') || h.includes('name') || h === 'song');
      const artistCol = header.findIndex((h) => h.includes('artist') || h.includes('author') || h.includes('performer'));
      const albumCol = header.findIndex((h) => h.includes('album'));
      const durCol = header.findIndex((h) => h.includes('duration') || h.includes('time'));

      if (titleCol !== -1) {
        const tracks = [];
        for (let i = 1; i < lines.length; i++) {
          const row = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
          const title = row[titleCol];
          if (!title) continue;
          const artist = artistCol !== -1 && row[artistCol] ? row[artistCol] : 'Artist';
          const album = albumCol !== -1 && row[albumCol] ? row[albumCol] : '';
          let duration = 210;
          if (durCol !== -1 && row[durCol]) {
            const d = parseInt(row[durCol], 10);
            if (!isNaN(d)) duration = d > 1000 ? Math.round(d / 1000) : d;
          }
          const m = Math.floor(duration / 60);
          const s = duration % 60;
          tracks.push({
            id: `csv_${Date.now()}_${i}`,
            title,
            artist,
            album,
            duration,
            durationFormatted: `${m}:${s < 10 ? '0' : ''}${s}`,
            query: `${artist} - ${title} audio`.trim(),
          });
        }
        if (tracks.length > 0) {
          return {
            title: filename ? filename.replace(/\.[^/.]+$/, '') : 'Imported CSV Playlist',
            description: 'Imported from CSV file',
            source: 'file',
            tracks,
          };
        }
      }
    }
  }

  // 4. Plain Text
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tracks = lines
    .map((line, idx) => {
      const clean = line.replace(/^\s*(?:\[\d+\]|\d+[\.\-\)]\s*)/, '').trim();
      let artist = 'Artist';
      let title = clean;
      if (clean.includes(' - ')) {
        const parts = clean.split(' - ');
        artist = parts[0].trim();
        title = parts.slice(1).join(' - ').trim();
      }
      return {
        id: `txt_${Date.now()}_${idx}`,
        title,
        artist,
        album: '',
        duration: 210,
        durationFormatted: '3:30',
        query: `${artist} - ${title} audio`.trim(),
      };
    })
    .filter((t) => t.title);

  return {
    title: filename ? filename.replace(/\.[^/.]+$/, '') : 'Imported Playlist',
    description: 'Imported from text tracklist',
    source: 'text',
    tracks,
  };
}

// Helper: Parse subtitle runs from YouTube Music responsive list items
function parseYTMusicSubtitle(subRuns) {
  const fullText = (subRuns || []).map((r) => r.text).join('');
  const parts = fullText.split(' • ').map((s) => s.trim()).filter(Boolean);
  let isVideo = false;
  let artist = '';
  let album = '';
  let duration = '3:30';
  let views = '';

  const cleanedParts = [...parts];
  if (cleanedParts[0]?.toLowerCase() === 'song') {
    cleanedParts.shift();
  } else if (cleanedParts[0]?.toLowerCase() === 'video') {
    isVideo = true;
    cleanedParts.shift();
  }

  for (const p of cleanedParts) {
    if (p.includes('views') || p.includes('plays') || p.includes('audience')) {
      views = p;
    } else if (p.includes(':') && /^\d+:\d+(:\d+)?$/.test(p)) {
      duration = p;
    } else if (!artist) {
      artist = p;
    } else if (!album) {
      album = p;
    }
  }

  return { artist, album, duration, views, isVideo, fullText };
}

// Search YouTube Music directly via InnerTube (WEB_REMIX) for 100% official songs, videos, and top results
export async function searchYouTubeTracks(query, limit = 20, offset = 0) {
  const clean = (query || '').trim();
  if (!clean) return [];

  const cacheKey = clean.toLowerCase();
  const cached = ytMusicSearchCache.get(cacheKey);

  // Return from memory cache if already populated for this offset
  if (cached && cached.results.length >= offset + limit) {
    return cached.results.slice(offset, offset + limit);
  }

  // Handle pagination via YouTube Music continuation token
  if (offset > 0 && cached && cached.continuation) {
    try {
      const contRes = await fetch(
        `https://music.youtube.com/youtubei/v1/search?continuation=${encodeURIComponent(cached.continuation)}&ctoken=${encodeURIComponent(cached.continuation)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            context: {
              client: {
                clientName: 'WEB_REMIX',
                clientVersion: '1.20240101.01.00',
                hl: 'en',
              },
            },
          }),
        }
      );

      if (contRes.ok) {
        const contData = await contRes.json();
        const continuationShelf = contData.continuationContents?.musicShelfContinuation;
        const newItems = continuationShelf?.contents || [];
        const seen = new Set(cached.results.map((t) => t.id));

        for (const it of newItems) {
          const item = it.musicResponsiveListItemRenderer;
          if (!item) continue;
          const cols = item.flexColumns || [];
          if (cols.length < 2) continue;

          const titleRun = cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0];
          const title = titleRun?.text || '';
          const videoId =
            item.playlistItemData?.videoId ||
            titleRun?.navigationEndpoint?.watchEndpoint?.videoId ||
            item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;

          if (!videoId || seen.has(videoId)) continue;
          seen.add(videoId);

          const subInfo = parseYTMusicSubtitle(cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs);

          let duration = subInfo.duration;
          let views = subInfo.views;
          if (cols[2]) {
            const c2Text = cols[2]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.map((r) => r.text).join('') || '';
            if (c2Text.includes('views') || c2Text.includes('plays')) views = c2Text;
            else if (c2Text.includes(':')) duration = c2Text;
          }

          const thumbs = item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
          const thumb = thumbs.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
          const artworkHigh = thumb.includes('googleusercontent.com')
            ? thumb.replace(/=w\d+-h\d+.*$/, '=w544-h544-l90-rj')
            : `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;

          cached.results.push({
            id: videoId,
            videoId,
            title,
            artist: subInfo.artist || 'Artist',
            album: subInfo.album || subInfo.artist || 'YouTube Music',
            duration: parseDurationToSeconds(duration),
            durationFormatted: duration,
            thumbnail: thumb,
            artworkHigh,
            viewsFormatted: formatCompactViews(views),
            type: subInfo.isVideo ? 'video' : 'song',
          });
        }

        cached.continuation = continuationShelf?.continuations?.[0]?.nextContinuationData?.continuation || null;
        return cached.results.slice(offset, offset + limit);
      }
    } catch (e) {
      console.warn('YouTube Music continuation fetch error:', e);
    }
  }

  // Initial fresh search: query YouTube Music
  try {
    const clientContext = {
      client: {
        clientName: 'WEB_REMIX',
        clientVersion: '1.20240101.01.00',
        hl: 'en',
      },
    };

    const [defaultRes, songsRes] = await Promise.all([
      fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: clientContext, query: clean }),
      }).then((r) => (r.ok ? r.json() : null)).catch(() => null),

      fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: clientContext,
          query: clean,
          params: 'EgWKAQIIAWoSEAQQBRADEAkQChAVEBAQDhAR',
        }),
      }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);

    const seen = new Set();
    const results = [];

    // 1. Top Result Card from default search
    const defaultSections = defaultRes?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
    for (const s of defaultSections) {
      if (s.musicCardShelfRenderer) {
        const card = s.musicCardShelfRenderer;
        const title = card.title?.runs?.map((r) => r.text).join('') || '';
        const subtitleRuns = card.subtitle?.runs || [];
        const subtitle = subtitleRuns.map((r) => r.text).join('');

        const videoId =
          card.onTap?.watchEndpoint?.videoId ||
          card.buttons?.[0]?.buttonRenderer?.navigationEndpoint?.watchEndpoint?.videoId ||
          card.title?.runs?.[0]?.navigationEndpoint?.watchEndpoint?.videoId;

        const thumb = card.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url || '';
        const isVideo = subtitle.toLowerCase().includes('video');

        const subInfo = parseYTMusicSubtitle(subtitleRuns);

        if (videoId) {
          seen.add(videoId);
          results.push({
            id: videoId,
            videoId,
            title,
            artist: subInfo.artist || 'Artist',
            album: subInfo.album || subInfo.artist || 'YouTube Music',
            duration: parseDurationToSeconds(subInfo.duration),
            durationFormatted: subInfo.duration,
            thumbnail: thumb,
            artworkHigh: thumb.includes('googleusercontent.com')
              ? thumb.replace(/=w\d+-h\d+.*$/, '=w544-h544-l90-rj')
              : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            viewsFormatted: formatCompactViews(subInfo.views),
            isTopResult: true,
            type: isVideo ? 'video' : 'song',
          });
        }
        break;
      }
    }

    function parseItem(item, defaultType = 'song') {
      if (!item) return;
      const cols = item.flexColumns || [];
      if (cols.length < 2) return;

      const titleRun = cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0];
      const title = titleRun?.text || '';
      const videoId =
        item.playlistItemData?.videoId ||
        titleRun?.navigationEndpoint?.watchEndpoint?.videoId ||
        item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;

      if (!videoId || seen.has(videoId)) return;
      seen.add(videoId);

      const subInfo = parseYTMusicSubtitle(cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs);

      let duration = subInfo.duration;
      let views = subInfo.views;
      if (cols[2]) {
        const c2Text = cols[2]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.map((r) => r.text).join('') || '';
        if (c2Text.includes('views') || c2Text.includes('plays')) views = c2Text;
        else if (c2Text.includes(':')) duration = c2Text;
      }

      const thumbs = item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
      const thumb = thumbs.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      const artworkHigh = thumb.includes('googleusercontent.com')
        ? thumb.replace(/=w\d+-h\d+.*$/, '=w544-h544-l90-rj')
        : `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;

      results.push({
        id: videoId,
        videoId,
        title,
        artist: subInfo.artist || 'Artist',
        album: subInfo.album || subInfo.artist || 'YouTube Music',
        duration: parseDurationToSeconds(duration),
        durationFormatted: duration,
        thumbnail: thumb,
        artworkHigh,
        viewsFormatted: formatCompactViews(views),
        type: subInfo.isVideo || defaultType === 'video' ? 'video' : 'song',
      });
    }

    // 2. Parse Songs from Songs filter
    const songSections = songsRes?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
    let continuation = null;
    for (const s of songSections) {
      if (s.musicShelfRenderer) {
        for (const it of s.musicShelfRenderer.contents || []) {
          parseItem(it.musicResponsiveListItemRenderer, 'song');
        }
        continuation = s.musicShelfRenderer.continuations?.[0]?.nextContinuationData?.continuation || null;
      }
    }

    // 3. Parse Videos & additional shelves from default search
    for (const s of defaultSections) {
      if (s.musicShelfRenderer) {
        const shelfTitle = (s.musicShelfRenderer.title?.runs?.[0]?.text || '').toLowerCase();
        const isVidShelf = shelfTitle.includes('video');
        for (const it of s.musicShelfRenderer.contents || []) {
          parseItem(it.musicResponsiveListItemRenderer, isVidShelf ? 'video' : 'song');
        }
      }
      if (s.itemSectionRenderer) {
        for (const it of s.itemSectionRenderer.contents || []) {
          parseItem(it.musicResponsiveListItemRenderer, 'song');
        }
      }
    }

    ytMusicSearchCache.set(cacheKey, {
      results,
      continuation,
      timestamp: Date.now(),
    });

    if (results.length > 0) {
      return results.slice(offset, offset + limit);
    }
  } catch (err) {
    console.warn('YouTube Music InnerTube search failed, trying fallback:', err);
  }

  // Fallback: Standard YouTube InnerTube search (WEB) if YouTube Music search fails
  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00' } },
        query: clean,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      const contents = json.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;
      const results = [];
      const seen = new Set();

      for (const section of contents || []) {
        const items = section?.itemSectionRenderer?.contents;
        if (items) {
          for (const item of items) {
            const v = item.videoRenderer;
            if (v && v.videoId && !seen.has(v.videoId)) {
              seen.add(v.videoId);

              const rawTitle = v.title?.runs?.map((r) => r.text).join('') || v.title?.simpleText || 'Unknown';
              const rawViews = v.shortViewCountText?.simpleText || v.viewCountText?.simpleText || '';
              const viewsFormatted = formatCompactViews(rawViews);
              const channel = v.ownerText?.runs?.map((r) => r.text).join('') || 'Artist';
              const length = v.lengthText?.simpleText || '3:30';

              let cleanTitle = rawTitle;
              let cleanArtist = channel;
              if (rawTitle.includes(' - ')) {
                const segs = rawTitle.split(' - ');
                cleanArtist = segs[0].trim();
                cleanTitle = segs.slice(1).join(' - ').trim();
              }

              results.push({
                id: v.videoId,
                videoId: v.videoId,
                title: cleanTitle || rawTitle,
                artist: cleanArtist || channel,
                album: channel,
                duration: parseDurationToSeconds(length),
                durationFormatted: length,
                viewsFormatted,
                thumbnail: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
                artworkHigh: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
                type: 'song',
              });

              if (results.length >= limit) break;
            }
          }
        }
        if (results.length >= limit) break;
      }

      if (results.length > 0) return results;
    }
  } catch (e) {
    console.warn('YouTube fallback search error:', e);
  }

  return [];
}

export const apiBridge = {
  isElectron,
  isAndroid,
  get nativePlugin() {
    if (isElectron()) return null;
    return OpenTrackNative;
  },

  // --- Search Tracks ---
  async searchTracks(query, limit = 20, offset = 0) {
    if (isElectron()) {
      return await window.electronAPI.searchTracks(query, limit, offset);
    }

    const cleanQuery = (query || '').trim();
    if (!cleanQuery) return [];

    // 1. Primary: YouTube Music search (100% official songs, highest plays, & official videos)
    const ytResults = await searchYouTubeTracks(cleanQuery, limit, offset);
    if (ytResults && ytResults.length > 0) {
      return ytResults;
    }

    // 2. Fallback: Curated playlists
    const cleanLower = cleanQuery.toLowerCase();
    const localMatches = [];
    const seenIds = new Set();
    for (const pl of CURATED_PLAYLISTS) {
      for (const t of pl.tracks || []) {
        if (!seenIds.has(t.id)) {
          if (t.title.toLowerCase().includes(cleanLower) || t.artist.toLowerCase().includes(cleanLower)) {
            seenIds.add(t.id);
            localMatches.push(t);
          }
        }
      }
    }

    // 3. Fallback: Android native JioSaavn catalog
    let remoteTracks = [];
    if (OpenTrackNative && OpenTrackNative.searchTracks) {
      try {
        const page = Math.floor(offset / limit) + 1;
        const res = await OpenTrackNative.searchTracks({ query: cleanQuery, limit, page });
        if (res && Array.isArray(res.tracks) && res.tracks.length > 0) {
          remoteTracks = res.tracks;
        }
      } catch (e) {
        console.warn('Native search fallback error:', e);
      }
    }

    // 4. Fallback: iTunes Search API
    if (remoteTracks.length === 0) {
      try {
        const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(cleanQuery)}&media=music&entity=song&limit=${limit}`;
        const res = await fetch(itunesUrl);
        if (res.ok) {
          const data = await res.json();
          if (data.results && Array.isArray(data.results)) {
            remoteTracks = data.results.map((item) => {
              const thumbArtwork = item.artworkUrl100
                ? item.artworkUrl100.replace('100x100bb', '160x160bb')
                : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=160';
              const highResArtwork = item.artworkUrl100
                ? item.artworkUrl100.replace('100x100bb', '600x600bb')
                : thumbArtwork;

              const durationSec = Math.round((item.trackTimeMillis || 200000) / 1000);
              const m = Math.floor(durationSec / 60);
              const s = durationSec % 60;

              return {
                id: `track_${item.trackId}`,
                title: item.trackName,
                artist: item.artistName,
                album: item.collectionName || 'Single',
                duration: durationSec,
                durationFormatted: `${m}:${s < 10 ? '0' : ''}${s}`,
                thumbnail: thumbArtwork,
                artworkHigh: highResArtwork,
                query: `${item.artistName} - ${item.trackName}`,
                previewUrl: item.previewUrl || null,
              };
            });
          }
        }
      } catch (e) {
        console.warn('iTunes search fallback error:', e);
      }
    }

    const combined = [...localMatches, ...remoteTracks.filter((t) => !seenIds.has(t.id))];
    return combined.slice(offset, offset + limit);
  },

  // --- Search Suggestions ---
  async getSearchSuggestions(query) {
    if (isElectron()) {
      return await window.electronAPI.getSearchSuggestions(query);
    }

    const clean = (query || '').trim().toLowerCase();
    if (!clean || clean.length < 2) return [];

    try {
      const url = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q=${encodeURIComponent(clean)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && Array.isArray(data[1])) {
          return data[1].slice(0, 8);
        }
      }
    } catch (e) {}

    return [];
  },

  // --- Get Stream URL ---
  async getStreamUrl(trackId, isOfflineMode = false, queryHint = '', explicitVideoId = null, forceFresh = false) {
    if (isElectron()) {
      return await window.electronAPI.getStreamUrl(trackId, isOfflineMode, queryHint, explicitVideoId, forceFresh);
    }

    // On Android: check if downloaded locally first
    if (OpenTrackNative) {
      try {
        const { tracks } = await OpenTrackNative.getDownloadedTracks();
        const found = (tracks || []).find((t) => t.id === trackId);
        if (found && found.localAudioPath) {
          return {
            url: found.localAudioPath,
            videoId: null,
            isOffline: true,
          };
        }
      } catch (e) {}

      // Resolve native direct stream URL
      try {
        const res = await OpenTrackNative.resolveStreamUrl({
          query: queryHint || trackId,
          trackId,
        });
        if (res && res.url) {
          return {
            url: res.url,
            videoId: null,
            isOffline: false,
          };
        }
      } catch (e) {
        console.warn('Native stream resolution error:', e);
      }
    }

    // If track is a known YouTube video ID, stream immediately with zero delay
    let vid = explicitVideoId;
    if (!vid && /^[a-zA-Z0-9_-]{11}$/.test(trackId)) {
      vid = trackId;
    }

    if (vid) {
      return {
        url: null,
        videoId: vid,
        isOffline: false,
      };
    }

    if (!vid) {
      vid = await searchYouTubeVideoId(queryHint || trackId);
    }

    return {
      url: null,
      videoId: vid,
      isOffline: false,
    };
  },

  // --- Prefetch Stream ---
  async prefetchStream(trackId, isOfflineMode = false, queryHint = '', explicitVideoId = null) {
    if (isElectron()) {
      return await window.electronAPI.prefetchStream(trackId, isOfflineMode, queryHint, explicitVideoId);
    }
    return await this.getStreamUrl(trackId, isOfflineMode, queryHint, explicitVideoId);
  },

  // --- Download Track ---
  async downloadTrack(track) {
    if (isElectron()) {
      return await window.electronAPI.downloadTrack(track);
    }

    if (OpenTrackNative) {
      return await OpenTrackNative.downloadTrack({
        id: track.id,
        streamUrl: track.streamUrl || '',
        title: track.title,
        artist: track.artist,
        thumbnail: track.thumbnail,
        duration: track.duration || 0,
        query: track.query || `${track.artist} - ${track.title}`,
      });
    }
  },

  // --- Fast Startup Initial Data ---
  async getInitialData() {
    if (isElectron() && window.electronAPI?.getInitialData) {
      return await window.electronAPI.getInitialData();
    }
    const [downloadedTracks, storageStats, playlists, likedSongs, settings] = await Promise.all([
      this.getDownloadedTracks(),
      this.getStorageStats(),
      this.getPlaylists(),
      this.getLikedSongs(),
      this.getSettings(),
    ]);
    return { downloadedTracks, storageStats, playlists, likedSongs, settings };
  },

  // --- Get Downloaded Tracks ---
  async getDownloadedTracks() {
    if (isElectron()) {
      return await window.electronAPI.getDownloadedTracks();
    }
    if (OpenTrackNative) {
      try {
        const res = await OpenTrackNative.getDownloadedTracks();
        return res?.tracks || [];
      } catch (e) {
        return [];
      }
    }
    return [];
  },

  // --- Delete Downloaded Track ---
  async deleteDownloadedTrack(trackId) {
    if (isElectron()) {
      return await window.electronAPI.deleteDownloadedTrack(trackId);
    }
    if (OpenTrackNative) {
      return await OpenTrackNative.deleteDownloadedTrack({ trackId });
    }
  },

  // --- Playlists Management ---
  async getPlaylists() {
    if (isElectron()) {
      return await window.electronAPI.getPlaylists();
    }
    return getLocalJson('opentrack_playlists', []);
  },

  async createPlaylist(name, description = '', cover = null) {
    if (isElectron()) {
      return await window.electronAPI.createPlaylist(name, description, cover);
    }
    const current = getLocalJson('opentrack_playlists', []);
    const newId = `pl_${Date.now()}`;
    const newPl = {
      id: newId,
      name,
      description,
      tracks: [],
      cover: cover || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
      createdAt: Date.now(),
    };
    current.push(newPl);
    setLocalJson('opentrack_playlists', current);
    return newPl;
  },

  async deletePlaylist(playlistId) {
    if (isElectron()) {
      return await window.electronAPI.deletePlaylist(playlistId);
    }
    const current = getLocalJson('opentrack_playlists', []);
    const updated = current.filter((p) => p.id !== playlistId);
    setLocalJson('opentrack_playlists', updated);
    return true;
  },

  async addTrackToPlaylist(playlistId, track) {
    if (isElectron()) {
      return await window.electronAPI.addTrackToPlaylist(playlistId, track);
    }
    const current = getLocalJson('opentrack_playlists', []);
    const target = current.find((p) => p.id === playlistId);
    if (target) {
      if (!target.tracks) target.tracks = [];
      if (!target.tracks.some((t) => t.id === track.id)) {
        target.tracks.push(track);
        setLocalJson('opentrack_playlists', current);
      }
    }
    return true;
  },

  async removeTrackFromPlaylist(playlistId, trackId) {
    if (isElectron()) {
      return await window.electronAPI.removeTrackFromPlaylist(playlistId, trackId);
    }
    const current = getLocalJson('opentrack_playlists', []);
    const target = current.find((p) => p.id === playlistId);
    if (target && target.tracks) {
      target.tracks = target.tracks.filter((t) => t.id !== trackId);
      setLocalJson('opentrack_playlists', current);
    }
    return true;
  },

  // --- Audio Recognition ---
  async recognizeAudio(audioData) {
    if (isElectron() && window.electronAPI?.recognizeAudio) {
      return await window.electronAPI.recognizeAudio(audioData);
    }
    throw new Error('Audio recognition requires the OpenTrack desktop application.');
  },

  // --- Dynamic Trending Charts & Real-Time Feeds ---
  async getChart(chartId, forceFresh = false) {
    if (isElectron() && window.electronAPI?.getChart) {
      return await window.electronAPI.getChart(chartId, forceFresh);
    }
    // Web fallback using search
    try {
      const results = await this.searchTracks(chartId.replace(/[_-]/g, ' '), 30);
      return {
        id: chartId,
        name: chartId.replace(/[_-]/g, ' '),
        title: chartId.replace(/[_-]/g, ' '),
        tracks: results,
        isDynamicChart: true,
      };
    } catch (e) {
      return null;
    }
  },

  async getHomeCharts(forceFresh = false) {
    if (isElectron() && window.electronAPI?.getHomeCharts) {
      return await window.electronAPI.getHomeCharts(forceFresh);
    }
    return {};
  },

  // --- Voice Search Transcription ---
  async transcribeVoiceQuery(audioData, customApiKey) {
    if (isElectron() && window.electronAPI?.transcribeVoiceQuery) {
      return await window.electronAPI.transcribeVoiceQuery(audioData, customApiKey);
    }
    throw new Error('Voice search transcription requires the OpenTrack desktop application.');
  },

  // --- Playlist Import & Parsing ---
  async parsePlaylistUrl(url) {
    if (isElectron() && window.electronAPI?.parsePlaylistUrl) {
      return await window.electronAPI.parsePlaylistUrl(url);
    }

    const clean = (url || '').trim();
    if (!clean) throw new Error('Please enter a valid URL');

    // Web / mobile fallback for Spotify
    if (clean.includes('spotify.com') || clean.startsWith('spotify:')) {
      const match = clean.match(/(playlist|album|track)[\/:]([a-zA-Z0-9]+)/);
      if (match) {
        const type = match[1];
        const id = match[2];
        const embedRes = await fetch(`https://open.spotify.com/embed/${type}/${id}`);
        if (embedRes.ok) {
          const html = await embedRes.text();
          const dataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/);
          if (dataMatch) {
            const json = JSON.parse(dataMatch[1]);
            const entity = json.props?.pageProps?.state?.data?.entity;
            if (entity) {
              const images = entity.visualIdentity?.image || entity.coverArt?.sources || [];
              const cover = images[images.length - 1]?.url || images[0]?.url || null;
              const tracks = (entity.trackList || []).map((t, i) => {
                const durSec = Math.round((t.duration || 210000) / 1000);
                const m = Math.floor(durSec / 60);
                const s = durSec % 60;
                return {
                  id: `sp_${t.uri ? t.uri.replace(/[^a-zA-Z0-9]/g, '_') : Date.now() + '_' + i}`,
                  title: t.title || 'Untitled',
                  artist: t.subtitle || 'Artist',
                  album: entity.name || 'Spotify',
                  duration: durSec,
                  durationFormatted: `${m}:${s < 10 ? '0' : ''}${s}`,
                  thumbnail: cover,
                  query: `${t.subtitle || ''} - ${t.title || ''} audio`.trim(),
                };
              });
              return {
                title: entity.name || entity.title || 'Spotify Playlist',
                description: entity.description || entity.subtitle || '',
                cover,
                source: 'spotify',
                tracks,
              };
            }
          }
        }
      }
    }

    // Web / mobile fallback for Apple Music Album
    if (clean.includes('music.apple.com') || clean.includes('itunes.apple.com')) {
      const albumMatch = clean.match(/\/album\/(?:[^\/]+\/)?(\d+)/) || clean.match(/\/(\d{7,})/);
      if (albumMatch) {
        const itunesRes = await fetch(`https://itunes.apple.com/lookup?id=${albumMatch[1]}&entity=song`);
        if (itunesRes.ok) {
          const data = await itunesRes.json();
          const collection = data.results?.find((r) => r.wrapperType === 'collection') || data.results?.[0];
          const songs = data.results?.filter((r) => r.wrapperType === 'track') || [];
          const cover = collection?.artworkUrl100 ? collection.artworkUrl100.replace('100x100bb', '600x600bb') : null;
          const tracks = songs.map((s, idx) => {
            const durSec = Math.round((s.trackTimeMillis || 210000) / 1000);
            const m = Math.floor(durSec / 60);
            const sec = durSec % 60;
            return {
              id: `am_${s.trackId || Date.now() + '_' + idx}`,
              title: s.trackName || 'Untitled',
              artist: s.artistName || collection?.artistName || 'Artist',
              album: collection?.collectionName || 'Album',
              duration: durSec,
              durationFormatted: `${m}:${sec < 10 ? '0' : ''}${sec}`,
              thumbnail: s.artworkUrl100 ? s.artworkUrl100.replace('100x100bb', '300x300bb') : cover,
              query: `${s.artistName} - ${s.trackName} audio`.trim(),
            };
          });
          return {
            title: collection?.collectionName || 'Apple Music Album',
            description: `Album by ${collection?.artistName || 'Artist'}`,
            cover,
            source: 'apple',
            tracks,
          };
        }
      }
    }

    throw new Error('Could not parse playlist from URL. Please check the link or use File / Text import.');
  },

  async importPlaylist(data) {
    if (isElectron() && window.electronAPI?.importPlaylist) {
      return await window.electronAPI.importPlaylist(data);
    }

    const current = getLocalJson('opentrack_playlists', []);
    const newId = `pl_imp_${Date.now()}`;
    const cleanName = data.name?.trim() || 'Imported Playlist';
    const finalCover = data.cover || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80';

    const formattedTracks = (data.tracks || []).map((t, idx) => {
      const durSec = t.duration || 210;
      const m = Math.floor(durSec / 60);
      const s = durSec % 60;
      return {
        id: t.id || `imp_${Date.now()}_${idx}`,
        title: t.title || 'Untitled',
        artist: t.artist || 'Unknown Artist',
        album: t.album || cleanName,
        duration: durSec,
        durationFormatted: t.durationFormatted || `${m}:${s < 10 ? '0' : ''}${s}`,
        thumbnail: t.thumbnail || finalCover,
        query: t.query || `${t.artist || ''} - ${t.title || ''} audio`.trim(),
        videoId: t.videoId || null,
        addedAt: new Date().toISOString(),
      };
    });

    const newPl = {
      id: newId,
      name: cleanName,
      description: data.description?.trim() || (data.source ? `Imported from ${data.source}` : ''),
      cover: finalCover,
      createdAt: Date.now(),
      source: data.source || 'imported',
      tracks: formattedTracks,
    };

    current.push(newPl);
    setLocalJson('opentrack_playlists', current);
    return newPl;
  },

  parsePlaylistFileOrText(text, filename = '') {
    return parsePlaylistFileOrText(text, filename);
  },

  // --- Liked Songs ---
  async getLikedSongs() {
    if (isElectron()) {
      return await window.electronAPI.getLikedSongs();
    }
    return getLocalJson('opentrack_liked_songs', []);
  },

  async toggleLike(track) {
    if (isElectron()) {
      const res = await (window.electronAPI.toggleLikeSong || window.electronAPI.toggleLike)(track);
      return res?.isLiked ?? !res;
    }
    const current = getLocalJson('opentrack_liked_songs', []);
    const exists = current.some((t) => t.id === track.id);
    let updated;
    if (exists) {
      updated = current.filter((t) => t.id !== track.id);
    } else {
      updated = [{ ...track, likedAt: Date.now() }, ...current];
    }
    setLocalJson('opentrack_liked_songs', updated);
    return !exists;
  },

  async toggleLikeSong(track) {
    if (isElectron()) {
      return await (window.electronAPI.toggleLikeSong || window.electronAPI.toggleLike)(track);
    }
    const current = getLocalJson('opentrack_liked_songs', []);
    const exists = current.some((t) => t.id === track.id);
    let updated;
    if (exists) {
      updated = current.filter((t) => t.id !== track.id);
    } else {
      updated = [{ ...track, likedAt: Date.now() }, ...current];
    }
    setLocalJson('opentrack_liked_songs', updated);
    return { isLiked: !exists, likedSongs: updated };
  },

  // --- Download Event Listeners ---
  onDownloadProgress(callback) {
    if (isElectron()) {
      return window.electronAPI.onDownloadProgress(callback);
    }
    if (OpenTrackNative) {
      const handle = OpenTrackNative.addListener('downloadProgress', (data) => {
        if (!data.isCompleted) callback(data);
      });
      return () => { handle.then((h) => h.remove()); };
    }
    return () => {};
  },

  onDownloadComplete(callback) {
    if (isElectron()) {
      return window.electronAPI.onDownloadComplete(callback);
    }
    if (OpenTrackNative) {
      const handle = OpenTrackNative.addListener('downloadProgress', (data) => {
        if (data.isCompleted) callback(data);
      });
      return () => { handle.then((h) => h.remove()); };
    }
    return () => {};
  },

  onDownloadError(callback) {
    if (isElectron()) {
      return window.electronAPI.onDownloadError(callback);
    }
    if (OpenTrackNative) {
      const handle = OpenTrackNative.addListener('downloadError', (data) => {
        callback(data);
      });
      return () => { handle.then((h) => h.remove()); };
    }
    return () => {};
  },

  // --- Settings ---
  async getSettings() {
    if (isElectron()) {
      return await window.electronAPI.getSettings();
    }
    return getLocalJson('opentrack_settings', {
      downloadQuality: '320',
      geminiApiKey: '',
      autoAILyrics: true,
    });
  },

  async updateSettings(newSettings) {
    if (isElectron()) {
      return await window.electronAPI.updateSettings(newSettings);
    }
    const current = getLocalJson('opentrack_settings', {
      downloadQuality: '320',
      geminiApiKey: '',
      autoAILyrics: true,
      autoplay: true,
      crossfade: 0,
      normalizeVolume: false,
      rememberPosition: true,
      streamingQuality: 'auto',
      theme: 'dark',
      ambientBackground: true,
      accentColor: 'green',
      ambientTheme: 'default',
    });
    const updated = { ...current, ...newSettings };
    setLocalJson('opentrack_settings', updated);
    return updated;
  },

  async selectDownloadDirectory() {
    if (isElectron() && window.electronAPI.selectDownloadDirectory) {
      return await window.electronAPI.selectDownloadDirectory();
    }
    return { success: false, error: 'Not supported on this platform' };
  },

  async clearCache() {
    if (isElectron() && window.electronAPI.clearCache) {
      return await window.electronAPI.clearCache();
    }
    // Web / mobile local storage cache cleanup
    try {
      localStorage.removeItem('opentrack_stream_cache');
      localStorage.removeItem('opentrack_lyrics_cache');
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  },

  async getHistory() {
    if (isElectron() && window.electronAPI.getHistory) {
      return await window.electronAPI.getHistory();
    }
    return getLocalJson('opentrack_history', []);
  },

  async addToHistory(track) {
    if (!track || !track.id) return [];
    if (isElectron() && window.electronAPI.addToHistory) {
      return await window.electronAPI.addToHistory(track);
    }
    let hist = getLocalJson('opentrack_history', []);
    hist = hist.filter((t) => t.id !== track.id);
    hist.unshift({ ...track, playedAt: Date.now() });
    if (hist.length > 100) hist = hist.slice(0, 100);
    setLocalJson('opentrack_history', hist);
    return hist;
  },

  async clearHistory() {
    if (isElectron() && window.electronAPI.clearHistory) {
      return await window.electronAPI.clearHistory();
    }
    setLocalJson('opentrack_history', []);
    return { success: true };
  },

  async resetSettings() {
    if (isElectron() && window.electronAPI.resetSettings) {
      return await window.electronAPI.resetSettings();
    }
    const defaults = {
      downloadQuality: '320',
      autoplay: true,
      crossfade: 0,
      normalizeVolume: false,
      rememberPosition: true,
      streamingQuality: 'auto',
      theme: 'dark',
      ambientBackground: true,
      accentColor: 'green',
      ambientTheme: 'default',
    };
    setLocalJson('opentrack_settings', defaults);
    return { success: true, settings: defaults };
  },

  async getLoginItemSettings() {
    if (isElectron() && window.electronAPI.getLoginItemSettings) {
      return await window.electronAPI.getLoginItemSettings();
    }
    return { openAtLogin: false };
  },

  async setLoginItemSettings(openAtLogin) {
    if (isElectron() && window.electronAPI.setLoginItemSettings) {
      return await window.electronAPI.setLoginItemSettings(openAtLogin);
    }
    return { success: false };
  },

  // --- Lyrics ---
  async generateAILyrics(title, artist, duration = 210, customApiKey = null, trackId = null) {
    if (isElectron() && window.electronAPI?.generateAILyrics) {
      return await window.electronAPI.generateAILyrics(title, artist, duration, customApiKey, trackId);
    }
    // Web / mobile direct Gemini API fallback
    const settings = await this.getSettings();
    const apiKey = customApiKey || settings?.geminiApiKey;
    if (!apiKey || !apiKey.trim()) {
      throw new Error('NO_API_KEY');
    }
    const cleanTitle = (title || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
    const cleanArtist = (artist || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').split(/,|&|feat/i)[0].trim();
    const prompt = `Provide the genuine lyrics for "${cleanTitle}" by "${cleanArtist}". Format line-by-line in LRC format [mm:ss.xx] if possible or plain text. Do not invent fake lyrics. If unknown, reply: UNKNOWN`;
    const model = settings?.preferredModel && !settings.preferredModel.includes('3.') ? settings.preferredModel : 'gemini-2.5-flash';
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    if (!res.ok) throw new Error(`Gemini API error (${res.status})`);
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!rawText || rawText.includes('UNKNOWN')) throw new Error('Real lyrics not found for this song.');
    const hasTimestamps = /\[\d{2}:\d{2}/.test(rawText);
    const plain = rawText.replace(/\[\d{2}:\d{2}(\.\d{2,3})?\]/g, '').trim();
    return {
      plainLyrics: plain || rawText,
      syncedLyrics: hasTimestamps ? rawText : null,
      isAiGenerated: true,
      source: 'gemini-web',
    };
  },

  async getLyrics(trackOrId, rawTitle, rawArtist, duration = 210, forceAI = false) {
    if (isElectron()) {
      return await window.electronAPI.getLyrics(trackOrId, rawTitle, rawArtist, duration, forceAI);
    }

    let title = typeof trackOrId === 'object' && trackOrId ? trackOrId.title : rawTitle;
    let artist = typeof trackOrId === 'object' && trackOrId ? trackOrId.artist : rawArtist;
    let dur = typeof trackOrId === 'object' && trackOrId ? (trackOrId.duration || duration) : duration;

    if (!title) return { plainLyrics: 'No song selected.', syncedLyrics: null };

    // Clean title for LRCLIB search
    const cleanTitle = title.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
    const cleanArtist = (artist || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').split(/,|&|feat/i)[0].trim();

    try {
      const url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(cleanArtist)}&duration=${Math.round(dur)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.syncedLyrics || data.plainLyrics) {
          return {
            plainLyrics: data.plainLyrics || null,
            syncedLyrics: data.syncedLyrics || null,
            source: 'lrclib',
          };
        }
      }
    } catch (e) {}

    // Fallback search
    try {
      const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanArtist} ${cleanTitle}`)}`;
      const searchRes = await fetch(searchUrl);
      if (searchRes.ok) {
        const items = await searchRes.json();
        if (Array.isArray(items) && items.length > 0) {
          const match = items[0];
          return {
            plainLyrics: match.plainLyrics || null,
            syncedLyrics: match.syncedLyrics || null,
            source: 'lrclib_search',
          };
        }
      }
    } catch (e) {}

    return { plainLyrics: 'Lyrics not available for this song.', syncedLyrics: null };
  },

  // --- Storage Stats ---
  async getStorageStats() {
    if (isElectron()) {
      return await window.electronAPI.getStorageStats();
    }
    if (OpenTrackNative) {
      try {
        return await OpenTrackNative.getStorageStats();
      } catch (e) {}
    }
    return { count: 0, totalFormatted: '0 MB', downloadPath: 'Android Internal Storage' };
  },

  // --- Open Downloads Folder ---
  async openDownloadsFolder() {
    if (isElectron()) {
      return await window.electronAPI.openDownloadsFolder();
    }
    // On Android, revealing in files is handled natively or informs the user
  },

  // --- macOS Menu Bar Tray & Native Playback Sync ---
  updatePlaybackStatus(status) {
    if (isElectron() && window.electronAPI?.updatePlaybackStatus) {
      window.electronAPI.updatePlaybackStatus(status);
    }
  },

  onTrayAction(callback) {
    if (isElectron() && window.electronAPI?.onTrayAction) {
      return window.electronAPI.onTrayAction(callback);
    }
    return () => {};
  },

  onSleepTimerAction(callback) {
    if (isElectron() && window.electronAPI?.onSleepTimerAction) {
      return window.electronAPI.onSleepTimerAction(callback);
    }
    return () => {};
  },

  onNavigateView(callback) {
    if (isElectron() && window.electronAPI?.onNavigateView) {
      return window.electronAPI.onNavigateView(callback);
    }
    return () => {};
  },
};
