import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import BottomNavbar from './components/BottomNavbar';
import Player from './components/Player';
import FullPlayerView from './components/FullPlayerView';
import QueueDrawer from './components/QueueDrawer';
import LyricsView from './components/LyricsView';
import CreatePlaylistModal from './components/CreatePlaylistModal';
import ImportPlaylistModal from './components/ImportPlaylistModal';
import AudioRecognitionModal from './components/AudioRecognitionModal';
import PullToRefresh from './components/PullToRefresh';
import { App as CapApp } from '@capacitor/app';
import { apiBridge } from './services/apiBridge';

import HomeView from './pages/HomeView';
import SearchView from './pages/SearchView';
import DownloadedView from './pages/DownloadedView';
import LikedSongsView from './pages/LikedSongsView';
import PlaylistView from './pages/PlaylistView';
import LibraryView from './pages/LibraryView';
import SettingsView from './pages/SettingsView';
import RecentsView from './pages/RecentsView';

import { useLibrary } from './context/LibraryContext';

export default function App() {
  const [currentView, setCurrentView] = useState('home');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [viewHistory, setViewHistory] = useState([{ view: 'home', playlistId: null }]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasMoreResults, setHasMoreResults] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [isLyricsOpen, setIsLyricsOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isRecognitionModalOpen, setIsRecognitionModalOpen] = useState(false);
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);
  const [ambientTheme, setAmbientTheme] = useState(() => localStorage.getItem('opentrack_ambient_theme') || 'default');
  const [theme, setTheme] = useState(() => localStorage.getItem('opentrack_theme') || 'dark');
  const [accentColor, setAccentColor] = useState(() => localStorage.getItem('opentrack_accent_color') || 'green');
  const [ambientBgEnabled, setAmbientBgEnabled] = useState(() => {
    const saved = localStorage.getItem('opentrack_ambient_bg_enabled');
    return saved !== null ? saved === 'true' : true;
  });
  const [isSystemDark, setIsSystemDark] = useState(() => !window.matchMedia('(prefers-color-scheme: light)').matches);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const listener = (e) => setIsSystemDark(!e.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  const isDark = theme === 'dark' || (theme === 'system' && isSystemDark);

  const api = apiBridge;
  const { refreshLibrary, refreshPlaylists, refreshLikedSongs } = useLibrary();

  useEffect(() => {
    apiBridge.getSettings().then((s) => {
      if (!s) return;
      if (s.ambientTheme) {
        setAmbientTheme(s.ambientTheme);
        try { localStorage.setItem('opentrack_ambient_theme', s.ambientTheme); } catch {}
      }
      if (s.theme) {
        setTheme(s.theme);
        try { localStorage.setItem('opentrack_theme', s.theme); } catch {}
      }
      if (s.accentColor) {
        setAccentColor(s.accentColor);
        try { localStorage.setItem('opentrack_accent_color', s.accentColor); } catch {}
      }
      if (typeof s.ambientBackground === 'boolean') {
        setAmbientBgEnabled(s.ambientBackground);
        try { localStorage.setItem('opentrack_ambient_bg_enabled', String(s.ambientBackground)); } catch {}
      }
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const hex = accentColor === 'purple' ? '#a855f7' : accentColor === 'blue' ? '#38bdf8' : '#1ed760';
    root.style.setProperty('--accent-color', hex);

    root.classList.toggle('light-theme', !isDark);
  }, [theme, accentColor, isDark]);

  const handleRefresh = async () => {
    if (currentView === 'search' && searchQuery) {
      await handlePerformSearch(searchQuery);
    } else {
      await Promise.allSettled([
        refreshLibrary?.(),
        refreshPlaylists?.(),
        refreshLikedSongs?.(),
      ]);
    }
  };

  const navigateTo = (view, playlistId = null) => {
    const targetPlaylistId = view === 'playlist' ? (playlistId || selectedPlaylistId) : null;
    if (playlistId) setSelectedPlaylistId(playlistId);
    setCurrentView(view);

    setViewHistory((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.view === view && top.playlistId === targetPlaylistId) {
        return prev;
      }
      return [...prev, { view, playlistId: targetPlaylistId }];
    });
  };

  const goBack = () => {
    setViewHistory((prev) => {
      if (prev.length <= 1) return prev;
      const nextHistory = [...prev];
      nextHistory.pop(); // remove current view
      const target = nextHistory[nextHistory.length - 1];
      if (target) {
        setCurrentView(target.view);
        setSelectedPlaylistId(target.playlistId || null);
      }
      return nextHistory;
    });
  };

  // Android hardware back button listener
  useEffect(() => {
    let sub;
    try {
      CapApp.addListener('backButton', () => {
        if (isFullPlayerOpen) {
          setIsFullPlayerOpen(false);
        } else if (isLyricsOpen) {
          setIsLyricsOpen(false);
        } else if (isQueueOpen) {
          setIsQueueOpen(false);
        } else if (isCreateModalOpen) {
          setIsCreateModalOpen(false);
        } else if (isImportModalOpen) {
          setIsImportModalOpen(false);
        } else if (isRecognitionModalOpen) {
          setIsRecognitionModalOpen(false);
        } else if (viewHistory.length > 1) {
          goBack();
        } else {
          CapApp.exitApp();
        }
      }).then((h) => { sub = h; });
    } catch (e) {}

    return () => {
      if (sub && typeof sub.remove === 'function') sub.remove();
    };
  }, [isFullPlayerOpen, isLyricsOpen, isQueueOpen, isCreateModalOpen, isImportModalOpen, isRecognitionModalOpen, viewHistory]);

  // macOS Application Menu navigation listener (e.g. Preferences -> settings)
  useEffect(() => {
    if (!window.electronAPI?.onNavigateView) return;
    const cleanup = window.electronAPI.onNavigateView((view) => {
      if (view) navigateTo(view);
    });
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, []);

  const handlePerformSearch = async (query) => {
    if (!query || !query.trim() || !api) return;
    setSearchQuery(query);
    setIsSearching(true);
    setHasMoreResults(true);
    navigateTo('search');
    try {
      const results = await api.searchTracks(query, 20, 0);
      setSearchResults(results || []);
      setHasMoreResults(Boolean(results && results.length >= 20));
    } catch (err) {
      console.error('Search error:', err);
      setSearchResults([]);
      setHasMoreResults(false);
    } finally {
      setIsSearching(false);
    }
  };

  const handleLoadMore = async () => {
    if (!searchQuery || !searchQuery.trim() || !api || isLoadingMore || !hasMoreResults) return;
    setIsLoadingMore(true);
    try {
      const offset = searchResults.length;
      const nextBatch = await api.searchTracks(searchQuery, 20, offset);
      if (nextBatch && nextBatch.length > 0) {
        const existingIds = new Set(searchResults.map((t) => t.id));
        const uniqueNext = nextBatch.filter((t) => !existingIds.has(t.id));
        setSearchResults((prev) => [...prev, ...uniqueNext]);
        // If we received fewer results than requested, we reached the end
        setHasMoreResults(nextBatch.length >= 10);
      } else {
        setHasMoreResults(false);
      }
    } catch (err) {
      console.error('Load more error:', err);
      setHasMoreResults(false);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden select-none transition-colors duration-300 ${isDark ? 'bg-black text-white' : 'bg-[#f4f5f7] text-[#111827]'}`}>
      {/* Top Main Workspace: Sidebar + Content (+ optional Queue) */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          currentView={currentView}
          setView={navigateTo}
          selectedPlaylistId={selectedPlaylistId}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onOpenImportModal={() => setIsImportModalOpen(true)}
          ambientTheme={ambientTheme}
          isDark={isDark}
        />

        {/* Main Content Area */}
        <div
          className={`flex-1 flex flex-col min-w-0 overflow-hidden relative transition-colors duration-500 ${
            !isDark
              ? 'bg-[#f8f9fb]'
              : ambientBgEnabled && ambientTheme === 'greenish'
              ? 'bg-[#060e0a]'
              : ambientBgEnabled && ambientTheme === 'midnight'
              ? 'bg-[#0a0711]'
              : ambientBgEnabled && ambientTheme === 'ocean'
              ? 'bg-[#050d14]'
              : ambientBgEnabled && ambientTheme === 'sunset'
              ? 'bg-[#0d050a]'
              : 'bg-[#121212]'
          }`}
        >
          {/* Subtle Ambient Aurora Vignettes */}
          {ambientBgEnabled && !isDark && (
            <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
              <div className="absolute -top-32 -left-20 w-[420px] h-[420px] rounded-full bg-[#10b981]/10 blur-[130px]" />
              <div className="absolute top-1/4 right-0 w-[500px] h-[500px] rounded-full bg-[#059669]/6 blur-[140px]" />
            </div>
          )}
          {ambientBgEnabled && isDark && ambientTheme === 'greenish' && (
            <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
              <div className="absolute -top-32 -left-20 w-[420px] h-[420px] rounded-full bg-[#1ed760]/12 blur-[110px]" />
              <div className="absolute top-1/4 right-0 w-[500px] h-[500px] rounded-full bg-[#1db954]/8 blur-[130px]" />
              <div className="absolute bottom-10 left-1/3 w-80 h-80 rounded-full bg-[#0d4a25]/15 blur-[90px]" />
            </div>
          )}
          {ambientBgEnabled && isDark && ambientTheme === 'midnight' && (
            <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
              <div className="absolute -top-32 -left-20 w-[420px] h-[420px] rounded-full bg-purple-600/12 blur-[110px]" />
              <div className="absolute top-1/4 right-0 w-[500px] h-[500px] rounded-full bg-indigo-600/10 blur-[130px]" />
              <div className="absolute bottom-10 left-1/3 w-80 h-80 rounded-full bg-violet-900/15 blur-[90px]" />
            </div>
          )}
          {ambientBgEnabled && isDark && ambientTheme === 'ocean' && (
            <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
              <div className="absolute -top-32 -left-20 w-[420px] h-[420px] rounded-full bg-cyan-500/12 blur-[110px]" />
              <div className="absolute top-1/4 right-0 w-[500px] h-[500px] rounded-full bg-blue-600/10 blur-[130px]" />
              <div className="absolute bottom-10 left-1/3 w-80 h-80 rounded-full bg-sky-900/15 blur-[90px]" />
            </div>
          )}
          {ambientBgEnabled && isDark && ambientTheme === 'sunset' && (
            <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
              <div className="absolute -top-32 -left-20 w-[420px] h-[420px] rounded-full bg-rose-600/12 blur-[110px]" />
              <div className="absolute top-1/4 right-0 w-[500px] h-[500px] rounded-full bg-amber-500/9 blur-[130px]" />
              <div className="absolute bottom-10 left-1/3 w-80 h-80 rounded-full bg-pink-900/15 blur-[90px]" />
            </div>
          )}

          <Navbar
            currentView={currentView}
            setView={navigateTo}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onPerformSearch={handlePerformSearch}
            canGoBack={viewHistory.length > 1}
            goBack={goBack}
            onOpenRecognitionModal={() => setIsRecognitionModalOpen(true)}
            ambientTheme={ambientTheme}
            isDark={isDark}
          />

          {/* View Router with Native Drag-Down Pull to Refresh */}
          <PullToRefresh onRefresh={handleRefresh} className="flex-1 flex flex-col overflow-hidden relative">
            <main className="flex-1 flex flex-col overflow-hidden relative">
              {currentView === 'home' && (
                <HomeView
                  setView={navigateTo}
                  setSelectedPlaylistId={(id) => navigateTo('playlist', id)}
                  onSearch={handlePerformSearch}
                />
              )}

              {currentView === 'search' && (
                <SearchView
                  searchQuery={searchQuery}
                  searchResults={searchResults}
                  isSearching={isSearching}
                  onSearch={handlePerformSearch}
                  onLoadMore={handleLoadMore}
                  isLoadingMore={isLoadingMore}
                  hasMoreResults={hasMoreResults}
                />
              )}

              {currentView === 'downloaded' && (
                <DownloadedView setView={navigateTo} />
              )}

              {currentView === 'liked' && (
                <LikedSongsView setView={navigateTo} />
              )}

              {currentView === 'recents' && (
                <RecentsView setView={navigateTo} />
              )}

              {currentView === 'playlist' && (
                <PlaylistView
                  playlistId={selectedPlaylistId}
                  setView={navigateTo}
                />
              )}

              {currentView === 'library' && (
                <LibraryView
                  setView={navigateTo}
                  onOpenCreateModal={() => setIsCreateModalOpen(true)}
                  onOpenImportModal={() => setIsImportModalOpen(true)}
                />
              )}

              {currentView === 'settings' && (
                <SettingsView
                  ambientTheme={ambientTheme}
                  onThemeChange={setAmbientTheme}
                  themeMode={theme}
                  onThemeModeChange={setTheme}
                  accentColor={accentColor}
                  onAccentColorChange={setAccentColor}
                  ambientBgEnabled={ambientBgEnabled}
                  onAmbientBgToggle={setAmbientBgEnabled}
                  isDark={isDark}
                />
              )}
            </main>
          </PullToRefresh>
        </div>

        {/* Slide-in Queue Drawer */}
        <QueueDrawer
          isOpen={isQueueOpen}
          onClose={() => setIsQueueOpen(false)}
        />
      </div>

      {/* Lyrics Overlay */}
      <LyricsView
        isOpen={isLyricsOpen}
        onClose={() => setIsLyricsOpen(false)}
        onOpenSettings={() => {
          setIsLyricsOpen(false);
          setIsFullPlayerOpen(false);
          navigateTo('settings');
        }}
      />

      {/* Bottom Persistent Player Bar (Hidden when standalone lyrics modal is open) */}
      {!isLyricsOpen && (
        <Player
          onToggleLyrics={() => setIsLyricsOpen((prev) => !prev)}
          isLyricsOpen={isLyricsOpen}
          onToggleQueue={() => setIsQueueOpen((prev) => !prev)}
          isQueueOpen={isQueueOpen}
          onExpandPlayer={() => setIsFullPlayerOpen((prev) => !prev)}
          isExpandedPlayer={isFullPlayerOpen}
          isDark={isDark}
        />
      )}

      {/* Mobile Bottom Navigation Bar (< md) */}
      <BottomNavbar
        currentView={currentView}
        setView={navigateTo}
      />

      {/* Expanded Full Player View (covers app window without changing Mac window size) */}
      <FullPlayerView
        isOpen={isFullPlayerOpen}
        onClose={() => setIsFullPlayerOpen(false)}
        onOpenSettings={() => {
          setIsLyricsOpen(false);
          setIsFullPlayerOpen(false);
          navigateTo('settings');
        }}
      />

      {/* Create Playlist Modal */}
      <CreatePlaylistModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={(newId) => navigateTo('playlist', newId)}
        onSwitchToImport={() => {
          setIsCreateModalOpen(false);
          setIsImportModalOpen(true);
        }}
      />

      {/* Import Playlist Modal */}
      <ImportPlaylistModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImported={(newId) => navigateTo('playlist', newId)}
        onSwitchToCreate={() => {
          setIsImportModalOpen(false);
          setIsCreateModalOpen(true);
        }}
      />

      {/* Audio Recognition Modal */}
      <AudioRecognitionModal
        isOpen={isRecognitionModalOpen}
        onClose={() => setIsRecognitionModalOpen(false)}
      />
    </div>
  );
}
