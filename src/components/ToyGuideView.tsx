import React from 'react';
import { Cable, Headphones, Smartphone, Volume2 } from 'lucide-react';
import { PadId, RIXTON_PADS, SurfacePadId } from '../types/drum';
import { PadSilhouette } from './PadSilhouette';
import { PWAInstallButton } from './PWAInstallButton';

interface ToyGuideViewProps {
  onTestPad: (padId: PadId) => void;
  onStartCoach: () => void;
  midiSupported: boolean;
  midiDevices: string[];
}

const ORDERED_SURFACE_PADS: SurfacePadId[] = [
  'hihat',
  'crash',
  'snare',
  'tom1',
  'tom2',
  'ride',
  'tom3',
];

export const ToyGuideView: React.FC<ToyGuideViewProps> = ({
  onTestPad,
  onStartCoach,
  midiSupported,
  midiDevices,
}) => {
  return (
    <div className="space-y-8">
      {/* Hero Setup Split — matches your real Rixton kit photo with practical Toy Coach instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-[#121212] border border-white/[0.08] p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#FF0033]">
              Hardware Companion Setup
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight [text-wrap:balance]">
              Turn Your Rixton Roll-Up Mat Into a Guided Drum Coach
            </h1>
            <p className="text-sm text-[#AAAAAA] leading-relaxed max-w-xl">
              Prop your phone or tablet right behind the RIXTON speaker console so every color-coded pad on screen aligns 1:1 with the rubber pad directly below your drumsticks.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Smartphone className="w-4 h-4 text-[#FF0033] shrink-0" />
                <span>1. Switch to Toy Coach</span>
              </div>
              <p className="text-xs text-[#AAAAAA] leading-relaxed">
                Select <strong className="text-white">Toy Coach</strong> on the Play Kit screen. Pads flash with extra-bright countdown rings you can read peripherally while striking your real toy.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Headphones className="w-4 h-4 text-[#FF0033] shrink-0" />
                <span>2. Mute Guide Drums</span>
              </div>
              <p className="text-xs text-[#AAAAAA] leading-relaxed">
                Tap <strong className="text-white">Guide Drums Muted</strong> so your phone plays only the music while your physical Rixton speaker supplies the live drum hits.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Volume2 className="w-4 h-4 text-[#FF0033] shrink-0" />
                <span>3. Slow Down Tricky Fills</span>
              </div>
              <p className="text-xs text-[#AAAAAA] leading-relaxed">
                Drop speed to <strong className="text-white">0.5x or 0.75x</strong> on imported MP3 or YouTube songs until your hands memorize the Tom 1 → Tom 2 → Tom 3 rolls.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Cable className="w-4 h-4 text-[#FF0033] shrink-0" />
                <span>4. Optional USB-MIDI Link</span>
              </div>
              <p className="text-xs text-[#AAAAAA] leading-relaxed">
                {midiDevices.length > 0
                  ? `Connected: ${midiDevices.join(', ')}. Real pad hits score automatically.`
                  : midiSupported
                    ? 'Plug your Rixton USB cable into a desktop or Android OTG adapter to score physical hits automatically.'
                    : 'Your browser does not expose Web MIDI — use Toy Coach visual mode or play directly on the touch mat.'}
              </p>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={onStartCoach}
              className="px-5 py-2.5 min-h-[44px] rounded-full bg-[#FF0033] hover:bg-[#FF1A47] text-white font-semibold text-sm transition-colors whitespace-nowrap"
            >
              Launch Toy Coach Mode
            </button>
          </div>
        </div>

        {/* User's actual Rixton drum kit reference image */}
        <div className="lg:col-span-5 rounded-2xl bg-[#171A21] border border-white/[0.08] overflow-hidden flex flex-col">
          <div className="relative flex-1 min-h-[240px] bg-[#111318] flex items-center justify-center overflow-hidden">
            <img
              src="/assets/aistudio/20261225_133316_48a899d1.jpg"
              alt="Rixton 7-pad roll-up electronic drum kit physical pad reference"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Your Rixton 7-Pad Layout</span>
              <span className="font-mono text-[#CBD5E1]">Console at Top</span>
            </div>
          </div>
        </div>
      </div>

      {/* Android Standalone Install & APK Packaging Card */}
      <PWAInstallButton variant="card" />

      {/* Interactive Pad-by-Pad Sound Test & Color Map */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-white">
            7-Pad Color & Sound Map
          </h2>
          <span className="text-xs text-[#94A0B5]">
            Tap any pad below to audition its sound
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ORDERED_SURFACE_PADS.map((padId) => {
            const pad = RIXTON_PADS[padId];
            return (
              <button
                key={pad.id}
                type="button"
                onClick={() => onTestPad(pad.id)}
                className="text-left rounded-2xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] p-4 flex items-start gap-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <div
                  className="w-12 h-12 rounded-full border-2 flex items-center justify-center shrink-0 bg-[#111318]"
                  style={{ borderColor: pad.color }}
                >
                  <PadSilhouette padId={padId} color={pad.color} className="w-7 h-7" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-display text-sm font-bold tracking-wide"
                      style={{ color: pad.color }}
                    >
                      {pad.label}
                    </span>
                    <span className="font-mono text-[11px] text-[#94A0B5]">
                      Key {pad.keyHint}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A0B5] leading-relaxed">
                    {pad.description}
                  </p>
                </div>
              </button>
            );
          })}

          {/* Bass Kick Pedal Card */}
          <button
            type="button"
            onClick={() => onTestPad('kick')}
            className="text-left rounded-2xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] p-4 flex items-start gap-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <div className="w-12 h-12 rounded-full border-2 border-amber-500 flex items-center justify-center shrink-0 bg-[#111318] font-mono text-xs font-bold text-amber-400">
              BD
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold tracking-wide text-amber-400">
                  BASS / KICK
                </span>
                <span className="font-mono text-[11px] text-[#94A0B5]">
                  SPACE
                </span>
              </div>
              <p className="text-xs text-[#94A0B5] leading-relaxed">
                {RIXTON_PADS.kick.description}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
