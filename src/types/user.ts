import { AccountRestrictionStatus } from './blacklistHistory';

export interface UserAccount {
  id: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  role: 'Breeder' | 'Buyer' | 'Bidder' | 'Admin' | 'breeder' | 'buyer' | 'admin';
  farmName?: string;
  location: string;
  joinDate: string;
  createdAt?: string;
  accountCreatedAt?: string;
  isBlacklisted: boolean;
  blacklistReason?: string;
  blacklistedAt?: string;
  restrictionStatus?: AccountRestrictionStatus;
  restrictionUntil?: string;
  blacklistUpdatedAt?: string;
  dealsCount?: number;
  listingsCount?: number;
  bidsCount?: number;
  rating?: number;
  verified?: boolean;
  notes?: string;
  uniqueCode?: string;
  avatar?: string;
  instagram?: string;
  youtube?: string;
  tiktok?: string;
  facebook?: string;
}
