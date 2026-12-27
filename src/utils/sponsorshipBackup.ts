import {
  SponsorFarm,
  SponsorshipQuotaSummary,
  SponsorshipSettings
} from '../types/sponsorship';
import { getIdbValue, safeLocalStorageSetItem, setIdbValue } from './safeStorage';

export interface SponsorBackupRecord extends SponsorFarm {
  logoDataUrl?: string;
}

const SPONSORSHIPS_BACKUP_KEY = 'geckohub_sponsorships_backup_v1';
const SPONSORSHIP_SETTINGS_BACKUP_KEY = 'geckohub_sponsorship_settings_backup_v1';
const SPONSORSHIP_DELETED_IDS_KEY = 'geckohub_sponsorship_deleted_ids_v1';
const SPONSORSHIP_LOGOS_IDB_KEY = 'geckohub_sponsorship_logos_v1';

function isValidSponsorItem(s: any): s is SponsorFarm {
  return Boolean(
    s &&
      typeof s.id === 'string' &&
      s.id.trim() &&
      typeof s.farmName === 'string' &&
      s.farmName.trim() &&
      typeof s.logoUrl === 'string' &&
      s.logoUrl.trim()
  );
}

export function loadDeletedSponsorIds(): string[] {
  try {
    const raw = localStorage.getItem(SPONSORSHIP_DELETED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === 'string' && id.trim())
      : [];
  } catch {
    return [];
  }
}

export function saveDeletedSponsorIds(ids: string[]): void {
  try {
    const unique = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean))).slice(-200);
    safeLocalStorageSetItem(SPONSORSHIP_DELETED_IDS_KEY, JSON.stringify(unique));
  } catch {}
}

export function loadSponsorshipsBackup(): SponsorBackupRecord[] {
  try {
    const raw = localStorage.getItem(SPONSORSHIPS_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const deletedSet = new Set(loadDeletedSponsorIds());
    return parsed
      .filter((s) => isValidSponsorItem(s) && !deletedSet.has(s.id))
      .sort(
        (a, b) =>
          (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0) ||
          String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
      );
  } catch {
    return [];
  }
}

export function loadSponsorshipSettingsBackup(): SponsorshipSettings | null {
  try {
    const raw = localStorage.getItem(SPONSORSHIP_SETTINGS_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.instagramFollowers === 'number' && Number.isFinite(parsed.instagramFollowers)) {
      return {
        instagramFollowers: Math.max(0, Math.floor(parsed.instagramFollowers)),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString()
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSponsorshipSettingsBackup(settings?: SponsorshipSettings | null): void {
  if (!settings || typeof settings.instagramFollowers !== 'number') return;
  try {
    safeLocalStorageSetItem(
      SPONSORSHIP_SETTINGS_BACKUP_KEY,
      JSON.stringify({
        instagramFollowers: Math.max(0, Math.floor(settings.instagramFollowers)),
        updatedAt: settings.updatedAt || new Date().toISOString()
      })
    );
  } catch {}
}

async function loadLogosMapFromIdb(): Promise<Record<string, string>> {
  const map = await getIdbValue<Record<string, string>>(SPONSORSHIP_LOGOS_IDB_KEY);
  return map && typeof map === 'object' ? { ...map } : {};
}

async function saveLogosMapToIdb(map: Record<string, string>): Promise<void> {
  await setIdbValue(SPONSORSHIP_LOGOS_IDB_KEY, map);
}

export async function cacheSponsorLogoDataUrl(
  sponsorId: string,
  logoUrl: string | undefined,
  dataUrl: string
): Promise<void> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return;
  try {
    const map = await loadLogosMapFromIdb();
    if (sponsorId) map[`id:${sponsorId}`] = dataUrl;
    if (logoUrl) map[`url:${logoUrl}`] = dataUrl;
    await saveLogosMapToIdb(map);
  } catch {}
}

export async function getCachedSponsorLogoDataUrl(
  sponsorId: string,
  logoUrl?: string
): Promise<string | null> {
  try {
    const map = await loadLogosMapFromIdb();
    if (sponsorId && typeof map[`id:${sponsorId}`] === 'string') {
      return map[`id:${sponsorId}`];
    }
    if (logoUrl && typeof map[`url:${logoUrl}`] === 'string') {
      return map[`url:${logoUrl}`];
    }
    return null;
  } catch {
    return null;
  }
}

async function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

let isCachingLogos = false;

async function cacheMissingSponsorLogosInBackground(sponsors: SponsorFarm[]): Promise<void> {
  if (isCachingLogos || sponsors.length === 0) return;
  isCachingLogos = true;
  try {
    const map = await loadLogosMapFromIdb();
    let changed = false;

    for (const sponsor of sponsors) {
      if (!isValidSponsorItem(sponsor)) continue;
      if (sponsor.logoUrl.startsWith('data:image/')) {
        if (map[`id:${sponsor.id}`] !== sponsor.logoUrl) {
          map[`id:${sponsor.id}`] = sponsor.logoUrl;
          changed = true;
        }
        continue;
      }

      const existingByUrl = map[`url:${sponsor.logoUrl}`];
      const existingById = map[`id:${sponsor.id}`];
      if (existingByUrl) {
        if (existingById !== existingByUrl) {
          map[`id:${sponsor.id}`] = existingByUrl;
          changed = true;
        }
        continue;
      }

      try {
        const res = await fetch(sponsor.logoUrl, { cache: 'force-cache' });
        if (!res.ok) continue;
        const blob = await res.blob();
        if (!blob || blob.size === 0 || !blob.type.startsWith('image/')) continue;
        const dataUrl = await blobToDataUrl(blob);
        if (dataUrl && dataUrl.startsWith('data:image/')) {
          map[`id:${sponsor.id}`] = dataUrl;
          map[`url:${sponsor.logoUrl}`] = dataUrl;
          changed = true;
        }
      } catch {
        // ignore network errors during background logo cache
      }
    }

    if (changed) {
      await saveLogosMapToIdb(map);
    }
  } finally {
    isCachingLogos = false;
  }
}

export function syncSponsorshipBackupFromServer(
  sponsors: SponsorFarm[],
  settings?: SponsorshipSettings | null,
  options?: { isFullAdminList?: boolean; deletedIdsFromServer?: string[] }
): void {
  try {
    if (Array.isArray(options?.deletedIdsFromServer) && options.deletedIdsFromServer.length > 0) {
      saveDeletedSponsorIds([...loadDeletedSponsorIds(), ...options.deletedIdsFromServer]);
    }

    if (settings) {
      saveSponsorshipSettingsBackup(settings);
    }

    if (!Array.isArray(sponsors)) return;
    const deletedSet = new Set(loadDeletedSponsorIds());
    const validIncoming = sponsors.filter((s) => isValidSponsorItem(s));

    // If server explicitly holds an ID, remove it from local deleted set so newly restored/created items persist
    const incomingIds = new Set(validIncoming.map((s) => s.id));
    const cleanedDeleted = Array.from(deletedSet).filter((id) => !incomingIds.has(id));
    if (cleanedDeleted.length !== deletedSet.size) {
      saveDeletedSponsorIds(cleanedDeleted);
    }

    if (options?.isFullAdminList) {
      const sorted = [...validIncoming].sort(
        (a, b) => a.displayOrder - b.displayOrder || a.createdAt.localeCompare(b.createdAt)
      );
      safeLocalStorageSetItem(SPONSORSHIPS_BACKUP_KEY, JSON.stringify(sorted));
      void cacheMissingSponsorLogosInBackground(sorted);
      return;
    }

    if (validIncoming.length === 0) return;

    const current = loadSponsorshipsBackup();
    const map = new Map<string, SponsorBackupRecord>(current.map((s) => [s.id, s]));
    for (const s of validIncoming) {
      map.set(s.id, { ...map.get(s.id), ...s });
    }
    const merged = Array.from(map.values()).sort(
      (a, b) => a.displayOrder - b.displayOrder || a.createdAt.localeCompare(b.createdAt)
    );
    safeLocalStorageSetItem(SPONSORSHIPS_BACKUP_KEY, JSON.stringify(merged));
    void cacheMissingSponsorLogosInBackground(merged);
  } catch {}
}

export function markSponsorDeletedInBackup(sponsorId: string): void {
  if (!sponsorId) return;
  try {
    saveDeletedSponsorIds([...loadDeletedSponsorIds(), sponsorId]);
    const current = loadSponsorshipsBackup().filter((s) => s.id !== sponsorId);
    safeLocalStorageSetItem(SPONSORSHIPS_BACKUP_KEY, JSON.stringify(current));
    void (async () => {
      const map = await loadLogosMapFromIdb();
      if (`id:${sponsorId}` in map) {
        delete map[`id:${sponsorId}`];
        await saveLogosMapToIdb(map);
      }
    })();
  } catch {}
}

let activeRestorePromise: Promise<{
  ok: boolean;
  restoredCount: number;
  sponsors: SponsorFarm[];
  quota?: SponsorshipQuotaSummary;
}> | null = null;

export async function restoreMissingSponsorshipsToServer(adminToken?: string): Promise<{
  ok: boolean;
  restoredCount: number;
  sponsors: SponsorFarm[];
  quota?: SponsorshipQuotaSummary;
}> {
  if (!adminToken) {
    return { ok: true, restoredCount: 0, sponsors: [] };
  }
  if (activeRestorePromise) return activeRestorePromise;

  activeRestorePromise = (async () => {
    try {
      const localSponsors = loadSponsorshipsBackup();
      const localSettings = loadSponsorshipSettingsBackup();
      const deletedSponsorIds = loadDeletedSponsorIds();

      if (localSponsors.length === 0 && !localSettings && deletedSponsorIds.length === 0) {
        return { ok: true, restoredCount: 0, sponsors: [] };
      }

      const logosMap = await loadLogosMapFromIdb();
      const payloadSponsors: SponsorBackupRecord[] = localSponsors.map((s) => ({
        ...s,
        logoDataUrl:
          logosMap[`id:${s.id}`] ||
          logosMap[`url:${s.logoUrl}`] ||
          (s.logoUrl.startsWith('data:image/') ? s.logoUrl : undefined)
      }));

      const res = await fetch('/api/sponsorships/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        cache: 'no-store',
        body: JSON.stringify({
          sponsors: payloadSponsors,
          settings: localSettings,
          deletedSponsorIds
        })
      });
      if (!res.ok) {
        return { ok: false, restoredCount: 0, sponsors: [] };
      }
      const data = await res.json();
      if (!data.success) {
        return { ok: false, restoredCount: 0, sponsors: [] };
      }

      const serverDeletedIds = Array.isArray(data.deletedSponsorIds)
        ? (data.deletedSponsorIds as string[])
        : [];
      const activeSponsors = Array.isArray(data.sponsors) ? (data.sponsors as SponsorFarm[]) : [];
      const quota = data.quota as SponsorshipQuotaSummary | undefined;

      syncSponsorshipBackupFromServer(
        activeSponsors,
        quota
          ? {
              instagramFollowers: quota.instagramFollowers,
              updatedAt: new Date().toISOString()
            }
          : undefined,
        { deletedIdsFromServer: serverDeletedIds }
      );

      return {
        ok: true,
        restoredCount: Number(data.restoredCount || 0),
        sponsors: activeSponsors,
        quota
      };
    } catch {
      return { ok: false, restoredCount: 0, sponsors: [] };
    } finally {
      activeRestorePromise = null;
    }
  })();

  return activeRestorePromise;
}
