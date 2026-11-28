import React, { useEffect, useState } from 'react';
import {
  HardDrive,
  FolderOpen,
  Sliders,
  Sparkles,
  Info,
  Check,
  Music,
  Trash2,
  ExternalLink,
  Volume2,
  Disc3,
  SlidersHorizontal,
  Folder,
  Layers,
  Palette,
  CheckCircle2,
  AlertTriangle,
  X,
  PlayCircle,
  Clock,
  Gauge,
  Key,
  Eye,
  EyeOff,
  Cpu,
  Bot,
  ShieldCheck
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { apiBridge } from '../services/apiBridge';

const OPEN_SOURCE_LICENSES = [
  { name: 'React & React-DOM', version: '19.3.1', license: 'MIT', url: 'https://github.com/facebook/react', description: 'Declarative, component-based JavaScript library for user interfaces.' },
  { name: 'Electron', version: '45.0.0', license: 'MIT', url: 'https://github.com/electron/electron', description: 'Cross-platform desktop application development framework.' },
  { name: 'Tailwind CSS', version: '4.3.3', license: 'MIT', url: 'https://tailwindcss.com', description: 'Utility-first CSS framework for rapid modern UI styling.' },
  { name: 'Lucide React', version: '1.62.0', license: 'ISC', url: 'https://lucide.dev', description: 'Clean, beautiful, and consistent open-source iconography.' },
  { name: 'Vite', version: '8.3.5', license: 'MIT', url: 'https://vitejs.dev', description: 'Next-generation high performance frontend build tool.' },
  { name: 'yt-dlp', version: 'Latest Release', license: 'Unlicense', url: 'https://github.com/yt-dlp/yt-dlp', description: 'High-speed audio and video stream extraction engine.' },
  { name: 'FFmpeg', version: '6.x / 7.x', license: 'LGPL / GPL', url: 'https://ffmpeg.org', description: 'Universal multimedia codec and transcoding suite.' },
  { name: '@distube/ytdl-core', version: '5.1.0', license: 'MIT', url: 'https://github.com/distubejs/ytdl-core', description: 'High-performance audio streaming extractor.' },
  { name: 'Capacitor', version: '8.5.3', license: 'MIT', url: 'https://capacitorjs.com', description: 'Cross-platform native app runtime container.' },
];

export default function SettingsView({
  ambientTheme = 'default',
  onThemeChange,
  themeMode: propThemeMode,
  onThemeModeChange,
  accentColor: propAccentColor,
  onAccentColorChange,
  ambientBgEnabled: propAmbientBgEnabled,
  onAmbientBgToggle,
  isDark: propIsDark,
}) {
  const isDarkMode = typeof propIsDark === 'boolean'
    ? propIsDark
    : (propThemeMode === 'dark' || (propThemeMode === 'system' && (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches)));
  const {
    storageStats,
    openDownloadsFolder,
    downloadedTracks,
    refreshLibrary,
    clearPlaybackHistory,
  } = useLibrary();

  const {
    autoplay,
    updateAutoplay,
    crossfade,
    updateCrossfade,
    normalizeVolume,
    updateNormalizeVolume,
    rememberPosition,
    updateRememberPosition,
  } = usePlayer();

  const [activeTab, setActiveTab] = useState('storage');
  const [downloadQuality, setDownloadQuality] = useState('320');
  const [streamingQuality, setStreamingQuality] = useState('auto');
  const [themeMode, setThemeMode] = useState(propThemeMode || 'dark');
  const [ambientBgEnabled, setAmbientBgEnabled] = useState(
    typeof propAmbientBgEnabled === 'boolean' ? propAmbientBgEnabled : true
  );
  const [accentColor, setAccentColor] = useState(propAccentColor || 'green');
  const [launchAtLogin, setLaunchAtLogin] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  useEffect(() => {
    if (propThemeMode) setThemeMode(propThemeMode);
  }, [propThemeMode]);

  useEffect(() => {
    if (typeof propAmbientBgEnabled === 'boolean') setAmbientBgEnabled(propAmbientBgEnabled);
  }, [propAmbientBgEnabled]);

  useEffect(() => {
    if (propAccentColor) setAccentColor(propAccentColor);
  }, [propAccentColor]);

  // AI & Transcription States
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [autoAILyrics, setAutoAILyrics] = useState(true);
  const [preferredModel, setPreferredModel] = useState('gemini-2.5-flash');
  const [audioTranscriptionEnabled, setAudioTranscriptionEnabled] = useState(true);

  // Modal Dialogs
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Confirm',
    isDestructive: false,
    action: null,
  });
  const [showLicensesModal, setShowLicensesModal] = useState(false);

  // Load initial settings
  useEffect(() => {
    apiBridge.getSettings().then((s) => {
      if (!s) return;
      if (s.downloadQuality) setDownloadQuality(s.downloadQuality);
      if (s.streamingQuality) setStreamingQuality(s.streamingQuality);
      if (s.theme) setThemeMode(s.theme);
      if (typeof s.ambientBackground === 'boolean') setAmbientBgEnabled(s.ambientBackground);
      if (s.accentColor) setAccentColor(s.accentColor);
      if (s.geminiApiKey) setGeminiApiKey(s.geminiApiKey);
      if (typeof s.autoAILyrics === 'boolean') setAutoAILyrics(s.autoAILyrics);
      if (s.preferredModel) setPreferredModel(s.preferredModel);
    });

    apiBridge.getLoginItemSettings().then((res) => {
      if (res && typeof res.openAtLogin === 'boolean') {
        setLaunchAtLogin(res.openAtLogin);
      }
    });
  }, []);

  const showToast = (message) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 2600);
  };

  // 1. Storage Handlers
  const handleChangeDownloadDir = async () => {
    const res = await apiBridge.selectDownloadDirectory();
    if (res && res.success) {
      await refreshLibrary();
      showToast(`Download location updated to ${res.path}`);
    }
  };

  const handleClearCachePrompt = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Clear Cache Files',
      message: 'This will purge temporary audio stream chunks, search caches, and lyrics data to free up disk space. Your downloaded songs and saved playlists will NEVER be deleted.',
      confirmText: 'Clear Cache',
      isDestructive: true,
      action: async () => {
        const res = await apiBridge.clearCache();
        if (res && res.success) {
          await refreshLibrary();
          showToast('Cache files cleared successfully.');
        } else {
          showToast('Failed to clear cache.');
        }
      },
    });
  };

  // 2. Audio Quality Handlers
  const handleQualityChange = async (quality) => {
    setDownloadQuality(quality);
    await apiBridge.updateSettings({ downloadQuality: quality });
    showToast(`Download quality set to ${quality} kbps`);
  };

  const handleStreamingQualityChange = async (sq) => {
    setStreamingQuality(sq);
    await apiBridge.updateSettings({ streamingQuality: sq });
    showToast(`Streaming quality set to ${sq.toUpperCase()}`);
  };

  // 3. AI & Transcription Handlers
  const handleSaveApiKey = async () => {
    const trimmed = geminiApiKey.trim();
    await apiBridge.updateSettings({ geminiApiKey: trimmed });
    showToast(trimmed ? 'Gemini API key saved successfully.' : 'Gemini API key removed.');
  };

  const handleClearApiKey = async () => {
    setGeminiApiKey('');
    await apiBridge.updateSettings({ geminiApiKey: '' });
    showToast('Gemini API key cleared.');
  };

  const handleToggleAutoAILyrics = async () => {
    const nextVal = !autoAILyrics;
    setAutoAILyrics(nextVal);
    await apiBridge.updateSettings({ autoAILyrics: nextVal });
    showToast(`Auto AI Lyrics ${nextVal ? 'enabled' : 'disabled'}`);
  };

  const handleSelectModel = async (modelId) => {
    setPreferredModel(modelId);
    await apiBridge.updateSettings({ preferredModel: modelId });
    showToast(`Model set to ${modelId}`);
  };

  // 4. Appearance Handlers
  const handleThemeModeChange = async (mode) => {
    setThemeMode(mode);
    if (onThemeModeChange) onThemeModeChange(mode);
    await apiBridge.updateSettings({ theme: mode });
    showToast(`Theme mode set to ${mode}`);
  };

  const handleAmbientBgToggle = async () => {
    const nextVal = !ambientBgEnabled;
    setAmbientBgEnabled(nextVal);
    if (onAmbientBgToggle) onAmbientBgToggle(nextVal);
    await apiBridge.updateSettings({ ambientBackground: nextVal });
    showToast(`Ambient background ${nextVal ? 'enabled' : 'disabled'}`);
  };

  const handleAccentChange = async (color) => {
    setAccentColor(color);
    if (onAccentColorChange) onAccentColorChange(color);
    await apiBridge.updateSettings({ accentColor: color });
    showToast(`Accent color updated to ${color}`);
  };

  const handleAmbientThemeSelect = async (themeId) => {
    if (onThemeChange) onThemeChange(themeId);
    await apiBridge.updateSettings({ ambientTheme: themeId });
    showToast('Ambient theme applied');
  };

  // 5. Advanced Handlers
  const handleLaunchAtLoginToggle = async () => {
    const nextVal = !launchAtLogin;
    setLaunchAtLogin(nextVal);
    const res = await apiBridge.setLoginItemSettings(nextVal);
    if (res && res.success) {
      showToast(`OpenTrack will ${nextVal ? 'now' : 'no longer'} open at login.`);
    }
  };

  const handleClearHistoryPrompt = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Clear Playback History',
      message: 'Are you sure you want to clear your listening history? Your downloaded tracks, liked songs, and custom playlists will remain completely intact.',
      confirmText: 'Clear History',
      isDestructive: true,
      action: async () => {
        if (clearPlaybackHistory) {
          await clearPlaybackHistory();
        } else {
          await apiBridge.clearHistory();
        }
        showToast('Playback history cleared.');
      },
    });
  };

  const handleResetSettingsPrompt = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Reset All Settings',
      message: 'This will restore all playback, audio quality, AI, appearance, and system preferences back to their factory defaults. Your music library, downloaded MP3s, and playlists will NOT be deleted.',
      confirmText: 'Reset Defaults',
      isDestructive: true,
      action: async () => {
        const res = await apiBridge.resetSettings();
        if (res && res.success) {
          setDownloadQuality('320');
          setStreamingQuality('auto');
          setThemeMode('dark');
          if (onThemeModeChange) onThemeModeChange('dark');
          setAmbientBgEnabled(true);
          if (onAmbientBgToggle) onAmbientBgToggle(true);
          setAccentColor('green');
          if (onAccentColorChange) onAccentColorChange('green');
          setLaunchAtLogin(false);
          setGeminiApiKey('');
          setAutoAILyrics(true);
          setPreferredModel('gemini-2.5-flash');
          updateAutoplay(true);
          updateCrossfade(0);
          updateNormalizeVolume(false);
          updateRememberPosition(true);
          if (onThemeChange) onThemeChange('default');
          showToast('Settings have been reset to defaults.');
        }
      },
    });
  };

  // Category Tabs Configuration
  const CATEGORIES = [
    { id: 'storage', label: 'Storage', icon: HardDrive, desc: 'Storage path, disk usage & cache management' },
    { id: 'playback', label: 'Playback', icon: PlayCircle, desc: 'Autoplay, crossfade & playback behaviors' },
    { id: 'audio', label: 'Audio Quality', icon: Disc3, desc: 'Streaming & download audio bitrate' },
    { id: 'ai', label: 'AI & Transcription', icon: Sparkles, desc: 'Google Gemini AI lyrics generation & audio transcription' },
    { id: 'appearance', label: 'Appearance', icon: Palette, desc: 'Theme, ambient aura & accent color' },
    { id: 'advanced', label: 'Advanced', icon: SlidersHorizontal, desc: 'System integration & app state' },
    { id: 'about', label: 'About', icon: Info, desc: 'Version details & open-source licenses' },
  ];

  const hasApiKey = Boolean(geminiApiKey && geminiApiKey.trim().length > 8);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden select-none relative">
      {/* Toast Notification (Centered, no bounce) */}
      {toastMessage && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-[#1ed760] text-black text-xs font-bold px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-2 transition-all duration-200 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-[280px] sm:max-w-md">{toastMessage}</span>
        </div>
      )}

      {/* Main Container: Two-Column macOS Settings Layout with Full Responsiveness */}
      <div className="flex-1 flex flex-col min-[1020px]:flex-row min-h-0 overflow-hidden">
        {/* Category Navigation (Horizontal scroll on mobile/small window, Vertical on >= 1020px) */}
        <div className={`w-full min-[1020px]:w-64 border-b min-[1020px]:border-b-0 min-[1020px]:border-r flex-shrink-0 flex flex-col p-2.5 sm:p-3 min-[1020px]:p-6 overflow-x-auto min-[1020px]:overflow-y-auto transition-colors duration-200 ${
          isDarkMode
            ? 'border-[#242424] bg-[#121212]/95 min-[1020px]:bg-[#121212]/90'
            : 'border-[#e5e7eb] bg-[#f8f9fb]'
        }`}>
          {/* Header Title */}
          <div className="mb-3 min-[1020px]:mb-4 hidden min-[1020px]:block">
            <h1 className={`text-xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-[#111827]'}`}>
              Settings
            </h1>
            <p className={`text-[11px] mt-0.5 ${isDarkMode ? 'text-[#888]' : 'text-[#6b7280]'}`}>OpenTrack for macOS</p>
          </div>

          {/* Navigation Bar / Tabs */}
          <nav className="flex min-[1020px]:flex-col gap-1.5 overflow-x-auto min-[1020px]:overflow-x-visible pb-1 min-[1020px]:pb-0 scrollbar-none w-full">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeTab === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveTab(cat.id)}
                  className={`flex items-center gap-2 min-[1020px]:gap-3 px-3 min-[1020px]:px-3.5 py-1.5 min-[1020px]:py-2.5 rounded-xl text-xs font-semibold transition-all text-left whitespace-nowrap min-[1020px]:whitespace-normal min-[1020px]:w-full shrink-0 min-[1020px]:shrink cursor-pointer ${
                    isActive
                      ? 'bg-[#1ed760] text-black shadow-lg shadow-[#1ed760]/20 font-bold'
                      : isDarkMode
                      ? 'text-[#a7a7a7] hover:text-white hover:bg-white/5'
                      : 'text-[#4b5563] hover:text-[#111827] hover:bg-black/5'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-black' : isDarkMode ? 'text-[#888]' : 'text-[#6b7280]'
                  }`} />
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </nav>

          <div className={`mt-auto pt-6 hidden min-[1020px]:block border-t ${
            isDarkMode ? 'border-[#222]' : 'border-[#e5e7eb]'
          }`}>
            <div className={`text-[11px] flex items-center justify-between ${
              isDarkMode ? 'text-[#666]' : 'text-[#9ca3af]'
            }`}>
              <span>OpenTrack Desktop</span>
              <span className={`font-mono ${isDarkMode ? 'text-[#888]' : 'text-[#6b7280]'}`}>v2.0.0</span>
            </div>
          </div>
        </div>

        {/* Right Settings Content Area (full width scrolling with scrollbar at far right edge) */}
        <div className={`flex-1 overflow-y-auto relative w-full scrollbar-thin ${
          isDarkMode ? '' : 'bg-[#ffffff]'
        }`}>
          <div className="max-w-4xl mx-auto p-4 sm:p-6 md:p-10 space-y-6 md:space-y-8 relative">
            {/* Subtle Top Aurora Glow in Header */}
            {isDarkMode && (
              <div className="absolute top-0 right-0 w-80 h-80 rounded-full bg-[#1ed760]/6 blur-[120px] pointer-events-none" />
            )}

          {/* Active Tab Header */}
          <div className={`border-b pb-4 md:pb-5 ${isDarkMode ? 'border-[#242424]' : 'border-[#e5e7eb]'}`}>
            <h2 className={`text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5 ${
              isDarkMode ? 'text-white' : 'text-[#111827]'
            }`}>
              {CATEGORIES.find((c) => c.id === activeTab)?.label}
            </h2>
            <p className={`text-xs mt-1 ${isDarkMode ? 'text-[#888]' : 'text-[#6b7280]'}`}>
              {CATEGORIES.find((c) => c.id === activeTab)?.desc}
            </p>
          </div>

          {/* ======================================================== */}
          {/* 1. STORAGE CATEGORY                                      */}
          {/* ======================================================== */}
          {activeTab === 'storage' && (
            <div className="space-y-5 md:space-y-6">
              {/* Download Directory Card */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#1ed760]/15 border border-[#1ed760]/30 flex items-center justify-center text-[#1ed760] shrink-0">
                      <Folder className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Music Download Location</h3>
                      <p className="text-xs text-[#888]">Folder on your Mac where offline songs and album artwork are saved</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    <button
                      onClick={handleChangeDownloadDir}
                      className="px-3.5 py-1.5 rounded-full bg-[#242424] hover:bg-[#303030] text-white text-xs font-semibold flex items-center gap-1.5 transition border border-white/10 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[#1ed760]" />
                      <span>Change Location</span>
                    </button>
                    <button
                      onClick={openDownloadsFolder}
                      className="px-3.5 py-1.5 rounded-full bg-[#242424] hover:bg-[#303030] text-white text-xs font-semibold flex items-center gap-1.5 transition border border-white/10 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#1ed760]" />
                      <span>Open in Finder</span>
                    </button>
                  </div>
                </div>

                <div className="bg-[#101010] p-3.5 rounded-xl border border-[#222]">
                  <span className="text-[#666] text-[10px] font-bold uppercase tracking-wider block mb-1">Current Directory Path</span>
                  <code className="text-xs text-[#1ed760] font-mono break-all">
                    {storageStats.downloadPath || '~/Music/OpenTrack/downloads'}
                  </code>
                </div>
              </div>

              {/* Disk Usage & Downloaded Songs Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                    <HardDrive className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] text-[#888] font-bold uppercase tracking-wider block">Storage Used</span>
                    <span className="text-xl font-black text-white">{storageStats.totalFormatted || '0 MB'}</span>
                    <span className="text-[11px] text-[#666] block">Total disk space consumed</span>
                  </div>
                </div>

                <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                    <Music className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] text-[#888] font-bold uppercase tracking-wider block">Downloaded Songs</span>
                    <span className="text-xl font-black text-white">{downloadedTracks.length} tracks</span>
                    <span className="text-[11px] text-[#666] block">Available offline anytime</span>
                  </div>
                </div>
              </div>

              {/* Safe Cache Clearing Card */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Clear Temporary Cache</h3>
                    <p className="text-xs text-[#888]">Purges buffered stream chunks, search caches, and lyrics data</p>
                    <span className="text-[11px] text-[#1ed760] font-medium block mt-0.5">✓ Downloaded songs and playlists are never deleted</span>
                  </div>
                </div>

                <button
                  onClick={handleClearCachePrompt}
                  className="px-4 py-2 rounded-full bg-[#222] hover:bg-amber-600/20 hover:text-amber-300 text-white text-xs font-semibold transition border border-white/10 shrink-0 cursor-pointer"
                >
                  Clear Cache
                </button>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 2. PLAYBACK CATEGORY                                     */}
          {/* ======================================================== */}
          {activeTab === 'playback' && (
            <div className="space-y-4 md:space-y-5">
              {/* Autoplay Toggle */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1ed760]/15 border border-[#1ed760]/30 flex items-center justify-center text-[#1ed760] shrink-0">
                    <PlayCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Autoplay</h3>
                    <p className="text-xs text-[#888]">Keep the music going by automatically playing similar songs when your queue ends</p>
                  </div>
                </div>

                <button
                  onClick={() => updateAutoplay(!autoplay)}
                  className={`w-12 h-7 rounded-full transition relative p-1 shrink-0 cursor-pointer ${
                    autoplay ? 'bg-[#1ed760]' : 'bg-[#333]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition transform ${
                      autoplay ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Crossfade Slider */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                      <Sliders className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Crossfade Songs</h3>
                      <p className="text-xs text-[#888]">Allows songs to transition smoothly by blending playback between tracks</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#1ed760] bg-[#1ed760]/10 px-3 py-1 rounded-full border border-[#1ed760]/20">
                    {crossfade === 0 ? 'Off (0s)' : `${crossfade} seconds`}
                  </span>
                </div>

                <div className="space-y-2 pt-2">
                  <input
                    type="range"
                    min="0"
                    max="12"
                    step="1"
                    value={crossfade}
                    onChange={(e) => updateCrossfade(Number(e.target.value))}
                    className="w-full h-1.5 bg-[#333] rounded-lg appearance-none cursor-pointer accent-[#1ed760]"
                  />
                  <div className="flex justify-between text-[10px] text-[#666] font-mono">
                    <span>0s (Off)</span>
                    <span>3s</span>
                    <span>6s</span>
                    <span>9s</span>
                    <span>12s</span>
                  </div>
                </div>
              </div>

              {/* Normalize Volume Toggle */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                    <Volume2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Normalize Volume</h3>
                    <p className="text-xs text-[#888]">Adjust volume levels evenly across all songs so quiet and loud tracks match comfortably</p>
                  </div>
                </div>

                <button
                  onClick={() => updateNormalizeVolume(!normalizeVolume)}
                  className={`w-12 h-7 rounded-full transition relative p-1 shrink-0 cursor-pointer ${
                    normalizeVolume ? 'bg-[#1ed760]' : 'bg-[#333]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition transform ${
                      normalizeVolume ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Remember Playback Position Toggle */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400 shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Remember Playback Position</h3>
                    <p className="text-xs text-[#888]">Automatically restores your playing song and elapsed position when relaunching the app</p>
                  </div>
                </div>

                <button
                  onClick={() => updateRememberPosition(!rememberPosition)}
                  className={`w-12 h-7 rounded-full transition relative p-1 shrink-0 cursor-pointer ${
                    rememberPosition ? 'bg-[#1ed760]' : 'bg-[#333]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition transform ${
                      rememberPosition ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 3. AUDIO QUALITY CATEGORY                                */}
          {/* ======================================================== */}
          {activeTab === 'audio' && (
            <div className="space-y-5 md:space-y-6">
              {/* Download Quality Card */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Disc3 className="w-4 h-4 text-[#1ed760]" />
                    <span>Download Audio Quality</span>
                  </h3>
                  <p className="text-xs text-[#888] mt-0.5">
                    Select target bitrate encoding for songs downloaded to your Mac
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: '128', title: 'Normal', bitrate: '128 kbps', desc: 'Lightweight & faster downloads' },
                    { id: '256', title: 'High', bitrate: '256 kbps', desc: 'Balanced fidelity & storage' },
                    { id: '320', title: 'Original', bitrate: '320 kbps', desc: 'Maximum crystal-clear fidelity' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleQualityChange(opt.id)}
                      className={`p-4 rounded-xl text-left transition border cursor-pointer ${
                        downloadQuality === opt.id
                          ? 'border-[#1ed760] bg-[#1ed760]/10 text-white shadow-lg shadow-[#1ed760]/10'
                          : 'border-[#282828] bg-[#121212] text-[#888] hover:border-[#383838] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-white">{opt.title}</span>
                        {downloadQuality === opt.id && <Check className="w-4 h-4 text-[#1ed760]" />}
                      </div>
                      <span className="text-[11px] text-[#1ed760] font-mono block">{opt.bitrate}</span>
                      <span className="text-[10px] text-[#666] block mt-1">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Streaming Quality Card */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-cyan-400" />
                    <span>Streaming Quality</span>
                  </h3>
                  <p className="text-xs text-[#888] mt-0.5">
                    Streaming dynamically negotiates high-bitrate audio from available source streams
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'auto', title: 'Auto (Recommended)', desc: 'Adaptive bitrate based on connection speed' },
                    { id: 'high', title: 'High Quality', desc: 'Always streams highest available audio bitrate' },
                    { id: 'saver', title: 'Data Saver', desc: 'Optimizes bandwidth for metered networks' },
                  ].map((sOpt) => (
                    <button
                      key={sOpt.id}
                      onClick={() => handleStreamingQualityChange(sOpt.id)}
                      className={`p-4 rounded-xl text-left transition border cursor-pointer ${
                        streamingQuality === sOpt.id
                          ? 'border-cyan-400 bg-cyan-400/10 text-white shadow-lg shadow-cyan-400/10'
                          : 'border-[#282828] bg-[#121212] text-[#888] hover:border-[#383838] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-white">{sOpt.title}</span>
                        {streamingQuality === sOpt.id && <Check className="w-4 h-4 text-cyan-400" />}
                      </div>
                      <span className="text-[10px] text-[#666] block mt-1">{sOpt.desc}</span>
                    </button>
                  ))}
                </div>

                <div className="p-3 bg-[#121212] rounded-xl border border-[#222] text-[11px] text-[#777]">
                  💡 Audio stream fidelity dynamically leverages native Opus and AAC audio streams with hardware audio decoding.
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 4. AI & TRANSCRIPTION CATEGORY                           */}
          {/* ======================================================== */}
          {activeTab === 'ai' && (
            <div className="space-y-5 md:space-y-6">
              {/* Google Gemini API Key Card */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                      <Key className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Google Gemini API Key</span>
                        {hasApiKey ? (
                          <span className="text-[10px] bg-emerald-500/15 text-[#1ed760] border border-[#1ed760]/30 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> Configured
                          </span>
                        ) : (
                          <span className="text-[10px] bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded-full font-bold">
                            Not Configured
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-[#888]">Power real-time audio transcription and synchronized lyrics generation</p>
                    </div>
                  </div>

                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-purple-400 hover:text-purple-300 transition flex items-center gap-1 font-semibold hover:underline"
                  >
                    <span>Get Free Gemini Key</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* API Key Input Field */}
                <div className="space-y-3 pt-1">
                  <div className="relative flex items-center">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      value={geminiApiKey}
                      onChange={(e) => setGeminiApiKey(e.target.value)}
                      placeholder="Paste your Google Gemini API Key (AIzaSy...)"
                      className="w-full bg-[#101010] border border-[#2a2a2a] focus:border-purple-500 rounded-xl px-4 py-2.5 pr-24 text-xs text-white placeholder-[#555] font-mono outline-none transition"
                    />
                    <div className="absolute right-2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="p-1.5 rounded-lg text-[#777] hover:text-white hover:bg-white/5 transition cursor-pointer"
                        title={showApiKey ? 'Hide Key' : 'Show Key'}
                      >
                        {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-[11px] text-[#666]">
                      Google Gemini 2.5 Flash is 100% free with no credit card required.
                    </span>

                    <div className="flex items-center gap-2">
                      {hasApiKey && (
                        <button
                          onClick={handleClearApiKey}
                          className="px-3.5 py-1.5 rounded-full bg-[#242424] hover:bg-red-500/20 hover:text-red-400 text-[#888] text-xs font-semibold transition border border-white/10 cursor-pointer"
                        >
                          Clear Key
                        </button>
                      )}
                      <button
                        onClick={handleSaveApiKey}
                        className="px-4 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold transition shadow-md shadow-purple-600/20 cursor-pointer"
                      >
                        Save Key
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Automatic AI Lyrics Generation Toggle */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Auto AI Lyrics Generation</h3>
                    <p className="text-xs text-[#888]">Automatically query Gemini AI when official lyrics are unavailable on LRCLIB</p>
                  </div>
                </div>

                <button
                  onClick={handleToggleAutoAILyrics}
                  className={`w-12 h-7 rounded-full transition relative p-1 shrink-0 cursor-pointer ${
                    autoAILyrics ? 'bg-purple-600' : 'bg-[#333]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition transform ${
                      autoAILyrics ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Preferred AI Model Selection */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Bot className="w-4 h-4 text-purple-400" />
                    <span>Preferred Gemini Model</span>
                  </h3>
                  <p className="text-xs text-[#888] mt-0.5">Select the primary model used for vocal transcription and synced lyrics</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'gemini-2.5-flash', title: 'Gemini 2.5 Flash', tag: 'Fastest & Recommended', desc: 'Next-gen speed with multimodal audio analysis' },
                    { id: 'gemini-2.0-flash', title: 'Gemini 2.0 Flash', tag: 'High Stability', desc: 'Reliable transcription with low latency' },
                    { id: 'gemini-1.5-flash', title: 'Gemini 1.5 Flash', tag: 'Broad Compatibility', desc: 'High token window for long recordings' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => handleSelectModel(m.id)}
                      className={`p-4 rounded-xl text-left transition border cursor-pointer ${
                        preferredModel === m.id
                          ? 'border-purple-500 bg-purple-500/10 text-white shadow-lg shadow-purple-500/10'
                          : 'border-[#282828] bg-[#121212] text-[#888] hover:border-[#383838] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-white">{m.title}</span>
                        {preferredModel === m.id && <Check className="w-4 h-4 text-purple-400" />}
                      </div>
                      <span className="text-[10px] text-purple-300 font-medium block">{m.tag}</span>
                      <span className="text-[10px] text-[#666] block mt-1">{m.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Multimodal Audio Transcription Mode */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Audio Stream Direct Analysis</h3>
                    <p className="text-xs text-[#888]">Transcribes actual audio frequencies into timestamped LRC lines for non-English songs</p>
                  </div>
                </div>

                <span className="text-[11px] font-bold text-[#1ed760] bg-[#1ed760]/10 px-3 py-1 rounded-full border border-[#1ed760]/20 shrink-0">
                  Active
                </span>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 5. APPEARANCE CATEGORY                                   */}
          {/* ======================================================== */}
          {activeTab === 'appearance' && (
            <div className="space-y-5 md:space-y-6">
              {/* App Theme Selector */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white">Application Theme</h3>
                  <p className="text-xs text-[#888] mt-0.5">Select interface theme mode</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'dark', label: 'Dark Mode', desc: 'High contrast OLED black' },
                    { id: 'light', label: 'Light Mode', desc: 'Clean bright interface' },
                    { id: 'system', label: 'Match macOS', desc: 'Follows macOS appearance' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => handleThemeModeChange(t.id)}
                      className={`p-4 rounded-xl text-left transition border cursor-pointer ${
                        themeMode === t.id
                          ? 'border-[#1ed760] bg-[#1ed760]/10 text-white font-bold'
                          : 'border-[#282828] bg-[#121212] text-[#888] hover:border-[#383838] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{t.label}</span>
                        {themeMode === t.id && <Check className="w-4 h-4 text-[#1ed760]" />}
                      </div>
                      <span className="text-[10px] text-[#666] block mt-1">{t.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Ambient Background Toggle */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Ambient Background Glow</h3>
                    <p className="text-xs text-[#888]">Displays dynamic luminous lighting behind albums and player views</p>
                  </div>
                </div>

                <button
                  onClick={handleAmbientBgToggle}
                  className={`w-12 h-7 rounded-full transition relative p-1 shrink-0 cursor-pointer ${
                    ambientBgEnabled ? 'bg-[#1ed760]' : 'bg-[#333]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition transform ${
                      ambientBgEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Ambient Aura Themes */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white">Ambient Aura Vignette</h3>
                  <p className="text-xs text-[#888] mt-0.5">Choose your favorite atmospheric ambient palette</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { id: 'default', name: 'Default Dark', color: '#121212', border: '#2a2a2a' },
                    { id: 'greenish', name: 'Emerald Aura', color: '#102a1b', border: '#1ed760' },
                    { id: 'midnight', name: 'Midnight Violet', color: '#1e1136', border: '#a855f7' },
                    { id: 'ocean', name: 'Deep Ocean', color: '#091c2c', border: '#38bdf8' },
                    { id: 'sunset', name: 'Cyber Sunset', color: '#2a0e1b', border: '#f43f5e' },
                  ].map((theme) => {
                    const isSelected = ambientTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        onClick={() => handleAmbientThemeSelect(theme.id)}
                        className={`p-3 rounded-xl border text-left transition relative flex flex-col justify-between h-20 cursor-pointer ${
                          isSelected
                            ? 'border-[#1ed760] shadow-lg shadow-[#1ed760]/20 ring-1 ring-[#1ed760]'
                            : 'border-[#282828] hover:border-[#444]'
                        }`}
                        style={{ backgroundColor: theme.color }}
                      >
                        <span className="text-[11px] font-bold text-white line-clamp-1">{theme.name}</span>
                        <div className="flex items-center justify-between mt-auto">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/20"
                            style={{ backgroundColor: theme.border }}
                          />
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#1ed760]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent Color Selection */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white">Accent Color</h3>
                  <p className="text-xs text-[#888] mt-0.5">Customize highlight and active control colors</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'green', name: 'OpenTrack Neon', hex: '#1ed760', bg: 'bg-[#1ed760]' },
                    { id: 'purple', name: 'Electric Violet', hex: '#a855f7', bg: 'bg-[#a855f7]' },
                    { id: 'blue', name: 'Cyan Sky', hex: '#38bdf8', bg: 'bg-[#38bdf8]' },
                  ].map((acc) => (
                    <button
                      key={acc.id}
                      onClick={() => handleAccentChange(acc.id)}
                      className={`p-4 rounded-xl text-left transition border flex items-center justify-between cursor-pointer ${
                        accentColor === acc.id
                          ? 'border-[#1ed760] bg-white/5 font-bold'
                          : 'border-[#282828] bg-[#121212] hover:border-[#383838]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-4 h-4 rounded-full ${acc.bg} shadow-md`} />
                        <span className="text-xs text-white font-semibold">{acc.name}</span>
                      </div>
                      {accentColor === acc.id && <Check className="w-4 h-4 text-[#1ed760]" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 6. ADVANCED CATEGORY                                     */}
          {/* ======================================================== */}
          {activeTab === 'advanced' && (
            <div className="space-y-4 md:space-y-5">
              {/* Launch at Login Toggle */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                    <SlidersHorizontal className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Launch at Login</h3>
                    <p className="text-xs text-[#888]">Automatically launch OpenTrack in the background when logging into macOS</p>
                  </div>
                </div>

                <button
                  onClick={handleLaunchAtLoginToggle}
                  className={`w-12 h-7 rounded-full transition relative p-1 shrink-0 cursor-pointer ${
                    launchAtLogin ? 'bg-[#1ed760]' : 'bg-[#333]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition transform ${
                      launchAtLogin ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Clear Playback History */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Clear Playback History</h3>
                    <p className="text-xs text-[#888]">Resets your list of recently played tracks and listening log</p>
                  </div>
                </div>

                <button
                  onClick={handleClearHistoryPrompt}
                  className="px-4 py-2 rounded-full bg-[#222] hover:bg-amber-600/20 hover:text-amber-300 text-white text-xs font-semibold transition border border-white/10 shrink-0 cursor-pointer"
                >
                  Clear History
                </button>
              </div>

              {/* Reset All Settings */}
              <div className="bg-[#181818] border border-red-500/20 rounded-2xl p-4 sm:p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Reset Settings to Defaults</h3>
                    <p className="text-xs text-[#888]">Restores audio, playback, and appearance settings back to original factory defaults</p>
                    <span className="text-[11px] text-[#1ed760] font-medium block mt-0.5">✓ Does NOT delete downloaded songs, liked songs, or playlists</span>
                  </div>
                </div>

                <button
                  onClick={handleResetSettingsPrompt}
                  className="px-4 py-2 rounded-full bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 text-xs font-semibold transition shrink-0 cursor-pointer"
                >
                  Reset Settings
                </button>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 7. ABOUT CATEGORY                                        */}
          {/* ======================================================== */}
          {activeTab === 'about' && (
            <div className="space-y-5 md:space-y-6">
              {/* App Brand & Version Card: Logo correctly resolved via ./logo.png with fallback */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-6 md:p-8 flex flex-col items-center text-center space-y-4">
                <div className="w-20 h-20 rounded-2xl bg-black border border-white/10 flex items-center justify-center shadow-2xl overflow-hidden p-2">
                  <img
                    src="./logo.png"
                    alt="OpenTrack"
                    loading="eager"
                    decoding="sync"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = './logo.png';
                    }}
                    className="w-full h-full object-contain"
                  />
                </div>

                <div>
                  <h3 className="text-2xl font-black text-white tracking-tight">OpenTrack</h3>
                  <p className="text-xs text-[#888] mt-1">High-Fidelity Music Streaming & Offline Player for macOS</p>
                  <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
                    <span className="text-[11px] font-mono font-bold bg-[#1ed760]/15 text-[#1ed760] px-3 py-1 rounded-full border border-[#1ed760]/30">
                      v2.0.0 Stable
                    </span>
                    <span className="text-[11px] font-mono text-[#888] bg-white/5 px-3 py-1 rounded-full border border-white/10">
                      Apple Silicon & Intel
                    </span>
                  </div>
                </div>
              </div>

              {/* System Engine Specifications */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#777]">Runtime Architecture</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-[#121212] p-3 rounded-xl border border-[#222]">
                    <span className="text-[#666] block text-[10px]">Framework</span>
                    <span className="text-white font-bold">Electron 45.0</span>
                  </div>
                  <div className="bg-[#121212] p-3 rounded-xl border border-[#222]">
                    <span className="text-[#666] block text-[10px]">UI Engine</span>
                    <span className="text-white font-bold">React 19.3</span>
                  </div>
                  <div className="bg-[#121212] p-3 rounded-xl border border-[#222]">
                    <span className="text-[#666] block text-[10px]">Stream Engine</span>
                    <span className="text-white font-bold">yt-dlp Core</span>
                  </div>
                  <div className="bg-[#121212] p-3 rounded-xl border border-[#222]">
                    <span className="text-[#666] block text-[10px]">Audio Codecs</span>
                    <span className="text-white font-bold">MP3, AAC, Opus</span>
                  </div>
                </div>
              </div>

              {/* Open-Source Licenses Button Card */}
              <div className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white">Open-Source Licenses</h3>
                  <p className="text-xs text-[#888]">OpenTrack is built on top of incredible open-source projects</p>
                </div>

                <button
                  onClick={() => setShowLicensesModal(true)}
                  className="px-4 py-2 rounded-full bg-[#1ed760] hover:bg-[#1bc454] text-black text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-lg shadow-[#1ed760]/20 cursor-pointer shrink-0"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>View Licenses</span>
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#181818] border border-[#333] rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                {confirmModal.isDestructive ? (
                  <AlertTriangle className="w-5 h-5 text-amber-400" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-[#1ed760]" />
                )}
                <span>{confirmModal.title}</span>
              </h3>
              <button
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="text-[#888] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#a7a7a7] leading-relaxed">
              {confirmModal.message}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 rounded-full bg-[#242424] hover:bg-[#303030] text-white text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (confirmModal.action) confirmModal.action();
                  setConfirmModal((prev) => ({ ...prev, isOpen: false }));
                }}
                className={`px-4 py-2 rounded-full text-xs font-bold transition shadow-lg cursor-pointer ${
                  confirmModal.isDestructive
                    ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/20'
                    : 'bg-[#1ed760] hover:bg-[#1bc454] text-black shadow-[#1ed760]/20'
                }`}
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Open-Source Licenses Modal */}
      {showLicensesModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#181818] border border-[#333] rounded-2xl max-w-2xl w-full max-h-[80vh] flex flex-col shadow-2xl animate-in fade-in zoom-in-95 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#282828] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#1ed760]" />
                  <span>Open-Source Licenses</span>
                </h3>
                <p className="text-[11px] text-[#888] mt-0.5">Libraries and dependencies powering OpenTrack</p>
              </div>
              <button
                onClick={() => setShowLicensesModal(false)}
                className="text-[#888] hover:text-white p-1 rounded-full hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {OPEN_SOURCE_LICENSES.map((lic, idx) => (
                <div key={idx} className="bg-[#121212] p-4 rounded-xl border border-[#222] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{lic.name}</span>
                    <span className="text-[10px] font-mono bg-white/10 text-white px-2 py-0.5 rounded">
                      {lic.license}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#888]">{lic.description}</p>
                  <div className="flex items-center justify-between pt-1 text-[10px] text-[#666]">
                    <span>Version: {lic.version}</span>
                    <span className="text-[#1ed760] hover:underline cursor-pointer">{lic.url}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-[#282828] bg-[#141414] flex justify-end">
              <button
                onClick={() => setShowLicensesModal(false)}
                className="px-5 py-2 rounded-full bg-[#1ed760] hover:bg-[#1bc454] text-black text-xs font-bold transition shadow-lg shadow-[#1ed760]/20 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
