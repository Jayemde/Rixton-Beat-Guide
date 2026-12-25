import { buildYouTubeCharts } from '../audio/chartGenerator';
import { PlaylistMix, SongTrack, TrackGenre, YouTubeGrooveStyle } from '../types/drum';

function makeFeaturedYouTubeTrack(options: {
  id: string;
  videoId: string;
  title: string;
  artist: string;
  album: string;
  genre: TrackGenre;
  bpm: number;
  durationSec: number;
  style: YouTubeGrooveStyle;
  description: string;
}): SongTrack {
  return {
    id: options.id,
    title: options.title,
    artist: options.artist,
    album: options.album,
    genre: options.genre,
    bpm: options.bpm,
    durationSec: options.durationSec,
    source: 'youtube',
    youtubeVideoId: options.videoId,
    youtubeStyle: options.style,
    beatOffsetSec: 0,
    cover: {
      primary: '#2A0810',
      secondary: '#4C0D1B',
      accent: '#FF0033',
      motif: 'rings',
    },
    description: options.description,
    charts: buildYouTubeCharts(options.bpm, options.durationSec, options.style, 0),
  };
}

/**
 * Curated, verified embeddable YouTube Music & Drumless Backing tracks
 * ready for immediate playback and 7-pad Rixton drumming.
 */
export const FEATURED_YOUTUBE_SONGS: SongTrack[] = [
  makeFeaturedYouTubeTrack({
    id: 'yt-feat-on-and-on',
    videoId: 'K4DyBUG242c',
    title: 'On & On (feat. Daniel Levi)',
    artist: 'Cartoon, Jéja · NCS',
    album: 'YouTube Electronic Hits',
    genre: 'Pop',
    bpm: 174,
    durationSec: 208,
    style: 'pop',
    description: 'Iconic NCS pop-electronic anthem — punchy snare backbeat and bright hats.',
  }),
  makeFeaturedYouTubeTrack({
    id: 'yt-feat-brass-knuckles',
    videoId: '60tekvSC060',
    title: 'Brass Knuckles (Drumless 108 BPM)',
    artist: 'Jordan Cannata',
    album: 'YouTube Drumless Tracks',
    genre: 'Funk',
    bpm: 108,
    durationSec: 245,
    style: 'funk',
    description: 'Full funk-rock band mix with no drums — your Rixton kit is the drummer.',
  }),
  makeFeaturedYouTubeTrack({
    id: 'yt-feat-heroes-tonight',
    videoId: '3nQNiWdeH2Q',
    title: 'Heroes Tonight (feat. Johnning)',
    artist: 'Janji · NCS',
    album: 'YouTube Electronic Hits',
    genre: 'Electronic',
    bpm: 128,
    durationSec: 208,
    style: 'drive',
    description: 'Driving 128 BPM electronic melody built for crisp Ride & Crash accents.',
  }),
  makeFeaturedYouTubeTrack({
    id: 'yt-feat-funk-rock-120',
    videoId: 'CyhYgqbFJos',
    title: 'Funk Rock Drumless Track (120 BPM)',
    artist: "Jam'in Backing Tracks",
    album: 'YouTube Drumless Tracks',
    genre: 'Rock',
    bpm: 120,
    durationSec: 260,
    style: 'rock',
    description: 'High-energy 120 BPM funk-rock backing track ready for Snare & Tom rolls.',
  }),
  makeFeaturedYouTubeTrack({
    id: 'yt-feat-mortals',
    videoId: 'yJg-Y5byMMw',
    title: 'Mortals (feat. Laura Brehm)',
    artist: 'Warriyo · NCS',
    album: 'YouTube Electronic Hits',
    genre: 'Electronic',
    bpm: 128,
    durationSec: 230,
    style: 'rock',
    description: 'Big dramatic drops and rhythmic builds across Crash, Snare, and Toms.',
  }),
  makeFeaturedYouTubeTrack({
    id: 'yt-feat-pop-rock-100',
    videoId: 'cWlllgan1ag',
    title: 'Pop Rock Drumless Track (100 BPM)',
    artist: 'Strefa Muzyki',
    album: 'YouTube Drumless Tracks',
    genre: 'Pop',
    bpm: 100,
    durationSec: 240,
    style: 'pop',
    description: 'Clean 100 BPM pop-rock guitar backing — ideal for beginners on Easy.',
  }),
  makeFeaturedYouTubeTrack({
    id: 'yt-feat-sky-high',
    videoId: '92f3RRkakO8',
    title: 'Sky High',
    artist: 'Elektronomia · NCS',
    album: 'YouTube Electronic Hits',
    genre: 'Electronic',
    bpm: 128,
    durationSec: 237,
    style: 'pop',
    description: 'Uplifting 128 BPM synth anthem with four-on-the-floor kick & hi-hat lift.',
  }),
  makeFeaturedYouTubeTrack({
    id: 'yt-feat-slow-rock-84',
    videoId: '9zc3k90gQyk',
    title: 'Slow Rock Funk Drumless (84 BPM)',
    artist: 'Drumless Practice',
    album: 'YouTube Drumless Tracks',
    genre: 'Lo-Fi',
    bpm: 84,
    durationSec: 255,
    style: 'lofi',
    description: 'Relaxed 84 BPM pocket track with click — lock in your timing on every pad.',
  }),
];

export const YOUTUBE_PLAYLISTS: PlaylistMix[] = [
  {
    id: 'mix-yt-drumless',
    title: 'YouTube Drumless Jam',
    subtitle: 'Full band mixes without drums · Play your Rixton mat as the drummer',
    genre: 'Funk',
    cover: { primary: '#2B0912', secondary: '#7A0B24', accent: '#FF0033', motif: 'rings' },
    songIds: [
      'yt-feat-brass-knuckles',
      'yt-feat-funk-rock-120',
      'yt-feat-pop-rock-100',
      'yt-feat-slow-rock-84',
    ],
  },
  {
    id: 'mix-yt-hits',
    title: 'YouTube Electronic & Pop Hits',
    subtitle: 'Cartoon, Janji, Warriyo, Elektronomia · High-energy YouTube Music stream',
    genre: 'Electronic',
    cover: { primary: '#111827', secondary: '#312E81', accent: '#38BDF8', motif: 'prism' },
    songIds: [
      'yt-feat-on-and-on',
      'yt-feat-heroes-tonight',
      'yt-feat-mortals',
      'yt-feat-sky-high',
    ],
  },
];
