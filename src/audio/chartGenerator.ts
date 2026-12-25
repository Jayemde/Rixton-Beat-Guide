import {
  BackingSynthEvent,
  ChartNote,
  CoverStyle,
  Difficulty,
  PadId,
  SongTrack,
  YouTubeGrooveStyle,
} from '../types/drum';

const IMPORT_COVER: CoverStyle = {
  primary: '#1E1B4B',
  secondary: '#312E81',
  accent: '#F59E0B',
  motif: 'wave',
};

const YOUTUBE_COVER: CoverStyle = {
  primary: '#2A0810',
  secondary: '#4C0D1B',
  accent: '#FF0033',
  motif: 'rings',
};

const GM_DRUM_TO_PAD: Record<number, PadId> = {
  35: 'kick',
  36: 'kick',
  37: 'snare',
  38: 'snare',
  39: 'snare',
  40: 'snare',
  41: 'tom3',
  42: 'hihat',
  43: 'tom3',
  44: 'hihat_pedal',
  45: 'tom2',
  46: 'hihat',
  47: 'tom2',
  48: 'tom1',
  49: 'crash',
  50: 'tom1',
  51: 'ride',
  52: 'crash',
  53: 'ride',
  54: 'hihat',
  55: 'crash',
  56: 'tom1',
  57: 'crash',
  58: 'tom2',
  59: 'ride',
};

function cleanTrackTitle(filename: string): string {
  return filename
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Analyzes a decoded Web Audio buffer using a fast 3-band filterbank (Low, Mid, High)
 * to estimate BPM and automatically generate musical Easy / Medium / Pro charts
 * mapped onto the 7 Rixton surface pads + Kick pedal.
 */
export function analyzeAudioBufferToSong(
  audioBuffer: AudioBuffer,
  filename: string,
  mimeType: string,
): SongTrack {
  const sampleRate = audioBuffer.sampleRate;
  const durationSec = audioBuffer.duration;
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;

  // Downsample to ~11025 Hz mono for fast (<120ms) mobile-safe spectral-band analysis
  const targetRate = 11025;
  const step = Math.max(1, Math.floor(sampleRate / targetRate));
  const actualRate = sampleRate / step;
  const monoLen = Math.floor(ch0.length / step);

  // Frame hop ~20ms (~50 frames/sec)
  const hop = Math.max(128, Math.floor(actualRate * 0.02));
  const numFrames = Math.floor(monoLen / hop);

  const lowEnv = new Float32Array(numFrames);
  const midEnv = new Float32Array(numFrames);
  const highEnv = new Float32Array(numFrames);

  // One-pole crossover coefficients
  const rcLow = 1 / (2 * Math.PI * 170);
  const dt = 1 / actualRate;
  const alphaLow = dt / (rcLow + dt);

  const rcHigh = 1 / (2 * Math.PI * 2200);
  const alphaHigh = dt / (rcHigh + dt);

  let lpState = 0;
  let hpLpState = 0;

  for (let f = 0; f < numFrames; f++) {
    let eLow = 0;
    let eMid = 0;
    let eHigh = 0;
    const base = f * hop;

    for (let i = 0; i < hop; i++) {
      const idx = (base + i) * step;
      const sample = ch1 ? (ch0[idx] + ch1[idx]) * 0.5 : ch0[idx];

      // Low-pass ~170 Hz
      lpState += alphaLow * (sample - lpState);
      // Low-pass ~2200 Hz (for mid & high split)
      hpLpState += alphaHigh * (sample - hpLpState);

      const low = lpState;
      const mid = hpLpState - lpState;
      const high = sample - hpLpState;

      eLow += low * low;
      eMid += mid * mid;
      eHigh += high * high;
    }

    lowEnv[f] = Math.sqrt(eLow / hop);
    midEnv[f] = Math.sqrt(eMid / hop);
    highEnv[f] = Math.sqrt(eHigh / hop);
  }

  // Compute positive onset flux per band
  const lowFlux = computeFlux(lowEnv);
  const midFlux = computeFlux(midEnv);
  const highFlux = computeFlux(highEnv);
  const combinedFlux = new Float32Array(numFrames);
  for (let i = 0; i < numFrames; i++) {
    combinedFlux[i] = lowFlux[i] * 1.2 + midFlux[i] * 1.0 + highFlux[i] * 0.7;
  }

  const fps = actualRate / hop;
  const bpm = estimateBpm(combinedFlux, fps);
  const beatSec = 60 / bpm;

  // Detect peaks in each band
  const lowPeaks = detectPeaks(lowFlux, fps, 0.24, 1.38);
  const midPeaks = detectPeaks(midFlux, fps, 0.22, 1.42);
  const highPeaks = detectPeaks(highFlux, fps, 0.16, 1.35);

  const rawPro: ChartNote[] = [];
  let noteCounter = 0;

  const makeNote = (timeSec: number, padId: PadId, velocity: number): ChartNote => ({
    id: `imp-${noteCounter++}`,
    timeSec: Number(timeSec.toFixed(3)),
    padId,
    velocity: Math.max(0.45, Math.min(1, velocity)),
  });

  // Track phrase position to alternate Ride vs Hi-Hat and weave Tom 1->2->3 fills naturally
  const barSec = beatSec * 4;

  // 1. Map Low-band transients -> Kick (or Tom 3 on late-bar fills)
  for (const peak of lowPeaks) {
    if (peak.timeSec < 0.35 || peak.timeSec > durationSec - 0.2) continue;
    const barPos = (peak.timeSec % (barSec * 4)) / barSec; // 0..4
    const inFillZone = barPos > 3.55;
    if (inFillZone && peak.strength < 0.85) {
      rawPro.push(makeNote(peak.timeSec, 'tom3', peak.strength));
    } else {
      rawPro.push(makeNote(peak.timeSec, 'kick', peak.strength));
    }
  }

  // 2. Map Mid-band transients -> Snare + Tom 1 / Tom 2 fills
  let tomToggle = 0;
  for (const peak of midPeaks) {
    if (peak.timeSec < 0.35 || peak.timeSec > durationSec - 0.2) continue;
    const barPos = (peak.timeSec % (barSec * 4)) / barSec;
    if (barPos > 3.35) {
      const tomPad: PadId = tomToggle % 3 === 0 ? 'tom1' : tomToggle % 3 === 1 ? 'tom2' : 'tom3';
      tomToggle++;
      rawPro.push(makeNote(peak.timeSec, tomPad, peak.strength));
    } else {
      rawPro.push(makeNote(peak.timeSec, 'snare', peak.strength));
    }
  }

  // 3. Map High-band transients -> Hi-Hat, Ride (in louder sections), and Crash on big phrase hits
  let lastCrashTime = -10;
  for (const peak of highPeaks) {
    if (peak.timeSec < 0.35 || peak.timeSec > durationSec - 0.2) continue;
    const phraseNum = Math.floor(peak.timeSec / (barSec * 4));
    const beatInBar = (peak.timeSec % barSec) / beatSec;

    if (peak.strength > 0.88 && beatInBar < 0.45 && peak.timeSec - lastCrashTime > barSec * 1.8) {
      rawPro.push(makeNote(peak.timeSec, 'crash', 0.95));
      lastCrashTime = peak.timeSec;
    } else if (phraseNum % 2 === 1) {
      rawPro.push(makeNote(peak.timeSec, 'ride', peak.strength * 0.85));
    } else {
      rawPro.push(makeNote(peak.timeSec, 'hihat', peak.strength * 0.85));
    }
  }

  // Guarantee fallback groove if an uploaded track is ambient / very soft
  if (rawPro.length < Math.max(8, durationSec * 0.5)) {
    for (let t = beatSec; t < durationSec - 0.3; t += beatSec * 0.5) {
      const stepIdx = Math.round(t / (beatSec * 0.5));
      const beatInBar = stepIdx % 8;
      if (beatInBar === 0) {
        rawPro.push(makeNote(t, stepIdx % 32 === 0 ? 'crash' : 'hihat', 0.85));
        rawPro.push(makeNote(t, 'kick', 0.9));
      } else if (beatInBar === 2 || beatInBar === 6) {
        rawPro.push(makeNote(t, 'snare', 0.9));
      } else if (beatInBar === 4) {
        rawPro.push(makeNote(t, 'kick', 0.82));
        rawPro.push(makeNote(t, 'hihat', 0.72));
      } else {
        rawPro.push(makeNote(t, 'hihat', 0.65));
      }
    }
  }

  rawPro.sort((a, b) => a.timeSec - b.timeSec);

  const proChart = pruneNotes(rawPro, 0.11, 2, true);
  const mediumChart = buildDifficultySubchart(proChart, 'medium', beatSec);
  const easyChart = buildDifficultySubchart(proChart, 'easy', beatSec);

  return {
    id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTrackTitle(filename) || 'Imported Audio Track',
    artist: 'Imported Audio',
    album: 'Local Library',
    genre: 'Rock',
    bpm: Math.round(bpm),
    durationSec,
    source: 'audio',
    cover: IMPORT_COVER,
    description: `Auto-charted from audio (${Math.round(bpm)} BPM) across all 7 Rixton pads.`,
    charts: {
      easy: easyChart,
      medium: mediumChart,
      pro: proChart,
    },
    audioMimeType: mimeType || 'audio/mpeg',
    createdAt: Date.now(),
  };
}

/**
 * Parses a Standard MIDI File (.mid) into a playable SongTrack with Channel 10
 * drum cues mapped directly to the Rixton 7-pad layout + synthesized melodic backing.
 */
export function parseMidiFileToSong(arrayBuffer: ArrayBuffer, filename: string): SongTrack {
  const view = new DataView(arrayBuffer);
  if (view.byteLength < 14) {
    throw new Error('File is too small to be a valid MIDI file.');
  }

  const headerTag = readAscii(view, 0, 4);
  if (headerTag !== 'MThd') {
    throw new Error('Invalid MIDI header. Please choose a standard .mid file.');
  }

  const headerLength = view.getUint32(4);
  const numTracks = view.getUint16(10);
  const division = view.getUint16(12);
  const ticksPerQuarter = division & 0x7fff || 480;

  interface RawTempo {
    tick: number;
    usPerQuarter: number;
  }
  interface RawNote {
    tick: number;
    durationTicks: number;
    channel: number;
    note: number;
    velocity: number;
  }

  const tempos: RawTempo[] = [{ tick: 0, usPerQuarter: 500000 }]; // 120 BPM default
  const allNotes: RawNote[] = [];

  let offset = 8 + headerLength;

  for (let tr = 0; tr < numTracks && offset + 8 <= view.byteLength; tr++) {
    const tag = readAscii(view, offset, 4);
    const trackLen = view.getUint32(offset + 4);
    offset += 8;
    const trackEnd = Math.min(view.byteLength, offset + trackLen);

    if (tag !== 'MTrk') {
      offset = trackEnd;
      continue;
    }

    let tick = 0;
    let runningStatus = 0;
    const openNotes = new Map<string, { startTick: number; velocity: number }>();

    while (offset < trackEnd) {
      const vlq = readVlq(view, offset, trackEnd);
      tick += vlq.value;
      offset = vlq.nextOffset;
      if (offset >= trackEnd) break;

      let status = view.getUint8(offset);
      if (status < 0x80) {
        status = runningStatus;
      } else {
        offset++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        if (offset >= trackEnd) break;
        const metaType = view.getUint8(offset++);
        const lenVlq = readVlq(view, offset, trackEnd);
        offset = lenVlq.nextOffset;
        if (metaType === 0x51 && lenVlq.value === 3 && offset + 3 <= trackEnd) {
          const usPerQuarter =
            (view.getUint8(offset) << 16) |
            (view.getUint8(offset + 1) << 8) |
            view.getUint8(offset + 2);
          tempos.push({ tick, usPerQuarter });
        }
        offset += lenVlq.value;
      } else if (status === 0xf0 || status === 0xf7) {
        const lenVlq = readVlq(view, offset, trackEnd);
        offset = lenVlq.nextOffset + lenVlq.value;
      } else {
        const type = status & 0xf0;
        const channel = status & 0x0f;

        if (type === 0x90 || type === 0x80) {
          if (offset + 2 > trackEnd) break;
          const note = view.getUint8(offset++);
          const vel = view.getUint8(offset++);
          const key = `${channel}:${note}`;

          if (type === 0x90 && vel > 0) {
            openNotes.set(key, { startTick: tick, velocity: vel });
          } else {
            const started = openNotes.get(key);
            if (started) {
              allNotes.push({
                tick: started.startTick,
                durationTicks: Math.max(ticksPerQuarter / 4, tick - started.startTick),
                channel,
                note,
                velocity: started.velocity / 127,
              });
              openNotes.delete(key);
            }
          }
        } else if (type === 0xc0 || type === 0xd0) {
          offset += 1;
        } else {
          offset += 2;
        }
      }
    }

    // Close any unclosed drum notes
    for (const [key, started] of openNotes.entries()) {
      const [chStr, noteStr] = key.split(':');
      allNotes.push({
        tick: started.startTick,
        durationTicks: ticksPerQuarter / 2,
        channel: Number(chStr),
        note: Number(noteStr),
        velocity: started.velocity / 127,
      });
    }

    offset = trackEnd;
  }

  tempos.sort((a, b) => a.tick - b.tick);
  const tickToSec = (targetTick: number): number => {
    let sec = 0;
    let prevTick = 0;
    let prevUs = 500000;
    for (const tm of tempos) {
      if (tm.tick >= targetTick) break;
      sec += ((tm.tick - prevTick) / ticksPerQuarter) * (prevUs / 1_000_000);
      prevTick = tm.tick;
      prevUs = tm.usPerQuarter;
    }
    sec += ((targetTick - prevTick) / ticksPerQuarter) * (prevUs / 1_000_000);
    return sec;
  };

  const primaryBpm = Math.round(60_000_000 / (tempos[0]?.usPerQuarter || 500000));
  const drumNotes: ChartNote[] = [];
  const backingEvents: BackingSynthEvent[] = [];

  let counter = 0;
  let maxSec = 10;

  for (const n of allNotes) {
    const startSec = tickToSec(n.tick);
    const endSec = tickToSec(n.tick + n.durationTicks);
    if (endSec > maxSec) maxSec = endSec;

    if (n.channel === 9) {
      const mappedPad = GM_DRUM_TO_PAD[n.note];
      if (mappedPad) {
        drumNotes.push({
          id: `mid-${counter++}`,
          timeSec: Number(startSec.toFixed(3)),
          padId: mappedPad,
          velocity: Math.max(0.4, Math.min(1, n.velocity)),
        });
      }
    } else if (backingEvents.length < 3200) {
      backingEvents.push({
        timeSec: Number(startSec.toFixed(3)),
        midiNote: n.note,
        durationSec: Math.min(1.6, Math.max(0.08, endSec - startSec)),
        gain: Math.max(0.25, Math.min(0.9, n.velocity)),
        voice: n.note < 52 ? 'bass' : n.note > 72 ? 'lead' : 'chord',
      });
    }
  }

  // If the MIDI file had no Channel 10 drum track, synthesize a matching rhythm chart from its melodic rhythm!
  if (drumNotes.length === 0 && backingEvents.length > 0) {
    const beatSec = 60 / primaryBpm;
    for (let t = 0.5; t < maxSec - 0.3; t += beatSec * 0.5) {
      const idx = Math.round(t / (beatSec * 0.5));
      const pos = idx % 8;
      if (pos === 0) {
        drumNotes.push({ id: `mid-${counter++}`, timeSec: Number(t.toFixed(3)), padId: 'kick', velocity: 0.9 });
        drumNotes.push({
          id: `mid-${counter++}`,
          timeSec: Number(t.toFixed(3)),
          padId: idx % 32 === 0 ? 'crash' : 'hihat',
          velocity: 0.85,
        });
      } else if (pos === 2 || pos === 6) {
        drumNotes.push({ id: `mid-${counter++}`, timeSec: Number(t.toFixed(3)), padId: 'snare', velocity: 0.9 });
      } else if (pos === 4) {
        drumNotes.push({ id: `mid-${counter++}`, timeSec: Number(t.toFixed(3)), padId: 'kick', velocity: 0.82 });
        drumNotes.push({ id: `mid-${counter++}`, timeSec: Number(t.toFixed(3)), padId: 'hihat', velocity: 0.72 });
      } else {
        drumNotes.push({ id: `mid-${counter++}`, timeSec: Number(t.toFixed(3)), padId: 'hihat', velocity: 0.65 });
      }
    }
  }

  drumNotes.sort((a, b) => a.timeSec - b.timeSec);
  backingEvents.sort((a, b) => a.timeSec - b.timeSec);

  const beatSec = 60 / Math.max(60, Math.min(200, primaryBpm));
  const proChart = pruneNotes(drumNotes, 0.08, 3, true);
  const mediumChart = buildDifficultySubchart(proChart, 'medium', beatSec);
  const easyChart = buildDifficultySubchart(proChart, 'easy', beatSec);

  return {
    id: `midi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTrackTitle(filename) || 'Imported MIDI Track',
    artist: 'Imported MIDI',
    album: 'MIDI Library',
    genre: 'Practice',
    bpm: Math.max(60, Math.min(200, primaryBpm)),
    durationSec: Math.max(8, maxSec + 1.2),
    source: 'midi',
    cover: IMPORT_COVER,
    description: `MIDI percussion chart (${primaryBpm} BPM) mapped to the 7 Rixton pads.`,
    charts: {
      easy: easyChart,
      medium: mediumChart,
      pro: proChart,
    },
    backingEvents,
    createdAt: Date.now(),
  };
}

function computeFlux(env: Float32Array): Float32Array {
  const out = new Float32Array(env.length);
  for (let i = 1; i < env.length; i++) {
    const diff = env[i] - env[i - 1];
    out[i] = diff > 0 ? diff : 0;
  }
  return out;
}

function estimateBpm(flux: Float32Array, fps: number): number {
  const minBpm = 74;
  const maxBpm = 166;
  const minLag = Math.floor((60 / maxBpm) * fps);
  const maxLag = Math.min(flux.length - 1, Math.ceil((60 / minBpm) * fps));
  const limit = Math.min(flux.length, Math.floor(fps * 45)); // analyze up to first 45s

  let bestLag = Math.round((60 / 112) * fps);
  let bestScore = -1;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < limit - lag; i++) {
      sum += flux[i] * flux[i + lag];
    }
    if (sum > bestScore) {
      bestScore = sum;
      bestLag = lag;
    }
  }

  let bpm = (60 * fps) / bestLag;
  while (bpm < 78) bpm *= 2;
  while (bpm > 162) bpm /= 2;
  return bpm;
}

function detectPeaks(
  flux: Float32Array,
  fps: number,
  minIntervalSec: number,
  thresholdMultiplier: number,
): Array<{ timeSec: number; strength: number }> {
  const peaks: Array<{ timeSec: number; strength: number }> = [];
  const win = Math.max(6, Math.round(fps * 0.45));
  const minGapFrames = Math.max(2, Math.round(minIntervalSec * fps));

  let maxVal = 0.0001;
  for (let i = 0; i < flux.length; i++) {
    if (flux[i] > maxVal) maxVal = flux[i];
  }

  let lastPeakFrame = -minGapFrames;
  for (let i = 2; i < flux.length - 2; i++) {
    const val = flux[i];
    if (val < maxVal * 0.08) continue;
    if (val < flux[i - 1] || val < flux[i + 1]) continue;

    let sum = 0;
    const start = Math.max(0, i - win);
    const end = Math.min(flux.length - 1, i + win);
    for (let j = start; j <= end; j++) {
      sum += flux[j];
    }
    const localAvg = sum / (end - start + 1);

    if (val > localAvg * thresholdMultiplier && i - lastPeakFrame >= minGapFrames) {
      peaks.push({
        timeSec: i / fps,
        strength: Math.min(1, val / (maxVal * 0.8)),
      });
      lastPeakFrame = i;
    }
  }

  return peaks;
}

function pruneNotes(
  notes: ChartNote[],
  minGapSamePad: number,
  maxSimultaneous: number,
  allowKick: boolean,
): ChartNote[] {
  const result: ChartNote[] = [];
  const lastPadTime = new Map<PadId, number>();

  for (const n of notes) {
    if (!allowKick && n.padId === 'kick') continue;
    const prevSame = lastPadTime.get(n.padId) ?? -10;
    if (n.timeSec - prevSame < minGapSamePad) continue;

    // Limit simultaneous hits within 35ms window
    let nearCount = 0;
    for (let i = result.length - 1; i >= 0; i--) {
      if (n.timeSec - result[i].timeSec <= 0.035) {
        nearCount++;
      } else {
        break;
      }
    }
    if (nearCount >= maxSimultaneous) continue;

    result.push(n);
    lastPadTime.set(n.padId, n.timeSec);
  }

  return result;
}

function buildDifficultySubchart(
  proChart: ChartNote[],
  difficulty: 'easy' | 'medium',
  beatSec: number,
): ChartNote[] {
  if (difficulty === 'easy') {
    // Easy focuses strictly on the 7 surface pads (no foot-pedal juggling required!)
    // and spaces cues comfortably so beginners can follow right on the Rixton toy
    const surfaceOnly = proChart.filter((n) => n.padId !== 'kick' && n.padId !== 'hihat_pedal');
    const minSpacing = Math.max(0.32, beatSec * 0.72);
    const out: ChartNote[] = [];
    let lastTime = -10;
    for (const n of surfaceOnly) {
      if (n.timeSec - lastTime >= minSpacing) {
        out.push({ ...n, id: `e-${n.id}` });
        lastTime = n.timeSec;
      }
    }
    return out;
  }

  // Medium keeps Kick + all 7 pads at comfortable playable density (max 2 simultaneous, >= 0.19s gap)
  return pruneNotes(
    proChart.filter((_, idx) => idx % 4 !== 3 || proChart[idx].padId === 'snare' || proChart[idx].padId === 'crash'),
    Math.max(0.19, beatSec * 0.42),
    2,
    true,
  ).map((n) => ({ ...n, id: `m-${n.id}` }));
}

function readAscii(view: DataView, offset: number, length: number): string {
  let str = '';
  for (let i = 0; i < length; i++) {
    str += String.fromCharCode(view.getUint8(offset + i));
  }
  return str;
}

function readVlq(
  view: DataView,
  offset: number,
  maxOffset: number,
): { value: number; nextOffset: number } {
  let value = 0;
  let pos = offset;
  while (pos < maxOffset) {
    const byte = view.getUint8(pos++);
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) break;
  }
  return { value, nextOffset: pos };
}

/**
 * Extracts an 11-character YouTube video ID from YouTube Music, YouTube watch,
 * Shorts, Embed, youtu.be URLs, or a raw video ID.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0];
      return candidate && /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
    }

    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const parts = url.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Builds BPM-synchronized Easy / Medium / Pro Rixton 7-pad drum charts
 * for any YouTube or YouTube Music track.
 */
export function buildYouTubeCharts(
  bpm: number,
  durationSec: number,
  style: YouTubeGrooveStyle = 'rock',
  beatOffsetSec = 0,
): Record<Difficulty, ChartNote[]> {
  const safeBpm = Math.max(60, Math.min(185, bpm));
  const safeDuration = Math.max(30, Math.min(600, durationSec));
  const beatSec = 60 / safeBpm;
  const sixteenth = beatSec / 4;
  const totalBars = Math.floor((safeDuration - 1) / (beatSec * 4));

  const compile = (difficulty: Difficulty): ChartNote[] => {
    const out: ChartNote[] = [];
    let idx = 0;

    for (let bar = 0; bar < totalBars; bar++) {
      const barStart = Math.max(0.25, beatOffsetSec + bar * 4 * beatSec);
      const isFill = (bar + 1) % 4 === 0;
      const cymbal: PadId = style === 'drive' ? 'ride' : bar % 8 >= 4 && style === 'rock' ? 'ride' : 'hihat';

      const push = (step: number, padId: PadId, vel = 0.88) => {
        const t = barStart + step * sixteenth;
        if (t < 0.2 || t > safeDuration - 0.2) return;
        out.push({
          id: `yt-${difficulty}-${idx++}`,
          timeSec: Number(t.toFixed(3)),
          padId,
          velocity: vel,
        });
      };

      if (difficulty === 'easy') {
        if (isFill) {
          push(0, 'tom1', 0.9);
          push(4, 'tom2', 0.9);
          push(8, 'tom3', 0.94);
          push(12, 'crash', 0.95);
        } else {
          push(0, bar % 4 === 0 ? 'crash' : cymbal, 0.9);
          push(4, 'snare', 0.95);
          push(8, cymbal, 0.84);
          push(12, 'snare', 0.95);
        }
      } else if (difficulty === 'medium') {
        push(0, 'kick', 0.95);
        push(0, bar % 4 === 0 ? 'crash' : cymbal, 0.92);
        push(2, cymbal, 0.74);
        push(4, 'snare', 0.96);
        if (style === 'pop') push(4, 'kick', 0.86);
        push(6, cymbal, 0.74);
        if (style !== 'lofi') push(8, 'kick', 0.92);
        push(8, cymbal, 0.82);

        if (isFill) {
          push(10, 'tom1', 0.9);
          push(12, 'tom2', 0.92);
          push(14, 'tom3', 0.95);
        } else {
          if (style === 'funk' || style === 'lofi') push(10, 'kick', 0.88);
          push(10, cymbal, 0.75);
          push(12, 'snare', 0.96);
          if (style === 'pop') push(12, 'kick', 0.86);
          push(14, cymbal, 0.76);
        }
      } else {
        // Pro difficulty
        push(0, 'kick', 0.96);
        push(0, bar % 4 === 0 ? 'crash' : cymbal, 0.94);
        push(2, cymbal, 0.78);
        if (style === 'funk') push(3, 'kick', 0.82);
        push(4, 'snare', 0.98);
        push(4, cymbal, 0.78);
        if (style === 'pop') push(4, 'kick', 0.88);
        push(6, cymbal, 0.76);
        if (style === 'rock' || style === 'drive') push(6, 'kick', 0.84);
        push(8, 'kick', 0.94);
        push(8, cymbal, 0.84);

        if (isFill) {
          push(10, 'snare', 0.9);
          push(11, 'tom1', 0.9);
          push(12, 'tom1', 0.92);
          push(13, 'tom2', 0.92);
          push(14, 'tom3', 0.96);
          push(15, 'crash', 0.95);
        } else {
          push(10, 'kick', 0.86);
          push(10, cymbal, 0.78);
          push(12, 'snare', 0.98);
          push(12, cymbal, 0.82);
          push(14, cymbal, 0.78);
          push(15, style === 'funk' ? 'snare' : 'kick', 0.78);
        }
      }
    }

    out.sort((a, b) => a.timeSec - b.timeSec);
    return out;
  };

  return {
    easy: compile('easy'),
    medium: compile('medium'),
    pro: compile('pro'),
  };
}

export function createYouTubeTrack(options: {
  videoId: string;
  title?: string;
  artist?: string;
  bpm?: number;
  durationSec?: number;
  style?: YouTubeGrooveStyle;
  beatOffsetSec?: number;
}): SongTrack {
  const bpm = options.bpm ?? 116;
  const durationSec = options.durationSec ?? 210;
  const style = options.style ?? 'rock';
  const beatOffsetSec = options.beatOffsetSec ?? 0;

  return {
    id: `yt-${options.videoId}-${Date.now()}`,
    title: options.title?.trim() || `YouTube Music (${options.videoId})`,
    artist: options.artist?.trim() || 'YouTube Music',
    album: 'YouTube Stream',
    genre: style === 'funk' ? 'Funk' : style === 'pop' ? 'Pop' : style === 'lofi' ? 'Lo-Fi' : 'Rock',
    bpm,
    durationSec,
    source: 'youtube',
    cover: YOUTUBE_COVER,
    youtubeVideoId: options.videoId,
    youtubeStyle: style,
    beatOffsetSec,
    description: 'Synced YouTube Music stream — adjust BPM or Tap Tempo to lock the 7-pad cues to the song.',
    charts: buildYouTubeCharts(bpm, durationSec, style, beatOffsetSec),
    createdAt: Date.now(),
  };
}
