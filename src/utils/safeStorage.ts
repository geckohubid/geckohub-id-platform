import { GeckoItem } from '../types/gecko';

const IDB_NAME = 'geckohub_storage_v1';
const IDB_STORE = 'kv';
const ITEMS_KEY = 'geckohub_items_v1';

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

/**
 * Menghapus cache sementara/duplikat dari localStorage jika mendekati batas kuota.
 */
export function pruneDisposableLocalStorage(excludeKey?: string): void {
  try {
    const disposableKeys = [
      'geckohub_forum_post_images_cache_v1',
      'geckohub_forum_posts_cache_v1'
    ];
    for (const k of disposableKeys) {
      if (k !== excludeKey) {
        localStorage.removeItem(k);
      }
    }

    // Hapus duplikat cache media profil bila geckohub_master_photos sudah ada, atau komentar lama
    const keysToCheck: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) keysToCheck.push(k);
    }

    for (const k of keysToCheck) {
      if (k === excludeKey) continue;
      if (k.startsWith('geckohub_rekber_comments_')) {
        const val = localStorage.getItem(k);
        if (val && val.length > 100_000) {
          localStorage.removeItem(k);
        }
      } else if (k.startsWith('geckohub_profile_media_')) {
        const val = localStorage.getItem(k);
        if (val && val.length > 250_000) {
          localStorage.removeItem(k);
        }
      }
    }
  } catch {
    // ignore storage access issues
  }
}

export function safeLocalStorageSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    if (!isQuotaError(err)) {
      return false;
    }
    pruneDisposableLocalStorage(key);
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function setIdbValue<T>(key: string, value: T): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

export async function getIdbValue<T>(key: string): Promise<T | null> {
  const db = await openIdb();
  if (!db) return null;
  try {
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const val = req.result;
        resolve(val !== undefined ? (val as T) : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

export async function saveGeckosToIdb(geckos: GeckoItem[]): Promise<void> {
  await setIdbValue(ITEMS_KEY, geckos);
}

export async function loadGeckosFromIdb(): Promise<GeckoItem[] | null> {
  const val = await getIdbValue<GeckoItem[]>(ITEMS_KEY);
  return Array.isArray(val) ? val : null;
}

/**
 * Menyusutkan payload geckos untuk cermin localStorage tanpa mengubah state di memori atau IndexedDB:
 * 1. Menghapus duplikat base64 seller.avatar & seller.coverImage di setiap item (sudah direstore dari profil breeder).
 * 2. Jika masih melebihi kuota, memangkas secondaryImages bertipe data:image agar tetap muat di localStorage.
 */
export function compactGeckosForLocalStorage(
  geckos: GeckoItem[],
  stripSecondaryDataUrls = false,
  stripPrimaryDataUrls = false
): GeckoItem[] {
  return geckos.map((g) => {
    const cleanSeller = { ...g.seller };
    if (cleanSeller.avatar && cleanSeller.avatar.startsWith('data:image/')) {
      delete cleanSeller.avatar;
    }
    if (cleanSeller.coverImage && cleanSeller.coverImage.startsWith('data:image/')) {
      delete cleanSeller.coverImage;
    }

    let nextImage = g.image;
    if (stripPrimaryDataUrls && typeof nextImage === 'string' && nextImage.startsWith('data:image/') && nextImage.length > 60_000) {
      nextImage = '';
    }

    let nextSecondary = g.secondaryImages;
    if (stripSecondaryDataUrls && Array.isArray(nextSecondary)) {
      nextSecondary = nextSecondary.filter(
        (img) => !(typeof img === 'string' && img.startsWith('data:image/'))
      );
    }

    return {
      ...g,
      image: nextImage,
      ...(nextSecondary !== undefined ? { secondaryImages: nextSecondary } : {}),
      seller: cleanSeller
    };
  });
}

let persistGeckosTimer: ReturnType<typeof setTimeout> | null = null;
let lastPersistedGeckosRef: GeckoItem[] | null = null;

export function persistGeckosSafely(geckos: GeckoItem[]): void {
  lastPersistedGeckosRef = geckos;
  if (persistGeckosTimer) clearTimeout(persistGeckosTimer);
  persistGeckosTimer = setTimeout(() => {
    persistGeckosTimer = null;
    const target = lastPersistedGeckosRef;
    if (!target) return;

    // Simpan versi penuh ke IndexedDB (kapasitas besar, bebas kuota 5MB localStorage)
    void saveGeckosToIdb(target);

    const writeLocal = () => {
      // Simpan versi ramping ke localStorage agar tidak pernah memicu QuotaExceededError
      const tier1 = JSON.stringify(compactGeckosForLocalStorage(target, false, false));
      if (safeLocalStorageSetItem(ITEMS_KEY, tier1)) return;

      const tier2 = JSON.stringify(compactGeckosForLocalStorage(target, true, false));
      if (safeLocalStorageSetItem(ITEMS_KEY, tier2)) return;

      const tier3 = JSON.stringify(compactGeckosForLocalStorage(target, true, true));
      safeLocalStorageSetItem(ITEMS_KEY, tier3);
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(
        writeLocal,
        { timeout: 1000 }
      );
    } else {
      writeLocal();
    }
  }, 350);
}
