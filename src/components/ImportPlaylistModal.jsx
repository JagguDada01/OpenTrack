import React, { useState, useRef } from 'react';
import {
  X,
  Link as LinkIcon,
  Upload,
  FileText,
  Music,
  Check,
  AlertCircle,
  Loader2,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Search,
  CheckSquare,
  Square,
  Image as ImageIcon,
  FolderInput,
  Info
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { apiBridge, parsePlaylistFileOrText } from '../services/apiBridge';

const SAMPLE_TEXT = `Coldplay - Yellow
Queen - Bohemian Rhapsody
The Weeknd - Blinding Lights
Dua Lipa - Levitating
Harry Styles - As It Was
Ed Sheeran - Shape of You`;

export default function ImportPlaylistModal({ isOpen, onClose, onImported, onSwitchToCreate }) {
  const { importPlaylist } = useLibrary();

  // Mode: 'url' | 'file' | 'text'
  const [activeTab, setActiveTab] = useState('url');

  // Input states
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);

  // Parsing & Loading states
  const [isFetching, setIsFetching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Preview state (populated once parsed)
  // { title, description, cover, source, tracks: [...] }
  const [previewData, setPreviewData] = useState(null);
  const [selectedTrackIds, setSelectedTrackIds] = useState(new Set());
  const [trackSearch, setTrackSearch] = useState('');
  const [customCover, setCustomCover] = useState(null);

  const fileInputRef = useRef(null);
  const coverInputRef = useRef(null);

  if (!isOpen) return null;

  // Reset modal state
  const handleReset = () => {
    setUrlInput('');
    setTextInput('');
    setSelectedFile(null);
    setPreviewData(null);
    setSelectedTrackIds(new Set());
    setTrackSearch('');
    setCustomCover(null);
    setErrorMessage('');
    setIsFetching(false);
    setIsSaving(false);
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  // Detect platform from URL for helpful badge
  const detectPlatform = (url) => {
    const clean = (url || '').toLowerCase().trim();
    if (clean.includes('spotify.com') || clean.startsWith('spotify:')) return 'Spotify';
    if (clean.includes('music.youtube.com')) return 'YouTube Music';
    if (clean.includes('youtube.com') || clean.includes('youtu.be')) return 'YouTube';
    if (clean.includes('music.apple.com') || clean.includes('itunes.apple.com')) return 'Apple Music';
    if (clean.includes('soundcloud.com')) return 'SoundCloud';
    if (clean.includes('bandcamp.com')) return 'Bandcamp';
    if (/^[a-zA-Z0-9_-]{12,}$/.test(clean)) return 'YouTube Playlist ID';
    return null;
  };

  // 1. Fetch from URL
  const handleFetchUrl = async (e) => {
    if (e) e.preventDefault();
    const cleanUrl = urlInput.trim();
    if (!cleanUrl) {
      setErrorMessage('Please enter a playlist or album URL.');
      return;
    }

    setErrorMessage('');
    setIsFetching(true);

    try {
      const data = await apiBridge.parsePlaylistUrl(cleanUrl);
      if (!data || !data.tracks || data.tracks.length === 0) {
        throw new Error('No tracks could be found at this link. Please check that the playlist is public.');
      }

      setPreviewData(data);
      setSelectedTrackIds(new Set(data.tracks.map((t) => t.id)));
    } catch (err) {
      console.error('Import parse error:', err);
      setErrorMessage(err.message || 'Failed to fetch playlist. Ensure the link is public and accessible.');
    } finally {
      setIsFetching(false);
    }
  };

  // 2. Parse uploaded file
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setErrorMessage('');
    setIsFetching(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result;
        if (!content || typeof content !== 'string') {
          throw new Error('Could not read file content');
        }
        const parsed = parsePlaylistFileOrText(content, file.name);
        if (!parsed.tracks || parsed.tracks.length === 0) {
          throw new Error('No songs could be detected in this file.');
        }

        setPreviewData(parsed);
        setSelectedTrackIds(new Set(parsed.tracks.map((t) => t.id)));
      } catch (err) {
        setErrorMessage(err.message || 'Failed to parse file.');
      } finally {
        setIsFetching(false);
      }
    };
    reader.onerror = () => {
      setErrorMessage('Failed to read file.');
      setIsFetching(false);
    };
    reader.readAsText(file);
  };

  // 3. Parse pasted text
  const handleParseText = () => {
    const clean = textInput.trim();
    if (!clean) {
      setErrorMessage('Please paste at least one song into the box.');
      return;
    }

    setErrorMessage('');
    setIsFetching(true);

    try {
      const parsed = parsePlaylistFileOrText(clean, 'Pasted Tracklist.txt');
      if (!parsed.tracks || parsed.tracks.length === 0) {
        throw new Error('No valid track lines found. Format: Artist - Song (one per line).');
      }

      setPreviewData(parsed);
      setSelectedTrackIds(new Set(parsed.tracks.map((t) => t.id)));
    } catch (err) {
      setErrorMessage(err.message || 'Failed to parse song list.');
    } finally {
      setIsFetching(false);
    }
  };

  // Handle custom cover image upload
  const handleCoverUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) setCustomCover(ev.target.result);
    };
    reader.readAsDataURL(file);
  };

  // Track selection toggles
  const toggleTrack = (trackId) => {
    setSelectedTrackIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (!previewData) return;
    if (selectedTrackIds.size === previewData.tracks.length) {
      setSelectedTrackIds(new Set());
    } else {
      setSelectedTrackIds(new Set(previewData.tracks.map((t) => t.id)));
    }
  };

  // 4. Save and import final playlist
  const handleSaveImport = async () => {
    if (!previewData) return;
    const finalTracks = previewData.tracks.filter((t) => selectedTrackIds.has(t.id));
    if (finalTracks.length === 0) {
      setErrorMessage('Please select at least 1 song to import.');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');

    try {
      const created = await importPlaylist({
        name: previewData.title || 'Imported Playlist',
        description: previewData.description || `Imported ${finalTracks.length} tracks`,
        cover: customCover || previewData.cover || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
        source: previewData.source || 'external',
        tracks: finalTracks,
      });

      handleClose();
      if (onImported && created) {
        onImported(created.id);
      }
    } catch (err) {
      console.error('Error saving imported playlist:', err);
      setErrorMessage(err.message || 'Failed to save imported playlist.');
      setIsSaving(false);
    }
  };

  // Filtered tracks for preview search
  const filteredPreviewTracks = (previewData?.tracks || []).filter((t) => {
    if (!trackSearch.trim()) return true;
    const q = trackSearch.toLowerCase();
    return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q);
  });

  const totalDurationSec = (previewData?.tracks || [])
    .filter((t) => selectedTrackIds.has(t.id))
    .reduce((acc, t) => acc + (t.duration || 0), 0);

  const durationFormatted =
    totalDurationSec > 3600
      ? `${Math.floor(totalDurationSec / 3600)} hr ${Math.floor((totalDurationSec % 3600) / 60)} min`
      : `${Math.floor(totalDurationSec / 60)} min`;

  const detectedPlatform = detectPlatform(urlInput);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-[#0b110e] border border-white/10 w-full max-w-[640px] max-h-[90vh] rounded-2xl p-5 sm:p-7 shadow-[0_25px_70px_rgba(0,0,0,0.9)] text-white relative flex flex-col overflow-hidden">
        {/* Subtle decorative glowing background */}
        <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full border border-white/5 bg-gradient-to-br from-[#1ed760]/20 via-black/40 to-transparent opacity-40 pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-start justify-between pb-4 border-b border-white/10 relative z-10 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-[#1ed760]/30 to-[#0e4423]/70 border border-[#1ed760]/50 flex items-center justify-center text-[#1ed760] shadow-[0_0_20px_rgba(30,215,96,0.25)] shrink-0">
              <FolderInput className="w-6 h-6 text-[#1ed760]" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
                Import <span className="text-[#1ed760]">Playlist</span>
              </h2>
              <p className="text-xs text-[#9eb0a5] mt-0.5">
                Spotify, YouTube, Apple Music, M3U, CSV, or Text
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0 ml-2"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto py-4 relative z-10 space-y-5 no-scrollbar">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1">{errorMessage}</div>
            </div>
          )}

          {/* STAGE 1: INPUT / SOURCE SELECTION (if not yet in preview) */}
          {!previewData && (
            <div className="space-y-4">
              {/* Tab Selector */}
              <div className="flex p-1 bg-white/5 rounded-xl border border-white/5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => { setActiveTab('url'); setErrorMessage(''); }}
                  className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 transition cursor-pointer ${
                    activeTab === 'url' ? 'bg-[#1ed760] text-black font-bold shadow' : 'text-white/70 hover:text-white'
                  }`}
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                  <span>Link / URL</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab('file'); setErrorMessage(''); }}
                  className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 transition cursor-pointer ${
                    activeTab === 'file' ? 'bg-[#1ed760] text-black font-bold shadow' : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload File</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab('text'); setErrorMessage(''); }}
                  className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 transition cursor-pointer ${
                    activeTab === 'text' ? 'bg-[#1ed760] text-black font-bold shadow' : 'text-white/70 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Paste Text</span>
                </button>
              </div>

              {/* TAB 1: URL Input */}
              {activeTab === 'url' && (
                <form onSubmit={handleFetchUrl} className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-white/90">
                        Paste Playlist or Album Link
                      </label>
                      {detectedPlatform && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1ed760]/20 text-[#1ed760] border border-[#1ed760]/30 animate-in fade-in">
                          {detectedPlatform} detected
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="url"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://open.spotify.com/playlist/... or https://youtube.com/playlist?list=..."
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#1ed760] transition pr-24"
                        autoFocus
                      />
                      {urlInput && (
                        <button
                          type="button"
                          onClick={() => setUrlInput('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs px-2 py-1 rounded bg-white/10"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Supported platform badges */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-white/50">Supported platforms:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { name: 'Spotify', color: 'bg-[#1db954]/15 border-[#1db954]/30 text-[#1db954]' },
                        { name: 'YouTube Music', color: 'bg-red-500/15 border-red-500/30 text-red-400' },
                        { name: 'YouTube', color: 'bg-red-500/15 border-red-500/30 text-red-400' },
                        { name: 'Apple Music Albums', color: 'bg-pink-500/15 border-pink-500/30 text-pink-400' },
                        { name: 'SoundCloud / Other', color: 'bg-orange-500/15 border-orange-500/30 text-orange-400' },
                      ].map((p) => (
                        <span
                          key={p.name}
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${p.color}`}
                        >
                          {p.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isFetching || !urlInput.trim()}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1ed760] to-[#12a144] hover:brightness-110 text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(30,215,96,0.3)] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isFetching ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Fetching playlist details...</span>
                      </>
                    ) : (
                      <>
                        <span>Load Playlist</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* TAB 2: File Upload */}
              {activeTab === 'file' && (
                <div className="space-y-4">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".m3u,.m3u8,.csv,.json,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-white/20 hover:border-[#1ed760]/60 rounded-2xl p-8 text-center cursor-pointer transition bg-white/[0.02] hover:bg-white/[0.05] group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-white/5 group-hover:bg-[#1ed760]/20 text-white/60 group-hover:text-[#1ed760] mx-auto flex items-center justify-center mb-3 transition">
                      <Upload className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-sm text-white">Click to choose a playlist file</h3>
                    <p className="text-xs text-white/50 mt-1">
                      Supports <span className="text-white/80 font-semibold">.m3u, .m3u8, .csv, .json, .txt</span>
                    </p>
                    <p className="text-[11px] text-white/40 mt-3">
                      Exported from Spotify, Apple Music, VLC, TuneMyMusic, or Soundiiz
                    </p>
                  </div>

                  {selectedFile && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 text-xs">
                      <span className="font-medium text-white truncate max-w-[280px]">
                        {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                      </span>
                      {isFetching && <Loader2 className="w-4 h-4 animate-spin text-[#1ed760]" />}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Paste Text */}
              {activeTab === 'text' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white/90">
                      Paste Tracklist (one song per line)
                    </label>
                    <button
                      type="button"
                      onClick={() => setTextInput(SAMPLE_TEXT)}
                      className="text-[11px] text-[#1ed760] hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Insert sample</span>
                    </button>
                  </div>

                  <textarea
                    rows={6}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder={`Coldplay - Yellow\nQueen - Bohemian Rhapsody\nThe Weeknd - Blinding Lights`}
                    className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#1ed760] font-mono leading-relaxed"
                  />

                  <button
                    type="button"
                    onClick={handleParseText}
                    disabled={isFetching || !textInput.trim()}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1ed760] to-[#12a144] hover:brightness-110 text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(30,215,96,0.3)] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isFetching ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Parsing tracks...</span>
                      </>
                    ) : (
                      <>
                        <span>Parse Tracklist</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Helper footer */}
              {onSwitchToCreate && (
                <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs text-white/50">
                  <span>Want to create an empty playlist?</span>
                  <button
                    type="button"
                    onClick={() => { handleReset(); onSwitchToCreate(); }}
                    className="text-[#1ed760] hover:underline font-semibold cursor-pointer"
                  >
                    Create blank playlist
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE 2: PLAYLIST PREVIEW & TRACK SELECTION */}
          {previewData && (
            <div className="space-y-4">
              {/* Back to change source */}
              <button
                type="button"
                onClick={() => { setPreviewData(null); setErrorMessage(''); }}
                className="text-xs text-white/60 hover:text-white flex items-center gap-1.5 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back / Choose different source</span>
              </button>

              {/* Playlist Header Card */}
              <div className="flex gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/10 items-center">
                <input
                  type="file"
                  ref={coverInputRef}
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="hidden"
                />

                <div
                  onClick={() => coverInputRef.current?.click()}
                  className="relative group w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0 cursor-pointer bg-black/40 border border-white/10"
                  title="Click to change playlist cover"
                >
                  <img
                    src={customCover || previewData.cover || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80'}
                    alt={previewData.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                    <ImageIcon className="w-5 h-5 text-white" />
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#1ed760]/20 text-[#1ed760] border border-[#1ed760]/30">
                      {previewData.source ? `From ${previewData.source}` : 'Import Preview'}
                    </span>
                    <span className="text-xs text-white/50">
                      {selectedTrackIds.size} of {previewData.tracks.length} tracks selected • {durationFormatted}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={previewData.title}
                    onChange={(e) => setPreviewData({ ...previewData, title: e.target.value })}
                    className="font-extrabold text-base sm:text-lg text-white bg-transparent border-b border-transparent hover:border-white/20 focus:border-[#1ed760] focus:outline-none w-full"
                    placeholder="Playlist Title"
                  />

                  <input
                    type="text"
                    value={previewData.description || ''}
                    onChange={(e) => setPreviewData({ ...previewData, description: e.target.value })}
                    className="text-xs text-white/60 bg-transparent border-b border-transparent hover:border-white/20 focus:border-[#1ed760] focus:outline-none w-full"
                    placeholder="Add an optional description"
                  />
                </div>
              </div>

              {/* Tracks Search & Selection Bar */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="flex items-center gap-1.5 text-xs text-white/80 hover:text-white font-semibold cursor-pointer"
                >
                  {selectedTrackIds.size === previewData.tracks.length ? (
                    <CheckSquare className="w-4 h-4 text-[#1ed760]" />
                  ) : (
                    <Square className="w-4 h-4 text-white/40" />
                  )}
                  <span>
                    {selectedTrackIds.size === previewData.tracks.length ? 'Deselect All' : 'Select All'}
                  </span>
                </button>

                <div className="relative flex-1 max-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={trackSearch}
                    onChange={(e) => setTrackSearch(e.target.value)}
                    placeholder="Filter preview..."
                    className="w-full bg-white/5 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#1ed760]"
                  />
                </div>
              </div>

              {/* Tracks List */}
              <div className="border border-white/10 rounded-xl overflow-hidden max-h-[260px] overflow-y-auto divide-y divide-white/5 bg-black/20">
                {filteredPreviewTracks.length === 0 ? (
                  <div className="p-6 text-center text-xs text-white/40">
                    No tracks matching "{trackSearch}"
                  </div>
                ) : (
                  filteredPreviewTracks.map((track, idx) => {
                    const isSelected = selectedTrackIds.has(track.id);
                    return (
                      <div
                        key={track.id}
                        onClick={() => toggleTrack(track.id)}
                        className={`flex items-center gap-3 px-3.5 py-2.5 text-xs transition cursor-pointer ${
                          isSelected ? 'bg-white/[0.04] hover:bg-white/[0.08]' : 'opacity-40 hover:opacity-75'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="w-4 h-4 rounded text-[#1ed760] accent-[#1ed760] cursor-pointer"
                        />

                        <span className="text-[11px] text-white/40 w-5 text-right font-mono">
                          {idx + 1}
                        </span>

                        {track.thumbnail ? (
                          <img
                            src={track.thumbnail}
                            alt=""
                            className="w-8 h-8 rounded object-cover shrink-0 bg-white/5"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center shrink-0">
                            <Music className="w-4 h-4 text-white/40" />
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-white truncate text-xs">
                            {track.title}
                          </div>
                          <div className="text-[11px] text-white/50 truncate">
                            {track.artist}
                          </div>
                        </div>

                        <div className="text-[11px] text-white/40 font-mono shrink-0">
                          {track.durationFormatted || '3:30'}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Action buttons */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-xs text-white/80 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSaveImport}
                  disabled={isSaving || selectedTrackIds.size === 0}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#1ed760] to-[#12a144] hover:brightness-110 text-black font-extrabold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(30,215,96,0.3)] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Importing...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>Import Playlist ({selectedTrackIds.size} songs)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
