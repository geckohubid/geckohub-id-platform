import { SellerInfo } from '../types/gecko';
import {
  SellerBankAccount,
  SellerPaymentAuditLog,
  SellerPaymentProfile,
  SellerQrisConfig
} from './sellerPaymentConfig';

const SELLER_PAYMENT_BACKUP_KEY = 'geckohub_seller_payment_profiles_v1';

interface SellerPaymentBackupStore {
  byId: Record<string, SellerPaymentProfile>;
  aliases: Record<string, string>;
  explicitEmpty: Record<string, string>;
}

export interface SellerLookupHints {
  sellerId?: string;
  uniqueCode?: string;
  farmName?: string;
  name?: string;
}

function emptyStore(): SellerPaymentBackupStore {
  return { byId: {}, aliases: {}, explicitEmpty: {} };
}

function normalizeToken(val?: string | null): string {
  return String(val || '').trim().toLowerCase();
}

function readStore(): SellerPaymentBackupStore {
  try {
    const raw = localStorage.getItem(SELLER_PAYMENT_BACKUP_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyStore();
    return {
      byId: parsed.byId && typeof parsed.byId === 'object' ? parsed.byId : {},
      aliases: parsed.aliases && typeof parsed.aliases === 'object' ? parsed.aliases : {},
      explicitEmpty:
        parsed.explicitEmpty && typeof parsed.explicitEmpty === 'object' ? parsed.explicitEmpty : {}
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(store: SellerPaymentBackupStore): void {
  try {
    localStorage.setItem(SELLER_PAYMENT_BACKUP_KEY, JSON.stringify(store));
  } catch {}
}

export function hasConfiguredPaymentMethods(profile?: SellerPaymentProfile | null): boolean {
  if (!profile) return false;
  return (Array.isArray(profile.bankAccounts) && profile.bankAccounts.length > 0) || Boolean(profile.qris);
}

function collectHintKeys(hints?: SellerLookupHints): string[] {
  if (!hints) return [];
  return Array.from(
    new Set(
      [hints.sellerId, hints.uniqueCode, hints.farmName, hints.name]
        .map((v) => normalizeToken(v))
        .filter(Boolean)
    )
  );
}

function findMatchingStoreKey(store: SellerPaymentBackupStore, hints?: SellerLookupHints): string | null {
  const keys = collectHintKeys(hints);
  for (const k of keys) {
    if (store.byId[k]) return k;
    const aliased = store.aliases[k];
    if (aliased && store.byId[aliased]) return aliased;
  }
  for (const [id, profile] of Object.entries(store.byId)) {
    if (!profile) continue;
    const profileTokens = new Set(
      [profile.sellerId, profile.sellerFarmName, profile.sellerName]
        .map((v) => normalizeToken(v))
        .filter(Boolean)
    );
    if (keys.some((k) => profileTokens.has(k))) {
      return id;
    }
  }
  return null;
}

export function saveSellerPaymentProfileBackup(
  profile: SellerPaymentProfile | null | undefined,
  hints?: SellerLookupHints,
  options?: { allowEmptyOverwrite?: boolean }
): void {
  if (!profile || !profile.sellerId) return;
  const store = readStore();
  const isNonEmpty = hasConfiguredPaymentMethods(profile);
  const canonicalId = String(profile.sellerId).trim();
  const existingKey = findMatchingStoreKey(store, {
    ...hints,
    sellerId: canonicalId,
    farmName: hints?.farmName || profile.sellerFarmName,
    name: hints?.name || profile.sellerName
  });
  const targetKey = existingKey || canonicalId;
  const existing = store.byId[targetKey];

  if (!isNonEmpty && !options?.allowEmptyOverwrite && hasConfiguredPaymentMethods(existing)) {
    // Jangan timpa backup yang sudah punya rekening/QRIS dengan respons kosong dari server baru/restart
    return;
  }

  const normalizedProfile: SellerPaymentProfile = {
    sellerId: canonicalId,
    sellerName: profile.sellerName || hints?.name || existing?.sellerName,
    sellerFarmName: profile.sellerFarmName || hints?.farmName || existing?.sellerFarmName,
    bankAccounts: Array.isArray(profile.bankAccounts) ? profile.bankAccounts : [],
    qris: profile.qris || null,
    auditLogs: Array.isArray(profile.auditLogs) ? profile.auditLogs.slice(0, 100) : [],
    updatedAt: profile.updatedAt || new Date().toISOString()
  };

  store.byId[canonicalId] = normalizedProfile;
  if (targetKey !== canonicalId && store.byId[targetKey]) {
    delete store.byId[targetKey];
  }

  const aliasTokens = collectHintKeys({
    sellerId: canonicalId,
    uniqueCode: hints?.uniqueCode,
    farmName: normalizedProfile.sellerFarmName,
    name: normalizedProfile.sellerName
  });
  for (const token of aliasTokens) {
    store.aliases[token] = canonicalId;
  }

  if (isNonEmpty) {
    delete store.explicitEmpty[canonicalId];
    for (const token of aliasTokens) {
      delete store.explicitEmpty[token];
    }
  } else if (options?.allowEmptyOverwrite) {
    const emptyTs = normalizedProfile.updatedAt || new Date().toISOString();
    store.explicitEmpty[canonicalId] = emptyTs;
    for (const token of aliasTokens) {
      store.explicitEmpty[token] = emptyTs;
    }
  }

  writeStore(store);
}

export function loadSellerPaymentProfileBackup(hints?: SellerLookupHints): SellerPaymentProfile | null {
  const store = readStore();
  const matchKey = findMatchingStoreKey(store, hints);
  if (!matchKey) return null;
  const profile = store.byId[matchKey];
  if (!profile) return null;

  const emptyAt =
    store.explicitEmpty[matchKey] ||
    collectHintKeys(hints)
      .map((k) => store.explicitEmpty[k])
      .find(Boolean);
  if (emptyAt && !hasConfiguredPaymentMethods(profile)) {
    return null;
  }
  return hasConfiguredPaymentMethods(profile) ? profile : null;
}

export function buildSellerAuthHints(
  seller?: SellerInfo | null,
  currentBreeder?: SellerInfo | null
): SellerLookupHints {
  const s = seller || currentBreeder;
  const b = currentBreeder || seller;
  return {
    sellerId: s?.uniqueCode || s?.farmName || s?.name,
    uniqueCode: b?.uniqueCode || s?.uniqueCode,
    farmName: b?.farmName || s?.farmName,
    name: b?.name || s?.name
  };
}

export function mergeSellerPaymentRestorePayload(profile: SellerPaymentProfile): {
  bankAccounts: SellerBankAccount[];
  qris: SellerQrisConfig | null;
  auditLogs: SellerPaymentAuditLog[];
  updatedAt: string;
} {
  return {
    bankAccounts: Array.isArray(profile.bankAccounts) ? profile.bankAccounts : [],
    qris: profile.qris || null,
    auditLogs: Array.isArray(profile.auditLogs) ? profile.auditLogs.slice(0, 100) : [],
    updatedAt: profile.updatedAt || new Date().toISOString()
  };
}
