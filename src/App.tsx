import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Disc3, Home, Library, Upload } from 'lucide-react';
import {
  analyzeAudioBufferToSong,
  buildYouTubeCharts,
  createYouTubeTrack,
  extractYouTubeVideoId,
  parseMidiFileToSong,
} from './audio/chartGenerator';
import { drumEngine } from './audio/drumEngine';
import { connectWebMidi, MidiDeviceStatus } from './audio/midiInput';
import {
  fetchYouTubeOEmbed,
  searchResultToSongTrack,
  searchYouTubeMusic,
  YouTubeSearchResult,
} from './audio/youtubeApi';
import { HomeFeedView } from './components/HomeFeedView';
import { LibraryView } from './components/LibraryView';
import { MiniPlayerBar } from './components/MiniPlayerBar';
import { ActiveJudgmentToast, NoteHighway } from './components/NoteHighway';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RixtonDrumMat, UpcomingPadCue } from './components/RixtonDrumMat';
import { SummaryModal } from './components/SummaryModal';
import { ToyGuideView } from './components/ToyGuideView';
import { TransportBar } from './components/TransportBar';
import { UpNextQueue } from './components/UpNextQueue';
import { YouTubeSyncPlayer, YTPlayerInstance } from './components/YouTubeSyncPlayer';
import { STARTER_PLAYLISTS, STARTER_SONGS } from './data/starterSongs';
import { FEATURED_YOUTUBE_SONGS, YOUTUBE_PLAYLISTS } from './data/youtubeCatalog';
import {
  ActiveTab,
  Difficulty,
  DrumKitId,
  HitJudgment,
  PadId,
  PlayMode,
  PlaybackStatus,
  PlaylistMix,
  RIXTON_PADS,
  SessionStats,
  SongBestRecord,
  SongTrack,
  UserPreferences,
  YouTubeGrooveStyle,
} from './types/drum';
import {
  deleteImportedTrack,
  loadBestScores,
  loadImportedTracks,
  loadLikedSongIds,
  loadPreferences,
  loadRecentSongIds,
  loadSavedYoutubeTracks,
  saveBestScore,
  saveImportedTrack,
  saveLikedSongIds,
  savePreferences,
  saveRecentSongIds,
  saveYoutubeTracks,
} from './utils/storage';

const PERFECT_WINDOW_SEC = 0.085;
const GOOD_WINDOW_SEC = 0.175;
const MISS_AFTER_SEC = 0.19;
const CUE_LOOKAHEAD_SEC = 1.15;

const EMPTY_STATS: SessionStats = {
  score: 0,
  combo: 0,
  maxCombo: 0,
  perfect: 0,
  good: 0,
  miss: 0,
  totalNotes: 0,
};

const KEY_TO_PAD = new Map<string, PadId>();
for (const pad of Object.values(RIXTON_PADS)) {
  for (const key of pad.keyBindings) {
    KEY_TO_PAD.set(key.toLowerCase(), pad.id);
  }
}

const ALL_PLAYLISTS: PlaylistMix[] = [...YOUTUBE_PLAYLISTS, ...STARTER_PLAYLISTS];

export default function App() {
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPreferences());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');

  const [featuredYoutubeSongs, setFeaturedYoutubeSongs] = useState<SongTrack[]>(
    () => FEATURED_YOUTUBE_SONGS,
  );
  const [importedSongs, setImportedSongs] = useState<SongTrack[]>([]);
  const [youtubeSongs, setYoutubeSongs] = useState<SongTrack[]>(() => loadSavedYoutubeTracks());
  const [selectedSongId, setSelectedSongId] = useState<string>(FEATURED_YOUTUBE_SONGS[0].id);
  const [queueIds, setQueueIds] = useState<string[]>(() => [
    ...FEATURED_YOUTUBE_SONGS.map((s) => s.id),
    ...STARTER_SONGS.map((s) => s.id),
  ]);
  const [ytAutoPlayFlag, setYtAutoPlayFlag] = useState<boolean>(false);

  const [likedSongIds, setLikedSongIds] = useState<Set<string>>(() => new Set(loadLikedSongIds()));
  const [recentSongIds, setRecentSongIds] = useState<string[]>(() => loadRecentSongIds());
  const [bestScores, setBestScores] = useState<Record<string, SongBestRecord>>(() =>
    loadBestScores(),
  );

  const [shuffleEnabled, setShuffleEnabled] = useState<boolean>(false);
  const [repeatEnabled, setRepeatEnabled] = useState<boolean>(false);

  const [status, setStatus] = useState<PlaybackStatus>('IDLE');
  const [countInBeat, setCountInBeat] = useState<number | null>(null);
  const [displayTimeSec, setDisplayTimeSec] = useState<number>(0);

  const [activeHits, setActiveHits] = useState<Partial<Record<PadId, number>>>({});
  const [upcomingCues, setUpcomingCues] = useState<Partial<Record<PadId, UpcomingPadCue>>>({});
  const [hihatOpen, setHihatOpen] = useState<boolean>(false);

  const [stats, setStats] = useState<SessionStats>(EMPTY_STATS);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [lastJudgment, setLastJudgment] = useState<ActiveJudgmentToast | null>(null);

  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [midiStatus, setMidiStatus] = useState<MidiDeviceStatus>({
    supported: false,
    connectedDevices: [],
  });

  // Refs for real-time audio clock, persistent YouTube player, & 60fps highway sync
  const headerFileInputRef = useRef<HTMLInputElement | null>(null);
  const audioBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const rawAudioBytesRef = useRef<Map<string, ArrayBuffer>>(new Map());
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);

  const songTimeRef = useRef<number>(0);
  const playbackAnchorCtxTimeRef = useRef<number>(0);
  const playbackAnchorSongTimeRef = useRef<number>(0);
  const statusRef = useRef<PlaybackStatus>('IDLE');

  const hitNoteIdsRef = useRef<Set<string>>(new Set());
  const missedNoteIdsRef = useRef<Set<string>>(new Set());
  const autoPlayedNoteIdsRef = useRef<Set<string>>(new Set());
  const backingCursorRef = useRef<number>(0);
  const lastMetronomeBeatRef = useRef<number>(-1);
  const hitTimersRef = useRef<Map<PadId, number>>(new Map());
  const judgmentCounterRef = useRef<number>(0);
  const countInTimerRef = useRef<number | null>(null);

  const statsRef = useRef<SessionStats>(EMPTY_STATS);
  const prefsRef = useRef<UserPreferences>(prefs);

  const allSongs = useMemo(
    () => [...youtubeSongs, ...featuredYoutubeSongs, ...importedSongs, ...STARTER_SONGS],
    [youtubeSongs, featuredYoutubeSongs, importedSongs],
  );

  const songMap = useMemo(() => new Map(allSongs.map((s) => [s.id, s])), [allSongs]);

  const currentSong = useMemo(
    () => songMap.get(selectedSongId) ?? featuredYoutubeSongs[0] ?? STARTER_SONGS[0],
    [songMap, selectedSongId, featuredYoutubeSongs],
  );

  const queueSongs = useMemo(() => {
    const resolved = queueIds
      .map((id) => songMap.get(id))
      .filter((s): s is SongTrack => Boolean(s));
    return resolved.length > 0 ? resolved : allSongs;
  }, [queueIds, songMap, allSongs]);

  const currentNotes = useMemo(
    () => currentSong.charts[prefs.difficulty] ?? [],
    [currentSong, prefs.difficulty],
  );

  useEffect(() => {
    prefsRef.current = prefs;
    savePreferences(prefs);
    drumEngine.setDrumVolume(prefs.drumVolume);
    drumEngine.setMusicVolume(prefs.musicVolume);
  }, [prefs]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    saveYoutubeTracks(youtubeSongs);
  }, [youtubeSongs]);

  // Load previously imported local audio/MIDI tracks from IndexedDB
  useEffect(() => {
    let cancelled = false;
    loadImportedTracks().then((entries) => {
      if (cancelled || entries.length === 0) return;
      const loaded: SongTrack[] = [];
      for (const entry of entries) {
        loaded.push(entry.track);
        if (entry.audioArrayBuffer) {
          rawAudioBytesRef.current.set(entry.track.id, entry.audioArrayBuffer);
        }
      }
      setImportedSongs(loaded);
      setQueueIds((prev) => {
        const merged = new Set([...loaded.map((t) => t.id), ...prev]);
        return Array.from(merged);
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const recordRecentTrack = useCallback((songId: string) => {
    setRecentSongIds((prev) => {
      const next = [songId, ...prev.filter((id) => id !== songId)].slice(0, 16);
      saveRecentSongIds(next);
      return next;
    });
  }, []);

  const handleToggleLike = useCallback((songId: string) => {
    setLikedSongIds((prev) => {
      const next = new Set(prev);
      if (next.has(songId)) {
        next.delete(songId);
      } else {
        next.add(songId);
      }
      saveLikedSongIds(Array.from(next));
      return next;
    });
  }, []);

  const clearCountIn = useCallback(() => {
    if (countInTimerRef.current !== null) {
      window.clearTimeout(countInTimerRef.current);
      countInTimerRef.current = null;
    }
    setCountInBeat(null);
  }, []);

  const stopPlaybackEngine = useCallback(
    (resetPosition: boolean) => {
      clearCountIn();
      drumEngine.stopAudioBuffer();
      try {
        ytPlayerRef.current?.pauseVideo();
        if (resetPosition) ytPlayerRef.current?.seekTo(0, true);
      } catch {
        // Ignore if YT player not mounted yet
      }

      if (resetPosition) {
        songTimeRef.current = 0;
        playbackAnchorSongTimeRef.current = 0;
        setDisplayTimeSec(0);
        hitNoteIdsRef.current.clear();
        missedNoteIdsRef.current.clear();
        autoPlayedNoteIdsRef.current.clear();
        backingCursorRef.current = 0;
        lastMetronomeBeatRef.current = -1;
        setUpcomingCues({});
        setLastJudgment(null);
        const fresh = { ...EMPTY_STATS, totalNotes: currentNotes.length };
        statsRef.current = fresh;
        setStats(fresh);
        setIsNewBest(false);
        setStatus('IDLE');
      } else {
        setStatus('PAUSED');
      }
    },
    [clearCountIn, currentNotes.length],
  );

  const flashPadVisual = useCallback((padId: PadId) => {
    const stamp = Date.now() + Math.random();
    setActiveHits((prev) => ({ ...prev, [padId]: stamp }));

    const prevTimer = hitTimersRef.current.get(padId);
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer);
    }
    const timer = window.setTimeout(() => {
      setActiveHits((prev) => {
        const next = { ...prev };
        delete next[padId];
        return next;
      });
      hitTimersRef.current.delete(padId);
    }, 145);
    hitTimersRef.current.set(padId, timer);
  }, []);

  const recordJudgment = useCallback((judgment: HitJudgment, padId: PadId) => {
    const pad = RIXTON_PADS[padId];
    const s = { ...statsRef.current };
    if (judgment === 'perfect') {
      s.perfect += 1;
      s.combo += 1;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.score += 100 + Math.min(s.combo, 25) * 4;
    } else if (judgment === 'good') {
      s.good += 1;
      s.combo += 1;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.score += 50 + Math.min(s.combo, 25) * 2;
    } else {
      s.miss += 1;
      s.combo = 0;
    }
    statsRef.current = s;
    setStats(s);

    judgmentCounterRef.current += 1;
    setLastJudgment({
      id: judgmentCounterRef.current,
      judgment,
      padLabel: pad.label,
      color: pad.color,
      timestamp: performance.now(),
    });
  }, []);

  const triggerPad = useCallback(
    (padId: PadId, velocity = 0.92) => {
      const currentPrefs = prefsRef.current;
      drumEngine.playPad(padId, currentPrefs.kitId, velocity);
      if (padId === 'hihat_pedal') {
        setHihatOpen(false);
      }
      flashPadVisual(padId);

      if (statusRef.current === 'PLAYING' && currentPrefs.mode === 'screen_play') {
        const nowSongSec = songTimeRef.current;
        const speedScale = Math.max(0.5, currentPrefs.speed);
        const perfectWin = PERFECT_WINDOW_SEC * speedScale;
        const goodWin = GOOD_WINDOW_SEC * speedScale;

        let bestIdx = -1;
        let bestDelta = Infinity;

        for (let i = 0; i < currentNotes.length; i++) {
          const n = currentNotes[i];
          if (n.padId !== padId) continue;
          if (hitNoteIdsRef.current.has(n.id) || missedNoteIdsRef.current.has(n.id)) continue;

          const delta = Math.abs(n.timeSec - nowSongSec);
          if (delta <= goodWin && delta < bestDelta) {
            bestDelta = delta;
            bestIdx = i;
          }
          if (n.timeSec - nowSongSec > goodWin) break;
        }

        if (bestIdx !== -1) {
          const matched = currentNotes[bestIdx];
          hitNoteIdsRef.current.add(matched.id);
          recordJudgment(bestDelta <= perfectWin ? 'perfect' : 'good', padId);
        }
      }
    },
    [currentNotes, flashPadVisual, recordJudgment],
  );

  // Connect optional Web MIDI hardware bridge
  useEffect(() => {
    let cleanup = () => {};
    connectWebMidi(
      (padId, velocity) => triggerPad(padId, velocity),
      (nextStatus) => setMidiStatus(nextStatus),
    ).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup();
  }, [triggerPad]);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const key = e.key === ' ' ? ' ' : e.key.toLowerCase();
      const padId = KEY_TO_PAD.get(key);
      if (padId) {
        if (key === ' ') e.preventDefault();
        triggerPad(padId, 0.94);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerPad]);

  const ensureSongAudioBuffer = useCallback(async (song: SongTrack): Promise<AudioBuffer | null> => {
    if (song.source !== 'audio') return null;
    const cached = audioBuffersRef.current.get(song.id);
    if (cached) return cached;

    const rawBytes = rawAudioBytesRef.current.get(song.id);
    if (!rawBytes) return null;

    const decoded = await drumEngine.decodeAudioData(rawBytes);
    audioBuffersRef.current.set(song.id, decoded);
    return decoded;
  }, []);

  const beginActualPlayback = useCallback(
    async (song: SongTrack, fromTimeSec: number) => {
      recordRecentTrack(song.id);

      if (song.source === 'youtube') {
        setYtAutoPlayFlag(true);
        songTimeRef.current = fromTimeSec;
        playbackAnchorSongTimeRef.current = fromTimeSec;
        playbackAnchorCtxTimeRef.current = drumEngine.getCurrentTime();
        lastMetronomeBeatRef.current = Math.floor(fromTimeSec / (60 / song.bpm)) - 1;
        try {
          if (fromTimeSec > 0.05) {
            ytPlayerRef.current?.seekTo(fromTimeSec, true);
          }
          ytPlayerRef.current?.playVideo();
        } catch {
          // Will autoplay automatically inside onReady
        }
        setStatus('PLAYING');
        return;
      }

      const ctx = drumEngine.ensureContext();
      const buffer = await ensureSongAudioBuffer(song);
      const speed = prefsRef.current.speed;

      const backing = song.backingEvents ?? [];
      let bIdx = 0;
      while (bIdx < backing.length && backing[bIdx].timeSec < fromTimeSec - 0.02) {
        bIdx++;
      }
      backingCursorRef.current = bIdx;
      lastMetronomeBeatRef.current = Math.floor(fromTimeSec / (60 / song.bpm)) - 1;

      if (fromTimeSec > 0.05) {
        for (const n of song.charts[prefsRef.current.difficulty] ?? []) {
          if (n.timeSec < fromTimeSec - 0.05) {
            autoPlayedNoteIdsRef.current.add(n.id);
            hitNoteIdsRef.current.add(n.id);
          }
        }
      }

      const startCtxTime = ctx.currentTime + 0.04;
      playbackAnchorCtxTimeRef.current = startCtxTime;
      playbackAnchorSongTimeRef.current = fromTimeSec;
      songTimeRef.current = fromTimeSec;

      if (buffer) {
        drumEngine.startAudioBuffer(buffer, fromTimeSec, speed, startCtxTime);
      }

      setStatus('PLAYING');
    },
    [ensureSongAudioBuffer, recordRecentTrack],
  );

  const startSongWithCountIn = useCallback(
    async (song: SongTrack, fromTimeSec = 0) => {
      clearCountIn();
      drumEngine.stopAudioBuffer();
      drumEngine.ensureContext();

      if (fromTimeSec === 0) {
        hitNoteIdsRef.current.clear();
        missedNoteIdsRef.current.clear();
        autoPlayedNoteIdsRef.current.clear();
        const fresh = {
          ...EMPTY_STATS,
          totalNotes: (song.charts[prefsRef.current.difficulty] ?? []).length,
        };
        statsRef.current = fresh;
        setStats(fresh);
        setIsNewBest(false);
        setLastJudgment(null);
      }

      if (song.source === 'youtube' || fromTimeSec > 0.05) {
        await beginActualPlayback(song, fromTimeSec);
        return;
      }

      void ensureSongAudioBuffer(song);

      setStatus('COUNT_IN');
      const beatMs = (60 / song.bpm / prefsRef.current.speed) * 1000;
      let beat = 4;

      const stepCountIn = () => {
        setCountInBeat(beat);
        drumEngine.playMetronomeClick(beat === 4);
        beat -= 1;

        if (beat >= 1) {
          countInTimerRef.current = window.setTimeout(stepCountIn, beatMs);
        } else {
          countInTimerRef.current = window.setTimeout(() => {
            setCountInBeat(null);
            countInTimerRef.current = null;
            void beginActualPlayback(song, 0);
          }, beatMs);
        }
      };

      stepCountIn();
    },
    [beginActualPlayback, clearCountIn, ensureSongAudioBuffer],
  );

  const advanceQueue = useCallback(
    (direction: 1 | -1) => {
      if (queueSongs.length === 0) return;
      const curIdx = queueSongs.findIndex((s) => s.id === currentSong.id);

      let nextIdx: number;
      if (shuffleEnabled && queueSongs.length > 1) {
        do {
          nextIdx = Math.floor(Math.random() * queueSongs.length);
        } while (nextIdx === curIdx);
      } else {
        const base = curIdx === -1 ? 0 : curIdx;
        nextIdx = (base + direction + queueSongs.length) % queueSongs.length;
      }

      const nextTrack = queueSongs[nextIdx];
      stopPlaybackEngine(true);
      setSelectedSongId(nextTrack.id);
      if (nextTrack.source === 'youtube') {
        setYtAutoPlayFlag(true);
      }
      window.setTimeout(() => {
        void startSongWithCountIn(nextTrack, 0);
      }, 60);
    },
    [currentSong.id, queueSongs, shuffleEnabled, startSongWithCountIn, stopPlaybackEngine],
  );

  // Main high-precision playback & cue scheduler loop
  useEffect(() => {
    if (status !== 'PLAYING') return;

    let rafId = 0;
    let lastUiUpdate = 0;

    const tick = (nowMs: number) => {
      if (statusRef.current !== 'PLAYING') return;

      const ctxTime = drumEngine.getCurrentTime();
      const speed = prefsRef.current.speed;

      let songSec: number;
      if (currentSong.source === 'youtube' && ytPlayerRef.current?.getCurrentTime) {
        const ytTime = ytPlayerRef.current.getCurrentTime();
        songSec = Number.isFinite(ytTime) ? ytTime : songTimeRef.current;
      } else {
        const elapsedCtx = Math.max(0, ctxTime - playbackAnchorCtxTimeRef.current);
        songSec = playbackAnchorSongTimeRef.current + elapsedCtx * speed;
      }

      songTimeRef.current = songSec;

      // 1. Synthesized backing track events (offline starter songs & MIDI)
      const backing = currentSong.backingEvents;
      if (backing && backing.length > 0 && currentSong.source !== 'youtube') {
        const lookAheadSongSec = 0.09 * speed;
        while (
          backingCursorRef.current < backing.length &&
          backing[backingCursorRef.current].timeSec <= songSec + lookAheadSongSec
        ) {
          const ev = backing[backingCursorRef.current];
          const deltaSong = Math.max(0, ev.timeSec - songSec);
          const scheduleAt = ctxTime + deltaSong / speed;
          drumEngine.playBackingEvent(ev, speed, scheduleAt);
          backingCursorRef.current += 1;
        }
      }

      // 2. Optional metronome click
      if (prefsRef.current.metronomeEnabled) {
        const beatSec = 60 / currentSong.bpm;
        const currentBeat = Math.floor(songSec / beatSec);
        if (currentBeat > lastMetronomeBeatRef.current && currentBeat >= 0) {
          lastMetronomeBeatRef.current = currentBeat;
          drumEngine.playMetronomeClick(currentBeat % 4 === 0);
        }
      }

      // 3. Pad countdown rings, auto-guide flashes, and hit timing evaluation
      const nextCues: Partial<Record<PadId, UpcomingPadCue>> = {};
      const isCoach = prefsRef.current.mode === 'toy_coach';
      const shouldAutoPlayDrums = isCoach && !prefsRef.current.guideDrumsMuted;

      for (let i = 0; i < currentNotes.length; i++) {
        const n = currentNotes[i];
        const delta = n.timeSec - songSec;

        if (delta > CUE_LOOKAHEAD_SEC) break;

        if (isCoach && delta <= 0.025 && delta >= -0.12 && !autoPlayedNoteIdsRef.current.has(n.id)) {
          autoPlayedNoteIdsRef.current.add(n.id);
          if (shouldAutoPlayDrums) {
            drumEngine.playPad(n.padId, prefsRef.current.kitId, n.velocity * 0.78);
          }
          flashPadVisual(n.padId);
        }

        if (
          prefsRef.current.mode === 'screen_play' &&
          delta < -MISS_AFTER_SEC &&
          !hitNoteIdsRef.current.has(n.id) &&
          !missedNoteIdsRef.current.has(n.id)
        ) {
          missedNoteIdsRef.current.add(n.id);
          recordJudgment('miss', n.padId);
        }

        if (delta >= -0.12 && delta <= CUE_LOOKAHEAD_SEC && !hitNoteIdsRef.current.has(n.id)) {
          const progress = Math.max(0, Math.min(1, 1 - delta / CUE_LOOKAHEAD_SEC));
          const strikeNow = Math.abs(delta) <= 0.135;
          const existing = nextCues[n.padId];
          if (!existing || progress > existing.progress) {
            nextCues[n.padId] = { progress, strikeNow };
          }
        }
      }

      if (nowMs - lastUiUpdate >= 32) {
        lastUiUpdate = nowMs;
        setDisplayTimeSec(songSec);
        setUpcomingCues(nextCues);
      }

      // 4. Finish song cleanly (non-YouTube)
      if (currentSong.source !== 'youtube' && songSec >= currentSong.durationSec) {
        drumEngine.stopAudioBuffer();
        setUpcomingCues({});
        setDisplayTimeSec(currentSong.durationSec);

        if (repeatEnabled) {
          void startSongWithCountIn(currentSong, 0);
          return;
        }

        if (prefsRef.current.mode === 'screen_play' && activeTab === 'play') {
          const s = statsRef.current;
          const totalEval = s.perfect + s.good + s.miss;
          const accuracy =
            totalEval > 0 ? Math.round(((s.perfect + s.good * 0.65) / totalEval) * 100) : 100;
          const prevBest = bestScores[currentSong.id];
          const beatPrev = !prevBest || s.score > prevBest.bestScore;
          setIsNewBest(beatPrev);
          const nextMap = saveBestScore(currentSong.id, {
            bestAccuracy: accuracy,
            bestScore: s.score,
            bestCombo: s.maxCombo,
            difficulty: prefsRef.current.difficulty,
            updatedAt: Date.now(),
          });
          setBestScores(nextMap);
          setStatus('SUMMARY');
          return;
        }

        advanceQueue(1);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    status,
    currentSong,
    currentNotes,
    flashPadVisual,
    recordJudgment,
    bestScores,
    repeatEnabled,
    activeTab,
    advanceQueue,
    startSongWithCountIn,
  ]);

  useEffect(() => {
    return () => {
      clearCountIn();
      drumEngine.stopAudioBuffer();
    };
  }, [clearCountIn]);

  // Handlers
  const handlePlayPause = useCallback(() => {
    if (status === 'PLAYING' || status === 'COUNT_IN') {
      stopPlaybackEngine(false);
    } else if (status === 'PAUSED') {
      void startSongWithCountIn(currentSong, songTimeRef.current);
    } else {
      void startSongWithCountIn(currentSong, 0);
    }
  }, [status, stopPlaybackEngine, startSongWithCountIn, currentSong]);

  const handleRestart = useCallback(() => {
    stopPlaybackEngine(true);
    void startSongWithCountIn(currentSong, 0);
  }, [stopPlaybackEngine, startSongWithCountIn, currentSong]);

  const handleSeek = useCallback(
    (timeSec: number) => {
      const clamped = Math.max(0, Math.min(currentSong.durationSec - 0.1, timeSec));
      songTimeRef.current = clamped;
      playbackAnchorSongTimeRef.current = clamped;
      setDisplayTimeSec(clamped);

      if (currentSong.source === 'youtube') {
        try {
          ytPlayerRef.current?.seekTo(clamped, true);
        } catch {
          // Ignore before ready
        }
        return;
      }

      if (status === 'PLAYING') {
        void beginActualPlayback(currentSong, clamped);
      }
    },
    [beginActualPlayback, currentSong, status],
  );

  const handleChangeSpeed = useCallback(
    (nextSpeed: number) => {
      setPrefs((p) => ({ ...p, speed: nextSpeed }));
      if (status === 'PLAYING' && currentSong.source !== 'youtube') {
        const ctxTime = drumEngine.getCurrentTime();
        playbackAnchorCtxTimeRef.current = ctxTime;
        playbackAnchorSongTimeRef.current = songTimeRef.current;
        drumEngine.setPlaybackRate(nextSpeed);
      }
    },
    [status, currentSong.source],
  );

  const handleChangeMode = useCallback(
    (nextMode: PlayMode) => {
      if (nextMode === 'free_play' && (status === 'PLAYING' || status === 'COUNT_IN')) {
        stopPlaybackEngine(true);
      }
      setPrefs((p) => ({ ...p, mode: nextMode }));
    },
    [status, stopPlaybackEngine],
  );

  const handleChangeDifficulty = useCallback(
    (nextDiff: Difficulty) => {
      stopPlaybackEngine(true);
      setPrefs((p) => ({ ...p, difficulty: nextDiff }));
    },
    [stopPlaybackEngine],
  );

  const handleSelectSong = useCallback(
    (song: SongTrack, autoStart = false) => {
      stopPlaybackEngine(true);
      setSelectedSongId(song.id);
      setActiveTab('play');
      if (song.source === 'youtube') {
        setYtAutoPlayFlag(autoStart);
      }
      if (prefsRef.current.mode === 'free_play') {
        setPrefs((p) => ({ ...p, mode: 'screen_play' }));
      }
      if (autoStart) {
        window.setTimeout(() => {
          void startSongWithCountIn(song, 0);
        }, 60);
      }
    },
    [stopPlaybackEngine, startSongWithCountIn],
  );

  const handlePlaySearchResult = useCallback(
    (item: YouTubeSearchResult) => {
      const existing = allSongs.find((s) => s.youtubeVideoId === item.videoId);
      if (existing) {
        handleSelectSong(existing, true);
        return;
      }
      const track = searchResultToSongTrack(item);
      setYoutubeSongs((prev) => [track, ...prev]);
      setQueueIds((prev) => [track.id, ...prev.filter((id) => id !== track.id)]);
      handleSelectSong(track, true);
    },
    [allSongs, handleSelectSong],
  );

  const handlePlayPlaylist = useCallback(
    (mix: PlaylistMix) => {
      if (mix.songIds.length === 0) return;
      setQueueIds(mix.songIds);
      const firstSong = songMap.get(mix.songIds[0]);
      if (firstSong) {
        handleSelectSong(firstSong, true);
      }
    },
    [handleSelectSong, songMap],
  );

  const handleAddYouTubeUrl = useCallback(
    (urlOrId: string, customTitle?: string): boolean => {
      const videoId = extractYouTubeVideoId(urlOrId);
      if (!videoId) return false;

      const existing = allSongs.find((t) => t.youtubeVideoId === videoId);
      if (existing) {
        handleSelectSong(existing, true);
        return true;
      }

      const newTrack = createYouTubeTrack({
        videoId,
        title: customTitle,
      });

      setYoutubeSongs((prev) => [newTrack, ...prev]);
      setQueueIds((prev) => [newTrack.id, ...prev.filter((id) => id !== newTrack.id)]);
      handleSelectSong(newTrack, true);

      // Fetch real song title & artist via oEmbed in background
      if (!customTitle?.trim()) {
        void fetchYouTubeOEmbed(videoId).then((meta) => {
          if (!meta) return;
          setYoutubeSongs((prev) =>
            prev.map((s) =>
              s.id === newTrack.id
                ? {
                    ...s,
                    title: meta.title || s.title,
                    artist: meta.artist || s.artist,
                  }
                : s,
            ),
          );
        });
      }

      return true;
    },
    [allSongs, handleSelectSong],
  );

  const updateCurrentYouTubeTrack = useCallback(
    (updater: (song: SongTrack) => SongTrack) => {
      setYoutubeSongs((prev) =>
        prev.map((s) => (s.id === currentSong.id ? updater(s) : s)),
      );
      setFeaturedYoutubeSongs((prev) =>
        prev.map((s) => (s.id === currentSong.id ? updater(s) : s)),
      );
    },
    [currentSong.id],
  );

  const handleUpdateYoutubeMetadata = useCallback(
    (meta: { title?: string; author?: string; durationSec?: number }) => {
      updateCurrentYouTubeTrack((song) => {
        if (song.source !== 'youtube') return song;
        const nextTitle = meta.title && meta.title.trim() ? meta.title.trim() : song.title;
        const nextArtist = meta.author && meta.author.trim() ? meta.author.trim() : song.artist;
        const nextDur =
          meta.durationSec && Math.abs(meta.durationSec - song.durationSec) > 3
            ? meta.durationSec
            : song.durationSec;

        if (
          nextTitle === song.title &&
          nextArtist === song.artist &&
          nextDur === song.durationSec
        ) {
          return song;
        }

        return {
          ...song,
          title: nextTitle,
          artist: nextArtist,
          durationSec: nextDur,
          charts:
            nextDur !== song.durationSec
              ? buildYouTubeCharts(song.bpm, nextDur, song.youtubeStyle ?? 'rock', song.beatOffsetSec ?? 0)
              : song.charts,
        };
      });
    },
    [updateCurrentYouTubeTrack],
  );

  const handleUpdateYoutubeSync = useCallback(
    (updates: { bpm?: number; style?: YouTubeGrooveStyle; beatOffsetSec?: number }) => {
      updateCurrentYouTubeTrack((song) => {
        if (song.source !== 'youtube') return song;
        const nextBpm = updates.bpm ?? song.bpm;
        const nextStyle = updates.style ?? song.youtubeStyle ?? 'rock';
        const nextOffset = updates.beatOffsetSec ?? song.beatOffsetSec ?? 0;
        return {
          ...song,
          bpm: nextBpm,
          youtubeStyle: nextStyle,
          beatOffsetSec: nextOffset,
          charts: buildYouTubeCharts(nextBpm, song.durationSec, nextStyle, nextOffset),
        };
      });
    },
    [updateCurrentYouTubeTrack],
  );

  const handleTryAlternativeEmbed = useCallback(
    async (songTitle: string, failedVideoId: string): Promise<boolean> => {
      try {
        const cleanQuery = songTitle.replace(/\(.*?\)|\[.*?\]/g, '').trim() || songTitle;
        const results = await searchYouTubeMusic(`${cleanQuery} lyrics drumless`, false);
        const alt = results.find((r) => r.videoId !== failedVideoId);
        if (!alt) return false;

        updateCurrentYouTubeTrack((song) => ({
          ...song,
          youtubeVideoId: alt.videoId,
          title: alt.title,
          artist: alt.artist,
          durationSec: alt.durationSec || song.durationSec,
        }));
        setYtAutoPlayFlag(true);
        return true;
      } catch {
        return false;
      }
    },
    [updateCurrentYouTubeTrack],
  );

  const handleYouTubeStateChange = useCallback(
    (ytState: 'playing' | 'paused' | 'ended') => {
      if (ytState === 'playing') {
        recordRecentTrack(currentSong.id);
        setStatus('PLAYING');
      } else if (ytState === 'paused') {
        if (statusRef.current === 'PLAYING') setStatus('PAUSED');
      } else if (ytState === 'ended') {
        if (repeatEnabled) {
          ytPlayerRef.current?.seekTo(0, true);
          ytPlayerRef.current?.playVideo();
        } else {
          advanceQueue(1);
        }
      }
    },
    [currentSong.id, recordRecentTrack, repeatEnabled, advanceQueue],
  );

  const handleImportFile = useCallback(
    async (file: File) => {
      setImportError(null);
      setIsImporting(true);
      try {
        const lowerName = file.name.toLowerCase();
        const arrayBuffer = await file.arrayBuffer();

        let track: SongTrack;
        if (lowerName.endsWith('.mid') || lowerName.endsWith('.midi') || file.type.includes('midi')) {
          track = parseMidiFileToSong(arrayBuffer, file.name);
          await saveImportedTrack(track);
        } else {
          const audioBuffer = await drumEngine.decodeAudioData(arrayBuffer);
          track = analyzeAudioBufferToSong(audioBuffer, file.name, file.type);
          audioBuffersRef.current.set(track.id, audioBuffer);
          rawAudioBytesRef.current.set(track.id, arrayBuffer);
          await saveImportedTrack(track, arrayBuffer);
        }

        setImportedSongs((prev) => [track, ...prev]);
        setQueueIds((prev) => [track.id, ...prev.filter((id) => id !== track.id)]);
        stopPlaybackEngine(true);
        setSelectedSongId(track.id);
        setActiveTab('play');
        if (prefsRef.current.mode === 'free_play') {
          setPrefs((p) => ({ ...p, mode: 'screen_play' }));
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Could not decode that file. Please try an MP3, WAV, M4A, OGG, or .mid file.';
        setImportError(message);
      } finally {
        setIsImporting(false);
      }
    },
    [stopPlaybackEngine],
  );

  const handleDeleteSong = useCallback(
    (songId: string) => {
      if (selectedSongId === songId) {
        stopPlaybackEngine(true);
        setSelectedSongId(FEATURED_YOUTUBE_SONGS[0].id);
      }
      audioBuffersRef.current.delete(songId);
      rawAudioBytesRef.current.delete(songId);
      setImportedSongs((prev) => prev.filter((s) => s.id !== songId));
      setYoutubeSongs((prev) => prev.filter((s) => s.id !== songId));
      setQueueIds((prev) => prev.filter((id) => id !== songId));
      void deleteImportedTrack(songId);
    },
    [selectedSongId, stopPlaybackEngine],
  );

  const handleToggleHiHatOpen = useCallback(() => {
    setHihatOpen((prev) => {
      const next = !prev;
      drumEngine.setHiHatOpen(next);
      return next;
    });
  }, []);

  const isCurrentYoutube = currentSong.source === 'youtube' && Boolean(currentSong.youtubeVideoId);

  return (
    <div className="min-h-screen flex flex-col bg-[#030303] text-[#F8F9FA] pb-32 md:pb-24">
      <input
        ref={headerFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.mid,.midi"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) {
            void handleImportFile(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />

      {/* Strict 3-Zone Top Bar Contract (YouTube Music Dark Header) */}
      <header className="sticky top-0 z-30 h-14 bg-[#030303]/95 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF0033] rounded-md"
          >
            Rixton Music
          </button>

          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                { id: 'home', label: 'Home' },
                { id: 'play', label: 'Play Kit' },
                { id: 'library', label: 'Library' },
                { id: 'guide', label: 'Toy Guide' },
              ] as Array<{ id: ActiveTab; label: string }>
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-white border-[#FF0033]'
                      : 'text-[#AAAAAA] border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={isImporting}
              onClick={() => headerFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-full bg-[#FF0033] hover:bg-[#FF1A47] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isImporting ? 'Analyzing...' : 'Import Song'}</span>
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-6">
        {importError && activeTab !== 'library' && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-300 flex items-center justify-between gap-3"
          >
            <span>{importError}</span>
            <button
              type="button"
              onClick={() => setImportError(null)}
              className="text-red-200 underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: YOUTUBE MUSIC HOME FEED */}
        {activeTab === 'home' && (
          <HomeFeedView
            songs={allSongs}
            playlists={ALL_PLAYLISTS}
            selectedSongId={currentSong.id}
            likedSongIds={likedSongIds}
            recentSongIds={recentSongIds}
            bestScores={bestScores}
            onSelectSong={handleSelectSong}
            onPlaySearchResult={handlePlaySearchResult}
            onPlayPlaylist={handlePlayPlaylist}
            onToggleLike={handleToggleLike}
            onAddYouTubeUrl={handleAddYouTubeUrl}
          />
        )}

        {/* TAB 2: PLAY KIT & GUIDED DRUM STAGE + PERSISTENT YOUTUBE PLAYER */}
        <div className={activeTab === 'play' ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : ''}>
          <div className={activeTab === 'play' ? 'lg:col-span-8 space-y-3.5' : ''}>
            {activeTab === 'play' && (
              <TransportBar
                song={currentSong}
                status={status}
                currentTimeSec={displayTimeSec}
                mode={prefs.mode}
                difficulty={prefs.difficulty}
                speed={prefs.speed}
                musicVolume={prefs.musicVolume}
                drumVolume={prefs.drumVolume}
                guideDrumsMuted={prefs.guideDrumsMuted}
                metronomeEnabled={prefs.metronomeEnabled}
                showKeyHints={prefs.showKeyHints}
                mirrorMat={prefs.mirrorMat}
                onPlayPause={handlePlayPause}
                onRestart={handleRestart}
                onSeek={handleSeek}
                onChangeMode={handleChangeMode}
                onChangeDifficulty={handleChangeDifficulty}
                onChangeSpeed={handleChangeSpeed}
                onChangeMusicVolume={(v) => setPrefs((p) => ({ ...p, musicVolume: v }))}
                onChangeDrumVolume={(v) => setPrefs((p) => ({ ...p, drumVolume: v }))}
                onToggleGuideDrumsMuted={() =>
                  setPrefs((p) => ({ ...p, guideDrumsMuted: !p.guideDrumsMuted }))
                }
                onToggleMetronome={() =>
                  setPrefs((p) => ({ ...p, metronomeEnabled: !p.metronomeEnabled }))
                }
                onToggleKeyHints={() =>
                  setPrefs((p) => ({ ...p, showKeyHints: !p.showKeyHints }))
                }
                onToggleMirrorMat={() =>
                  setPrefs((p) => ({ ...p, mirrorMat: !p.mirrorMat }))
                }
              />
            )}

            {/* Persistent YouTube Music Player — stays mounted across tabs so music never cuts out! */}
            {isCurrentYoutube && currentSong.youtubeVideoId && (
              <YouTubeSyncPlayer
                videoId={currentSong.youtubeVideoId}
                songTitle={currentSong.title}
                autoPlayOnLoad={ytAutoPlayFlag}
                bpm={currentSong.bpm}
                style={currentSong.youtubeStyle ?? 'rock'}
                beatOffsetSec={currentSong.beatOffsetSec ?? 0}
                volume={prefs.musicVolume}
                speed={prefs.speed}
                hiddenVisual={activeTab !== 'play'}
                playerRef={ytPlayerRef}
                onVideoMetadata={handleUpdateYoutubeMetadata}
                onPlayerStateChange={handleYouTubeStateChange}
                onUpdateSync={handleUpdateYoutubeSync}
                onTryAlternativeEmbed={handleTryAlternativeEmbed}
              />
            )}

            {activeTab === 'play' && (
              <>
                {prefs.mode !== 'free_play' && (
                  <NoteHighway
                    notes={currentNotes}
                    songTimeRef={songTimeRef}
                    hitNoteIdsRef={hitNoteIdsRef}
                    missedNoteIdsRef={missedNoteIdsRef}
                    bpm={currentSong.bpm}
                    status={status}
                    countInBeat={countInBeat}
                    mode={prefs.mode}
                    mirrorMat={prefs.mirrorMat}
                    lastJudgment={lastJudgment}
                    score={stats.score}
                    combo={stats.combo}
                  />
                )}

                <RixtonDrumMat
                  kitId={prefs.kitId}
                  onSelectKit={(kitId: DrumKitId) => setPrefs((p) => ({ ...p, kitId }))}
                  onTriggerPad={triggerPad}
                  activeHits={activeHits}
                  upcomingCues={upcomingCues}
                  hihatOpen={hihatOpen}
                  onToggleHiHatOpen={handleToggleHiHatOpen}
                  showKeyHints={prefs.showKeyHints}
                  mirrorMat={prefs.mirrorMat}
                  mode={prefs.mode}
                  midiConnectedName={midiStatus.connectedDevices[0] ?? null}
                />
              </>
            )}
          </div>

          {activeTab === 'play' && (
            <aside className="lg:col-span-4">
              <UpNextQueue
                queue={queueSongs}
                currentSongId={currentSong.id}
                shuffleEnabled={shuffleEnabled}
                repeatEnabled={repeatEnabled}
                isImporting={isImporting}
                onSelectSong={handleSelectSong}
                onToggleShuffle={() => setShuffleEnabled((v) => !v)}
                onToggleRepeat={() => setRepeatEnabled((v) => !v)}
                onAddYouTubeUrl={(url) => handleAddYouTubeUrl(url)}
                onTriggerFileImport={() => headerFileInputRef.current?.click()}
              />
            </aside>
          )}
        </div>

        {/* TAB 3: YOUTUBE MUSIC LIBRARY */}
        {activeTab === 'library' && (
          <LibraryView
            songs={allSongs}
            selectedSongId={currentSong.id}
            difficulty={prefs.difficulty}
            likedSongIds={likedSongIds}
            recentSongIds={recentSongIds}
            bestScores={bestScores}
            isImporting={isImporting}
            importError={importError}
            onSelectSong={handleSelectSong}
            onToggleLike={handleToggleLike}
            onImportFile={(file) => void handleImportFile(file)}
            onAddYouTubeUrl={handleAddYouTubeUrl}
            onDeleteSong={handleDeleteSong}
          />
        )}

        {/* TAB 4: RIXTON TOY GUIDE */}
        {activeTab === 'guide' && (
          <ToyGuideView
            onTestPad={(padId) => triggerPad(padId, 0.94)}
            onStartCoach={() => {
              setPrefs((p) => ({ ...p, mode: 'toy_coach' }));
              setActiveTab('play');
            }}
            midiSupported={midiStatus.supported}
            midiDevices={midiStatus.connectedDevices}
          />
        )}
      </main>

      {/* Persistent YouTube Music Bottom Now-Playing Mini Player */}
      <MiniPlayerBar
        song={currentSong}
        status={status}
        currentTimeSec={displayTimeSec}
        isLiked={likedSongIds.has(currentSong.id)}
        musicVolume={prefs.musicVolume}
        activeTab={activeTab}
        onPlayPause={handlePlayPause}
        onPrevTrack={() => advanceQueue(-1)}
        onNextTrack={() => advanceQueue(1)}
        onToggleLike={() => handleToggleLike(currentSong.id)}
        onSeek={handleSeek}
        onChangeVolume={(v) => setPrefs((p) => ({ ...p, musicVolume: v }))}
        onOpenStage={() => setActiveTab('play')}
      />

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#0D0D0D]/98 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-4"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: Home },
            { id: 'play', label: 'Play Kit', icon: Disc3 },
            { id: 'library', label: 'Library', icon: Library },
            { id: 'guide', label: 'Guide', icon: BookOpen },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                active ? 'text-white' : 'text-[#8E8E8E]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-[#FF0033]' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* End-of-Song Summary Modal */}
      {status === 'SUMMARY' && (
        <SummaryModal
          song={currentSong}
          difficulty={prefs.difficulty}
          mode={prefs.mode}
          stats={stats}
          isNewBest={isNewBest}
          onPlayAgain={handleRestart}
          onClose={() => stopPlaybackEngine(true)}
        />
      )}
    </div>
  );
}
