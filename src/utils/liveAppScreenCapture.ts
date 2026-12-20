import { domToCanvas } from 'modern-screenshot';

const FALLBACK_IMAGE_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90"><rect width="120" height="90" fill="#171717"/></svg>'
  );

export class LiveAppScreenCapturer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private outputStream: MediaStream | null = null;
  private running = false;
  private captureTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private mutationObserver: MutationObserver | null = null;
  private removeActivityListeners: (() => void) | null = null;
  private imageDataUrlCache = new Map<string, string>();
  private capturingFrame = false;
  private hasDrawnRealFrame = false;
  private dirty = true;
  private lastCaptureAt = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 360;
    this.canvas.height = 640;
    this.ctx = this.canvas.getContext('2d', { alpha: false, desynchronized: true });
  }

  public start(): MediaStream | null {
    if (typeof this.canvas.captureStream !== 'function') {
      return null;
    }
    this.stop();
    this.running = true;
    this.hasDrawnRealFrame = false;
    this.dirty = true;
    this.lastCaptureAt = 0;
    this.syncDimensions();
    this.seedImageCacheFromDom();
    this.drawInitialFrame();

    this.outputStream = this.canvas.captureStream(8);

    // Lightweight pulse pixel keeps MediaStreamTrack active without re-cloning DOM
    this.heartbeatTimer = setInterval(() => {
      if (!this.running || !this.ctx) return;
      this.ctx.fillStyle = 'rgba(16, 185, 129, 0.85)';
      this.ctx.fillRect(this.canvas.width - 7, 5, 2, 2);
    }, 250);

    this.attachActivityWatchers();
    this.scheduleCapture(20);

    // Low-frequency fallback sync for async/timer UI updates while saving mobile battery & CPU
    this.idleTimer = setInterval(() => {
      if (!this.running) return;
      if (this.dirty || performance.now() - this.lastCaptureAt >= 2200) {
        this.dirty = true;
        this.scheduleCapture(0);
      }
    }, 1100);

    return this.outputStream;
  }

  public stop(): void {
    this.running = false;
    if (this.captureTimer) {
      clearTimeout(this.captureTimer);
      this.captureTimer = null;
    }
    if (this.idleTimer) {
      clearInterval(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.mutationObserver) {
      try {
        this.mutationObserver.disconnect();
      } catch {}
      this.mutationObserver = null;
    }
    if (this.removeActivityListeners) {
      try {
        this.removeActivityListeners();
      } catch {}
      this.removeActivityListeners = null;
    }
    if (this.outputStream) {
      for (const track of this.outputStream.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      this.outputStream = null;
    }
  }

  private attachActivityWatchers(): void {
    const markDirty = () => {
      if (!this.running) return;
      this.dirty = true;
      this.scheduleCapture(160);
    };

    const events: Array<keyof WindowEventMap> = ['scroll', 'pointerup', 'click', 'input', 'resize'];
    for (const ev of events) {
      window.addEventListener(ev, markDirty, { passive: true, capture: true });
    }
    this.removeActivityListeners = () => {
      for (const ev of events) {
        window.removeEventListener(ev, markDirty, true);
      }
    };

    const rootEl = document.getElementById('root');
    if (rootEl && typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver((mutations) => {
        if (!this.running) return;
        for (const m of mutations) {
          const targetEl =
            m.target instanceof Element ? m.target : m.target.parentElement;
          if (
            targetEl &&
            (targetEl.closest('[data-live-modal-root]') || targetEl.closest('[data-live-pip-bar]'))
          ) {
            continue;
          }
          this.dirty = true;
          this.scheduleCapture(220);
          break;
        }
      });
      this.mutationObserver.observe(rootEl, {
        childList: true,
        subtree: true,
        attributes: false
      });
    }
  }

  private scheduleCapture(delayMs: number): void {
    if (!this.running || this.captureTimer) return;
    const sinceLast = performance.now() - this.lastCaptureAt;
    const minCooldown = 360;
    const effectiveDelay = Math.max(delayMs, Math.max(0, minCooldown - sinceLast));
    this.captureTimer = setTimeout(() => {
      this.captureTimer = null;
      void this.runScheduledCapture();
    }, effectiveDelay);
  }

  private async runScheduledCapture(): Promise<void> {
    if (!this.running || this.capturingFrame || !this.dirty) return;
    this.capturingFrame = true;
    this.dirty = false;
    try {
      await this.renderDomFrame();
      this.lastCaptureAt = performance.now();
    } catch {
      // Keep previous rendered frame if transient DOM mutation happens mid-capture
    } finally {
      this.capturingFrame = false;
      if (this.running && this.dirty) {
        this.scheduleCapture(360);
      }
    }
  }

  private syncDimensions(): { vw: number; vh: number; scale: number } {
    const vw = Math.max(320, Math.min(1280, window.innerWidth || 390));
    const vh = Math.max(420, Math.min(1280, window.innerHeight || 844));
    const maxDim = 520;
    const scale = Math.min(0.65, maxDim / Math.max(vw, vh));
    const targetW = Math.max(200, Math.round((vw * scale) / 2) * 2);
    const targetH = Math.max(280, Math.round((vh * scale) / 2) * 2);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    return { vw, vh, scale };
  }

  private drawInitialFrame(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private seedImageCacheFromDom(): void {
    try {
      const imgs = Array.from(document.querySelectorAll('img'));
      for (const imgEl of imgs) {
        const src = imgEl.currentSrc || imgEl.getAttribute('src') || '';
        if (!src || src.startsWith('data:') || this.imageDataUrlCache.has(src)) continue;
        if (imgEl.complete && imgEl.naturalWidth > 0) {
          try {
            const scratch = document.createElement('canvas');
            const maxW = 240;
            const scale = Math.min(1, maxW / imgEl.naturalWidth);
            scratch.width = Math.max(1, Math.round(imgEl.naturalWidth * scale));
            scratch.height = Math.max(1, Math.round(imgEl.naturalHeight * scale));
            const sctx = scratch.getContext('2d');
            if (sctx) {
              sctx.drawImage(imgEl, 0, 0, scratch.width, scratch.height);
              const dataUrl = scratch.toDataURL('image/jpeg', 0.6);
              if (this.imageDataUrlCache.size > 80) {
                this.imageDataUrlCache.clear();
              }
              this.imageDataUrlCache.set(src, dataUrl);
            }
          } catch {
            // Cache CORS-protected image as placeholder so it is not re-attempted every capture
            this.imageDataUrlCache.set(src, FALLBACK_IMAGE_PLACEHOLDER);
          }
        }
      }
    } catch {}
  }

  private async renderDomFrame(): Promise<void> {
    const { vw, vh, scale } = this.syncDimensions();
    const ctx = this.ctx;
    if (!ctx) return;

    const rootEl = document.getElementById('root');
    if (!rootEl) return;

    this.seedImageCacheFromDom();

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const scrollX = window.scrollX || window.pageXOffset || 0;

    const capturedCanvas = await domToCanvas(rootEl, {
      width: vw,
      height: vh,
      scale,
      backgroundColor: '#0a0a0a',
      font: false,
      timeout: 900,
      drawImageInterval: 10,
      style: {
        marginTop: `${-scrollY}px`,
        marginLeft: `${-scrollX}px`,
        overflow: 'hidden'
      },
      features: {
        copyScrollbar: false,
        restoreScrollPosition: false,
        fixSvgXmlDecode: true,
        removeAbnormalAttributes: true,
        removeControlCharacter: true
      },
      filter: (node) => {
        if (node instanceof Element) {
          if (
            node.hasAttribute('data-live-modal-root') ||
            node.hasAttribute('data-live-pip-bar') ||
            node.tagName === 'VIDEO' ||
            node.tagName === 'IFRAME'
          ) {
            return false;
          }
        }
        return true;
      },
      fetch: {
        requestInit: { cache: 'force-cache' },
        placeholderImage: FALLBACK_IMAGE_PLACEHOLDER
      },
      fetchFn: async (url: string) => {
        if (url.startsWith('data:')) return url;
        const cached = this.imageDataUrlCache.get(url);
        if (cached) return cached;

        if (url.startsWith('http://') || url.startsWith('https://')) {
          try {
            const parsed = new URL(url, window.location.href);
            if (parsed.origin !== window.location.origin) {
              return FALLBACK_IMAGE_PLACEHOLDER;
            }
          } catch {
            return FALLBACK_IMAGE_PLACEHOLDER;
          }
        }
        return false;
      }
    });

    if (!this.running || !this.ctx || !capturedCanvas || capturedCanvas.width === 0) return;

    try {
      this.ctx.fillStyle = '#0a0a0a';
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.drawImage(capturedCanvas, 0, 0, this.canvas.width, this.canvas.height);
      this.hasDrawnRealFrame = true;
    } catch {
      if (!this.hasDrawnRealFrame) {
        this.drawInitialFrame();
      }
    }
  }
}
