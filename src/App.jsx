import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Player from './components/Player';
import FullPlayerView from './components/FullPlayerView';
import QueueDrawer from './components/QueueDrawer';
import LyricsView from './components/LyricsView';
import CreatePlaylistModal from './components/CreatePlaylistModal';

import HomeView from './pages/HomeView';
import SearchView from './pages/SearchView';
import DownloadedView from './pages/DownloadedView';
import LikedSongsView from './pages/LikedSongsView';
import PlaylistView from './pages/PlaylistView';
import SettingsView from './pages/SettingsView';

import { useLibrary } from './context/LibraryContext';

export default function App() {
  const [currentView, setCurrentView] = useState('home');
  const [viewHistory, setViewHistory] = useState(['home']);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  const [isLyricsOpen, setIsLyricsOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);

  const api = window.electronAPI;

  const navigateTo = (view, playlistId = null) => {
    if (playlistId) setSelectedPlaylistId(playlistId);
    setCurrentView(view);
    setViewHistory((prev) => [...prev, view]);
  };

  const goBack = () => {
    if (viewHistory.length > 1) {
      const nextHistory = [...viewHistory];
      nextHistory.pop(); // remove current
      const prevView = nextHistory[nextHistory.length - 1];
      setViewHistory(nextHistory);
      setCurrentView(prevView);
    }
  };

  const handlePerformSearch = async (query) => {
    if (!query || !query.trim() || !api) return;
    setIsSearching(true);
    setCurrentView('search');
    try {
      const results = await api.searchTracks(query);
      setSearchResults(results || []);
    } catch (err) {
      console.error('Search error:', err);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-black text-white overflow-hidden select-none">
      {/* Top Main Workspace: Sidebar + Content (+ optional Queue) */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          currentView={currentView}
          setView={navigateTo}
          setSelectedPlaylistId={(id) => navigateTo('playlist', id)}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#121212] overflow-hidden relative">
          <Navbar
            currentView={currentView}
            setView={navigateTo}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onPerformSearch={handlePerformSearch}
            canGoBack={viewHistory.length > 1}
            goBack={goBack}
          />

          {/* View Router */}
          <main className="flex-1 flex flex-col overflow-hidden relative">
            {currentView === 'home' && (
              <HomeView
                setView={navigateTo}
                setSelectedPlaylistId={(id) => navigateTo('playlist', id)}
              />
            )}

            {currentView === 'search' && (
              <SearchView
                searchQuery={searchQuery}
                searchResults={searchResults}
                isSearching={isSearching}
                onSearch={handlePerformSearch}
              />
            )}

            {currentView === 'downloaded' && (
              <DownloadedView setView={navigateTo} />
            )}

            {currentView === 'liked' && (
              <LikedSongsView setView={navigateTo} />
            )}

            {currentView === 'playlist' && (
              <PlaylistView
                playlistId={selectedPlaylistId}
                setView={navigateTo}
              />
            )}

            {currentView === 'library' && (
              <DownloadedView setView={navigateTo} />
            )}

            {currentView === 'settings' && (
              <SettingsView />
            )}
          </main>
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
      />

      {/* Bottom Persistent Player Bar */}
      <Player
        onToggleLyrics={() => setIsLyricsOpen((prev) => !prev)}
        isLyricsOpen={isLyricsOpen}
        onToggleQueue={() => setIsQueueOpen((prev) => !prev)}
        isQueueOpen={isQueueOpen}
        onExpandPlayer={() => setIsFullPlayerOpen((prev) => !prev)}
        isExpandedPlayer={isFullPlayerOpen}
      />

      {/* Expanded Full Player View (covers app window without changing Mac window size) */}
      <FullPlayerView
        isOpen={isFullPlayerOpen}
        onClose={() => setIsFullPlayerOpen(false)}
      />

      {/* Create Playlist Modal */}
      <CreatePlaylistModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={(newId) => navigateTo('playlist', newId)}
      />
    </div>
  );
}
