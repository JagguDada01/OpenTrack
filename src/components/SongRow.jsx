import React, { useState } from 'react';
import {
  Play,
  Pause,
  Heart,
  ArrowDownToLine,
  CheckCircle2,
  MoreHorizontal,
  FolderOpen,
  Trash2,
  ListPlus,
  Loader2,
  HardDrive,
  Music2
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { isElectron } from '../services/apiBridge';

export default function SongRow({ track, index, playlist = null }) {
  const { currentTrack, isPlaying, isLoading, playTrack, prefetchTrack, togglePlay, addToQueue } = usePlayer();
  const {
    isLiked,
    toggleLike,
    isDownloaded,
    downloadTrack,
    deleteDownloadedTrack,
    downloadProgressMap,
    playlists,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    openDownloadsFolder
  } = useLibrary();

  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentTrack && currentTrack.id === track.id;
  const isPlayingCurrent = isCurrent && isPlaying;
  const isLoadingCurrent = isCurrent && isLoading;
  const trackLiked = isLiked(track.id);
  const trackDownloaded = isDownloaded(track.id) || track.isDownloaded;
  const downloadProgress = downloadProgressMap[track.id];

  const handleMouseEnter = () => {
    if (!trackDownloaded && !track.localAudioPath && prefetchTrack) {
      prefetchTrack(track);
    }
  };

  const handlePlayClick = (e) => {
    e.stopPropagation();
    if (isCurrent) {
      togglePlay();
    } else {
      playTrack(track, playlist);
    }
  };

  return (
    <div
      onClick={handlePlayClick}
      onMouseEnter={handleMouseEnter}
      className={`group flex md:grid md:grid-cols-[16px_4fr_3fr_2fr_minmax(120px,1fr)] items-center gap-3 md:gap-4 px-3 md:px-4 py-2.5 md:py-2.5 rounded-xl transition select-none text-sm cursor-pointer ${
        isCurrent ? 'bg-[#282828]/70 text-[#1db954]' : 'hover:bg-[#282828]/50 text-[#b3b3b3]'
      }`}
    >
      {/* 1. Track Index / Play Button / Equalizer animation (Desktop only, mobile has thumbnail overlay) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="hidden md:flex items-center justify-center w-4 text-xs"
      >
        {isLoadingCurrent ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1db954]" />
        ) : isPlayingCurrent ? (
          <div className="flex items-end gap-[2px] h-3.5 group-hover:hidden">
            <span className="w-1 bg-[#1db954] eq-bar-1 rounded-full" />
            <span className="w-1 bg-[#1db954] eq-bar-2 rounded-full" />
            <span className="w-1 bg-[#1db954] eq-bar-3 rounded-full" />
          </div>
        ) : (
          <span className={`group-hover:hidden font-mono ${isCurrent ? 'text-[#1db954]' : 'text-[#777]'}`}>
            {index + 1}
          </span>
        )}

        <button
          onClick={handlePlayClick}
          className="hidden group-hover:flex items-center justify-center text-white hover:scale-110 transition"
        >
          {isLoadingCurrent ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#1db954]" />
          ) : isPlayingCurrent ? (
            <Pause className="w-4 h-4 fill-white" />
          ) : (
            <Play className="w-4 h-4 fill-white" />
          )}
        </button>
      </div>

      {/* 2. Title & Artist & Thumbnail (Flex on mobile gives title max width) */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="relative shrink-0 w-12 h-12 md:w-10 md:h-10 rounded-lg bg-[#222] border border-white/5 flex items-center justify-center overflow-hidden shadow">
          {/* Instant music placeholder icon while thumbnail loads */}
          <Music2 className="w-5 h-5 text-[#555] absolute pointer-events-none" />
          <img
            src={track.thumbnail || ''}
            alt={track.title}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            onLoad={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            className="w-full h-full object-cover relative z-10 transition-opacity duration-150"
          />
          {isPlayingCurrent && (
            <div className="md:hidden absolute inset-0 bg-black/60 z-20 rounded-lg flex items-center justify-center gap-0.5">
              <span className="w-1 bg-[#1db954] eq-bar-1 h-3 rounded-full" />
              <span className="w-1 bg-[#1db954] eq-bar-2 h-4 rounded-full" />
              <span className="w-1 bg-[#1db954] eq-bar-3 h-2 rounded-full" />
            </div>
          )}
          {isLoadingCurrent && (
            <div className="md:hidden absolute inset-0 bg-black/60 z-20 rounded-lg flex items-center justify-center">
              <Loader2 className="w-4 h-4 animate-spin text-[#1db954]" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={`font-semibold text-[15px] md:text-sm truncate ${
              isCurrent ? 'text-[#1db954]' : 'text-white'
            }`}
          >
            {track.title}
          </p>
          <div className="flex items-center gap-1.5 text-[13px] md:text-xs text-[#a7a7a7] truncate group-hover:text-white transition mt-0.5">
            <span className="truncate">{track.artist}</span>
            {track.viewsFormatted && (
              <>
                <span className="text-white/30">•</span>
                <span className="text-[#1db954] font-medium text-[11px] shrink-0">
                  {track.viewsFormatted} views
                </span>
              </>
            )}
            <span className="md:hidden text-white/30">•</span>
            <span className="md:hidden text-[#777] shrink-0 font-mono text-[11px]">
              {track.durationFormatted || '3:30'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Album - Desktop only */}
      <div className="hidden md:block truncate text-xs text-[#a7a7a7] group-hover:text-[#ccc]">
        {track.album || track.artist}
      </div>

      {/* 4. Download Status / Offline Indicator - Desktop */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="hidden md:flex items-center gap-2 text-xs"
      >
        {downloadProgress ? (
          <div
            className="flex items-center gap-1.5 text-[#1db954] font-medium"
            title={downloadProgress.status === 'queued' ? 'Queued for download' : `Downloading: ${Math.round(downloadProgress.progress || 0)}%`}
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{downloadProgress.status === 'queued' ? 'Queued' : `${Math.round(downloadProgress.progress || 0)}%`}</span>
          </div>
        ) : trackDownloaded ? (
          <div
            className="flex items-center gap-1 text-[#1db954]"
            title="Stored Offline on Device"
          >
            <CheckCircle2 className="w-4 h-4 fill-[#1db954]/20" />
            <span className="text-[11px] font-semibold tracking-wide">SAVED</span>
          </div>
        ) : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              downloadTrack(track);
            }}
            className="opacity-0 group-hover:opacity-100 flex items-center gap-1 text-[#a7a7a7] hover:text-white px-2 py-0.5 rounded hover:bg-[#333] transition"
            title="Download offline"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            <span className="text-[11px]">Download</span>
          </button>
        )}
      </div>

      {/* 5. Mobile Status, Like Heart, Duration, and Context Menu */}
      <div className="flex items-center justify-end gap-1.5 md:gap-3 text-xs shrink-0 relative">
        {/* Mobile download status indicators */}
        {trackDownloaded && (
          <CheckCircle2 className="w-4 h-4 text-[#1db954] md:hidden shrink-0" />
        )}
        {downloadProgress && (
          <Loader2 className="w-4 h-4 animate-spin text-[#1db954] md:hidden shrink-0" />
        )}

        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleLike(track);
          }}
          className={`p-2 md:p-1.5 rounded-full transition ${
            trackLiked ? 'text-[#1db954] fill-[#1db954]' : 'text-[#777] hover:text-white md:opacity-0 md:group-hover:opacity-100'
          }`}
          title={trackLiked ? 'Remove from Liked Songs' : 'Like'}
        >
          <Heart className={`w-[18px] h-[18px] md:w-4 md:h-4 ${trackLiked ? 'fill-[#1db954]' : ''}`} />
        </button>

        <span
          onClick={(e) => e.stopPropagation()}
          className="hidden md:inline text-[#a7a7a7] font-mono w-10 text-right cursor-default"
          title="Duration"
        >
          {track.durationFormatted || '3:30'}
        </span>

        {/* More Actions Dropdown */}
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            className="text-[#a7a7a7] hover:text-white p-2 md:p-1.5 rounded-lg hover:bg-[#333] transition md:opacity-0 md:group-hover:opacity-100"
          >
            <MoreHorizontal className="w-[18px] h-[18px] md:w-4 md:h-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                }}
              />
              <div className="absolute right-0 top-6 w-48 bg-[#282828] border border-[#3e3e3e] rounded-md shadow-2xl py-1 z-50 text-xs text-white">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    addToQueue(track);
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#383838] flex items-center gap-2"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  <span>Add to Queue</span>
                </button>

                {!trackDownloaded ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      downloadTrack(track);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#383838] flex items-center gap-2 text-[#1db954]"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    <span>Download Offline</span>
                  </button>
                ) : (
                  <>
                    {isElectron() && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openDownloadsFolder();
                          setMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-[#383838] flex items-center gap-2 text-white"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[#1db954]" />
                        <span>Show in Finder</span>
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteDownloadedTrack(track.id);
                        setMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[#383838] flex items-center gap-2 text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Offline File</span>
                    </button>
                  </>
                )}

                {/* Add to Playlist sublist */}
                {playlists.length > 0 && (
                  <div className="border-t border-[#3e3e3e] mt-1 pt-1">
                    <p className="px-3 py-1 text-[10px] uppercase font-bold text-[#888]">
                      Add to Playlist
                    </p>
                    {playlists.slice(0, 5).map((pl) => (
                      <button
                        key={pl.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          addTrackToPlaylist(pl.id, track);
                          setMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-[#383838] truncate text-[#ddd]"
                      >
                        + {pl.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
