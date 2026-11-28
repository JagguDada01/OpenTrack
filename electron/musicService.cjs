const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync, exec } = require('child_process');
const { pathToFileURL } = require('url');

class MusicService {
  constructor() {
    const legacyDir = path.join(os.homedir(), 'Music', 'Dipufy');
    const newDir = path.join(os.homedir(), 'Music', 'OpenTrack');
    if (!fs.existsSync(newDir) && fs.existsSync(legacyDir)) {
      try {
        fs.renameSync(legacyDir, newDir);
      } catch (e) {
        console.warn('Could not migrate legacy Dipufy folder:', e);
      }
    }
    this.musicDir = fs.existsSync(newDir) ? newDir : (fs.existsSync(legacyDir) ? legacyDir : newDir);
    this.downloadsDir = path.join(this.musicDir, 'downloads');
    this.dataDir = path.join(this.musicDir, 'data');
    this.streamCache = new Map(); // trackId -> { url, expiresAt }
    this.searchCache = new Map(); // cacheKey -> { results, timestamp }
    this.activeDownloads = new Map(); // trackId -> ChildProcess

    this.envPaths = [
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/Library/Frameworks/Python.framework/Versions/3.13/bin',
      '/Library/Frameworks/Python.framework/Versions/3.12/bin',
      '/Library/Frameworks/Python.framework/Versions/3.11/bin',
      process.env.PATH || ''
    ].join(':');

    this.initDirs();
  }

  initDirs() {
    if (!fs.existsSync(this.musicDir)) fs.mkdirSync(this.musicDir, { recursive: true });
    if (!fs.existsSync(this.downloadsDir)) fs.mkdirSync(this.downloadsDir, { recursive: true });
    if (!fs.existsSync(this.dataDir)) fs.mkdirSync(this.dataDir, { recursive: true });

    this.initJsonFile('library.json', []);
    this.initJsonFile('playlists.json', this.getDefaultPlaylists());
    this.initJsonFile('liked.json', []);
    this.initJsonFile('history.json', []);
    this.initJsonFile('lyrics_cache.json', {});
    this.initJsonFile('video_id_cache.json', {});
    this.initJsonFile('stream_cache.json', {});
    this.initJsonFile('charts_cache.json', {});
    this.initJsonFile('settings.json', {
      downloadQuality: '320',
      audioFormat: 'mp3',
      storagePath: this.downloadsDir,
      offlineOnly: false,
      volume: 0.8,
      geminiApiKey: '',
      autoAILyrics: true,
    });

    // Restore persistent user custom download directory if configured
    try {
      const savedSettings = this.readJson('settings.json');
      if (savedSettings?.storagePath && typeof savedSettings.storagePath === 'string' && savedSettings.storagePath.trim()) {
        if (fs.existsSync(savedSettings.storagePath)) {
          this.downloadsDir = savedSettings.storagePath;
        }
      }
    } catch (e) {}

    // Auto-repair any tracks in library.json that had hardcoded duration 210
    try {
      const library = this.getDownloadedTracks();
      let updated = false;
      const repaired = library.map((track) => {
        if ((!track.duration || track.duration === 210) && track.durationFormatted && track.durationFormatted !== '3:30') {
          const realDur = this.parseDurationToSeconds(track.durationFormatted);
          if (realDur !== 210) {
            updated = true;
            return { ...track, duration: realDur };
          }
        }
        return track;
      });
      if (updated) {
        this.writeJson('library.json', repaired);
      }
    } catch (e) {}

    this.inFlightStreams = new Map();
    this.videoIdCache = new Map();

    // 1. Load bundled video ID cache
    try {
      const candidateCachePaths = [
        path.join(__dirname, 'videoIdCache.json'),
        path.join(__dirname, '../src/data/videoIdCache.json'),
        path.join(__dirname, '../dist/videoIdCache.json'),
        path.join(process.resourcesPath || '', 'videoIdCache.json'),
      ];
      for (const p of candidateCachePaths) {
        if (fs.existsSync(p)) {
          const obj = JSON.parse(fs.readFileSync(p, 'utf8'));
          for (const [k, v] of Object.entries(obj)) {
            this.videoIdCache.set(k.toLowerCase().trim(), v);
          }
          break;
        }
      }
    } catch (e) {}

    // 2. Load persistent user video ID cache
    const userVidCache = this.readJson('video_id_cache.json') || {};
    for (const [k, v] of Object.entries(userVidCache)) {
      this.videoIdCache.set(k.toLowerCase().trim(), v);
    }

    // 3. Load persistent stream cache (only keep valid unblocked streams)
    const savedStreams = this.readJson('stream_cache.json') || {};
    const now = Date.now();
    for (const [k, v] of Object.entries(savedStreams)) {
      if (v && v.url && v.expiresAt > now && (v.client === 'android' || v.url.includes('c=ANDROID'))) {
        this.streamCache.set(k, v);
      }
    }
  }

  initJsonFile(filename, defaultData) {
    const filePath = path.join(this.dataDir, filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2), 'utf-8');
    }
  }

  readJson(filename) {
    try {
      const filePath = path.join(this.dataDir, filename);
      if (!fs.existsSync(filePath)) return null;
      const data = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(data);
    } catch (err) {
      console.error(`Error reading ${filename}:`, err);
      return null;
    }
  }

  writeJson(filename, data) {
    try {
      const filePath = path.join(this.dataDir, filename);
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
      return true;
    } catch (err) {
      console.error(`Error writing ${filename}:`, err);
      return false;
    }
  }

  cleanTrackMetadata(rawTitle, uploader) {
    let title = rawTitle || 'Unknown Title';
    let artist = uploader || 'Unknown Artist';

    // Remove common video tags
    const cleanRegexes = [
      /\s*\[\s*(official\s*(music\s*)?video|audio|lyrics|hd|4k|visualizer|hq)\s*\]/gi,
      /\s*\(\s*(official\s*(music\s*)?video|audio|lyrics|hd|4k|visualizer|hq|remastered)\s*\)/gi,
      /\s*\|\s*official\s*(music\s*)?video/gi,
      /\s*-\s*official\s*(music\s*)?video/gi,
    ];

    cleanRegexes.forEach((regex) => {
      title = title.replace(regex, '').trim();
    });

    if (title.includes(' - ')) {
      const parts = title.split(' - ');
      if (parts.length >= 2) {
        artist = parts[0].trim();
        title = parts.slice(1).join(' - ').trim();
      }
    }

    // Further trim any trailing noise
    artist = artist.replace(/\s*-\s*Topic$/i, '').trim();

    return { title, artist };
  }

  formatDuration(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  parseDurationToSeconds(durationStr) {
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

  formatCompactViews(val) {
    if (val === null || val === undefined || val === '') return '';
    if (typeof val === 'string') {
      const compactMatch = val.match(/([\d.]+)\s*([kmbKMB])(?:\s*views?|\s*plays?)?/i);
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
    const n = Number(val);
    if (!isNaN(n) && n > 0) {
      if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
      if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
      if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
      return String(n);
    }
    return '';
  }

  // --- Search Suggestions ---
  async getSearchSuggestions(query) {
    const cleanQuery = (query || '').trim().toLowerCase();
    if (!cleanQuery) return [];

    const suggestions = new Set();

    // 1. Quick local suggestions from downloaded and liked tracks
    try {
      const library = this.getDownloadedTracks() || [];
      const liked = this.getLikedSongs() || [];
      const combined = [...library, ...liked];

      for (const track of combined) {
        if (track.title && track.title.toLowerCase().includes(cleanQuery)) {
          suggestions.add(track.title);
        }
        if (track.artist && track.artist.toLowerCase().includes(cleanQuery)) {
          suggestions.add(track.artist);
        }
        if (suggestions.size >= 4) break;
      }
    } catch (e) {
      console.warn('Error reading local suggestions:', e);
    }

    // 2. Fast remote suggestions via YouTube / Google suggest API
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200);

      const url = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q=${encodeURIComponent(cleanQuery)}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && Array.isArray(data[1])) {
          for (const item of data[1]) {
            if (typeof item === 'string' && item.trim()) {
              suggestions.add(item.trim());
              if (suggestions.size >= 10) break;
            }
          }
        }
      }
    } catch (e) {
      // Ignore network timeout or abort
    }

    return Array.from(suggestions);
  }

  // --- Search YouTube Music InnerTube (WEB_REMIX) ---
  async searchYTMusic(query, limit = 20, offset = 0) {
    const clean = (query || '').trim();
    if (!clean) return [];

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

      const parseSubtitle = (subRuns) => {
        const fullText = (subRuns || []).map((r) => r.text).join('');
        const parts = fullText.split(' • ').map((s) => s.trim()).filter(Boolean);
        let isVideo = false;
        let artist = '';
        let album = '';
        let duration = '3:30';
        let views = '';

        const cleanedParts = [...parts];
        if (cleanedParts[0]?.toLowerCase() === 'song') cleanedParts.shift();
        else if (cleanedParts[0]?.toLowerCase() === 'video') {
          isVideo = true;
          cleanedParts.shift();
        }

        for (const p of cleanedParts) {
          if (p.includes('views') || p.includes('plays') || p.includes('audience')) views = p;
          else if (p.includes(':') && /^\d+:\d+(:\d+)?$/.test(p)) duration = p;
          else if (!artist) artist = p;
          else if (!album) album = p;
        }

        return { artist, album, duration, views, isVideo };
      };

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
          const subInfo = parseSubtitle(subtitleRuns);

          if (videoId) {
            seen.add(videoId);
            results.push({
              id: videoId,
              videoId,
              title,
              artist: subInfo.artist || 'Artist',
              album: subInfo.album || subInfo.artist || 'YouTube Music',
              duration: this.parseDurationToSeconds(subInfo.duration),
              durationFormatted: subInfo.duration,
              thumbnail: thumb,
              artworkHigh: thumb.includes('googleusercontent.com')
                ? thumb.replace(/=w\d+-h\d+.*$/, '=w544-h544-l90-rj')
                : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
              viewsFormatted: this.formatCompactViews(subInfo.views),
              isTopResult: true,
              type: isVideo ? 'video' : 'song',
            });
          }
          break;
        }
      }

      const parseItem = (item, defaultType = 'song') => {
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

        const subInfo = parseSubtitle(cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs);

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
          duration: this.parseDurationToSeconds(duration),
          durationFormatted: duration,
          thumbnail: thumb,
          artworkHigh,
          viewsFormatted: this.formatCompactViews(views),
          type: subInfo.isVideo || defaultType === 'video' ? 'video' : 'song',
        });
      };

      // 2. Songs filter
      const songSections = songsRes?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
      for (const s of songSections) {
        if (s.musicShelfRenderer) {
          for (const it of s.musicShelfRenderer.contents || []) {
            parseItem(it.musicResponsiveListItemRenderer, 'song');
          }
        }
      }

      // 3. Videos & items from default search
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

      if (results.length > 0) {
        return results.slice(offset, offset + limit);
      }
    } catch (err) {
      console.warn('Electron YouTube Music search failed:', err);
    }
    return [];
  }

  // --- Search Tracks ---
  async searchTracks(query, limit = 20, offset = 0) {
    const cleanQuery = query.trim();
    if (!cleanQuery) return [];

    const start = offset + 1;
    const end = offset + limit;

    // Check fast memory cache
    const cacheKey = `${cleanQuery.toLowerCase()}_${start}_${end}`;
    const cached = this.searchCache.get(cacheKey);
    const now = Date.now();
    if (cached && (now - cached.timestamp < 30 * 60 * 1000)) {
      const library = this.getDownloadedTracks();
      const libraryMap = new Map(library.map((t) => [t.id, t]));
      const likedSongs = this.getLikedSongs();
      const likedSet = new Set(likedSongs.map((t) => t.id));

      return cached.results.map((t) => ({
        ...t,
        isDownloaded: libraryMap.has(t.id),
        isLiked: likedSet.has(t.id),
        localAudioPath: libraryMap.get(t.id)?.localAudioPath || t.localAudioPath,
        localThumbnailPath: libraryMap.get(t.id)?.localThumbnailPath || t.localThumbnailPath,
      }));
    }

    // Try YouTube Music API first for exact YouTube Music results
    try {
      const ytmResults = await this.searchYTMusic(cleanQuery, limit, offset);
      if (ytmResults && ytmResults.length > 0) {
        const library = this.getDownloadedTracks();
        const libraryMap = new Map(library.map((t) => [t.id, t]));
        const likedSongs = this.getLikedSongs();
        const likedSet = new Set(likedSongs.map((t) => t.id));

        const enriched = ytmResults.map((t) => ({
          ...t,
          isDownloaded: libraryMap.has(t.id),
          isLiked: likedSet.has(t.id),
          localAudioPath: libraryMap.get(t.id)?.localAudioPath || t.localAudioPath,
          localThumbnailPath: libraryMap.get(t.id)?.localThumbnailPath || t.localThumbnailPath,
        }));

        this.searchCache.set(cacheKey, { results: enriched, timestamp: Date.now() });
        return enriched;
      }
    } catch (e) {
      console.warn('searchYTMusic fallback to yt-dlp:', e);
    }

    return new Promise((resolve) => {
      const child = spawn(
        'yt-dlp',
        [
          `ytsearch${end}:${cleanQuery}`,
          '--flat-playlist',
          '--dump-single-json',
          '--playlist-start',
          String(start),
          '--playlist-end',
          String(end),
          '--no-warnings',
          '--no-check-certificates',
          '--socket-timeout',
          '8',
        ],
        { env: { ...process.env, PATH: this.envPaths } }
      );

      let stdoutData = '';
      let stderrData = '';

      child.stdout.on('data', (d) => { stdoutData += d.toString(); });
      child.stderr.on('data', (d) => { stderrData += d.toString(); });

      child.on('close', (code) => {
        if (code !== 0) {
          console.error('yt-dlp search error:', stderrData);
          return resolve([]);
        }

        try {
          const parsed = JSON.parse(stdoutData);
          const entries = parsed.entries || [];
          const library = this.getDownloadedTracks();
          const libraryMap = new Map(library.map((t) => [t.id, t]));
          const likedSongs = this.getLikedSongs();
          const likedSet = new Set(likedSongs.map((t) => t.id));

          const results = entries
            .filter((e) => e && e.id && (e.duration ? e.duration < 1200 : true)) // filter out >20 min mixes unless desired
            .map((e) => {
              const { title, artist } = this.cleanTrackMetadata(e.title, e.uploader || e.channel);
              const isDownloaded = libraryMap.has(e.id);
              const isLiked = likedSet.has(e.id);
              const localTrack = libraryMap.get(e.id);

              let thumbnail = '';
              if (e.thumbnails && e.thumbnails.length > 0) {
                thumbnail = e.thumbnails[e.thumbnails.length - 1].url;
              } else {
                thumbnail = `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`;
              }

              return {
                id: e.id,
                title,
                artist,
                album: e.channel || artist,
                duration: e.duration || 0,
                durationFormatted: this.formatDuration(e.duration),
                viewsFormatted: this.formatCompactViews(e.view_count),
                thumbnail,
                url: e.url || `https://www.youtube.com/watch?v=${e.id}`,
                isDownloaded,
                isLiked,
                localAudioPath: localTrack ? localTrack.localAudioPath : null,
                localThumbnailPath: localTrack ? localTrack.localThumbnailPath : null,
              };
            });

          // Cache results
          if (this.searchCache.size > 100) {
            const oldestKey = this.searchCache.keys().next().value;
            this.searchCache.delete(oldestKey);
          }
          this.searchCache.set(cacheKey, { results, timestamp: now });

          resolve(results);
        } catch (err) {
          console.error('Error parsing search output:', err);
          resolve([]);
        }
      });

      child.on('error', (err) => {
        console.error('Failed to spawn yt-dlp for search:', err);
        resolve([]);
      });
    });
  }

  saveVideoIdCache() {
    try {
      const obj = Object.fromEntries(this.videoIdCache);
      this.writeJson('video_id_cache.json', obj);
    } catch (e) {}
  }

  saveStreamCache() {
    try {
      const obj = {};
      const now = Date.now();
      for (const [k, v] of this.streamCache.entries()) {
        if (v && v.url && v.expiresAt > now) {
          obj[k] = v;
        }
      }
      this.writeJson('stream_cache.json', obj);
    } catch (e) {}
  }

  async fastResolveVideoId(query) {
    if (!query) return null;
    const clean = query.toLowerCase().trim();
    if (this.videoIdCache.has(clean)) return this.videoIdCache.get(clean);

    try {
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query + ' audio')}`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(2500),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if (res.ok) {
        const html = await res.text();
        // Specifically look for videoRenderer to avoid 15-second Shorts (reelItemRenderer)
        const m = html.match(/"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"/) ||
                  html.match(/"compactVideoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"/) ||
                  html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
        if (m && m[1]) {
          this.videoIdCache.set(clean, m[1]);
          this.saveVideoIdCache();
          return m[1];
        }
      }
    } catch (e) {}
    return null;
  }

  // --- Get Stream URL (Ultra-fast cached & deduplicated) ---
  async getStreamUrl(trackId, isOfflineMode = false, queryHint = '', explicitVideoId = null, forceFresh = false) {
    // 1. Check if downloaded locally
    const mp3Path = path.join(this.downloadsDir, `${trackId}.mp3`);
    if (fs.existsSync(mp3Path)) {
      return {
        url: `opentrack-media://${mp3Path}`,
        isOffline: true,
      };
    }

    // 2. Identify Video ID (if known)
    let videoId = explicitVideoId;
    if (!videoId && /^[a-zA-Z0-9_-]{11}$/.test(trackId)) {
      videoId = trackId;
    }
    if (!videoId) {
      const cleanKey = (queryHint || trackId || '').toLowerCase().trim();
      videoId = this.videoIdCache.get(cleanKey) || this.videoIdCache.get(trackId);
    }

    if (forceFresh) {
      this.streamCache.delete(trackId);
      if (videoId) this.streamCache.delete(videoId);
    }

    // 3. Instant Memory & Disk Cache Check
    const now = Date.now();
    const cached = !forceFresh ? (this.streamCache.get(trackId) || (videoId ? this.streamCache.get(videoId) : null)) : null;
    if (cached && cached.expiresAt > now && cached.url && (cached.client === 'android' || cached.url.includes('c=ANDROID'))) {
      return {
        url: cached.url,
        videoId: cached.videoId || videoId || null,
        isOffline: false,
      };
    }

    // 4. In-Flight Request Deduplication
    const inFlightKey = videoId || trackId;
    if (this.inFlightStreams && this.inFlightStreams.has(inFlightKey)) {
      return await this.inFlightStreams.get(inFlightKey);
    }

    // 5. If video ID is still unknown, quickly resolve via fast fetch before invoking yt-dlp
    if (!videoId && queryHint) {
      videoId = await this.fastResolveVideoId(queryHint);
    }

    const target = videoId ? `https://www.youtube.com/watch?v=${videoId}` : `ytsearch1:${queryHint || trackId}`;

    const settings = this.readJson('settings.json') || {};
    const formatSpec = settings.streamingQuality === 'saver'
      ? 'ba[abr<=96]/ba[ext=m4a]/ba/b/18/best'
      : 'ba[ext=m4a]/ba/b/18/best';

    const fetchPromise = new Promise((resolve, reject) => {
      const child = spawn(
        'yt-dlp',
        [
          '--print', '%(id)s',
          '-g',
          '-f', formatSpec,
          '--extractor-args', 'youtube:player_client=android',
          '--no-playlist',
          '--socket-timeout', '7',
          '--no-check-certificates',
          '--no-warnings',
          target,
        ],
        { env: { ...process.env, PATH: this.envPaths } }
      );

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (d) => { stdout += d.toString(); });
      child.stderr.on('data', (d) => { stderr += d.toString(); });

      child.on('close', (code) => {
        if (this.inFlightStreams) this.inFlightStreams.delete(inFlightKey);

        if (code !== 0 || !stdout.trim()) {
          return reject(new Error(stderr || 'Failed to extract audio stream'));
        }

        const lines = stdout.trim().split('\n').map((l) => l.trim()).filter(Boolean);
        let resolvedVideoId = videoId;
        let streamUrl = '';

        if (lines.length >= 2) {
          resolvedVideoId = lines[0];
          streamUrl = lines[1];
        } else if (lines.length === 1) {
          if (lines[0].startsWith('http')) {
            streamUrl = lines[0];
          } else {
            resolvedVideoId = lines[0];
          }
        }

        if (!streamUrl) {
          return reject(new Error(stderr || 'Failed to extract audio stream URL'));
        }

        // Cache stream URL for 2.5 hours
        const cacheObj = {
          url: streamUrl,
          videoId: resolvedVideoId || null,
          client: 'android',
          expiresAt: Date.now() + 2.5 * 60 * 60 * 1000,
        };
        this.streamCache.set(trackId, cacheObj);
        if (resolvedVideoId) {
          this.streamCache.set(resolvedVideoId, cacheObj);
          this.videoIdCache.set((queryHint || trackId).toLowerCase().trim(), resolvedVideoId);
          this.saveVideoIdCache();
        }
        this.saveStreamCache();

        resolve({
          url: streamUrl,
          videoId: resolvedVideoId || null,
          isOffline: false,
        });
      });

      child.on('error', (err) => {
        if (this.inFlightStreams) this.inFlightStreams.delete(inFlightKey);
        reject(err);
      });
    });

    if (this.inFlightStreams) {
      this.inFlightStreams.set(inFlightKey, fetchPromise);
    }
    return await fetchPromise;
  }

  // --- Background Stream Pre-fetcher ---
  async prefetchStream(trackId, isOfflineMode = false, queryHint = '', explicitVideoId = null) {
    try {
      return await this.getStreamUrl(trackId, isOfflineMode, queryHint, explicitVideoId);
    } catch (e) {
      return null;
    }
  }

  // --- Download Track ---
  async downloadTrack(track, onProgress) {
    const trackId = track.id;
    if (this.activeDownloads.has(trackId)) {
      return { status: 'already_downloading' };
    }

    const audioFilePath = path.join(this.downloadsDir, `${trackId}.mp3`);
    const thumbFilePath = path.join(this.downloadsDir, `${trackId}.jpg`);

    // Download thumbnail image if available
    if (track.thumbnail && !fs.existsSync(thumbFilePath)) {
      this.downloadThumbnail(track.thumbnail, thumbFilePath).catch((e) =>
        console.warn('Could not save thumbnail:', e.message)
      );
    }

    return new Promise((resolve, reject) => {
      const outputTemplate = path.join(this.downloadsDir, `${trackId}.%(ext)s`);

      let videoId = track.videoId;
      if (!videoId && /^[a-zA-Z0-9_-]{11}$/.test(trackId)) {
        videoId = trackId;
      }
      if (!videoId) {
        const cleanKey = (track.query || `${track.artist} - ${track.title}` || trackId).toLowerCase().trim();
        videoId = this.videoIdCache.get(cleanKey) || this.videoIdCache.get(trackId);
      }

      const target = videoId
        ? `https://www.youtube.com/watch?v=${videoId}`
        : `ytsearch1:${track.query || `${track.artist} - ${track.title} audio`}`;

      const currentSettings = this.readJson('settings.json') || {};
      const qVal = currentSettings.downloadQuality === '128' ? '128K' : currentSettings.downloadQuality === '256' ? '256K' : '0';

      // Spawn yt-dlp download with ffmpeg conversion to MP3
      const child = spawn(
        'yt-dlp',
        [
          '-x',
          '--audio-format', 'mp3',
          '--audio-quality', qVal,
          '--extractor-args', 'youtube:player_client=android',
          '--no-playlist',
          '--no-check-certificates',
          '--newline',
          '-o', outputTemplate,
          target,
        ],
        { env: { ...process.env, PATH: this.envPaths } }
      );

      this.activeDownloads.set(trackId, child);

      child.stdout.on('data', (data) => {
        const line = data.toString();
        // Parse progress e.g.: [download]  45.3% of 4.12MiB at 2.45MiB/s ETA 00:02
        const progressMatch = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
        const speedMatch = line.match(/at\s+([0-9.]+\s*[kKMGT]?i?B\/s)/);
        const etaMatch = line.match(/ETA\s+(\d{2}:\d{2})/);

        if (progressMatch && onProgress) {
          const percent = parseFloat(progressMatch[1]);
          onProgress({
            trackId,
            progress: percent,
            speed: speedMatch ? speedMatch[1] : '',
            eta: etaMatch ? etaMatch[1] : '',
            status: 'downloading',
          });
        } else if (line.includes('[ExtractAudio]')) {
          if (onProgress) {
            onProgress({
              trackId,
              progress: 98,
              speed: '',
              eta: '',
              status: 'converting',
            });
          }
        }
      });

      child.on('close', (code) => {
        this.activeDownloads.delete(trackId);

        if (code === 0 && fs.existsSync(audioFilePath)) {
          const stats = fs.statSync(audioFilePath);
          if (stats.size < 300 * 1024) {
            try { fs.unlinkSync(audioFilePath); } catch (e) {}
            return reject(new Error('Downloaded audio file was truncated or too small'));
          }

          const parsedDur = track.duration && track.duration !== 210
            ? track.duration
            : this.parseDurationToSeconds(track.durationFormatted);

          const downloadedItem = {
            id: trackId,
            videoId: videoId || track.videoId || null,
            title: track.title,
            artist: track.artist,
            album: track.album || track.artist,
            duration: parsedDur,
            durationFormatted: track.durationFormatted || this.formatDuration(parsedDur),
            thumbnail: track.thumbnail,
            localAudioPath: audioFilePath,
            localThumbnailPath: fs.existsSync(thumbFilePath) ? thumbFilePath : null,
            fileSize: stats.size,
            fileSizeFormatted: (stats.size / (1024 * 1024)).toFixed(2) + ' MB',
            downloadedAt: new Date().toISOString(),
            isDownloaded: true,
          };

          if (videoId) {
            const cleanKey = (track.query || `${track.artist} - ${track.title}` || trackId).toLowerCase().trim();
            this.videoIdCache.set(cleanKey, videoId);
            this.saveVideoIdCache();
          }

          // Save to library.json
          const library = this.getDownloadedTracks();
          const filtered = library.filter((t) => t.id !== trackId);
          filtered.unshift(downloadedItem);
          this.writeJson('library.json', filtered);

          if (onProgress) {
            onProgress({
              trackId,
              progress: 100,
              status: 'completed',
              track: downloadedItem,
            });
          }

          resolve(downloadedItem);
        } else {
          reject(new Error(`yt-dlp exited with code ${code}`));
        }
      });

      child.on('error', (err) => {
        this.activeDownloads.delete(trackId);
        reject(err);
      });
    });
  }

  // --- Save Thumbnail ---
  async downloadThumbnail(imageUrl, targetPath) {
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) return;
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      fs.writeFileSync(targetPath, buffer);
    } catch (e) {
      console.warn('Thumbnail download error:', e.message);
    }
  }

  // --- Delete Downloaded Track ---
  deleteDownloadedTrack(trackId) {
    const audioFilePath = path.join(this.downloadsDir, `${trackId}.mp3`);
    const thumbFilePath = path.join(this.downloadsDir, `${trackId}.jpg`);

    if (fs.existsSync(audioFilePath)) {
      try { fs.unlinkSync(audioFilePath); } catch (e) {}
    }
    if (fs.existsSync(thumbFilePath)) {
      try { fs.unlinkSync(thumbFilePath); } catch (e) {}
    }

    const library = this.getDownloadedTracks();
    const updated = library.filter((t) => t.id !== trackId);
    this.writeJson('library.json', updated);
    return true;
  }

  // --- Library & Storage Operations ---
  getDownloadedTracks() {
    const list = this.readJson('library.json') || [];
    // Verify file existence on Mac
    const verified = list.map((item) => {
      const exists = item.localAudioPath && fs.existsSync(item.localAudioPath);
      return {
        ...item,
        isDownloaded: exists,
      };
    });
    return verified;
  }

  getStorageStats() {
    const tracks = this.getDownloadedTracks().filter((t) => t.isDownloaded);
    const totalBytes = tracks.reduce((sum, t) => sum + (t.fileSize || 0), 0);
    const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);
    const totalGB = (totalBytes / (1024 * 1024 * 1024)).toFixed(2);

    return {
      count: tracks.length,
      totalBytes,
      totalFormatted: totalBytes > 1024 * 1024 * 1024 ? `${totalGB} GB` : `${totalMB} MB`,
      downloadPath: this.downloadsDir,
    };
  }

  // --- Liked Songs ---
  getLikedSongs() {
    return this.readJson('liked.json') || [];
  }

  toggleLikeSong(track) {
    const liked = this.getLikedSongs();
    const existsIndex = liked.findIndex((t) => t.id === track.id);
    let isLiked = false;

    if (existsIndex >= 0) {
      liked.splice(existsIndex, 1);
      isLiked = false;
    } else {
      liked.unshift({
        ...track,
        likedAt: new Date().toISOString(),
      });
      isLiked = true;
    }

    this.writeJson('liked.json', liked);
    return { isLiked, likedSongs: liked };
  }

  // --- History (Recently Played) ---
  getHistory() {
    return this.readJson('history.json') || [];
  }

  addToHistory(track) {
    if (!track || !track.id) return this.getHistory();
    let history = this.getHistory();
    history = history.filter((t) => t.id !== track.id);
    history.unshift({
      ...track,
      playedAt: Date.now(),
    });
    if (history.length > 100) {
      history = history.slice(0, 100);
    }
    this.writeJson('history.json', history);
    return history;
  }

  clearHistory() {
    this.writeJson('history.json', []);
    return { success: true };
  }

  // --- Dynamic Live Trending Charts & Feeds ---
  getChartConfigs() {
    return {
      in_top_50: {
        id: 'in_top_50',
        name: 'Top 50 - India',
        title: 'Top 50 - India',
        subtitle: 'Daily official update of the most played tracks in India right now.',
        badge: '#1 IN INDIA',
        badgeColor: 'bg-orange-500/90 text-white',
        cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
        type: 'apple_rss',
        country: 'in',
        limit: 50,
        fallbackQuery: 'Top 50 India Songs 2026',
      },
      in_top_100: {
        id: 'in_top_100',
        name: 'Top 100 - India',
        title: 'Top 100 - India',
        subtitle: 'The full top 100 most played tracks in India right now.',
        badge: 'TOP 100 INDIA',
        badgeColor: 'bg-orange-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
        type: 'apple_rss',
        country: 'in',
        limit: 100,
        fallbackQuery: 'Top 100 India Songs 2026',
      },
      in_hot_hindi: {
        id: 'in_hot_hindi',
        name: 'Hot Hits Hindi',
        title: 'Hot Hits Hindi',
        subtitle: 'Top Bollywood blockbusters, viral melodies & Hindi pop anthems.',
        badge: 'TRENDING HINDI',
        badgeColor: 'bg-rose-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Hot Hits Hindi Bollywood Top Trending Songs 2026',
        limit: 30,
      },
      in_punjabi_fire: {
        id: 'in_punjabi_fire',
        name: 'Punjabi 101 / Punjabi Fire',
        title: 'Punjabi 101 / Punjabi Fire',
        subtitle: 'Karan Aujla, Diljit Dosanjh, AP Dhillon, Sidhu Moosewala & more.',
        badge: 'PUNJABI HITS',
        badgeColor: 'bg-amber-500/90 text-black',
        cover: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Punjabi Top Hits 2026 Karan Aujla Diljit Dosanjh',
        limit: 30,
      },
      in_bollywood_butter: {
        id: 'in_bollywood_butter',
        name: 'Bollywood Butter & Romance',
        title: 'Bollywood Butter & Romance',
        subtitle: 'Soul-stirring romantic hits by Arijit Singh, Pritam & Sachin-Jigar.',
        badge: 'ROMANCE',
        badgeColor: 'bg-pink-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Bollywood Romantic Songs Hits Arijit Singh',
        limit: 30,
      },
      in_indie_discoveries: {
        id: 'in_indie_discoveries',
        name: 'Indie India Discoveries',
        title: 'Indie India Discoveries',
        subtitle: 'Prateek Kuhad, Anuv Jain, Jasleen Royal & independent singer-songwriters.',
        badge: 'INDIE',
        badgeColor: 'bg-teal-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Indie India Best Songs Prateek Kuhad Anuv Jain',
        limit: 30,
      },
      in_south_blockbusters: {
        id: 'in_south_blockbusters',
        name: 'South Cinema Blockbusters',
        title: 'South Cinema Blockbusters',
        subtitle: 'Top Telugu, Tamil & Malayalam chartbusters by Anirudh & DSP.',
        badge: 'SOUTH HITS',
        badgeColor: 'bg-yellow-500/90 text-black',
        cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'South Indian Top Hits Telugu Tamil Anirudh',
        limit: 30,
      },
      world_top_50: {
        id: 'world_top_50',
        name: 'Top 50 - Global',
        title: 'Top 50 - Global',
        subtitle: 'The daily update of the most played tracks worldwide right now.',
        badge: 'GLOBAL #1',
        badgeColor: 'bg-blue-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&auto=format&fit=crop&q=80',
        type: 'apple_rss',
        country: 'us',
        limit: 50,
        fallbackQuery: 'Top 50 Global Hits 2026',
      },
      world_top_100: {
        id: 'world_top_100',
        name: 'Top 100 - Global',
        title: 'Top 100 - Global',
        subtitle: 'The full top 100 most played tracks worldwide right now.',
        badge: 'TOP 100 GLOBAL',
        badgeColor: 'bg-blue-700/90 text-white',
        cover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&auto=format&fit=crop&q=80',
        type: 'apple_rss',
        country: 'us',
        limit: 100,
        fallbackQuery: 'Top 100 Global Hits 2026',
      },
      world_billboard_100: {
        id: 'world_billboard_100',
        name: 'Billboard Hot 100 Hits',
        title: 'Billboard Hot 100 Hits',
        subtitle: 'The definitive ranking of the most popular songs globally.',
        badge: 'HOT 100',
        badgeColor: 'bg-emerald-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=600&auto=format&fit=crop&q=80',
        type: 'apple_rss',
        country: 'us',
        limit: 100,
        fallbackQuery: 'Billboard Hot 100 Songs',
      },
      world_todays_top: {
        id: 'world_todays_top',
        name: "Today's Global Hits",
        title: "Today's Global Hits",
        subtitle: 'The biggest pop sensations, chart toppers & mega hits right now.',
        badge: 'MEGA HITS',
        badgeColor: 'bg-purple-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600&auto=format&fit=crop&q=80',
        type: 'apple_rss',
        country: 'us',
        limit: 50,
        fallbackQuery: 'Todays Top Hits Worldwide',
      },
      world_viral_50: {
        id: 'world_viral_50',
        name: 'Viral 50 - Global',
        title: 'Viral 50 - Global',
        subtitle: 'Trending songs taking over TikTok, Instagram Reels & global feeds.',
        badge: 'VIRAL',
        badgeColor: 'bg-fuchsia-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1526478806334-5fd488fcaabc?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Viral 50 Global Hits Trending TikTok Reels',
        limit: 30,
      },
      world_dance_edm: {
        id: 'world_dance_edm',
        name: 'Global Dance & Electronic',
        title: 'Global Dance & Electronic',
        subtitle: 'Peak-time festival anthems, house, techno & electronic energy.',
        badge: 'EDM / DANCE',
        badgeColor: 'bg-cyan-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1571266028243-3716f02d2d2e?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Top EDM Dance Festival Hits',
        limit: 30,
      },
      world_pop_rising: {
        id: 'world_pop_rising',
        name: 'Pop Rising International',
        title: 'Pop Rising International',
        subtitle: 'Fresh breakthroughs and the next generation of global pop.',
        badge: 'POP RISING',
        badgeColor: 'bg-rose-500/90 text-white',
        cover: 'https://images.unsplash.com/photo-1520523839898-507121c432be?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Pop Rising Global Top Songs',
        limit: 30,
      },
      chart_top_100: {
        id: 'chart_top_100',
        name: 'Top 100 Most Streamed',
        title: 'Top 100 Most Streamed',
        subtitle: 'The 100 biggest songs in history with over 2 Billion streams each.',
        badge: 'TOP 100 ALL-TIME',
        badgeColor: 'bg-amber-400 text-black font-black',
        cover: 'https://images.unsplash.com/photo-1539375665275-f9de415ef9ac?w=600&auto=format&fit=crop&q=80',
        type: 'apple_rss',
        country: 'us',
        limit: 100,
        fallbackQuery: 'Top 100 Most Streamed Songs All Time',
      },
      chart_top_50_trending: {
        id: 'chart_top_50_trending',
        name: 'Top 50 Trending Right Now',
        title: 'Top 50 Trending Right Now',
        subtitle: 'The fastest climbing songs this week gaining millions of streams.',
        badge: 'TOP 50 CLIMBING',
        badgeColor: 'bg-red-500/90 text-white font-black',
        cover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Top 50 Trending Songs Right Now Global',
        limit: 50,
      },
      chart_top_50_hiphop: {
        id: 'chart_top_50_hiphop',
        name: 'Top 50 Hip-Hop & Rap',
        title: 'Top 50 Hip-Hop & Rap',
        subtitle: 'Kendrick Lamar, Drake, Travis Scott, Future, Eminem & heavyweight bars.',
        badge: 'TOP 50 RAP',
        badgeColor: 'bg-stone-700/90 text-white',
        cover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Top 50 Hip Hop Rap Songs',
        limit: 30,
      },
      mood_focus: {
        id: 'mood_focus',
        name: 'Deep Focus & Study',
        title: 'Deep Focus & Study',
        subtitle: 'Gentle lofi beats and ambient tones for concentration.',
        badge: 'FOCUS',
        badgeColor: 'bg-indigo-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Lofi Focus Study Beats Relax',
        limit: 25,
      },
      mood_drive: {
        id: 'mood_drive',
        name: 'Night Drive Vibes',
        title: 'Night Drive Vibes',
        subtitle: 'Hypnotic synthwave, electronic and chill beats for the open road.',
        badge: 'NIGHT DRIVE',
        badgeColor: 'bg-violet-700/90 text-white',
        cover: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Night Drive Synthwave Electronic Chill',
        limit: 25,
      },
      mood_coffee: {
        id: 'mood_coffee',
        name: 'Morning Coffee & Chill',
        title: 'Morning Coffee & Chill',
        subtitle: 'Warm acoustic melodies and soft vocals to kickstart your day.',
        badge: 'CHILL',
        badgeColor: 'bg-amber-700/90 text-white',
        cover: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Morning Coffee Acoustic Chill Folk',
        limit: 25,
      },
      mood_workout: {
        id: 'mood_workout',
        name: 'High Energy Workout',
        title: 'High Energy Workout',
        subtitle: 'Heart-pumping basslines and high-BPM tracks to crush your sets.',
        badge: 'WORKOUT',
        badgeColor: 'bg-red-600/90 text-white',
        cover: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Workout Motivation Music High Energy Gym',
        limit: 25,
      },
      mood_party: {
        id: 'mood_party',
        name: 'Weekend Party Starter',
        title: 'Weekend Party Starter',
        subtitle: 'Floor-filling club bangers guaranteed to turn any room up.',
        badge: 'PARTY',
        badgeColor: 'bg-pink-500/90 text-white',
        cover: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Club Party Starter Dance Hits Weekend',
        limit: 25,
      },
      mood_sleep: {
        id: 'mood_sleep',
        name: 'Peaceful Sleep & Rain',
        title: 'Peaceful Sleep & Rain',
        subtitle: 'Tranquil ambient drones, gentle rain and soft piano to drift away.',
        badge: 'SLEEP',
        badgeColor: 'bg-blue-900/90 text-white',
        cover: 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?w=600&auto=format&fit=crop&q=80',
        type: 'yt_search',
        query: 'Sleep Relaxing Music Rain Piano Ambient',
        limit: 25,
      },
    };
  }

  async getChart(chartId, forceFresh = false) {
    const configs = this.getChartConfigs();
    const config = configs[chartId] || {
      id: chartId,
      name: chartId.replace(/[_-]/g, ' '),
      title: chartId.replace(/[_-]/g, ' '),
      subtitle: 'Dynamic Chart',
      badge: 'LIVE CHART',
      badgeColor: 'bg-emerald-600 text-white',
      cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600',
      type: 'yt_search',
      query: chartId.replace(/[_-]/g, ' '),
      limit: 30,
    };

    const cache = this.readJson('charts_cache.json') || {};
    const now = Date.now();
    const cached = cache[chartId];

    // Detect if cached version has old hardcoded 3:30 durations
    const hasStaleDurations =
      cached &&
      Array.isArray(cached.tracks) &&
      cached.tracks.length > 3 &&
      cached.tracks.slice(0, 5).every((t) => !t.duration || t.duration === 210 || t.durationFormatted === '3:30');

    // Cache valid for 12 hours unless forceFresh or stale durations detected
    if (!forceFresh && !hasStaleDurations && cached && Array.isArray(cached.tracks) && cached.tracks.length > 0) {
      if (now - (cached.timestamp || 0) < 12 * 60 * 60 * 1000) {
        return cached;
      }
    }

    let tracks = [];

    // 1. Apple Music Official Chart Feed (Daily updated ranking with high-res artwork)
    if (config.type === 'apple_rss') {
      try {
        const country = config.country || 'in';
        const limit = config.limit || 50;
        const url = `https://rss.applemarketingtools.com/api/v2/${country}/music/most-played/${limit}/songs.json`;
        const res = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json',
          },
          signal: AbortSignal.timeout(7500),
        });

        if (res.ok) {
          const json = await res.json();
          const items = json?.feed?.results || [];
          if (items.length > 0) {
            // Batch lookup exact track duration & album details via iTunes Lookup API
            const durationMap = new Map();
            const trackIds = items.map((s) => s.id).filter(Boolean);
            if (trackIds.length > 0) {
              const chunkSize = 50;
              const chunks = [];
              for (let i = 0; i < trackIds.length; i += chunkSize) {
                chunks.push(trackIds.slice(i, i + chunkSize));
              }

              await Promise.allSettled(
                chunks.map(async (chunk) => {
                  try {
                    const lookupUrl = `https://itunes.apple.com/lookup?id=${chunk.join(',')}&country=${country}`;
                    const lookupRes = await fetch(lookupUrl, {
                      headers: {
                        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        'Accept': 'application/json',
                      },
                      signal: AbortSignal.timeout(8000),
                    });
                    if (lookupRes.ok) {
                      const lookupData = await lookupRes.json();
                      if (Array.isArray(lookupData?.results)) {
                        for (const r of lookupData.results) {
                          if (r.trackId) {
                            const durSec = r.trackTimeMillis ? Math.round(r.trackTimeMillis / 1000) : null;
                            durationMap.set(String(r.trackId), {
                              duration: durSec,
                              durationFormatted: durSec ? this.formatDuration(durSec) : null,
                              album: r.collectionName || null,
                            });
                          }
                        }
                      }
                    }
                  } catch (err) {
                    console.warn(`iTunes lookup failed for chunk:`, err?.message || err);
                  }
                })
              );
            }

            tracks = items.map((s, idx) => {
              const meta = durationMap.get(String(s.id));
              const durSec = meta?.duration || 210;
              const durFormatted = meta?.durationFormatted || this.formatDuration(durSec) || '3:30';
              const album = meta?.album || s.collectionName || s.name;
              return {
                id: `chart_${config.id}_${idx + 1}_${s.id}`,
                rank: idx + 1,
                title: s.name,
                artist: s.artistName,
                album,
                thumbnail: s.artworkUrl100 ? s.artworkUrl100.replace('100x100bb', '600x600bb') : config.cover,
                duration: durSec,
                durationFormatted: durFormatted,
                query: `${s.artistName} - ${s.name} audio`,
                url: s.url,
                isChart: true,
              };
            });
          }
        }
      } catch (err) {
        console.warn(`Apple RSS fetch for ${chartId} failed, falling back to YouTube Music:`, err.message);
      }
    }

    // 2. Fallback or YouTube Music live search for dynamic genre/mood charts
    if (!tracks || tracks.length === 0) {
      try {
        const query = config.query || config.fallbackQuery || config.name;
        const limit = config.limit || 30;
        const results = await this.searchYTMusic(query, limit);
        if (results && results.length > 0) {
          tracks = results.map((t, idx) => ({
            ...t,
            rank: idx + 1,
            isChart: true,
          }));
        }
      } catch (err) {
        console.warn(`YouTube Music search for ${chartId} failed:`, err.message);
      }
    }

    // If still empty and we have a cached version, return cached even if older than 12h
    if ((!tracks || tracks.length === 0) && cached && cached.tracks?.length > 0) {
      return cached;
    }

    const chart = {
      id: config.id,
      name: config.name,
      title: config.title,
      subtitle: config.subtitle,
      description: config.subtitle,
      badge: config.badge,
      badgeColor: config.badgeColor,
      cover: tracks[0]?.thumbnail || config.cover,
      tracks: tracks || [],
      timestamp: now,
      updatedAt: new Date().toISOString(),
      isDynamicChart: true,
    };

    cache[chartId] = chart;
    this.writeJson('charts_cache.json', cache);
    return chart;
  }

  async getHomeCharts(forceFresh = false) {
    const configs = this.getChartConfigs();
    const cache = this.readJson('charts_cache.json') || {};
    const keyCharts = ['in_top_50', 'world_top_50', 'chart_top_100', 'chart_top_50_trending'];

    // Preload top key charts in parallel if missing or stale
    await Promise.allSettled(
      keyCharts.map((id) => this.getChart(id, forceFresh))
    );

    const updatedCache = this.readJson('charts_cache.json') || {};
    const summaries = {};

    for (const [id, cfg] of Object.entries(configs)) {
      const cached = updatedCache[id];
      const topSong = cached?.tracks?.[0] || null;
      summaries[id] = {
        id: cfg.id,
        title: cfg.title,
        subtitle: topSong
          ? `#1: ${topSong.title} • ${topSong.artist}`
          : cfg.subtitle,
        badge: cfg.badge,
        badgeColor: cfg.badgeColor,
        cover: topSong?.thumbnail || cfg.cover,
        query: cfg.query || cfg.fallbackQuery,
        topTrack: topSong,
        tracksCount: cached?.tracks?.length || 0,
        updatedAt: cached?.updatedAt || null,
        isDynamicChart: true,
      };
    }

    return summaries;
  }

  // --- Playlists ---
  getPlaylists() {
    return this.readJson('playlists.json') || [];
  }

  createPlaylist(name, description = '', cover = null) {
    const playlists = this.getPlaylists();
    const newPlaylist = {
      id: 'pl_' + Date.now(),
      name: name.trim() || 'New Playlist',
      description: description.trim(),
      cover: cover || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
      createdAt: new Date().toISOString(),
      tracks: [],
    };
    playlists.push(newPlaylist);
    this.writeJson('playlists.json', playlists);
    return newPlaylist;
  }

  deletePlaylist(playlistId) {
    const playlists = this.getPlaylists();
    const filtered = playlists.filter((p) => p.id !== playlistId);
    this.writeJson('playlists.json', filtered);
    return filtered;
  }

  addTrackToPlaylist(playlistId, track) {
    const playlists = this.getPlaylists();
    const playlist = playlists.find((p) => p.id === playlistId);
    if (!playlist) return false;

    if (!playlist.tracks) playlist.tracks = [];
    if (!playlist.tracks.some((t) => t.id === track.id)) {
      playlist.tracks.push({
        ...track,
        addedAt: new Date().toISOString(),
      });
      this.writeJson('playlists.json', playlists);
    }
    return playlist;
  }

  removeTrackFromPlaylist(playlistId, trackId) {
    const playlists = this.getPlaylists();
    const playlist = playlists.find((p) => p.id === playlistId);
    if (!playlist) return false;

    playlist.tracks = (playlist.tracks || []).filter((t) => t.id !== trackId);
    this.writeJson('playlists.json', playlists);
    return playlist;
  }

  // --- Import Playlist from Different Platforms & Sources ---
  async getInnertube() {
    if (!this.innertube) {
      try {
        const { Innertube } = require('youtubei.js');
        this.innertube = await Innertube.create();
      } catch (err) {
        console.warn('Failed to initialize Innertube client:', err?.message || err);
        return null;
      }
    }
    return this.innertube;
  }

  async parseSpotifyPlaylist(url) {
    const match = url.match(/(playlist|album|track)[\/:]([a-zA-Z0-9]+)/);
    if (!match) throw new Error('Invalid Spotify URL');
    const entityType = match[1];
    const entityId = match[2];

    const embedUrl = `https://open.spotify.com/embed/${entityType}/${entityId}`;
    const res = await fetch(embedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (!res.ok) throw new Error(`Spotify embed request returned status ${res.status}`);
    const html = await res.text();
    const dataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/);
    if (!dataMatch) throw new Error('Could not parse Spotify data from embed page');

    const json = JSON.parse(dataMatch[1]);
    const entity = json.props?.pageProps?.state?.data?.entity;
    if (!entity) throw new Error('Spotify playlist data entity not found');

    const title = entity.name || entity.title || 'Spotify Playlist';
    const description = entity.description || entity.subtitle || '';
    const images = entity.visualIdentity?.image || entity.coverArt?.sources || [];
    const cover = images[images.length - 1]?.url || images[0]?.url || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80';

    const trackList = entity.trackList || [];
    const tracks = trackList.map((t, i) => {
      const rawTitle = t.title || '';
      const rawArtist = t.subtitle || (Array.isArray(t.artists) ? t.artists.map((a) => a.name).join(', ') : 'Artist');
      const { cleanTitle, cleanArtist } = this.cleanSongMetadata(rawTitle, rawArtist);
      const durSec = Math.round((t.duration || 210000) / 1000);
      const m = Math.floor(durSec / 60);
      const s = durSec % 60;

      return {
        id: `sp_${t.uri ? t.uri.replace(/[^a-zA-Z0-9]/g, '_') : Date.now() + '_' + i}`,
        title: cleanTitle || rawTitle || 'Untitled',
        artist: cleanArtist || rawArtist || 'Artist',
        album: entity.name || 'Spotify',
        duration: durSec,
        durationFormatted: `${m}:${s < 10 ? '0' : ''}${s}`,
        thumbnail: cover,
        query: `${cleanArtist || rawArtist} - ${cleanTitle || rawTitle} audio`.trim(),
      };
    }).filter((t) => t.title);

    return {
      title,
      description,
      cover,
      source: 'spotify',
      tracks,
    };
  }

  async parseYouTubePlaylist(url, plId) {
    let title = '';
    let description = '';
    let cover = '';
    let tracks = [];

    // 1. Try Innertube
    try {
      const yt = await this.getInnertube();
      if (yt) {
        let pl = null;
        try {
          pl = await yt.getPlaylist(plId);
        } catch (e) {
          pl = await yt.music.getPlaylist(plId);
        }

        if (pl) {
          title = pl.info?.title || pl.header?.title?.text || '';
          description = pl.info?.description || pl.header?.description?.text || '';
          const thumbs = pl.info?.thumbnails || pl.header?.thumbnails || [];
          cover = thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '';
          const videos = pl.videos || pl.items || [];

          tracks = videos.map((v, i) => {
            const videoId = v.content_id || v.id || v.video_id;
            const rawTitle = v.metadata?.title?.text || v.title?.text || v.title || '';
            const rawArtist = v.metadata?.metadata?.metadata_rows?.[0]?.metadata_parts?.[0]?.text?.text 
              || v.author?.name 
              || (Array.isArray(v.artists) ? v.artists.map((a) => a.name).join(', ') : '')
              || (Array.isArray(v.authors) ? v.authors.map((a) => a.name).join(', ') : '')
              || 'Artist';
            const { cleanTitle, cleanArtist } = this.cleanSongMetadata(rawTitle, rawArtist);
            const durationSec = v.duration?.seconds || (typeof v.duration === 'number' ? v.duration : 210);
            const m = Math.floor(durationSec / 60);
            const s = durationSec % 60;
            const thumb = v.content_image?.image?.[0]?.url 
              || v.thumbnails?.[0]?.url 
              || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : cover);

            return {
              id: videoId || `yt_track_${i}_${Date.now()}`,
              videoId: videoId || null,
              title: cleanTitle || rawTitle || 'Untitled Track',
              artist: cleanArtist || rawArtist || 'Unknown Artist',
              album: title || 'YouTube',
              duration: durationSec,
              durationFormatted: `${m}:${s < 10 ? '0' : ''}${s}`,
              thumbnail: thumb,
              query: `${cleanArtist || rawArtist} - ${cleanTitle || rawTitle} audio`.trim(),
            };
          }).filter((t) => t.title && t.title !== 'Private video' && t.title !== 'Deleted video');
        }
      }
    } catch (e) {
      console.warn('Innertube playlist fetch error, falling back to yt-dlp:', e?.message || e);
    }

    // 2. Fallback to yt-dlp if Innertube returned no tracks
    if (!tracks || tracks.length === 0) {
      try {
        const ytdlpData = await this.parseWithYtDlp(url || `https://www.youtube.com/playlist?list=${plId}`);
        if (ytdlpData && ytdlpData.tracks && ytdlpData.tracks.length > 0) {
          return { ...ytdlpData, source: 'youtube' };
        }
      } catch (err) {
        console.warn('yt-dlp YouTube fallback failed:', err?.message || err);
      }
    }

    return {
      title: title || 'YouTube Playlist',
      description,
      cover,
      source: 'youtube',
      tracks,
    };
  }

  async parseAppleMusic(url) {
    const albumMatch = url.match(/\/album\/(?:[^\/]+\/)?(\d+)/) || url.match(/\/(\d{7,})/);
    if (albumMatch) {
      const albumId = albumMatch[1];
      const itunesRes = await fetch(`https://itunes.apple.com/lookup?id=${albumId}&entity=song`);
      if (itunesRes.ok) {
        const data = await itunesRes.json();
        const collection = data.results?.find((r) => r.wrapperType === 'collection') || data.results?.[0];
        const songs = data.results?.filter((r) => r.wrapperType === 'track') || [];

        const title = collection?.collectionName || 'Apple Music Album';
        const artist = collection?.artistName || 'Apple Music';
        const cover = collection?.artworkUrl100 ? collection.artworkUrl100.replace('100x100bb', '600x600bb') : '';

        const tracks = songs.map((s, idx) => {
          const { cleanTitle, cleanArtist } = this.cleanSongMetadata(s.trackName, s.artistName);
          const durSec = Math.round((s.trackTimeMillis || 210000) / 1000);
          const m = Math.floor(durSec / 60);
          const sec = durSec % 60;
          return {
            id: `am_${s.trackId || Date.now() + '_' + idx}`,
            title: cleanTitle || s.trackName || 'Untitled',
            artist: cleanArtist || s.artistName || artist,
            album: title,
            duration: durSec,
            durationFormatted: `${m}:${sec < 10 ? '0' : ''}${sec}`,
            thumbnail: s.artworkUrl100 ? s.artworkUrl100.replace('100x100bb', '300x300bb') : cover,
            query: `${cleanArtist || s.artistName} - ${cleanTitle || s.trackName} audio`.trim(),
          };
        });

        return {
          title,
          description: `Album by ${artist}`,
          cover,
          source: 'apple',
          tracks,
        };
      }
    }

    // If it's a playlist or general page, try yt-dlp
    return await this.parseWithYtDlp(url);
  }

  async parseWithYtDlp(url) {
    return new Promise((resolve, reject) => {
      const child = spawn(
        'yt-dlp',
        [
          url,
          '--flat-playlist',
          '--dump-single-json',
          '--playlist-end', '200',
          '--no-warnings',
          '--no-check-certificates',
          '--socket-timeout', '12',
        ],
        { env: { ...process.env, PATH: this.envPaths } }
      );

      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => { stdout += d; });
      child.stderr.on('data', (d) => { stderr += d; });

      child.on('close', (code) => {
        if (code === 0 && stdout) {
          try {
            const data = JSON.parse(stdout);
            const title = data.title || 'Imported Playlist';
            const description = data.description || '';
            const thumbs = data.thumbnails || [];
            const cover = thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || null;
            const entries = data.entries || [];

            const tracks = entries.map((e, idx) => {
              const videoId = e.id || null;
              const rawTitle = e.title || '';
              const rawArtist = e.uploader || e.channel || e.creator || 'Artist';
              const { cleanTitle, cleanArtist } = this.cleanSongMetadata(rawTitle, rawArtist);
              const durSec = typeof e.duration === 'number' ? Math.round(e.duration) : 210;
              const m = Math.floor(durSec / 60);
              const s = durSec % 60;
              const thumb = e.thumbnails?.[0]?.url || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : cover);

              return {
                id: videoId || `imp_track_${Date.now()}_${idx}`,
                videoId,
                title: cleanTitle || rawTitle || 'Untitled',
                artist: cleanArtist || rawArtist || 'Artist',
                album: title,
                duration: durSec,
                durationFormatted: `${m}:${s < 10 ? '0' : ''}${s}`,
                thumbnail: thumb,
                query: `${cleanArtist || rawArtist} - ${cleanTitle || rawTitle} audio`.trim(),
              };
            }).filter((t) => t.title && t.title !== '[Deleted video]' && t.title !== '[Private video]');

            resolve({
              title,
              description,
              cover,
              source: 'external',
              tracks,
            });
          } catch (err) {
            reject(new Error('Failed to parse playlist JSON: ' + err.message));
          }
        } else {
          reject(new Error(stderr || `yt-dlp exited with code ${code}`));
        }
      });

      child.on('error', (err) => {
        reject(new Error('Failed to run yt-dlp: ' + err.message));
      });
    });
  }

  async parsePlaylistFromUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') {
      throw new Error('Please enter a valid playlist URL');
    }
    const url = rawUrl.trim();

    // 1. Spotify
    if (url.includes('spotify.com') || url.startsWith('spotify:')) {
      return await this.parseSpotifyPlaylist(url);
    }

    // 2. YouTube & YouTube Music
    if (url.includes('youtube.com') || url.includes('youtu.be') || /^[a-zA-Z0-9_-]{12,}$/.test(url)) {
      const listMatch = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
      const plId = listMatch ? listMatch[1] : (/^[a-zA-Z0-9_-]{12,}$/.test(url) ? url : null);
      if (plId) {
        return await this.parseYouTubePlaylist(url, plId);
      }
      return await this.parseWithYtDlp(url);
    }

    // 3. Apple Music
    if (url.includes('music.apple.com') || url.includes('itunes.apple.com')) {
      return await this.parseAppleMusic(url);
    }

    // 4. Any other URL (SoundCloud, Bandcamp, Mixcloud, etc.)
    return await this.parseWithYtDlp(url);
  }

  saveImportedPlaylist({ name, description = '', cover = null, tracks = [], source = 'imported' }) {
    const playlists = this.getPlaylists();
    const cleanName = (name || '').trim() || 'Imported Playlist';
    const finalCover = cover || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80';

    const formattedTracks = (tracks || []).map((t, idx) => {
      const { cleanTitle: title, cleanArtist: artist } = this.cleanSongMetadata(t.title, t.artist);
      const durSec = t.duration || 210;
      const m = Math.floor(durSec / 60);
      const s = durSec % 60;
      return {
        id: t.id || `imp_${Date.now()}_${idx}`,
        title: title || t.title || 'Untitled',
        artist: artist || t.artist || 'Unknown Artist',
        album: t.album || cleanName,
        duration: durSec,
        durationFormatted: t.durationFormatted || `${m}:${s < 10 ? '0' : ''}${s}`,
        thumbnail: t.thumbnail || finalCover,
        query: t.query || `${artist || t.artist || ''} - ${title || t.title || ''} audio`.trim(),
        videoId: t.videoId || null,
        addedAt: new Date().toISOString(),
      };
    });

    const newPlaylist = {
      id: 'pl_imp_' + Date.now(),
      name: cleanName,
      description: (description || '').trim() || (source ? `Imported from ${source}` : ''),
      cover: finalCover,
      createdAt: new Date().toISOString(),
      source: source || 'imported',
      tracks: formattedTracks,
    };

    playlists.push(newPlaylist);
    this.writeJson('playlists.json', playlists);
    return newPlaylist;
  }

  cleanSongMetadata(rawTitle, rawArtist) {
    let title = (rawTitle || '').trim();
    let artist = (rawArtist || '').trim();

    // Strip hashtags
    title = title.replace(/#\w+/g, '');
    artist = artist.replace(/#\w+/g, '');

    // Strip emojis
    const emojiRegex = /[\u{1F300}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F680}-\u{1F6FF}]/gu;
    title = title.replace(emojiRegex, '');
    artist = artist.replace(emojiRegex, '');

    // Strip square brackets [ ... ]
    title = title.replace(/\[.*?\]/g, '');

    // Strip parentheses containing unwanted metadata/buzzwords
    title = title.replace(/\(.*?(?:official|video|audio|lyric|prod|slowed|reverb|lofi|remix|edit|version|status|tiktok|instagram|reel|4k|hd|feat|ft\.).*?\)/gi, '');

    // Strip common buzzwords & promotional phrases
    title = title.replace(/\b(official\s*(music)?\s*(video|audio)|full\s*(audio\s*|video\s*)?song|slowed\s*(\+|\&|and)?\s*reverb|lofi\s*(edit|remix)?|aesthetic\s*lofi|trending|instagram|reels|shorts|punjabi\s*song\s*\d{0,4}|haryanvi\s*song\s*\d{0,4}|hindi\s*song\s*\d{0,4}|bhojpuri\s*song\s*\d{0,4}|new\s*song\s*\d{0,4}|video\s*song|audio\s*song)\b/gi, '');

    const labelRegex = /t-series|speed records|sony music|zee music|white hill|yrf|saregama|tips|coke studio|times music|desi music factory|mass appeal|universal|eros|geetha|divo|lahari|aditya|think music|desi melodies|sagahits|jass records|geet mp3|nav haryanvi|single track|vevo|topic|records|music|official/i;

    const parts = title.split(/[|•\/]/).map((p) => p.trim()).filter(Boolean);
    let cleanTitle = parts[0] || title;

    // Check if cleanTitle contains "Artist - Title" or "Title - Artist"
    if (cleanTitle.includes(' - ') || cleanTitle.includes(' – ') || cleanTitle.includes(' — ')) {
      const subParts = cleanTitle.split(/\s*[-–—]\s*/);
      if (subParts.length === 2) {
        if (artist && subParts[0].toLowerCase().includes(artist.toLowerCase())) {
          cleanTitle = subParts[1];
        } else if (artist && subParts[1].toLowerCase().includes(artist.toLowerCase())) {
          cleanTitle = subParts[0];
        } else if (labelRegex.test(artist)) {
          cleanTitle = subParts[0];
          artist = subParts[1];
        }
      }
    }

    // Clean trailing/leading dashes, whitespace, and the word 'song'
    cleanTitle = cleanTitle.replace(/\bsong\b/gi, '').replace(/[\s\-_–—]+$/, '').replace(/^[\s\-_–—]+/, '').trim();

    let cleanArtist = artist.replace(/@\w+/g, '').trim();
    if (!cleanArtist || cleanArtist.startsWith('@') || labelRegex.test(cleanArtist)) {
      for (let i = 1; i < parts.length; i++) {
        const p = parts[i].trim();
        if (p.split(/\s+/).length <= 4 && !labelRegex.test(p) && !/edit|reverb|slowed|film|movie|teaser|trailer|song/i.test(p)) {
          cleanArtist = p;
          break;
        }
      }
    }

    return { cleanTitle: cleanTitle || title, cleanArtist: cleanArtist || artist };
  }

  findLocalAudioFile(trackId, title, artist) {
    try {
      if (trackId) {
        const directPath = path.join(this.downloadsDir, `${trackId}.mp3`);
        if (fs.existsSync(directPath)) return directPath;
      }
      const library = this.getDownloadedTracks() || [];
      const cleanT = (title || '').trim().toLowerCase();
      for (const track of library) {
        if (track.localAudioPath && fs.existsSync(track.localAudioPath)) {
          if (trackId && track.id === trackId) return track.localAudioPath;
          if (cleanT && track.title && (track.title.toLowerCase().includes(cleanT) || cleanT.includes(track.title.toLowerCase()))) {
            return track.localAudioPath;
          }
        }
      }
    } catch (e) {
      console.warn('Error finding local audio file:', e.message);
    }
    return null;
  }

  async getTrackAudioBuffer(trackId, title, artist) {
    // 1. Check local audio file on disk
    const localAudioPath = this.findLocalAudioFile(trackId, title, artist);
    if (localAudioPath && fs.existsSync(localAudioPath)) {
      try {
        const stats = fs.statSync(localAudioPath);
        const bytesToRead = Math.min(stats.size, 3 * 1024 * 1024);
        const buf = Buffer.alloc(bytesToRead);
        const fd = fs.openSync(localAudioPath, 'r');
        fs.readSync(fd, buf, 0, bytesToRead, 0);
        fs.closeSync(fd);
        return { buffer: buf, mimeType: 'audio/mp3', source: 'local' };
      } catch (e) {
        console.warn('Error reading local audio file:', e.message);
      }
    }

    // 2. Fetch partial chunk from online stream URL
    try {
      const streamInfo = await this.getStreamUrl(trackId, false, `${title} ${artist}`);
      if (streamInfo && streamInfo.url) {
        if (streamInfo.url.startsWith('opentrack-media://')) {
          const filePath = streamInfo.url.replace('opentrack-media://', '');
          if (fs.existsSync(filePath)) {
            const stats = fs.statSync(filePath);
            const bytesToRead = Math.min(stats.size, 3 * 1024 * 1024);
            const buf = Buffer.alloc(bytesToRead);
            const fd = fs.openSync(filePath, 'r');
            fs.readSync(fd, buf, 0, bytesToRead, 0);
            fs.closeSync(fd);
            return { buffer: buf, mimeType: 'audio/mp3', source: 'local' };
          }
        } else if (streamInfo.url.startsWith('http://') || streamInfo.url.startsWith('https://')) {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 7000);
          const res = await fetch(streamInfo.url, {
            headers: { Range: 'bytes=0-2097152' },
            signal: controller.signal,
          });
          clearTimeout(timeout);
          if (res.ok || res.status === 206) {
            const ab = await res.arrayBuffer();
            const buf = Buffer.from(ab);
            if (buf.length > 50000) {
              return { buffer: buf, mimeType: 'audio/mp4', source: 'stream' };
            }
          }
        }
      }
    } catch (streamErr) {
      console.warn('Could not fetch audio chunk from stream URL:', streamErr.message);
    }
    return null;
  }

  // --- Lyrics Integration (LRCLIB + Google Gemini AI Fallback) ---
  async generateAILyrics(title, artist, duration = 210, explicitApiKey = null, trackId = null) {
    const settings = this.readJson('settings.json') || {};
    const apiKey = explicitApiKey || settings.geminiApiKey || process.env.GEMINI_API_KEY;

    if (!apiKey || !apiKey.trim()) {
      throw new Error('NO_API_KEY');
    }

    const { cleanTitle, cleanArtist } = this.cleanSongMetadata(title, artist);
    const durSeconds = Math.max(30, parseInt(duration, 10) || 210);
    const mins = Math.floor(durSeconds / 60);
    const secs = String(durSeconds % 60).padStart(2, '0');

    // 1. Audio-based transcription: fetch audio from local file OR online stream chunk
    const audioData = await this.getTrackAudioBuffer(trackId, title, artist);
    let requestBody = null;
    let transcriptionSource = 'gemini-text';

    if (audioData && audioData.buffer && audioData.buffer.length > 0) {
      try {
        const base64Audio = audioData.buffer.toString('base64');
        const audioPrompt = `You are an expert audio transcriptionist.
Listen to this audio track and accurately transcribe all sung vocals line-by-line into synchronized LRC format [mm:ss.xx].

RULES:
1. If the vocals are in Hindi, Punjabi, Bhojpuri, Haryanvi, Urdu, Spanish, or any other non-English language, transcribe in clear Romanized English alphabet (Hinglish/English characters) so listeners can sing along.
2. Transcribe ONLY the authentic words actually sung in the audio. DO NOT invent, fabricate, or hallucinate lyrics.
3. If this track is purely instrumental with no singing, output: [00:00.00] ♪ Instrumental ♪
4. Return ONLY raw LRC lines without markdown code blocks.`;

        requestBody = {
          contents: [
            {
              parts: [
                { inlineData: { mimeType: audioData.mimeType || 'audio/mp4', data: base64Audio } },
                { text: audioPrompt },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 2048,
          },
        };
        transcriptionSource = `gemini-audio-${audioData.source}`;
      } catch (audioErr) {
        console.warn('Could not prepare audio for transcription:', audioErr.message);
      }
    }

    // 2. Strict text-based prompt fallback if audio is not locally or stream available
    if (!requestBody) {
      const textPrompt = `You are an expert music lyrics database.
Provide the authentic, verified lyrics for:
Song: "${cleanTitle || title}"
Artist: "${cleanArtist || artist}"
Duration: ${durSeconds} seconds (${mins}:${secs})

STRICT ZERO-HALLUCINATION RULES:
1. Provide the REAL, authentic lyrics as originally sung/written. Synchronize lines with LRC timestamps [mm:ss.xx] across the song duration.
2. If in Hindi, Punjabi, Urdu, Spanish, or foreign languages, use Romanized English alphabet (Hinglish/English characters).
3. If this track is purely instrumental or has no vocals, output: [00:00.00] ♪ Instrumental ♪
4. STRICT ZERO-HALLUCINATION POLICY: ABSOLUTELY NEVER INVENT, FABRICATE, OR MAKE UP FAKE LYRICS. If you do not know the authentic, real lyrics to this exact song, respond with ONLY: UNKNOWN
5. Return ONLY raw LRC lines without markdown code blocks.`;

      requestBody = {
        contents: [
          {
            parts: [{ text: textPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2048,
        },
      };
      transcriptionSource = 'gemini-text';
    }

    const userPrefModel = settings.preferredModel && !settings.preferredModel.includes('3.') ? settings.preferredModel : null;
    const baseModels = [
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.8-flash',
      'gemini-3.5-flash',
      'gemini-2.5-flash',
    ];
    const models = userPrefModel ? [userPrefModel, ...baseModels.filter((m) => m !== userPrefModel)] : baseModels;
    let lastError = null;

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody),
          }
        );

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          const errMsg = errData?.error?.message || `Gemini API error (HTTP ${response.status})`;
          if (response.status === 400 && errMsg.toLowerCase().includes('api key')) {
            throw new Error('Invalid Gemini API Key. Please verify your key in Settings.');
          }
          lastError = new Error(errMsg);
          continue;
        }

        const data = await response.json();
        let rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!rawText.trim()) {
          throw new Error('Gemini returned an empty lyrics response.');
        }

        // Clean up markdown fences
        rawText = rawText.replace(/^```[a-z0-9_-]*\r?\n?/i, '').replace(/```\s*$/i, '').trim();

        if (rawText === 'UNKNOWN' || rawText.startsWith('UNKNOWN')) {
          throw new Error('Authentic lyrics not found for this song.');
        }

        const isInstrumental = rawText.includes('♪ Instrumental ♪') || rawText.toLowerCase().includes('instrumental');
        const hasTimestamps = /\[\d{2}:\d{2}/.test(rawText);

        const plainLyrics = rawText
          .replace(/\[\d{2}:\d{2}(\.\d{2,3})?\]/g, '')
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .join('\n');

        return {
          plainLyrics: plainLyrics || rawText,
          syncedLyrics: hasTimestamps ? rawText : null,
          instrumental: isInstrumental,
          isAiGenerated: true,
          source: `${transcriptionSource}-${model}`,
          model,
        };
      } catch (err) {
        lastError = err;
        if (err.message.includes('Invalid Gemini API Key')) {
          throw err;
        }
      }
    }

    throw lastError || new Error('Could not generate lyrics using Gemini.');
  }

  async getLyrics(...args) {
    let trackId = null;
    let title = '';
    let artist = '';
    let duration = 210;
    let forceAI = false;

    if (typeof args[0] === 'object' && args[0] !== null) {
      trackId = args[0].id || null;
      title = args[0].title || '';
      artist = args[0].artist || '';
      duration = args[0].duration || (typeof args[1] === 'number' ? args[1] : 210);
      forceAI = typeof args[1] === 'boolean' ? args[1] : Boolean(args[2]);
    } else if (typeof args[0] === 'string' && typeof args[1] === 'string' && typeof args[2] === 'string') {
      trackId = args[0];
      title = args[1];
      artist = args[2];
      duration = typeof args[3] === 'number' ? args[3] : 210;
      forceAI = typeof args[3] === 'boolean' ? args[3] : Boolean(args[4]);
    } else if (typeof args[0] === 'string' && typeof args[1] === 'string') {
      title = args[0];
      artist = args[1];
      duration = typeof args[2] === 'number' ? args[2] : 210;
      forceAI = typeof args[2] === 'boolean' ? args[2] : Boolean(args[3]);
    } else if (typeof args[0] === 'string') {
      title = args[0];
    }

    if (!title) return { plainLyrics: 'No song selected.', syncedLyrics: null };

    const { cleanTitle, cleanArtist } = this.cleanSongMetadata(title, artist);
    const rawKey = `${(title || '').trim().toLowerCase()}:::${(artist || '').trim().toLowerCase()}`;
    const cleanKey = `${cleanTitle.toLowerCase()}:::${cleanArtist.toLowerCase()}`;
    const cache = this.readJson('lyrics_cache.json') || {};

    // 1. If not forcing new AI generation and cached, return immediately
    if (!forceAI) {
      const cached = cache[cleanKey] || cache[rawKey];
      if (cached && (cached.syncedLyrics || cached.plainLyrics)) {
        return cached;
      }
    }

    let result = null;

    // 2. Try LRCLIB first (unless forceAI is requested)
    if (!forceAI) {
      try {
        const encTitle = encodeURIComponent(cleanTitle);
        const encArtist = encodeURIComponent(cleanArtist);

        const url = `https://lrclib.net/api/get?track_name=${encTitle}&artist_name=${encArtist}`;
        const response = await fetch(url, { headers: { 'User-Agent': 'OpenTrack-Mac/2.0' } });

        if (response.ok) {
          const data = await response.json();
          if (data && (data.syncedLyrics || data.plainLyrics)) {
            result = {
              plainLyrics: data.plainLyrics || null,
              syncedLyrics: data.syncedLyrics || null,
              instrumental: data.instrumental || false,
              isAiGenerated: false,
              source: 'lrclib',
            };
          }
        }

        // Try search endpoint if exact match wasn't found
        if (!result) {
          const searchUrl = `https://lrclib.net/api/search?q=${encTitle}+${encArtist}`;
          const searchRes = await fetch(searchUrl, { headers: { 'User-Agent': 'OpenTrack-Mac/2.0' } });
          if (searchRes.ok) {
            const searchData = await searchRes.json();
            if (searchData && searchData.length > 0 && (searchData[0].syncedLyrics || searchData[0].plainLyrics)) {
              result = {
                plainLyrics: searchData[0].plainLyrics || null,
                syncedLyrics: searchData[0].syncedLyrics || null,
                instrumental: searchData[0].instrumental || false,
                isAiGenerated: false,
                source: 'lrclib',
              };
            }
          }
        }
      } catch (e) {
        console.warn('LRCLIB fetch failed:', e.message);
      }
    }

    // If LRCLIB found lyrics, cache and return
    if (result && (result.syncedLyrics || result.plainLyrics)) {
      cache[cleanKey] = result;
      cache[rawKey] = result;
      this.writeJson('lyrics_cache.json', cache);
      return result;
    }

    // 3. Fallback to Gemini AI if auto-enabled and API key is present, OR if forceAI
    const settings = this.readJson('settings.json') || {};
    const apiKey = settings.geminiApiKey || process.env.GEMINI_API_KEY;

    if (forceAI || (settings.autoAILyrics && apiKey)) {
      if (apiKey) {
        try {
          const aiResult = await this.generateAILyrics(title, artist, duration, apiKey, trackId);
          if (aiResult && (aiResult.syncedLyrics || aiResult.plainLyrics)) {
            cache[cleanKey] = aiResult;
            cache[rawKey] = aiResult;
            this.writeJson('lyrics_cache.json', cache);
            return aiResult;
          }
        } catch (aiErr) {
          console.warn('AI lyrics generation failed in getLyrics:', aiErr.message);
          return {
            plainLyrics: null,
            syncedLyrics: null,
            error: aiErr.message,
            hasApiKey: true,
          };
        }
      } else if (forceAI) {
        return {
          plainLyrics: null,
          syncedLyrics: null,
          error: 'NO_API_KEY',
          hasApiKey: false,
        };
      }
    }

    return {
      plainLyrics: null,
      syncedLyrics: null,
      isAiGenerated: false,
      hasApiKey: Boolean(apiKey),
    };
  }

  // --- Voice Search Transcription ---
  async transcribeVoiceQuery(audioInput, explicitApiKey = null) {
    let buf;
    if (typeof audioInput === 'string' && audioInput.startsWith('data:')) {
      const commaIdx = audioInput.indexOf(',');
      buf = Buffer.from(audioInput.slice(commaIdx + 1), 'base64');
    } else if (typeof audioInput === 'string' && /^[A-Za-z0-9+/=]+$/.test(audioInput.slice(0, 100))) {
      buf = Buffer.from(audioInput, 'base64');
    } else if (Buffer.isBuffer(audioInput)) {
      buf = audioInput;
    } else if (audioInput instanceof ArrayBuffer || audioInput?.buffer instanceof ArrayBuffer) {
      buf = Buffer.from(audioInput);
    } else if (typeof audioInput === 'object' && audioInput?.data) {
      buf = Buffer.from(audioInput.data);
    } else if (typeof audioInput === 'string' && fs.existsSync(audioInput)) {
      buf = fs.readFileSync(audioInput);
    } else {
      throw new Error('Invalid audio data provided for voice transcription.');
    }

    if (!buf || buf.length < 100) {
      return { success: false, text: '', error: 'Audio recording was too short or empty.' };
    }

    const settings = this.readJson('settings.json') || {};
    const apiKey = explicitApiKey || settings.geminiApiKey || process.env.GEMINI_API_KEY;

    if (!apiKey || !apiKey.trim()) {
      return { success: false, text: '', error: 'NO_API_KEY' };
    }

    // Convert audio to standard WAV if not already WAV
    let wavBuf = buf;
    const isWav = buf.slice(0, 4).toString() === 'RIFF';
    if (!isWav) {
      try {
        const proc = spawnSync('ffmpeg', [
          '-i', 'pipe:0',
          '-ar', '16000',
          '-ac', '1',
          '-f', 'wav',
          'pipe:1',
        ], {
          input: buf,
          env: { ...process.env, PATH: this.envPaths },
        });
        if (proc.stdout && proc.stdout.length > 44) {
          wavBuf = proc.stdout;
        }
      } catch (convErr) {
        console.warn('Voice query ffmpeg conversion note:', convErr?.message || convErr);
      }
    }

    const base64Audio = wavBuf.toString('base64');
    const prompt = 'You are a speech-to-text transcriber for a music search engine. Transcribe the spoken search query (such as song names, artists, lyrics, or genres). If the audio is silent, unintelligible noise, or does not contain spoken search words, reply with EMPTY. Return ONLY the plain text of the query, nothing else.';

    const requestBody = {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: 'audio/wav',
                data: base64Audio,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 60,
      },
    };

    const models = [
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.8-flash',
      'gemini-3.5-flash',
    ];

    let lastError = null;

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody),
            signal: AbortSignal.timeout(8000),
          }
        );

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          const errMsg = errData?.error?.message || `HTTP ${response.status}`;
          lastError = new Error(errMsg);
          continue;
        }

        const data = await response.json();
        let rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        rawText = rawText.trim().replace(/^["'`]|["'`]$/g, '').replace(/[.!]$/, '').trim();

        if (!rawText || rawText.toUpperCase() === 'EMPTY' || /^(um|uh|ah|hmm)[.]?$/i.test(rawText)) {
          return { success: true, text: '' };
        }

        return { success: true, text: rawText };
      } catch (err) {
        lastError = err;
      }
    }

    return { success: false, text: '', error: lastError?.message || 'Failed to transcribe voice audio' };
  }

  // Curated initial playlists for OpenTrack Home experience
  // --- Audio Recognition (Shazam / Song Identification) ---
  async recognizeAudio(audioInput) {
    const { MusicRecognizer } = require('music-recognizer');
    const recognizer = new MusicRecognizer();

    let buf;
    if (typeof audioInput === 'string') {
      buf = fs.readFileSync(audioInput);
    } else if (Buffer.isBuffer(audioInput)) {
      buf = audioInput;
    } else if (audioInput instanceof ArrayBuffer || audioInput?.buffer instanceof ArrayBuffer) {
      buf = Buffer.from(audioInput);
    } else if (audioInput?.data) {
      buf = Buffer.from(audioInput.data);
    } else {
      throw new Error('Invalid audio data provided for recognition.');
    }

    let pcm16 = null;

    // 1. Direct WAV recognition check
    if (buf.length > 44 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') {
      try {
        const res = await recognizer.recognize(buf);
        if (res && res.status === 'success' && res.track) {
          return await this.enrichRecognizedTrack(res.track);
        }
      } catch (err) {
        console.warn('Direct WAV recognition failed, trying ffmpeg decode:', err?.message || err);
      }
    }

    // 2. Decode any audio format (MP3, WebM, AAC, FLAC, OGG, WAV) using ffmpeg to 16kHz mono 16-bit PCM
    try {
      const proc = spawnSync('ffmpeg', [
        '-i', 'pipe:0',
        '-t', '10',
        '-ar', '16000',
        '-ac', '1',
        '-f', 's16le',
        'pipe:1',
      ], {
        input: buf,
        env: { ...process.env, PATH: this.envPaths },
      });

      if (proc.stdout && proc.stdout.length > 0) {
        pcm16 = new Int16Array(proc.stdout.buffer, proc.stdout.byteOffset, proc.stdout.byteLength / 2);
      }
    } catch (e) {
      console.warn('FFmpeg decoding failed:', e?.message || e);
    }

    // 3. Recognize with PCM or fallback to raw buffer
    if (!pcm16 || pcm16.length === 0) {
      try {
        const directRes = await recognizer.recognize(buf);
        if (directRes && directRes.status === 'success' && directRes.track) {
          return await this.enrichRecognizedTrack(directRes.track);
        }
      } catch (e) {}

      return {
        success: false,
        message: 'No song match found. Please make sure the audio is clear and try again.',
      };
    }

    try {
      const result = await recognizer.recognize(pcm16, { enrichLinks: true });
      if (result && result.status === 'success' && result.track) {
        return await this.enrichRecognizedTrack(result.track);
      }
    } catch (err) {
      console.error('Recognition error:', err);
    }

    return {
      success: false,
      message: 'No song match found. Try recording closer to the audio source for 5-8 seconds.',
    };
  }

  async enrichRecognizedTrack(rawTrack) {
    const title = rawTrack.title || 'Unknown Title';
    const artist = rawTrack.artist || 'Unknown Artist';
    const album = rawTrack.album || '';
    const artwork = rawTrack.artworkUrl || rawTrack.artworkThumbUrl || null;
    const releaseDate = rawTrack.releaseDate || '';
    const isrc = rawTrack.isrc || null;

    // Search OpenTrack catalog for playable streaming versions
    let searchResults = [];
    try {
      const query = `${artist} ${title}`;
      const results = await this.searchTracks(query, 6, 0);
      if (results && results.length > 0) {
        searchResults = results;
      }
    } catch (err) {
      console.warn('Failed to search OpenTrack for recognized song:', err?.message || err);
    }

    // Pick top matching track as primary playable track
    const primaryTrack = searchResults[0] || {
      id: `rec_${Date.now()}`,
      title,
      artist,
      album,
      thumbnail: artwork,
      duration: 210,
      durationFormatted: '3:30',
      query: `${artist} - ${title} audio`,
    };

    return {
      success: true,
      recognizedTrack: {
        title,
        artist,
        album,
        artwork,
        releaseDate,
        isrc,
        trackLinks: rawTrack.trackLinks || null,
      },
      primaryTrack,
      searchResults,
    };
  }

  getDefaultPlaylists() {
    return [];
  }
}

module.exports = new MusicService();
