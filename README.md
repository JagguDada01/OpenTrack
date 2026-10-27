# Dipufy for macOS 🎵 (Spotify Desktop Clone with Offline Storage)

<p align="center">
  <img src="./public/logo.png" width="120" height="120" alt="Dipufy Logo" />
</p>

> A high-fidelity Spotify desktop app for Mac that allows you to search, stream, and download songs directly to your local macOS storage (`~/Music/Dipufy/downloads/`) for true 100% offline playback with zero buffering.

---

## 📦 Download & Release (.dmg)

The ready-to-install macOS release installer is located at:
- **DMG Installer**: [`release/Dipufy-1.0.0-arm64.dmg`](file:///Users/jagjeetkumar/dipufy/release/Dipufy-1.0.0-arm64.dmg)
- **Standalone App Bundle**: [`release/mac-arm64/Dipufy.app`](file:///Users/jagjeetkumar/dipufy/release/mac-arm64/Dipufy.app)

To open or install it:
1. Double-click [`Dipufy-1.0.0-arm64.dmg`](file:///Users/jagjeetkumar/dipufy/release/Dipufy-1.0.0-arm64.dmg)
2. Drag **Dipufy** to your **Applications** folder.

To rebuild the DMG anytime:
```bash
npm run dist
```

---

## ✨ Features

- **Mac Native Design**:
  - Frameless macOS dark UI with inset traffic light controls.
  - Spotify-identical dark aesthetic (`#121212`, `#1db954` Spotify green accents, animated audio equalizer bars).
  - Native macOS drag bar and media keys / MediaSession API integration.

- **Offline Download & Storage Engine**:
  - Download any song in high quality (up to 320kbps MP3) with 1 click.
  - All downloaded audio files and album artwork are kept offline in `~/Music/Dipufy/downloads/`.
  - Offline songs play directly from disk via custom `dipufy-media://` range-supporting protocol with 0 latency and 0 internet usage.
  - "Reveal in Finder" button to access, inspect, or copy your downloaded MP3 files anytime.
  - "Offline Mode" switch to simulate or enjoy pure offline listening without internet.
  - Real-time download progress tracking (speed, ETA, and percentage).

- **Global Music Search & Discovery**:
  - Search millions of songs, artists, and albums.
  - Instant streaming playback with intelligent audio caching.
  - Browse-all genre grids (Pop, Hip-Hop, Rock, Lo-Fi, EDM, Acoustic, Bollywood, Punjabi).
  - Curated home playlists ("Today's Top Hits", "Deep Focus Lo-Fi", "Rock Classics").

- **Playlist & Library Management**:
  - "Liked Songs" collection with Spotify's signature purple gradient hero.
  - Create and manage custom user playlists.
  - One-click batch download button for full playlists or search results.

- **Synchronized Lyrics (LRCLIB Integration)**:
  - Real-time synced lyrics that scroll and highlight in sync with the song playback.
  - Full-screen lyrics view with smooth gradients.

- **Bottom Player & Controls**:
  - Full playback controls: Play/Pause, Next, Previous, Shuffle, Repeat (Off, All, One).
  - Interactive seek slider with hover previews and elapsed/total duration.
  - Volume control with mute toggle.
  - Slide-out queue drawer showing "Now Playing" and upcoming songs.

---

## ⌨️ Mac Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| <kbd>Space</kbd> | Play / Pause |
| <kbd>⌘</kbd> + <kbd>→</kbd> | Next Track |
| <kbd>⌘</kbd> + <kbd>←</kbd> | Previous Track (or restart track if > 3s) |
| <kbd>⌘</kbd> + <kbd>↑</kbd> | Volume Up (+5%) |
| <kbd>⌘</kbd> + <kbd>↓</kbd> | Volume Down (-5%) |

---

## 📁 Storage Location on macOS

All offline files and library data are saved directly inside your user directory:
- **Audio & Thumbnails**: `~/Music/Dipufy/downloads/` (`.mp3` & `.jpg`)
- **Library & Playlists JSON**: `~/Music/Dipufy/data/`

You can click **"Reveal in Finder"** in the sidebar or in the Downloaded tab to view your downloaded songs directly in macOS Finder.

---

## 🚀 How to Run

### Quick Start (Production Mode)
```bash
npm start
```

### Development Mode (with Live Hot-Reloading)
```bash
npm run dev
```

---

## 🛠️ Architecture

- **Shell**: Electron 45 (Chromium + Node.js)
- **Frontend**: React 19 + Vite + Tailwind CSS v4 + Lucide React
- **Audio Extraction**: `yt-dlp` & `ffmpeg`
- **Streaming Protocol**: Custom `dipufy-media://` handler with `net.fetch(pathToFileURL)` supporting HTTP Range audio seeking
- **Lyrics Engine**: LRCLIB Synced Lyrics API
