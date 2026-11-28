import React from 'react';
import { X, Trash2, Play, Volume2 } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export default function QueueDrawer({ isOpen, onClose }) {
  const { currentTrack, queue, queueIndex, playTrack, removeFromQueue, clearQueue } = usePlayer();

  if (!isOpen) return null;

  const upcomingTracks = queue.slice(queueIndex + 1);

  return (
    <aside className="fixed xl:relative right-0 top-0 bottom-[64px] md:bottom-[74px] xl:bottom-0 w-80 max-w-[85vw] bg-[#141414]/95 backdrop-blur-xl border-l border-[#282828] flex flex-col h-auto xl:h-full z-50 xl:z-20 select-none shadow-2xl shrink-0 animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="p-4 flex items-center justify-between border-b border-[#282828]">
        <h2 className="font-bold text-white text-base">Queue</h2>
        <div className="flex items-center gap-2">
          {upcomingTracks.length > 0 && (
            <button
              onClick={clearQueue}
              className="text-xs text-[#a7a7a7] hover:text-white transition px-2 py-1 rounded hover:bg-[#282828]"
              title="Clear queue"
            >
              Clear
            </button>
          )}
          <button
            onClick={onClose}
            className="text-[#a7a7a7] hover:text-white p-1 rounded hover:bg-[#282828] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Now Playing section */}
        {currentTrack && (
          <div>
            <h3 className="text-xs font-bold text-[#a7a7a7] uppercase tracking-wider mb-2">
              Now Playing
            </h3>
            <div className="flex items-center gap-3 p-2 bg-[#282828] rounded-lg">
              <img
                src={currentTrack.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=80'}
                alt={currentTrack.title}
                className="w-12 h-12 rounded object-cover shadow"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white text-sm truncate text-[#1db954]">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-[#a7a7a7] truncate">{currentTrack.artist}</p>
              </div>
              <Volume2 className="w-4 h-4 text-[#1db954] shrink-0 mr-1" />
            </div>
          </div>
        )}

        {/* Next in Queue */}
        <div>
          <h3 className="text-xs font-bold text-[#a7a7a7] uppercase tracking-wider mb-2">
            Next Up {upcomingTracks.length > 0 ? `(${upcomingTracks.length})` : ''}
          </h3>

          {upcomingTracks.length === 0 ? (
            <div className="text-center py-8 text-[#777] text-xs">
              <p>Queue is empty.</p>
              <p className="mt-1 text-[#555]">Add songs from search or playlists to line them up.</p>
            </div>
          ) : (
            <div className="space-y-1">
              {upcomingTracks.map((track, i) => {
                const actualIndex = queueIndex + 1 + i;
                return (
                  <div
                    key={`${track.id}-${actualIndex}`}
                    className="group flex items-center justify-between p-2 rounded hover:bg-[#202020] transition cursor-pointer"
                    onClick={() => playTrack(track)}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <img
                        src={track.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=80'}
                        alt={track.title}
                        className="w-9 h-9 rounded object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-white text-xs truncate group-hover:text-[#1db954]">
                          {track.title}
                        </p>
                        <p className="text-[11px] text-[#a7a7a7] truncate">{track.artist}</p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFromQueue(actualIndex);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-[#777] hover:text-red-400 p-1 transition"
                      title="Remove from queue"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
