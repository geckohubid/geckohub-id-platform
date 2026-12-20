export type RekberPaymentMethod = 'qris' | 'bank';

export type RekberBankCode = 'BCA' | 'BRI' | 'BNI' | 'Mandiri';

export interface RekberBankAccountInfo {
  bank: RekberBankCode;
  number: string;
  holder: string;
}

export interface RekberReceivingAccount extends RekberBankAccountInfo {
  isActive: boolean;
  updatedAt?: string;
}

export interface RekberSenderAccount {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export const GECKOHUB_REKBER_BANKS: Record<RekberBankCode, RekberBankAccountInfo> = {
  BCA: { bank: 'BCA', number: '849022194401', holder: 'PT GeckoHub Digital Indonesia' },
  BRI: { bank: 'BRI', number: '034101008829503', holder: 'PT GeckoHub Digital Indonesia' },
  BNI: { bank: 'BNI', number: '1184772091', holder: 'PT GeckoHub Digital Indonesia' },
  Mandiri: { bank: 'Mandiri', number: '1440021988304', holder: 'PT GeckoHub Digital Indonesia' }
};

export const GECKOHUB_REKBER_BANK_LIST: RekberBankCode[] = ['BCA', 'BRI', 'BNI', 'Mandiri'];

export function createDefaultReceivingAccounts(): RekberReceivingAccount[] {
  const nowIso = new Date().toISOString();
  return GECKOHUB_REKBER_BANK_LIST.map((code) => ({
    ...GECKOHUB_REKBER_BANKS[code],
    isActive: true,
    updatedAt: nowIso
  }));
}

export interface RekberPricingInput {
  subtotal?: number;
  shippingFee?: number;
  rekberFee?: number;
  serviceFee?: number;
}

export interface RekberPricingBreakdown {
  subtotal: number;
  shippingFee: number;
  rekberFee: number;
  serviceFee: number;
  totalAmount: number;
}

function sanitizeAmount(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num);
}

/**
 * Sumber perhitungan tunggal (Single Source of Truth) untuk seluruh rincian pembayaran,
 * halaman QRIS / Transfer Bank, Payment Gateway, dan catatan Admin Rekber & Marketplace.
 */
export function calculateRekberPaymentTotals(input: RekberPricingInput): RekberPricingBreakdown {
  const subtotal = sanitizeAmount(input.subtotal);
  const shippingFee = sanitizeAmount(input.shippingFee);
  const rekberFee = sanitizeAmount(input.rekberFee);
  const serviceFee = sanitizeAmount(input.serviceFee);
  const totalAmount = subtotal + shippingFee + rekberFee + serviceFee;

  return {
    subtotal,
    shippingFee,
    rekberFee,
    serviceFee,
    totalAmount
  };
}

export interface PaymentLockCheckable {
  step?: number;
  status?: string;
  buyerHasConfirmedPaid?: boolean;
  paymentStatus?: string;
  paymentLocked?: boolean;
}

/**
 * Mengunci nominal transaksi agar tidak dapat diubah setelah pembayaran dikonfirmasi / lunas.
 */
export function isTransactionPaymentLocked(tx?: PaymentLockCheckable | null): boolean {
  if (!tx) return false;
  if (tx.paymentLocked) return true;
  if (tx.paymentStatus === 'paid') return true;
  if (tx.buyerHasConfirmedPaid) return true;
  if (Number(tx.step || 1) >= 2) return true;
  if (
    tx.status === 'checking' ||
    tx.status === 'processing' ||
    tx.status === 'shipped' ||
    tx.status === 'disbursing' ||
    tx.status === 'completed'
  ) {
    return true;
  }
  return false;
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
 * Membentuk payload EMVCo Dynamic QRIS sesuai standar BI QRIS dengan Tag 54 (nominal otomatis)
 * sehingga pengguna tidak perlu mengetik nominal pembayaran secara manual.
 */
export function buildDynamicQrisPayload(params: {
  orderId: string;
  amount: number;
  merchantName?: string;
  merchantCity?: string;
  gatewayRef?: string;
}): string {
  const safeAmount = sanitizeAmount(params.amount);
  const cleanOrderId = String(params.orderId || 'GH-ORDER')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .slice(0, 20) || 'GH-ORDER';
  const cleanMerchant = (params.merchantName || 'GECKOHUB.ID REKBER')
    .toUpperCase()
    .replace(/[^A-Z0-9 ._-]/g, '')
    .slice(0, 25);
  const cleanCity = (params.merchantCity || 'MALANG')
    .toUpperCase()
    .replace(/[^A-Z0-9 ._-]/g, '')
    .slice(0, 15);
  const cleanRef = (params.gatewayRef || cleanOrderId)
    .replace(/[^a-zA-Z0-9-]/g, '')
    .slice(0, 25);

  const merchantAccount26 =
    formatTlv('00', 'ID.CO.GECKOHUB.WWW') +
    formatTlv('01', '9360091408222933170') +
    formatTlv('02', 'GECKOHUB001') +
    formatTlv('03', 'UMI');

  const additionalData62 =
    formatTlv('01', cleanOrderId) +
    formatTlv('05', cleanRef);

  const bodyWithoutCrc =
    formatTlv('00', '01') +
    formatTlv('01', '12') + // 12 = Dynamic QRIS (nominal terkunci di Tag 54)
    formatTlv('26', merchantAccount26) +
    formatTlv('52', '5999') +
    formatTlv('53', '360') + // IDR
    formatTlv('54', String(safeAmount)) +
    formatTlv('58', 'ID') +
    formatTlv('59', cleanMerchant) +
    formatTlv('60', cleanCity) +
    formatTlv('61', '65111') +
    formatTlv('62', additionalData62) +
    '6304';

  const crc = computeCrc16Ccitt(bodyWithoutCrc);
  return `${bodyWithoutCrc}${crc}`;
}
