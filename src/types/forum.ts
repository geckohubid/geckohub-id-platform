export type ForumCategory = 'event' | 'diskusi' | 'pengumuman';

export type ForumEventType =
  | 'Event Gecko'
  | 'Expo & Pameran Reptil'
  | 'Gathering Komunitas'
  | 'Kontes Gecko'
  | 'Jadwal Kegiatan Komunitas';

export type ForumEventStatus = 'approved' | 'pending' | 'rejected';

export type EventPaymentMethod = 'qris' | 'bank';

export type EventBankName = 'BCA' | 'BRI' | 'BNI' | 'Mandiri';

export type EventPaymentStatus = 'unpaid' | 'pending_verification' | 'paid' | 'rejected';

export interface ForumEventGeckoEntry {
  id: string;
  geckoName: string;
  species: string;
  morph: string;
  sex: string;
  weight?: string;
  age?: string;
  eventClass: string;
  photoUrl?: string;
  entryCode?: string;
}

export interface ForumEventParticipant {
  userId: string;
  userName: string;
  farmName?: string;
  phone?: string;
  city?: string;
  geckos?: ForumEventGeckoEntry[];
  paymentMethod?: EventPaymentMethod;
  bankName?: EventBankName;
  paymentAccountSender?: string;
  paymentProof?: string;
  paymentProofUrl?: string;
  paymentProofFileName?: string;
  totalAmount?: number;
  feePerGecko?: number;
  paymentStatus?: EventPaymentStatus;
  paymentSubmittedAt?: string;
  paymentVerifiedAt?: string;
  paymentVerifiedBy?: string;
  paymentRejectedAt?: string;
  paymentRejectionReason?: string;
  registrationNumber?: string;
  participantNumber?: string;
  classCodes?: string[];
  qrKey?: string;
  ticketCode?: string;
  qrPayload?: string;
  checkInStatus?: 'checked_in' | 'checked_out' | 'not_checked_in';
  checkedInAt?: string;
  checkedInBy?: string;
  checkedOutAt?: string;
  checkedOutBy?: string;
  lastAttendanceCorrectionNote?: string;
  lastAttendanceCorrectedAt?: string;
  lastAttendanceCorrectedBy?: string;
  jastipProviderPhone?: string;
  jastipProviderName?: string;
  registeredAt: string;
}

export interface EventPaymentAdminRecord {
  postId: string;
  eventTitle: string;
  eventDate?: string;
  eventTime?: string;
  eventLocation?: string;
  eventFee: number;
  participant: ForumEventParticipant;
}

export interface ForumReply {
  id: string;
  authorId: string;
  authorName: string;
  authorFarmName?: string;
  authorAvatar?: string;
  authorRole: 'admin' | 'breeder' | 'member';
  content: string;
  createdAt: string;
}

export interface ForumComment {
  id: string;
  authorId: string;
  authorName: string;
  authorFarmName?: string;
  authorAvatar?: string;
  authorRole: 'admin' | 'breeder' | 'member';
  content: string;
  createdAt: string;
  likedBy: string[];
  replies: ForumReply[];
}

export interface ForumPost {
  id: string;
  category: ForumCategory;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  authorFarmName?: string;
  authorAvatar?: string;
  authorRole: 'admin' | 'breeder' | 'member';
  createdAt: string;
  updatedAt: string;
  imageUrl?: string;
  imageUrls?: string[];
  // Event fields
  eventType?: ForumEventType;
  eventDate?: string;
  eventTime?: string;
  eventLocation?: string;
  eventQuota?: number;
  eventFee?: number;
  eventClassFees?: Record<string, number>;
  jastipEnabled?: boolean;
  eventClasses?: string[];
  eventRegistrationInfo?: string;
  eventParticipants?: ForumEventParticipant[];
  eventStatus?: ForumEventStatus;
  // Announcement / Moderation fields
  pinned?: boolean;
  allowComments?: boolean;
  // Engagement
  likedBy: string[];
  comments: ForumComment[];
}

export interface ForumReport {
  id: string;
  targetType: 'post' | 'comment';
  postId: string;
  commentId?: string;
  postTitle: string;
  targetPreview: string;
  targetAuthorName: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: string;
  resolvedAt?: string;
}

export interface ForumNotification {
  id: string;
  postId: string;
  category: ForumCategory;
  notifType?: 'comment' | 'reply' | 'post' | 'announcement' | 'event_new' | 'event_reminder';
  title: string;
  desc: string;
  actorName: string;
  createdAt: string;
  isRead: boolean;
}

export type CommitteeRoleTitle =
  | 'Ketua Pelaksana'
  | 'Verifikator Pembayaran'
  | 'Rekap Peserta'
  | 'Rekap Nilai'
  | 'Crew CI & CO';

export interface CommitteeAccount {
  id: string;
  name: string;
  username: string;
  phone: string;
  email?: string;
  roleTitle: string;
  isActive: boolean;
  canCheckIn?: boolean;
  canCheckOut?: boolean;
  canValidateJudging?: boolean;
  assignedEventIds: string[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export type CommitteeAuditAction =
  | 'committee_login'
  | 'committee_login_failed'
  | 'payment_approved'
  | 'payment_rejected'
  | 'participant_checkin'
  | 'participant_checkout'
  | 'attendance_correction'
  | 'participant_checkin_undo'
  | 'report_exported'
  | 'committee_created'
  | 'committee_updated'
  | 'committee_status_toggled'
  | 'committee_deleted'
  | 'blacklist_action'
  | 'blacklist_appeal_decision';

export interface CommitteeAuditLog {
  id: string;
  actorRole: 'admin' | 'panitia';
  actorId: string;
  actorName: string;
  action: CommitteeAuditAction;
  actionLabel?: string;
  postId?: string;
  eventTitle?: string;
  registrationNumber?: string;
  ticketCode?: string;
  targetParticipantName?: string;
  previousStatus?: string;
  newStatus?: string;
  correctionNote?: string;
  details: string;
  createdAt: string;
  timestampWib?: string;
}

export interface CommunityChatReplyRef {
  id: string;
  senderName: string;
  textPreview: string;
  mediaType?: 'image' | 'video';
}

export interface CommunityChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderFarmName?: string;
  senderAvatar?: string;
  senderRole: 'admin' | 'breeder' | 'member';
  text: string;
  mediaType?: 'image' | 'video';
  mediaUrl?: string;
  mediaMime?: string;
  mediaFileName?: string;
  replyTo?: CommunityChatReplyRef;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityChatWarning {
  id: string;
  reason: string;
  warnedBy: string;
  createdAt: string;
  messageId?: string;
  messagePreview?: string;
}

export interface CommunityMemberModeration {
  userId: string;
  userName: string;
  userAvatar?: string;
  warnings: CommunityChatWarning[];
  isRestricted: boolean;
  restrictedReason?: string;
  restrictedBy?: string;
  restrictedAt?: string;
  updatedAt: string;
}

export interface CommunityChatReport {
  id: string;
  messageId: string;
  messagePreview: string;
  messageMediaType?: 'image' | 'video';
  targetUserId: string;
  targetUserName: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: string;
  resolvedAt?: string;
  resolvedAction?: string;
}

