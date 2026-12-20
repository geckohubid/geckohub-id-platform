import { UserAccount } from '../types/user';
import {
  RekberTransaction,
  RekberGatewayPaymentStatus,
  TransactionSourceType,
  TransactionStatusCode,
  deriveTransactionStatus,
  REKBER_STEPS
} from './rekberStorage';
import {
  GECKOHUB_REKBER_BANKS,
  RekberBankAccountInfo,
  RekberBankCode,
  RekberPaymentMethod,
  calculateRekberPaymentTotals,
  isTransactionPaymentLocked
} from './rekberPricing';
import {
  MarketplaceOrderStatus,
  TransactionStatusHistoryEntry,
  getMarketplaceOrderStatusLabel
} from './sellerPaymentConfig';

export interface NormalizedTransaction {
  orderId: string;
  transactionId: string;
  sourceType: TransactionSourceType;
  sourceLabel: 'Lelang' | 'Marketplace';
  status: TransactionStatusCode;
  sellerOrderStatus?: MarketplaceOrderStatus;
  sellerDecision?: 'accepted' | 'rejected';
  statusLabel: string;
  isSuccess: boolean;
  step: number;
  sellerId: string | null;
  sellerName: string;
  sellerFarmName: string;
  buyerId: string | null;
  buyerName: string;
  buyerPhone: string;
  totalAmount: number;
  subtotal: number;
  shippingFee: number;
  rekberFee: number;
  serviceFee: number;
  paymentMethod?: RekberPaymentMethod;
  paymentBankName?: RekberBankCode;
  receivingAccount?: RekberBankAccountInfo;
  sellerPaymentAccountId?: string;
  sellerBankAccount?: {
    id: string;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  };
  sellerQrisInfo?: {
    id: string;
    merchantName: string;
    merchantId: string;
    verificationStatus: string;
  };
  statusHistory: TransactionStatusHistoryEntry[];
  hasSenderAccount: boolean;
  paymentStatus?: RekberGatewayPaymentStatus;
  paymentLocked: boolean;
  paymentGatewayRef?: string;
  paidAt?: string;
  geckoNames: string[];
  transactionDate: string; // ISO date string used for sorting & period filtering
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface MonitoringSummary {
  totalSuccess: number;
  lelangSuccess: number;
  marketplaceSuccess: number;
  activeSuccessUsersCount: number;
  totalTransactionsAllStatus: number;
}

export interface UserMonitoringRow {
  userId: string;
  username: string;
  namaToko: string;
  name: string;
  uniqueCode?: string;
  role: string;
  isBlacklisted: boolean;
  rating: number;
  lelangSuccess: number;
  marketplaceSuccess: number;
  totalSuccess: number;
  sellerLelangSuccess: number;
  sellerMarketplaceSuccess: number;
  sellerTotalSuccess: number;
  buyerLelangSuccess: number;
  buyerMarketplaceSuccess: number;
  buyerTotalSuccess: number;
  totalSuccessValue: number;
  lastTransactionAt?: string;
}

export interface UserTransactionHistoryItem extends NormalizedTransaction {
  userRoleInTx: 'Penjual' | 'Pembeli' | 'Penjual & Pembeli';
}

export interface UserMonitoringDetail {
  user: UserMonitoringRow & {
    email: string;
    phone: string;
    location: string;
    joinDate: string;
    uniqueCode?: string;
  };
  history: UserTransactionHistoryItem[];
}

export interface MonitoringFilterParams {
  search?: string;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
}

export function getStatusLabel(
  status: TransactionStatusCode,
  step?: number,
  sourceType?: TransactionSourceType,
  sellerOrderStatus?: MarketplaceOrderStatus,
  sellerDecision?: 'accepted' | 'rejected'
): string {
  if (sourceType === 'marketplace') {
    if (sellerDecision === 'accepted') return 'Pesanan Diterima';
    if (sellerDecision === 'rejected') return 'Pesanan Ditolak';
    if (sellerOrderStatus) {
      if (sellerOrderStatus === 'waiting_payment') return 'Pesanan Baru';
      return getMarketplaceOrderStatusLabel(sellerOrderStatus);
    }
    switch (status) {
      case 'completed':
        return 'Selesai';
      case 'cancelled':
      case 'expired':
      case 'refunded':
        return 'Dibatalkan';
      case 'shipped':
        return 'Dikirim';
      case 'processing':
        return 'Diproses Penjual';
      case 'checking':
      case 'disbursing':
        return 'Pembayaran Berhasil';
      case 'unpaid':
      default:
        return 'Pesanan Baru';
    }
  }

  switch (status) {
    case 'completed':
      return 'Dana Diterima, Transaksi Selesai';
    case 'cancelled':
      return 'Dibatalkan';
    case 'expired':
      return 'Kadaluarsa';
    case 'refunded':
      return 'Refund / Dana Dikembalikan';
    case 'disbursing':
      return REKBER_STEPS[4].label;
    case 'shipped':
      return REKBER_STEPS[3].label;
    case 'processing':
      return REKBER_STEPS[2].label;
    case 'checking':
      return REKBER_STEPS[1].label;
    case 'unpaid':
    default: {
      if (step && step >= 1 && step <= 6) {
        return REKBER_STEPS[step - 1]?.label || 'Belum Bayar';
      }
      return 'Belum Bayar';
    }
  }
}

export function getUserUsername(user: UserAccount): string {
  if (user.username && user.username.trim()) {
    return user.username.trim().replace(/^@/, '');
  }
  if (user.email && user.email.includes('@')) {
    return user.email.split('@')[0];
  }
  return user.name.toLowerCase().replace(/[^a-z0-9]/g, '_') || user.id;
}

export function getUserStoreName(user: UserAccount): string {
  return (user.farmName && user.farmName.trim()) || user.name || '-';
}

/**
 * Mencocokkan pihak penjual/pembeli ke User ID sebagai identitas utama.
 */
export function resolveUserId(
  explicitId: string | undefined,
  identifiers: Array<string | undefined>,
  users: UserAccount[]
): string | null {
  if (explicitId && users.some(u => u.id === explicitId)) {
    return explicitId;
  }

  const cleaned = identifiers
    .map(v => (v || '').trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);

  for (const needle of cleaned) {
    const matched = users.find(u => {
      const uname = getUserUsername(u).toLowerCase();
      const farm = (u.farmName || '').trim().toLowerCase();
      const name = (u.name || '').trim().toLowerCase();
      const phone = (u.phone || '').replace(/\D/g, '');
      const needleDigits = needle.replace(/\D/g, '');
      return (
        u.id.toLowerCase() === needle ||
        (u.uniqueCode && u.uniqueCode.toLowerCase() === needle) ||
        uname === needle ||
        (farm && farm === needle) ||
        (name && name === needle) ||
        (needleDigits.length >= 8 && phone && phone === needleDigits)
      );
    });
    if (matched) return matched.id;
  }

  return explicitId || null;
}

/**
 * Normalisasi satu record transaksi tanpa mengubah struktur objek asli.
 */
export function normalizeTransaction(
  raw: RekberTransaction,
  users: UserAccount[]
): NormalizedTransaction {
  const sourceType: TransactionSourceType =
    raw.sourceType === 'marketplace' || raw.sourceType === 'lelang'
      ? raw.sourceType
      : raw.rekberFee === 0
      ? 'marketplace'
      : 'lelang';

  const status = deriveTransactionStatus(raw);
  const isSuccess = status === 'completed';

  const sellerId = resolveUserId(
    raw.sellerId,
    [raw.sellerId, raw.sellerFarmName, raw.sellerName],
    users
  );
  const buyerId = resolveUserId(
    raw.buyerId,
    [raw.buyerName, raw.buyerPhone],
    users
  );

  const txDate = raw.completedAt || raw.createdAt || raw.updatedAt || new Date().toISOString();
  const pricing = calculateRekberPaymentTotals({
    subtotal: raw.subtotal,
    shippingFee: raw.shippingFee,
    rekberFee: raw.rekberFee,
    serviceFee: raw.serviceFee || 0
  });

  const resolvedMethod = raw.paymentMethod || raw.paymentRequest?.method;
  const resolvedBankCode = raw.paymentBankName || raw.paymentRequest?.bankName;
  const resolvedReceivingAccount: RekberBankAccountInfo | undefined =
    sourceType === 'lelang' && resolvedMethod === 'bank'
      ? raw.receivingAccount ||
        raw.paymentRequest?.bankAccount ||
        (resolvedBankCode ? GECKOHUB_REKBER_BANKS[resolvedBankCode] : undefined)
      : undefined;
  const hasSenderAccount = Boolean(
    raw.hasSenderAccount ||
      raw.senderAccount?.bankName ||
      raw.senderAccount?.accountNumber ||
      raw.senderAccount?.accountHolder ||
      raw.buyerBankName ||
      raw.buyerAccountNumber ||
      raw.buyerAccountHolder
  );

  const resolvedSellerOrderStatus: MarketplaceOrderStatus | undefined =
    sourceType === 'marketplace'
      ? raw.sellerOrderStatus ||
        (status === 'completed'
          ? 'completed'
          : status === 'cancelled' || status === 'expired' || status === 'refunded'
          ? 'cancelled'
          : status === 'shipped'
          ? 'shipped'
          : status === 'processing'
          ? 'processing_seller'
          : status === 'checking' || status === 'disbursing' || raw.paymentStatus === 'paid' || raw.buyerHasConfirmedPaid
          ? 'paid'
          : 'waiting_payment')
      : undefined;

  return {
    orderId: String(raw.orderId || '').trim(),
    transactionId: String(raw.transactionId || `TRX-${String(raw.orderId || '').trim()}`),
    sourceType,
    sourceLabel: sourceType === 'lelang' ? 'Lelang' : 'Marketplace',
    status,
    sellerOrderStatus: resolvedSellerOrderStatus,
    sellerDecision: raw.sellerDecision,
    statusLabel: getStatusLabel(status, raw.step, sourceType, resolvedSellerOrderStatus, raw.sellerDecision),
    isSuccess,
    step: Number(raw.step || 1),
    sellerId,
    sellerName: raw.sellerName || raw.sellerFarmName || '-',
    sellerFarmName: raw.sellerFarmName || raw.sellerName || '-',
    buyerId,
    buyerName: raw.buyerName || '-',
    buyerPhone: raw.buyerPhone || '-',
    totalAmount: pricing.totalAmount,
    subtotal: pricing.subtotal,
    shippingFee: pricing.shippingFee,
    rekberFee: pricing.rekberFee,
    serviceFee: pricing.serviceFee,
    paymentMethod: resolvedMethod,
    paymentBankName: resolvedBankCode,
    receivingAccount: resolvedReceivingAccount,
    sellerPaymentAccountId: raw.sellerPaymentAccountId,
    sellerBankAccount: raw.sellerBankAccount,
    sellerQrisInfo: raw.sellerQrisInfo,
    statusHistory: Array.isArray(raw.statusHistory) ? raw.statusHistory : [],
    hasSenderAccount,
    paymentStatus: raw.paymentStatus || raw.paymentRequest?.status,
    paymentLocked: isTransactionPaymentLocked(raw),
    paymentGatewayRef: raw.paymentGatewayRef || raw.paymentRequest?.gatewayRef,
    paidAt: raw.paidAt || raw.paymentRequest?.paidAt,
    geckoNames: Array.isArray(raw.geckoNames) ? raw.geckoNames : [],
    transactionDate: txDate,
    createdAt: raw.createdAt || txDate,
    updatedAt: raw.updatedAt || txDate,
    completedAt: raw.completedAt
  };
}

/**
 * Deduplikasi transaksi berdasarkan ID pesanan (orderId).
 * Setiap orderId hanya dihitung satu kali.
 */
export function deduplicateTransactions(
  rawList: RekberTransaction[],
  users: UserAccount[]
): NormalizedTransaction[] {
  const map = new Map<string, NormalizedTransaction>();

  for (const raw of rawList) {
    if (!raw || !raw.orderId) continue;
    const normalized = normalizeTransaction(raw, users);
    const key = normalized.orderId;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, normalized);
    } else {
      // Ambil record dengan updatedAt paling baru agar idempoten
      const existingTime = new Date(existing.updatedAt).getTime() || 0;
      const incomingTime = new Date(normalized.updatedAt).getTime() || 0;
      if (incomingTime >= existingTime) {
        map.set(key, normalized);
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
  );
}

function isWithinDateRange(isoDate: string, startDate?: string, endDate?: string): boolean {
  if (!startDate && !endDate) return true;
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return false;

  if (startDate) {
    const startMs = new Date(`${startDate}T00:00:00.000`).getTime();
    if (!Number.isNaN(startMs) && ts < startMs) return false;
  }
  if (endDate) {
    const endMs = new Date(`${endDate}T23:59:59.999`).getTime();
    if (!Number.isNaN(endMs) && ts > endMs) return false;
  }
  return true;
}

/**
 * Menghitung jumlah transaksi sukses khusus sebagai PENJUAL untuk sinkronisasi Reputasi Badge.
 * Tidak mencampurkan transaksi pembelian (buyer), pending, batal, atau refund.
 */
export function computeSellerDealsCountByUserId(
  rawList: RekberTransaction[],
  users: UserAccount[]
): Record<string, number> {
  const deduped = deduplicateTransactions(rawList, users);
  const counts: Record<string, number> = {};

  for (const user of users) {
    counts[user.id] = 0;
  }

  for (const tx of deduped) {
    if (!tx.isSuccess) continue;
    if (tx.sellerId) {
      counts[tx.sellerId] = (counts[tx.sellerId] || 0) + 1;
    }
  }

  return counts;
}

/**
 * Membangun snapshot lengkap Monitoring Transaksi User untuk Dashboard Admin.
 */
export function buildMonitoringSnapshot(
  rawList: RekberTransaction[],
  users: UserAccount[],
  filters: MonitoringFilterParams = {}
): {
  summary: MonitoringSummary;
  userRows: UserMonitoringRow[];
  transactions: NormalizedTransaction[];
} {
  const dedupedAll = deduplicateTransactions(rawList, users);
  const periodTxs = dedupedAll.filter(tx =>
    isWithinDateRange(tx.transactionDate, filters.startDate, filters.endDate)
  );
  const successfulTxs = periodTxs.filter(tx => tx.isSuccess);

  // Kumpulkan semua akun user yang terdaftar (serta akun guest jika ada transaksi valid tanpa akun)
  const userMap = new Map<string, UserAccount>();
  for (const u of users) {
    userMap.set(u.id, u);
  }

  // Tracking set orderId per user per kategori agar deduplikasi 100% terjamin
  type Accumulator = {
    allOrderIds: Set<string>;
    lelangOrderIds: Set<string>;
    marketplaceOrderIds: Set<string>;
    sellerLelangIds: Set<string>;
    sellerMarketplaceIds: Set<string>;
    buyerLelangIds: Set<string>;
    buyerMarketplaceIds: Set<string>;
    totalValue: number;
    countedValueOrderIds: Set<string>;
    lastTxAt?: string;
  };

  const accMap = new Map<string, Accumulator>();

  const ensureAcc = (userId: string): Accumulator => {
    let acc = accMap.get(userId);
    if (!acc) {
      acc = {
        allOrderIds: new Set(),
        lelangOrderIds: new Set(),
        marketplaceOrderIds: new Set(),
        sellerLelangIds: new Set(),
        sellerMarketplaceIds: new Set(),
        buyerLelangIds: new Set(),
        buyerMarketplaceIds: new Set(),
        totalValue: 0,
        countedValueOrderIds: new Set()
      };
      accMap.set(userId, acc);
    }
    return acc;
  };

  for (const u of users) {
    ensureAcc(u.id);
  }

  const recordParticipant = (
    userId: string | null,
    role: 'seller' | 'buyer',
    tx: NormalizedTransaction
  ) => {
    if (!userId) return;
    if (!userMap.has(userId)) {
      const displayName = role === 'seller' ? tx.sellerName : tx.buyerName;
      const storeName = role === 'seller' ? tx.sellerFarmName : tx.buyerName;
      userMap.set(userId, {
        id: userId,
        name: displayName || userId,
        username: (displayName || userId).toLowerCase().replace(/[^a-z0-9]/g, '_'),
        email: '-',
        phone: role === 'buyer' ? tx.buyerPhone : '-',
        role: role === 'seller' ? 'breeder' : 'buyer',
        farmName: storeName || displayName || '-',
        location: '-',
        joinDate: '-',
        isBlacklisted: false
      });
    }

    const acc = ensureAcc(userId);
    acc.allOrderIds.add(tx.orderId);
    if (tx.sourceType === 'lelang') {
      acc.lelangOrderIds.add(tx.orderId);
      if (role === 'seller') acc.sellerLelangIds.add(tx.orderId);
      else acc.buyerLelangIds.add(tx.orderId);
    } else {
      acc.marketplaceOrderIds.add(tx.orderId);
      if (role === 'seller') acc.sellerMarketplaceIds.add(tx.orderId);
      else acc.buyerMarketplaceIds.add(tx.orderId);
    }

    if (!acc.countedValueOrderIds.has(tx.orderId)) {
      acc.countedValueOrderIds.add(tx.orderId);
      acc.totalValue += tx.totalAmount;
    }

    if (!acc.lastTxAt || new Date(tx.transactionDate).getTime() > new Date(acc.lastTxAt).getTime()) {
      acc.lastTxAt = tx.transactionDate;
    }
  };

  for (const tx of successfulTxs) {
    recordParticipant(tx.sellerId, 'seller', tx);
    recordParticipant(tx.buyerId, 'buyer', tx);
  }

  const allRows: UserMonitoringRow[] = Array.from(userMap.entries()).map(([userId, u]) => {
    const acc = ensureAcc(userId);
    const sellerLelangSuccess = acc.sellerLelangIds.size;
    const sellerMarketplaceSuccess = acc.sellerMarketplaceIds.size;
    const buyerLelangSuccess = acc.buyerLelangIds.size;
    const buyerMarketplaceSuccess = acc.buyerMarketplaceIds.size;

    return {
      userId,
      username: getUserUsername(u),
      namaToko: getUserStoreName(u),
      name: u.name,
      uniqueCode: u.uniqueCode,
      role: u.role,
      isBlacklisted: u.isBlacklisted,
      rating: u.rating || 0,
      lelangSuccess: acc.lelangOrderIds.size,
      marketplaceSuccess: acc.marketplaceOrderIds.size,
      totalSuccess: acc.allOrderIds.size,
      sellerLelangSuccess,
      sellerMarketplaceSuccess,
      sellerTotalSuccess: sellerLelangSuccess + sellerMarketplaceSuccess,
      buyerLelangSuccess,
      buyerMarketplaceSuccess,
      buyerTotalSuccess: buyerLelangSuccess + buyerMarketplaceSuccess,
      totalSuccessValue: acc.totalValue,
      lastTransactionAt: acc.lastTxAt
    };
  });

  // Ringkasan Statistik global dari data aktual periode aktif
  const activeUsersSet = new Set<string>();
  for (const row of allRows) {
    if (row.totalSuccess > 0) {
      activeUsersSet.add(row.userId);
    }
  }

  const summary: MonitoringSummary = {
    totalSuccess: successfulTxs.length,
    lelangSuccess: successfulTxs.filter(t => t.sourceType === 'lelang').length,
    marketplaceSuccess: successfulTxs.filter(t => t.sourceType === 'marketplace').length,
    activeSuccessUsersCount: activeUsersSet.size,
    totalTransactionsAllStatus: periodTxs.length
  };

  // Filter pencarian berdasarkan username, nama toko, User ID, dan nama
  const q = (filters.search || '').trim().toLowerCase().replace(/^@/, '');
  const filteredRows = allRows.filter(row => {
    if (!q) return true;
    return (
      row.userId.toLowerCase().includes(q) ||
      row.username.toLowerCase().includes(q) ||
      row.namaToko.toLowerCase().includes(q) ||
      row.name.toLowerCase().includes(q) ||
      (row.uniqueCode || '').toLowerCase().includes(q)
    );
  });

  // Default urutkan dari jumlah transaksi sukses terbanyak (descending)
  filteredRows.sort((a, b) => {
    if (b.totalSuccess !== a.totalSuccess) return b.totalSuccess - a.totalSuccess;
    if (b.sellerTotalSuccess !== a.sellerTotalSuccess) return b.sellerTotalSuccess - a.sellerTotalSuccess;
    return a.namaToko.localeCompare(b.namaToko);
  });

  return {
    summary,
    userRows: filteredRows,
    transactions: periodTxs
  };
}

/**
 * Mengambil detail lengkap & riwayat transaksi per User ID.
 */
export function buildUserMonitoringDetail(
  targetUserId: string,
  rawList: RekberTransaction[],
  users: UserAccount[],
  filters: MonitoringFilterParams = {}
): UserMonitoringDetail | null {
  const snapshot = buildMonitoringSnapshot(rawList, users, {
    startDate: filters.startDate,
    endDate: filters.endDate
  });
  const row = snapshot.userRows.find(r => r.userId === targetUserId);
  const rawUser = users.find(u => u.id === targetUserId);
  if (!row) return null;

  const history: UserTransactionHistoryItem[] = snapshot.transactions
    .filter(tx => tx.sellerId === targetUserId || tx.buyerId === targetUserId)
    .map(tx => {
      const isSeller = tx.sellerId === targetUserId;
      const isBuyer = tx.buyerId === targetUserId;
      const userRoleInTx: UserTransactionHistoryItem['userRoleInTx'] =
        isSeller && isBuyer ? 'Penjual & Pembeli' : isSeller ? 'Penjual' : 'Pembeli';
      return {
        ...tx,
        userRoleInTx
      };
    });

  return {
    user: {
      ...row,
      email: rawUser?.email || '-',
      phone: rawUser?.phone || '-',
      location: rawUser?.location || '-',
      joinDate: rawUser?.joinDate || '-',
      uniqueCode: rawUser?.uniqueCode
    },
    history
  };
}
