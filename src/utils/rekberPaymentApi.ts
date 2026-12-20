import QRCode from 'qrcode';
import {
  RekberBankAccountInfo,
  RekberBankCode,
  RekberPaymentMethod,
  RekberReceivingAccount,
  RekberSenderAccount
} from './rekberPricing';
import { RekberPaymentRequest, RekberTransaction, SenderAccountVerificationLog } from './rekberStorage';

export interface CreateRekberPaymentResponse {
  success: boolean;
  transaction?: RekberTransaction;
  paymentRequest?: RekberPaymentRequest;
  bankAccounts?: RekberReceivingAccount[];
  locked?: boolean;
  error?: string;
}

export async function fetchRekberReceivingBanks(): Promise<RekberReceivingAccount[] | null> {
  try {
    const res = await fetch(`/api/payments/rekber/banks?_ts=${Date.now()}`, {
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success || !Array.isArray(data.bankAccounts)) return null;
    return data.bankAccounts;
  } catch {
    return null;
  }
}

export async function fetchAdminReceivingAccounts(adminToken: string): Promise<{
  success: boolean;
  bankAccounts?: RekberReceivingAccount[];
  error?: string;
}> {
  const res = await fetch(`/api/admin/rekber-receiving-accounts?_ts=${Date.now()}`, {
    headers: { 'x-admin-token': adminToken },
    cache: 'no-store'
  });
  return res.json();
}

export async function updateAdminReceivingAccounts(
  adminToken: string,
  bankAccounts: Array<{
    bank: RekberBankCode;
    number: string;
    holder: string;
    isActive: boolean;
  }>
): Promise<{
  success: boolean;
  bankAccounts?: RekberReceivingAccount[];
  error?: string;
}> {
  const res = await fetch('/api/admin/rekber-receiving-accounts', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': adminToken
    },
    body: JSON.stringify({ bankAccounts })
  });
  return res.json();
}

export async function verifyAdminSenderAccount(params: {
  adminToken: string;
  orderId: string;
  basis: string;
  note?: string;
}): Promise<{
  success: boolean;
  orderId?: string;
  senderAccount?: RekberSenderAccount | null;
  receivingAccount?: RekberBankAccountInfo | null;
  verificationLog?: SenderAccountVerificationLog;
  error?: string;
}> {
  const res = await fetch(
    `/api/admin/transactions/${encodeURIComponent(params.orderId)}/verify-sender-account`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': params.adminToken
      },
      body: JSON.stringify({
        basis: params.basis,
        note: params.note
      })
    }
  );
  return res.json();
}

export async function requestRekberGatewayPayment(params: {
  orderId: string;
  method: RekberPaymentMethod;
  bankName?: RekberBankCode;
  transactionSnapshot?: RekberTransaction;
}): Promise<CreateRekberPaymentResponse> {
  const res = await fetch('/api/payments/rekber/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  const data = await res.json();
  return data;
}

export async function fetchRekberPaymentStatus(orderId: string): Promise<CreateRekberPaymentResponse> {
  const res = await fetch(`/api/payments/rekber/${encodeURIComponent(orderId)}?_ts=${Date.now()}`, {
    cache: 'no-store'
  });
  return res.json();
}

export async function confirmRekberGatewayPayment(params: {
  orderId: string;
  method: RekberPaymentMethod;
  bankName?: RekberBankCode;
  amount: number;
  gatewayRef?: string;
}): Promise<CreateRekberPaymentResponse> {
  const res = await fetch(`/api/payments/rekber/${encodeURIComponent(params.orderId)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  return res.json();
}

export async function generateDynamicQrisDataUrl(qrisString: string, size = 256): Promise<string> {
  return QRCode.toDataURL(qrisString, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0a0a0a',
      light: '#ffffff'
    }
  });
}
