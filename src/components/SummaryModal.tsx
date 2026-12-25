import React from 'react';
import { Award, RotateCcw, X } from 'lucide-react';
import { Difficulty, PlayMode, SessionStats, SongTrack } from '../types/drum';

interface SummaryModalProps {
  song: SongTrack;
  difficulty: Difficulty;
  mode: PlayMode;
  stats: SessionStats;
  isNewBest: boolean;
  onPlayAgain: () => void;
  onClose: () => void;
}

export const SummaryModal: React.FC<SummaryModalProps> = ({
  song,
  difficulty,
  mode,
  stats,
  isNewBest,
  onPlayAgain,
  onClose,
}) => {
  const totalEvaluated = stats.perfect + stats.good + stats.miss;
  const accuracy =
    totalEvaluated > 0
      ? Math.round(((stats.perfect + stats.good * 0.65) / totalEvaluated) * 100)
      : 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#161616] border border-white/[0.1] p-6 space-y-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#FF0033]">
              {mode === 'toy_coach' ? 'Practice Complete' : 'Session Summary'}
            </p>
            <h2 id="summary-title" className="font-display text-2xl font-bold text-white">
              {song.title}
            </h2>
            <p className="text-xs text-[#AAAAAA]">
              <span className="capitalize">{difficulty}</span> · <span className="font-mono">{song.bpm} BPM</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close summary"
            className="min-w-[40px] min-h-[40px] rounded-full bg-[#242424] text-[#AAAAAA] hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'screen_play' ? (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-[#0D0D0D] border border-white/[0.06] p-3.5">
                <div className="font-mono text-2xl font-bold text-white">{accuracy}%</div>
                <div className="text-xs text-[#AAAAAA] mt-1">Accuracy</div>
              </div>
              <div className="rounded-2xl bg-[#0D0D0D] border border-white/[0.06] p-3.5">
                <div className="font-mono text-2xl font-bold text-[#FF0033]">
                  {stats.score.toLocaleString()}
                </div>
                <div className="text-xs text-[#AAAAAA] mt-1">Score</div>
              </div>
              <div className="rounded-2xl bg-[#0D0D0D] border border-white/[0.06] p-3.5">
                <div className="font-mono text-2xl font-bold text-emerald-400">
                  {stats.maxCombo}x
                </div>
                <div className="text-xs text-[#AAAAAA] mt-1">Best Streak</div>
              </div>
            </div>

            <div className="flex items-center justify-around py-2 border-y border-white/[0.06] text-xs font-mono">
              <span className="text-emerald-400">Perfect: {stats.perfect}</span>
              <span className="text-amber-300">Good: {stats.good}</span>
              <span className="text-red-400">Miss: {stats.miss}</span>
            </div>

            {isNewBest && (
              <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                <Award className="w-4 h-4 shrink-0" />
                <span>New personal best recorded for this track.</span>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-[#AAAAAA] leading-relaxed">
            Great practice run on your Rixton drum kit! Try bumping up the playback speed or switching to the next difficulty level when you feel locked in.
          </p>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-full bg-[#FF0033] hover:bg-[#FF1A47] text-white font-semibold text-sm transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 min-h-[44px] rounded-full bg-[#242424] hover:bg-[#303030] text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
