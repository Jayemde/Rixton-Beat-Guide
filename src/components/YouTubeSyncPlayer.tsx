import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Hand, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { YouTubeGrooveStyle } from '../types/drum';

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (ev: { target: YTPlayerInstance }) => void;
            onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
            onError?: (ev: { data: number; target: YTPlayerInstance }) => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  getVideoData?: () => { title?: string; author?: string; video_id?: string };
  destroy: () => void;
}

interface YouTubeSyncPlayerProps {
  videoId: string;
  songTitle: string;
  autoPlayOnLoad: boolean;
  bpm: number;
  style: YouTubeGrooveStyle;
  beatOffsetSec: number;
  volume: number;
  speed: number;
  hiddenVisual?: boolean;
  playerRef: React.MutableRefObject<YTPlayerInstance | null>;
  onVideoMetadata: (meta: { title?: string; author?: string; durationSec?: number }) => void;
  onPlayerStateChange: (state: 'playing' | 'paused' | 'ended') => void;
  onUpdateSync: (updates: { bpm?: number; style?: YouTubeGrooveStyle; beatOffsetSec?: number }) => void;
  onTryAlternativeEmbed?: (songTitle: string, failedVideoId: string) => Promise<boolean>;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

const STYLE_OPTIONS: Array<{ id: YouTubeGrooveStyle; label: string }> = [
  { id: 'rock', label: 'Rock' },
  { id: 'pop', label: 'Pop' },
  { id: 'funk', label: 'Funk' },
  { id: 'drive', label: 'Ride Drive' },
  { id: 'lofi', label: 'Lo-Fi' },
];

export const YouTubeSyncPlayer: React.FC<YouTubeSyncPlayerProps> = ({
  videoId,
  songTitle,
  autoPlayOnLoad,
  bpm,
  style,
  beatOffsetSec,
  volume,
  speed,
  hiddenVisual = false,
  playerRef,
  onVideoMetadata,
  onPlayerStateChange,
  onUpdateSync,
  onTryAlternativeEmbed,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const readyRef = useRef<boolean>(false);
  const loadedVideoIdRef = useRef<string>('');
  const tapTimesRef = useRef<number[]>([]);

  const [tapLabel, setTapLabel] = useState<string>('Tap Tempo');
  const [embedErrorCode, setEmbedErrorCode] = useState<number | null>(null);
  const [findingAlt, setFindingAlt] = useState<boolean>(false);

  const metaCbRef = useRef(onVideoMetadata);
  const stateCbRef = useRef(onPlayerStateChange);
  const autoPlayRef = useRef(autoPlayOnLoad);
  const volumeRef = useRef(volume);
  const speedRef = useRef(speed);
  const initialVideoIdRef = useRef(videoId);

  metaCbRef.current = onVideoMetadata;
  stateCbRef.current = onPlayerStateChange;
  autoPlayRef.current = autoPlayOnLoad;
  volumeRef.current = volume;
  speedRef.current = speed;

  // Mount the YouTube IFrame Player ONCE and reuse it across song switches for reliable autoplay
  useEffect(() => {
    let disposed = false;
    let instance: YTPlayerInstance | null = null;

    loadYouTubeIframeApi().then(() => {
      if (disposed || !hostRef.current || !window.YT?.Player) return;

      hostRef.current.innerHTML = '';
      const mountNode = document.createElement('div');
      hostRef.current.appendChild(mountNode);

      const startId = initialVideoIdRef.current;
      loadedVideoIdRef.current = startId;

      instance = new window.YT.Player(mountNode, {
        videoId: startId,
        playerVars: {
          autoplay: autoPlayRef.current ? 1 : 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (ev) => {
            if (disposed) return;
            readyRef.current = true;
            playerRef.current = ev.target;
            ev.target.setVolume(Math.round(volumeRef.current * 100));
            try {
              ev.target.setPlaybackRate(speedRef.current);
            } catch {
              // Ignore unsupported rate
            }
            const duration = ev.target.getDuration?.();
            const info = ev.target.getVideoData?.();
            metaCbRef.current({
              title: info?.title,
              author: info?.author,
              durationSec: duration && duration > 5 ? duration : undefined,
            });
            if (autoPlayRef.current) {
              ev.target.playVideo();
            }
          },
          onStateChange: (ev) => {
            if (disposed) return;
            if (ev.data === 1) {
              setEmbedErrorCode(null);
            }
            const info = ev.target.getVideoData?.();
            const duration = ev.target.getDuration?.();
            if (info?.title || (duration && duration > 5)) {
              metaCbRef.current({
                title: info?.title,
                author: info?.author,
                durationSec: duration && duration > 5 ? duration : undefined,
              });
            }
            if (ev.data === 1) {
              stateCbRef.current('playing');
            } else if (ev.data === 2) {
              stateCbRef.current('paused');
            } else if (ev.data === 0) {
              stateCbRef.current('ended');
            }
          },
          onError: (ev) => {
            if (disposed) return;
            setEmbedErrorCode(ev.data);
            stateCbRef.current('paused');
          },
        },
      });
    });

    return () => {
      disposed = true;
      readyRef.current = false;
      if (instance) {
        try {
          instance.destroy();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (playerRef.current === instance) {
        playerRef.current = null;
      }
    };
  }, [playerRef]);

  // Switch videos smoothly using loadVideoById without tearing down the iframe
  useEffect(() => {
    setEmbedErrorCode(null);
    if (!readyRef.current || !playerRef.current) {
      initialVideoIdRef.current = videoId;
      return;
    }
    if (loadedVideoIdRef.current === videoId) return;
    loadedVideoIdRef.current = videoId;

    try {
      if (autoPlayOnLoad) {
        playerRef.current.loadVideoById(videoId, 0);
      } else {
        playerRef.current.cueVideoById(videoId, 0);
      }
    } catch {
      // Ignore transient errors
    }
  }, [videoId, autoPlayOnLoad, playerRef]);

  useEffect(() => {
    try {
      playerRef.current?.setVolume(Math.round(volume * 100));
    } catch {
      // Ignore before ready
    }
  }, [volume, playerRef]);

  useEffect(() => {
    try {
      playerRef.current?.setPlaybackRate(speed);
    } catch {
      // Ignore before ready
    }
  }, [speed, playerRef]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2400);
    recent.push(now);
    tapTimesRef.current = recent.slice(-6);

    if (recent.length >= 2) {
      let sumDiff = 0;
      for (let i = 1; i < recent.length; i++) {
        sumDiff += recent[i] - recent[i - 1];
      }
      const avgMs = sumDiff / (recent.length - 1);
      const estimatedBpm = Math.round(Math.max(60, Math.min(185, 60000 / avgMs)));
      onUpdateSync({ bpm: estimatedBpm });
      setTapLabel(`${estimatedBpm} BPM`);
    } else {
      setTapLabel('Tap again...');
    }
  };

  const handleFindAlternative = async () => {
    if (!onTryAlternativeEmbed || findingAlt) return;
    setFindingAlt(true);
    try {
      await onTryAlternativeEmbed(songTitle, videoId);
    } finally {
      setFindingAlt(false);
    }
  };

  // When browsing Home/Library/Guide, keep the iframe mounted offscreen so YouTube Music keeps playing seamlessly!
  return (
    <div
      className={
        hiddenVisual
          ? 'fixed -left-[9999px] top-0 w-[260px] h-[160px] opacity-0 pointer-events-none overflow-hidden'
          : 'rounded-2xl bg-[#121212] border border-white/[0.08] overflow-hidden'
      }
    >
      <div className={hiddenVisual ? 'w-full h-full' : 'grid grid-cols-1 md:grid-cols-12'}>
        {/* Embedded YouTube Stream */}
        <div
          className={
            hiddenVisual
              ? 'w-full h-full bg-black'
              : 'md:col-span-5 bg-black aspect-video md:aspect-auto md:min-h-[172px] relative'
          }
        >
          <div ref={hostRef} className="w-full h-full [&>iframe]:w-full [&>iframe]:h-full" />

          {!hiddenVisual && embedErrorCode !== null && (
            <div className="absolute inset-0 bg-[#111111]/95 p-4 flex flex-col items-center justify-center text-center gap-2.5">
              <AlertCircle className="w-6 h-6 text-[#FF0033]" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-white">
                  This uploader blocked embedded playback
                </p>
                <p className="text-[11px] text-[#AAAAAA]">
                  We can switch to an embeddable audio or drumless version automatically.
                </p>
              </div>
              {onTryAlternativeEmbed && (
                <button
                  type="button"
                  disabled={findingAlt}
                  onClick={handleFindAlternative}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FF0033] hover:bg-[#FF1A47] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${findingAlt ? 'animate-spin' : ''}`} />
                  <span>{findingAlt ? 'Finding version...' : 'Try Embeddable Version'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Live Drum Chart Sync Controls (hidden when minimized) */}
        {!hiddenVisual && (
          <div className="md:col-span-7 p-4 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF0033]" />
                <span>YouTube Music Drum Sync</span>
              </div>

              <button
                type="button"
                onClick={handleTapTempo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-[#FF0033]/15 hover:bg-[#FF0033]/25 border border-[#FF0033]/40 text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                <Hand className="w-3.5 h-3.5 text-[#FF0033]" />
                <span>{tapLabel}</span>
              </button>
            </div>

            {/* Groove Style Selector */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#1A1A1A] border border-white/[0.06] overflow-x-auto">
              {STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSync({ style: opt.id })}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    style === opt.id
                      ? 'bg-white text-black font-semibold'
                      : 'text-[#AAAAAA] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* BPM + Fine Offset Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[#AAAAAA]">
                  <span>Tempo</span>
                  <span className="font-mono text-white">{bpm} BPM</span>
                </div>
                <input
                  type="range"
                  aria-label="YouTube track BPM"
                  min={60}
                  max={185}
                  step={1}
                  value={bpm}
                  onChange={(e) => onUpdateSync({ bpm: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[#AAAAAA]">
                  <span>Beat Sync Offset</span>
                  <span className="font-mono text-white">
                    {beatOffsetSec >= 0 ? '+' : ''}
                    {Math.round(beatOffsetSec * 1000)}ms
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Beat sync offset"
                  min={-0.5}
                  max={0.5}
                  step={0.02}
                  value={beatOffsetSec}
                  onChange={(e) => onUpdateSync({ beatOffsetSec: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
