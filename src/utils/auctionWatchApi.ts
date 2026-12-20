import { SellerInfo, GeckoItem } from '../types/gecko';
import { UserAccount } from '../types/user';
import {
  AuctionUserNotification,
  AuctionWatchPreferences,
  ServerAuctionSnapshot
} from '../types/auctionWatch';
import { resolveUserId } from './transactionMonitoring';
import { isAuctionListingEnded } from './auctionUtils';

const GUEST_WATCH_ID_KEY = 'geckohub_guest_watch_id_v1';

export function getDefaultAuctionWatchPreferences(userId: string): AuctionWatchPreferences {
  return {
    userId,
    notifyNewBid: true,
    notifyLastHour: true,
    notifyAuctionEnded: true,
    bidFrequency: 'summary',
    updatedAt: new Date().toISOString()
  };
}

export function getWatchUserId(
  currentBreeder: SellerInfo | null | undefined,
  users: UserAccount[]
): string {
  if (currentBreeder) {
    const resolved = resolveUserId(
      undefined,
      [currentBreeder.uniqueCode, currentBreeder.farmName, currentBreeder.name, currentBreeder.phone],
      users
    );
    if (resolved) {
      return resolved;
    }
    if (currentBreeder.uniqueCode) {
      return `code:${currentBreeder.uniqueCode.trim().toLowerCase()}`;
    }
    if (currentBreeder.farmName) {
      return `farm:${currentBreeder.farmName.trim().toLowerCase()}`;
    }
  }
  try {
    let guestId = localStorage.getItem(GUEST_WATCH_ID_KEY);
    if (!guestId) {
      guestId = `guest:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(GUEST_WATCH_ID_KEY, guestId);
    }
    return guestId;
  } catch {
    return 'guest:default';
  }
}

export function loadCachedPreferences(userId: string): AuctionWatchPreferences {
  try {
    const raw = localStorage.getItem(`geckohub_aw_prefs_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        userId,
        notifyNewBid: typeof parsed.notifyNewBid === 'boolean' ? parsed.notifyNewBid : true,
        notifyLastHour: typeof parsed.notifyLastHour === 'boolean' ? parsed.notifyLastHour : true,
        notifyAuctionEnded:
          typeof parsed.notifyAuctionEnded === 'boolean' ? parsed.notifyAuctionEnded : true,
        bidFrequency: parsed.bidFrequency === 'instant' ? 'instant' : 'summary',
        updatedAt: parsed.updatedAt || new Date().toISOString()
      };
    }
  } catch {}
  return getDefaultAuctionWatchPreferences(userId);
}

export function saveCachedPreferences(prefs: AuctionWatchPreferences): void {
  try {
    localStorage.setItem(`geckohub_aw_prefs_${prefs.userId}`, JSON.stringify(prefs));
  } catch {}
}

export function loadCachedWatchedIds(userId: string): string[] {
  try {
    const raw = localStorage.getItem(`geckohub_aw_watches_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((id) => String(id));
      }
    }
  } catch {}
  return [];
}

export function saveCachedWatchedIds(userId: string, ids: string[]): void {
  try {
    localStorage.setItem(`geckohub_aw_watches_${userId}`, JSON.stringify(ids));
  } catch {}
}

export async function fetchAuctionWatchPreferences(userId: string): Promise<{
  preferences: AuctionWatchPreferences;
  pushSubscribedCount: number;
}> {
  const fallback = loadCachedPreferences(userId);
  try {
    const res = await fetch(
      `/api/auction-watch/preferences?userId=${encodeURIComponent(userId)}`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    if (res.ok && data?.success && data.preferences) {
      saveCachedPreferences(data.preferences);
      return {
        preferences: data.preferences,
        pushSubscribedCount: Number(data.pushSubscribedCount || 0)
      };
    }
  } catch {}
  return { preferences: fallback, pushSubscribedCount: 0 };
}

export async function saveAuctionWatchPreferences(
  prefs: AuctionWatchPreferences
): Promise<{ success: boolean; preferences: AuctionWatchPreferences }> {
  saveCachedPreferences(prefs);
  try {
    const res = await fetch('/api/auction-watch/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prefs)
    });
    const data = await res.json();
    if (res.ok && data?.success && data.preferences) {
      saveCachedPreferences(data.preferences);
      return { success: true, preferences: data.preferences };
    }
  } catch {}
  return { success: false, preferences: prefs };
}

export async function fetchWatchedAuctionIds(userId: string): Promise<string[]> {
  const fallback = loadCachedWatchedIds(userId);
  try {
    const res = await fetch(
      `/api/auction-watch/watches?userId=${encodeURIComponent(userId)}`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    if (res.ok && data?.success && Array.isArray(data.watchedGeckoIds)) {
      const ids = data.watchedGeckoIds.map((id: unknown) => String(id));
      saveCachedWatchedIds(userId, ids);
      return ids;
    }
  } catch {}
  return fallback;
}

export async function toggleWatchAuctionOnServer(params: {
  userId: string;
  gecko: GeckoItem;
  isActive?: boolean;
  nowMs: number;
}): Promise<{ success: boolean; isWatched: boolean }> {
  const { userId, gecko, isActive, nowMs } = params;
  const ended = isAuctionListingEnded(gecko, nowMs);
  const currentBid = gecko.auctionDetails?.currentBid || gecko.price;
  const bidCount = gecko.auctionDetails?.bids?.length || 0;
  const endTime = gecko.auctionDetails?.endTime || nowMs;

  try {
    const res = await fetch('/api/auction-watch/watches/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        geckoId: gecko.id,
        auctionTitle: gecko.name,
        sellerName: gecko.seller?.farmName || gecko.seller?.name,
        endTime,
        currentBid,
        bidCount,
        status: ended ? 'ended' : 'active',
        isActive
      })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      return { success: true, isWatched: Boolean(data.isWatched) };
    }
  } catch {}
  return {
    success: false,
    isWatched: typeof isActive === 'boolean' ? isActive : true
  };
}

export async function syncAuctionSnapshotsToServer(
  geckos: GeckoItem[],
  nowMs: number
): Promise<void> {
  const snapshots: ServerAuctionSnapshot[] = geckos
    .filter((g) => g.type === 'auction' && g.auctionDetails)
    .map((g) => ({
      geckoId: g.id,
      title: g.name,
      endTime: g.auctionDetails!.endTime,
      currentBid: g.auctionDetails!.currentBid || g.price,
      bidCount: g.auctionDetails!.bids?.length || 0,
      status: isAuctionListingEnded(g, nowMs) ? 'ended' : 'active',
      updatedAtMs: nowMs
    }));
  if (snapshots.length === 0) return;

  try {
    await fetch('/api/auction-watch/snapshots/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snapshots })
    });
  } catch {}
}

export async function reportAuctionBidEvent(params: {
  geckoId: string;
  title: string;
  amount: number;
  bidCount: number;
  endTime: number;
  status: 'active' | 'ended';
}): Promise<void> {
  try {
    await fetch('/api/auction-watch/auctions/bid-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
  } catch {}
}

export async function fetchAuctionWatchNotifications(
  userId: string
): Promise<AuctionUserNotification[]> {
  try {
    const res = await fetch(
      `/api/auction-watch/notifications?userId=${encodeURIComponent(userId)}`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    if (res.ok && data?.success && Array.isArray(data.notifications)) {
      return data.notifications;
    }
  } catch {}
  return [];
}

export async function ackAuctionWatchNotifications(
  userId: string,
  notificationIds: string[]
): Promise<void> {
  if (!userId || notificationIds.length === 0) return;
  try {
    await fetch('/api/auction-watch/notifications/ack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, notificationIds })
    });
  } catch {}
}

export async function markAuctionWatchNotificationsRead(userId: string): Promise<void> {
  if (!userId) return;
  try {
    await fetch('/api/auction-watch/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });
  } catch {}
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export type BrowserPushCapability =
  | 'unsupported'
  | 'denied'
  | 'default'
  | 'granted';

export function getBrowserPushPermissionState(): BrowserPushCapability {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return 'unsupported';
  }
  return Notification.permission as BrowserPushCapability;
}

export async function checkCurrentWebPushSubscribed(): Promise<boolean> {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function enableWebPushForAuctionWatch(userId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return {
      success: false,
      error: 'Browser ini belum mendukung Web Push Notification.'
    };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return {
        success: false,
        error:
          permission === 'denied'
            ? 'Izin notifikasi diblokir browser. Aktifkan izin notifikasi pada pengaturan situs browser Anda.'
            : 'Izin notifikasi belum disetujui.'
      };
    }

    const keyRes = await fetch('/api/auction-watch/vapid-public-key', { cache: 'no-store' });
    const keyData = await keyRes.json();
    if (!keyRes.ok || !keyData?.publicKey) {
      return {
        success: false,
        error: 'Gagal mengambil kunci konfigurasi Push Server.'
      };
    }

    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey)
      });
    }

    const subJson = subscription.toJSON();
    const saveRes = await fetch('/api/auction-watch/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        subscription: {
          endpoint: subJson.endpoint,
          keys: subJson.keys
        }
      })
    });
    const saveData = await saveRes.json();
    if (!saveRes.ok || !saveData?.success) {
      return {
        success: false,
        error: saveData?.error || 'Gagal mendaftarkan perangkat ke layanan notifikasi.'
      };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error:
        err?.message ||
        'Gagal mengaktifkan Web Push pada browser/lingkungan saat ini. Notifikasi dalam aplikasi tetap aktif.'
    };
  }
}

export async function disableWebPushForAuctionWatch(userId: string): Promise<void> {
  try {
    let endpoint = '';
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        endpoint = sub.endpoint;
        await sub.unsubscribe();
      }
    }
    await fetch('/api/auction-watch/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, endpoint })
    });
  } catch {}
}
