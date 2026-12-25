import React, { useMemo, useState } from 'react';
import {
  Link2,
  Loader2,
  Play,
  Search,
  ThumbsUp,
  X,
} from 'lucide-react';
import { extractYouTubeVideoId } from '../audio/chartGenerator';
import { searchYouTubeMusic, YouTubeSearchResult } from '../audio/youtubeApi';
import {
  PlaylistMix,
  SongBestRecord,
  SongTrack,
  TrackGenre,
} from '../types/drum';
import { AlbumArt } from './AlbumArt';

interface HomeFeedViewProps {
  songs: SongTrack[];
  playlists: PlaylistMix[];
  selectedSongId: string;
  likedSongIds: Set<string>;
  recentSongIds: string[];
  bestScores: Record<string, SongBestRecord>;
  onSelectSong: (song: SongTrack, autoStart?: boolean) => void;
  onPlaySearchResult: (item: YouTubeSearchResult) => void;
  onPlayPlaylist: (playlist: PlaylistMix) => void;
  onToggleLike: (songId: string) => void;
  onAddYouTubeUrl: (urlOrId: string, customTitle?: string) => boolean;
}

const GENRE_FILTERS: Array<'All' | TrackGenre> = [
  'All',
  'Rock',
  'Funk',
  'Pop',
  'Electronic',
  'Lo-Fi',
  'Practice',
];

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const HomeFeedView: React.FC<HomeFeedViewProps> = ({
  songs,
  playlists,
  selectedSongId,
  likedSongIds,
  recentSongIds,
  bestScores,
  onSelectSong,
  onPlaySearchResult,
  onPlayPlaylist,
  onToggleLike,
  onAddYouTubeUrl,
}) => {
  const [genreFilter, setGenreFilter] = useState<'All' | TrackGenre>('All');
  const [query, setQuery] = useState('');
  const [drumlessOnly, setDrumlessOnly] = useState(false);

  const [ytResults, setYtResults] = useState<YouTubeSearchResult[]>([]);
  const [lastSearchedQuery, setLastSearchedQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const detectedYoutubeId = useMemo(() => extractYouTubeVideoId(query), [query]);

  const filteredSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return songs.filter((song) => {
      if (genreFilter !== 'All' && song.genre !== genreFilter) return false;
      if (!q || detectedYoutubeId || ytResults.length > 0) return true;
      return (
        song.title.toLowerCase().includes(q) ||
        song.artist.toLowerCase().includes(q) ||
        song.genre.toLowerCase().includes(q)
      );
    });
  }, [songs, genreFilter, query, detectedYoutubeId, ytResults.length]);

  const filteredPlaylists = useMemo(() => {
    if (genreFilter === 'All') return playlists;
    return playlists.filter((p) => p.genre === genreFilter);
  }, [playlists, genreFilter]);

  const recentSongs = useMemo(() => {
    const map = new Map(songs.map((s) => [s.id, s]));
    return recentSongIds
      .map((id) => map.get(id))
      .filter((s): s is SongTrack => Boolean(s))
      .slice(0, 4);
  }, [recentSongIds, songs]);

  const runLiveYouTubeSearch = async (term: string, forceDrumless = drumlessOnly) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setSearchError(null);
    setIsSearching(true);
    try {
      const items = await searchYouTubeMusic(cleaned, forceDrumless);
      setYtResults(items);
      setLastSearchedQuery(cleaned);
      if (items.length === 0) {
        setSearchError('No playable YouTube tracks matched that search. Try another song or artist.');
      }
    } catch {
      setSearchError('YouTube search is temporarily unavailable. You can still paste a direct YouTube link or play any track below.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    const trimmed = query.trim();
    if (!trimmed) return;

    if (detectedYoutubeId) {
      const ok = onAddYouTubeUrl(trimmed);
      if (ok) {
        setQuery('');
        setYtResults([]);
      } else {
        setSearchError('Could not read that YouTube link.');
      }
      return;
    }

    void runLiveYouTubeSearch(trimmed);
  };

  return (
    <div className="space-y-8">
      {/* Live YouTube Music Search Bar + Drumless Filter */}
      <div className="space-y-3.5">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E8E8E]"
              aria-hidden="true"
            />
            <input
              id="youtube-search-input"
              name="youtube-search"
              type="text"
              aria-label="Search YouTube Music or paste a YouTube URL"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (searchError) setSearchError(null);
                if (!e.target.value.trim()) {
                  setYtResults([]);
                  setLastSearchedQuery('');
                }
              }}
              placeholder="Search any song on YouTube Music or paste a YouTube URL..."
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#181818] border border-white/[0.12] focus:border-white/35 focus:outline-none text-sm text-white placeholder:text-[#8E8E8E] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setYtResults([]);
                  setLastSearchedQuery('');
                  setSearchError(null);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[28px] min-h-[28px] flex items-center justify-center text-[#8E8E8E] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!detectedYoutubeId && (
              <button
                type="button"
                onClick={() => {
                  const next = !drumlessOnly;
                  setDrumlessOnly(next);
                  if (query.trim() && lastSearchedQuery) {
                    void runLiveYouTubeSearch(query.trim(), next);
                  }
                }}
                aria-pressed={drumlessOnly}
                className={`px-3.5 h-11 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  drumlessOnly
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-[#181818] border-white/[0.12] text-[#CCCCCC] hover:text-white'
                }`}
              >
                Drumless
              </button>
            )}

            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex items-center justify-center gap-2 px-4 h-11 rounded-xl bg-[#FF0033] hover:bg-[#FF1A47] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : detectedYoutubeId ? (
                <>
                  <Link2 className="w-4 h-4" />
                  <span>Play YouTube Link</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Search YouTube</span>
                </>
              )}
            </button>
          </div>
        </form>

        {searchError && (
          <p role="alert" className="text-xs text-red-400">
            {searchError}
          </p>
        )}

        {/* Mood & Genre Filter Strip + Android Install / APK Button */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 min-w-0"
            role="tablist"
            aria-label="Filter music by genre"
          >
            {GENRE_FILTERS.map((genre) => {
              const active = genreFilter === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGenreFilter(genre)}
                  className={`px-3.5 py-2 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-black font-semibold'
                      : 'bg-white/[0.08] text-white/85 hover:bg-white/[0.14]'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live YouTube Search Results Section */}
      {ytResults.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-[#FF4D6D]">Live YouTube Music results</p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Results for &ldquo;{lastSearchedQuery}&rdquo;
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setYtResults([]);
                setLastSearchedQuery('');
              }}
              className="text-xs text-[#AAAAAA] hover:text-white underline whitespace-nowrap"
            >
              Clear results
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5">
            {ytResults.map((item) => (
              <button
                key={item.videoId}
                type="button"
                onClick={() => onPlaySearchResult(item)}
                className="group flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-white/[0.07] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF0033]"
              >
                <div className="relative w-14 h-11 rounded-lg overflow-hidden bg-[#181818] shrink-0">
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white truncate">{item.title}</div>
                  <div className="flex items-center gap-1.5 text-xs text-[#AAAAAA] truncate">
                    <span className="truncate">{item.artist}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono shrink-0">{formatDuration(item.durationSec)}</span>
                    {item.detectedBpm && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#FF4D6D] shrink-0">
                          {item.detectedBpm} BPM
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <span className="px-2.5 py-1.5 rounded-lg bg-[#FF0033]/15 group-hover:bg-[#FF0033] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0">
                  Play
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Listen Again */}
      {recentSongs.length > 0 && genreFilter === 'All' && ytResults.length === 0 && (
        <section className="space-y-3.5">
          <div>
            <p className="text-xs text-[#AAAAAA]">Pick up where you left off</p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Listen again
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {recentSongs.map((song) => (
              <button
                key={song.id}
                type="button"
                onClick={() => onSelectSong(song, true)}
                className="group text-left space-y-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF0033] rounded-xl"
              >
                <div className="relative overflow-hidden rounded-xl">
                  <AlbumArt song={song} size="lg" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                    <span className="w-11 h-11 rounded-full bg-black/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{song.title}</div>
                  <div className="text-xs text-[#AAAAAA] truncate">
                    {song.artist} · {song.bpm} BPM
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Quick Picks (Real YouTube Music & Drumless Tracks Ready to Play) */}
      <section className="space-y-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-xs text-[#AAAAAA]">Play real YouTube Music & drum-along grooves</p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Quick picks
            </h2>
          </div>
          <span className="text-xs text-[#AAAAAA] font-mono">
            {filteredSongs.length} tracks
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1">
          {filteredSongs.map((song) => {
            const isSelected = song.id === selectedSongId;
            const isLiked = likedSongIds.has(song.id);
            const best = bestScores[song.id];

            return (
              <div
                key={song.id}
                className={`group flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl transition-colors ${
                  isSelected ? 'bg-white/[0.09]' : 'hover:bg-white/[0.06]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSong(song, true)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF0033] rounded-lg"
                >
                  <div className="relative shrink-0">
                    <AlbumArt song={song} size="sm" />
                    <div className="absolute inset-0 rounded-lg bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-white truncate">
                      {song.title}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[#AAAAAA] truncate">
                      <span>{song.artist}</span>
                      <span aria-hidden="true">·</span>
                      <span className={song.source === 'youtube' ? 'text-[#FF4D6D]' : ''}>
                        {song.source === 'youtube'
                          ? 'YouTube'
                          : song.source === 'built-in'
                            ? 'Studio Synth'
                            : 'Upload'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{song.bpm} BPM</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatDuration(song.durationSec)}</span>
                      {best && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-emerald-400">
                            {best.bestAccuracy}%
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLike(song.id)}
                  aria-label={isLiked ? `Unlike ${song.title}` : `Like ${song.title}`}
                  className={`min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center transition-colors shrink-0 ${
                    isLiked
                      ? 'text-[#FF0033]'
                      : 'text-[#8E8E8E] opacity-70 group-hover:opacity-100 hover:text-white'
                  }`}
                >
                  <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Drum Mixes & YouTube Playlists */}
      {filteredPlaylists.length > 0 && (
        <section className="space-y-3.5">
          <div>
            <p className="text-xs text-[#AAAAAA]">Curated queues for your Rixton 7-pad mat</p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Mixed for drumming
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredPlaylists.map((mix) => (
              <button
                key={mix.id}
                type="button"
                onClick={() => onPlayPlaylist(mix)}
                className="group text-left rounded-2xl bg-[#121212] hover:bg-[#1B1B1B] border border-white/[0.06] p-3.5 space-y-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF0033]"
              >
                <div className="relative overflow-hidden rounded-xl">
                  <AlbumArt cover={mix.cover} title={mix.title} size="lg" />
                  <span className="absolute bottom-2.5 right-2.5 w-11 h-11 rounded-full bg-[#FF0033] text-white shadow-lg flex items-center justify-center opacity-95 group-hover:scale-105 transition-transform">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-sm font-semibold text-white truncate">{mix.title}</div>
                  <p className="text-xs text-[#AAAAAA] line-clamp-2 leading-relaxed">
                    {mix.subtitle}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
