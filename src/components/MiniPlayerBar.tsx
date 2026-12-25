import React from 'react';
import {
  Disc3,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  ThumbsUp,
  Volume2,
} from 'lucide-react';
import { ActiveTab, PlaybackStatus, SongTrack } from '../types/drum';
import { AlbumArt } from './AlbumArt';

interface MiniPlayerBarProps {
  song: SongTrack;
  status: PlaybackStatus;
  currentTimeSec: number;
  isLiked: boolean;
  musicVolume: number;
  activeTab: ActiveTab;
  onPlayPause: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onToggleLike: () => void;
  onSeek: (timeSec: number) => void;
  onChangeVolume: (v: number) => void;
  onOpenStage: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const MiniPlayerBar: React.FC<MiniPlayerBarProps> = ({
  song,
  status,
  currentTimeSec,
  isLiked,
  musicVolume,
  activeTab,
  onPlayPause,
  onPrevTrack,
  onNextTrack,
  onToggleLike,
  onSeek,
  onChangeVolume,
  onOpenStage,
}) => {
  const isPlaying = status === 'PLAYING' || status === 'COUNT_IN';
  const progressPct =
    song.durationSec > 0
      ? Math.min(100, Math.max(0, (currentTimeSec / song.durationSec) * 100))
      : 0;

  return (
    <div className="fixed bottom-14 md:bottom-0 left-0 right-0 z-30 bg-[#181818]/98 backdrop-blur-md border-t border-white/[0.08]">
      {/* Signature YouTube Music Crimson Scrub Progress Hairline */}
      <div className="relative h-1 w-full bg-white/10 group">
        <div
          className="h-full bg-[#FF0033] transition-[width] duration-100"
          style={{ width: `${progressPct}%` }}
        />
        <input
          type="range"
          aria-label="Seek track"
          min={0}
          max={Math.max(1, song.durationSec)}
          step={0.1}
          value={Math.min(song.durationSec, Math.max(0, currentTimeSec))}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="absolute -inset-y-2 inset-x-0 w-full opacity-0 cursor-pointer"
        />
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-[60px] md:h-[68px] flex items-center justify-between gap-3">
        {/* Left Zone: Transport Controls (Desktop) + Compact Play/Skip */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrevTrack}
            aria-label="Previous song"
            className="hidden sm:flex min-w-[38px] min-h-[38px] rounded-full text-[#AAAAAA] hover:text-white hover:bg-white/10 items-center justify-center transition-colors"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onPlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="min-w-[40px] min-h-[40px] rounded-full bg-white text-black hover:scale-105 active:scale-95 flex items-center justify-center transition-transform"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            aria-label="Next song"
            className="min-w-[38px] min-h-[38px] rounded-full text-[#AAAAAA] hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <span className="hidden lg:inline-block ml-2 font-mono text-xs text-[#AAAAAA] whitespace-nowrap">
            {formatClock(currentTimeSec)} / {formatClock(song.durationSec)}
          </span>
        </div>

        {/* Center Zone: Now Playing Album Art + Track Info */}
        <button
          type="button"
          onClick={onOpenStage}
          className="flex items-center gap-3 min-w-0 flex-1 md:flex-initial md:max-w-md text-left group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF0033]"
        >
          <AlbumArt song={song} size="xs" />
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-semibold text-white truncate group-hover:underline">
              {song.title}
            </div>
            <div className="text-[11px] sm:text-xs text-[#AAAAAA] truncate">
              {song.artist} · {song.bpm} BPM
            </div>
          </div>
        </button>

        {/* Right Zone: Like + Volume + Open Drum Stage */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleLike}
            aria-label={isLiked ? 'Remove from liked songs' : 'Like song'}
            aria-pressed={isLiked}
            className={`min-w-[38px] min-h-[38px] rounded-full flex items-center justify-center transition-colors ${
              isLiked
                ? 'text-[#FF0033] bg-[#FF0033]/15'
                : 'text-[#AAAAAA] hover:text-white hover:bg-white/10'
            }`}
          >
            <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
          </button>

          <div className="hidden md:flex items-center gap-2 w-28">
            <Volume2 className="w-4 h-4 text-[#AAAAAA] shrink-0" aria-hidden="true" />
            <input
              type="range"
              aria-label="Master music volume"
              min={0}
              max={1}
              step={0.05}
              value={musicVolume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="studio-slider flex-1"
            />
          </div>

          {activeTab !== 'play' && (
            <button
              type="button"
              onClick={onOpenStage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full bg-[#FF0033] hover:bg-[#FF1A47] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Disc3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Drum Stage</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
