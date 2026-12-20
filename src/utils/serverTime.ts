import { useEffect, useState } from 'react';

const OFFSET_STORAGE_KEY = 'geckohub_server_offset_ms';

let serverOffsetMs = (() => {
  try {
    const saved = sessionStorage.getItem(OFFSET_STORAGE_KEY);
    if (saved !== null) {
      const parsed = Number(saved);
      if (Number.isFinite(parsed)) return parsed;
    }
  } catch {
    // ignore storage access issues
  }
  return 0;
})();

let lastSyncedAtMs = 0;
let inFlightSync: Promise<number> | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export function getServerOffsetMs(): number {
  return serverOffsetMs;
}

export function getServerNowMs(): number {
  return Date.now() + serverOffsetMs;
}

export function subscribeServerTime(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function syncServerTime(force = false): Promise<number> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return serverOffsetMs;
  }
  const nowClient = Date.now();
  if (!force && lastSyncedAtMs > 0 && nowClient - lastSyncedAtMs < 5000) {
    return serverOffsetMs;
  }
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    try {
      const t0 = Date.now();
      const res = await fetch(`/api/server-time?t=${t0}`, { cache: 'no-store' });
      const t1 = Date.now();
      if (!res.ok) return serverOffsetMs;
      const data = await res.json();
      const serverTimeMs =
        typeof data?.serverTimeMs === 'number'
          ? data.serverTimeMs
          : typeof data?.serverTime === 'string'
          ? Date.parse(data.serverTime)
          : NaN;
      if (!Number.isFinite(serverTimeMs)) return serverOffsetMs;

      const rtt = Math.max(0, t1 - t0);
      const clientMidpoint = t0 + rtt / 2;
      const nextOffset = Math.round(serverTimeMs - clientMidpoint);

      // Ignore noisy samples if latency was extreme after initial sync
      if (lastSyncedAtMs === 0 || rtt < 4000) {
        const prevOffset = serverOffsetMs;
        serverOffsetMs = nextOffset;
        lastSyncedAtMs = t1;
        try {
          sessionStorage.setItem(OFFSET_STORAGE_KEY, String(nextOffset));
        } catch {
          // ignore
        }
        if (Math.abs(nextOffset - prevOffset) >= 250 || prevOffset === 0) {
          notifyListeners();
        }
      }
      return serverOffsetMs;
    } catch {
      return serverOffsetMs;
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}

// Single shared 1-second ticker so N auction cards share 1 timer instead of N timers
const sharedTickListeners = new Set<() => void>();
let sharedTickTimer: ReturnType<typeof setInterval> | null = null;

function ensureSharedTickStarted(): void {
  if (sharedTickTimer !== null || typeof window === 'undefined') return;
  sharedTickTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    sharedTickListeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore listener errors
      }
    });
  }, 1000);
}

function stopSharedTickIfIdle(): void {
  if (sharedTickListeners.size === 0 && sharedTickTimer !== null) {
    clearInterval(sharedTickTimer);
    sharedTickTimer = null;
  }
}

export function useServerNow(intervalMs = 1000, enabled = true): number {
  const [serverNowMs, setServerNowMs] = useState<number>(() => getServerNowMs());

  useEffect(() => {
    if (!enabled) return;

    const updateNow = () => {
      setServerNowMs(getServerNowMs());
    };

    updateNow();
    const unsub = subscribeServerTime(updateNow);

    let timer: ReturnType<typeof setInterval> | null = null;
    let usingSharedTick = false;

    if (intervalMs <= 1000) {
      usingSharedTick = true;
      sharedTickListeners.add(updateNow);
      ensureSharedTickStarted();
    } else {
      timer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        updateNow();
      }, intervalMs);
    }

    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        updateNow();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      unsub();
      if (usingSharedTick) {
        sharedTickListeners.delete(updateNow);
        stopSharedTickIfIdle();
      }
      if (timer !== null) {
        clearInterval(timer);
      }
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [intervalMs, enabled]);

  return serverNowMs;
}
