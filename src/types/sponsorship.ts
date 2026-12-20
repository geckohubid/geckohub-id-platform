export interface SponsorFarm {
  id: string;
  farmName: string;
  logoUrl: string;
  instagramUsername?: string;
  instagramUrl?: string;
  isActive: boolean;
  isApproved: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SponsorshipSettings {
  instagramFollowers: number;
  updatedAt: string;
}

export interface SponsorshipQuotaSummary {
  activeCount: number;
  maxQuota: number;
  remainingQuota: number;
  instagramFollowers: number;
  maxAllowedOverall: number;
}
