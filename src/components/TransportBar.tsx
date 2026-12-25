import React from 'react';
import {
  FlipHorizontal2,
  Gauge,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Difficulty, PlayMode, PlaybackStatus, SongTrack } from '../types/drum';

interface TransportBarProps {
  song: SongTrack;
  status: PlaybackStatus;
  currentTimeSec: number;
  mode: PlayMode;
  difficulty: Difficulty;
  speed: number;
  musicVolume: number;
  drumVolume: number;
  guideDrumsMuted: boolean;
  metronomeEnabled: boolean;
  showKeyHints: boolean;
  mirrorMat: boolean;
  onPlayPause: () => void;
  onRestart: () => void;
  onSeek: (timeSec: number) => void;
  onChangeMode: (mode: PlayMode) => void;
  onChangeDifficulty: (diff: Difficulty) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeMusicVolume: (v: number) => void;
  onChangeDrumVolume: (v: number) => void;
  onToggleGuideDrumsMuted: () => void;
  onToggleMetronome: () => void;
  onToggleKeyHints: () => void;
  onToggleMirrorMat: () => void;
}

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const SPEED_PRESETS = [0.5, 0.75, 1.0, 1.15];

export const TransportBar: React.FC<TransportBarProps> = ({
  song,
  status,
  currentTimeSec,
  mode,
  difficulty,
  speed,
  musicVolume,
  drumVolume,
  guideDrumsMuted,
  metronomeEnabled,
  showKeyHints,
  mirrorMat,
  onPlayPause,
  onRestart,
  onSeek,
  onChangeMode,
  onChangeDifficulty,
  onChangeSpeed,
  onChangeMusicVolume,
  onChangeDrumVolume,
  onToggleGuideDrumsMuted,
  onToggleMetronome,
  onToggleKeyHints,
  onToggleMirrorMat,
}) => {
  const isPlaying = status === 'PLAYING' || status === 'COUNT_IN';
  const noteCount = song.charts[difficulty].length;

  return (
    <div className="rounded-2xl bg-[#121212] border border-white/[0.08] p-3.5 sm:p-4 space-y-3.5">
      {/* Row 1: Mode Switcher + Difficulty + Playback Transport */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Mode Segmented Control */}
        <div
          className="flex items-center gap-1 p-1 rounded-xl bg-[#1A1A1A] border border-white/[0.06]"
          role="tablist"
          aria-label="Practice mode"
        >
          {(
            [
              { id: 'screen_play', label: 'Screen Play' },
              { id: 'toy_coach', label: 'Toy Coach' },
              { id: 'free_play', label: 'Free Play' },
            ] as Array<{ id: PlayMode; label: string }>
          ).map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeMode(item.id)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                  active
                    ? 'bg-white text-black'
                    : 'text-[#AAAAAA] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Difficulty Selector (shown in guided modes) */}
        {mode !== 'free_play' && (
          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-[#1A1A1A] border border-white/[0.06]"
            role="radiogroup"
            aria-label="Chart difficulty"
          >
            {(['easy', 'medium', 'pro'] as Difficulty[]).map((diff) => {
              const active = difficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeDifficulty(diff)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg capitalize transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                    active
                      ? 'bg-[#FF0033] text-white'
                      : 'text-[#AAAAAA] hover:text-white'
                  }`}
                >
                  {diff}
                </button>
              );
            })}
          </div>
        )}

        {/* Quick Utility Toggles */}
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={onToggleMetronome}
            aria-pressed={metronomeEnabled}
            title="Toggle beat metronome click"
            className={`px-3 py-2 min-h-[38px] rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              metronomeEnabled
                ? 'bg-[#FF0033]/15 border-[#FF0033]/50 text-[#FF4D6D]'
                : 'bg-[#1A1A1A] border-white/[0.08] text-[#AAAAAA] hover:text-white'
            }`}
          >
            Click {metronomeEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={onToggleMirrorMat}
            aria-pressed={mirrorMat}
            title="Mirror left/right pad layout"
            className={`min-w-[38px] min-h-[38px] rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
              mirrorMat
                ? 'bg-[#FF0033]/15 border-[#FF0033]/50 text-[#FF4D6D]'
                : 'bg-[#1A1A1A] border-white/[0.08] text-[#AAAAAA] hover:text-white'
            }`}
          >
            <FlipHorizontal2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleKeyHints}
            aria-pressed={showKeyHints}
            title="Show or hide keyboard shortcut labels"
            className={`hidden md:flex min-w-[38px] min-h-[38px] rounded-lg border items-center justify-center transition-colors shrink-0 ${
              showKeyHints
                ? 'bg-white/15 border-white/25 text-white'
                : 'bg-[#1A1A1A] border-white/[0.08] text-[#AAAAAA] hover:text-white'
            }`}
          >
            <Keyboard className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Active Song Playback + Timeline (hidden in pure Free Play) */}
      {mode !== 'free_play' && (
        <div className="pt-3 border-t border-white/[0.06] space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Primary Play / Pause + Restart */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onPlayPause}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-full bg-[#FF0033] hover:bg-[#FF1A47] active:scale-[0.98] text-white font-semibold text-sm transition-all whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isPlaying ? 'Pause' : status === 'PAUSED' ? 'Resume' : 'Start Song'}</span>
              </button>

              <button
                type="button"
                onClick={onRestart}
                aria-label="Restart song"
                title="Restart song from beginning"
                className="min-w-[44px] min-h-[44px] rounded-full bg-[#1A1A1A] border border-white/[0.08] text-[#AAAAAA] hover:text-white flex items-center justify-center transition-colors shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Track Title & Clean Unboxed Metadata */}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">{song.title}</div>
              <div className="flex items-center gap-1.5 text-xs text-[#AAAAAA] truncate">
                <span>{song.artist}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{song.bpm} BPM</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{noteCount} cues</span>
              </div>
            </div>

            {/* Speed Presets */}
            <div className="flex items-center gap-1.5 shrink-0">
              <Gauge className="w-3.5 h-3.5 text-[#AAAAAA]" aria-hidden="true" />
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#1A1A1A] border border-white/[0.06]">
                {SPEED_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeSpeed(preset)}
                    className={`px-2 py-1 text-[11px] font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      Math.abs(speed - preset) < 0.01
                        ? 'bg-white text-black font-semibold'
                        : 'text-[#AAAAAA] hover:text-white'
                    }`}
                  >
                    {preset}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Scrubbable Song Progress Bar */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#94A0B5] w-10 text-right shrink-0">
              {formatTime(currentTimeSec)}
            </span>
            <input
              type="range"
              aria-label="Song timeline position"
              min={0}
              max={Math.max(1, song.durationSec)}
              step={0.1}
              value={Math.min(song.durationSec, Math.max(0, currentTimeSec))}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="studio-slider flex-1"
            />
            <span className="font-mono text-xs text-[#94A0B5] w-10 shrink-0">
              {formatTime(song.durationSec)}
            </span>
          </div>

          {/* Independent Music & Drum Mixer + Toy Coach Mute Guide Drums */}
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 pt-1 text-xs">
            <div className="flex items-center gap-2.5 min-w-[140px] flex-1">
              <Volume2 className="w-3.5 h-3.5 text-[#94A0B5] shrink-0" aria-hidden="true" />
              <span className="text-[#94A0B5] whitespace-nowrap w-12">Music</span>
              <input
                type="range"
                aria-label="Music backing volume"
                min={0}
                max={1}
                step={0.05}
                value={musicVolume}
                onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                className="studio-slider flex-1"
              />
            </div>

            <div className="flex items-center gap-2.5 min-w-[140px] flex-1">
              <Volume2 className="w-3.5 h-3.5 text-[#94A0B5] shrink-0" aria-hidden="true" />
              <span className="text-[#94A0B5] whitespace-nowrap w-12">Drums</span>
              <input
                type="range"
                aria-label="Drum pad volume"
                min={0}
                max={1}
                step={0.05}
                value={drumVolume}
                onChange={(e) => onChangeDrumVolume(Number(e.target.value))}
                className="studio-slider flex-1"
              />
            </div>

            {mode === 'toy_coach' && (
              <button
                type="button"
                onClick={onToggleGuideDrumsMuted}
                aria-pressed={guideDrumsMuted}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  guideDrumsMuted
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                    : 'bg-[#111318] border-white/[0.08] text-[#94A0B5] hover:text-white'
                }`}
              >
                {guideDrumsMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{guideDrumsMuted ? 'Guide Drums Muted' : 'Auto-Play Guide Drums'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Free Play Volume Strip */}
      {mode === 'free_play' && (
        <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[#94A0B5]">
            Tap any pad or foot pedal below to jam freely with zero latency.
          </span>
          <div className="flex items-center gap-2.5 w-44">
            <Volume2 className="w-3.5 h-3.5 text-[#94A0B5] shrink-0" aria-hidden="true" />
            <span className="text-[#94A0B5] whitespace-nowrap">Volume</span>
            <input
              type="range"
              aria-label="Drum pad volume"
              min={0}
              max={1}
              step={0.05}
              value={drumVolume}
              onChange={(e) => onChangeDrumVolume(Number(e.target.value))}
              className="studio-slider flex-1"
            />
          </div>
        </div>
      )}
    </div>
  );
};
