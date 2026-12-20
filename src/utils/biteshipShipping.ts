/**
 * Biteship Official Maps, Rates & Audit Log Client
 * Menggunakan endpoint backend yang terhubung langsung ke Biteship API (tanpa tarif statis/simulasi).
 */

export interface BiteshipArea {
  id: string;
  name: string;
  country_name?: string;
  country_code?: string;
  administrative_division_level_1_name?: string;
  administrative_division_level_1_type?: string;
  administrative_division_level_2_name?: string;
  administrative_division_level_2_type?: string;
  administrative_division_level_3_name?: string;
  administrative_division_level_3_type?: string;
  postal_code?: number | string;
}

export interface BiteshipCourierRate {
  id: string;
  courier: string;
  courierCode: string;
  service: string;
  serviceName: string;
  description: string;
  price: number;
  currency?: string;
  etd: string;
  shipmentFee?: number;
  insuranceFee?: number;
  cashOnDeliveryFee?: number;
  surcharge?: number;
  discount?: number;
  tax?: number;
  isCustomRate?: boolean;
  availableForCod?: boolean;
  availableForInsurance?: boolean;
  availableForPod?: boolean;
  serviceType?: string;
  shippingType?: string;
  isAnimalSafe?: boolean;
  type?: string;
}

export interface BiteshipShippingAuditDiscrepancy {
  courierCode: string;
  courierServiceCode: string;
  apiPrice: number;
  expectedCourierPrice: number;
  difference: number;
  notes?: string;
  reportedAt: string;
}

export interface BiteshipShippingAuditLog {
  id: string;
  createdAt: string;
  endpoint: string;
  originInput: string;
  destinationInput: string;
  originAreaId: string | null;
  originAreaName: string | null;
  destinationAreaId: string | null;
  destinationAreaName: string | null;
  mapsOriginResponse?: unknown;
  mapsDestinationResponse?: unknown;
  requestPayload: unknown;
  httpStatus: number;
  apiSuccess: boolean;
  apiCode?: number | string | null;
  apiError?: string | null;
  rawResponse: unknown;
  rateCount: number;
  discrepancyReport?: BiteshipShippingAuditDiscrepancy | null;
}

export interface BiteshipRatesRequestItem {
  name: string;
  description?: string;
  value: number;
  weight: number;
  quantity: number;
  length?: number;
  width?: number;
  height?: number;
}

export interface BiteshipRatesApiResponse {
  success: boolean;
  provider?: string;
  endpoint?: string;
  code?: number | string;
  error?: string;
  estimationNotice?: string;
  originArea?: { id: string; name: string };
  destinationArea?: { id: string; name: string };
  requestSummary?: {
    totalWeightGrams: number;
    volumetricWeightGrams: number;
    totalQuantity: number;
    items: BiteshipRatesRequestItem[];
  };
  hasCustomRateOrAdjustments?: boolean;
  auditLogId?: string;
  auditLog?: BiteshipShippingAuditLog;
  rates?: BiteshipCourierRate[];
}

function stripLimitError(err?: string): string | undefined {
  if (!err) return undefined;
  if (/daily\s*limit|limit\s*exceeded|rate\s*limit|too\s*many\s*requests/i.test(err)) {
    return undefined;
  }
  return err;
}

export async function fetchBiteshipAreas(
  input: string
): Promise<{ success: boolean; areas: BiteshipArea[]; error?: string }> {
  const trimmed = (input || '').trim();
  if (trimmed.length < 2) {
    return { success: true, areas: [] };
  }

  try {
    const res = await fetch(`/api/shipping/areas?input=${encodeURIComponent(trimmed)}`);
    const json = await res.json();
    return {
      success: Boolean(json?.success),
      areas: Array.isArray(json?.areas) ? json.areas : [],
      error: stripLimitError(json?.error)
    };
  } catch (err: any) {
    return {
      success: false,
      areas: [],
      error: stripLimitError(err?.message) || 'Gagal menghubungi server pencarian wilayah.'
    };
  }
}

export async function fetchBiteshipRates(payload: {
  origin?: string;
  destination?: string;
  origin_area_id?: string;
  origin_area_name?: string;
  destination_area_id?: string;
  destination_area_name?: string;
  weight?: number;
  length?: number;
  width?: number;
  height?: number;
  quantity?: number;
  value?: number;
  items?: BiteshipRatesRequestItem[];
  couriers?: string;
}): Promise<BiteshipRatesApiResponse> {
  try {
    const res = await fetch('/api/shipping/rates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = (await res.json()) as BiteshipRatesApiResponse;
    return {
      ...json,
      error: stripLimitError(json?.error)
    };
  } catch (err: any) {
    return {
      success: false,
      error: stripLimitError(err?.message) || 'Gagal menghubungi server cek ongkir.'
    };
  }
}

export async function fetchShippingAuditLogs(): Promise<BiteshipShippingAuditLog[]> {
  try {
    const res = await fetch('/api/shipping/audit-logs');
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json?.logs) ? json.logs : [];
  } catch {
    return [];
  }
}

export async function reportShippingDiscrepancy(payload: {
  auditLogId: string;
  courierCode: string;
  courierServiceCode: string;
  apiPrice: number;
  expectedCourierPrice: number;
  notes?: string;
}): Promise<{ success: boolean; log?: BiteshipShippingAuditLog; error?: string }> {
  try {
    const res = await fetch('/api/shipping/audit-logs/discrepancy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await res.json();
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Gagal mengirim laporan perbedaan tarif.'
    };
  }
}

export const DEFAULT_EXPEDITION_COURIERS: BiteshipCourierRate[] = [
  {
    id: 'default-tiki-ons',
    courier: 'Over Night Service (TIKI)',
    courierCode: 'tiki',
    service: 'ONS',
    serviceName: '',
    description: '',
    price: 0,
    etd: '1 Hari',
    isAnimalSafe: false
  },
  {
    id: 'default-tiki-dat',
    courier: 'Reguler (TIKI)',
    courierCode: 'tiki',
    service: 'DAT',
    serviceName: '',
    description: '',
    price: 0,
    etd: '2 Hari',
    isAnimalSafe: false
  }
];

export function buildMergedCourierList(
  liveRates: BiteshipCourierRate[]
): BiteshipCourierRate[] {
  if (!Array.isArray(liveRates) || liveRates.length === 0) {
    return DEFAULT_EXPEDITION_COURIERS;
  }

  return DEFAULT_EXPEDITION_COURIERS.map((tpl): BiteshipCourierRate | null => {
    const match =
      liveRates.find((r) => {
        const code = (r.courierCode || '').toLowerCase();
        const srv = (r.service || '').toLowerCase();
        if (code !== 'tiki') return false;
        if (tpl.service === 'ONS') {
          return srv === 'ons' || srv.includes('ons');
        }
        if (tpl.service === 'DAT') {
          return srv === 'dat' || srv.includes('dat');
        }
        return false;
      }) ||
      (tpl.service === 'DAT'
        ? liveRates.find((r) => {
            const code = (r.courierCode || '').toLowerCase();
            const srv = (r.service || '').toLowerCase();
            return code === 'tiki' && (srv === 'reg' || srv === 'reguler');
          })
        : undefined);

    if (match) {
      return {
        ...match,
        id: tpl.id,
        courier: tpl.courier,
        serviceName: '',
        description: '',
        isAnimalSafe: false
      };
    }
    return null;
  }).filter((item): item is BiteshipCourierRate => item !== null);
}

export function formatShortCourierLabel(
  rate: Pick<BiteshipCourierRate, 'courier' | 'service' | 'courierCode'>
): string {
  const srv = (rate.service || '').toLowerCase();
  const courier = (rate.courier || '').toLowerCase();
  if (srv === 'ons' || srv.includes('ons') || courier.includes('over night')) {
    return 'ONS TIKI';
  }
  if (srv === 'dat' || srv === 'reg' || srv === 'reguler' || courier.includes('reguler')) {
    return 'Reguler TIKI';
  }
  return rate.courier;
}


