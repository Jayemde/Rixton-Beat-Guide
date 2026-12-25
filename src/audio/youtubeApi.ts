import { createYouTubeTrack } from './chartGenerator';
import { SongTrack, YouTubeGrooveStyle } from '../types/drum';

export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  artist: string;
  durationSec: number;
  thumbnail: string;
  detectedBpm: number | null;
}

function guessStyleFromTitle(title: string): YouTubeGrooveStyle {
  const lower = title.toLowerCase();
  if (lower.includes('funk')) return 'funk';
  if (lower.includes('lo-fi') || lower.includes('lofi') || lower.includes('chill') || lower.includes('slow')) {
    return 'lofi';
  }
  if (lower.includes('pop') || lower.includes('dance') || lower.includes('edm')) return 'pop';
  if (lower.includes('metal') || lower.includes('punk') || lower.includes('jazz') || lower.includes('drive')) {
    return 'drive';
  }
  return 'rock';
}

export async function searchYouTubeMusic(
  query: string,
  drumlessOnly = false,
): Promise<YouTubeSearchResult[]> {
  const params = new URLSearchParams({ q: query });
  if (drumlessOnly) params.set('drumless', '1');

  const res = await fetch(`/api/youtube/search?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Could not search YouTube right now.');
  }
  const data = (await res.json()) as { items?: YouTubeSearchResult[] };
  return data.items ?? [];
}

export async function fetchYouTubeOEmbed(
  videoId: string,
): Promise<{ title?: string; artist?: string } | null> {
  try {
    const res = await fetch(`/api/youtube/oembed?id=${encodeURIComponent(videoId)}`);
    if (!res.ok) return null;
    return (await res.json()) as { title?: string; artist?: string };
  } catch {
    return null;
  }
}

export function searchResultToSongTrack(item: YouTubeSearchResult): SongTrack {
  return createYouTubeTrack({
    videoId: item.videoId,
    title: item.title,
    artist: item.artist,
    bpm: item.detectedBpm ?? 116,
    durationSec: item.durationSec || 210,
    style: guessStyleFromTitle(item.title),
  });
}
