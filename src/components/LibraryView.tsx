import React, { useMemo, useRef, useState } from 'react';
import {
  Link2,
  Loader2,
  Play,
  ThumbsUp,
  Trash2,
  Upload,
} from 'lucide-react';
import { extractYouTubeVideoId } from '../audio/chartGenerator';
import { Difficulty, SongBestRecord, SongTrack } from '../types/drum';
import { AlbumArt } from './AlbumArt';

interface LibraryViewProps {
  songs: SongTrack[];
  selectedSongId: string;
  difficulty: Difficulty;
  likedSongIds: Set<string>;
  recentSongIds: string[];
  bestScores: Record<string, SongBestRecord>;
  isImporting: boolean;
  importError: string | null;
  onSelectSong: (song: SongTrack, autoStart?: boolean) => void;
  onToggleLike: (songId: string) => void;
  onImportFile: (file: File) => void;
  onAddYouTubeUrl: (urlOrId: string, customTitle?: string) => boolean;
  onDeleteSong: (songId: string) => void;
}

type LibrarySection = 'all' | 'liked' | 'uploads' | 'youtube' | 'recent';

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  songs,
  selectedSongId,
  difficulty,
  likedSongIds,
  recentSongIds,
  bestScores,
  isImporting,
  importError,
  onSelectSong,
  onToggleLike,
  onImportFile,
  onAddYouTubeUrl,
  onDeleteSong,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [section, setSection] = useState<LibrarySection>('all');
  const [isDragging, setIsDragging] = useState(false);
  const [ytInput, setYtInput] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytError, setYtError] = useState<string | null>(null);

  const visibleSongs = useMemo(() => {
    if (section === 'liked') {
      return songs.filter((s) => likedSongIds.has(s.id));
    }
    if (section === 'uploads') {
      return songs.filter((s) => s.source === 'audio' || s.source === 'midi');
    }
    if (section === 'youtube') {
      return songs.filter((s) => s.source === 'youtube');
    }
    if (section === 'recent') {
      const map = new Map(songs.map((s) => [s.id, s]));
      return recentSongIds
        .map((id) => map.get(id))
        .filter((s): s is SongTrack => Boolean(s));
    }
    return songs;
  }, [songs, section, likedSongIds, recentSongIds]);

  const handleAddYoutube = (e: React.FormEvent) => {
    e.preventDefault();
    setYtError(null);
    if (!extractYouTubeVideoId(ytInput)) {
      setYtError('Paste a valid YouTube or YouTube Music link (e.g., music.youtube.com/watch?v=...).');
      return;
    }
    const ok = onAddYouTubeUrl(ytInput, ytTitle);
    if (ok) {
      setYtInput('');
      setYtTitle('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Library</h1>
        <p className="text-sm text-[#AAAAAA]">
          Your liked grooves, uploaded MP3/WAV/MIDI songs, and saved YouTube Music play-along tracks.
        </p>
      </div>

      {/* Two-Column Add Music Cards: Local Audio Upload + YouTube Music Link */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Local Audio / MIDI Uploader */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files[0]) onImportFile(e.dataTransfer.files[0]);
          }}
          className={`rounded-2xl border border-dashed p-5 flex flex-col justify-between gap-4 transition-colors ${
            isDragging
              ? 'border-[#FF0033] bg-[#FF0033]/10'
              : 'border-white/[0.15] bg-[#121212]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.mid,.midi"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) {
                onImportFile(e.target.files[0]);
                e.target.value = '';
              }
            }}
          />

          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-white">
              Upload Local Audio or MIDI
            </h2>
            <p className="text-xs text-[#AAAAAA] leading-relaxed">
              Import MP3, WAV, M4A, OGG, or MIDI files from your phone or computer. Beats are detected automatically and mapped to all 7 Rixton pads.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-white/90 disabled:opacity-60 text-black text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing Beat...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Choose Audio / MIDI</span>
                </>
              )}
            </button>
            <span className="text-[11px] text-[#8E8E8E]">Drag & drop supported</span>
          </div>

          {importError && (
            <p role="alert" className="text-xs text-red-400">
              {importError}
            </p>
          )}
        </div>

        {/* Add YouTube Music Link */}
        <form
          onSubmit={handleAddYoutube}
          className="rounded-2xl bg-[#121212] border border-white/[0.08] p-5 flex flex-col justify-between gap-3.5"
        >
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-white">
              Add YouTube / YouTube Music Track
            </h2>
            <p className="text-xs text-[#AAAAAA] leading-relaxed">
              Paste any YouTube or YouTube Music URL to stream it directly inside the Drum Stage with BPM Tap-Tempo pad guidance.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              id="library-youtube-url"
              name="youtube-url"
              type="text"
              aria-label="YouTube or YouTube Music URL"
              value={ytInput}
              onChange={(e) => {
                setYtInput(e.target.value);
                if (ytError) setYtError(null);
              }}
              placeholder="https://music.youtube.com/watch?v=..."
              className="sm:col-span-7 h-10 px-3 rounded-lg bg-[#1D1D1D] border border-white/[0.1] focus:border-white/30 focus:outline-none text-xs text-white placeholder:text-[#8E8E8E]"
            />
            <input
              id="library-youtube-title"
              name="youtube-title"
              type="text"
              aria-label="Song title (optional)"
              value={ytTitle}
              onChange={(e) => setYtTitle(e.target.value)}
              placeholder="Song title (optional)"
              className="sm:col-span-5 h-10 px-3 rounded-lg bg-[#1D1D1D] border border-white/[0.1] focus:border-white/30 focus:outline-none text-xs text-white placeholder:text-[#8E8E8E]"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#FF0033] hover:bg-[#FF1A47] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Link2 className="w-4 h-4" />
              <span>Add & Drum Along</span>
            </button>
            {ytError && <span className="text-xs text-red-400 truncate">{ytError}</span>}
          </div>
        </form>
      </div>

      {/* Library Filter Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Library sections"
      >
        {(
          [
            { id: 'all', label: `All Songs (${songs.length})` },
            { id: 'liked', label: `Liked (${likedSongIds.size})` },
            {
              id: 'uploads',
              label: `Uploads (${songs.filter((s) => s.source === 'audio' || s.source === 'midi').length})`,
            },
            {
              id: 'youtube',
              label: `YouTube (${songs.filter((s) => s.source === 'youtube').length})`,
            },
            { id: 'recent', label: `History (${recentSongIds.length})` },
          ] as Array<{ id: LibrarySection; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={section === tab.id}
            onClick={() => setSection(tab.id)}
            className={`px-3.5 py-2 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              section === tab.id
                ? 'bg-white text-black font-semibold'
                : 'bg-white/[0.08] text-white/85 hover:bg-white/[0.14]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Track List */}
      <div className="rounded-2xl bg-[#121212] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
        {visibleSongs.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-white">Nothing here yet</p>
            <p className="text-xs text-[#AAAAAA]">
              {section === 'liked'
                ? 'Tap the thumbs-up button on any song to save it to your Liked Songs.'
                : section === 'youtube'
                  ? 'Paste a YouTube or YouTube Music URL above to jam along.'
                  : 'Upload an MP3/WAV/MIDI file or start playing tracks from Home.'}
            </p>
          </div>
        ) : (
          visibleSongs.map((song) => {
            const isSelected = song.id === selectedSongId;
            const isLiked = likedSongIds.has(song.id);
            const best = bestScores[song.id];
            const cuesCount = song.charts[difficulty].length;

            return (
              <div
                key={song.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                  isSelected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSong(song, true)}
                  className="flex items-center gap-3.5 min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF0033] rounded-lg"
                >
                  <AlbumArt song={song} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-white truncate">{song.title}</div>
                    <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[#AAAAAA] mt-0.5">
                      <span>{song.artist}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {song.source === 'built-in'
                          ? song.genre
                          : song.source === 'youtube'
                            ? 'YouTube'
                            : song.source === 'midi'
                              ? 'MIDI'
                              : 'Upload'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{song.bpm} BPM</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatDuration(song.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{cuesCount} cues</span>
                      {best && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-emerald-400">
                            Best {best.bestAccuracy}%
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleLike(song.id)}
                    aria-label={isLiked ? `Unlike ${song.title}` : `Like ${song.title}`}
                    className={`min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center transition-colors ${
                      isLiked ? 'text-[#FF0033]' : 'text-[#8E8E8E] hover:text-white'
                    }`}
                  >
                    <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectSong(song, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-white/[0.08] hover:bg-[#FF0033] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play</span>
                  </button>

                  {song.source !== 'built-in' && (
                    <button
                      type="button"
                      onClick={() => onDeleteSong(song.id)}
                      aria-label={`Delete ${song.title}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg text-[#8E8E8E] hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
