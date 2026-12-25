import React from 'react';
import {
  DRUM_KITS,
  DrumKitId,
  LOWER_ROW_PADS,
  PadId,
  PlayMode,
  RIXTON_PADS,
  SurfacePadId,
  UPPER_ROW_PADS,
} from '../types/drum';
import { PadSilhouette } from './PadSilhouette';

export interface UpcomingPadCue {
  /** 0 = far away (1.2s out), 1 = strike right now */
  progress: number;
  /** True when within the immediate strike window (+/- 130ms) */
  strikeNow: boolean;
}

interface RixtonDrumMatProps {
  kitId: DrumKitId;
  onSelectKit: (kit: DrumKitId) => void;
  onTriggerPad: (padId: PadId, velocity?: number) => void;
  activeHits: Partial<Record<PadId, number>>;
  upcomingCues: Partial<Record<PadId, UpcomingPadCue>>;
  hihatOpen: boolean;
  onToggleHiHatOpen: () => void;
  showKeyHints: boolean;
  mirrorMat: boolean;
  mode: PlayMode;
  midiConnectedName: string | null;
}

export const RixtonDrumMat: React.FC<RixtonDrumMatProps> = ({
  kitId,
  onSelectKit,
  onTriggerPad,
  activeHits,
  upcomingCues,
  hihatOpen,
  onToggleHiHatOpen,
  showKeyHints,
  mirrorMat,
  mode,
  midiConnectedName,
}) => {
  const isCoachMode = mode === 'toy_coach';
  const upperRow: SurfacePadId[] = mirrorMat ? [...UPPER_ROW_PADS].reverse() : UPPER_ROW_PADS;
  const lowerRow: SurfacePadId[] = mirrorMat ? [...LOWER_ROW_PADS].reverse() : LOWER_ROW_PADS;

  const activeCount = Object.keys(activeHits).length;
  const kickCue = upcomingCues.kick;
  const kickActive = Boolean(activeHits.kick);
  const pedalActive = Boolean(activeHits.hihat_pedal);

  const renderSurfacePad = (padId: SurfacePadId) => {
    const pad = RIXTON_PADS[padId];
    const hitStamp = activeHits[padId];
    const isHit = Boolean(hitStamp);
    const cue = upcomingCues[padId];
    const strikeNow = Boolean(cue?.strikeNow);

    // Outer shrinking countdown ring scale (from 1.38 -> 1.0)
    const ringScale = cue ? 1.38 - cue.progress * 0.38 : 1;

    return (
      <button
        key={pad.id}
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          onTriggerPad(pad.id, 0.94);
        }}
        aria-label={`${pad.label} drum pad (${pad.keyHint})`}
        className="drum-pad-surface group relative flex flex-col items-center justify-center rounded-full aspect-square w-full max-w-[144px] sm:max-w-[158px] mx-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-transform duration-75"
        style={{
          transform: isHit ? 'scale(0.93)' : strikeNow && isCoachMode ? 'scale(1.04)' : 'scale(1)',
        }}
      >
        {/* Outer guided approach countdown ring */}
        {cue && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-[3px]"
            style={{
              borderColor: pad.color,
              transform: `scale(${ringScale})`,
              opacity: 0.28 + cue.progress * 0.72,
              boxShadow: strikeNow ? `0 0 28px ${pad.glowColor}` : 'none',
            }}
          />
        )}

        {/* Active hit radial shockwave */}
        {hitStamp && (
          <span
            key={hitStamp}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 animate-pad-ripple"
            style={{ borderColor: pad.color }}
          />
        )}

        {/* Matte silicone circular pad disc */}
        <div
          className="relative flex flex-col items-center justify-center w-full h-full rounded-full border-[4px] sm:border-[5px] transition-colors duration-75"
          style={{
            backgroundColor: isHit
              ? `${pad.color}36`
              : strikeNow
                ? `${pad.color}${isCoachMode ? '44' : '28'}`
                : '#14171D',
            borderColor: pad.color,
            boxShadow: isHit
              ? `0 0 28px ${pad.glowColor}, inset 0 0 22px ${pad.glowColor}`
              : strikeNow
                ? `0 0 ${isCoachMode ? '38px' : '22px'} ${pad.glowColor}, inset 0 0 18px ${pad.glowColor}`
                : 'inset 0 6px 14px rgba(0,0,0,0.65), 0 6px 14px rgba(0,0,0,0.45)',
          }}
        >
          {/* Inner subtle silicone groove ring */}
          <div
            className="pointer-events-none absolute inset-1.5 rounded-full border"
            style={{ borderColor: `${pad.color}33` }}
          />

          {/* Drum / Cymbal silhouette */}
          <PadSilhouette
            padId={padId}
            color={pad.color}
            className="w-10 h-10 sm:w-12 sm:h-12 md:w-13 md:h-13 transition-transform duration-75"
          />

          {/* Authentic pad label */}
          <span
            className="font-display text-[11px] sm:text-xs md:text-sm font-bold tracking-wider mt-0.5 leading-none"
            style={{ color: strikeNow || isHit ? '#FFFFFF' : pad.color }}
          >
            {pad.label}
          </span>

          {/* Strike cue label for accessibility (non-hue-only state) */}
          {strikeNow && (
            <span
              className="mt-0.5 font-mono text-[9px] sm:text-[10px] font-bold tracking-widest text-white"
            >
              HIT
            </span>
          )}

          {/* Optional desktop keyboard shortcut hint */}
          {showKeyHints && !strikeNow && (
            <span className="hidden md:inline-block mt-0.5 font-mono text-[10px] text-[#94A0B5]">
              {pad.keyHint}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="w-full select-none">
      {/* Molded silicone roll-up drum mat body */}
      <div className="relative rounded-[28px] sm:rounded-[34px] bg-[#121212] border border-white/[0.09] shadow-[0_18px_50px_rgba(0,0,0,0.65)] overflow-hidden">
        {/* Top RIXTON Hardware Speaker & Kit Control Console */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#0A0A0A] border-b border-white/[0.07]">
          {/* Left Speaker Grille Slits + Brand Mark */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col gap-1" aria-hidden="true">
              <span className="block w-8 h-[2px] rounded-full bg-white/15" />
              <span className="block w-8 h-[2px] rounded-full bg-white/15" />
              <span className="block w-6 h-[2px] rounded-full bg-white/15" />
            </div>

            <div className="flex items-center gap-2.5">
              <span className="font-display font-extrabold tracking-[0.18em] text-sm sm:text-base text-white">
                RIXTON
              </span>
              {/* Live reactive hit LEDs — respond strictly to actual drum audio hits */}
              <div className="flex items-center gap-1" aria-hidden="true">
                {[0, 1, 2].map((lvl) => (
                  <span
                    key={lvl}
                    className="w-1.5 h-1.5 rounded-full transition-colors duration-75"
                    style={{
                      backgroundColor:
                        activeCount > lvl ? '#FF0033' : 'rgba(255, 0, 51, 0.22)',
                      boxShadow: activeCount > lvl ? '0 0 8px rgba(255, 0, 51, 0.85)' : 'none',
                    }}
                  />
                ))}
              </div>
              {midiConnectedName && (
                <span className="text-[11px] font-mono text-emerald-400 truncate max-w-[140px]">
                  USB: {midiConnectedName}
                </span>
              )}
            </div>
          </div>

          {/* Sound Kit Selector Buttons right on the hardware bar */}
          <div
            className="flex items-center gap-1 p-1 rounded-lg bg-[#1A1A1A] border border-white/[0.06] overflow-x-auto max-w-full"
            role="radiogroup"
            aria-label="Drum sound kit"
          >
            {DRUM_KITS.map((kit) => {
              const selected = kit.id === kitId;
              return (
                <button
                  key={kit.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectKit(kit.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                    selected
                      ? 'bg-white text-black font-semibold'
                      : 'text-[#AAAAAA] hover:text-white'
                  }`}
                >
                  {kit.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* 7-Pad Staggered Ergonomic Silicone Surface */}
        <div className="px-3 sm:px-6 pt-5 pb-5 sm:pt-6 sm:pb-7">
          {/* Upper Row: CRASH (Orange) · TOM 1 (Lavender) · RIDE (Red) */}
          <div className="grid grid-cols-3 gap-3 sm:gap-5 max-w-[540px] mx-auto mb-3 sm:mb-4 px-4 sm:px-8">
            {upperRow.map((padId) => renderSurfacePad(padId))}
          </div>

          {/* Lower Row: HI-HAT (Pink) · SNARE (Yellow) · TOM 2 (Blue) · TOM 3 (Green) */}
          <div className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-[700px] mx-auto">
            {lowerRow.map((padId) => renderSurfacePad(padId))}
          </div>
        </div>
      </div>

      {/* Virtual Foot Pedals Docked Directly Beneath the Mat (Mobile & Tablet Ergonomic Thumb Zone) */}
      <div className="mt-3 grid grid-cols-12 gap-2.5 sm:gap-3">
        {/* Left Foot: Hi-Hat Pedal + Open/Closed Toggle */}
        <div className="col-span-5 sm:col-span-4 flex gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onTriggerPad('hihat_pedal', 0.85);
            }}
            className="drum-pad-surface flex-1 min-h-[54px] rounded-xl border px-3 py-2 flex flex-col items-center justify-center transition-transform duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
            style={{
              backgroundColor: pedalActive ? 'rgba(236, 72, 153, 0.24)' : '#171A21',
              borderColor: pedalActive ? '#EC4899' : 'rgba(255, 255, 255, 0.1)',
              transform: pedalActive ? 'scale(0.97)' : 'scale(1)',
            }}
          >
            <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-pink-300 whitespace-nowrap">
              HI-HAT PEDAL
            </span>
            <span className="text-[11px] text-[#94A0B5] font-mono">
              {showKeyHints ? 'C · Chick' : 'Chick'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleHiHatOpen}
            aria-pressed={hihatOpen}
            title="Toggle Open or Closed Hi-Hat sound"
            className={`min-w-[54px] min-h-[54px] rounded-xl border px-2.5 py-2 flex flex-col items-center justify-center text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              hihatOpen
                ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                : 'bg-[#171A21] border-white/10 text-[#94A0B5] hover:text-white'
            }`}
          >
            <span className="font-semibold leading-tight">{hihatOpen ? 'Open' : 'Closed'}</span>
            <span className="text-[10px] opacity-80">Hat</span>
          </button>
        </div>

        {/* Right Foot: Bass / Kick Drum Pedal */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onTriggerPad('kick', 0.96);
          }}
          className="drum-pad-surface relative col-span-7 sm:col-span-8 min-h-[54px] rounded-xl border-2 px-4 py-2 flex items-center justify-between transition-transform duration-75 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          style={{
            backgroundColor: kickActive
              ? 'rgba(245, 158, 11, 0.3)'
              : kickCue?.strikeNow
                ? 'rgba(245, 158, 11, 0.24)'
                : '#171A21',
            borderColor:
              kickActive || kickCue?.strikeNow
                ? '#F59E0B'
                : kickCue
                  ? 'rgba(245, 158, 11, 0.55)'
                  : 'rgba(245, 158, 11, 0.32)',
            boxShadow:
              kickActive || kickCue?.strikeNow ? '0 0 24px rgba(245, 158, 11, 0.45)' : 'none',
            transform: kickActive ? 'scale(0.98)' : 'scale(1)',
          }}
        >
          {/* Progress sweep bar inside kick pedal when a kick cue is approaching */}
          {kickCue && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 bg-amber-500/20"
              style={{ width: `${Math.round(kickCue.progress * 100)}%` }}
            />
          )}

          <div className="relative flex items-center gap-2.5">
            <span className="font-display text-sm sm:text-base font-bold tracking-wider text-amber-300 whitespace-nowrap">
              BASS / KICK PEDAL
            </span>
            {kickCue?.strikeNow && (
              <span className="font-mono text-xs font-bold text-white">HIT</span>
            )}
          </div>

          <span className="relative font-mono text-xs text-[#94A0B5] whitespace-nowrap">
            {showKeyHints ? 'SPACE' : 'TAP'}
          </span>
        </button>
      </div>
    </div>
  );
};
