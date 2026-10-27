import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  WifiOff,
  ArrowDownToLine,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

export default function Navbar({
  currentView,
  setView,
  searchQuery,
  setSearchQuery,
  onPerformSearch,
  canGoBack,
  goBack,
}) {
  const { isOfflineOnly, downloadProgressMap, isDownloadingAny } = useLibrary();

  // Calculate active downloads summary
  const activeDownloads = Object.values(downloadProgressMap);
  const currentDownloading = activeDownloads.length > 0 ? activeDownloads[0] : null;

  return (
    <header className="h-16 flex items-center justify-between px-6 bg-[#121212]/90 backdrop-blur sticky top-0 z-30 drag-region select-none border-b border-[#202020]">
      {/* Navigation Arrows */}
      <div className="flex items-center gap-3 no-drag">
        <button
          onClick={goBack}
          disabled={!canGoBack}
          className={`w-8 h-8 rounded-full bg-black/60 flex items-center justify-center transition ${
            canGoBack ? 'text-white hover:bg-black/90 cursor-pointer' : 'text-[#555] cursor-not-allowed'
          }`}
          title="Go back"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Search input in navbar if search view or global quick search */}
        <div className="relative w-80">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#a7a7a7]">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (currentView !== 'search') setView('search');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onPerformSearch(searchQuery);
            }}
            placeholder="What do you want to play or download?"
            className="w-full bg-[#242424] text-white text-xs rounded-full pl-9 pr-8 py-2.5 focus:outline-none focus:ring-2 focus:ring-white transition placeholder-[#757575] hover:bg-[#2a2a2a]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#a7a7a7] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Center status indicators */}
      <div className="flex items-center gap-3 no-drag">
        {isOfflineOnly && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs font-semibold border border-amber-500/30 animate-pulse">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Offline Mode Active</span>
          </div>
        )}

        {isDownloadingAny && currentDownloading && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#1db954]/20 border border-[#1db954]/40 text-[#1db954] text-xs font-medium">
            <ArrowDownToLine className="w-3.5 h-3.5 animate-bounce" />
            <span>
              Downloading: {Math.round(currentDownloading.progress || 0)}%
              {currentDownloading.speed ? ` (${currentDownloading.speed})` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3 no-drag">
        <button
          onClick={() => setView('settings')}
          className={`p-2 rounded-full transition ${
            currentView === 'settings'
              ? 'text-white bg-[#282828]'
              : 'text-[#b3b3b3] hover:text-white hover:bg-[#242424]'
          }`}
          title="App Settings & Storage"
        >
          <Settings className="w-5 h-5" />
        </button>

        {/* User Avatar pill */}
        <div className="flex items-center gap-2 bg-[#1f1f1f] hover:bg-[#2a2a2a] pl-1 pr-3 py-1 rounded-full cursor-pointer transition border border-white/5">
          <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#1db954] to-emerald-400 flex items-center justify-center font-bold text-xs text-black">
            D
          </div>
          <span className="text-xs font-semibold text-white">Dipufy Mac</span>
        </div>
      </div>
    </header>
  );
}
