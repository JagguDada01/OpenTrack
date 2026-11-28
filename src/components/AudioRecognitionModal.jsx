import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Mic,
  MicOff,
  Radio,
  Upload,
  Play,
  Pause,
  Heart,
  ArrowDownToLine,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Music,
  Disc3,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { apiBridge } from '../services/apiBridge';
import SongRow from './SongRow';

export default function AudioRecognitionModal({ isOpen, onClose }) {
  const { playTrack, currentTrack, isPlaying } = usePlayer();
  const { isLiked, toggleLike, isDownloaded, downloadTrack } = useLibrary();

  // 'idle' | 'listening' | 'analyzing' | 'success' | 'error'
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [countdown, setCountdown] = useState(6);
  const [audioLevel, setAudioLevel] = useState(0); // 0 to 1 for visualizer
  const [recognitionResult, setRecognitionResult] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);

  // Audio recording references
  const audioContextRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const processorRef = useRef(null);
  const sourceRef = useRef(null);
  const pcmChunksRef = useRef([]);
  const countdownIntervalRef = useRef(null);
  const stopTimeoutRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      cleanupAudio();
      setStatus('idle');
      setRecognitionResult(null);
      setErrorMessage('');
      setAudioLevel(0);
    }
  }, [isOpen]);

  // Clean up audio hardware stream and context
  const cleanupAudio = () => {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (stopTimeoutRef.current) {
      clearTimeout(stopTimeoutRef.current);
      stopTimeoutRef.current = null;
    }
    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch (e) {}
      processorRef.current = null;
    }
    if (sourceRef.current) {
      try { sourceRef.current.disconnect(); } catch (e) {}
      sourceRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch (e) {}
      audioContextRef.current = null;
    }
    setAudioLevel(0);
  };

  if (!isOpen) return null;

  // Encode Int16Array PCM to standard 16-bit Mono WAV Buffer
  const encodeWAV = (samples, sampleRate = 16000) => {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    const writeString = (v, offset, str) => {
      for (let i = 0; i < str.length; i++) {
        v.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true); // Block align
    view.setUint16(34, 16, true); // Bits per sample
    writeString(view, 36, 'data');
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      view.setInt16(offset, samples[i], true);
    }
    return buffer;
  };

  // Start recording from microphone
  const startListening = async () => {
    cleanupAudio();
    setErrorMessage('');
    setRecognitionResult(null);
    setStatus('listening');
    setCountdown(6);
    pcmChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx({ sampleRate: 16000 });
      audioContextRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      sourceRef.current = source;

      // 4096 buffer size, 1 input, 1 output
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);

        // Calculate real-time root-mean-square audio volume for visualizer
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sum / inputData.length);
        setAudioLevel(Math.min(1, rms * 4.5));

        // Convert Float32Array [-1.0, 1.0] to 16-bit signed PCM
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        pcmChunksRef.current.push(pcm16);
      };

      source.connect(processor);
      processor.connect(audioCtx.destination);

      // 6-second countdown
      let remaining = 6;
      countdownIntervalRef.current = setInterval(() => {
        remaining -= 1;
        setCountdown(remaining);
        if (remaining <= 0) {
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
          stopAndRecognize();
        }
      }, 1000);
    } catch (err) {
      console.error('Microphone access error:', err);
      cleanupAudio();
      setStatus('error');
      setErrorMessage(
        err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
          ? 'Microphone permission was denied. Please allow microphone access in system settings.'
          : 'Could not access microphone: ' + (err.message || 'Unknown error')
      );
    }
  };

  // Stop recording and send audio to recognition backend
  const stopAndRecognize = async () => {
    setStatus('analyzing');

    // Combine PCM chunks
    const chunks = pcmChunksRef.current;
    const totalLength = chunks.reduce((acc, c) => acc + c.length, 0);
    const combinedPcm = new Int16Array(totalLength);
    let offset = 0;
    for (const chunk of chunks) {
      combinedPcm.set(chunk, offset);
      offset += chunk.length;
    }

    cleanupAudio();

    if (combinedPcm.length < 16000 * 2) {
      setStatus('error');
      setErrorMessage('Audio snippet was too short. Please try listening for at least 4 seconds.');
      return;
    }

    const wavBuffer = encodeWAV(combinedPcm, 16000);

    try {
      const result = await apiBridge.recognizeAudio(wavBuffer);
      if (result && result.success && result.recognizedTrack) {
        setRecognitionResult(result);
        setStatus('success');
      } else {
        setStatus('error');
        setErrorMessage(result?.message || 'No match found for this song. Try holding closer to the speaker.');
      }
    } catch (err) {
      console.error('Recognition error:', err);
      setStatus('error');
      setErrorMessage(err.message || 'Audio recognition failed. Please try again.');
    }
  };

  // Handle uploaded audio file recognition
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setStatus('analyzing');
    setErrorMessage('');
    setRecognitionResult(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const arrayBuffer = event.target?.result;
        if (!arrayBuffer) throw new Error('Could not read file data');

        const result = await apiBridge.recognizeAudio(arrayBuffer);
        if (result && result.success && result.recognizedTrack) {
          setRecognitionResult(result);
          setStatus('success');
        } else {
          setStatus('error');
          setErrorMessage(result?.message || 'No matching song found in this audio file.');
        }
      } catch (err) {
        console.error('File recognition error:', err);
        setStatus('error');
        setErrorMessage(err.message || 'Failed to analyze audio file.');
      }
    };
    reader.onerror = () => {
      setStatus('error');
      setErrorMessage('Failed to read audio file.');
    };
    reader.readAsArrayBuffer(file);
  };

  const primaryTrack = recognitionResult?.primaryTrack;
  const recognizedMeta = recognitionResult?.recognizedTrack;
  const isCurrentlyPlaying = primaryTrack && currentTrack?.id === primaryTrack.id && isPlaying;
  const isPrimaryLiked = primaryTrack && isLiked(primaryTrack.id);
  const isPrimaryDownloaded = primaryTrack && isDownloaded(primaryTrack.id);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-[#0b110e] border border-white/10 w-full max-w-[560px] max-h-[92vh] rounded-3xl p-6 sm:p-8 shadow-[0_30px_90px_rgba(0,0,0,0.9)] text-white relative flex flex-col overflow-hidden">
        {/* Glowing atmospheric background radial effects */}
        <div className="absolute -top-20 -left-20 w-64 h-64 rounded-full bg-gradient-to-br from-[#1ed760]/25 via-emerald-900/10 to-transparent blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-64 h-64 rounded-full bg-gradient-to-br from-cyan-500/15 via-blue-900/10 to-transparent blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 relative z-10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#1ed760]/20 border border-[#1ed760]/40 flex items-center justify-center text-[#1ed760] shadow-[0_0_20px_rgba(30,215,96,0.25)] shrink-0">
              <Radio className="w-5 h-5 text-[#1ed760]" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-1.5">
                Song <span className="text-[#1ed760]">Recognition</span>
              </h2>
              <p className="text-[11px] text-[#9eb0a5]">
                Identify music playing around you or from audio files
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto py-5 relative z-10 no-scrollbar space-y-6">
          {/* STATE 1: IDLE */}
          {status === 'idle' && (
            <div className="flex flex-col items-center justify-center py-6 text-center space-y-6">
              {/* Radar pulse listener button */}
              <div className="relative group cursor-pointer" onClick={startListening}>
                <div className="absolute inset-0 rounded-full bg-[#1ed760]/20 group-hover:bg-[#1ed760]/30 animate-ping duration-1000 pointer-events-none" />
                <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-gradient-to-br from-[#1ed760] to-[#0d8234] flex flex-col items-center justify-center text-black shadow-[0_0_50px_rgba(30,215,96,0.4)] group-hover:scale-105 group-active:scale-95 transition duration-300">
                  <Mic className="w-12 h-12 text-black mb-1 stroke-[2.5]" />
                  <span className="text-xs font-black uppercase tracking-wider">Tap to Listen</span>
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">Identify music playing near you</h3>
                <p className="text-xs text-white/50 max-w-xs mx-auto">
                  Play any song out loud or near your microphone for instant recognition.
                </p>
              </div>

              {/* Or audio file upload dropzone */}
              <div className="w-full pt-4 border-t border-white/5 space-y-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.webm,.aac"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 hover:border-[#1ed760]/40 text-xs text-white/80 hover:text-white flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#1ed760]" />
                  <span>Or identify from an audio file (.mp3, .wav, .m4a)</span>
                </button>
              </div>
            </div>
          )}

          {/* STATE 2: LISTENING */}
          {status === 'listening' && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-6">
              {/* Dynamic Sound Wave Pulse Animation */}
              <div className="relative flex items-center justify-center w-36 h-36">
                <div
                  className="absolute inset-0 rounded-full border border-[#1ed760]/40 transition-transform duration-75"
                  style={{ transform: `scale(${1 + audioLevel * 0.8})`, opacity: 0.2 + audioLevel * 0.8 }}
                />
                <div
                  className="absolute inset-2 rounded-full border border-[#1ed760]/60 transition-transform duration-75"
                  style={{ transform: `scale(${1 + audioLevel * 0.5})`, opacity: 0.3 + audioLevel * 0.7 }}
                />
                <div className="w-28 h-28 rounded-full bg-gradient-to-br from-[#1ed760] to-[#0c6b2b] flex flex-col items-center justify-center text-black shadow-[0_0_40px_rgba(30,215,96,0.5)]">
                  <span className="text-3xl font-black">{countdown}s</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">Listening</span>
                </div>
              </div>

              {/* Frequency Bars Visualizer */}
              <div className="flex items-center gap-1.5 h-10">
                {[0.4, 0.7, 1.0, 0.6, 0.9, 0.5, 0.8, 1.0, 0.7, 0.4].map((multiplier, i) => {
                  const barHeight = Math.max(6, Math.min(36, (audioLevel * 40 * multiplier) + (Math.sin(Date.now() / 200 + i) * 4)));
                  return (
                    <div
                      key={i}
                      className="w-1.5 rounded-full bg-gradient-to-t from-[#1ed760] to-emerald-300 transition-all duration-75"
                      style={{ height: `${barHeight}px` }}
                    />
                  );
                })}
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">Listening for music...</h3>
                <p className="text-xs text-white/50">
                  Keep your music playing near the microphone.
                </p>
              </div>

              <button
                type="button"
                onClick={stopAndRecognize}
                className="px-5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white/80 hover:text-white transition cursor-pointer"
              >
                Stop & Match Now
              </button>
            </div>
          )}

          {/* STATE 3: ANALYZING */}
          {status === 'analyzing' && (
            <div className="flex flex-col items-center justify-center py-12 text-center space-y-5">
              <div className="relative">
                <div className="w-24 h-24 rounded-full border-4 border-[#1ed760]/20 border-t-[#1ed760] animate-spin flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-[#1ed760] animate-pulse" />
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">Identifying song...</h3>
                <p className="text-xs text-white/50">
                  Matching audio fingerprint against millions of tracks...
                </p>
              </div>
            </div>
          )}

          {/* STATE 4: SUCCESS */}
          {status === 'success' && primaryTrack && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              {/* Match Header Badge */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-[#1ed760] font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Song Identified Successfully!</span>
                </div>
                <button
                  type="button"
                  onClick={startListening}
                  className="text-xs text-white/50 hover:text-white flex items-center gap-1 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Identify Another</span>
                </button>
              </div>

              {/* Main Identified Track Hero Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-white/[0.08] to-white/[0.02] border border-white/10 flex flex-col sm:flex-row items-center gap-4 sm:gap-5 shadow-xl">
                {/* Album Cover Art */}
                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl overflow-hidden shrink-0 shadow-2xl relative group bg-black/40 border border-white/10">
                  <img
                    src={primaryTrack.thumbnail || recognizedMeta?.artwork || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300'}
                    alt={primaryTrack.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <button
                    onClick={() => playTrack(primaryTrack, recognitionResult.searchResults)}
                    className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                  >
                    {isCurrentlyPlaying ? (
                      <Pause className="w-8 h-8 text-[#1ed760] fill-[#1ed760]" />
                    ) : (
                      <Play className="w-8 h-8 text-[#1ed760] fill-[#1ed760] ml-1" />
                    )}
                  </button>
                </div>

                {/* Track Details & Action Buttons */}
                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                  <div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-white truncate tracking-tight">
                      {primaryTrack.title}
                    </h3>
                    <p className="text-sm font-semibold text-[#1ed760] truncate mt-0.5">
                      {primaryTrack.artist}
                    </p>
                    {recognizedMeta?.album && (
                      <p className="text-xs text-white/50 truncate mt-0.5">
                        Album: {recognizedMeta.album} {recognizedMeta.releaseDate ? `(${recognizedMeta.releaseDate.slice(0, 4)})` : ''}
                      </p>
                    )}
                  </div>

                  {/* Primary Play Button */}
                  <div className="flex items-center justify-center sm:justify-start gap-2 pt-1">
                    <button
                      onClick={() => playTrack(primaryTrack, recognitionResult.searchResults)}
                      className="px-5 py-2.5 rounded-full bg-[#1ed760] hover:bg-[#1db954] text-black font-extrabold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(30,215,96,0.35)] transition cursor-pointer hover:scale-105 active:scale-95"
                    >
                      {isCurrentlyPlaying ? (
                        <>
                          <Pause className="w-4 h-4 fill-black" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-black" />
                          <span>Play Now</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => toggleLike(primaryTrack)}
                      className={`p-2.5 rounded-full transition cursor-pointer border ${
                        isPrimaryLiked
                          ? 'bg-purple-600/20 border-purple-500/40 text-purple-400'
                          : 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                      }`}
                      title={isPrimaryLiked ? 'Liked' : 'Like Song'}
                    >
                      <Heart className={`w-4 h-4 ${isPrimaryLiked ? 'fill-purple-400' : ''}`} />
                    </button>

                    <button
                      onClick={() => downloadTrack(primaryTrack)}
                      className={`p-2.5 rounded-full transition cursor-pointer border ${
                        isPrimaryDownloaded
                          ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-400'
                          : 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                      }`}
                      title={isPrimaryDownloaded ? 'Downloaded' : 'Download MP3'}
                    >
                      <ArrowDownToLine className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Matching OpenTrack versions */}
              {recognitionResult.searchResults && recognitionResult.searchResults.length > 1 && (
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-xs text-white/60">
                    <span className="font-semibold text-white">Matching versions in OpenTrack</span>
                    <span className="text-[11px] text-white/40">{recognitionResult.searchResults.length} versions</span>
                  </div>

                  <div className="rounded-2xl border border-white/10 divide-y divide-white/5 overflow-hidden bg-black/20 max-h-[180px] overflow-y-auto no-scrollbar">
                    {recognitionResult.searchResults.map((track, idx) => (
                      <SongRow
                        key={track.id || idx}
                        track={track}
                        index={idx}
                        playlist={recognitionResult.searchResults}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STATE 5: ERROR */}
          {status === 'error' && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center">
                <AlertCircle className="w-8 h-8" />
              </div>

              <div className="space-y-1.5 max-w-sm">
                <h3 className="text-base font-bold text-white">Could not identify song</h3>
                <p className="text-xs text-white/60 leading-relaxed">
                  {errorMessage || 'No matching audio fingerprint found.'}
                </p>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-[11px] text-white/40 text-left mt-3 space-y-1">
                  <div className="font-semibold text-white/70">Tips for better recognition:</div>
                  <div>• Hold your microphone closer to the speaker</div>
                  <div>• Try during the chorus or vocal section</div>
                  <div>• Reduce background talking or ambient noise</div>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={startListening}
                  className="px-6 py-2.5 rounded-full bg-[#1ed760] hover:bg-[#1db954] text-black font-extrabold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(30,215,96,0.35)] transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition cursor-pointer"
                >
                  Upload File Instead
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
