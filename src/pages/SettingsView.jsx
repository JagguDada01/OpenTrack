import React, { useEffect, useState } from 'react';
import {
  HardDrive,
  FolderOpen,
  WifiOff,
  Sliders,
  Sparkles,
  Info,
  Check,
  Music
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

export default function SettingsView() {
  const {
    storageStats,
    openDownloadsFolder,
    isOfflineOnly,
    toggleOfflineOnly,
    downloadedTracks,
  } = useLibrary();

  const [downloadQuality, setDownloadQuality] = useState('320');
  const [savedNotice, setSavedNotice] = useState(false);

  const api = window.electronAPI;

  useEffect(() => {
    if (api) {
      api.getSettings().then((s) => {
        if (s && s.downloadQuality) setDownloadQuality(s.downloadQuality);
      });
    }
  }, [api]);

  const handleQualityChange = async (quality) => {
    setDownloadQuality(quality);
    if (api) {
      await api.updateSettings({ downloadQuality: quality });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-8 py-8 space-y-8 select-none max-w-4xl">
      <div>
        <h1 className="text-3xl font-black text-white">Settings</h1>
        <p className="text-xs text-[#a7a7a7] mt-1">
          Manage your offline storage, audio quality, and Dipufy for Mac preferences.
        </p>
      </div>

      {/* Storage Management Section */}
      <section className="bg-[#181818] border border-[#282828] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1db954]/20 border border-[#1db954]/40 flex items-center justify-center text-[#1db954]">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Mac Offline Storage</h2>
              <p className="text-xs text-[#a7a7a7]">
                Location on your Mac where downloaded MP3 files are stored
              </p>
            </div>
          </div>

          <button
            onClick={openDownloadsFolder}
            className="px-4 py-2 rounded-full bg-[#242424] hover:bg-[#303030] text-white text-xs font-semibold flex items-center gap-2 transition border border-white/10"
          >
            <FolderOpen className="w-4 h-4 text-[#1db954]" />
            <span>Open in Finder</span>
          </button>
        </div>

        <div className="bg-[#121212] p-4 rounded-lg flex items-center justify-between text-xs">
          <div className="space-y-1">
            <span className="text-[#777] block text-[11px] uppercase font-bold">Storage Path</span>
            <code className="text-white font-mono">{storageStats.downloadPath || '~/Music/Dipufy/downloads'}</code>
          </div>
          <div className="text-right">
            <span className="text-[#777] block text-[11px] uppercase font-bold">Disk Usage</span>
            <span className="text-white font-bold text-sm">{storageStats.totalFormatted}</span>
            <span className="text-[#a7a7a7] block text-[11px]">({downloadedTracks.length} songs)</span>
          </div>
        </div>
      </section>

      {/* Offline Mode Toggle Section */}
      <section className="bg-[#181818] border border-[#282828] rounded-xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <WifiOff className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Offline Only Mode</h2>
              <p className="text-xs text-[#a7a7a7]">
                When active, Dipufy will only play songs stored on your Mac and avoid network requests.
              </p>
            </div>
          </div>

          <button
            onClick={toggleOfflineOnly}
            className={`w-12 h-7 rounded-full transition relative p-1 ${
              isOfflineOnly ? 'bg-[#1db954]' : 'bg-[#3e3e3e]'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition transform ${
                isOfflineOnly ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Audio Download Quality Section */}
      <section className="bg-[#181818] border border-[#282828] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Download Audio Quality</h2>
              <p className="text-xs text-[#a7a7a7]">
                Higher bitrate provides crystal clear sound with slightly larger file size
              </p>
            </div>
          </div>
          {savedNotice && (
            <span className="text-xs font-semibold text-[#1db954] flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 pt-2">
          {[
            { label: 'High (320 kbps)', value: '320', desc: 'Audiophile quality' },
            { label: 'Standard (256 kbps)', value: '256', desc: 'Balanced' },
            { label: 'Normal (128 kbps)', value: '128', desc: 'Small file size' },
          ].map((opt) => (
            <div
              key={opt.value}
              onClick={() => handleQualityChange(opt.value)}
              className={`p-4 rounded-lg border cursor-pointer transition ${
                downloadQuality === opt.value
                  ? 'border-[#1db954] bg-[#1db954]/10 text-white'
                  : 'border-[#282828] bg-[#141414] hover:bg-[#202020] text-[#a7a7a7]'
              }`}
            >
              <p className="font-bold text-sm text-white">{opt.label}</p>
              <p className="text-[11px] text-[#777] mt-1">{opt.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* About Section */}
      <section className="bg-[#181818] border border-[#282828] rounded-xl p-6 flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-[#282828] flex items-center justify-center shrink-0 text-[#1db954]">
          <Music className="w-5 h-5" />
        </div>
        <div className="space-y-1 text-xs">
          <h3 className="font-bold text-white text-sm">Dipufy for macOS</h3>
          <p className="text-[#a7a7a7]">
            Full-featured Spotify desktop client with true offline song storage on Mac.
          </p>
          <div className="pt-2 text-[11px] text-[#777] space-y-0.5">
            <p>Engine: yt-dlp & FFmpeg Native Audio Pipeline</p>
            <p>Lyrics: LRCLIB Open Synced Lyrics Protocol</p>
            <p>Audio Protocol: Custom Dipufy Media Streamer with Range Support</p>
          </div>
        </div>
      </section>
    </div>
  );
}
