import React, { useState, useRef } from 'react';
import { X, Music, Plus, PlusCircle, List, Check, FolderInput } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

const PRESET_COVERS = [
  {
    id: 'concert',
    label: 'Concert Neon',
    url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'sunset',
    label: 'Sunset Beach',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'nightsky',
    label: 'Milky Way',
    url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=500&auto=format&fit=crop&q=80',
  },
  {
    id: 'plants',
    label: 'Warm Sunlight',
    url: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=500&auto=format&fit=crop&q=80',
  },
];

export default function CreatePlaylistModal({ isOpen, onClose, onCreated, onSwitchToImport }) {
  const { createPlaylist } = useLibrary();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCover, setSelectedCover] = useState(PRESET_COVERS[0].url);
  const [customCover, setCustomCover] = useState(null);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      if (dataUrl) {
        setCustomCover(dataUrl);
        setSelectedCover(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const finalCover = selectedCover || PRESET_COVERS[0].url;
    const newPl = await createPlaylist(name.trim(), description.trim(), finalCover);

    setName('');
    setDescription('');
    setCustomCover(null);
    setSelectedCover(PRESET_COVERS[0].url);
    onClose();

    if (onCreated && newPl) onCreated(newPl.id);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-[#0b110e] border border-white/10 w-full max-w-[480px] rounded-2xl p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.85)] text-white relative overflow-hidden">
        {/* Subtle decorative vinyl & glowing aurora background */}
        <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full border border-white/5 bg-gradient-to-br from-[#1ed760]/15 via-black/40 to-transparent opacity-40 pointer-events-none flex items-center justify-center">
          <div className="w-32 h-32 rounded-full border border-white/5 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full border border-[#1ed760]/20 flex items-center justify-center">
              <div className="w-5 h-5 rounded-full bg-[#1ed760]/30" />
            </div>
          </div>
        </div>

        {/* Top Header */}
        <div className="flex items-start justify-between mb-6 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-[#1ed760]/30 to-[#0e4423]/70 border border-[#1ed760]/50 flex items-center justify-center text-[#1ed760] shadow-[0_0_20px_rgba(30,215,96,0.25)] shrink-0">
              <Music className="w-6 h-6 text-[#1ed760]" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Create New <span className="text-[#1ed760]">Playlist</span>
              </h2>
              <p className="text-xs text-[#9eb0a5] mt-0.5">
                Save and organize your favorite tracks in one place.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0 ml-2"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
          {/* Cover Selector Row */}
          <div>
            <label className="block text-xs font-semibold text-white/90 mb-2.5">
              Playlist Cover <span className="text-white/40 font-normal">(Optional)</span>
            </label>

            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Add Cover Button */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`w-17 h-17 sm:w-19 sm:h-19 rounded-xl border-2 border-dashed transition flex flex-col items-center justify-center cursor-pointer shrink-0 relative overflow-hidden ${
                  customCover && selectedCover === customCover
                    ? 'border-[#1ed760] ring-2 ring-[#1ed760] shadow-[0_0_15px_rgba(30,215,96,0.35)]'
                    : 'border-white/20 hover:border-[#1ed760] bg-white/[0.03] text-white/70 hover:text-white'
                }`}
                title="Upload custom cover photo"
              >
                {customCover ? (
                  <>
                    <img
                      src={customCover}
                      alt="Uploaded cover"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#1ed760] flex items-center justify-center">
                      <Check className="w-3 h-3 text-black stroke-[3]" />
                    </div>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-5 h-5 mb-1" />
                    <span className="text-[10px] font-semibold text-center leading-tight">
                      Add<br />Cover
                    </span>
                  </>
                )}
              </div>

              {/* Preset Covers */}
              {PRESET_COVERS.map((preset) => {
                const isSelected = selectedCover === preset.url;
                return (
                  <div
                    key={preset.id}
                    onClick={() => setSelectedCover(preset.url)}
                    className={`w-17 h-17 sm:w-19 sm:h-19 rounded-xl overflow-hidden cursor-pointer shrink-0 transition relative group ${
                      isSelected
                        ? 'ring-2 ring-[#1ed760] scale-105 shadow-[0_0_15px_rgba(30,215,96,0.4)]'
                        : 'opacity-85 hover:opacity-100 hover:scale-[1.03]'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="w-full h-full object-cover"
                    />
                    {isSelected && (
                      <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#1ed760] flex items-center justify-center shadow">
                        <Check className="w-3 h-3 text-black stroke-[3]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Playlist Name Input */}
          <div>
            <label className="block text-xs font-semibold text-white/90 mb-1.5">
              Playlist Name
            </label>
            <div className="relative flex items-center bg-[#101713] border border-[#1ed760] rounded-xl px-3.5 py-2.5 shadow-inner transition focus-within:shadow-[0_0_12px_rgba(30,215,96,0.25)]">
              <Music className="w-4 h-4 text-[#1ed760] shrink-0 mr-3" />
              <input
                type="text"
                required
                autoFocus
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Awesome Playlist"
                className="w-full bg-transparent text-sm text-white placeholder-white/30 outline-none font-medium"
              />
              <span className="text-[11px] text-white/40 font-mono shrink-0 ml-2">
                {name.length}/50
              </span>
            </div>
          </div>

          {/* Description Textarea */}
          <div>
            <label className="block text-xs font-semibold text-white/90 mb-1.5">
              Description <span className="text-white/40 font-normal">(Optional)</span>
            </label>
            <div className="relative flex items-start bg-[#101713] border border-white/10 focus-within:border-white/30 rounded-xl p-3.5 transition">
              <List className="w-4 h-4 text-white/40 shrink-0 mt-0.5 mr-2.5" />
              <div className="flex-1">
                <textarea
                  rows={3}
                  maxLength={200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell us about your playlist...&#10;(e.g. Study vibes, Workout hits, Chill evenings)"
                  className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-white/30 outline-none resize-none leading-relaxed"
                />
                <span className="text-[11px] text-white/40 font-mono block text-right mt-1">
                  {description.length}/200
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-full text-xs sm:text-sm font-bold bg-[#141d18] hover:bg-[#1f2d25] text-white/90 transition text-center border border-white/5 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="flex-1 py-3 rounded-full text-xs sm:text-sm font-extrabold bg-[#1ed760] hover:bg-[#1db954] text-black transition flex items-center justify-center gap-1.5 shadow-[0_4px_20px_rgba(30,215,96,0.35)] hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <Plus className="w-4 h-4 text-black stroke-[3]" />
              <span>Create Playlist</span>
            </button>
          </div>

          {onSwitchToImport && (
            <div className="pt-2 text-center border-t border-white/5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToImport();
                }}
                className="text-xs text-[#1ed760] hover:underline font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <FolderInput className="w-3.5 h-3.5" />
                <span>Import from Spotify, YouTube, Apple Music, or file</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
