import { LiveFaceFilterId, LivePerformanceTier } from '../types/live';

export interface LiveFaceFilterPreset {
  id: LiveFaceFilterId;
  labelId: string;
  labelEn: string;
  badgeColor: string;
}

export const LIVE_FACE_FILTER_PRESETS: LiveFaceFilterPreset[] = [
  {
    id: 'none',
    labelId: 'Normal',
    labelEn: 'Normal',
    badgeColor: '#737373'
  },
  {
    id: 'soft_glow',
    labelId: 'Halus & Cerah',
    labelEn: 'Soft Glow',
    badgeColor: '#f472b6'
  },
  {
    id: 'warm_golden',
    labelId: 'Golden Studio',
    labelEn: 'Golden Studio',
    badgeColor: '#f59e0b'
  },
  {
    id: 'cool_crisp',
    labelId: 'Crisp Natural',
    labelEn: 'Crisp Natural',
    badgeColor: '#38bdf8'
  }
];

export class LiveFaceFilterProcessor {
  private sourceVideo: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private outputStream: MediaStream | null = null;
  private activeFilter: LiveFaceFilterId = 'none';
  private tier: LivePerformanceTier = 'balanced';
  private running = false;
  private loopTimer: ReturnType<typeof setTimeout> | null = null;
  private onFrameRendered?: (renderMs: number) => void;
  private supportsCanvasFilter = false;

  constructor(options?: {
    initialFilter?: LiveFaceFilterId;
    initialTier?: LivePerformanceTier;
    onFrameRendered?: (renderMs: number) => void;
  }) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 640;
    this.canvas.height = 480;
    this.ctx = this.canvas.getContext('2d', { alpha: false, desynchronized: true });
    this.supportsCanvasFilter = Boolean(this.ctx && 'filter' in this.ctx);
    this.activeFilter = options?.initialFilter ?? 'none';
    this.tier = options?.initialTier ?? 'balanced';
    this.onFrameRendered = options?.onFrameRendered;
  }

  public setFilter(filterId: LiveFaceFilterId): void {
    this.activeFilter = filterId;
  }

  public getFilter(): LiveFaceFilterId {
    return this.activeFilter;
  }

  public setTier(tier: LivePerformanceTier): void {
    this.tier = tier;
  }

  public async start(rawSourceStream: MediaStream): Promise<MediaStreamTrack | null> {
    const rawVideoTrack = rawSourceStream.getVideoTracks()[0];
    if (!rawVideoTrack) return null;

    this.stopLoopOnly();

    if (!this.sourceVideo) {
      this.sourceVideo = document.createElement('video');
      this.sourceVideo.muted = true;
      this.sourceVideo.playsInline = true;
      this.sourceVideo.autoplay = true;
    }

    const videoOnlyStream = new MediaStream([rawVideoTrack]);
    this.sourceVideo.srcObject = videoOnlyStream;

    await new Promise<void>((resolve) => {
      const vid = this.sourceVideo!;
      const done = () => {
        vid.onloadedmetadata = null;
        resolve();
      };
      if (vid.readyState >= 2 && vid.videoWidth > 0) {
        done();
        return;
      }
      vid.onloadedmetadata = done;
      void vid.play().catch(() => {});
      setTimeout(done, 1000);
    });

    try {
      await this.sourceVideo.play();
    } catch {}

    this.syncCanvasDimensions();
    this.running = true;

    const targetFps = this.getTargetFps();
    if (!this.outputStream && typeof this.canvas.captureStream === 'function') {
      this.outputStream = this.canvas.captureStream(targetFps);
    }

    this.renderSingleFrame();
    this.scheduleNextFrame();

    return this.outputStream?.getVideoTracks()[0] ?? null;
  }

  public stop(): void {
    this.running = false;
    this.stopLoopOnly();
    if (this.outputStream) {
      for (const track of this.outputStream.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      this.outputStream = null;
    }
    if (this.sourceVideo) {
      try {
        this.sourceVideo.pause();
      } catch {}
      this.sourceVideo.srcObject = null;
    }
  }

  private stopLoopOnly(): void {
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private getTargetFps(): number {
    if (this.tier === 'high') return 20;
    if (this.tier === 'balanced') return 15;
    return 12;
  }

  private getMaxDimension(): number {
    if (this.tier === 'high') return 720;
    if (this.tier === 'balanced') return 540;
    return 384;
  }

  private syncCanvasDimensions(): void {
    const vid = this.sourceVideo;
    const vw = vid?.videoWidth || 640;
    const vh = vid?.videoHeight || 480;
    const maxDim = this.getMaxDimension();
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    const targetW = Math.max(240, Math.round((vw * scale) / 2) * 2);
    const targetH = Math.max(180, Math.round((vh * scale) / 2) * 2);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  private scheduleNextFrame(): void {
    if (!this.running) return;
    const intervalMs = Math.round(1000 / this.getTargetFps());
    this.loopTimer = setTimeout(() => {
      if (!this.running) return;
      this.renderSingleFrame();
      this.scheduleNextFrame();
    }, intervalMs);
  }

  private renderSingleFrame(): void {
    const ctx = this.ctx;
    const vid = this.sourceVideo;
    if (!ctx || !vid || vid.readyState < 2) return;

    const t0 = performance.now();
    this.syncCanvasDimensions();
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.save();

    if (this.supportsCanvasFilter && this.tier !== 'filter_paused') {
      if (this.activeFilter === 'soft_glow') {
        ctx.filter =
          this.tier === 'low'
            ? 'brightness(1.07) saturate(1.08)'
            : 'brightness(1.08) contrast(0.97) saturate(1.1)';
      } else if (this.activeFilter === 'warm_golden') {
        ctx.filter = 'brightness(1.06) sepia(0.16) saturate(1.18) contrast(1.03)';
      } else if (this.activeFilter === 'cool_crisp') {
        ctx.filter = 'brightness(1.04) contrast(1.08) saturate(1.06)';
      } else {
        ctx.filter = 'none';
      }
    }

    ctx.drawImage(vid, 0, 0, w, h);
    ctx.restore();

    if (this.tier !== 'filter_paused') {
      this.applyOverlayPass(ctx, w, h);
    }

    const renderMs = performance.now() - t0;
    this.onFrameRendered?.(renderMs);
  }

  private applyOverlayPass(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.activeFilter === 'none') return;

    if (this.activeFilter === 'soft_glow') {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 228, 240, 0.08)';
      ctx.fillRect(0, 0, w, h);
      if (this.tier === 'high') {
        const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.72);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
        grad.addColorStop(1, 'rgba(18, 8, 18, 0.22)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      return;
    }

    if (this.activeFilter === 'warm_golden') {
      ctx.save();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.09)';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }

    if (this.activeFilter === 'cool_crisp') {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
}
