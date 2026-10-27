import React from 'react';
import { Play, ArrowDownToLine, Trash2, ListMusic } from 'lucide-react';
import SongRow from '../components/SongRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export default function PlaylistView({ playlistId, setView }) {
  const { playlists, downloadTrack, isDownloaded, deletePlaylist } = useLibrary();
  const { playTrack } = usePlayer();

  const playlist = playlists.find((p) => p.id === playlistId);

  if (!playlist) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#777]">
        <p>Playlist not found.</p>
        <button
          onClick={() => setView('home')}
          className="mt-4 px-4 py-2 rounded-full bg-[#242424] text-white text-xs font-semibold"
        >
          Return to Home
        </button>
      </div>
    );
  }

  const tracks = playlist.tracks || [];

  const handlePlayAll = () => {
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    }
  };

  const handleDownloadAll = () => {
    tracks.forEach((t) => {
      if (!isDownloaded(t.id)) {
        downloadTrack(t);
      }
    });
  };

  return (
    <div className="flex-1 overflow-y-auto select-none">
      {/* Hero Header */}
      <div className="bg-gradient-to-b from-[#2b3a42] via-[#1a2327] to-[#121212] px-8 pt-8 pb-6">
        <div className="flex items-end gap-6">
          {playlist.cover ? (
            <img
              src={playlist.cover}
              alt={playlist.name}
              className="w-48 h-48 rounded-xl object-cover shadow-2xl shrink-0"
            />
          ) : (
            <div className="w-48 h-48 rounded-xl bg-[#282828] shadow-2xl flex items-center justify-center shrink-0">
              <ListMusic className="w-20 h-20 text-[#a7a7a7]" />
            </div>
          )}

          <div className="space-y-2">
            <span className="text-xs uppercase font-extrabold tracking-wider text-slate-300">
              Playlist
            </span>
            <h1 className="text-5xl font-black text-white tracking-tight">
              {playlist.name}
            </h1>
            {playlist.description && (
              <p className="text-xs text-white/70 max-w-xl">
                {playlist.description}
              </p>
            )}
            <div className="flex items-center gap-3 text-xs text-[#d1d5db] pt-1">
              <span className="font-bold text-white">Dipufy</span>
              <span>•</span>
              <span>{tracks.length} songs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-8 py-6 space-y-6">
        {/* Actions Bar */}
        <div className="flex items-center gap-4">
          <button
            onClick={handlePlayAll}
            disabled={tracks.length === 0}
            className="w-14 h-14 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition disabled:opacity-40"
            title="Play playlist"
          >
            <Play className="w-6 h-6 fill-black ml-0.5" />
          </button>

          {tracks.length > 0 && (
            <button
              onClick={handleDownloadAll}
              className="px-4 py-2.5 rounded-full bg-[#242424] hover:bg-[#2e2e2e] text-white text-xs font-semibold flex items-center gap-2 transition border border-white/10"
              title="Download all songs in this playlist for offline listening"
            >
              <ArrowDownToLine className="w-4 h-4 text-[#1db954]" />
              <span>Download Playlist Offline</span>
            </button>
          )}

          {playlist.id.startsWith('pl_') && (
            <button
              onClick={() => {
                if (confirm(`Delete playlist "${playlist.name}"?`)) {
                  deletePlaylist(playlist.id);
                  setView('home');
                }
              }}
              className="text-[#a7a7a7] hover:text-red-400 p-2 rounded-full hover:bg-[#282828] transition"
              title="Delete Playlist"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Songs List */}
        {tracks.length === 0 ? (
          <div className="text-center py-20 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#181818] flex items-center justify-center mx-auto text-[#777]">
              <ListMusic className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">This playlist is empty</h3>
              <p className="text-xs text-[#a7a7a7] mt-1 max-w-sm mx-auto">
                Search for songs and add them using the three-dot menu on any track.
              </p>
            </div>
            <button
              onClick={() => setView('search')}
              className="px-6 py-2.5 rounded-full bg-white text-black font-bold text-xs hover:scale-105 active:scale-95 transition"
            >
              Find songs
            </button>
          </div>
        ) : (
          <div>
            <div className="grid grid-cols-[16px_4fr_3fr_2fr_minmax(120px,1fr)] gap-4 px-4 py-2 text-xs font-semibold text-[#a7a7a7] border-b border-[#282828] uppercase tracking-wider">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span>Status</span>
              <span className="text-right">Duration</span>
            </div>
            <div className="divide-y divide-transparent mt-2">
              {tracks.map((t, idx) => (
                <SongRow
                  key={t.id}
                  track={t}
                  index={idx}
                  playlist={tracks}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
