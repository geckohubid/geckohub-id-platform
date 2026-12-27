export type GeckoSpecies = 'Leopard Gecko' | 'Crested Gecko' | 'African Fat Tail' | 'Tokay Gecko';

export type GeckoGender = 'Male' | 'Female' | 'TSF (Temp Sexed Female)' | 'TSM (Temp Sexed Male)' | 'Unsexed';

export interface BidRecord {
  id: string;
  bidder: string;
  amount: number;
  time: string;
  isAutoBid?: boolean;
}

export interface BuyerReview {
  id: string;
  farmName: string;
  reviewerName: string;
  reviewerUserId?: string;
  rating: number; // 1 to 5
  date: string;
  geckoName?: string;
  comment: string;
  image?: string;
  verifiedPurchase?: boolean;
}

export interface SellerInfo {
  name: string;
  location: string;
  rating: number;
  dealsCount: number;
  verified: boolean;
  phone: string;
  farmName: string;
  joinDate?: string;
  createdAt?: string;
  accountCreatedAt?: string;
  totalSales?: number;
  specialty?: string;
  bio?: string;
  positiveReviewPercent?: number;
  instagram?: string;
  youtube?: string;
  tiktok?: string;
  facebook?: string;
  warrantyTerms?: string;
  avatar?: string;
  coverImage?: string;
  uniqueCode?: string;
}

export interface HealthInfo {
  tail: 'Utuh & Mulus' | 'Regen Mulus';
  condition: 'Sehat & Aktif' | 'Makan Lahap';
  mbd: boolean;
  enigmaSyndrome: boolean;
  notes?: string;
}

export interface AuctionDetails {
  openBid: number;
  nextBid: number; // Kelipatan bid
  buyItNow?: number;
  currentBid: number;
  highestBidder?: string;
  endTime: number; // Unix timestamp in ms
  bids: BidRecord[];
  antiSniperTriggered: boolean;
  status: 'active' | 'ended' | 'completed';
  winner?: string;
}

export type ProductStatusCode = 'available' | 'sold';

export interface ProductStatusRecord {
  geckoId: string;
  productName: string;
  morph?: string;
  species?: string;
  price?: number;
  image?: string;
  sellerId?: string;
  sellerName: string;
  sellerFarmName: string;
  sellerUniqueCode?: string;
  status: ProductStatusCode;
  soldAt?: string;
  soldAtWib?: string;
  reactivatedAt?: string;
  reactivatedAtWib?: string;
  updatedAt: string;
  updatedAtWib: string;
  updatedByRole: 'seller' | 'admin';
  updatedById: string;
  updatedByName: string;
  updatedByAccountLabel: string;
  note?: string;
}

export interface ProductStatusHistoryEntry {
  id: string;
  geckoId: string;
  productName: string;
  morph?: string;
  species?: string;
  price?: number;
  sellerId?: string;
  sellerName: string;
  sellerFarmName: string;
  previousStatus: ProductStatusCode;
  newStatus: ProductStatusCode;
  changedAt: string;
  changedAtWib: string;
  actorRole: 'seller' | 'admin';
  actorId: string;
  actorName: string;
  actorAccountLabel: string;
  note?: string;
}

export interface GeckoItem {
  id: string;
  name: string;
  species: GeckoSpecies;
  morph: string;
  type: 'marketplace' | 'auction';
  price: number; // fixed price for marketplace or current price for auction
  image: string;
  secondaryImages?: string[];
  seller: SellerInfo;
  gender: GeckoGender;
  weight: number; // in grams
  dob: string; // e.g. "Juni 2024"
  parents: string; // Lineage / bloodline (e.g., Steve Sykes x Geckoboa)
  diet: string;
  health: HealthInfo;
  auctionDetails?: AuctionDetails;
  description: string;
  location: string;
  isStaffPick?: boolean;
  isSold?: boolean;
  productStatus?: ProductStatusCode;
  soldAt?: string;
  statusUpdatedAt?: string;
  createdAt: number;
  bumpedAt?: number;
}

export function isGeckoSold(
  gecko?: Pick<GeckoItem, 'isSold' | 'productStatus'> | null
): boolean {
  if (!gecko) return false;
  return Boolean(gecko.isSold || gecko.productStatus === 'sold');
}

export interface CartItem {
  gecko: GeckoItem;
  quantity: number;
}

export type { UserAccount } from './user';
