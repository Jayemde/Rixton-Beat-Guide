import {
  BackingSynthEvent,
  ChartNote,
  CoverStyle,
  PadId,
  PlaylistMix,
  SongTrack,
  TrackGenre,
} from '../types/drum';

interface PatternStep {
  /** 16th-note index within a 4/4 bar (0..15) */
  step: number;
  pad: PadId;
  vel?: number;
}

function buildPatternTrack(options: {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: TrackGenre;
  bpm: number;
  bars: number;
  description: string;
  cover: CoverStyle;
  easyBar: (bar: number) => PatternStep[];
  mediumBar: (bar: number) => PatternStep[];
  proBar: (bar: number) => PatternStep[];
  chords: Array<{ root: number; notes: number[] }>;
  bassPattern: number[];
  leadPattern?: Array<{ step: number; offset: number; durSteps: number }>;
}): SongTrack {
  const {
    id,
    title,
    artist,
    album,
    genre,
    bpm,
    bars,
    description,
    cover,
    easyBar,
    mediumBar,
    proBar,
    chords,
    bassPattern,
    leadPattern = [],
  } = options;

  const beatSec = 60 / bpm;
  const sixteenthSec = beatSec / 4;
  const startOffset = beatSec * 1.5;

  const compileChart = (fn: (bar: number) => PatternStep[], prefix: string): ChartNote[] => {
    const notes: ChartNote[] = [];
    let idx = 0;
    for (let bar = 0; bar < bars; bar++) {
      const steps = fn(bar);
      for (const s of steps) {
        const timeSec = startOffset + (bar * 16 + s.step) * sixteenthSec;
        notes.push({
          id: `${id}-${prefix}-${idx++}`,
          timeSec: Number(timeSec.toFixed(3)),
          padId: s.pad,
          velocity: s.vel ?? 0.85,
        });
      }
    }
    notes.sort((a, b) => a.timeSec - b.timeSec);
    return notes;
  };

  const backingEvents: BackingSynthEvent[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const chord = chords[bar % chords.length];
    const barStart = startOffset + bar * 16 * sixteenthSec;

    for (const beatIdx of [0, 8]) {
      const t = barStart + beatIdx * sixteenthSec;
      for (const midiNote of chord.notes) {
        backingEvents.push({
          timeSec: Number(t.toFixed(3)),
          midiNote,
          durationSec: beatSec * 1.65,
          gain: beatIdx === 0 ? 0.48 : 0.34,
          voice: 'chord',
        });
      }
    }

    for (const step of bassPattern) {
      const t = barStart + step * sixteenthSec;
      backingEvents.push({
        timeSec: Number(t.toFixed(3)),
        midiNote: chord.root + (step === 14 ? 7 : 0),
        durationSec: sixteenthSec * 2.2,
        gain: step === 0 ? 0.78 : 0.62,
        voice: 'bass',
      });
    }

    if (leadPattern.length > 0 && bar % 2 === 1) {
      for (const l of leadPattern) {
        const t = barStart + l.step * sixteenthSec;
        backingEvents.push({
          timeSec: Number(t.toFixed(3)),
          midiNote: chord.root + 24 + l.offset,
          durationSec: l.durSteps * sixteenthSec,
          gain: 0.42,
          voice: 'lead',
        });
      }
    }
  }

  backingEvents.sort((a, b) => a.timeSec - b.timeSec);
  const durationSec = startOffset + bars * 16 * sixteenthSec + beatSec * 2;

  return {
    id,
    title,
    artist,
    album,
    genre,
    bpm,
    durationSec,
    source: 'built-in',
    description,
    cover,
    charts: {
      easy: compileChart(easyBar, 'e'),
      medium: compileChart(mediumBar, 'm'),
      pro: compileChart(proBar, 'p'),
    },
    backingEvents,
  };
}

export const STARTER_SONGS: SongTrack[] = [
  buildPatternTrack({
    id: 'starter-first-rock',
    title: 'First Rock Groove',
    artist: 'Garage Session',
    album: 'Rock Essentials',
    genre: 'Rock',
    bpm: 94,
    bars: 12,
    description: 'Steady Hi-Hat and Snare backbeat with orange Crash accents — ideal warm-up.',
    cover: { primary: '#2B0912', secondary: '#591423', accent: '#FF0033', motif: 'vinyl' },
    chords: [
      { root: 40, notes: [52, 59, 64] },
      { root: 36, notes: [48, 55, 60] },
      { root: 43, notes: [55, 62, 67] },
      { root: 38, notes: [50, 57, 62] },
    ],
    bassPattern: [0, 4, 8, 12],
    leadPattern: [
      { step: 0, offset: 7, durSteps: 3 },
      { step: 4, offset: 12, durSteps: 3 },
      { step: 8, offset: 10, durSteps: 4 },
      { step: 12, offset: 7, durSteps: 3 },
    ],
    easyBar: (bar) => {
      if ((bar + 1) % 4 === 0) {
        return [
          { step: 0, pad: 'hihat' },
          { step: 4, pad: 'snare', vel: 0.92 },
          { step: 8, pad: 'tom1', vel: 0.9 },
          { step: 12, pad: 'tom2', vel: 0.92 },
        ];
      }
      return [
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.92 },
        { step: 4, pad: 'snare', vel: 0.95 },
        { step: 8, pad: 'hihat', vel: 0.85 },
        { step: 12, pad: 'snare', vel: 0.95 },
      ];
    },
    mediumBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.95 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.9 },
        { step: 2, pad: 'hihat', vel: 0.72 },
        { step: 4, pad: 'snare', vel: 0.95 },
        { step: 4, pad: 'hihat', vel: 0.75 },
        { step: 6, pad: 'hihat', vel: 0.72 },
        { step: 8, pad: 'kick', vel: 0.92 },
        { step: 8, pad: 'hihat', vel: 0.8 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 10, pad: 'tom1', vel: 0.9 },
          { step: 12, pad: 'tom2', vel: 0.92 },
          { step: 14, pad: 'tom3', vel: 0.95 },
        ];
      }
      return [
        ...base,
        { step: 10, pad: 'hihat', vel: 0.72 },
        { step: 12, pad: 'snare', vel: 0.95 },
        { step: 12, pad: 'hihat', vel: 0.75 },
        { step: 14, pad: 'hihat', vel: 0.72 },
      ];
    },
    proBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.96 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.92 },
        { step: 2, pad: 'hihat', vel: 0.75 },
        { step: 4, pad: 'snare', vel: 0.96 },
        { step: 4, pad: 'hihat', vel: 0.78 },
        { step: 6, pad: 'kick', vel: 0.84 },
        { step: 6, pad: 'hihat', vel: 0.74 },
        { step: 8, pad: 'kick', vel: 0.94 },
        { step: 8, pad: 'hihat', vel: 0.82 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 10, pad: 'snare', vel: 0.86 },
          { step: 11, pad: 'tom1', vel: 0.88 },
          { step: 12, pad: 'tom1', vel: 0.9 },
          { step: 13, pad: 'tom2', vel: 0.9 },
          { step: 14, pad: 'tom3', vel: 0.95 },
          { step: 15, pad: 'tom3', vel: 0.95 },
        ];
      }
      return [
        ...base,
        { step: 10, pad: 'hihat', vel: 0.75 },
        { step: 12, pad: 'snare', vel: 0.96 },
        { step: 12, pad: 'hihat', vel: 0.78 },
        { step: 14, pad: 'kick', vel: 0.8 },
        { step: 14, pad: 'hihat', vel: 0.75 },
      ];
    },
  }),

  buildPatternTrack({
    id: 'starter-tom-express',
    title: 'Tom Roll Express',
    artist: 'Rixton Lab',
    album: 'Drum Bootcamp',
    genre: 'Practice',
    bpm: 104,
    bars: 12,
    description: 'Walks your hands smoothly across Tom 1 (lavender), Tom 2 (blue), and Tom 3 (green).',
    cover: { primary: '#0F1F38', secondary: '#1D3557', accent: '#38BDF8', motif: 'bars' },
    chords: [
      { root: 45, notes: [57, 60, 64] },
      { root: 41, notes: [53, 57, 60] },
      { root: 36, notes: [48, 52, 55] },
      { root: 43, notes: [55, 59, 62] },
    ],
    bassPattern: [0, 3, 6, 8, 12],
    leadPattern: [
      { step: 0, offset: 0, durSteps: 2 },
      { step: 2, offset: 3, durSteps: 2 },
      { step: 4, offset: 7, durSteps: 4 },
      { step: 10, offset: 5, durSteps: 4 },
    ],
    easyBar: (bar) => {
      if (bar % 2 === 1) {
        return [
          { step: 0, pad: 'tom1', vel: 0.9 },
          { step: 4, pad: 'tom2', vel: 0.9 },
          { step: 8, pad: 'tom3', vel: 0.95 },
          { step: 12, pad: 'crash', vel: 0.92 },
        ];
      }
      return [
        { step: 0, pad: 'hihat', vel: 0.85 },
        { step: 4, pad: 'snare', vel: 0.95 },
        { step: 8, pad: 'tom1', vel: 0.88 },
        { step: 12, pad: 'snare', vel: 0.95 },
      ];
    },
    mediumBar: (bar) => {
      if (bar % 2 === 1) {
        return [
          { step: 0, pad: 'kick', vel: 0.9 },
          { step: 0, pad: 'snare', vel: 0.92 },
          { step: 2, pad: 'tom1', vel: 0.88 },
          { step: 4, pad: 'tom1', vel: 0.9 },
          { step: 6, pad: 'tom2', vel: 0.88 },
          { step: 8, pad: 'tom2', vel: 0.92 },
          { step: 10, pad: 'tom3', vel: 0.92 },
          { step: 12, pad: 'tom3', vel: 0.96 },
          { step: 14, pad: 'crash', vel: 0.95 },
        ];
      }
      return [
        { step: 0, pad: 'kick', vel: 0.92 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.9 },
        { step: 4, pad: 'snare', vel: 0.95 },
        { step: 6, pad: 'tom1', vel: 0.84 },
        { step: 8, pad: 'kick', vel: 0.9 },
        { step: 8, pad: 'tom2', vel: 0.88 },
        { step: 12, pad: 'snare', vel: 0.95 },
        { step: 14, pad: 'tom3', vel: 0.9 },
      ];
    },
    proBar: (bar) => {
      if (bar % 2 === 1) {
        return [
          { step: 0, pad: 'kick', vel: 0.95 },
          { step: 0, pad: 'snare', vel: 0.94 },
          { step: 2, pad: 'snare', vel: 0.85 },
          { step: 4, pad: 'tom1', vel: 0.9 },
          { step: 6, pad: 'tom1', vel: 0.88 },
          { step: 8, pad: 'tom2', vel: 0.92 },
          { step: 9, pad: 'tom2', vel: 0.84 },
          { step: 10, pad: 'tom3', vel: 0.92 },
          { step: 12, pad: 'tom3', vel: 0.96 },
          { step: 14, pad: 'kick', vel: 0.92 },
          { step: 14, pad: 'crash', vel: 0.96 },
        ];
      }
      return [
        { step: 0, pad: 'kick', vel: 0.94 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'ride', vel: 0.9 },
        { step: 2, pad: 'ride', vel: 0.78 },
        { step: 4, pad: 'snare', vel: 0.95 },
        { step: 6, pad: 'tom1', vel: 0.88 },
        { step: 8, pad: 'kick', vel: 0.92 },
        { step: 8, pad: 'tom2', vel: 0.9 },
        { step: 10, pad: 'ride', vel: 0.78 },
        { step: 12, pad: 'snare', vel: 0.95 },
        { step: 14, pad: 'tom3', vel: 0.92 },
      ];
    },
  }),

  buildPatternTrack({
    id: 'starter-funky-pocket',
    title: 'Funky Pocket',
    artist: 'Velvet Groove',
    album: 'Midnight Sessions',
    genre: 'Funk',
    bpm: 108,
    bars: 12,
    description: 'Syncopated snare pops and snappy Hi-Hat grooves built for rhythmic precision.',
    cover: { primary: '#2D1A06', secondary: '#5C3409', accent: '#FACC15', motif: 'rings' },
    chords: [
      { root: 38, notes: [50, 57, 60, 64] },
      { root: 43, notes: [55, 59, 62, 65] },
      { root: 38, notes: [50, 57, 60, 64] },
      { root: 45, notes: [57, 61, 64, 67] },
    ],
    bassPattern: [0, 3, 6, 10, 12, 14],
    leadPattern: [
      { step: 2, offset: 3, durSteps: 2 },
      { step: 6, offset: 7, durSteps: 2 },
      { step: 10, offset: 10, durSteps: 3 },
      { step: 14, offset: 7, durSteps: 2 },
    ],
    easyBar: (bar) => [
      { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.88 },
      { step: 4, pad: 'snare', vel: 0.95 },
      { step: 8, pad: 'hihat', vel: 0.84 },
      { step: 10, pad: 'hihat', vel: 0.8 },
      { step: 12, pad: 'snare', vel: 0.95 },
    ],
    mediumBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const steps: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.95 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.9 },
        { step: 2, pad: 'hihat', vel: 0.78 },
        { step: 4, pad: 'snare', vel: 0.96 },
        { step: 6, pad: 'hihat', vel: 0.78 },
        { step: 8, pad: 'hihat', vel: 0.82 },
        { step: 10, pad: 'kick', vel: 0.9 },
        { step: 10, pad: 'hihat', vel: 0.8 },
        { step: 12, pad: 'snare', vel: 0.96 },
      ];
      if (isFill) {
        steps.push({ step: 14, pad: 'tom1', vel: 0.9 }, { step: 15, pad: 'tom2', vel: 0.92 });
      } else {
        steps.push({ step: 14, pad: 'hihat', vel: 0.8 }, { step: 15, pad: 'snare', vel: 0.62 });
      }
      return steps;
    },
    proBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const steps: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.96 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.92 },
        { step: 2, pad: 'hihat', vel: 0.76 },
        { step: 3, pad: 'kick', vel: 0.82 },
        { step: 4, pad: 'snare', vel: 0.98 },
        { step: 6, pad: 'hihat', vel: 0.78 },
        { step: 7, pad: 'snare', vel: 0.6 },
        { step: 8, pad: 'hihat', vel: 0.82 },
        { step: 10, pad: 'kick', vel: 0.92 },
        { step: 10, pad: 'hihat', vel: 0.8 },
        { step: 12, pad: 'snare', vel: 0.98 },
      ];
      if (isFill) {
        steps.push(
          { step: 13, pad: 'tom1', vel: 0.88 },
          { step: 14, pad: 'tom2', vel: 0.92 },
          { step: 15, pad: 'tom3', vel: 0.95 },
        );
      } else {
        steps.push({ step: 14, pad: 'hihat', vel: 0.82 }, { step: 15, pad: 'snare', vel: 0.65 });
      }
      return steps;
    },
  }),

  buildPatternTrack({
    id: 'starter-ride-drive',
    title: 'Ride & Drive',
    artist: 'Overdrive Echo',
    album: 'Highway Anthems',
    genre: 'Rock',
    bpm: 122,
    bars: 16,
    description: 'High-energy driving groove anchored on the red Ride cymbal with punchy Crash hits.',
    cover: { primary: '#260808', secondary: '#5A1111', accent: '#EF4444', motif: 'prism' },
    chords: [
      { root: 42, notes: [54, 57, 61] },
      { root: 38, notes: [50, 54, 57] },
      { root: 45, notes: [57, 61, 64] },
      { root: 40, notes: [52, 56, 59] },
    ],
    bassPattern: [0, 2, 4, 8, 10, 12],
    leadPattern: [
      { step: 0, offset: 7, durSteps: 2 },
      { step: 4, offset: 9, durSteps: 2 },
      { step: 8, offset: 12, durSteps: 4 },
      { step: 12, offset: 11, durSteps: 3 },
    ],
    easyBar: (bar) => [
      { step: 0, pad: bar % 4 === 0 ? 'crash' : 'ride', vel: 0.92 },
      { step: 4, pad: 'snare', vel: 0.95 },
      { step: 8, pad: 'ride', vel: 0.88 },
      { step: 12, pad: (bar + 1) % 4 === 0 ? 'tom3' : 'snare', vel: 0.95 },
    ],
    mediumBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.94 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'ride', vel: 0.92 },
        { step: 2, pad: 'ride', vel: 0.76 },
        { step: 4, pad: 'snare', vel: 0.96 },
        { step: 4, pad: 'ride', vel: 0.78 },
        { step: 6, pad: 'ride', vel: 0.76 },
        { step: 8, pad: 'kick', vel: 0.92 },
        { step: 8, pad: 'ride', vel: 0.82 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 10, pad: 'tom1', vel: 0.9 },
          { step: 12, pad: 'tom2', vel: 0.92 },
          { step: 14, pad: 'tom3', vel: 0.96 },
        ];
      }
      return [
        ...base,
        { step: 10, pad: 'kick', vel: 0.86 },
        { step: 10, pad: 'ride', vel: 0.76 },
        { step: 12, pad: 'snare', vel: 0.96 },
        { step: 12, pad: 'ride', vel: 0.8 },
        { step: 14, pad: 'ride', vel: 0.76 },
      ];
    },
    proBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.96 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'ride', vel: 0.94 },
        { step: 2, pad: 'ride', vel: 0.78 },
        { step: 4, pad: 'snare', vel: 0.98 },
        { step: 4, pad: 'ride', vel: 0.8 },
        { step: 6, pad: 'kick', vel: 0.86 },
        { step: 6, pad: 'ride', vel: 0.78 },
        { step: 8, pad: 'kick', vel: 0.94 },
        { step: 8, pad: 'ride', vel: 0.84 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 10, pad: 'snare', vel: 0.9 },
          { step: 11, pad: 'snare', vel: 0.86 },
          { step: 12, pad: 'tom1', vel: 0.92 },
          { step: 13, pad: 'tom2', vel: 0.92 },
          { step: 14, pad: 'tom3', vel: 0.96 },
          { step: 15, pad: 'kick', vel: 0.9 },
        ];
      }
      return [
        ...base,
        { step: 10, pad: 'kick', vel: 0.88 },
        { step: 10, pad: 'ride', vel: 0.78 },
        { step: 12, pad: 'snare', vel: 0.98 },
        { step: 12, pad: 'ride', vel: 0.82 },
        { step: 14, pad: 'ride', vel: 0.78 },
        { step: 15, pad: 'kick', vel: 0.82 },
      ];
    },
  }),

  buildPatternTrack({
    id: 'starter-midnight-lofi',
    title: 'Midnight Rain Loop',
    artist: 'Cassette Club',
    album: 'Late Night Beats',
    genre: 'Lo-Fi',
    bpm: 84,
    bars: 12,
    description: 'Laid-back 84 BPM chill groove — relaxed Hi-Hat pulse and mellow floor tom accents.',
    cover: { primary: '#1E1433', secondary: '#3B2366', accent: '#C4B5FD', motif: 'wave' },
    chords: [
      { root: 41, notes: [53, 57, 60, 64] },
      { root: 40, notes: [52, 55, 59, 62] },
      { root: 38, notes: [50, 53, 57, 60] },
      { root: 36, notes: [48, 52, 55, 59] },
    ],
    bassPattern: [0, 6, 10],
    leadPattern: [
      { step: 2, offset: 4, durSteps: 4 },
      { step: 8, offset: 7, durSteps: 5 },
    ],
    easyBar: (bar) => [
      { step: 0, pad: 'hihat', vel: 0.78 },
      { step: 4, pad: 'snare', vel: 0.88 },
      { step: 8, pad: bar % 4 === 3 ? 'tom3' : 'hihat', vel: 0.8 },
      { step: 12, pad: 'snare', vel: 0.88 },
    ],
    mediumBar: (bar) => [
      { step: 0, pad: 'kick', vel: 0.9 },
      { step: 0, pad: bar % 4 === 0 ? 'ride' : 'hihat', vel: 0.8 },
      { step: 2, pad: 'hihat', vel: 0.65 },
      { step: 4, pad: 'snare', vel: 0.92 },
      { step: 6, pad: 'kick', vel: 0.82 },
      { step: 8, pad: 'hihat', vel: 0.75 },
      { step: 10, pad: 'kick', vel: 0.86 },
      { step: 12, pad: 'snare', vel: 0.92 },
      { step: 14, pad: (bar + 1) % 4 === 0 ? 'tom3' : 'hihat', vel: 0.75 },
    ],
    proBar: (bar) => [
      { step: 0, pad: 'kick', vel: 0.92 },
      { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.84 },
      { step: 2, pad: 'hihat', vel: 0.68 },
      { step: 4, pad: 'snare', vel: 0.94 },
      { step: 4, pad: 'hihat', vel: 0.7 },
      { step: 6, pad: 'kick', vel: 0.84 },
      { step: 7, pad: 'snare', vel: 0.56 },
      { step: 8, pad: 'hihat', vel: 0.76 },
      { step: 10, pad: 'kick', vel: 0.88 },
      { step: 10, pad: 'hihat', vel: 0.74 },
      { step: 12, pad: 'snare', vel: 0.94 },
      { step: 14, pad: (bar + 1) % 4 === 0 ? 'tom2' : 'hihat', vel: 0.76 },
      { step: 15, pad: (bar + 1) % 4 === 0 ? 'tom3' : 'hihat', vel: 0.72 },
    ],
  }),

  buildPatternTrack({
    id: 'starter-neon-pop',
    title: 'City Lights Pop',
    artist: 'Daydream FM',
    album: 'Top Drum Hits',
    genre: 'Pop',
    bpm: 118,
    bars: 16,
    description: 'Bright four-on-the-floor pop beat with crisp pink Hi-Hat lifts and catchy tom turnarounds.',
    cover: { primary: '#310B22', secondary: '#691447', accent: '#EC4899', motif: 'rings' },
    chords: [
      { root: 36, notes: [48, 52, 55] },
      { root: 43, notes: [55, 59, 62] },
      { root: 45, notes: [57, 60, 64] },
      { root: 41, notes: [53, 57, 60] },
    ],
    bassPattern: [0, 4, 8, 12],
    leadPattern: [
      { step: 0, offset: 4, durSteps: 2 },
      { step: 4, offset: 7, durSteps: 2 },
      { step: 8, offset: 12, durSteps: 3 },
      { step: 12, offset: 9, durSteps: 3 },
    ],
    easyBar: (bar) => [
      { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.9 },
      { step: 4, pad: 'snare', vel: 0.94 },
      { step: 8, pad: 'hihat', vel: 0.85 },
      { step: 12, pad: (bar + 1) % 4 === 0 ? 'tom1' : 'snare', vel: 0.94 },
    ],
    mediumBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.94 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.9 },
        { step: 2, pad: 'hihat', vel: 0.74 },
        { step: 4, pad: 'kick', vel: 0.88 },
        { step: 4, pad: 'snare', vel: 0.95 },
        { step: 6, pad: 'hihat', vel: 0.74 },
        { step: 8, pad: 'kick', vel: 0.92 },
        { step: 8, pad: 'hihat', vel: 0.82 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 10, pad: 'tom1', vel: 0.9 },
          { step: 12, pad: 'snare', vel: 0.95 },
          { step: 14, pad: 'tom2', vel: 0.92 },
        ];
      }
      return [
        ...base,
        { step: 10, pad: 'hihat', vel: 0.74 },
        { step: 12, pad: 'kick', vel: 0.88 },
        { step: 12, pad: 'snare', vel: 0.95 },
        { step: 14, pad: 'hihat', vel: 0.76 },
      ];
    },
    proBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.95 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'hihat', vel: 0.92 },
        { step: 2, pad: 'hihat', vel: 0.78 },
        { step: 4, pad: 'kick', vel: 0.9 },
        { step: 4, pad: 'snare', vel: 0.96 },
        { step: 6, pad: 'hihat', vel: 0.78 },
        { step: 8, pad: 'kick', vel: 0.94 },
        { step: 8, pad: 'hihat', vel: 0.84 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 10, pad: 'tom1', vel: 0.9 },
          { step: 12, pad: 'tom2', vel: 0.92 },
          { step: 14, pad: 'tom3', vel: 0.95 },
          { step: 15, pad: 'snare', vel: 0.9 },
        ];
      }
      return [
        ...base,
        { step: 10, pad: 'hihat', vel: 0.78 },
        { step: 12, pad: 'kick', vel: 0.9 },
        { step: 12, pad: 'snare', vel: 0.96 },
        { step: 14, pad: 'hihat', vel: 0.8 },
        { step: 15, pad: 'hihat', vel: 0.72 },
      ];
    },
  }),

  buildPatternTrack({
    id: 'starter-synth-pulse',
    title: 'Pulse Runner 128',
    artist: 'Circuit Drift',
    album: 'Electronic Drive',
    genre: 'Electronic',
    bpm: 128,
    bars: 16,
    description: 'Club-ready 128 BPM electronic drum groove with crisp off-beat hats and floor tom drops.',
    cover: { primary: '#07241D', secondary: '#0F4C3A', accent: '#22C55E', motif: 'prism' },
    chords: [
      { root: 45, notes: [57, 60, 64] },
      { root: 43, notes: [55, 59, 62] },
      { root: 41, notes: [53, 57, 60] },
      { root: 40, notes: [52, 55, 59] },
    ],
    bassPattern: [0, 2, 4, 6, 8, 10, 12, 14],
    leadPattern: [
      { step: 0, offset: 12, durSteps: 2 },
      { step: 4, offset: 7, durSteps: 2 },
      { step: 8, offset: 10, durSteps: 2 },
      { step: 12, offset: 12, durSteps: 3 },
    ],
    easyBar: (bar) => [
      { step: 0, pad: bar % 4 === 0 ? 'crash' : 'tom3', vel: 0.9 },
      { step: 4, pad: 'snare', vel: 0.94 },
      { step: 8, pad: 'hihat', vel: 0.86 },
      { step: 12, pad: 'snare', vel: 0.94 },
    ],
    mediumBar: (bar) => [
      { step: 0, pad: 'kick', vel: 0.96 },
      { step: 0, pad: bar % 4 === 0 ? 'crash' : 'ride', vel: 0.88 },
      { step: 2, pad: 'hihat', vel: 0.82 },
      { step: 4, pad: 'kick', vel: 0.94 },
      { step: 4, pad: 'snare', vel: 0.95 },
      { step: 6, pad: 'hihat', vel: 0.82 },
      { step: 8, pad: 'kick', vel: 0.96 },
      { step: 10, pad: 'hihat', vel: 0.82 },
      { step: 12, pad: 'kick', vel: 0.94 },
      { step: 12, pad: 'snare', vel: 0.95 },
      { step: 14, pad: (bar + 1) % 4 === 0 ? 'tom3' : 'hihat', vel: 0.86 },
    ],
    proBar: (bar) => {
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.96 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : 'ride', vel: 0.9 },
        { step: 2, pad: 'hihat', vel: 0.84 },
        { step: 4, pad: 'kick', vel: 0.94 },
        { step: 4, pad: 'snare', vel: 0.96 },
        { step: 6, pad: 'hihat', vel: 0.84 },
        { step: 8, pad: 'kick', vel: 0.96 },
        { step: 10, pad: 'hihat', vel: 0.84 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 12, pad: 'tom1', vel: 0.92 },
          { step: 13, pad: 'tom2', vel: 0.92 },
          { step: 14, pad: 'tom3', vel: 0.96 },
          { step: 15, pad: 'crash', vel: 0.96 },
        ];
      }
      return [
        ...base,
        { step: 12, pad: 'kick', vel: 0.94 },
        { step: 12, pad: 'snare', vel: 0.96 },
        { step: 14, pad: 'hihat', vel: 0.84 },
        { step: 15, pad: 'tom2', vel: 0.82 },
      ];
    },
  }),

  buildPatternTrack({
    id: 'starter-all-pad-jam',
    title: 'All-Pad Studio Jam',
    artist: 'Rixton Lab',
    album: 'Drum Bootcamp',
    genre: 'Practice',
    bpm: 130,
    bars: 16,
    description: 'Uses every single Rixton pad — Hi-Hat, Crash, Snare, Toms 1-3, Ride, and Kick.',
    cover: { primary: '#2B1508', secondary: '#612E0E', accent: '#F97316', motif: 'bars' },
    chords: [
      { root: 36, notes: [48, 55, 60, 64] },
      { root: 45, notes: [57, 60, 64, 67] },
      { root: 41, notes: [53, 57, 60, 64] },
      { root: 43, notes: [55, 59, 62, 67] },
    ],
    bassPattern: [0, 2, 6, 8, 10, 14],
    leadPattern: [
      { step: 0, offset: 12, durSteps: 2 },
      { step: 3, offset: 11, durSteps: 2 },
      { step: 6, offset: 7, durSteps: 3 },
      { step: 10, offset: 4, durSteps: 3 },
      { step: 14, offset: 7, durSteps: 2 },
    ],
    easyBar: (bar) => {
      const cymbal: PadId = bar % 8 < 4 ? 'hihat' : 'ride';
      if ((bar + 1) % 4 === 0) {
        return [
          { step: 0, pad: 'tom1', vel: 0.9 },
          { step: 4, pad: 'tom2', vel: 0.92 },
          { step: 8, pad: 'tom3', vel: 0.95 },
          { step: 12, pad: 'crash', vel: 0.95 },
        ];
      }
      return [
        { step: 0, pad: bar % 4 === 0 ? 'crash' : cymbal, vel: 0.9 },
        { step: 4, pad: 'snare', vel: 0.95 },
        { step: 8, pad: cymbal, vel: 0.85 },
        { step: 12, pad: 'snare', vel: 0.95 },
      ];
    },
    mediumBar: (bar) => {
      const cymbal: PadId = bar % 8 < 4 ? 'hihat' : 'ride';
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.95 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : cymbal, vel: 0.92 },
        { step: 2, pad: cymbal, vel: 0.78 },
        { step: 4, pad: 'snare', vel: 0.96 },
        { step: 6, pad: cymbal, vel: 0.78 },
        { step: 8, pad: 'kick', vel: 0.92 },
        { step: 8, pad: cymbal, vel: 0.82 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 10, pad: 'tom1', vel: 0.9 },
          { step: 12, pad: 'tom2', vel: 0.92 },
          { step: 14, pad: 'tom3', vel: 0.96 },
        ];
      }
      return [
        ...base,
        { step: 10, pad: 'kick', vel: 0.84 },
        { step: 12, pad: 'snare', vel: 0.96 },
        { step: 14, pad: cymbal, vel: 0.8 },
      ];
    },
    proBar: (bar) => {
      const cymbal: PadId = bar % 8 < 4 ? 'hihat' : 'ride';
      const isFill = (bar + 1) % 4 === 0;
      const base: PatternStep[] = [
        { step: 0, pad: 'kick', vel: 0.96 },
        { step: 0, pad: bar % 4 === 0 ? 'crash' : cymbal, vel: 0.94 },
        { step: 2, pad: cymbal, vel: 0.8 },
        { step: 4, pad: 'snare', vel: 0.98 },
        { step: 4, pad: cymbal, vel: 0.8 },
        { step: 6, pad: 'kick', vel: 0.88 },
        { step: 6, pad: cymbal, vel: 0.78 },
        { step: 8, pad: 'kick', vel: 0.95 },
        { step: 8, pad: cymbal, vel: 0.85 },
      ];
      if (isFill) {
        return [
          ...base,
          { step: 10, pad: 'tom1', vel: 0.9 },
          { step: 11, pad: 'tom1', vel: 0.88 },
          { step: 12, pad: 'tom2', vel: 0.92 },
          { step: 13, pad: 'tom2', vel: 0.9 },
          { step: 14, pad: 'tom3', vel: 0.96 },
          { step: 15, pad: 'crash', vel: 0.96 },
        ];
      }
      return [
        ...base,
        { step: 10, pad: 'kick', vel: 0.88 },
        { step: 10, pad: cymbal, vel: 0.8 },
        { step: 12, pad: 'snare', vel: 0.98 },
        { step: 12, pad: cymbal, vel: 0.82 },
        { step: 14, pad: cymbal, vel: 0.8 },
        { step: 15, pad: 'snare', vel: 0.72 },
      ];
    },
  }),
];

export const STARTER_PLAYLISTS: PlaylistMix[] = [
  {
    id: 'mix-rock-essentials',
    title: 'Rock Drum Essentials',
    subtitle: 'Garage Session, Overdrive Echo · High-energy backbeats',
    genre: 'Rock',
    cover: { primary: '#2B0912', secondary: '#6E1226', accent: '#FF0033', motif: 'vinyl' },
    songIds: ['starter-first-rock', 'starter-ride-drive', 'starter-all-pad-jam'],
  },
  {
    id: 'mix-groove-pocket',
    title: 'Funk & Pop Pocket',
    subtitle: 'Velvet Groove, Daydream FM · Crisp hats & syncopation',
    genre: 'Funk',
    cover: { primary: '#311D06', secondary: '#693B0B', accent: '#FACC15', motif: 'rings' },
    songIds: ['starter-funky-pocket', 'starter-neon-pop', 'starter-first-rock'],
  },
  {
    id: 'mix-tom-bootcamp',
    title: '7-Pad Tom Bootcamp',
    subtitle: 'Rixton Lab · Master Tom 1, Tom 2, Tom 3 & Crash fills',
    genre: 'Practice',
    cover: { primary: '#0C1D36', secondary: '#1D416E', accent: '#38BDF8', motif: 'bars' },
    songIds: ['starter-tom-express', 'starter-all-pad-jam', 'starter-ride-drive'],
  },
  {
    id: 'mix-night-chill',
    title: 'Late Night Lo-Fi & Synth',
    subtitle: 'Cassette Club, Circuit Drift · Chill to club tempo',
    genre: 'Lo-Fi',
    cover: { primary: '#1E1433', secondary: '#3E2569', accent: '#C4B5FD', motif: 'wave' },
    songIds: ['starter-midnight-lofi', 'starter-synth-pulse', 'starter-neon-pop'],
  },
];
