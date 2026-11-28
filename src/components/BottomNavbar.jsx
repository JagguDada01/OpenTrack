import React from 'react';
import { Home, Search, Library, ArrowDownToLine } from 'lucide-react';

export default function BottomNavbar({ currentView, setView }) {
  const tabs = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'library', label: 'Playlists', icon: Library },
    { id: 'downloaded', label: 'Downloads', icon: ArrowDownToLine },
  ];

  return (
    <nav className="md:hidden flex items-center justify-around bg-[#121212]/95 backdrop-blur-lg border-t border-[#242424] px-2 pt-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)] select-none z-30">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = currentView === tab.id || (tab.id === 'library' && currentView === 'playlist');

        return (
          <button
            key={tab.id}
            onClick={() => setView(tab.id)}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition-all active:scale-95 cursor-pointer ${
              isActive ? 'text-[#1db954]' : 'text-[#8e8e93] hover:text-white'
            }`}
          >
            <Icon className={`w-[22px] h-[22px] transition-transform ${isActive ? 'scale-110 text-[#1db954]' : ''}`} />
            <span className={`text-[11px] mt-1 tracking-tight ${isActive ? 'font-bold text-white' : 'font-medium'}`}>
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
