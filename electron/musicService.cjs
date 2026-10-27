const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, exec } = require('child_process');
const { pathToFileURL } = require('url');

class MusicService {
  constructor() {
    this.musicDir = path.join(os.homedir(), 'Music', 'Dipufy');
    this.downloadsDir = path.join(this.musicDir, 'downloads');
    this.dataDir = path.join(this.musicDir, 'data');
    this.streamCache = new Map(); // trackId -> { url, expiresAt }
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
    this.initJsonFile('settings.json', {
      downloadQuality: '320',
      audioFormat: 'mp3',
      storagePath: this.downloadsDir,
      offlineOnly: false,
      volume: 0.8,
    });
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

  // --- Search Tracks ---
  async searchTracks(query, limit = 20) {
    return new Promise((resolve) => {
      const cleanQuery = query.trim();
      if (!cleanQuery) return resolve([]);

      const child = spawn(
        'yt-dlp',
        [`ytsearch${limit}:${cleanQuery}`, '--flat-playlist', '--dump-single-json', '--no-warnings'],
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
                thumbnail,
                url: e.url || `https://www.youtube.com/watch?v=${e.id}`,
                isDownloaded,
                isLiked,
                localAudioPath: localTrack ? localTrack.localAudioPath : null,
                localThumbnailPath: localTrack ? localTrack.localThumbnailPath : null,
              };
            });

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

  // --- Get Stream URL ---
  async getStreamUrl(trackId, isOfflineMode = false) {
    // 1. Check if downloaded locally
    const mp3Path = path.join(this.downloadsDir, `${trackId}.mp3`);
    if (fs.existsSync(mp3Path)) {
      return {
        url: `dipufy-media://${mp3Path}`,
        isOffline: true,
      };
    }

    if (isOfflineMode) {
      throw new Error('Track is not downloaded and app is in Offline Mode');
    }

    // 2. Check stream cache
    const cached = this.streamCache.get(trackId);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        url: cached.url,
        isOffline: false,
      };
    }

    // 3. Extract fresh stream url via yt-dlp
    return new Promise((resolve, reject) => {
      const child = spawn(
        'yt-dlp',
        ['-g', '-f', 'ba[ext=m4a]/ba/b', `https://www.youtube.com/watch?v=${trackId}`],
        { env: { ...process.env, PATH: this.envPaths } }
      );

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (d) => { stdout += d.toString(); });
      child.stderr.on('data', (d) => { stderr += d.toString(); });

      child.on('close', (code) => {
        if (code !== 0 || !stdout.trim()) {
          return reject(new Error(stderr || 'Failed to extract audio stream'));
        }

        const streamUrl = stdout.trim().split('\n')[0];
        // Cache for 3 hours
        this.streamCache.set(trackId, {
          url: streamUrl,
          expiresAt: Date.now() + 3 * 60 * 60 * 1000,
        });

        resolve({
          url: streamUrl,
          isOffline: false,
        });
      });

      child.on('error', (err) => reject(err));
    });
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

      // Spawn yt-dlp download with ffmpeg conversion to MP3
      const child = spawn(
        'yt-dlp',
        [
          '-x',
          '--audio-format', 'mp3',
          '--audio-quality', '0',
          '--no-playlist',
          '--newline',
          '-o', outputTemplate,
          `https://www.youtube.com/watch?v=${trackId}`,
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
          const downloadedItem = {
            id: trackId,
            title: track.title,
            artist: track.artist,
            album: track.album || track.artist,
            duration: track.duration,
            durationFormatted: track.durationFormatted || this.formatDuration(track.duration),
            thumbnail: track.thumbnail,
            localAudioPath: audioFilePath,
            localThumbnailPath: fs.existsSync(thumbFilePath) ? thumbFilePath : null,
            fileSize: stats.size,
            fileSizeFormatted: (stats.size / (1024 * 1024)).toFixed(2) + ' MB',
            downloadedAt: new Date().toISOString(),
            isDownloaded: true,
          };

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

  // --- Playlists ---
  getPlaylists() {
    return this.readJson('playlists.json') || [];
  }

  createPlaylist(name, description = '') {
    const playlists = this.getPlaylists();
    const newPlaylist = {
      id: 'pl_' + Date.now(),
      name: name.trim() || 'New Playlist',
      description: description.trim(),
      cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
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

  // --- Lyrics Integration (LRCLIB) ---
  async getLyrics(title, artist) {
    try {
      const cleanTitle = encodeURIComponent(title.replace(/\(.*?\)/g, '').trim());
      const cleanArtist = encodeURIComponent(artist.replace(/\(.*?\)/g, '').trim());

      const url = `https://lrclib.net/api/get?track_name=${cleanTitle}&artist_name=${cleanArtist}`;
      const response = await fetch(url, { headers: { 'User-Agent': 'Dipufy-Mac/1.0' } });

      if (response.ok) {
        const data = await response.json();
        return {
          plainLyrics: data.plainLyrics || null,
          syncedLyrics: data.syncedLyrics || null,
          instrumental: data.instrumental || false,
        };
      }

      // Try search if exact match not found
      const searchUrl = `https://lrclib.net/api/search?q=${cleanTitle}+${cleanArtist}`;
      const searchRes = await fetch(searchUrl, { headers: { 'User-Agent': 'Dipufy-Mac/1.0' } });
      if (searchRes.ok) {
        const searchData = await searchRes.json();
        if (searchData && searchData.length > 0) {
          return {
            plainLyrics: searchData[0].plainLyrics || null,
            syncedLyrics: searchData[0].syncedLyrics || null,
            instrumental: searchData[0].instrumental || false,
          };
        }
      }

      return { plainLyrics: 'Lyrics not found for this song.', syncedLyrics: null };
    } catch (e) {
      console.warn('Lyrics fetch failed:', e.message);
      return { plainLyrics: 'Could not load lyrics.', syncedLyrics: null };
    }
  }

  // Curated initial playlists for Spotify Home experience
  getDefaultPlaylists() {
    return [
      {
        id: 'curated_today_top_hits',
        name: "Today's Top Hits",
        description: 'The biggest hits right now across the globe. Updated daily.',
        cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
        tracks: [
          {
            id: 'YykjpeuMNEk',
            title: 'Hymn For The Weekend',
            artist: 'Coldplay',
            album: 'A Head Full of Dreams',
            duration: 261,
            durationFormatted: '4:21',
            thumbnail: 'https://i.ytimg.com/vi/YykjpeuMNEk/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=YykjpeuMNEk',
          },
          {
            id: '1G4isv_Fylg',
            title: 'Paradise',
            artist: 'Coldplay',
            album: 'Mylo Xyloto',
            duration: 261,
            durationFormatted: '4:21',
            thumbnail: 'https://i.ytimg.com/vi/1G4isv_Fylg/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=1G4isv_Fylg',
          },
          {
            id: 'fJ9rUzIMcZQ',
            title: 'Bohemian Rhapsody',
            artist: 'Queen',
            album: 'A Night at the Opera',
            duration: 359,
            durationFormatted: '5:59',
            thumbnail: 'https://i.ytimg.com/vi/fJ9rUzIMcZQ/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=fJ9rUzIMcZQ',
          },
          {
            id: '4NRXx6U8ABQ',
            title: 'Blinding Lights',
            artist: 'The Weeknd',
            album: 'After Hours',
            duration: 260,
            durationFormatted: '4:20',
            thumbnail: 'https://i.ytimg.com/vi/4NRXx6U8ABQ/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=4NRXx6U8ABQ',
          },
          {
            id: '09R8_2nJtjg',
            title: 'Sugar',
            artist: 'Maroon 5',
            album: 'V',
            duration: 301,
            durationFormatted: '5:01',
            thumbnail: 'https://i.ytimg.com/vi/09R8_2nJtjg/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=09R8_2nJtjg',
          },
          {
            id: 'JGwWNGJdvx8',
            title: 'Shape of You',
            artist: 'Ed Sheeran',
            album: '÷ (Divide)',
            duration: 263,
            durationFormatted: '4:23',
            thumbnail: 'https://i.ytimg.com/vi/JGwWNGJdvx8/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=JGwWNGJdvx8',
          }
        ]
      },
      {
        id: 'curated_lofi_beats',
        name: 'Deep Focus Lo-Fi',
        description: 'Peaceful instrumental lofi beats to study, code, and relax.',
        cover: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&auto=format&fit=crop&q=80',
        tracks: [
          {
            id: 'jfKfPfyJRdk',
            title: 'lofi hip hop radio - beats to relax/study to',
            artist: 'Lofi Girl',
            album: 'ChilledCow',
            duration: 180,
            durationFormatted: '3:00',
            thumbnail: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
          },
          {
            id: '5yx6BWlEVcY',
            title: 'Chillhop Essentials - Summer',
            artist: 'Chillhop Music',
            album: 'Essentials',
            duration: 210,
            durationFormatted: '3:30',
            thumbnail: 'https://i.ytimg.com/vi/5yx6BWlEVcY/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=5yx6BWlEVcY',
          }
        ]
      },
      {
        id: 'curated_rock_classics',
        name: 'Rock Classics',
        description: 'Rock legends & epic guitar anthems that shaped generations.',
        cover: 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=600&auto=format&fit=crop&q=80',
        tracks: [
          {
            id: 'v2AC41dglnM',
            title: 'Thunderstruck',
            artist: 'AC/DC',
            album: 'The Razors Edge',
            duration: 292,
            durationFormatted: '4:52',
            thumbnail: 'https://i.ytimg.com/vi/v2AC41dglnM/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=v2AC41dglnM',
          },
          {
            id: 'hTWKbfoikeg',
            title: 'Smells Like Teen Spirit',
            artist: 'Nirvana',
            album: 'Nevermind',
            duration: 301,
            durationFormatted: '5:01',
            thumbnail: 'https://i.ytimg.com/vi/hTWKbfoikeg/hq720.jpg',
            url: 'https://www.youtube.com/watch?v=hTWKbfoikeg',
          }
        ]
      }
    ];
  }
}

module.exports = new MusicService();
