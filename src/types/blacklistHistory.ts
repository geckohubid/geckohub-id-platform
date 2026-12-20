export type AccountRestrictionStatus =
  | 'AKTIF / NORMAL'
  | 'DI-BLACKLIST'
  | 'PEMBATASAN DIPERPANJANG'
  | 'PEMBATASAN TERBATAS'
  | 'PANTAUAN KHUSUS';

export type BlacklistAppealStatus = 'Menunggu' | 'Disetujui' | 'Ditolak';

export type AdminDecisionActionType =
  | 'Pemberian Blacklist'
  | 'Perpanjangan Pembatasan'
  | 'Persetujuan Banding'
  | 'Penolakan Banding'
  | 'Pencabutan Blacklist'
  | 'Perubahan Status Pembatasan'
  | 'Catatan Koreksi Admin';

export interface BlacklistExtensionRecord {
  id: string;
  extendedAt: string;
  extendedAtWib: string;
  durationLabel: string;
  untilDate?: string;
  reason: string;
  note?: string;
  adminIdentity: string;
}

export interface BlacklistSanctionRecord {
  id: string;
  userId: string;
  username: string;
  userName: string;
  grantedAt: string;
  grantedAtWib: string;
  reason: string;
  note?: string;
  adminIdentity: string;
  restrictionStatus: AccountRestrictionStatus;
  untilDate?: string;
  extensions: BlacklistExtensionRecord[];
  isRevoked: boolean;
  revokedAt?: string;
  revokedAtWib?: string;
  revokedByAdmin?: string;
  revokeReason?: string;
  revokeNote?: string;
}

export interface BlacklistAppealRecord {
  id: string;
  userId: string;
  username: string;
  userName: string;
  sanctionId?: string;
  reason: string;
  evidenceText?: string;
  evidenceImageUrl?: string;
  status: BlacklistAppealStatus;
  submittedAt: string;
  submittedAtWib: string;
  decidedAt?: string;
  decidedAtWib?: string;
  decidedByAdmin?: string;
  decisionReason?: string;
  decisionNote?: string;
}

export interface AdminDecisionLogRecord {
  id: string;
  userId: string;
  username: string;
  userName: string;
  actionType: AdminDecisionActionType;
  adminIdentity: string;
  adminId: string;
  createdAt: string;
  timestampWib: string;
  reason: string;
  statusBefore: string;
  statusAfter: string;
  note?: string;
  relatedSanctionId?: string;
  relatedAppealId?: string;
  correctsDecisionId?: string;
  isCorrection?: boolean;
}

export interface BlacklistArchiveSummary {
  totalSanctions: number;
  activeBlacklisted: number;
  totalAppeals: number;
  pendingAppeals: number;
  approvedAppeals: number;
  rejectedAppeals: number;
  totalDecisions: number;
}

export interface BlacklistArchiveBackupMeta {
  lastAutoBackupAt?: string;
  lastAutoBackupWib?: string;
  totalSnapshots?: number;
}
