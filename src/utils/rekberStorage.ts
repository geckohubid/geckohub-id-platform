import {
  RekberBankAccountInfo,
  RekberBankCode,
  RekberPaymentMethod,
  RekberSenderAccount,
  calculateRekberPaymentTotals,
  isTransactionPaymentLocked
} from './rekberPricing';
import {
  MarketplaceOrderStatus,
  TransactionStatusHistoryEntry
} from './sellerPaymentConfig';

export interface RekberDiscussionReply {
  id: string;
  author: string;
  role: string;
  text: string;
  image?: string;
  time: string;
}

export interface RekberDiscussionComment {
  id: string;
  author: string;
  role: string;
  text: string;
  image?: string;
  time: string;
  replies: RekberDiscussionReply[];
}

export type TransactionSourceType = 'lelang' | 'marketplace';

export type TransactionStatusCode =
  | 'unpaid'
  | 'checking'
  | 'processing'
  | 'shipped'
  | 'disbursing'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'refunded';

export type RekberGatewayPaymentStatus = 'pending' | 'paid' | 'superseded' | 'expired';

export interface RekberPaymentRequest {
  paymentId: string;
  orderId: string;
  gatewayProvider: 'geckohub-gateway' | 'midtrans';
  gatewayRef: string;
  method: RekberPaymentMethod;
  bankName?: RekberBankCode;
  bankAccount?: RekberBankAccountInfo;
  amount: number;
  qrisString?: string;
  qrisImageUrl?: string;
  status: RekberGatewayPaymentStatus;
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
}

export interface SenderAccountVerificationLog {
  adminId: string;
  basis: string;
  note?: string;
  accessedAt: string;
}

export interface RekberTransaction {
  orderId: string;
  transactionId?: string;
  geckoId?: string;
  step: number; // 1 to 6
  sourceType?: TransactionSourceType;
  status?: TransactionStatusCode;
  sellerOrderStatus?: MarketplaceOrderStatus;
  sellerDecision?: 'accepted' | 'rejected';
  sellerId?: string;
  buyerId?: string;
  totalAmount: number;
  subtotal: number;
  shippingFee: number;
  rekberFee: number;
  serviceFee?: number;
  buyerName: string;
  buyerPhone: string;
  buyerAddress: string;
  courier: string;
  service: string;
  geckoNames: string[];
  sellerName?: string;
  sellerFarmName?: string;
  sellerPhone?: string;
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
  statusHistory?: TransactionStatusHistoryEntry[];
  // Data rekening pengirim (data pribadi pengguna - dipisah & dilindungi)
  buyerBankName?: string;
  buyerAccountNumber?: string;
  buyerAccountHolder?: string;
  senderAccount?: RekberSenderAccount;
  hasSenderAccount?: boolean;
  senderVerificationLogs?: SenderAccountVerificationLog[];
  // Data rekening penerima / tujuan (konfigurasi milik GeckoHub.Id untuk Rekber)
  receivingAccount?: RekberBankAccountInfo;
  buyerHasConfirmedPaid?: boolean;
  paymentMethod?: RekberPaymentMethod;
  paymentBankName?: RekberBankCode;
  paymentStatus?: RekberGatewayPaymentStatus;
  paymentLocked?: boolean;
  paymentGatewayRef?: string;
  paymentRequest?: RekberPaymentRequest;
  paidAt?: string;
  createdAt?: string;
  completedAt?: string;
  updatedAt: string;
}

export const REKBER_STEPS = [
  { id: 1, label: 'Belum Bayar', title: 'Belum Bayar' },
  { id: 2, label: 'Buyer Sudah Bayar, Tunggu Pengecekan Admin', title: 'Buyer Sudah Bayar, Tunggu Pengecekan Admin' },
  { id: 3, label: 'Uang diterima admin, Seller Boleh Mengirim Paket', title: 'Uang Diterima Admin, Seller Boleh Kirim Paket' },
  { id: 4, label: 'Barang Dikirim oleh Seller', title: 'Barang Sedang Dikirim oleh Seller' },
  { id: 5, label: 'Barang Diterima, Pencairan Dana Ke Seller', title: 'Barang Diterima, Proses Pencairan Dana' },
  { id: 6, label: 'Dana Diterima, Transaksi Selesai', title: 'Dana Diterima, Transaksi Selesai' }
];

const STORAGE_KEY = 'geckohub_active_rekber_tx';
const ALL_TRANSACTIONS_KEY = 'geckohub_all_rekber_transactions';

// Invoice ID yang diminta untuk dihapus permanen sesuai permintaan user
const FORBIDDEN_IDS = new Set(['GH-947699', 'GH-291508', 'GH-518261', 'GH-694148', 'GH-595478']);

export function deriveTransactionStatus(tx: Partial<RekberTransaction>): TransactionStatusCode {
  if (tx.status === 'cancelled' || tx.status === 'expired' || tx.status === 'refunded') {
    return tx.status;
  }
  if (tx.sourceType === 'marketplace' && tx.sellerOrderStatus) {
    switch (tx.sellerOrderStatus) {
      case 'cancelled':
        return 'cancelled';
      case 'completed':
        return 'completed';
      case 'shipped':
        return 'shipped';
      case 'processing_seller':
        return 'processing';
      case 'paid':
        return 'checking';
      case 'waiting_payment':
      default:
        return 'unpaid';
    }
  }
  const step = Number(tx.step || 1);
  if (tx.status === 'completed' || step >= 6) return 'completed';
  if (step === 5) return 'disbursing';
  if (step === 4) return 'shipped';
  if (step === 3) return 'processing';
  if (step === 2) return 'checking';
  return 'unpaid';
}

export async function fetchRekberFeeFromServer(price: number): Promise<{
  fee: number;
  uncovered: boolean;
} | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const safePrice = Math.max(0, Math.round(Number(price) || 0));
    const res = await fetch(`/api/rekber-rates/calculate?price=${safePrice}`, {
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    return {
      fee: Math.max(0, Math.round(Number(data.fee) || 0)),
      uncovered: Boolean(data.uncovered)
    };
  } catch {
    return null;
  }
}

function syncTransactionToBackend(tx: RekberTransaction): void {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
  try {
    const adminToken = sessionStorage.getItem('geckohub_admin_token') || '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) {
      headers['x-admin-token'] = adminToken;
    }
    fetch('/api/transactions/sync', {
      method: 'POST',
      headers,
      body: JSON.stringify({ transaction: tx })
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const serverTx: RekberTransaction | undefined = data?.transaction;
        if (
          serverTx &&
          serverTx.orderId === tx.orderId &&
          (serverTx.rekberFee !== tx.rekberFee ||
            serverTx.totalAmount !== tx.totalAmount ||
            serverTx.shippingFee !== tx.shippingFee ||
            serverTx.paymentStatus !== tx.paymentStatus ||
            serverTx.step !== tx.step)
        ) {
          saveRekberTransaction(serverTx, { skipBackendSync: true });
        }
      })
      .catch(() => {});
  } catch {
    // non-blocking background sync
  }
}

/**
 * Membuat nomor invoice acak baru di setiap melakukan transaksi lelang
 */
export function generateNewAuctionInvoiceId(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `GH-${num}`;
}

export function deleteRekberTransaction(orderId: string): void {
  try {
    const raw = localStorage.getItem(ALL_TRANSACTIONS_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        const filtered = list.filter((t: any) => t && t.orderId !== orderId);
        localStorage.setItem(ALL_TRANSACTIONS_KEY, JSON.stringify(filtered));
      }
    }
    localStorage.removeItem(`geckohub_rekber_tx_${orderId}`);
    localStorage.removeItem(`geckohub_rekber_comments_${orderId}`);
    
    // Jika invoice yang dihapus adalah active invoice, alihkan ke invoice lain yang tersisa
    const active = getActiveRekberTransaction();
    if (active.orderId === orderId) {
      localStorage.removeItem(STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent('rekber_tx_deleted', { detail: { orderId } }));
  } catch (e) {
    console.warn('Error deleting rekber transaction:', e);
  }
}

export function getAllRekberTransactions(): RekberTransaction[] {
  try {
    const raw = localStorage.getItem(ALL_TRANSACTIONS_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        // Bersihkan invoice yang dilarang/dihapus & deduplikasi by orderId
        const seen = new Set<string>();
        const cleaned: RekberTransaction[] = [];
        for (const t of list) {
          if (t && t.orderId && !FORBIDDEN_IDS.has(t.orderId) && !seen.has(t.orderId)) {
            seen.add(t.orderId);
            cleaned.push(t);
          }
        }
        if (cleaned.length !== list.length) {
          localStorage.setItem(ALL_TRANSACTIONS_KEY, JSON.stringify(cleaned));
        }
        if (cleaned.length > 0) return cleaned;
      }
    }
  } catch (e) {}

  // Bersihkan dari localStorage jika pernah tersimpan
  try {
    FORBIDDEN_IDS.forEach(id => {
      localStorage.removeItem(`geckohub_rekber_tx_${id}`);
      localStorage.removeItem(`geckohub_rekber_comments_${id}`);
    });
  } catch (e) {}

  // Transaksi aktif tunggal terpisah yang bersih dan dinamis
  const nowIso = new Date().toISOString();
  const initial: RekberTransaction = {
    orderId: 'GH-721246',
    step: 2,
    sourceType: 'lelang',
    status: 'checking',
    sellerId: 'usr-breeder-1',
    buyerId: 'usr-buyer-1',
    totalAmount: 490000,
    subtotal: 380000,
    shippingFee: 100000,
    rekberFee: 10000,
    buyerName: 'Bambang Hermanto',
    buyerPhone: '085611223344',
    buyerAddress: 'Surabaya, Jawa Timur',
    courier: 'JNE Cargo',
    service: 'CARGO',
    geckoNames: ['MSBN het Tremper'],
    sellerFarmName: 'Omah Reptile Malang',
    sellerName: 'Rian Gecko Farm',
    sellerPhone: '081234567890',
    buyerBankName: 'BCA',
    buyerAccountNumber: '1234567890',
    buyerHasConfirmedPaid: true,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  try {
    localStorage.setItem(ALL_TRANSACTIONS_KEY, JSON.stringify([initial]));
    localStorage.setItem(`geckohub_rekber_tx_${initial.orderId}`, JSON.stringify(initial));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  } catch (e) {}
  return [initial];
}

export function getRekberTransactionByOrderId(orderId: string): RekberTransaction | null {
  if (FORBIDDEN_IDS.has(orderId)) return null;
  try {
    const direct = localStorage.getItem(`geckohub_rekber_tx_${orderId}`);
    if (direct) return JSON.parse(direct);
  } catch (e) {}
  const all = getAllRekberTransactions();
  return all.find(t => t.orderId === orderId) || null;
}

export function replaceAllRekberTransactionsFromServer(
  txs: RekberTransaction[],
  options?: { silent?: boolean }
): void {
  try {
    const seen = new Set<string>();
    const deduped: RekberTransaction[] = [];
    for (const tx of txs) {
      if (tx && tx.orderId && !FORBIDDEN_IDS.has(tx.orderId) && !seen.has(tx.orderId)) {
        seen.add(tx.orderId);
        deduped.push(tx);
        localStorage.setItem(`geckohub_rekber_tx_${tx.orderId}`, JSON.stringify(tx));
      }
    }
    localStorage.setItem(ALL_TRANSACTIONS_KEY, JSON.stringify(deduped));
    const currentRaw = localStorage.getItem(STORAGE_KEY);
    if (currentRaw) {
      const current = JSON.parse(currentRaw);
      const updatedCurrent = deduped.find(t => t.orderId === current?.orderId);
      if (updatedCurrent) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedCurrent));
        if (!options?.silent) {
          window.dispatchEvent(new CustomEvent('rekber_tx_updated', { detail: updatedCurrent }));
        }
        return;
      }
    }
    if (!options?.silent) {
      window.dispatchEvent(new CustomEvent('rekber_tx_updated', { detail: deduped[0] || null }));
    }
  } catch (e) {
    console.warn('Error syncing server transactions:', e);
  }
}

export function saveRekberTransaction(tx: RekberTransaction, options?: { skipBackendSync?: boolean }): void {
  if (FORBIDDEN_IDS.has(tx.orderId)) return;
  try {
    const all = getAllRekberTransactions();
    const existingIndex = all.findIndex(t => t.orderId === tx.orderId);
    const existingTx = existingIndex >= 0 ? all[existingIndex] : undefined;
    const lockedExisting = existingTx && isTransactionPaymentLocked(existingTx) ? existingTx : null;

    const pricing = lockedExisting
      ? calculateRekberPaymentTotals({
          subtotal: lockedExisting.subtotal,
          shippingFee: lockedExisting.shippingFee,
          rekberFee: lockedExisting.rekberFee,
          serviceFee: lockedExisting.serviceFee || 0
        })
      : calculateRekberPaymentTotals({
          subtotal: tx.subtotal,
          shippingFee: tx.shippingFee,
          rekberFee: tx.rekberFee,
          serviceFee: tx.serviceFee || 0
        });

    const resolvedSenderAccount: RekberSenderAccount | undefined =
      tx.senderAccount &&
      (tx.senderAccount.bankName || tx.senderAccount.accountNumber || tx.senderAccount.accountHolder)
        ? {
            bankName: String(tx.senderAccount.bankName || '').trim(),
            accountNumber: String(tx.senderAccount.accountNumber || '').trim(),
            accountHolder: String(tx.senderAccount.accountHolder || '').trim()
          }
        : tx.buyerBankName || tx.buyerAccountNumber || tx.buyerAccountHolder
        ? {
            bankName: String(tx.buyerBankName || '').trim(),
            accountNumber: String(tx.buyerAccountNumber || '').trim(),
            accountHolder: String(tx.buyerAccountHolder || '').trim()
          }
        : existingTx?.senderAccount;

    const hasSender = Boolean(
      tx.hasSenderAccount ||
        resolvedSenderAccount?.bankName ||
        resolvedSenderAccount?.accountNumber ||
        resolvedSenderAccount?.accountHolder ||
        existingTx?.hasSenderAccount
    );

    const enriched: RekberTransaction = {
      ...tx,
      buyerBankName: tx.buyerBankName ?? existingTx?.buyerBankName,
      buyerAccountNumber: tx.buyerAccountNumber ?? existingTx?.buyerAccountNumber,
      buyerAccountHolder: tx.buyerAccountHolder ?? existingTx?.buyerAccountHolder,
      subtotal: pricing.subtotal,
      shippingFee: pricing.shippingFee,
      rekberFee: pricing.rekberFee,
      serviceFee: pricing.serviceFee,
      totalAmount: pricing.totalAmount,
      receivingAccount: tx.receivingAccount || existingTx?.receivingAccount || tx.paymentRequest?.bankAccount,
      senderAccount: resolvedSenderAccount,
      hasSenderAccount: hasSender,
      paymentLocked: Boolean(lockedExisting || isTransactionPaymentLocked(tx)),
      sourceType: tx.sourceType || (pricing.rekberFee === 0 ? 'marketplace' : 'lelang'),
      status: deriveTransactionStatus(tx),
      createdAt: tx.createdAt || tx.updatedAt || new Date().toISOString(),
      updatedAt: tx.updatedAt || new Date().toISOString()
    };
    let updatedList: RekberTransaction[];
    if (existingIndex >= 0) {
      updatedList = [...all];
      updatedList[existingIndex] = enriched;
    } else {
      updatedList = [enriched, ...all];
    }
    localStorage.setItem(ALL_TRANSACTIONS_KEY, JSON.stringify(updatedList));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(enriched));
    localStorage.setItem(`geckohub_rekber_tx_${enriched.orderId}`, JSON.stringify(enriched));
    window.dispatchEvent(new CustomEvent('rekber_tx_updated', { detail: enriched }));

    if (!options?.skipBackendSync) {
      syncTransactionToBackend(enriched);
    }
  } catch (e) {
    console.warn('Error saving rekber transaction:', e);
  }
}

export function getOrCreateAccountInvoiceId(_accountKey?: string): string {
  return generateNewAuctionInvoiceId();
}

export function getOrCreatePersistentOrderId(): string {
  return generateNewAuctionInvoiceId();
}

export function getActiveRekberTransaction(): RekberTransaction {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.orderId && !FORBIDDEN_IDS.has(parsed.orderId)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Error reading rekber transaction:', e);
  }

  const all = getAllRekberTransactions();
  if (all.length > 0) return all[0];

  const nowIso = new Date().toISOString();
  return {
    orderId: 'GH-721246',
    step: 1,
    sourceType: 'lelang',
    status: 'unpaid',
    sellerId: 'usr-breeder-1',
    buyerId: 'usr-buyer-1',
    totalAmount: 480000,
    subtotal: 380000,
    shippingFee: 100000,
    rekberFee: 0,
    buyerName: '',
    buyerPhone: '',
    buyerAddress: '',
    courier: 'JNE Cargo',
    service: 'CARGO',
    geckoNames: ['MSBN het Tremper'],
    sellerFarmName: 'Omah Reptile Malang',
    sellerName: 'Rian Gecko Farm',
    sellerPhone: '081234567890',
    buyerBankName: '',
    buyerAccountNumber: '',
    buyerHasConfirmedPaid: false,
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

export function saveActiveRekberTransaction(tx: RekberTransaction): void {
  saveRekberTransaction(tx);
}

/**
 * Inisialisasi daftar komentar rekber. Pesan admin pertama selalu berada di posisi paling atas:
 * @GeckoHub.Id [Admin]
 * "Halo! Mohon selesaikan transfer sesuai nominal QRIS. Sertakan bukti transfer jika pembayaran telah berhasil diverifikasi oleh e-wallet / mobile banking."
 */
export function getRekberComments(orderId: string): RekberDiscussionComment[] {
  const initialAdminMessage: RekberDiscussionComment = {
    id: `rc-welcome-${orderId}`,
    author: 'GeckoHub.Id',
    role: 'Admin',
    text: 'Halo! Mohon selesaikan transfer sesuai nominal QRIS. Sertakan bukti transfer jika pembayaran telah berhasil diverifikasi oleh e-wallet / mobile banking melalui WhatsApp Admin, kemudian Seller boleh kirim barang dan memfotokan resi ekspedisi ke Komentar & Diskusi setelah seller dihubungi Admin, jika paket sudah sampai di lokasi, mohon buyer untuk menghubungi Admin, agar Admin segera mentransfer Dana seller. Terimakasih atas kerjasama semuanya🙏',
    time: 'Baru saja',
    replies: []
  };

  try {
    const raw = localStorage.getItem(`geckohub_rekber_comments_${orderId}`);
    if (raw) {
      const parsed: RekberDiscussionComment[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Pastikan nama admin adalah GeckoHub.Id dan welcome message diperbarui
        const normalized = parsed.map(c => {
          if (c.role === 'Admin' && c.text.includes('Mohon selesaikan transfer sesuai nominal QRIS')) {
            return {
              ...c,
              author: 'GeckoHub.Id',
              text: initialAdminMessage.text
            };
          }
          if (c.role === 'Admin' && (c.author.toLowerCase().includes('admin') || c.author.toLowerCase().includes('safepay'))) {
            return { ...c, author: 'GeckoHub.Id' };
          }
          return c;
        });
        const hasWelcome = normalized.some(c => c.text.includes('Mohon selesaikan transfer sesuai nominal QRIS'));
        if (!hasWelcome) {
          return [initialAdminMessage, ...normalized];
        }
        return normalized;
      }
    }
  } catch (e) {}

  return [initialAdminMessage];
}

export function saveRekberComments(orderId: string, comments: RekberDiscussionComment[]): void {
  try {
    localStorage.setItem(`geckohub_rekber_comments_${orderId}`, JSON.stringify(comments));
  } catch (e) {}
}

/**
 * Menambahkan balasan otomatis dari Admin (@GeckoHub.Id) secara berurutan ke bawah
 * sesuai dengan status lampu hijau transaksi rekber.
 */
export function ensureStepAutoReplies(
  orderId: string,
  step: number,
  currentComments: RekberDiscussionComment[]
): RekberDiscussionComment[] {
  const updated = [...currentComments];
  const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

  const addAdminMessageIfNotPresent = (msgText: string, idSuffix: string) => {
    const alreadyExists = updated.some(c => c.text.trim() === msgText.trim());
    if (!alreadyExists) {
      updated.push({
        id: `auto-admin-${idSuffix}-${orderId}`,
        author: 'GeckoHub.Id',
        role: 'Admin',
        text: msgText,
        time: nowTime,
        replies: []
      });
    }
  };

  // 1. Jika lampu hijau di "Buyer Sudah Bayar, Tunggu Pengecekan Admin" (Step 2)
  if (step >= 2) {
    addAdminMessageIfNotPresent('Silahkan buyer kirim bukti nomer resi', 'step2');
  }

  // 2. Jika lampu hijau di "Barang Diterima, Pencairan Dana Ke Seller" (Step 5)
  if (step >= 5) {
    addAdminMessageIfNotPresent('Tunggu pencairan dana nya ke seller', 'step5');
  }

  // 3. Jika lampu hijau di "Dana Diterima, Transaksi Sukses" (Step 6)
  if (step >= 6) {
    addAdminMessageIfNotPresent(
      'Transaksi sukses, Dana sudah masuk ke seller, mohon di cek kembali di rekening Anda. jangan lupa GeckoHub.Id di bagikan ke teman² kalian semua. Terimakasih atas kerjasamanya🙏',
      'step6'
    );
  }

  return updated;
}
