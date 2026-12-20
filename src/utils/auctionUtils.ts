import { GeckoItem } from '../types/gecko';
import { RekberTransaction, deriveTransactionStatus } from './rekberStorage';

export const ONE_HOUR_MS = 3600000;

export type AuctionSubFilter = 'newest' | 'ending_soon' | 'history';

export type AuctionFinalStatusCode = 'MENUNGGU PEMBAYARAN' | 'TIDAK TERJUAL' | 'TERJUAL';

export function deduplicateGeckosById(items: GeckoItem[]): GeckoItem[] {
  const seen = new Set<string>();
  const unique: GeckoItem[] = [];
  for (const item of items) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
}

export function getValidWinnerHandle(gecko: GeckoItem): string {
  const auction = gecko.auctionDetails;
  if (gecko.type !== 'auction' || !auction) return '';

  const bids = Array.isArray(auction.bids) ? auction.bids : [];
  if (bids.length === 0) return '';

  const candidate = (auction.winner || auction.highestBidder || bids[bids.length - 1]?.bidder || '')
    .trim()
    .replace(/^@+/, '');

  if (!candidate) return '';
  const lower = candidate.toLowerCase();
  if (lower.includes('belum ada')) return '';

  return candidate;
}

export function hasValidAuctionBid(gecko: GeckoItem): boolean {
  return Boolean(getValidWinnerHandle(gecko));
}

export function isAuctionListingEnded(gecko: GeckoItem, serverNowMs: number): boolean {
  if (gecko.type !== 'auction' || !gecko.auctionDetails) return false;
  const { status, buyItNow, currentBid, endTime } = gecko.auctionDetails;
  if (status === 'ended' || status === 'completed') return true;
  if (buyItNow && currentBid >= buyItNow) return true;
  if (!endTime || endTime <= serverNowMs) return true;
  return false;
}

export function getAuctionRemainingMs(gecko: GeckoItem, serverNowMs: number): number {
  if (gecko.type !== 'auction' || !gecko.auctionDetails) return 0;
  if (isAuctionListingEnded(gecko, serverNowMs)) return 0;
  return Math.max(0, gecko.auctionDetails.endTime - serverNowMs);
}

export function isAuctionEndingSoon(gecko: GeckoItem, serverNowMs: number): boolean {
  const remainingMs = getAuctionRemainingMs(gecko, serverNowMs);
  return remainingMs > 0 && remainingMs <= ONE_HOUR_MS;
}

function normalizeText(value?: string): string {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isMatchingAuctionTransaction(gecko: GeckoItem, tx: RekberTransaction): boolean {
  if (!tx) return false;
  if (tx.geckoId && tx.geckoId === gecko.id) return true;

  const isAuctionTx = tx.sourceType === 'lelang' || (!tx.sourceType && Number(tx.rekberFee || 0) > 0);
  if (!isAuctionTx) return false;

  const targetName = normalizeText(gecko.name);
  if (!targetName) return false;
  const txNames = Array.isArray(tx.geckoNames) ? tx.geckoNames.map(normalizeText) : [];
  if (!txNames.includes(targetName)) return false;

  const txSeller = normalizeText(tx.sellerFarmName || tx.sellerName);
  if (!txSeller) return true;
  const geckoFarm = normalizeText(gecko.seller?.farmName);
  const geckoSellerName = normalizeText(gecko.seller?.name);
  return txSeller === geckoFarm || txSeller === geckoSellerName;
}

export function isAuctionTransactionCompleted(
  gecko: GeckoItem,
  transactions: RekberTransaction[]
): boolean {
  if (!Array.isArray(transactions) || transactions.length === 0) return false;
  return transactions.some((tx) => {
    if (!isMatchingAuctionTransaction(gecko, tx)) return false;
    const derived = deriveTransactionStatus(tx);
    return derived === 'completed' || tx.status === 'completed' || Number(tx.step || 1) >= 6;
  });
}

export function deriveAuctionFinalStatus(
  gecko: GeckoItem,
  transactions: RekberTransaction[]
): AuctionFinalStatusCode {
  if (!hasValidAuctionBid(gecko)) {
    return 'TIDAK TERJUAL';
  }
  if (isAuctionTransactionCompleted(gecko, transactions)) {
    return 'TERJUAL';
  }
  return 'MENUNGGU PEMBAYARAN';
}

export function partitionAndSortAuctions(
  items: GeckoItem[],
  serverNowMs: number
): {
  newestAuctions: GeckoItem[];
  endingSoonAuctions: GeckoItem[];
  auctionHistory: GeckoItem[];
} {
  const uniqueAuctions = deduplicateGeckosById(items).filter(
    (g) => g.type === 'auction' && Boolean(g.auctionDetails)
  );

  const active: GeckoItem[] = [];
  const ended: GeckoItem[] = [];

  for (const g of uniqueAuctions) {
    if (isAuctionListingEnded(g, serverNowMs)) {
      ended.push(g);
    } else {
      active.push(g);
    }
  }

  // Lelang Terbaru: aktif, termasuk > 1 jam, urutkan hasil UP / publikasi terbaru (descending)
  const newestAuctions = [...active].sort((a, b) => {
    const rankA = a.bumpedAt || a.createdAt || 0;
    const rankB = b.bumpedAt || b.createdAt || 0;
    if (rankB !== rankA) return rankB - rankA;
    return (b.auctionDetails?.endTime || 0) - (a.auctionDetails?.endTime || 0);
  });

  // Lelang Mau Berakhir: hanya aktif dengan sisa waktu <= 1 jam (<= 3.600.000 ms), urutkan sisa waktu paling sedikit di atas
  const endingSoonAuctions = active
    .filter((g) => isAuctionEndingSoon(g, serverNowMs))
    .sort((a, b) => {
      const remA = getAuctionRemainingMs(a, serverNowMs);
      const remB = getAuctionRemainingMs(b, serverNowMs);
      if (remA !== remB) return remA - remB;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  // Riwayat Lelang: lelang yang sudah berakhir / selesai, urutkan yang paling baru berakhir di atas
  const auctionHistory = [...ended].sort((a, b) => {
    const endDiff = (b.auctionDetails?.endTime || 0) - (a.auctionDetails?.endTime || 0);
    if (endDiff !== 0) return endDiff;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  return {
    newestAuctions,
    endingSoonAuctions,
    auctionHistory
  };
}
