# OpenTrack 🎵

<p align="center">
  <img src="./public/logo.png" width="128" height="128" alt="OpenTrack Logo" />
</p>

<p align="center">
  <strong>High-Fidelity Modern Music Streaming &amp; True Offline Desktop Player for macOS</strong>
</p>

<p align="center">
  <a href="https://github.com/JagguDada01/OpenTrack/releases/latest">
    <img src="https://img.shields.io/badge/version-2.0.0-1ed760?style=flat-square&labelColor=121212" alt="Version 2.0.0" />
  </a>
  <img src="https://img.shields.io/badge/platform-macOS%20(Apple%20Silicon)-38bdf8?style=flat-square&labelColor=121212" alt="Platform macOS" />
  <img src="https://img.shields.io/badge/electron-45.0.0-a855f7?style=flat-square&labelColor=121212" alt="Electron 45" />
  <img src="https://img.shields.io/badge/react-19.3.1-61dafb?style=flat-square&labelColor=121212" alt="React 19" />
  <img src="https://img.shields.io/badge/tailwind-4.3.3-38bdf8?style=flat-square&labelColor=121212" alt="Tailwind 4" />
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-white?style=flat-square&labelColor=121212" alt="MIT License" />
  </a>
</p>

---

> **OpenTrack** is an open-source desktop music player for macOS that combines fast online audio streaming with **100% DRM-free local offline storage**. Download songs and album artwork directly to your Mac (`~/Music/OpenTrack/downloads/`) with a single click and enjoy instant playback over a native HTTP Range-enabled local protocol with zero buffering.

---

## 📦 Install & Download for macOS

### Option 1: Install via Homebrew (Recommended — No Gatekeeper Prompt)
```bash
brew tap jaggudada01/opentrack https://github.com/JagguDada01/OpenTrack
brew trust jaggudada01/opentrack
brew install --cask --no-quarantine jaggudada01/opentrack/opentrack
```
> Installing with `--no-quarantine` skips the macOS internet-download quarantine flag so OpenTrack launches directly without a Gatekeeper warning.

### Option 2: Direct `.dmg` Download

| Platform | Package | Download | Notes |
| :--- | :--- | :--- | :--- |
| **macOS (Apple Silicon — M1/M2/M3/M4)** | `.dmg` | [**Download OpenTrack.dmg (v2.0.0)**](https://github.com/JagguDada01/OpenTrack/releases/latest/download/OpenTrack.dmg) | Requires macOS 13 Ventura+ ([All Releases](https://github.com/JagguDada01/OpenTrack/releases)) |

#### Manual Installation Instructions
1. Download [`OpenTrack.dmg`](https://github.com/JagguDada01/OpenTrack/releases/latest/download/OpenTrack.dmg) from the [Latest Release](https://github.com/JagguDada01/OpenTrack/releases/latest).
2. Open `OpenTrack.dmg` and drag **OpenTrack** into your **Applications** folder.
3. Open **OpenTrack** once from Applications. Because this open-source build is not notarized with a paid Apple Developer ID, macOS Gatekeeper will show a one-time warning:
   - Click **Done** (or **Cancel**) on the popup.
   - Open **System Settings → Privacy & Security**, scroll down to the **Security** section, and click **Open Anyway** next to `"OpenTrack" was blocked...`.
   - *(Alternative CLI option: `xattr -cr /Applications/OpenTrack.app`)*

---

## ✨ Features

| Category | Key Capabilities |
| :--- | :--- |
| **Streaming & Offline Audio** | Online streaming, 1-click MP3 downloads (`128` / `256` / `320` kbps), custom `opentrack-media://` Range protocol, custom download folder, and Reveal in Finder |
| **Playback Engine** | Crossfade (`0–12s`), optional volume normalization, autoplay toggle, shuffle/repeat, predictive next-track prefetching, queue drawer, and playback position memory |
| **Synchronized Lyrics & AI** | Time-synced karaoke lyrics via LRCLIB with click-to-seek, plus optional BYOK Google Gemini AI lyric transcription and voice search |
| **Song Recognition** | Shazam-style music identification from live microphone audio or uploaded audio files (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.flac`, `.webm`) |
| **Library & Playlists** | Liked Songs, Recently Played history, custom playlists, batch downloads, and playlist import from Spotify, YouTube, Apple Music, `.m3u`/`.csv`/`.json`/`.txt`, or raw text |
| **Native macOS Integration** | Frameless `hiddenInset` window, menu bar mini-player popover, macOS Touch Bar controls, global media keys, sleep timer, Launch at Login, and Dark / Light / System themes |

### Detailed Feature Breakdown

#### 1. ⚡ High-Fidelity Audio & Offline Storage
- **1-Click MP3 Downloads**: Save any track or entire playlist locally (`128`, `256`, or `320` kbps) along with album artwork.
- **True Offline Playback**: Downloaded `.mp3` files live in `~/Music/OpenTrack/downloads/` and stream via `opentrack-media://` with HTTP `Range` support for instant seeking.
- **Custom Download Folder & Finder Reveal**: Choose a custom storage path (including external drives) in Settings, or reveal downloaded `.mp3` files directly in Finder.
- **Audio Controls**: Real-time download progress/speed tracking, crossfade (0–12s), optional volume normalization, autoplay toggle, and playback position memory across restarts.

#### 2. 🤖 Synchronized Lyrics & AI Transcription
- **Time-Synced Lyrics (LRCLIB)**: Auto-scrolling karaoke lyrics with active-line focus, depth blur transitions, and click-to-seek.
- **Optional AI Lyrics & Voice Search (BYOK)**: Bring your own Google Gemini API key in Settings to transcribe audio tracks without database lyrics or run voice search queries.

#### 3. 🔍 Music Search & Audio Recognition
- **Song Recognition**: Identify music playing from your microphone or uploaded audio files via `music-recognizer` + FFmpeg, then play, like, queue, or download matches directly.
- **Catalog Search & Suggestions**: Autocomplete suggestions with keyboard navigation and global shortcut isolation while typing.
- **Curated Home Feed**: Time-of-day greetings, recently played quick-play grid, and curated regional/global charts.

#### 4. 📚 Library, Playlists & Multi-Platform Import
- **Recently Played & Liked Songs**: Automatic listening history and instant favorites collection.
- **Playlist Importer**: Import from **Spotify**, **YouTube / YouTube Music**, **Apple Music**, local `.m3u`/`.m3u8`/`.csv`/`.json`/`.txt` files, or raw `Artist - Title` tracklists with live preview and track selection.
- **Batch Downloads**: Queue entire playlists for offline listening.

#### 5. 🎨 macOS Native Experience & System Integration
- **Frameless Native Window**: `hiddenInset` titlebar traffic lights, draggable header, persisted window size/position, and full-window expanded player view.
- **Themes & Ambient Aura**: Dark, Light, and Match System modes, accent color options (Green, Blue, Purple), and optional ambient background vignettes.
- **Menu Bar Popover, Touch Bar & Media Keys**: Compact menu bar mini-player popover, macOS Touch Bar controls, global hardware media keys, sleep timer (15m / 30m / 45m / 1h / End of Track / custom), and optional Launch at Login.

---

## ⌨️ macOS Keyboard Shortcuts

| Shortcut | Action | Scope |
| :--- | :--- | :--- |
| <kbd>Space</kbd> | Play / Pause | Global (ignored in text inputs) |
| <kbd>⌘</kbd> + <kbd>→</kbd> | Next Track | Global |
| <kbd>⌘</kbd> + <kbd>←</kbd> | Previous Track (or restart if > 3s) | Global |
| <kbd>⌘</kbd> + <kbd>↑</kbd> | Volume Up (+5%) | Global |
| <kbd>⌘</kbd> + <kbd>↓</kbd> | Volume Down (-5%) | Global |
| <kbd>Esc</kbd> | Close Full Player, Lyrics, or Queue | Modal / Overlay |
| <kbd>↑</kbd> / <kbd>↓</kbd> / <kbd>Enter</kbd> | Navigate & submit suggestions | Search Bar |

---

## 📁 Local Data Hierarchy on macOS

```text
~/Music/OpenTrack/
├── downloads/           # Offline .mp3 audio files and .jpg covers
└── data/                # Local JSON state (library, playlists, liked, history, settings, caches)
```

---

## 🛠️ Architecture & Tech Stack

```mermaid
flowchart TD
    subgraph UI ["Frontend (React 19 + Vite 8 + Tailwind CSS 4)"]
        ReactApp["React UI & Views"]
        Contexts["LibraryContext & PlayerContext"]
        APIBridge["apiBridge.js"]
    end

    subgraph Desktop ["macOS Shell (Electron 45)"]
        Main["main.cjs (Window, Tray, Touch Bar, Menus)"]
        Preload["preload.cjs (Context Isolation)"]
        MusicService["musicService.cjs (Backend Engine)"]
        NativeProto["opentrack-media:// (Range Protocol)"]
    end

    subgraph Tools ["Local Engines & APIs"]
        Extractors["yt-dlp / FFmpeg / music-recognizer"]
        LocalDisk["~/Music/OpenTrack/"]
        ExternalAPIs["LRCLIB & Gemini API (Optional BYOK)"]
    end

    ReactApp --> Contexts --> APIBridge --> Preload --> Main --> MusicService
    MusicService --> Extractors & LocalDisk & ExternalAPIs
    NativeProto --> LocalDisk
```

---

## 🚀 Development & Building from Source

### Prerequisites
- **macOS** (Apple Silicon or Intel)
- **Node.js** v20+ and **npm** v10+
- **FFmpeg** & **yt-dlp** (for audio downloading, format conversion, and recognition):
  ```bash
  brew install ffmpeg yt-dlp
  ```

### Run Locally
```bash
# Clone the repository
git clone https://github.com/JagguDada01/OpenTrack.git
cd OpenTrack

# Install dependencies
npm install

# Run in development mode (Vite + Electron)
npm run dev
```

### Build Production `.dmg`
```bash
# Build frontend and package macOS DMG into release/
npm run dist
```

---

## 📄 License & Attributions

- OpenTrack is open-source software licensed under the [MIT License](./LICENSE).
- Third-party dependencies and their licenses are documented in [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md).
