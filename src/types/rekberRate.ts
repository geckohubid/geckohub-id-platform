export interface RekberRateTier {
  id: string;
  minPrice: number;
  maxPrice: number | null;
  fee: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RekberRateGap {
  from: number;
  to: number | null;
  label: string;
}

export interface RekberRateCoverageStatus {
  isComplete: boolean;
  hasGap: boolean;
  activeCount: number;
  gaps: RekberRateGap[];
  warningMessage: string | null;
}

export type RekberRateHistoryAction = 'create' | 'update' | 'toggle_status' | 'delete';

export interface RekberRateHistoryEntry {
  id: string;
  action: RekberRateHistoryAction;
  adminId: string;
  adminName: string;
  changedAt: string;
  changedAtWib: string;
  summary: string;
  oldTier: RekberRateTier | null;
  newTier: RekberRateTier | null;
}

export function formatRekberPriceRange(minPrice: number, maxPrice: number | null): string {
  const safeMin = Math.max(0, Math.round(Number(minPrice) || 0));
  const safeMax = maxPrice === null || maxPrice === undefined ? null : Math.max(0, Math.round(Number(maxPrice)));

  if (safeMax === null) {
    return `≥ Rp${safeMin.toLocaleString('id-ID')}`;
  }

  if (safeMin === 0 && (safeMax + 1) % 1000 === 0) {
    return `< Rp${(safeMax + 1).toLocaleString('id-ID')}`;
  }

  if (safeMin >= 1_000_000 && safeMin % 1_000_000 === 0) {
    const millionUnit = safeMin / 1_000_000;
    return `Rp${millionUnit.toLocaleString('id-ID')}–${safeMax.toLocaleString('id-ID')}`;
  }

  return `Rp${safeMin.toLocaleString('id-ID')}–${safeMax.toLocaleString('id-ID')}`;
}

export function formatRekberCurrency(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `Rp${safe.toLocaleString('id-ID')}`;
}
