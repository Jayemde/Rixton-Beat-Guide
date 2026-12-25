import { DEFAULT_PREFERENCES, SongBestRecord, SongTrack, UserPreferences } from '../types/drum';

const PREFS_KEY = 'rixton-beat-guide:prefs:v1';
const SCORES_KEY = 'rixton-beat-guide:scores:v1';
const LIKES_KEY = 'rixton-beat-guide:likes:v1';
const RECENTS_KEY = 'rixton-beat-guide:recents:v1';
const YOUTUBE_TRACKS_KEY = 'rixton-beat-guide:youtube-tracks:v1';

const IDB_NAME = 'rixton-beat-guide-library';
const IDB_VERSION = 1;
const STORE_TRACKS = 'imported_tracks';

interface StoredImportedTrack {
  track: SongTrack;
  audioArrayBuffer?: ArrayBuffer;
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function loadBestScores(): Record<string, SongBestRecord> {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SongBestRecord>;
  } catch {
    return {};
  }
}

export function saveBestScore(songId: string, record: SongBestRecord): Record<string, SongBestRecord> {
  const existing = loadBestScores();
  const prev = existing[songId];
  const updated: SongBestRecord = prev
    ? {
        bestAccuracy: Math.max(prev.bestAccuracy, record.bestAccuracy),
        bestScore: Math.max(prev.bestScore, record.bestScore),
        bestCombo: Math.max(prev.bestCombo, record.bestCombo),
        difficulty: record.bestScore >= prev.bestScore ? record.difficulty : prev.difficulty,
        updatedAt: Date.now(),
      }
    : record;

  const next = { ...existing, [songId]: updated };
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function loadLikedSongIds(): string[] {
  try {
    const raw = localStorage.getItem(LIKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLikedSongIds(ids: string[]): void {
  try {
    localStorage.setItem(LIKES_KEY, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

export function loadRecentSongIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentSongIds(ids: string[]): void {
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(ids.slice(0, 20)));
  } catch {
    // Ignore
  }
}

export function loadSavedYoutubeTracks(): SongTrack[] {
  try {
    const raw = localStorage.getItem(YOUTUBE_TRACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SongTrack[]) : [];
  } catch {
    return [];
  }
}

export function saveYoutubeTracks(tracks: SongTrack[]): void {
  try {
    localStorage.setItem(YOUTUBE_TRACKS_KEY, JSON.stringify(tracks));
  } catch {
    // Ignore
  }
}

function openLibraryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'track.id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveImportedTrack(
  track: SongTrack,
  audioArrayBuffer?: ArrayBuffer,
): Promise<void> {
  try {
    const db = await openLibraryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      const store = tx.objectStore(STORE_TRACKS);
      const entry: StoredImportedTrack = { track, audioArrayBuffer };
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function loadImportedTracks(): Promise<StoredImportedTrack[]> {
  try {
    const db = await openLibraryDb();
    return await new Promise<StoredImportedTrack[]>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const store = tx.objectStore(STORE_TRACKS);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredImportedTrack[]) || [];
        items.sort((a, b) => (b.track.createdAt ?? 0) - (a.track.createdAt ?? 0));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteImportedTrack(songId: string): Promise<void> {
  try {
    const db = await openLibraryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      tx.objectStore(STORE_TRACKS).delete(songId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}
