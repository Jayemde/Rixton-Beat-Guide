import React, { useEffect, useRef } from 'react';
import {
  ChartNote,
  HIGHWAY_LANES,
  HitJudgment,
  PlayMode,
  PlaybackStatus,
  RIXTON_PADS,
} from '../types/drum';

export interface ActiveJudgmentToast {
  id: number;
  judgment: HitJudgment;
  padLabel: string;
  color: string;
  timestamp: number;
}

interface NoteHighwayProps {
  notes: ChartNote[];
  songTimeRef: React.MutableRefObject<number>;
  hitNoteIdsRef: React.MutableRefObject<Set<string>>;
  missedNoteIdsRef: React.MutableRefObject<Set<string>>;
  bpm: number;
  status: PlaybackStatus;
  countInBeat: number | null;
  mode: PlayMode;
  mirrorMat: boolean;
  lastJudgment: ActiveJudgmentToast | null;
  score: number;
  combo: number;
}

const LOOKAHEAD_SEC = 2.0;

export const NoteHighway: React.FC<NoteHighwayProps> = ({
  notes,
  songTimeRef,
  hitNoteIdsRef,
  missedNoteIdsRef,
  bpm,
  status,
  countInBeat,
  mode,
  mirrorMat,
  lastJudgment,
  score,
  combo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const lanes = mirrorMat ? [...HIGHWAY_LANES].reverse() : HIGHWAY_LANES;
    const laneIndexMap = new Map<string, number>();
    lanes.forEach((padId, idx) => laneIndexMap.set(padId, idx));

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(150, Math.floor(rect.height));

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background studio slate surface
      ctx.fillStyle = '#11141B';
      ctx.fillRect(0, 0, width, height);

      const strikeY = height - 34;
      const topY = 12;
      const travelHeight = strikeY - topY;
      const laneCount = lanes.length;
      const laneW = width / laneCount;

      const currentSec = songTimeRef.current;

      // Subtle vertical lane dividers + pad header tints
      for (let i = 0; i < laneCount; i++) {
        const x = i * laneW;
        const pad = RIXTON_PADS[lanes[i]];
        if (i % 2 === 1) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
          ctx.fillRect(x, 0, laneW, height);
        }
        if (i > 0) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }

        // Bottom lane strike target circle
        const cx = x + laneW / 2;
        ctx.fillStyle = `${pad.color}22`;
        ctx.strokeStyle = `${pad.color}99`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx - Math.min(laneW * 0.36, 26), strikeY - 9, Math.min(laneW * 0.72, 52), 18, 9);
        ctx.fill();
        ctx.stroke();

        // Compact lane pad label below strike line
        ctx.fillStyle = pad.color;
        ctx.font = '600 10px "Outfit", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(width < 460 ? pad.shortLabel : pad.label, cx, height - 12);
      }

      // Scrolling beat grid lines
      const beatSec = 60 / Math.max(60, bpm);
      const firstBeat = Math.max(0, Math.floor(currentSec / beatSec));
      const lastBeat = Math.ceil((currentSec + LOOKAHEAD_SEC) / beatSec);
      for (let b = firstBeat; b <= lastBeat; b++) {
        const beatTime = b * beatSec;
        const delta = beatTime - currentSec;
        if (delta < -0.1 || delta > LOOKAHEAD_SEC) continue;
        const y = strikeY - (delta / LOOKAHEAD_SEC) * travelHeight;
        const isMeasure = b % 4 === 0;
        ctx.strokeStyle = isMeasure ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = isMeasure ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Main horizontal strike line
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, strikeY);
      ctx.lineTo(width, strikeY);
      ctx.stroke();

      // Render Kick drum wide bars first (behind pad notes)
      const hitSet = hitNoteIdsRef.current;
      const missSet = missedNoteIdsRef.current;

      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        const delta = n.timeSec - currentSec;
        if (delta < -0.22) continue;
        if (delta > LOOKAHEAD_SEC) break;
        if (hitSet.has(n.id)) continue;

        const y = strikeY - (delta / LOOKAHEAD_SEC) * travelHeight;
        const isMissed = missSet.has(n.id);

        if (n.padId === 'kick') {
          ctx.save();
          ctx.globalAlpha = isMissed ? 0.25 : 0.9;
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.roundRect(10, y - 4, width - 20, 8, 4);
          ctx.fill();
          ctx.fillStyle = '#0E1014';
          ctx.font = '700 8px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('KICK', width / 2, y);
          ctx.restore();
        }
      }

      // Render 7 surface pad notes
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (n.padId === 'kick' || n.padId === 'hihat_pedal') continue;
        const delta = n.timeSec - currentSec;
        if (delta < -0.22) continue;
        if (delta > LOOKAHEAD_SEC) break;
        if (hitSet.has(n.id)) continue;

        const laneIdx = laneIndexMap.get(n.padId);
        if (laneIdx === undefined) continue;

        const pad = RIXTON_PADS[n.padId];
        const cx = laneIdx * laneW + laneW / 2;
        const y = strikeY - (delta / LOOKAHEAD_SEC) * travelHeight;
        const isMissed = missSet.has(n.id);
        const nearHit = Math.abs(delta) < 0.14;

        ctx.save();
        ctx.globalAlpha = isMissed ? 0.25 : 1;

        const pillW = Math.min(laneW * 0.72, 52);
        const pillH = nearHit ? 20 : 16;

        if (nearHit) {
          ctx.shadowColor = pad.color;
          ctx.shadowBlur = 16;
        }

        ctx.fillStyle = pad.color;
        ctx.beginPath();
        ctx.roundRect(cx - pillW / 2, y - pillH / 2, pillW, pillH, 8);
        ctx.fill();

        // Crisp inner highlight stripe
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.roundRect(cx - pillW * 0.34, y - pillH / 2 + 3, pillW * 0.68, 3, 2);
        ctx.fill();

        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [notes, songTimeRef, hitNoteIdsRef, missedNoteIdsRef, bpm, mirrorMat]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[185px] sm:h-[220px] rounded-2xl overflow-hidden border border-white/[0.08] bg-[#11141B]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Unobtrusive Top-Left Mode / Coach HUD */}
      <div className="pointer-events-none absolute top-2.5 left-3 right-3 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-[#94A0B5]">
          <span className="font-medium text-white">
            {mode === 'toy_coach' ? 'Toy Coach Guide' : 'Guided Highway'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{bpm} BPM</span>
        </div>

        {mode === 'screen_play' && (
          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="text-[#94A0B5]">
              Score <strong className="text-white">{score.toLocaleString()}</strong>
            </span>
            {combo >= 2 && (
              <span className="text-amber-400 font-semibold">{combo}x Streak</span>
            )}
          </div>
        )}
      </div>

      {/* Live Hit Judgment Callout */}
      {lastJudgment && mode === 'screen_play' && status === 'PLAYING' && (
        <div
          key={lastJudgment.id}
          className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 text-center"
        >
          <span
            className="font-display text-sm sm:text-base font-extrabold tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
            style={{
              color:
                lastJudgment.judgment === 'perfect'
                  ? '#4ADE80'
                  : lastJudgment.judgment === 'good'
                    ? '#FACC15'
                    : '#F87171',
            }}
          >
            {lastJudgment.judgment === 'perfect'
              ? 'PERFECT'
              : lastJudgment.judgment === 'good'
                ? 'GOOD'
                : 'MISS'}
          </span>
        </div>
      )}

      {/* 4-Beat Count-In Overlay */}
      {status === 'COUNT_IN' && countInBeat !== null && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#0E1014]/65 backdrop-blur-[2px]">
          <span className="text-xs font-medium tracking-wider text-amber-300 mb-1">
            GET READY
          </span>
          <span className="font-display text-5xl sm:text-6xl font-extrabold text-white tabular-nums">
            {countInBeat}
          </span>
        </div>
      )}
    </div>
  );
};
