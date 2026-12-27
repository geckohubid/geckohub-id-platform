export type LiveStreamStatus = 'live' | 'ended';

export type LiveLifecycleStatus =
  | 'terjadwal'
  | 'menunggu_host'
  | 'sedang_berlangsung'
  | 'dijeda'
  | 'dilanjutkan'
  | 'selesai'
  | 'dibatalkan';

export type LiveScheduleCategory =
  | 'Lelang & Spill Morph'
  | 'Edukasi & Perawatan'
  | 'Breeding & Genetik'
  | 'Sharing Komunitas'
  | 'Promo Farm';

export interface LiveScheduledGuestInvite {
  id: string;
  userId?: string;
  uniqueCode?: string;
  name: string;
  farmName?: string;
  avatar?: string;
  invitedAt: string;
}

export interface LiveSchedule {
  id: string;
  title: string;
  description: string;
  category: LiveScheduleCategory | string;
  thumbnailUrl?: string;
  scheduledAt: string;
  scheduledDateWib: string;
  scheduledTimeWib: string;
  timezone: 'Asia/Jakarta';
  hostId: string;
  hostName: string;
  hostFarmName: string;
  hostUniqueCode?: string;
  hostAvatar?: string;
  status: LiveLifecycleStatus;
  invitedGuests: LiveScheduledGuestInvite[];
  saveRecordingEnabled: boolean;
  activeStreamId?: string;
  reminderCount?: number;
  revision: number;
  reminder30Sent?: boolean;
  reminder5Sent?: boolean;
  startedNotified?: boolean;
  cancelledAt?: string;
  cancelReason?: string;
  endedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LiveScheduleViewItem extends LiveSchedule {
  isOwner?: boolean;
  hasReminder?: boolean;
  isInvitedGuest?: boolean;
}

export interface LiveScheduleReminder {
  id: string;
  scheduleId: string;
  subscriberKey: string;
  userId?: string;
  userName?: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LiveNotificationType =
  | 'reminder_30m'
  | 'reminder_5m'
  | 'live_started'
  | 'schedule_updated'
  | 'schedule_cancelled'
  | 'guest_invited';

export interface LiveUserNotification {
  id: string;
  dedupeKey: string;
  subscriberKey: string;
  scheduleId: string;
  streamId?: string;
  type: LiveNotificationType;
  title: string;
  message: string;
  scheduledAt?: string;
  isRead: boolean;
  createdAt: string;
}

export type LiveActivityAction =
  | 'schedule_created'
  | 'schedule_updated'
  | 'schedule_cancelled'
  | 'status_waiting_host'
  | 'live_started'
  | 'live_paused'
  | 'live_resumed'
  | 'live_ended'
  | 'reminder_sent_30m'
  | 'reminder_sent_5m';

export interface LiveActivityLog {
  id: string;
  scheduleId?: string;
  streamId?: string;
  action: LiveActivityAction;
  status: LiveLifecycleStatus;
  actorId: string;
  actorName: string;
  detail: string;
  wibTimestamp: string;
  createdAt: string;
}

export interface LiveStreamComment {
  id: string;
  streamId: string;
  senderId: string;
  senderSessionId?: string;
  senderName: string;
  senderFarmName?: string;
  text: string;
  createdAt: string;
}

export interface LiveGuestRequest {
  sessionId: string;
  userId: string;
  userName: string;
  farmName?: string;
  requestedAt: string;
}

export interface LiveGuestParticipant {
  sessionId: string;
  userId: string;
  userName: string;
  farmName?: string;
  cameraEnabled: boolean;
  micEnabled: boolean;
  joinedAt: string;
}

export interface LiveStreamSession {
  id: string;
  title: string;
  description?: string;
  category?: string;
  thumbnailUrl?: string;
  scheduleId?: string;
  scheduleText?: string;
  hostId: string;
  hostName: string;
  hostFarmName: string;
  hostAvatar?: string;
  status: LiveStreamStatus;
  lifecycleStatus?: LiveLifecycleStatus;
  isPaused?: boolean;
  pausedAt?: string;
  resumedAt?: string;
  totalPausedMs?: number;
  allowChatWhenPaused?: boolean;
  allowGuestRejoin?: boolean;
  startedAt: string;
  endedAt?: string;
  viewerCount: number;
  likesCount: number;
  cameraEnabled: boolean;
  micEnabled: boolean;
  saveRecordingEnabled?: boolean;
  pinnedComment?: LiveStreamComment | null;
  multiGuestOpen?: boolean;
  guests?: LiveGuestParticipant[];
  invitedGuests?: LiveScheduledGuestInvite[];
}

export type LiveRecordingStatus = 'processing' | 'ready' | 'failed';

export interface LiveRecording {
  id: string;
  streamId: string;
  title: string;
  scheduleText?: string;
  hostId: string;
  hostName: string;
  hostFarmName: string;
  hostUniqueCode?: string;
  hostPhone?: string;
  hostAvatar?: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  status: LiveRecordingStatus;
  errorMessage?: string;
  fileSizeBytes?: number;
  mimeType?: 'video/mp4' | 'video/webm';
  playbackUrl?: string;
  downloadUrl?: string;
  isHiddenByAdmin?: boolean;
  adminNote?: string;
  viewerPeakCount?: number;
  likesCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface LiveUserBlock {
  id: string;
  streamId?: string;
  streamTitle?: string;
  targetSessionId?: string;
  targetUserId: string;
  targetUserName: string;
  blockedById: string;
  blockedByName: string;
  blockedByRole: 'host' | 'admin';
  reason: string;
  isActive: boolean;
  createdAt: string;
  liftedAt?: string;
}

export interface LiveUserReport {
  id: string;
  streamId: string;
  streamTitle: string;
  reportedUserId: string;
  reportedSessionId?: string;
  reportedUserName: string;
  commentId?: string;
  commentText?: string;
  reporterId: string;
  reporterName: string;
  reporterRole: 'host' | 'viewer' | 'guest';
  reason: string;
  status: 'pending' | 'resolved' | 'dismissed';
  adminNote?: string;
  actionTaken?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface LiveModerationAuditLog {
  id: string;
  streamId?: string;
  streamTitle?: string;
  action:
    | 'pin_comment'
    | 'unpin_comment'
    | 'block_user'
    | 'unblock_user'
    | 'report_user'
    | 'report_reviewed'
    | 'guest_approved'
    | 'guest_rejected'
    | 'guest_joined'
    | 'guest_removed';
  actorId: string;
  actorName: string;
  actorRole: 'host' | 'viewer' | 'guest' | 'admin';
  targetUserId?: string;
  targetUserName?: string;
  detail: string;
  createdAt: string;
}

export type LiveFaceFilterId =
  | 'none'
  | 'soft_glow'
  | 'warm_golden'
  | 'cool_crisp';

export type LivePerformanceTier = 'high' | 'balanced' | 'low' | 'filter_paused';

export interface LiveMusicTrack {
  id: string;
  title: string;
  artist: string;
  category: string;
  durationSeconds: number;
  bpm?: number;
  licenseType: string;
  licenseConfirmed: boolean;
  audioUrl: string;
  isBuiltIn?: boolean;
}

export interface BreederLivePlaylist {
  id: string;
  accountKey: string;
  ownerName: string;
  name: string;
  tracks: LiveMusicTrack[];
  createdAt: string;
  updatedAt: string;
}

export type LiveAudioPresetId =
  | 'normal'
  | 'bass_boost'
  | 'vocal'
  | 'balanced'
  | 'studio'
  | 'custom';

export type LiveAudioQualityTier = 'high' | 'balanced' | 'low';

export interface LiveAudioSettings {
  preset: LiveAudioPresetId;
  equalizerEnabled: boolean;
  bassDb: number;
  midDb: number;
  trebleDb: number;
  bassBoosterEnabled: boolean;
  bassBoostLevel: number;
  stabilizerEnabled: boolean;
  noiseReductionEnabled: boolean;
  duckingEnabled: boolean;
  micVolumePercent: number;
  musicVolumePercent: number;
}

