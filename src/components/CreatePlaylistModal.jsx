import React, { useState } from 'react';
import { X, Music } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

export default function CreatePlaylistModal({ isOpen, onClose, onCreated }) {
  const { createPlaylist } = useLibrary();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const newPl = await createPlaylist(name, description);
    setName('');
    setDescription('');
    onClose();
    if (onCreated && newPl) onCreated(newPl.id);
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#282828] border border-[#3e3e3e] w-full max-w-md rounded-xl p-6 shadow-2xl text-white relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#a7a7a7] hover:text-white transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-[#1db954]/20 border border-[#1db954]/40 flex items-center justify-center text-[#1db954]">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">New Playlist</h2>
            <p className="text-xs text-[#a7a7a7]">Create a collection of your favorite tracks</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#a7a7a7] uppercase mb-1">
              Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Awesome Playlist"
              className="w-full bg-[#3e3e3e] border border-transparent focus:border-[#1db954] rounded-md px-3 py-2 text-sm text-white focus:outline-none transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#a7a7a7] uppercase mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add an optional description"
              className="w-full bg-[#3e3e3e] border border-transparent focus:border-[#1db954] rounded-md px-3 py-2 text-sm text-white focus:outline-none transition resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold hover:text-white text-[#a7a7a7] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-full text-xs font-bold bg-[#1db954] text-black hover:scale-105 active:scale-95 transition"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
