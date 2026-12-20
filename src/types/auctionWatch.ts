export type AuctionBidFrequency = 'instant' | 'summary';

export type AuctionNotificationEventType =
  | 'new_bid'
  | 'bid_summary'
  | 'last_hour'
  | 'auction_ended';

export type AuctionDeliveryStatus =
  | 'queued'
  | 'processing'
  | 'confirmed_push'
  | 'pending_in_app_ack'
  | 'confirmed_in_app'
  | 'failed';

export interface AuctionWatchPreferences {
  userId: string;
  notifyNewBid: boolean;
  notifyLastHour: boolean;
  notifyAuctionEnded: boolean;
  bidFrequency: AuctionBidFrequency;
  updatedAt: string;
}

export interface WatchedAuctionRecord {
  id: string;
  userId: string;
  geckoId: string;
  auctionTitle: string;
  sellerName?: string;
  endTime: number;
  currentBid: number;
  bidCount: number;
  status: 'active' | 'ended';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastInstantBidSentAtMs?: number;
  lastSummarySentAtMs?: number;
  pendingBidCount?: number;
  pendingLatestBidAmount?: number;
  pendingWindowStartedAtMs?: number;
  lastHourNotifiedForEndTime?: number;
  endedNotifiedAtMs?: number;
}

export interface ServerAuctionSnapshot {
  geckoId: string;
  title: string;
  endTime: number;
  currentBid: number;
  bidCount: number;
  status: 'active' | 'ended';
  updatedAtMs: number;
}

export interface AuctionNotificationJob {
  id: string;
  userId: string;
  geckoId: string;
  eventType: AuctionNotificationEventType;
  title: string;
  body: string;
  dedupeKey: string;
  status: 'queued' | 'processing' | 'delivered' | 'failed';
  attempts: number;
  maxAttempts: number;
  createdAt: string;
  scheduledForMs: number;
  deliveredAt?: string;
  deliveryChannel?: 'web_push' | 'in_app' | 'web_push+in_app';
  lastError?: string;
}

export interface AuctionUserNotification {
  id: string;
  jobId: string;
  userId: string;
  geckoId: string;
  eventType: AuctionNotificationEventType;
  title: string;
  body: string;
  dedupeKey: string;
  deliveryStatus: AuctionDeliveryStatus;
  confirmedAt?: string;
  createdAt: string;
  isRead: boolean;
}

export interface AuctionPushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: string;
  updatedAt: string;
}
