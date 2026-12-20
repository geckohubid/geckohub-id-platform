import { LivePerformanceTier } from '../types/live';

export interface DevicePerformanceProfile {
  initialTier: 'high' | 'balanced' | 'low';
  cpuCores: number;
  deviceMemoryGb: number;
  gpuRenderer: string;
  isLowEnd: boolean;
  saveData: boolean;
}

export interface PerformanceTelemetry {
  tier: LivePerformanceTier;
  measuredFps: number;
  avgRenderMs: number;
  cpuLimited: boolean;
}

export function detectDevicePerformanceProfile(): DevicePerformanceProfile {
  const cpuCores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;
  const deviceMemoryGb =
    typeof navigator !== 'undefined' && typeof (navigator as any).deviceMemory === 'number'
      ? Number((navigator as any).deviceMemory)
      : 4;

  const conn = typeof navigator !== 'undefined' ? (navigator as any).connection : null;
  const saveData = Boolean(conn?.saveData);
  const effectiveType = typeof conn?.effectiveType === 'string' ? conn.effectiveType : '';

  let gpuRenderer = '';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl) {
      const dbg = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        gpuRenderer = String(
          (gl as WebGLRenderingContext).getParameter(dbg.UNMASKED_RENDERER_WEBGL) || ''
        );
      }
    }
  } catch {
    gpuRenderer = '';
  }

  const lowerGpu = gpuRenderer.toLowerCase();
  const isWeakGpu =
    lowerGpu.includes('swiftshader') ||
    lowerGpu.includes('llvmpipe') ||
    lowerGpu.includes('mali-4') ||
    lowerGpu.includes('mali-t7') ||
    lowerGpu.includes('adreno (tm) 3') ||
    lowerGpu.includes('adreno (tm) 4') ||
    lowerGpu.includes('powervr sgx');

  const isLowEnd =
    saveData ||
    effectiveType === '2g' ||
    effectiveType === 'slow-2g' ||
    deviceMemoryGb <= 2 ||
    cpuCores <= 2 ||
    isWeakGpu ||
    (cpuCores <= 4 && deviceMemoryGb <= 3);

  const isHighEnd = !isLowEnd && cpuCores >= 8 && deviceMemoryGb >= 6 && !effectiveType.includes('3g');

  return {
    initialTier: isLowEnd ? 'low' : isHighEnd ? 'high' : 'balanced',
    cpuCores,
    deviceMemoryGb,
    gpuRenderer,
    isLowEnd,
    saveData
  };
}

export class LivePerformanceMonitor {
  private tier: LivePerformanceTier;
  private renderTimes: number[] = [];
  private frameTimestamps: number[] = [];
  private slowWindowCount = 0;
  private lastEvaluationAt = 0;
  private onTierDowngrade?: (nextTier: LivePerformanceTier, reason: 'fps' | 'cpu' | 'memory') => void;
  private onTelemetry?: (stats: PerformanceTelemetry) => void;

  constructor(
    initialTier: 'high' | 'balanced' | 'low',
    callbacks?: {
      onTierDowngrade?: (nextTier: LivePerformanceTier, reason: 'fps' | 'cpu' | 'memory') => void;
      onTelemetry?: (stats: PerformanceTelemetry) => void;
    }
  ) {
    this.tier = initialTier;
    this.onTierDowngrade = callbacks?.onTierDowngrade;
    this.onTelemetry = callbacks?.onTelemetry;
  }

  public getTier(): LivePerformanceTier {
    return this.tier;
  }

  public setTier(next: LivePerformanceTier): void {
    this.tier = next;
    this.slowWindowCount = 0;
    this.renderTimes = [];
    this.frameTimestamps = [];
  }

  public recordFrame(renderMs: number): void {
    const now = performance.now();
    this.renderTimes.push(renderMs);
    if (this.renderTimes.length > 36) this.renderTimes.shift();

    this.frameTimestamps.push(now);
    while (this.frameTimestamps.length > 2 && now - this.frameTimestamps[0] > 2000) {
      this.frameTimestamps.shift();
    }

    if (now - this.lastEvaluationAt >= 1500) {
      this.lastEvaluationAt = now;
      this.evaluate(false);
    }
  }

  public async checkWebRtcCpuPressure(peers: Iterable<RTCPeerConnection>): Promise<void> {
    let cpuLimited = false;
    for (const pc of peers) {
      if (pc.connectionState !== 'connected' && pc.iceConnectionState !== 'connected') continue;
      try {
        const stats = await pc.getStats();
        stats.forEach((report) => {
          if (
            report.type === 'outbound-rtp' &&
            report.kind === 'video' &&
            (report as any).qualityLimitationReason === 'cpu'
          ) {
            cpuLimited = true;
          }
        });
      } catch {
        // Ignore transient stats read error
      }
      if (cpuLimited) break;
    }

    if (cpuLimited) {
      this.evaluate(true);
    }
  }

  private evaluate(rtcCpuLimited: boolean): void {
    const avgRenderMs =
      this.renderTimes.length > 0
        ? this.renderTimes.reduce((a, b) => a + b, 0) / this.renderTimes.length
        : 0;

    let measuredFps = 0;
    if (this.frameTimestamps.length >= 2) {
      const spanSec =
        (this.frameTimestamps[this.frameTimestamps.length - 1] - this.frameTimestamps[0]) / 1000;
      if (spanSec > 0.25) {
        measuredFps = Math.round((this.frameTimestamps.length - 1) / spanSec);
      }
    }

    let memoryOverload = false;
    const perfMem = (performance as any)?.memory;
    if (perfMem && perfMem.jsHeapSizeLimit > 0) {
      const ratio = perfMem.usedJSHeapSize / perfMem.jsHeapSizeLimit;
      if (ratio > 0.86) memoryOverload = true;
    }

    this.onTelemetry?.({
      tier: this.tier,
      measuredFps,
      avgRenderMs: Math.round(avgRenderMs * 10) / 10,
      cpuLimited: rtcCpuLimited
    });

    if (this.tier === 'filter_paused') return;

    const minFpsForTier = this.tier === 'high' ? 16 : this.tier === 'balanced' ? 12 : 8;
    const maxRenderForTier = this.tier === 'high' ? 28 : this.tier === 'balanced' ? 38 : 52;

    const isStruggling =
      rtcCpuLimited ||
      memoryOverload ||
      (this.frameTimestamps.length >= 6 && measuredFps > 0 && measuredFps < minFpsForTier) ||
      (this.renderTimes.length >= 10 && avgRenderMs > maxRenderForTier);

    if (isStruggling) {
      this.slowWindowCount += 1;
    } else {
      this.slowWindowCount = Math.max(0, this.slowWindowCount - 1);
    }

    if (this.slowWindowCount >= 2) {
      this.slowWindowCount = 0;
      const reason: 'fps' | 'cpu' | 'memory' = rtcCpuLimited
        ? 'cpu'
        : memoryOverload
        ? 'memory'
        : 'fps';

      const nextTier: LivePerformanceTier =
        this.tier === 'high'
          ? 'balanced'
          : this.tier === 'balanced'
          ? 'low'
          : 'filter_paused';
      this.tier = nextTier;
      this.onTierDowngrade?.(nextTier, reason);
    }
  }
}
