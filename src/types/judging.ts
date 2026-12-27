export interface JudgingCriterion {
  id: string;
  name: string;
  description?: string;
  weight: number; // Point weight in total score (e.g. 20, 20, 15, 15, 15, 10, 5)
  maxScore: number; // Maximum raw score input per criterion (e.g. 20, 20, 15, 15, 15, 10, 5)
  order: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JudgingCompetitionClass {
  id: string;
  name: string;
  description?: string;
  order: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type JudgingStage = 'class' | 'grand_champion';

export type JudgingTieBreakRule =
  | 'criteria_priority'
  | 'earliest_submission'
  | 'shared_rank';

export interface JudgingGradeBand {
  grade: string;
  minScore: number;
  label: string;
}

export interface JudgingContestSettings {
  tieBreakRule: JudgingTieBreakRule;
  publishLeaderboard: boolean;
  showScoresOnCertificate: boolean;
  gradeBands: JudgingGradeBand[];
  updatedAt: string;
}

export interface JudgeAccount {
  id: string;
  name: string;
  username: string;
  phone?: string;
  specialty?: string;
  isActive: boolean;
  canJudgeGrandChampion?: boolean;
  assignedEventIds: string[];
  assignedClassNames: string[];
  assignedEntryIds: string[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface JudgingEntry {
  id: string;
  eventId: string;
  eventTitle: string;
  participantUserId: string;
  participantName: string;
  farmName?: string;
  registrationNumber?: string;
  entryCode?: string;
  ticketCode?: string;
  geckoId: string;
  geckoName: string;
  species: string;
  morph: string;
  sex: string;
  weight?: string;
  age?: string;
  className: string;
  photoUrl?: string;
  sourceType: 'event_sync' | 'manual';
  isLocked: boolean;
  lockedAt?: string;
  lockedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface JudgingCriterionBreakdown {
  criterionId: string;
  criterionName: string;
  rawScore: number;
  maxScore: number;
  weight: number;
  pointsEarned: number;
}

export type JudgeScoreStatus =
  | 'draft'
  | 'submitted'
  | 'revision_requested'
  | 'panitia_approved'
  | 'admin_approved'
  | 'locked';

export interface JudgeScoreRecord {
  id: string;
  entryId: string;
  eventId: string;
  judgeId: string;
  judgeName: string;
  stage?: JudgingStage;
  scores: Record<string, number>;
  weightedBreakdown: JudgingCriterionBreakdown[];
  totalScore: number;
  maxPossibleScore: number;
  normalizedScore: number;
  grade: string;
  notes: string;
  status: JudgeScoreStatus;
  isLocked: boolean;
  lockedAt?: string;
  lockedBy?: string;
  submittedAt?: string;
  panitiaValidatedBy?: string;
  panitiaValidatedAt?: string;
  revisionReason?: string;
  revisionRequestedBy?: string;
  revisionRequestedAt?: string;
  adminApprovedBy?: string;
  adminApprovedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type JudgingEventWorkflowStatus =
  | 'in_progress'
  | 'submitted_to_admin'
  | 'returned_to_panitia'
  | 'admin_approved'
  | 'reopened_for_correction';

export type GrandChampionWorkflowStatus =
  | 'not_started'
  | 'in_progress'
  | 'scores_locked'
  | 'ratified'
  | 'sent_to_panitia';

export interface JudgingEventWorkflow {
  eventId: string;
  eventTitle: string;
  status: JudgingEventWorkflowStatus;
  scoresLocked?: boolean;
  scoresLockedBy?: string;
  scoresLockedAt?: string;
  winnersRatified?: boolean;
  winnersRatifiedBy?: string;
  winnersRatifiedAt?: string;
  sentToPanitia?: boolean;
  sentToPanitiaBy?: string;
  sentToPanitiaAt?: string;
  submittedToAdminBy?: string;
  submittedToAdminAt?: string;
  panitiaSummaryNote?: string;
  adminApprovedBy?: string;
  adminApprovedAt?: string;
  adminReturnReason?: string;
  returnedBy?: string;
  returnedAt?: string;
  reopenedBy?: string;
  reopenedAt?: string;
  reopenReason?: string;
  revisionCount: number;
  gcStatus?: GrandChampionWorkflowStatus;
  gcFinalistEntryIds?: string[];
  gcJudgeIds?: string[];
  gcInitializedBy?: string;
  gcInitializedAt?: string;
  gcLockedBy?: string;
  gcLockedAt?: string;
  gcRatifiedBy?: string;
  gcRatifiedAt?: string;
  gcSentToPanitiaBy?: string;
  gcSentToPanitiaAt?: string;
  updatedAt: string;
}

export interface JudgingNotification {
  id: string;
  targetRole: 'judge' | 'panitia' | 'admin';
  targetUserId?: string;
  eventId: string;
  entryId?: string;
  scoreId?: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'action_required';
  isRead: boolean;
  createdAt: string;
  timestampWib: string;
}

export interface JudgingLeaderboardCriterionAvg {
  criterionId: string;
  criterionName: string;
  order: number;
  averagePoints: number;
  weight: number;
}

export interface JudgingLeaderboardRow {
  entryId: string;
  eventId: string;
  eventTitle: string;
  className: string;
  stage?: JudgingStage;
  rank: number;
  classRank?: number;
  isClassChampion?: boolean;
  isGrandChampion?: boolean;
  isTied: boolean;
  needsSpecialRejudge?: boolean;
  tieBreakNote?: string;
  participantName: string;
  farmName?: string;
  registrationNumber?: string;
  entryCode?: string;
  ticketCode?: string;
  geckoName: string;
  species: string;
  morph: string;
  sex: string;
  photoUrl?: string;
  judgeCount: number;
  assignedJudgeCount?: number;
  scoringComplete?: boolean;
  skorStatus?: 'sementara' | 'akhir';
  averageScore: number;
  grade: string;
  criterionAverages: JudgingLeaderboardCriterionAvg[];
  isLocked: boolean;
  earliestSubmittedAt?: string;
  certificate: JudgingECertificate | null;
}

export interface JudgingECertificate {
  id: string;
  certificateNumber: string;
  verificationSig: string;
  eventId: string;
  eventTitle: string;
  eventDate?: string;
  eventLocation?: string;
  entryId: string;
  stage?: JudgingStage;
  titleBadge?: string;
  participantName: string;
  farmName?: string;
  geckoName: string;
  species: string;
  morph: string;
  className: string;
  rank: number;
  rankLabel: string;
  finalScore: number | null;
  grade: string | null;
  showScore: boolean;
  issuedBy: string;
  issuedAt: string;
  issuedAtWib: string;
  isRevoked?: boolean;
}

export interface JudgingValidationPeerComparison {
  entryId: string;
  geckoName: string;
  farmName?: string;
  participantName: string;
  className: string;
  averageScore: number;
  judgeCount: number;
  criterionAverages: JudgingLeaderboardCriterionAvg[];
  isCurrentEntry: boolean;
  isExactSevenMatch: boolean;
  isSameTotalScore: boolean;
}

export interface JudgingInspectionAlert {
  scoreId: string;
  entryId: string;
  eventId: string;
  stage: JudgingStage;
  className: string;
  geckoName: string;
  farmName?: string;
  participantName: string;
  judgeId: string;
  judgeName: string;
  normalizedScore: number;
  status: JudgeScoreStatus;
  hasWarning: boolean;
  warningType: 'identical_criteria' | 'same_total_score' | 'judge_spread' | 'pending_review';
  warningTitle: string;
  warningReason: string;
  peerComparisons: JudgingValidationPeerComparison[];
}

export interface JudgingValidationSummary {
  waitingCheck: number;
  recheckRequested: number;
  validCount: number;
  warningCount: number;
}

export type JudgingAuditAction =
  | 'judge_login'
  | 'judge_login_failed'
  | 'criterion_created'
  | 'criterion_updated'
  | 'criterion_deleted'
  | 'class_created'
  | 'class_updated'
  | 'class_deleted'
  | 'settings_updated'
  | 'judge_created'
  | 'judge_updated'
  | 'judge_status_toggled'
  | 'judge_deleted'
  | 'entry_synced'
  | 'entry_created'
  | 'entry_deleted'
  | 'entry_locked'
  | 'entry_unlocked'
  | 'score_saved'
  | 'score_submitted'
  | 'score_similarity_detected'
  | 'score_revision_requested'
  | 'score_panitia_approved'
  | 'score_locked'
  | 'score_unlocked'
  | 'scores_locked_event'
  | 'winners_ratified'
  | 'results_sent_to_panitia'
  | 'results_submitted_to_admin'
  | 'results_returned_to_panitia'
  | 'results_admin_approved'
  | 'results_reopened'
  | 'gc_initialized'
  | 'gc_scores_locked'
  | 'gc_ratified'
  | 'gc_sent_to_panitia'
  | 'gc_reopened'
  | 'certificate_issued'
  | 'certificate_revoked'
  | 'ranking_summary_downloaded'
  | 'official_winners_downloaded';

export interface JudgingAuditLog {
  id: string;
  actorRole: 'admin' | 'panitia' | 'judge';
  actorId: string;
  actorName: string;
  action: JudgingAuditAction;
  actionLabel: string;
  eventId?: string;
  entryId?: string;
  scoreId?: string;
  targetLabel?: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  details: string;
  createdAt: string;
  timestampWib: string;
}

export function formatRankLabel(rank: number, stage: JudgingStage = 'class'): string {
  if (stage === 'grand_champion') {
    if (rank === 1) return 'Grand Champion';
    if (rank === 2) return 'Runner-Up 1 Grand Champion';
    if (rank === 3) return 'Runner-Up 2 Grand Champion';
    return `Finalis Grand Champion #${rank}`;
  }
  if (rank >= 1 && rank <= 10) return `Juara ${rank}`;
  return `Peringkat #${rank}`;
}
