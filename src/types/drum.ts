export type SurfacePadId =
  | 'hihat'
  | 'crash'
  | 'snare'
  | 'tom1'
  | 'tom2'
  | 'ride'
  | 'tom3';

export type PadId = SurfacePadId | 'kick' | 'hihat_pedal';

export type DrumKitId = 'rixton' | 'acoustic' | '808' | 'lofi';

export type Difficulty = 'easy' | 'medium' | 'pro';

export type PlayMode = 'free_play' | 'screen_play' | 'toy_coach';

export type PlaybackStatus = 'IDLE' | 'COUNT_IN' | 'PLAYING' | 'PAUSED' | 'SUMMARY';

export type ActiveTab = 'home' | 'play' | 'library' | 'guide';

export type HitJudgment = 'perfect' | 'good' | 'miss';

export type TrackGenre = 'Rock' | 'Funk' | 'Pop' | 'Lo-Fi' | 'Electronic' | 'Practice';

export type YouTubeGrooveStyle = 'rock' | 'pop' | 'funk' | 'drive' | 'lofi';

export interface PadConfig {
  id: PadId;
  label: string;
  shortLabel: string;
  color: string;
  glowColor: string;
  textColor: string;
  row: 'upper' | 'lower' | 'pedal';
  laneIndex: number | null;
  keyBindings: string[];
  keyHint: string;
  midiNotes: number[];
  description: string;
}

export const RIXTON_PADS: Record<PadId, PadConfig> = {
  hihat: {
    id: 'hihat',
    label: 'HI-HAT',
    shortLabel: 'HH',
    color: '#EC4899',
    glowColor: 'rgba(236, 72, 153, 0.55)',
    textColor: '#F472B6',
    row: 'lower',
    laneIndex: 0,
    keyBindings: ['a', 'd'],
    keyHint: 'D',
    midiNotes: [42, 46],
    description: 'Far-left magenta pad — keeps steady eighth-note rhythm.',
  },
  crash: {
    id: 'crash',
    label: 'CRASH',
    shortLabel: 'CR',
    color: '#F97316',
    glowColor: 'rgba(249, 115, 22, 0.55)',
    textColor: '#FB923C',
    row: 'upper',
    laneIndex: 1,
    keyBindings: ['r', 'u'],
    keyHint: 'R',
    midiNotes: [49, 55, 57],
    description: 'Upper-left orange cymbal — accents bar 1 and big fills.',
  },
  snare: {
    id: 'snare',
    label: 'SNARE',
    shortLabel: 'SN',
    color: '#FACC15',
    glowColor: 'rgba(250, 204, 21, 0.55)',
    textColor: '#FDE047',
    row: 'lower',
    laneIndex: 2,
    keyBindings: ['s', 'f'],
    keyHint: 'F',
    midiNotes: [38, 40, 37],
    description: 'Center-left yellow drum — delivers the punchy backbeat on 2 & 4.',
  },
  tom1: {
    id: 'tom1',
    label: 'TOM 1',
    shortLabel: 'T1',
    color: '#C4B5FD',
    glowColor: 'rgba(196, 181, 253, 0.55)',
    textColor: '#DDD6FE',
    row: 'upper',
    laneIndex: 3,
    keyBindings: ['t', 'i'],
    keyHint: 'T',
    midiNotes: [48, 50],
    description: 'Top-center lavender drum right beneath the RIXTON console.',
  },
  tom2: {
    id: 'tom2',
    label: 'TOM 2',
    shortLabel: 'T2',
    color: '#38BDF8',
    glowColor: 'rgba(56, 189, 248, 0.55)',
    textColor: '#7DD3FC',
    row: 'lower',
    laneIndex: 4,
    keyBindings: ['g', 'j'],
    keyHint: 'J',
    midiNotes: [45, 47],
    description: 'Center-right sky-blue drum — mid-pitched fill transition.',
  },
  ride: {
    id: 'ride',
    label: 'RIDE',
    shortLabel: 'RD',
    color: '#EF4444',
    glowColor: 'rgba(239, 68, 68, 0.55)',
    textColor: '#F87171',
    row: 'upper',
    laneIndex: 5,
    keyBindings: ['y', 'o'],
    keyHint: 'O',
    midiNotes: [51, 53, 59],
    description: 'Upper-right red cymbal — bright metallic groove pulse.',
  },
  tom3: {
    id: 'tom3',
    label: 'TOM 3',
    shortLabel: 'T3',
    color: '#22C55E',
    glowColor: 'rgba(34, 197, 94, 0.55)',
    textColor: '#4ADE80',
    row: 'lower',
    laneIndex: 6,
    keyBindings: ['h', 'k'],
    keyHint: 'K',
    midiNotes: [41, 43],
    description: 'Far-right green floor tom — deep resonant ending to fills.',
  },
  kick: {
    id: 'kick',
    label: 'BASS / KICK',
    shortLabel: 'BD',
    color: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.55)',
    textColor: '#FBBF24',
    row: 'pedal',
    laneIndex: null,
    keyBindings: [' ', 'b', 'v'],
    keyHint: 'SPACE',
    midiNotes: [35, 36],
    description: 'Virtual foot pedal (or physical right pedal) — low-end bass pulse.',
  },
  hihat_pedal: {
    id: 'hihat_pedal',
    label: 'HI-HAT PEDAL',
    shortLabel: 'HP',
    color: '#F472B6',
    glowColor: 'rgba(244, 114, 182, 0.45)',
    textColor: '#F9A8D4',
    row: 'pedal',
    laneIndex: null,
    keyBindings: ['c', 'shift'],
    keyHint: 'C',
    midiNotes: [44],
    description: 'Virtual left foot pedal — crisp chick sound & toggles open/closed hi-hat.',
  },
};

export const HIGHWAY_LANES: SurfacePadId[] = [
  'hihat',
  'crash',
  'snare',
  'tom1',
  'tom2',
  'ride',
  'tom3',
];

export const UPPER_ROW_PADS: SurfacePadId[] = ['crash', 'tom1', 'ride'];
export const LOWER_ROW_PADS: SurfacePadId[] = ['hihat', 'snare', 'tom2', 'tom3'];

export const DRUM_KITS: Array<{ id: DrumKitId; name: string; subtitle: string }> = [
  { id: 'rixton', name: 'Rixton Toy', subtitle: 'Punchy roll-up pad electronic sound' },
  { id: 'acoustic', name: 'Studio Kit', subtitle: 'Warm acoustic shells & live cymbals' },
  { id: '808', name: '808 Punch', subtitle: 'Deep sub kick & crisp analog snaps' },
  { id: 'lofi', name: 'Lo-Fi Tape', subtitle: 'Dusty vintage groove percussion' },
];

export interface ChartNote {
  id: string;
  timeSec: number;
  padId: PadId;
  velocity: number;
}

export interface BackingSynthEvent {
  timeSec: number;
  midiNote: number;
  durationSec: number;
  gain: number;
  voice: 'bass' | 'chord' | 'lead';
}

export interface CoverStyle {
  primary: string;
  secondary: string;
  accent: string;
  motif: 'vinyl' | 'wave' | 'rings' | 'bars' | 'prism';
}

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  genre: TrackGenre;
  bpm: number;
  durationSec: number;
  source: 'built-in' | 'audio' | 'midi' | 'youtube';
  description?: string;
  cover?: CoverStyle;
  charts: Record<Difficulty, ChartNote[]>;
  backingEvents?: BackingSynthEvent[];
  audioMimeType?: string;
  youtubeVideoId?: string;
  youtubeStyle?: YouTubeGrooveStyle;
  beatOffsetSec?: number;
  createdAt?: number;
}

export interface PlaylistMix {
  id: string;
  title: string;
  subtitle: string;
  genre: TrackGenre;
  cover: CoverStyle;
  songIds: string[];
}

export interface SessionStats {
  score: number;
  combo: number;
  maxCombo: number;
  perfect: number;
  good: number;
  miss: number;
  totalNotes: number;
}

export interface SongBestRecord {
  bestAccuracy: number;
  bestScore: number;
  bestCombo: number;
  difficulty: Difficulty;
  updatedAt: number;
}

export interface UserPreferences {
  kitId: DrumKitId;
  mode: PlayMode;
  difficulty: Difficulty;
  speed: number;
  musicVolume: number;
  drumVolume: number;
  guideDrumsMuted: boolean;
  metronomeEnabled: boolean;
  showKeyHints: boolean;
  mirrorMat: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  kitId: 'rixton',
  mode: 'screen_play',
  difficulty: 'easy',
  speed: 1.0,
  musicVolume: 0.85,
  drumVolume: 0.9,
  guideDrumsMuted: false,
  metronomeEnabled: false,
  showKeyHints: true,
  mirrorMat: false,
};
