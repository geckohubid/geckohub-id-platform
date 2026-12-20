import {
  LiveAudioPresetId,
  LiveAudioQualityTier,
  LiveAudioSettings,
  LiveMusicTrack
} from '../types/live';

export interface LiveAudioPresetMeta {
  id: Exclude<LiveAudioPresetId, 'custom'>;
  labelId: string;
  labelEn: string;
  bassDb: number;
  midDb: number;
  trebleDb: number;
  bassBoosterEnabled: boolean;
  bassBoostLevel: number;
}

export const LIVE_AUDIO_PRESETS: LiveAudioPresetMeta[] = [
  {
    id: 'normal',
    labelId: 'Normal',
    labelEn: 'Normal',
    bassDb: 0,
    midDb: 0,
    trebleDb: 0,
    bassBoosterEnabled: false,
    bassBoostLevel: 0
  },
  {
    id: 'bass_boost',
    labelId: 'Bass Boost',
    labelEn: 'Bass Boost',
    bassDb: 4.5,
    midDb: -0.5,
    trebleDb: 1.0,
    bassBoosterEnabled: true,
    bassBoostLevel: 55
  },
  {
    id: 'vocal',
    labelId: 'Vocal',
    labelEn: 'Vocal',
    bassDb: -2.0,
    midDb: 3.5,
    trebleDb: 2.0,
    bassBoosterEnabled: false,
    bassBoostLevel: 0
  },
  {
    id: 'studio',
    labelId: 'Studio',
    labelEn: 'Studio',
    bassDb: 2.5,
    midDb: 2.0,
    trebleDb: 3.0,
    bassBoosterEnabled: true,
    bassBoostLevel: 35
  }
];

export const DEFAULT_LIVE_AUDIO_SETTINGS: LiveAudioSettings = {
  preset: 'normal',
  equalizerEnabled: false,
  bassDb: 0,
  midDb: 0,
  trebleDb: 0,
  bassBoosterEnabled: false,
  bassBoostLevel: 0,
  stabilizerEnabled: true,
  noiseReductionEnabled: true,
  duckingEnabled: true,
  micVolumePercent: 100,
  musicVolumePercent: 45
};

export interface LiveAudioMixerOptions {
  micVolumePercent?: number;
  musicVolumePercent?: number;
  micEnabled?: boolean;
  initialSettings?: Partial<LiveAudioSettings>;
  initialQualityTier?: LiveAudioQualityTier;
  onTrackError?: (message: string) => void;
  onPlaybackChange?: (playing: boolean) => void;
  onPreviewChange?: (playing: boolean) => void;
  onQualityTierChange?: (tier: LiveAudioQualityTier) => void;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function createSoftClipCurve(samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT));
  const knee = 0.80;
  const headroom = 0.16; // Asymptotic peak ceiling at 0.96 (-0.35 dBFS), zero digital clipping
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    const absX = Math.abs(x);
    if (absX <= knee) {
      curve[i] = x;
    } else {
      const excess = absX - knee;
      curve[i] = Math.sign(x) * (knee + headroom * Math.tanh(excess / headroom));
    }
  }
  return curve;
}

function computeMicGain(micPercent: number): number {
  const pct = clamp(micPercent, 0, 200);
  if (pct <= 100) return pct / 100;
  return 1.0 + ((pct - 100) / 100) * 0.75; // Smooth +4.9 dB headroom boost up to 1.75x
}

function computeMusicBroadcastGain(musicPercent: number): number {
  const pct = clamp(musicPercent, 0, 200);
  if (pct <= 100) return (pct / 100) * 0.44;
  return 0.44 + ((pct - 100) / 100) * 0.36; // Boost cleanly from 0.44 (100%) up to 0.80 (200%)
}

function computeMusicMonitorGain(musicPercent: number): number {
  const pct = clamp(musicPercent, 0, 200);
  if (pct <= 100) return (pct / 100) * 0.28;
  return 0.28 + ((pct - 100) / 100) * 0.22; // 0.28 -> 0.50 host monitor ceiling
}

function computePreviewOutputGain(musicPercent: number): number {
  const pct = clamp(musicPercent, 0, 200);
  if (pct <= 100) return (pct / 100) * 0.45;
  return 0.45 + ((pct - 100) / 100) * 0.35; // 0.45 -> 0.80 preview ceiling
}

export class LiveAudioMixer {
  private ctx: AudioContext | null = null;

  // Mic DSP Chain (Broadcast)
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micHighPass: BiquadFilterNode | null = null;
  private micRoomCut: BiquadFilterNode | null = null;
  private micPresence: BiquadFilterNode | null = null;
  private micDeHiss: BiquadFilterNode | null = null;
  private micNoiseGateGain: GainNode | null = null;
  private micGain: GainNode | null = null;
  private micAnalyser: AnalyserNode | null = null;

  // Music DSP Chain (Broadcast + Soft Monitor)
  private musicEl: HTMLAudioElement | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;
  private musicSubsonicCut: BiquadFilterNode | null = null;
  private musicBassBooster: BiquadFilterNode | null = null;
  private musicAntiMud: BiquadFilterNode | null = null;
  private eqBass: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqTreble: BiquadFilterNode | null = null;
  private musicBroadcastGain: GainNode | null = null;
  private musicMonitorGain: GainNode | null = null;

  // Master Stabilizer + Anti-Clipping Limiter + Soft Clipper -> WebRTC Mixed Destination
  private masterBusGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private masterSoftClipper: WaveShaperNode | null = null;
  private monitorSoftClipper: WaveShaperNode | null = null;
  private mixedDestination: MediaStreamAudioDestinationNode | null = null;

  // Isolated Local Preview DSP Chain (Host headphones/speakers only, NEVER routed to viewers)
  private previewEl: HTMLAudioElement | null = null;
  private previewMediaSource: MediaElementAudioSourceNode | null = null;
  private previewSynthTimer: ReturnType<typeof setInterval> | null = null;
  private previewSynthStep = 0;
  private previewBusGain: GainNode | null = null;
  private previewSubsonicCut: BiquadFilterNode | null = null;
  private previewBassBooster: BiquadFilterNode | null = null;
  private previewAntiMud: BiquadFilterNode | null = null;
  private previewEqBass: BiquadFilterNode | null = null;
  private previewEqMid: BiquadFilterNode | null = null;
  private previewEqTreble: BiquadFilterNode | null = null;
  private previewCompressor: DynamicsCompressorNode | null = null;
  private previewLimiter: DynamicsCompressorNode | null = null;
  private previewOutputGain: GainNode | null = null;
  private previewSoftClipper: WaveShaperNode | null = null;
  private isPreviewActive = false;

  private settings: LiveAudioSettings;
  private previewSettings: LiveAudioSettings;
  private qualityTier: LiveAudioQualityTier = 'high';
  private micEnabled = true;
  private isMusicPlaying = false;
  private duckFactor = 1.0;
  private lastSpeechAt = 0;
  private noiseGateFactor = 1.0;
  private controlLoopTimer: ReturnType<typeof setInterval> | null = null;
  private timeDataBuf: Uint8Array<ArrayBuffer> | null = null;
  private currentTrack: LiveMusicTrack | null = null;

  private onTrackError?: (message: string) => void;
  private onPlaybackChange?: (playing: boolean) => void;
  private onPreviewChange?: (playing: boolean) => void;
  private onQualityTierChange?: (tier: LiveAudioQualityTier) => void;

  constructor(options?: LiveAudioMixerOptions) {
    this.settings = {
      ...DEFAULT_LIVE_AUDIO_SETTINGS,
      ...(options?.initialSettings || {}),
      micVolumePercent:
        typeof options?.micVolumePercent === 'number'
          ? clamp(options.micVolumePercent, 0, 200)
          : DEFAULT_LIVE_AUDIO_SETTINGS.micVolumePercent,
      musicVolumePercent:
        typeof options?.musicVolumePercent === 'number'
          ? clamp(options.musicVolumePercent, 0, 200)
          : DEFAULT_LIVE_AUDIO_SETTINGS.musicVolumePercent
    };
    this.previewSettings = { ...this.settings };
    if (options?.initialQualityTier) {
      this.qualityTier = options.initialQualityTier;
    }
    if (typeof options?.micEnabled === 'boolean') {
      this.micEnabled = options.micEnabled;
    }
    this.onTrackError = options?.onTrackError;
    this.onPlaybackChange = options?.onPlaybackChange;
    this.onPreviewChange = options?.onPreviewChange;
    this.onQualityTierChange = options?.onQualityTierChange;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      // 1. Master Stabilizer + Limiter + Soft Clipper -> WebRTC Output
      const clipCurve = createSoftClipCurve();
      this.masterBusGain = this.ctx.createGain();
      this.masterBusGain.gain.setValueAtTime(1.0, this.ctx.currentTime);

      this.masterCompressor = this.ctx.createDynamicsCompressor();
      this.masterLimiter = this.ctx.createDynamicsCompressor();
      this.masterSoftClipper = this.ctx.createWaveShaper();
      this.masterSoftClipper.curve = clipCurve;
      this.masterSoftClipper.oversample = 'none';
      this.monitorSoftClipper = this.ctx.createWaveShaper();
      this.monitorSoftClipper.curve = clipCurve;
      this.monitorSoftClipper.oversample = 'none';
      this.mixedDestination = this.ctx.createMediaStreamDestination();

      this.masterBusGain.connect(this.masterCompressor);
      this.masterCompressor.connect(this.masterLimiter);
      this.masterLimiter.connect(this.masterSoftClipper);
      this.masterSoftClipper.connect(this.mixedDestination);

      // 2. Music EQ + Bass Booster Chain
      this.musicEl = document.createElement('audio');
      this.musicEl.crossOrigin = 'anonymous';
      this.musicEl.loop = true;
      this.musicEl.preload = 'auto';

      this.musicEl.addEventListener('play', () => {
        this.isMusicPlaying = true;
        this.onPlaybackChange?.(true);
      });
      this.musicEl.addEventListener('pause', () => {
        this.isMusicPlaying = false;
        this.onPlaybackChange?.(false);
      });
      this.musicEl.addEventListener('error', () => {
        this.isMusicPlaying = false;
        this.onPlaybackChange?.(false);
        this.onTrackError?.('Gagal memuat file musik untuk siaran Live.');
      });

      this.musicSource = this.ctx.createMediaElementSource(this.musicEl);
      this.musicSubsonicCut = this.ctx.createBiquadFilter();
      this.musicSubsonicCut.type = 'highpass';
      this.musicSubsonicCut.frequency.setValueAtTime(34, this.ctx.currentTime);
      this.musicSubsonicCut.Q.setValueAtTime(0.7, this.ctx.currentTime);

      this.musicBassBooster = this.ctx.createBiquadFilter();
      this.musicBassBooster.type = 'lowshelf';
      this.musicBassBooster.frequency.setValueAtTime(85, this.ctx.currentTime);

      this.musicAntiMud = this.ctx.createBiquadFilter();
      this.musicAntiMud.type = 'peaking';
      this.musicAntiMud.frequency.setValueAtTime(240, this.ctx.currentTime);
      this.musicAntiMud.Q.setValueAtTime(1.0, this.ctx.currentTime);

      this.eqBass = this.ctx.createBiquadFilter();
      this.eqBass.type = 'lowshelf';
      this.eqBass.frequency.setValueAtTime(115, this.ctx.currentTime);

      this.eqMid = this.ctx.createBiquadFilter();
      this.eqMid.type = 'peaking';
      this.eqMid.frequency.setValueAtTime(1000, this.ctx.currentTime);
      this.eqMid.Q.setValueAtTime(0.85, this.ctx.currentTime);

      this.eqTreble = this.ctx.createBiquadFilter();
      this.eqTreble.type = 'highshelf';
      this.eqTreble.frequency.setValueAtTime(5500, this.ctx.currentTime);

      this.musicBroadcastGain = this.ctx.createGain();
      this.musicMonitorGain = this.ctx.createGain();

      this.musicSource.connect(this.musicSubsonicCut);
      this.musicSubsonicCut.connect(this.musicBassBooster);
      this.musicBassBooster.connect(this.musicAntiMud);
      this.musicAntiMud.connect(this.eqBass);
      this.eqBass.connect(this.eqMid);
      this.eqMid.connect(this.eqTreble);

      // Processed music goes to BOTH broadcast master bus AND host local monitor
      this.eqTreble.connect(this.musicBroadcastGain);
      this.musicBroadcastGain.connect(this.masterBusGain);

      this.eqTreble.connect(this.musicMonitorGain);
      if (this.monitorSoftClipper) {
        this.musicMonitorGain.connect(this.monitorSoftClipper);
        this.monitorSoftClipper.connect(this.ctx.destination);
      } else {
        this.musicMonitorGain.connect(this.ctx.destination);
      }

      this.applyBroadcastDSP();
      this.startControlLoop();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private ensurePreviewNodes(): AudioContext | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;

    if (!this.previewBusGain) {
      this.previewBusGain = ctx.createGain();
      this.previewBusGain.gain.setValueAtTime(1.0, ctx.currentTime);

      this.previewSubsonicCut = ctx.createBiquadFilter();
      this.previewSubsonicCut.type = 'highpass';
      this.previewSubsonicCut.frequency.setValueAtTime(34, ctx.currentTime);
      this.previewSubsonicCut.Q.setValueAtTime(0.7, ctx.currentTime);

      this.previewBassBooster = ctx.createBiquadFilter();
      this.previewBassBooster.type = 'lowshelf';
      this.previewBassBooster.frequency.setValueAtTime(85, ctx.currentTime);

      this.previewAntiMud = ctx.createBiquadFilter();
      this.previewAntiMud.type = 'peaking';
      this.previewAntiMud.frequency.setValueAtTime(240, ctx.currentTime);
      this.previewAntiMud.Q.setValueAtTime(1.0, ctx.currentTime);

      this.previewEqBass = ctx.createBiquadFilter();
      this.previewEqBass.type = 'lowshelf';
      this.previewEqBass.frequency.setValueAtTime(115, ctx.currentTime);

      this.previewEqMid = ctx.createBiquadFilter();
      this.previewEqMid.type = 'peaking';
      this.previewEqMid.frequency.setValueAtTime(1000, ctx.currentTime);
      this.previewEqMid.Q.setValueAtTime(0.85, ctx.currentTime);

      this.previewEqTreble = ctx.createBiquadFilter();
      this.previewEqTreble.type = 'highshelf';
      this.previewEqTreble.frequency.setValueAtTime(5500, ctx.currentTime);

      this.previewCompressor = ctx.createDynamicsCompressor();
      this.previewLimiter = ctx.createDynamicsCompressor();
      this.previewOutputGain = ctx.createGain();
      this.previewSoftClipper = ctx.createWaveShaper();
      this.previewSoftClipper.curve = createSoftClipCurve();
      this.previewSoftClipper.oversample = 'none';

      this.previewBusGain.connect(this.previewSubsonicCut);
      this.previewSubsonicCut.connect(this.previewBassBooster);
      this.previewBassBooster.connect(this.previewAntiMud);
      this.previewAntiMud.connect(this.previewEqBass);
      this.previewEqBass.connect(this.previewEqMid);
      this.previewEqMid.connect(this.previewEqTreble);
      this.previewEqTreble.connect(this.previewCompressor);
      this.previewCompressor.connect(this.previewLimiter);
      this.previewLimiter.connect(this.previewOutputGain);
      this.previewOutputGain.connect(this.previewSoftClipper);
      this.previewSoftClipper.connect(ctx.destination);
    }

    return ctx;
  }

  public attachMicStream(rawStream: MediaStream): MediaStreamTrack | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterBusGain || !this.mixedDestination) {
      return rawStream.getAudioTracks()[0] ?? null;
    }

    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {}
      this.micSource = null;
    }

    const audioTracks = rawStream.getAudioTracks();
    if (audioTracks.length > 0) {
      const micOnlyStream = new MediaStream(audioTracks);
      this.micSource = ctx.createMediaStreamSource(micOnlyStream);

      if (!this.micHighPass) {
        this.micHighPass = ctx.createBiquadFilter();
        this.micHighPass.type = 'highpass';
        this.micHighPass.Q.setValueAtTime(0.75, ctx.currentTime);

        this.micRoomCut = ctx.createBiquadFilter();
        this.micRoomCut.type = 'peaking';
        this.micRoomCut.frequency.setValueAtTime(320, ctx.currentTime);
        this.micRoomCut.Q.setValueAtTime(1.1, ctx.currentTime);

        this.micPresence = ctx.createBiquadFilter();
        this.micPresence.type = 'peaking';
        this.micPresence.frequency.setValueAtTime(2800, ctx.currentTime);
        this.micPresence.Q.setValueAtTime(0.9, ctx.currentTime);

        this.micDeHiss = ctx.createBiquadFilter();
        this.micDeHiss.type = 'lowpass';
        this.micDeHiss.Q.setValueAtTime(0.7, ctx.currentTime);

        this.micNoiseGateGain = ctx.createGain();
        this.micNoiseGateGain.gain.setValueAtTime(1.0, ctx.currentTime);

        this.micGain = ctx.createGain();

        this.micHighPass.connect(this.micRoomCut);
        this.micRoomCut.connect(this.micPresence);
        this.micPresence.connect(this.micDeHiss);
        this.micDeHiss.connect(this.micNoiseGateGain);
        this.micNoiseGateGain.connect(this.micGain);
        this.micGain.connect(this.masterBusGain);
      }

      if (!this.micAnalyser) {
        this.micAnalyser = ctx.createAnalyser();
        this.micAnalyser.fftSize = 256;
        this.timeDataBuf = new Uint8Array(new ArrayBuffer(this.micAnalyser.fftSize));
      }

      this.micSource.connect(this.micHighPass);
      this.micSource.connect(this.micAnalyser);
    }

    this.applyBroadcastDSP();
    return this.mixedDestination.stream.getAudioTracks()[0] ?? null;
  }

  public getMixedAudioTrack(): MediaStreamTrack | null {
    return this.mixedDestination?.stream.getAudioTracks()[0] ?? null;
  }

  public getSettings(): LiveAudioSettings {
    return { ...this.settings };
  }

  public getQualityTier(): LiveAudioQualityTier {
    return this.qualityTier;
  }

  public setQualityTier(nextTier: LiveAudioQualityTier): void {
    if (this.qualityTier === nextTier) return;
    this.qualityTier = nextTier;
    this.applyBroadcastDSP();
    this.startControlLoop();
    this.onQualityTierChange?.(nextTier);
  }

  public applySettings(next: Partial<LiveAudioSettings>): void {
    this.settings = {
      ...this.settings,
      ...next,
      bassDb: clamp(next.bassDb ?? this.settings.bassDb, -6, 8),
      midDb: clamp(next.midDb ?? this.settings.midDb, -6, 6),
      trebleDb: clamp(next.trebleDb ?? this.settings.trebleDb, -6, 6),
      bassBoostLevel: clamp(next.bassBoostLevel ?? this.settings.bassBoostLevel, 0, 100),
      micVolumePercent: clamp(next.micVolumePercent ?? this.settings.micVolumePercent, 0, 200),
      musicVolumePercent: clamp(next.musicVolumePercent ?? this.settings.musicVolumePercent, 0, 200)
    };
    this.previewSettings = { ...this.settings };
    this.applyBroadcastDSP();
    if (this.isPreviewActive) {
      this.applyPreviewDSP();
    }
  }

  public updatePreviewSettings(draft: Partial<LiveAudioSettings>): void {
    this.previewSettings = {
      ...this.previewSettings,
      ...draft,
      bassDb: clamp(draft.bassDb ?? this.previewSettings.bassDb, -6, 8),
      midDb: clamp(draft.midDb ?? this.previewSettings.midDb, -6, 6),
      trebleDb: clamp(draft.trebleDb ?? this.previewSettings.trebleDb, -6, 6),
      bassBoostLevel: clamp(draft.bassBoostLevel ?? this.previewSettings.bassBoostLevel, 0, 100),
      micVolumePercent: clamp(
        draft.micVolumePercent ?? this.previewSettings.micVolumePercent,
        0,
        200
      ),
      musicVolumePercent: clamp(
        draft.musicVolumePercent ?? this.previewSettings.musicVolumePercent,
        0,
        200
      )
    };
    if (this.isPreviewActive) {
      this.applyPreviewDSP();
    }
  }

  public setMicEnabled(enabled: boolean): void {
    this.micEnabled = enabled;
    this.applyGains();
  }

  public setMicVolumePercent(pct: number): void {
    this.settings.micVolumePercent = clamp(pct, 0, 200);
    this.previewSettings.micVolumePercent = this.settings.micVolumePercent;
    this.applyBroadcastDSP();
  }

  public setMusicVolumePercent(pct: number): void {
    this.settings.musicVolumePercent = clamp(pct, 0, 200);
    this.previewSettings.musicVolumePercent = this.settings.musicVolumePercent;
    this.applyBroadcastDSP();
    if (this.isPreviewActive) {
      this.applyPreviewDSP();
    }
  }

  public async playTrack(track: LiveMusicTrack): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicEl) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {}
    }

    const isSameTrack = this.currentTrack?.id === track.id && this.musicEl.src;
    this.currentTrack = track;

    if (!isSameTrack) {
      this.musicEl.pause();
      this.musicEl.src = track.audioUrl;
      this.musicEl.load();
    }

    try {
      await this.musicEl.play();
      this.isMusicPlaying = true;
      this.applyBroadcastDSP();
      this.onPlaybackChange?.(true);
      return true;
    } catch {
      this.isMusicPlaying = false;
      this.onPlaybackChange?.(false);
      this.onTrackError?.('Browser memblokir pemutaran otomatis atau format audio tidak didukung.');
      return false;
    }
  }

  public pauseMusic(): void {
    if (this.musicEl && !this.musicEl.paused) {
      this.musicEl.pause();
    }
    this.isMusicPlaying = false;
    this.onPlaybackChange?.(false);
  }

  public async resumeMusic(): Promise<boolean> {
    if (!this.currentTrack) return false;
    return this.playTrack(this.currentTrack);
  }

  public stopMusic(): void {
    if (this.musicEl) {
      try {
        this.musicEl.pause();
        this.musicEl.currentTime = 0;
      } catch {}
    }
    this.currentTrack = null;
    this.isMusicPlaying = false;
    this.onPlaybackChange?.(false);
  }

  public async startPreview(
    draftSettings?: Partial<LiveAudioSettings>,
    sampleTrack?: LiveMusicTrack | null
  ): Promise<boolean> {
    const ctx = this.ensurePreviewNodes();
    if (!ctx || !this.previewBusGain) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {}
    }

    this.stopPreview(true);
    if (draftSettings) {
      this.updatePreviewSettings(draftSettings);
    }

    this.isPreviewActive = true;
    this.applyPreviewDSP();

    const targetTrack = sampleTrack || this.currentTrack;
    if (targetTrack?.audioUrl) {
      try {
        if (!this.previewEl) {
          this.previewEl = document.createElement('audio');
          this.previewEl.crossOrigin = 'anonymous';
          this.previewEl.loop = true;
          this.previewEl.preload = 'auto';
          this.previewMediaSource = ctx.createMediaElementSource(this.previewEl);
          this.previewMediaSource.connect(this.previewBusGain);
        }
        this.previewEl.pause();
        this.previewEl.src = targetTrack.audioUrl;
        this.previewEl.load();
        await this.previewEl.play();
        this.onPreviewChange?.(true);
        return true;
      } catch {
        // Fallback smoothly to built-in multi-band synth preview if track playback fails
      }
    }

    this.startBuiltInSynthPreviewLoop(ctx);
    this.onPreviewChange?.(true);
    return true;
  }

  public stopPreview(silent = false): void {
    if (this.previewSynthTimer) {
      clearInterval(this.previewSynthTimer);
      this.previewSynthTimer = null;
    }
    if (this.previewEl) {
      try {
        this.previewEl.pause();
        this.previewEl.currentTime = 0;
      } catch {}
    }
    this.isPreviewActive = false;
    if (!silent) {
      this.onPreviewChange?.(false);
    }
  }

  private startBuiltInSynthPreviewLoop(ctx: AudioContext): void {
    if (!this.previewBusGain) return;
    this.previewSynthStep = 0;
    const bassNotes = [65.41, 65.41, 73.42, 82.41, 65.41, 65.41, 98.0, 82.41]; // C2-D2-E2-G2
    const chordRoots = [261.63, 293.66, 329.63, 392.0]; // C4, D4, E4, G4

    const triggerStep = () => {
      if (!this.ctx || !this.previewBusGain || !this.isPreviewActive) return;
      const now = this.ctx.currentTime;
      const step = this.previewSynthStep % 8;
      this.previewSynthStep += 1;

      // 1. Warm kick + bass pulse (tests Bass & Bass Booster)
      const kickOsc = this.ctx.createOscillator();
      const kickGain = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(step % 2 === 0 ? 115 : bassNotes[step], now);
      kickOsc.frequency.exponentialRampToValueAtTime(bassNotes[step], now + 0.08);
      kickGain.gain.setValueAtTime(0.001, now);
      kickGain.gain.linearRampToValueAtTime(0.32, now + 0.015);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      kickOsc.connect(kickGain);
      kickGain.connect(this.previewBusGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.36);

      // 2. Warm mid chord pluck (tests Mid EQ & Stabilizer)
      if (step % 2 === 0) {
        const root = chordRoots[(step / 2) % chordRoots.length];
        for (const ratio of [1, 1.25, 1.5]) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(root * ratio, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
          osc.connect(gain);
          gain.connect(this.previewBusGain);
          osc.start(now);
          osc.stop(now + 0.46);
        }
      }

      // 3. Crisp high-frequency shimmer (tests Treble EQ)
      const hiOsc = this.ctx.createOscillator();
      const hiGain = this.ctx.createGain();
      hiOsc.type = 'sine';
      hiOsc.frequency.setValueAtTime(step % 2 === 1 ? 6200 : 4800, now);
      hiGain.gain.setValueAtTime(0.001, now);
      hiGain.gain.linearRampToValueAtTime(0.035, now + 0.008);
      hiGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      hiOsc.connect(hiGain);
      hiGain.connect(this.previewBusGain);
      hiOsc.start(now);
      hiOsc.stop(now + 0.1);
    };

    triggerStep();
    this.previewSynthTimer = setInterval(triggerStep, 320);
  }

  private applyBroadcastDSP(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const s = this.settings;
    const isLowTier = this.qualityTier === 'low';

    // 1. Music Bass Booster & Anti-Mud (capped safely so music never clips or drowns voice)
    if (this.musicSubsonicCut) {
      this.musicSubsonicCut.frequency.setTargetAtTime(
        s.bassBoosterEnabled ? 36 : 24,
        now,
        0.04
      );
    }
    if (this.musicBassBooster) {
      const maxBoostDb = isLowTier ? 4.5 : 6.5;
      const bassGain = s.bassBoosterEnabled ? (s.bassBoostLevel / 100) * maxBoostDb : 0;
      this.musicBassBooster.gain.setTargetAtTime(bassGain, now, 0.04);
    }
    if (this.musicAntiMud) {
      const mudTrim =
        !isLowTier && s.bassBoosterEnabled && s.bassBoostLevel > 40
          ? -((s.bassBoostLevel - 40) / 60) * 1.8
          : 0;
      this.musicAntiMud.gain.setTargetAtTime(mudTrim, now, 0.05);
    }

    // 2. Music 3-Band Equalizer
    if (this.eqBass) {
      this.eqBass.gain.setTargetAtTime(s.equalizerEnabled ? s.bassDb : 0, now, 0.04);
    }
    if (this.eqMid) {
      this.eqMid.gain.setTargetAtTime(s.equalizerEnabled ? s.midDb : 0, now, 0.04);
    }
    if (this.eqTreble) {
      this.eqTreble.gain.setTargetAtTime(s.equalizerEnabled ? s.trebleDb : 0, now, 0.04);
    }

    // 3. Mic Noise Reduction Chain (preserves vocal warmth & clarity)
    const nrOn = s.noiseReductionEnabled;
    if (this.micHighPass) {
      this.micHighPass.frequency.setTargetAtTime(nrOn ? 88 : 20, now, 0.04);
    }
    if (this.micRoomCut) {
      this.micRoomCut.gain.setTargetAtTime(nrOn && !isLowTier ? -1.8 : 0, now, 0.04);
    }
    if (this.micPresence) {
      this.micPresence.gain.setTargetAtTime(nrOn ? 2.4 : 0, now, 0.04);
    }
    if (this.micDeHiss) {
      const lpfFreq = nrOn ? (isLowTier ? 11500 : 8800) : 20000;
      this.micDeHiss.frequency.setTargetAtTime(lpfFreq, now, 0.04);
    }
    if (this.micNoiseGateGain && (!nrOn || isLowTier)) {
      this.noiseGateFactor = 1.0;
      this.micNoiseGateGain.gain.setTargetAtTime(1.0, now, 0.05);
    }

    // 4. Master Audio Stabilizer (Compressor) + Anti-Clipping Limiter (protects up to 200% boost)
    const highGainActive = s.micVolumePercent > 110 || s.musicVolumePercent > 110;
    if (this.masterCompressor) {
      if (s.stabilizerEnabled) {
        this.masterCompressor.threshold.setTargetAtTime(highGainActive ? -18 : -16, now, 0.04);
        this.masterCompressor.knee.setTargetAtTime(14, now, 0.04);
        this.masterCompressor.ratio.setTargetAtTime(isLowTier ? 3.8 : 4.8, now, 0.04);
        this.masterCompressor.attack.setTargetAtTime(0.006, now, 0.02);
        this.masterCompressor.release.setTargetAtTime(0.18, now, 0.04);
      } else {
        this.masterCompressor.threshold.setTargetAtTime(highGainActive ? -10 : -3, now, 0.04);
        this.masterCompressor.knee.setTargetAtTime(10, now, 0.04);
        this.masterCompressor.ratio.setTargetAtTime(highGainActive ? 2.6 : 1.5, now, 0.04);
      }
    }
    if (this.masterLimiter) {
      // Safety brickwall limiter + soft clipper always guard viewers against clipping/crackling
      this.masterLimiter.threshold.setTargetAtTime(
        s.stabilizerEnabled || highGainActive ? -1.8 : -1.0,
        now,
        0.03
      );
      this.masterLimiter.knee.setTargetAtTime(0, now, 0.02);
      this.masterLimiter.ratio.setTargetAtTime(s.stabilizerEnabled || highGainActive ? 20 : 14, now, 0.03);
      this.masterLimiter.attack.setTargetAtTime(0.001, now, 0.01);
      this.masterLimiter.release.setTargetAtTime(0.06, now, 0.02);
    }

    this.applyGains();
  }

  private applyPreviewDSP(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const p = this.previewSettings;
    const isLowTier = this.qualityTier === 'low';

    if (this.previewSubsonicCut) {
      this.previewSubsonicCut.frequency.setTargetAtTime(
        p.bassBoosterEnabled ? 36 : 24,
        now,
        0.04
      );
    }
    if (this.previewBassBooster) {
      const maxBoostDb = isLowTier ? 4.5 : 6.5;
      const bassGain = p.bassBoosterEnabled ? (p.bassBoostLevel / 100) * maxBoostDb : 0;
      this.previewBassBooster.gain.setTargetAtTime(bassGain, now, 0.04);
    }
    if (this.previewAntiMud) {
      const mudTrim =
        !isLowTier && p.bassBoosterEnabled && p.bassBoostLevel > 40
          ? -((p.bassBoostLevel - 40) / 60) * 1.8
          : 0;
      this.previewAntiMud.gain.setTargetAtTime(mudTrim, now, 0.05);
    }
    if (this.previewEqBass) {
      this.previewEqBass.gain.setTargetAtTime(p.equalizerEnabled ? p.bassDb : 0, now, 0.04);
    }
    if (this.previewEqMid) {
      this.previewEqMid.gain.setTargetAtTime(p.equalizerEnabled ? p.midDb : 0, now, 0.04);
    }
    if (this.previewEqTreble) {
      this.previewEqTreble.gain.setTargetAtTime(p.equalizerEnabled ? p.trebleDb : 0, now, 0.04);
    }
    const previewHighGain = p.musicVolumePercent > 110;
    if (this.previewCompressor) {
      if (p.stabilizerEnabled) {
        this.previewCompressor.threshold.setTargetAtTime(previewHighGain ? -18 : -16, now, 0.04);
        this.previewCompressor.knee.setTargetAtTime(14, now, 0.04);
        this.previewCompressor.ratio.setTargetAtTime(isLowTier ? 3.8 : 4.8, now, 0.04);
      } else {
        this.previewCompressor.threshold.setTargetAtTime(previewHighGain ? -10 : -3, now, 0.04);
        this.previewCompressor.knee.setTargetAtTime(10, now, 0.04);
        this.previewCompressor.ratio.setTargetAtTime(previewHighGain ? 2.6 : 1.5, now, 0.04);
      }
    }
    if (this.previewLimiter) {
      this.previewLimiter.threshold.setTargetAtTime(
        p.stabilizerEnabled || previewHighGain ? -1.8 : -1.0,
        now,
        0.03
      );
      this.previewLimiter.knee.setTargetAtTime(0, now, 0.02);
      this.previewLimiter.ratio.setTargetAtTime(
        p.stabilizerEnabled || previewHighGain ? 20 : 14,
        now,
        0.03
      );
    }
    if (this.previewOutputGain) {
      const vol = computePreviewOutputGain(p.musicVolumePercent);
      this.previewOutputGain.gain.setTargetAtTime(vol, now, 0.05);
    }
  }

  private applyGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const micVol = computeMicGain(this.settings.micVolumePercent);
    const effectiveDuck = this.settings.duckingEnabled ? this.duckFactor : 1.0;

    if (this.micGain) {
      const targetMic = this.micEnabled ? micVol : 0;
      this.micGain.gain.setTargetAtTime(targetMic, now, 0.03);
    }

    // Perceptual broadcast music gain up to 200% while compressor + limiter + soft-clipper keep voice crisp
    const baseMusicGain = computeMusicBroadcastGain(this.settings.musicVolumePercent) * effectiveDuck;
    if (this.musicBroadcastGain) {
      this.musicBroadcastGain.gain.setTargetAtTime(baseMusicGain, now, 0.08);
    }
    if (this.musicMonitorGain) {
      const monitorGain = computeMusicMonitorGain(this.settings.musicVolumePercent) * effectiveDuck;
      this.musicMonitorGain.gain.setTargetAtTime(monitorGain, now, 0.08);
    }
  }

  private startControlLoop(): void {
    if (this.controlLoopTimer) {
      clearInterval(this.controlLoopTimer);
      this.controlLoopTimer = null;
    }

    const intervalMs =
      this.qualityTier === 'low' ? 220 : this.qualityTier === 'balanced' ? 140 : 100;

    this.controlLoopTimer = setInterval(() => {
      if (!this.ctx || !this.micAnalyser || !this.timeDataBuf || !this.micEnabled) {
        if (this.duckFactor !== 1.0) {
          this.duckFactor = 1.0;
          this.applyGains();
        }
        return;
      }

      const needDuck = this.settings.duckingEnabled && this.isMusicPlaying;
      const needAdaptiveGate =
        this.settings.noiseReductionEnabled && this.qualityTier !== 'low';
      if (!needDuck && !needAdaptiveGate) {
        if (this.duckFactor !== 1.0) {
          this.duckFactor = 1.0;
          this.applyGains();
        }
        if (this.micNoiseGateGain && this.noiseGateFactor !== 1.0) {
          this.noiseGateFactor = 1.0;
          this.micNoiseGateGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.05);
        }
        return;
      }

      this.micAnalyser.getByteTimeDomainData(this.timeDataBuf);
      let sumSq = 0;
      for (let i = 0; i < this.timeDataBuf.length; i++) {
        const norm = (this.timeDataBuf[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / this.timeDataBuf.length);
      const nowMs = Date.now();

      if (rms > 0.022) {
        this.lastSpeechAt = nowMs;
      }
      // 280ms speech hold prevents choppy tail cutoffs on natural pauses
      const speechActive = rms > 0.022 || nowMs - this.lastSpeechAt < 280;

      if (needDuck) {
        const nextDuck = speechActive ? 0.42 : 1.0;
        if (Math.abs(nextDuck - this.duckFactor) > 0.04) {
          this.duckFactor = nextDuck;
          this.applyGains();
        }
      } else if (this.duckFactor !== 1.0) {
        this.duckFactor = 1.0;
        this.applyGains();
      }

      if (needAdaptiveGate && this.micNoiseGateGain) {
        // Gentle floor (0.35 instead of 0.0) keeps speech & room natural without abrupt gating
        const nextGate = speechActive ? 1.0 : 0.35;
        if (Math.abs(nextGate - this.noiseGateFactor) > 0.05) {
          this.noiseGateFactor = nextGate;
          this.micNoiseGateGain.gain.setTargetAtTime(
            nextGate,
            this.ctx.currentTime,
            speechActive ? 0.015 : 0.16
          );
        }
      }
    }, intervalMs);
  }

  public dispose(): void {
    if (this.controlLoopTimer) {
      clearInterval(this.controlLoopTimer);
      this.controlLoopTimer = null;
    }
    this.stopPreview(true);
    this.stopMusic();
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {}
      this.micSource = null;
    }
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {}
      this.ctx = null;
    }
    this.musicEl = null;
    this.musicSource = null;
    this.musicSubsonicCut = null;
    this.musicBassBooster = null;
    this.musicAntiMud = null;
    this.eqBass = null;
    this.eqMid = null;
    this.eqTreble = null;
    this.musicBroadcastGain = null;
    this.musicMonitorGain = null;
    this.micHighPass = null;
    this.micRoomCut = null;
    this.micPresence = null;
    this.micDeHiss = null;
    this.micNoiseGateGain = null;
    this.micGain = null;
    this.micAnalyser = null;
    this.masterBusGain = null;
    this.masterCompressor = null;
    this.masterLimiter = null;
    this.masterSoftClipper = null;
    this.monitorSoftClipper = null;
    this.mixedDestination = null;
    this.previewEl = null;
    this.previewMediaSource = null;
    this.previewBusGain = null;
    this.previewSubsonicCut = null;
    this.previewBassBooster = null;
    this.previewAntiMud = null;
    this.previewEqBass = null;
    this.previewEqMid = null;
    this.previewEqTreble = null;
    this.previewCompressor = null;
    this.previewLimiter = null;
    this.previewOutputGain = null;
    this.previewSoftClipper = null;
  }
}
