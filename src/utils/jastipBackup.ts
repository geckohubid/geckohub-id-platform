import { JastipComplaint, JastipOrder, JastipProvider } from '../types/jastip';
import { getIdbValue, setIdbValue } from './safeStorage';

export type JastipProviderBackupRecord = JastipProvider;

function stripJastipSecrets(raw: any): JastipProviderBackupRecord {
  const { passwordSalt: _ps, passwordHash: _ph, ...clean } = raw || {};
  return clean as JastipProviderBackupRecord;
}

const JASTIP_PROVIDERS_BACKUP_KEY = 'geckohub_jastip_providers_backup_v1';
const JASTIP_ORDERS_BACKUP_KEY = 'geckohub_jastip_orders_backup_v1';
const JASTIP_COMPLAINTS_BACKUP_KEY = 'geckohub_jastip_complaints_backup_v1';
const JASTIP_DELETED_IDS_KEY = 'geckohub_jastip_deleted_provider_ids_v1';

let cachedProviders: JastipProviderBackupRecord[] | null = null;
let cachedOrders: JastipOrder[] | null = null;
let cachedDeletedIds: string[] | null = null;

function isValidProviderBackupItem(p: any): p is JastipProviderBackupRecord {
  return Boolean(
    p &&
      typeof p.id === 'string' &&
      p.id.trim() &&
      typeof p.username === 'string' &&
      p.username.trim() &&
      typeof p.serviceName === 'string' &&
      p.serviceName.trim()
  );
}

function compactOrderForLocalStorage(order: JastipOrder): JastipOrder {
  const stripBigDataUrl = (val?: string) =>
    typeof val === 'string' && val.startsWith('data:image/') && val.length > 24_000
      ? undefined
      : val;

  return {
    ...order,
    paymentProofUrl: stripBigDataUrl(order.paymentProofUrl),
    registrationProofUrl: stripBigDataUrl(order.registrationProofUrl),
    reptiles: Array.isArray(order.reptiles)
      ? order.reptiles.map((r) => ({
          ...r,
          photoUrl: stripBigDataUrl(r.photoUrl)
        }))
      : []
  };
}

export function loadDeletedJastipProviderIds(): string[] {
  if (cachedDeletedIds) return cachedDeletedIds;
  try {
    const raw = localStorage.getItem(JASTIP_DELETED_IDS_KEY);
    if (!raw) {
      cachedDeletedIds = [];
      return cachedDeletedIds;
    }
    const parsed = JSON.parse(raw);
    cachedDeletedIds = Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === 'string' && id.trim())
      : [];
    return cachedDeletedIds;
  } catch {
    return [];
  }
}

function saveDeletedJastipProviderIds(ids: string[]): void {
  try {
    const unique = Array.from(new Set(ids)).slice(-100);
    cachedDeletedIds = unique;
    localStorage.setItem(JASTIP_DELETED_IDS_KEY, JSON.stringify(unique));
  } catch {}
}

export function loadJastipProvidersBackup(): JastipProviderBackupRecord[] {
  if (cachedProviders) {
    const deletedSet = new Set(loadDeletedJastipProviderIds());
    return cachedProviders.filter((p) => !deletedSet.has(p.id));
  }
  try {
    const raw = localStorage.getItem(JASTIP_PROVIDERS_BACKUP_KEY);
    if (!raw) {
      cachedProviders = [];
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const deletedSet = new Set(loadDeletedJastipProviderIds());
    const hadSecrets = parsed.some((p) => p && ('passwordSalt' in p || 'passwordHash' in p));
    cachedProviders = parsed
      .filter((p) => isValidProviderBackupItem(p) && !deletedSet.has(p.id))
      .map(stripJastipSecrets);
    if (hadSecrets) {
      localStorage.setItem(JASTIP_PROVIDERS_BACKUP_KEY, JSON.stringify(cachedProviders));
    }
    return cachedProviders;
  } catch {
    return [];
  }
}

export function saveJastipProvidersBackup(records: JastipProviderBackupRecord[]): void {
  try {
    const deletedSet = new Set(loadDeletedJastipProviderIds());
    const merged: JastipProviderBackupRecord[] = [];
    for (const r of records) {
      if (!isValidProviderBackupItem(r) || deletedSet.has(r.id)) continue;
      merged.push(stripJastipSecrets(r));
    }
    cachedProviders = merged;
    localStorage.setItem(JASTIP_PROVIDERS_BACKUP_KEY, JSON.stringify(merged));
  } catch {}
}

export function upsertJastipProviderBackup(record: JastipProviderBackupRecord | null | undefined): void {
  if (!isValidProviderBackupItem(record)) return;
  try {
    const deleted = loadDeletedJastipProviderIds().filter((id) => id !== record.id);
    saveDeletedJastipProviderIds(deleted);

    const current = [...loadJastipProvidersBackup()];
    const cleanRec = stripJastipSecrets(record);
    const idx = current.findIndex(
      (p) => p.id === cleanRec.id || p.username.toLowerCase() === cleanRec.username.toLowerCase()
    );
    if (idx >= 0) {
      current[idx] = { ...current[idx], ...cleanRec };
    } else {
      current.unshift(cleanRec);
    }
    cachedProviders = current;
    localStorage.setItem(JASTIP_PROVIDERS_BACKUP_KEY, JSON.stringify(current));
  } catch {}
}

export function mergePublicJastipProvidersBackup(publicProviders: JastipProvider[]): void {
  if (!Array.isArray(publicProviders) || publicProviders.length === 0) return;
  try {
    const deletedSet = new Set(loadDeletedJastipProviderIds());
    const current = loadJastipProvidersBackup();
    const map = new Map<string, JastipProviderBackupRecord>(current.map((p) => [p.id, p]));
    for (const pub of publicProviders) {
      if (!isValidProviderBackupItem(pub) || deletedSet.has(pub.id)) continue;
      const prev = map.get(pub.id);
      map.set(pub.id, stripJastipSecrets({ ...prev, ...pub }));
    }
    const nextList = Array.from(map.values());
    cachedProviders = nextList;
    localStorage.setItem(JASTIP_PROVIDERS_BACKUP_KEY, JSON.stringify(nextList));
  } catch {}
}

export function removeJastipProviderBackupById(providerId: string): void {
  try {
    const deleted = loadDeletedJastipProviderIds();
    if (!deleted.includes(providerId)) {
      saveDeletedJastipProviderIds([...deleted, providerId]);
    }
    const current = loadJastipProvidersBackup().filter((p) => p.id !== providerId);
    cachedProviders = current;
    localStorage.setItem(JASTIP_PROVIDERS_BACKUP_KEY, JSON.stringify(current));
  } catch {}
}

export function loadJastipOrdersBackup(): JastipOrder[] {
  if (cachedOrders) return cachedOrders;
  try {
    const raw = localStorage.getItem(JASTIP_ORDERS_BACKUP_KEY);
    if (!raw) {
      cachedOrders = [];
      return [];
    }
    const parsed = JSON.parse(raw);
    cachedOrders = Array.isArray(parsed)
      ? parsed.filter((o) => o && typeof o.id === 'string' && typeof o.providerId === 'string')
      : [];
    return cachedOrders;
  } catch {
    return [];
  }
}

let ordersBackupFlushTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleCompactOrdersLocalStorageWrite(orders: JastipOrder[]) {
  void setIdbValue(JASTIP_ORDERS_BACKUP_KEY, orders.slice(0, 150));
  if (ordersBackupFlushTimer) clearTimeout(ordersBackupFlushTimer);
  ordersBackupFlushTimer = setTimeout(() => {
    ordersBackupFlushTimer = null;
    try {
      const compact = orders.slice(0, 120).map(compactOrderForLocalStorage);
      localStorage.setItem(JASTIP_ORDERS_BACKUP_KEY, JSON.stringify(compact));
    } catch {}
  }, 250);
}

export function saveJastipOrdersBackup(orders: JastipOrder[]): void {
  if (!Array.isArray(orders)) return;
  cachedOrders = orders.slice(0, 150);
  scheduleCompactOrdersLocalStorageWrite(cachedOrders);
}

export function mergeJastipOrdersBackup(incomingOrders: JastipOrder[]): void {
  if (!Array.isArray(incomingOrders) || incomingOrders.length === 0) return;
  try {
    const current = loadJastipOrdersBackup();
    const map = new Map<string, JastipOrder>(current.map((o) => [o.id, o]));
    for (const o of incomingOrders) {
      if (o && typeof o.id === 'string') {
        map.set(o.id, o);
      }
    }
    const merged = Array.from(map.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 150);
    cachedOrders = merged;
    scheduleCompactOrdersLocalStorageWrite(merged);
  } catch {}
}

export async function loadFullJastipOrdersBackupAsync(): Promise<JastipOrder[]> {
  const idbVal = await getIdbValue<JastipOrder[]>(JASTIP_ORDERS_BACKUP_KEY);
  if (Array.isArray(idbVal) && idbVal.length > 0) return idbVal;
  return loadJastipOrdersBackup();
}

export function loadJastipComplaintsBackup(): JastipComplaint[] {
  try {
    const raw = localStorage.getItem(JASTIP_COMPLAINTS_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((c) => c && typeof c.id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveJastipComplaintsBackup(complaints: JastipComplaint[]): void {
  try {
    if (!Array.isArray(complaints)) return;
    localStorage.setItem(JASTIP_COMPLAINTS_BACKUP_KEY, JSON.stringify(complaints.slice(0, 200)));
  } catch {}
}

let lastJastipRestorePromise: Promise<{ restoredCount: number; ok: boolean }> | null = null;

export async function restoreMissingJastipDataToServer(adminToken?: string): Promise<{
  restoredCount: number;
  ok: boolean;
}> {
  if (!adminToken) {
    return { restoredCount: 0, ok: true };
  }
  const providers = loadJastipProvidersBackup();
  const orders = loadJastipOrdersBackup();
  const complaints = loadJastipComplaintsBackup();
  const deletedProviderIds = loadDeletedJastipProviderIds();

  if (providers.length === 0 && orders.length === 0 && complaints.length === 0) {
    return { restoredCount: 0, ok: true };
  }

  if (lastJastipRestorePromise) return lastJastipRestorePromise;

  lastJastipRestorePromise = (async () => {
    try {
      const res = await fetch('/api/jastip/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          providers,
          orders,
          complaints,
          deletedProviderIds
        })
      });
      if (!res.ok) return { restoredCount: 0, ok: false };
      const data = await res.json();
      if (data.success && Array.isArray(data.publicProviders) && data.publicProviders.length > 0) {
        mergePublicJastipProvidersBackup(data.publicProviders);
      }
      return {
        restoredCount: Number(data.restoredCount || 0),
        ok: Boolean(data.success)
      };
    } catch {
      return { restoredCount: 0, ok: false };
    } finally {
      lastJastipRestorePromise = null;
    }
  })();

  return lastJastipRestorePromise;
}
