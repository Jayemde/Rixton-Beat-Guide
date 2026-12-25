import React, { useState } from 'react';
import { Link2, ListMusic, Play, Repeat, Shuffle, Upload } from 'lucide-react';
import { extractYouTubeVideoId } from '../audio/chartGenerator';
import { SongTrack } from '../types/drum';
import { AlbumArt } from './AlbumArt';

interface UpNextQueueProps {
  queue: SongTrack[];
  currentSongId: string;
  shuffleEnabled: boolean;
  repeatEnabled: boolean;
  isImporting: boolean;
  onSelectSong: (song: SongTrack, autoStart?: boolean) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onAddYouTubeUrl: (urlOrId: string) => boolean;
  onTriggerFileImport: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const UpNextQueue: React.FC<UpNextQueueProps> = ({
  queue,
  currentSongId,
  shuffleEnabled,
  repeatEnabled,
  isImporting,
  onSelectSong,
  onToggleShuffle,
  onToggleRepeat,
  onAddYouTubeUrl,
  onTriggerFileImport,
}) => {
  const [ytLink, setYtLink] = useState('');
  const [ytError, setYtError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setYtError(null);
    if (!extractYouTubeVideoId(ytLink)) {
      setYtError('Paste a valid YouTube or YouTube Music link.');
      return;
    }
    if (onAddYouTubeUrl(ytLink)) {
      setYtLink('');
    }
  };

  return (
    <div className="rounded-2xl bg-[#121212] border border-white/[0.08] overflow-hidden flex flex-col">
      {/* YouTube Music UP NEXT Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <ListMusic className="w-4 h-4 text-[#FF0033]" />
          <span>Up Next</span>
          <span className="text-[#8E8E8E] font-mono">· {queue.length}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-pressed={shuffleEnabled}
            title="Shuffle queue"
            className={`min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center transition-colors ${
              shuffleEnabled
                ? 'bg-[#FF0033]/20 text-[#FF0033]'
                : 'text-[#8E8E8E] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleRepeat}
            aria-pressed={repeatEnabled}
            title="Repeat current song"
            className={`min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center transition-colors ${
              repeatEnabled
                ? 'bg-[#FF0033]/20 text-[#FF0033]'
                : 'text-[#8E8E8E] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Paste YouTube Link / Upload Audio */}
      <div className="p-3 border-b border-white/[0.06] space-y-2 bg-[#0D0D0D]">
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <input
            id="queue-youtube-url"
            name="queue-youtube-url"
            type="text"
            aria-label="Paste YouTube Music link"
            value={ytLink}
            onChange={(e) => {
              setYtLink(e.target.value);
              if (ytError) setYtError(null);
            }}
            placeholder="Paste YouTube Music link..."
            className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-[#1A1A1A] border border-white/[0.08] focus:border-white/25 focus:outline-none text-xs text-white placeholder:text-[#8E8E8E]"
          />
          <button
            type="submit"
            title="Load YouTube track"
            className="h-9 px-2.5 rounded-lg bg-[#FF0033] hover:bg-[#FF1A47] text-white text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Load</span>
          </button>
        </form>
        {ytError && <p className="text-[11px] text-red-400">{ytError}</p>}

        <button
          type="button"
          disabled={isImporting}
          onClick={onTriggerFileImport}
          className="w-full h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-white/90 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <Upload className="w-3.5 h-3.5 text-[#FF0033]" />
          <span>{isImporting ? 'Analyzing Beat...' : 'Import Local MP3 / WAV / MIDI'}</span>
        </button>
      </div>

      {/* Queue Rows */}
      <div className="divide-y divide-white/[0.05] max-h-[440px] overflow-y-auto">
        {queue.map((song) => {
          const active = song.id === currentSongId;
          return (
            <button
              key={song.id}
              type="button"
              onClick={() => onSelectSong(song, true)}
              className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                active ? 'bg-white/[0.1]' : 'hover:bg-white/[0.05]'
              }`}
            >
              <div className="relative shrink-0">
                <AlbumArt song={song} size="xs" />
                {active && (
                  <span className="absolute inset-0 rounded-md bg-black/55 flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 text-[#FF0033] fill-current ml-0.5" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div
                  className={`text-xs font-semibold truncate ${
                    active ? 'text-white' : 'text-white/90'
                  }`}
                >
                  {song.title}
                </div>
                <div className="text-[11px] text-[#AAAAAA] truncate">
                  {song.artist} · {song.bpm} BPM
                </div>
              </div>

              <span className="font-mono text-[11px] text-[#8E8E8E] shrink-0">
                {formatDuration(song.durationSec)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
