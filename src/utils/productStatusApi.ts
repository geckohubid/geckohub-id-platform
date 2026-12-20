import {
  GeckoItem,
  ProductStatusCode,
  ProductStatusHistoryEntry,
  ProductStatusRecord,
  SellerInfo,
  isGeckoSold
} from '../types/gecko';

const PRODUCT_STATUS_CACHE_KEY = 'geckohub_product_status_v1';

export interface ProductStatusBackupPayload {
  statuses: Record<string, ProductStatusRecord>;
  history: ProductStatusHistoryEntry[];
  updatedAt?: string;
}

export interface SellerAuthHeadersInput {
  seller?: SellerInfo | null;
  adminToken?: string;
}

function buildAuthHeaders(input?: SellerAuthHeadersInput): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (input?.adminToken) {
    headers['x-admin-token'] = input.adminToken;
  }
  if (input?.seller) {
    if (input.seller.uniqueCode) headers['x-breeder-code'] = input.seller.uniqueCode;
    if (input.seller.phone) headers['x-breeder-phone'] = input.seller.phone;
    if (input.seller.farmName) headers['x-breeder-farm'] = input.seller.farmName;
    if (input.seller.name) headers['x-breeder-name'] = input.seller.name;
  }
  return headers;
}

export function getSellerIdentifier(seller?: Partial<SellerInfo> | null): string {
  if (!seller) return '';
  return (
    seller.uniqueCode?.trim() ||
    seller.farmName?.trim() ||
    seller.name?.trim() ||
    seller.phone?.trim() ||
    ''
  );
}

export function loadLocalProductStatusBackup(): ProductStatusBackupPayload {
  try {
    const raw = localStorage.getItem(PRODUCT_STATUS_CACHE_KEY);
    if (!raw) return { statuses: {}, history: [] };
    const parsed = JSON.parse(raw);
    return {
      statuses:
        parsed?.statuses && typeof parsed.statuses === 'object' && !Array.isArray(parsed.statuses)
          ? parsed.statuses
          : {},
      history: Array.isArray(parsed?.history) ? parsed.history : [],
      updatedAt: parsed?.updatedAt
    };
  } catch {
    return { statuses: {}, history: [] };
  }
}

export function saveLocalProductStatusBackup(payload: ProductStatusBackupPayload): void {
  try {
    const next: ProductStatusBackupPayload = {
      statuses: payload.statuses || {},
      history: Array.isArray(payload.history) ? payload.history.slice(0, 500) : [],
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(PRODUCT_STATUS_CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function mergeProductStatusCaches(
  serverStatuses: Record<string, ProductStatusRecord>,
  serverHistory: ProductStatusHistoryEntry[] = []
): ProductStatusBackupPayload {
  const local = loadLocalProductStatusBackup();
  const mergedStatuses: Record<string, ProductStatusRecord> = { ...local.statuses };

  for (const [id, record] of Object.entries(serverStatuses || {})) {
    if (!record || !id) continue;
    const prev = mergedStatuses[id];
    const prevTime = prev ? new Date(prev.updatedAt || 0).getTime() : 0;
    const nextTime = new Date(record.updatedAt || 0).getTime();
    if (!prev || nextTime >= prevTime) {
      mergedStatuses[id] = record;
    }
  }

  const historyMap = new Map<string, ProductStatusHistoryEntry>();
  for (const entry of local.history || []) {
    if (entry?.id) historyMap.set(entry.id, entry);
  }
  for (const entry of serverHistory || []) {
    if (entry?.id) historyMap.set(entry.id, entry);
  }
  const mergedHistory = Array.from(historyMap.values()).sort(
    (a, b) => new Date(b.changedAt || 0).getTime() - new Date(a.changedAt || 0).getTime()
  );

  const result = { statuses: mergedStatuses, history: mergedHistory };
  saveLocalProductStatusBackup(result);
  return result;
}

export function applyProductStatusesToGeckos(
  geckos: GeckoItem[],
  statuses: Record<string, ProductStatusRecord>
): GeckoItem[] {
  let changed = false;
  const next = geckos.map((g) => {
    const rec = statuses[g.id];
    if (!rec) return g;
    const nextSold = rec.status === 'sold';
    const currSold = isGeckoSold(g);
    if (
      currSold !== nextSold ||
      g.productStatus !== rec.status ||
      g.soldAt !== rec.soldAt ||
      g.statusUpdatedAt !== rec.updatedAt
    ) {
      changed = true;
      return {
        ...g,
        isSold: nextSold,
        productStatus: rec.status,
        soldAt: rec.soldAt,
        statusUpdatedAt: rec.updatedAt
      };
    }
    return g;
  });
  return changed ? next : geckos;
}

export async function fetchMarketplaceProductStatuses(): Promise<{
  success: boolean;
  statuses: Record<string, ProductStatusRecord>;
}> {
  try {
    const res = await fetch('/api/products/status');
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { success: false, statuses: loadLocalProductStatusBackup().statuses };
    }
    const statuses: Record<string, ProductStatusRecord> =
      data.statuses && typeof data.statuses === 'object' ? data.statuses : {};
    mergeProductStatusCaches(statuses);
    return { success: true, statuses };
  } catch {
    return { success: false, statuses: loadLocalProductStatusBackup().statuses };
  }
}

export async function fetchSellerProductHistory(
  seller: SellerInfo,
  adminToken?: string
): Promise<{
  success: boolean;
  statuses: Record<string, ProductStatusRecord>;
  history: ProductStatusHistoryEntry[];
  error?: string;
}> {
  const sellerIdentifier = getSellerIdentifier(seller);
  if (!sellerIdentifier) {
    return { success: false, statuses: {}, history: [], error: 'Identitas penjual tidak ditemukan.' };
  }
  try {
    const res = await fetch(
      `/api/seller/${encodeURIComponent(sellerIdentifier)}/product-status-history`,
      {
        headers: buildAuthHeaders({ seller, adminToken })
      }
    );
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return {
        success: false,
        statuses: {},
        history: [],
        error: data?.error || 'Gagal memuat riwayat status produk.'
      };
    }
    const statuses = (data.statuses || {}) as Record<string, ProductStatusRecord>;
    const history = (Array.isArray(data.history) ? data.history : []) as ProductStatusHistoryEntry[];
    mergeProductStatusCaches(statuses, history);
    return { success: true, statuses, history };
  } catch {
    return {
      success: false,
      statuses: {},
      history: [],
      error: 'Gagal terhubung ke server untuk memuat riwayat status produk.'
    };
  }
}

export async function updateProductSoldStatus(params: {
  gecko: GeckoItem;
  targetStatus: ProductStatusCode;
  note?: string;
  seller?: SellerInfo | null;
  adminToken?: string;
}): Promise<{
  success: boolean;
  record?: ProductStatusRecord;
  historyEntry?: ProductStatusHistoryEntry;
  statuses?: Record<string, ProductStatusRecord>;
  error?: string;
}> {
  const { gecko, targetStatus, note, seller, adminToken } = params;
  const sellerIdentifier = getSellerIdentifier(seller || gecko.seller);
  try {
    const res = await fetch(`/api/products/${encodeURIComponent(gecko.id)}/status`, {
      method: 'POST',
      headers: buildAuthHeaders({ seller: seller || gecko.seller, adminToken }),
      body: JSON.stringify({
        targetStatus,
        note: note?.trim() || undefined,
        sellerIdentifier,
        productSnapshot: {
          geckoId: gecko.id,
          productName: gecko.name,
          morph: gecko.morph,
          species: gecko.species,
          price: gecko.price,
          image: gecko.image,
          sellerName: gecko.seller?.name || '',
          sellerFarmName: gecko.seller?.farmName || '',
          sellerUniqueCode: gecko.seller?.uniqueCode || ''
        }
      })
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || 'Gagal memperbarui status produk.'
      };
    }
    const nextRecord: ProductStatusRecord | undefined = data.record;
    const nextEntry: ProductStatusHistoryEntry | undefined = data.historyEntry;
    if (nextRecord) {
      mergeProductStatusCaches(
        { [gecko.id]: nextRecord },
        nextEntry ? [nextEntry] : []
      );
    }
    return {
      success: true,
      record: nextRecord,
      historyEntry: nextEntry,
      statuses: data.statuses
    };
  } catch {
    return {
      success: false,
      error: 'Koneksi ke server gagal saat memperbarui status produk.'
    };
  }
}

export async function restoreProductStatusBackup(auth: SellerAuthHeadersInput): Promise<{
  success: boolean;
  statuses?: Record<string, ProductStatusRecord>;
}> {
  const local = loadLocalProductStatusBackup();
  const hasRecords =
    Object.keys(local.statuses).length > 0 || (local.history && local.history.length > 0);
  if (!hasRecords) {
    return { success: true, statuses: {} };
  }
  const sellerIdentifier = getSellerIdentifier(auth.seller);
  if (!auth.adminToken && !sellerIdentifier) {
    return { success: false };
  }
  try {
    const res = await fetch('/api/products/status/restore', {
      method: 'POST',
      headers: buildAuthHeaders(auth),
      body: JSON.stringify({
        sellerIdentifier,
        statuses: local.statuses,
        history: local.history
      })
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { success: false };
    }
    if (data.statuses) {
      mergeProductStatusCaches(data.statuses, Array.isArray(data.history) ? data.history : []);
    }
    return { success: true, statuses: data.statuses };
  } catch {
    return { success: false };
  }
}

export async function fetchAdminProductStatusMonitor(
  adminToken: string,
  filters?: { status?: string; search?: string }
): Promise<{
  success: boolean;
  summary: {
    totalTracked: number;
    soldCount: number;
    availableCount: number;
    totalChanges: number;
  };
  statuses: Record<string, ProductStatusRecord>;
  history: ProductStatusHistoryEntry[];
  error?: string;
}> {
  try {
    const qs = new URLSearchParams();
    if (filters?.status && filters.status !== 'all') qs.set('status', filters.status);
    if (filters?.search?.trim()) qs.set('search', filters.search.trim());
    const url = `/api/admin/product-status-history${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await fetch(url, {
      headers: {
        'x-admin-token': adminToken
      }
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return {
        success: false,
        summary: { totalTracked: 0, soldCount: 0, availableCount: 0, totalChanges: 0 },
        statuses: {},
        history: [],
        error: data?.error || 'Gagal memuat monitoring status produk.'
      };
    }
    return {
      success: true,
      summary: data.summary || { totalTracked: 0, soldCount: 0, availableCount: 0, totalChanges: 0 },
      statuses: data.statuses || {},
      history: Array.isArray(data.history) ? data.history : []
    };
  } catch {
    return {
      success: false,
      summary: { totalTracked: 0, soldCount: 0, availableCount: 0, totalChanges: 0 },
      statuses: {},
      history: [],
      error: 'Gagal terhubung ke server untuk memantau status produk.'
    };
  }
}
