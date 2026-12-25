import { BackingSynthEvent, DrumKitId, PadId } from '../types/drum';

const CYMBAL_RATIOS = [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class DrumAudioEngine {
  private ctx: AudioContext | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private drumBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private metronomeBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeAudioSource: AudioBufferSourceNode | null = null;
  private activeOpenHatGain: GainNode | null = null;

  private drumVolume = 0.9;
  private musicVolume = 0.85;
  private hihatOpen = false;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.masterCompressor = this.ctx.createDynamicsCompressor();
      this.masterCompressor.threshold.setValueAtTime(-10, this.ctx.currentTime);
      this.masterCompressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.masterCompressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.masterCompressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.masterCompressor.release.setValueAtTime(0.12, this.ctx.currentTime);
      this.masterCompressor.connect(this.ctx.destination);

      this.drumBus = this.ctx.createGain();
      this.drumBus.gain.setValueAtTime(this.drumVolume, this.ctx.currentTime);
      this.drumBus.connect(this.masterCompressor);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.setValueAtTime(this.musicVolume, this.ctx.currentTime);
      this.musicBus.connect(this.masterCompressor);

      this.metronomeBus = this.ctx.createGain();
      this.metronomeBus.gain.setValueAtTime(0.45, this.ctx.currentTime);
      this.metronomeBus.connect(this.masterCompressor);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.5);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  public getCurrentTime(): number {
    return this.ensureContext().currentTime;
  }

  public setDrumVolume(volume: number): void {
    this.drumVolume = Math.max(0, Math.min(1.2, volume));
    if (this.ctx && this.drumBus) {
      this.drumBus.gain.setTargetAtTime(this.drumVolume, this.ctx.currentTime, 0.015);
    }
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1.2, volume));
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.015);
    }
  }

  public setHiHatOpen(isOpen: boolean): void {
    this.hihatOpen = isOpen;
    if (!isOpen && this.ctx && this.activeOpenHatGain) {
      try {
        this.activeOpenHatGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.activeOpenHatGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.015);
      } catch {
        // Ignore if already ended
      }
      this.activeOpenHatGain = null;
    }
  }

  public isHiHatOpen(): boolean {
    return this.hihatOpen;
  }

  public async decodeAudioData(arrayBuffer: ArrayBuffer): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    const copy = arrayBuffer.slice(0);
    return ctx.decodeAudioData(copy);
  }

  public startAudioBuffer(
    buffer: AudioBuffer,
    offsetSec: number,
    playbackRate: number,
    whenCtxTime?: number,
  ): void {
    this.stopAudioBuffer();
    const ctx = this.ensureContext();
    if (!this.musicBus) return;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(playbackRate, ctx.currentTime);
    source.connect(this.musicBus);

    const safeOffset = Math.max(0, Math.min(buffer.duration - 0.02, offsetSec));
    const startAt = whenCtxTime !== undefined ? Math.max(ctx.currentTime, whenCtxTime) : ctx.currentTime;
    source.start(startAt, safeOffset);
    this.activeAudioSource = source;
  }

  public setPlaybackRate(rate: number): void {
    if (this.activeAudioSource && this.ctx) {
      this.activeAudioSource.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.02);
    }
  }

  public stopAudioBuffer(): void {
    if (this.activeAudioSource) {
      try {
        this.activeAudioSource.stop();
        this.activeAudioSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeAudioSource = null;
    }
  }

  public playMetronomeClick(accent: boolean, whenCtxTime?: number): void {
    const ctx = this.ensureContext();
    if (!this.metronomeBus) return;
    const t = whenCtxTime !== undefined ? whenCtxTime : ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, t);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, t + 0.035);

    gain.gain.setValueAtTime(accent ? 0.55 : 0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

    osc.connect(gain);
    gain.connect(this.metronomeBus);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  public playBackingEvent(event: BackingSynthEvent, playbackRate = 1, whenCtxTime?: number): void {
    const ctx = this.ensureContext();
    if (!this.musicBus) return;
    const t = whenCtxTime !== undefined ? whenCtxTime : ctx.currentTime;
    const dur = Math.max(0.06, event.durationSec / playbackRate);
    const freq = midiToFreq(event.midiNote);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (event.voice === 'bass') {
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, t);
      filter.frequency.exponentialRampToValueAtTime(190, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(event.gain * 0.42, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    } else if (event.voice === 'chord') {
      osc.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1850, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(event.gain * 0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    } else {
      osc.type = 'square';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(900, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(event.gain * 0.16, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    }

    osc.frequency.setValueAtTime(freq, t);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public playPad(
    padId: PadId,
    kitId: DrumKitId = 'rixton',
    velocity = 0.9,
    whenCtxTime?: number,
    forceOpenHat?: boolean,
  ): void {
    const ctx = this.ensureContext();
    if (!this.drumBus) return;
    const t = whenCtxTime !== undefined ? whenCtxTime : ctx.currentTime;
    const vel = Math.max(0.2, Math.min(1.0, velocity));

    switch (padId) {
      case 'kick':
        this.synthKick(ctx, t, kitId, vel);
        break;
      case 'snare':
        this.synthSnare(ctx, t, kitId, vel);
        break;
      case 'hihat':
        this.synthHiHat(ctx, t, kitId, vel, forceOpenHat ?? this.hihatOpen);
        break;
      case 'hihat_pedal':
        this.setHiHatOpen(false);
        this.synthHiHatPedal(ctx, t, kitId, vel);
        break;
      case 'crash':
        this.synthCrash(ctx, t, kitId, vel);
        break;
      case 'ride':
        this.synthRide(ctx, t, kitId, vel);
        break;
      case 'tom1':
        this.synthTom(ctx, t, kitId, vel, 195, 118);
        break;
      case 'tom2':
        this.synthTom(ctx, t, kitId, vel, 148, 86);
        break;
      case 'tom3':
        this.synthTom(ctx, t, kitId, vel, 108, 56);
        break;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private synthKick(ctx: AudioContext, t: number, kit: DrumKitId, vel: number): void {
    if (!this.drumBus) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();

    const startFreq = kit === '808' ? 145 : kit === 'rixton' ? 165 : kit === 'lofi' ? 128 : 152;
    const endFreq = kit === '808' ? 38 : kit === 'rixton' ? 52 : kit === 'lofi' ? 46 : 48;
    const decay = kit === '808' ? 0.48 : kit === 'rixton' ? 0.28 : kit === 'lofi' ? 0.32 : 0.34;

    osc.type = kit === 'lofi' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.085);

    gain.gain.setValueAtTime(vel * 1.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + decay);

    // Beater attack click
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(kit === 'lofi' ? 680 : 1250, t);
    clickOsc.frequency.exponentialRampToValueAtTime(120, t + 0.02);
    clickGain.gain.setValueAtTime(vel * (kit === 'rixton' ? 0.42 : 0.28), t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);

    osc.connect(gain);
    gain.connect(this.drumBus);

    clickOsc.connect(clickGain);
    clickGain.connect(this.drumBus);

    osc.start(t);
    osc.stop(t + decay + 0.02);
    clickOsc.start(t);
    clickOsc.stop(t + 0.03);
  }

  private synthSnare(ctx: AudioContext, t: number, kit: DrumKitId, vel: number): void {
    if (!this.drumBus || !this.noiseBuffer) return;

    // Drum shell tone
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = kit === '808' ? 'sine' : 'triangle';
    const bodyPitch = kit === 'rixton' ? 215 : kit === '808' ? 185 : kit === 'lofi' ? 172 : 198;
    bodyOsc.frequency.setValueAtTime(bodyPitch, t);
    bodyOsc.frequency.exponentialRampToValueAtTime(bodyPitch * 0.54, t + 0.11);

    bodyGain.gain.setValueAtTime(vel * 0.72, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.drumBus);

    // Snare wire noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = kit === 'lofi' ? 'bandpass' : 'highpass';
    filter.frequency.setValueAtTime(kit === 'lofi' ? 1400 : kit === 'rixton' ? 1550 : 1200, t);
    if (kit === 'lofi') {
      filter.Q.setValueAtTime(0.8, t);
    }

    const noiseGain = ctx.createGain();
    const snareDecay = kit === '808' ? 0.17 : kit === 'rixton' ? 0.19 : 0.24;
    noiseGain.gain.setValueAtTime(vel * (kit === 'acoustic' ? 0.78 : 0.68), t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + snareDecay);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.drumBus);

    bodyOsc.start(t);
    bodyOsc.stop(t + 0.16);
    noise.start(t);
    noise.stop(t + snareDecay + 0.02);
  }

  private synthTom(
    ctx: AudioContext,
    t: number,
    kit: DrumKitId,
    vel: number,
    highFreq: number,
    lowFreq: number,
  ): void {
    if (!this.drumBus) return;

    const scale = kit === 'rixton' ? 1.08 : kit === '808' ? 0.94 : kit === 'lofi' ? 0.9 : 1.0;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtoneGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = kit === '808' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(highFreq * scale, t);
    osc.frequency.exponentialRampToValueAtTime(lowFreq * scale, t + 0.18);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(highFreq * scale * 1.52, t);
    overtone.frequency.exponentialRampToValueAtTime(lowFreq * scale * 1.48, t + 0.12);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(kit === 'lofi' ? 1150 : 2800, t);

    const decay = kit === 'rixton' ? 0.28 : kit === '808' ? 0.34 : 0.36;
    gain.gain.setValueAtTime(vel * 0.92, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + decay);

    overtoneGain.gain.setValueAtTime(vel * 0.24, t);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.drumBus);

    osc.start(t);
    osc.stop(t + decay + 0.02);
    overtone.start(t);
    overtone.stop(t + 0.14);
  }

  private synthHiHat(
    ctx: AudioContext,
    t: number,
    kit: DrumKitId,
    vel: number,
    isOpen: boolean,
  ): void {
    if (!this.drumBus || !this.noiseBuffer) return;

    const decay = isOpen ? (kit === '808' ? 0.42 : 0.38) : kit === 'rixton' ? 0.068 : 0.075;

    // Noise shimmer + metallic square cluster
    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(vel * (isOpen ? 0.56 : 0.52), t);
    outGain.gain.exponentialRampToValueAtTime(0.0008, t + decay);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(kit === 'lofi' ? 4800 : 6800, t);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(kit === 'lofi' ? 7400 : 9800, t);
    bp.Q.setValueAtTime(0.9, t);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.connect(hp);

    // Metallic partials
    const metalGain = ctx.createGain();
    metalGain.gain.setValueAtTime(0.24, t);
    const fundamental = kit === '808' ? 320 : 355;
    CYMBAL_RATIOS.slice(0, 4).forEach((ratio) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(fundamental * ratio, t);
      osc.connect(metalGain);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    });

    metalGain.connect(hp);
    hp.connect(bp);
    bp.connect(outGain);
    outGain.connect(this.drumBus);

    noise.start(t);
    noise.stop(t + decay + 0.02);

    if (isOpen) {
      this.activeOpenHatGain = outGain;
    }
  }

  private synthHiHatPedal(ctx: AudioContext, t: number, kit: DrumKitId, vel: number): void {
    if (!this.drumBus || !this.noiseBuffer) return;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(kit === 'lofi' ? 5200 : 8200, t);
    filter.Q.setValueAtTime(1.8, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.drumBus);

    noise.start(t);
    noise.stop(t + 0.08);
  }

  private synthCrash(ctx: AudioContext, t: number, kit: DrumKitId, vel: number): void {
    if (!this.drumBus || !this.noiseBuffer) return;

    const decay = kit === 'rixton' ? 0.95 : kit === 'lofi' ? 0.85 : 1.35;
    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(vel * 0.65, t);
    outGain.gain.exponentialRampToValueAtTime(0.001, t + decay);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(kit === 'lofi' ? 3200 : 4200, t);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.connect(hp);

    const metalGain = ctx.createGain();
    metalGain.gain.setValueAtTime(0.28, t);
    const fundamental = kit === 'rixton' ? 340 : 295;
    CYMBAL_RATIOS.forEach((ratio) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(fundamental * ratio, t);
      osc.connect(metalGain);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    });

    metalGain.connect(hp);
    hp.connect(outGain);
    outGain.connect(this.drumBus);

    noise.start(t);
    noise.stop(t + decay + 0.02);
  }

  private synthRide(ctx: AudioContext, t: number, kit: DrumKitId, vel: number): void {
    if (!this.drumBus || !this.noiseBuffer) return;

    const decay = kit === 'rixton' ? 0.65 : 0.85;
    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(vel * 0.56, t);
    outGain.gain.exponentialRampToValueAtTime(0.001, t + decay);

    // Distinct ride bell ping
    const bellOsc = ctx.createOscillator();
    const bellGain = ctx.createGain();
    bellOsc.type = 'sine';
    bellOsc.frequency.setValueAtTime(kit === 'rixton' ? 2860 : 2620, t);
    bellGain.gain.setValueAtTime(vel * 0.25, t);
    bellGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    bellOsc.connect(bellGain);
    bellGain.connect(this.drumBus);
    bellOsc.start(t);
    bellOsc.stop(t + 0.24);

    // Metallic wash
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(kit === 'lofi' ? 5600 : 7600, t);
    bp.Q.setValueAtTime(1.2, t);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.connect(bp);

    const metalGain = ctx.createGain();
    metalGain.gain.setValueAtTime(0.26, t);
    const fundamental = 415;
    CYMBAL_RATIOS.slice(0, 5).forEach((ratio) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(fundamental * ratio, t);
      osc.connect(metalGain);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    });

    metalGain.connect(bp);
    bp.connect(outGain);
    outGain.connect(this.drumBus);

    noise.start(t);
    noise.stop(t + decay + 0.02);
  }
}

export const drumEngine = new DrumAudioEngine();
