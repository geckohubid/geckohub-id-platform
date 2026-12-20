import { INITIAL_USERS } from '../data/initialUsers';

export type MarketplaceOrderStatus =
  | 'waiting_payment'
  | 'paid'
  | 'processing_seller'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export interface SellerBankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  isVerified: boolean;
  isActive: boolean;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type SellerQrisVerificationStatus = 'unverified' | 'verified' | 'rejected';

export interface SellerQrisConfig {
  id: string;
  merchantName: string;
  merchantId: string;
  qrisPayload?: string;
  providerName?: string;
  verificationStatus: SellerQrisVerificationStatus;
  isVerified: boolean;
  isActive: boolean;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerPaymentAuditLog {
  id: string;
  sellerId: string;
  actorId: string;
  actorRole: 'seller' | 'admin';
  action:
    | 'bank_added'
    | 'bank_updated'
    | 'bank_deleted'
    | 'bank_toggled'
    | 'bank_verified'
    | 'qris_registered'
    | 'qris_updated'
    | 'qris_deleted'
    | 'qris_toggled'
    | 'qris_verified';
  summary: string;
  timestamp: string;
}

export interface SellerPaymentProfile {
  sellerId: string;
  sellerName?: string;
  sellerFarmName?: string;
  bankAccounts: SellerBankAccount[];
  qris: SellerQrisConfig | null;
  auditLogs: SellerPaymentAuditLog[];
  updatedAt: string;
}

export interface PublicSellerCheckoutBank {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  isVerified: boolean;
}

export interface PublicSellerCheckoutQris {
  id: string;
  merchantName: string;
  merchantId: string;
  providerName?: string;
  verificationStatus: SellerQrisVerificationStatus;
  isVerified: boolean;
}

export interface PublicSellerCheckoutMethods {
  sellerId: string;
  sellerName?: string;
  sellerFarmName?: string;
  qris: PublicSellerCheckoutQris | null;
  bankAccounts: PublicSellerCheckoutBank[];
}

export interface TransactionStatusHistoryEntry {
  id: string;
  status: string;
  label: string;
  paymentStatus?: string;
  actorRole: 'buyer' | 'seller' | 'admin' | 'gateway' | 'system';
  actorName: string;
  note?: string;
  timestamp: string;
}

export const SUPPORTED_SELLER_BANKS = [
  'BCA',
  'BRI',
  'BNI',
  'Mandiri',
  'BSI',
  'CIMB Niaga',
  'Bank Danamon',
  'PermataBank',
  'SeaBank',
  'Bank Jago'
] as const;

export const MARKETPLACE_STATUS_LABELS: Record<MarketplaceOrderStatus, string> = {
  waiting_payment: 'Menunggu Pembayaran',
  paid: 'Pembayaran Berhasil',
  processing_seller: 'Diproses Penjual',
  shipped: 'Dikirim',
  completed: 'Selesai',
  cancelled: 'Dibatalkan'
};

export function getMarketplaceOrderStatusLabel(status?: string): string {
  if (status && status in MARKETPLACE_STATUS_LABELS) {
    return MARKETPLACE_STATUS_LABELS[status as MarketplaceOrderStatus];
  }
  return 'Menunggu Pembayaran';
}

function formatTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Membangun payload QRIS dinamis milik penjual (menggunakan Merchant Name & Merchant ID penjual,
 * bukan QRIS GeckoHub.Id) dengan Tag 54 nominal pembayaran otomatis.
 */
export function buildSellerDynamicQrisPayload(params: {
  merchantName: string;
  merchantId: string;
  orderId: string;
  amount: number;
  gatewayRef?: string;
  merchantCity?: string;
}): string {
  const safeAmount = Math.max(0, Math.round(Number(params.amount) || 0));
  const cleanOrderId =
    String(params.orderId || 'GH-MP')
      .replace(/[^a-zA-Z0-9-]/g, '')
      .slice(0, 20) || 'GH-MP';
  const cleanMerchantName =
    String(params.merchantName || 'SELLER MARKETPLACE')
      .toUpperCase()
      .replace(/[^A-Z0-9 ._-]/g, '')
      .slice(0, 25) || 'SELLER MARKETPLACE';
  const cleanMerchantId =
    String(params.merchantId || 'ID1020000000001')
      .toUpperCase()
      .replace(/[^A-Z0-9._-]/g, '')
      .slice(0, 25) || 'ID1020000000001';
  const cleanCity =
    String(params.merchantCity || 'INDONESIA')
      .toUpperCase()
      .replace(/[^A-Z0-9 ._-]/g, '')
      .slice(0, 15) || 'INDONESIA';
  const cleanRef =
    String(params.gatewayRef || cleanOrderId)
      .replace(/[^a-zA-Z0-9-]/g, '')
      .slice(0, 25) || cleanOrderId;

  const merchantAccount26 =
    formatTlv('00', 'ID.CO.QRIS.SELLER') +
    formatTlv('01', cleanMerchantId) +
    formatTlv('02', cleanMerchantId.slice(0, 15)) +
    formatTlv('03', 'UMI');

  const additionalData62 =
    formatTlv('01', cleanOrderId) +
    formatTlv('05', cleanRef);

  const bodyWithoutCrc =
    formatTlv('00', '01') +
    formatTlv('01', '12') +
    formatTlv('26', merchantAccount26) +
    formatTlv('52', '5999') +
    formatTlv('53', '360') +
    formatTlv('54', String(safeAmount)) +
    formatTlv('58', 'ID') +
    formatTlv('59', cleanMerchantName) +
    formatTlv('60', cleanCity) +
    formatTlv('61', '10110') +
    formatTlv('62', additionalData62) +
    '6304';

  const crc = computeCrc16Ccitt(bodyWithoutCrc);
  return `${bodyWithoutCrc}${crc}`;
}

/**
 * Seed awal profil pembayaran terverifikasi untuk akun breeder bawaan agar checkout Marketplace
 * langsung menampilkan rekening bank & QRIS masing-masing penjual (terpisah dari Rekber GeckoHub.Id).
 * Akun breeder baru yang mendaftar mulai dari kosong dan mengatur sendiri di profilnya.
 */
export function createSeededSellerPaymentProfiles(): Record<string, SellerPaymentProfile> {
  const nowIso = new Date().toISOString();
  const seededConfigs: Record<
    string,
    {
      bankName: string;
      accountNumber: string;
      accountHolder: string;
      merchantName: string;
      merchantId: string;
    }
  > = {
    'usr-breeder-1': {
      bankName: 'BCA',
      accountNumber: '3150884412',
      accountHolder: 'Rian Pratama (Omah Reptile Malang)',
      merchantName: 'OMAH REPTILE MALANG',
      merchantId: 'ID1026078429101'
    },
    'usr-breeder-2': {
      bankName: 'Mandiri',
      accountNumber: '1420099123401',
      accountHolder: 'Budi Santoso (Java Morph)',
      merchantName: 'JAVA MORPH BREEDER',
      merchantId: 'ID1026055312002'
    },
    'usr-breeder-3': {
      bankName: 'BCA',
      accountNumber: '7771209834',
      accountHolder: 'Surya Pratama (Bandung Gecko Hub)',
      merchantName: 'BANDUNG GECKO HUB',
      merchantId: 'ID1026099120403'
    },
    'usr-breeder-4': {
      bankName: 'BRI',
      accountNumber: '033401009912501',
      accountHolder: 'Arif Rahman (Bali FatTail Lab)',
      merchantName: 'BALI FATTAIL LAB',
      merchantId: 'ID1026044812004'
    },
    'usr-breeder-5': {
      bankName: 'BCA',
      accountNumber: '2820918823',
      accountHolder: 'Aditya Herp (Nusantara Cresties)',
      merchantName: 'NUSANTARA CRESTIES STUDIO',
      merchantId: 'ID1026061204505'
    }
  };

  const result: Record<string, SellerPaymentProfile> = {};
  for (const user of INITIAL_USERS) {
    if (user.role !== 'breeder') continue;
    const cfg = seededConfigs[user.id];
    if (!cfg) continue;

    result[user.id] = {
      sellerId: user.id,
      sellerName: user.name,
      sellerFarmName: user.farmName,
      bankAccounts: [
        {
          id: `sbank-${user.id}-1`,
          bankName: cfg.bankName,
          accountNumber: cfg.accountNumber,
          accountHolder: cfg.accountHolder,
          isVerified: true,
          isActive: true,
          verifiedAt: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso
        }
      ],
      qris: {
        id: `sqris-${user.id}-1`,
        merchantName: cfg.merchantName,
        merchantId: cfg.merchantId,
        providerName: 'Integrasi Resmi QRIS Penjual',
        verificationStatus: 'verified',
        isVerified: true,
        isActive: true,
        verifiedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso
      },
      auditLogs: [
        {
          id: `saudit-${user.id}-init`,
          sellerId: user.id,
          actorId: user.id,
          actorRole: 'seller',
          action: 'qris_verified',
          summary: `Profil rekening ${cfg.bankName} dan QRIS ${cfg.merchantName} terhubung & terverifikasi.`,
          timestamp: nowIso
        }
      ],
      updatedAt: nowIso
    };
  }
  return result;
}
