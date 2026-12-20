import { SellerInfo } from '../types/gecko';
import { RekberPaymentMethod } from './rekberPricing';
import { RekberPaymentRequest, RekberTransaction } from './rekberStorage';
import {
  hasConfiguredPaymentMethods,
  loadSellerPaymentProfileBackup,
  mergeSellerPaymentRestorePayload,
  saveSellerPaymentProfileBackup,
  SellerLookupHints
} from './sellerPaymentBackup';
import {
  MarketplaceOrderStatus,
  PublicSellerCheckoutMethods,
  SellerPaymentProfile
} from './sellerPaymentConfig';

export interface BreederAuthCredentials {
  uniqueCode?: string;
  phone?: string;
  farmName?: string;
  name?: string;
  adminToken?: string;
}

function hintsFrom(sellerIdentifier: string, auth?: BreederAuthCredentials): SellerLookupHints {
  return {
    sellerId: sellerIdentifier,
    uniqueCode: auth?.uniqueCode,
    farmName: auth?.farmName,
    name: auth?.name
  };
}

function buildSellerHeaders(auth?: BreederAuthCredentials): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (auth?.adminToken) {
    headers['x-admin-token'] = auth.adminToken;
  }
  if (auth?.uniqueCode) {
    headers['x-breeder-code'] = auth.uniqueCode;
  }
  if (auth?.phone) {
    headers['x-breeder-phone'] = auth.phone;
  }
  if (auth?.farmName) {
    headers['x-breeder-farm'] = auth.farmName;
  }
  if (auth?.name) {
    headers['x-breeder-name'] = auth.name;
  }
  return headers;
}

export function authFromSellerInfo(
  seller?: SellerInfo | null,
  currentBreeder?: SellerInfo | null,
  adminToken?: string
): BreederAuthCredentials {
  const source = currentBreeder || seller;
  return {
    uniqueCode: source?.uniqueCode,
    phone: source?.phone,
    farmName: source?.farmName,
    name: source?.name,
    adminToken
  };
}

export async function restoreSellerPaymentProfile(
  sellerIdentifier: string,
  backupProfile: SellerPaymentProfile,
  auth: BreederAuthCredentials
): Promise<{
  success: boolean;
  profile?: SellerPaymentProfile;
  error?: string;
}> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/restore`,
    {
      method: 'POST',
      headers: buildSellerHeaders(auth),
      body: JSON.stringify(mergeSellerPaymentRestorePayload(backupProfile))
    }
  );
  const data = await res.json();
  if (data?.success && data.profile && hasConfiguredPaymentMethods(data.profile)) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth));
  }
  return data;
}

export async function fetchSellerPaymentProfile(
  sellerIdentifier: string,
  auth: BreederAuthCredentials
): Promise<{
  success: boolean;
  profile?: SellerPaymentProfile;
  error?: string;
}> {
  const params = new URLSearchParams();
  if (auth.farmName) params.set('farmName', auth.farmName);
  if (auth.name) params.set('name', auth.name);
  params.set('_ts', String(Date.now()));

  const hints = hintsFrom(sellerIdentifier, auth);
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile?${params.toString()}`,
    {
      headers: buildSellerHeaders(auth),
      cache: 'no-store'
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    if (hasConfiguredPaymentMethods(data.profile)) {
      saveSellerPaymentProfileBackup(data.profile, hints);
    } else {
      const backup = loadSellerPaymentProfileBackup(hints);
      if (backup && hasConfiguredPaymentMethods(backup)) {
        try {
          const restored = await restoreSellerPaymentProfile(sellerIdentifier, backup, auth);
          if (restored?.success && restored.profile) {
            return restored;
          }
        } catch {
          // Kembalikan backup agar UI penjual tetap menampilkan rekening & QRIS tersimpan
        }
        return { success: true, profile: backup };
      }
    }
  }
  return data;
}

export async function syncCurrentBreederPaymentBackup(
  breeder?: SellerInfo | null
): Promise<void> {
  if (!breeder) return;
  const sellerIdentifier = breeder.uniqueCode || breeder.farmName || breeder.name;
  if (!sellerIdentifier) return;
  try {
    await fetchSellerPaymentProfile(sellerIdentifier, authFromSellerInfo(breeder, breeder));
  } catch {
    // Abaikan kesalahan sinkronisasi latar belakang
  }
}

export async function addSellerBankAccount(
  sellerIdentifier: string,
  payload: { bankName: string; accountNumber: string; accountHolder: string },
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/banks`,
    {
      method: 'POST',
      headers: buildSellerHeaders(auth),
      body: JSON.stringify(payload)
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth));
  }
  return data;
}

export async function updateSellerBankAccount(
  sellerIdentifier: string,
  bankId: string,
  payload: { bankName: string; accountNumber: string; accountHolder: string },
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/banks/${encodeURIComponent(bankId)}`,
    {
      method: 'PUT',
      headers: buildSellerHeaders(auth),
      body: JSON.stringify(payload)
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth));
  }
  return data;
}

export async function deleteSellerBankAccount(
  sellerIdentifier: string,
  bankId: string,
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/banks/${encodeURIComponent(bankId)}`,
    {
      method: 'DELETE',
      headers: buildSellerHeaders(auth)
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth), {
      allowEmptyOverwrite: true
    });
  }
  return data;
}

export async function verifySellerBankAccount(
  sellerIdentifier: string,
  bankId: string,
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/banks/${encodeURIComponent(bankId)}/verify`,
    {
      method: 'POST',
      headers: buildSellerHeaders(auth)
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth));
  }
  return data;
}

export async function toggleSellerBankAccount(
  sellerIdentifier: string,
  bankId: string,
  isActive: boolean,
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/banks/${encodeURIComponent(bankId)}/toggle`,
    {
      method: 'PATCH',
      headers: buildSellerHeaders(auth),
      body: JSON.stringify({ isActive })
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth));
  }
  return data;
}

export async function upsertSellerQrisConfig(
  sellerIdentifier: string,
  payload: { merchantName: string; merchantId: string; providerName?: string },
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/qris`,
    {
      method: 'PUT',
      headers: buildSellerHeaders(auth),
      body: JSON.stringify(payload)
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth));
  }
  return data;
}

export async function verifySellerQrisConfig(
  sellerIdentifier: string,
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/qris/verify`,
    {
      method: 'POST',
      headers: buildSellerHeaders(auth)
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth));
  }
  return data;
}

export async function toggleSellerQrisConfig(
  sellerIdentifier: string,
  isActive: boolean,
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/qris/toggle`,
    {
      method: 'PATCH',
      headers: buildSellerHeaders(auth),
      body: JSON.stringify({ isActive })
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth));
  }
  return data;
}

export async function deleteSellerQrisConfig(
  sellerIdentifier: string,
  auth: BreederAuthCredentials
): Promise<{ success: boolean; profile?: SellerPaymentProfile; error?: string }> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/payment-profile/qris`,
    {
      method: 'DELETE',
      headers: buildSellerHeaders(auth)
    }
  );
  const data = await res.json();
  if (data?.success && data.profile) {
    saveSellerPaymentProfileBackup(data.profile, hintsFrom(sellerIdentifier, auth), {
      allowEmptyOverwrite: true
    });
  }
  return data;
}

export async function fetchPublicSellerCheckoutMethods(params: {
  sellerId?: string;
  sellerFarmName?: string;
  sellerName?: string;
}): Promise<{
  success: boolean;
  methods?: PublicSellerCheckoutMethods;
  error?: string;
}> {
  const target = params.sellerId || params.sellerFarmName || params.sellerName || 'seller';
  const query = new URLSearchParams();
  if (params.sellerFarmName) query.set('sellerFarmName', params.sellerFarmName);
  if (params.sellerName) query.set('sellerName', params.sellerName);
  query.set('_ts', String(Date.now()));

  const res = await fetch(
    `/api/sellers/${encodeURIComponent(target)}/checkout-methods?${query.toString()}`,
    { cache: 'no-store' }
  );
  return res.json();
}

export interface MarketplacePaymentResponse {
  success: boolean;
  locked?: boolean;
  transaction?: RekberTransaction;
  paymentRequest?: RekberPaymentRequest;
  sellerMethods?: PublicSellerCheckoutMethods;
  error?: string;
}

export async function createMarketplacePaymentRequest(params: {
  orderId: string;
  method: RekberPaymentMethod;
  bankId?: string;
  transactionSnapshot?: RekberTransaction;
}): Promise<MarketplacePaymentResponse> {
  const res = await fetch('/api/payments/marketplace/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  return res.json();
}

export async function fetchMarketplacePaymentStatus(
  orderId: string
): Promise<MarketplacePaymentResponse> {
  const res = await fetch(`/api/payments/marketplace/${encodeURIComponent(orderId)}?_ts=${Date.now()}`, {
    cache: 'no-store'
  });
  return res.json();
}

export async function confirmMarketplacePayment(params: {
  orderId: string;
  method: RekberPaymentMethod;
  bankId?: string;
  amount: number;
  gatewayRef?: string;
}): Promise<MarketplacePaymentResponse> {
  const res = await fetch(`/api/payments/marketplace/${encodeURIComponent(params.orderId)}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  return res.json();
}

export async function updateSellerMarketplaceOrderStatus(
  sellerIdentifier: string,
  orderId: string,
  status: MarketplaceOrderStatus,
  auth: BreederAuthCredentials,
  note?: string
): Promise<{
  success: boolean;
  transaction?: RekberTransaction;
  error?: string;
}> {
  const res = await fetch(
    `/api/sellers/${encodeURIComponent(sellerIdentifier)}/marketplace-orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      headers: buildSellerHeaders(auth),
      body: JSON.stringify({ status, note })
    }
  );
  return res.json();
}
