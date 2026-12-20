import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Eye,
  FolderSync,
  History,
  ImageOff,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Settings,
  Trash2,
  Trophy,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import {
  JudgeAccount,
  JudgeScoreRecord,
  JudgingAuditLog,
  JudgingCompetitionClass,
  JudgingContestSettings,
  JudgingCriterion,
  JudgingECertificate,
  JudgingEntry,
  JudgingEventWorkflow,
  JudgingEventWorkflowStatus,
  JudgingGradeBand,
  JudgingLeaderboardRow,
  JudgingNotification,
  JudgingStage,
  JudgingTieBreakRule,
  JudgingValidationSummary,
  formatRankLabel
} from '../types/judging';
import { JudgingCertificateModal } from './JudgingCertificateModal';
import {
  isLegacyTestJudgeAccount,
  loadJudgeBackup,
  removeJudgeBackupById,
  restoreMissingJudgeAccountsToServer,
  saveJudgeBackup
} from '../utils/judgeBackup';

interface AdminJudgingEventOption {
  id: string;
  title: string;
  eventType?: string;
  eventDate?: string;
  eventLocation?: string;
  eventClasses?: string[];
  participantCount: number;
}

const DEFAULT_EVENT_REGISTRATION_CLASSES = [
  'Baby / Juvenile (< 20g)',
  'Sub-Adult (20g - 40g)',
  'Adult Male',
  'Adult Female',
  'High Morph / Black Night',
  'Tangerine / Sunglow',
  'Snow / Super Snow',
  'Open Class'
];

interface AdminJudgingViewProps {
  adminToken: string;
}

type AdminJudgingSubTab =
  | 'criteria'
  | 'judges'
  | 'entries'
  | 'leaderboard'
  | 'audit';

const TIE_BREAK_LABELS: Record<JudgingTieBreakRule, string> = {
  criteria_priority: 'Urutan 7 Kriteria Standar (Jika identik, Penilaian Ulang Khusus)',
  earliest_submission: 'Urutan 7 Kriteria Standar (Jika identik, Penilaian Ulang Khusus)',
  shared_rank: 'Peringkat Bersama (Shared Rank)'
};

export const AdminJudgingView: React.FC<AdminJudgingViewProps> = ({ adminToken }) => {
  const [subTab, setSubTab] = useState<AdminJudgingSubTab>('criteria');
  const [criteria, setCriteria] = useState<JudgingCriterion[]>([]);
  const [classes, setClasses] = useState<JudgingCompetitionClass[]>([]);
  const [settings, setSettings] = useState<JudgingContestSettings | null>(null);
  const [judges, setJudges] = useState<JudgeAccount[]>([]);
  const [events, setEvents] = useState<AdminJudgingEventOption[]>([]);
  const [entries, setEntries] = useState<JudgingEntry[]>([]);
  const [scores, setScores] = useState<JudgeScoreRecord[]>([]);
  const [workflows, setWorkflows] = useState<Record<string, JudgingEventWorkflow>>({});
  const [notifications, setNotifications] = useState<JudgingNotification[]>([]);
  const [leaderboard, setLeaderboard] = useState<JudgingLeaderboardRow[]>([]);
  const [gcLeaderboard, setGcLeaderboard] = useState<JudgingLeaderboardRow[]>([]);
  const [classChampions, setClassChampions] = useState<JudgingLeaderboardRow[]>([]);
  const [gcFinalists, setGcFinalists] = useState<JudgingEntry[]>([]);
  const [leaderboardStage, setLeaderboardStage] = useState<JudgingStage>('class');
  const [certificates, setCertificates] = useState<JudgingECertificate[]>([]);
  const [auditLogs, setAuditLogs] = useState<JudgingAuditLog[]>([]);
  const [validationSummary, setValidationSummary] = useState<JudgingValidationSummary | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Filters
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const [entrySearch, setEntrySearch] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditFilterMode, setAuditFilterMode] = useState<'all' | 'decisions'>('all');

  // Criterion Modal State
  const [criterionModalOpen, setCriterionModalOpen] = useState(false);
  const [editingCriterion, setEditingCriterion] = useState<JudgingCriterion | null>(null);
  const [critName, setCritName] = useState('');
  const [critDesc, setCritDesc] = useState('');
  const [critWeight, setCritWeight] = useState('15');
  const [critMaxScore, setCritMaxScore] = useState('15');
  const [critOrder, setCritOrder] = useState('1');
  const [critActive, setCritActive] = useState(true);
  const [isSavingCriterion, setIsSavingCriterion] = useState(false);

  // Class Modal State
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<JudgingCompetitionClass | null>(null);
  const [classNameInput, setClassNameInput] = useState('');
  const [classDescInput, setClassDescInput] = useState('');
  const [classOrderInput, setClassOrderInput] = useState('1');
  const [classActiveInput, setClassActiveInput] = useState(true);
  const [isSavingClass, setIsSavingClass] = useState(false);

  // Settings Draft State
  const [tieBreakDraft, setTieBreakDraft] = useState<JudgingTieBreakRule>('criteria_priority');
  const [publishLeaderboardDraft, setPublishLeaderboardDraft] = useState(true);
  const [showScoresCertDraft, setShowScoresCertDraft] = useState(true);
  const [gradeBandsDraft, setGradeBandsDraft] = useState<JudgingGradeBand[]>([]);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Judge Account Modal State
  const [judgeModalOpen, setJudgeModalOpen] = useState(false);
  const [editingJudge, setEditingJudge] = useState<JudgeAccount | null>(null);
  const [jName, setJName] = useState('');
  const [jUsername, setJUsername] = useState('');
  const [jPassword, setJPassword] = useState('');
  const [jPhone, setJPhone] = useState('');
  const [jSpecialty, setJSpecialty] = useState('');
  const [jActive, setJActive] = useState(true);
  const [jCanJudgeGc, setJCanJudgeGc] = useState(false);
  const [jEventIds, setJEventIds] = useState<string[]>([]);
  const [jClassNames, setJClassNames] = useState<string[]>([]);
  const [jEntryIds, setJEntryIds] = useState<string[]>([]);
  const [isSavingJudge, setIsSavingJudge] = useState(false);

  // Sync & Manual Entry State
  const [includeUnpaidSync, setIncludeUnpaidSync] = useState(false);
  const [isSyncingEntries, setIsSyncingEntries] = useState(false);
  const [manualEntryModalOpen, setManualEntryModalOpen] = useState(false);
  const [mEventId, setMEventId] = useState('');
  const [mParticipantName, setMParticipantName] = useState('');
  const [mFarmName, setMFarmName] = useState('');
  const [mRegNo, setMRegNo] = useState('');
  const [mGeckoName, setMGeckoName] = useState('');
  const [mSpecies, setMSpecies] = useState('Eublepharis macularius (Leopard Gecko)');
  const [mMorph, setMMorph] = useState('');
  const [mSex, setMSex] = useState('Male');
  const [mWeight, setMWeight] = useState('');
  const [mAge, setMAge] = useState('');
  const [mClassName, setMClassName] = useState('');
  const [mPhotoUrl, setMPhotoUrl] = useState('');
  const [isSavingManualEntry, setIsSavingManualEntry] = useState(false);

  // Entry Detail / Scores Inspection Modal
  const [inspectEntry, setInspectEntry] = useState<JudgingEntry | null>(null);
  const [lockReasonInput, setLockReasonInput] = useState('');

  // Certificate Modal
  const [previewCert, setPreviewCert] = useState<JudgingECertificate | null>(null);
  const [isIssuingCert, setIsIssuingCert] = useState(false);

  // Admin 3-Tier Governance State (Lock, Ratify, Send to Panitia, Return, Reopen, Grand Champion)
  const [isRatifyingEvent, setIsRatifyingEvent] = useState(false);
  const [isGovernanceActionBusy, setIsGovernanceActionBusy] = useState(false);
  const [governanceModal, setGovernanceModal] = useState<{
    mode: 'return' | 'reopen' | 'reopen_gc';
    eventId: string;
    eventTitle: string;
  } | null>(null);
  const [governanceReason, setGovernanceReason] = useState('');
  const [governanceError, setGovernanceError] = useState<string | null>(null);
  const [isSubmittingGovernance, setIsSubmittingGovernance] = useState(false);

  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4500);
  };

  const fetchOverview = useCallback(async (manual = false) => {
    if (!adminToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      if (selectedEventId && selectedEventId !== 'all') qs.set('eventId', selectedEventId);
      if (selectedClassFilter && selectedClassFilter !== 'all') {
        qs.set('className', selectedClassFilter);
      }
      qs.set('_ts', String(Date.now()));
      const res = await fetch(`/api/admin/judging/overview?${qs.toString()}`, {
        headers: { 'x-admin-token': adminToken },
        cache: 'no-store'
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memuat data Gecko Judging System.');
        return;
      }
      setCriteria(Array.isArray(data.criteria) ? data.criteria : []);
      setClasses(Array.isArray(data.classes) ? data.classes : []);
      setSettings(data.settings || null);
      if (data.settings) {
        setTieBreakDraft(
          data.settings.tieBreakRule === 'shared_rank' ? 'shared_rank' : 'criteria_priority'
        );
        setPublishLeaderboardDraft(Boolean(data.settings.publishLeaderboard));
        setShowScoresCertDraft(Boolean(data.settings.showScoresOnCertificate));
        setGradeBandsDraft(Array.isArray(data.settings.gradeBands) ? data.settings.gradeBands : []);
      }
      let loadedJudges: JudgeAccount[] = (
        Array.isArray(data.judges) ? data.judges : []
      ).filter((j: JudgeAccount) => !isLegacyTestJudgeAccount(j));
      const localBackup = loadJudgeBackup();
      const loadedIds = new Set(loadedJudges.map((j) => j.id));
      if (localBackup.some((b) => !loadedIds.has(b.id))) {
        const restored = await restoreMissingJudgeAccountsToServer();
        if (restored) {
          qs.set('_ts', String(Date.now()));
          const retryRes = await fetch(`/api/admin/judging/overview?${qs.toString()}`, {
            headers: { 'x-admin-token': adminToken },
            cache: 'no-store'
          });
          const retryData = await retryRes.json();
          if (retryRes.ok && retryData.success) {
            loadedJudges = (
              Array.isArray(retryData.judges) ? retryData.judges : []
            ).filter((j: JudgeAccount) => !isLegacyTestJudgeAccount(j));
            if (Array.isArray(retryData.backupRecords)) {
              saveJudgeBackup(retryData.backupRecords);
            }
          }
        }
      } else if (Array.isArray(data.backupRecords)) {
        saveJudgeBackup(data.backupRecords);
      }
      setJudges(loadedJudges);
      setEvents(Array.isArray(data.events) ? data.events : []);
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      setScores(Array.isArray(data.scores) ? data.scores : []);
      setWorkflows(data.workflows && typeof data.workflows === 'object' ? data.workflows : {});
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
      setGcLeaderboard(Array.isArray(data.gcLeaderboard) ? data.gcLeaderboard : []);
      setClassChampions(Array.isArray(data.classChampions) ? data.classChampions : []);
      setGcFinalists(Array.isArray(data.gcFinalists) ? data.gcFinalists : []);
      setCertificates(Array.isArray(data.certificates) ? data.certificates : []);
      setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      setValidationSummary(data.validationSummary || null);
      if (manual) {
        showToast('Data penjurian berhasil dimuat ulang.');
      }
    } catch {
      setErrorMsg('Gagal terhubung ke server judging.');
    } finally {
      setIsLoading(false);
    }
  }, [adminToken, selectedEventId, selectedClassFilter]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const activeWeightSum = useMemo(
    () =>
      criteria
        .filter((c) => c.isActive)
        .reduce((acc, c) => acc + (Number(c.weight) || 0), 0),
    [criteria]
  );

  const availableClassNames = useMemo(() => {
    const set = new Set<string>();
    const targetEvents =
      selectedEventId === 'all' ? events : events.filter((ev) => ev.id === selectedEventId);
    for (const ev of targetEvents) {
      const evClasses =
        ev.eventClasses && ev.eventClasses.length > 0
          ? ev.eventClasses
          : DEFAULT_EVENT_REGISTRATION_CLASSES;
      for (const cls of evClasses) {
        if (cls) set.add(cls);
      }
    }
    for (const e of entries) {
      if ((selectedEventId === 'all' || e.eventId === selectedEventId) && e.className) {
        set.add(e.className);
      }
    }
    if (set.size === 0) {
      for (const c of classes) set.add(c.name);
    }
    return Array.from(set);
  }, [events, entries, classes, selectedEventId]);

  const scoresByEntryId = useMemo(() => {
    const map: Record<string, JudgeScoreRecord[]> = {};
    for (const s of scores) {
      if (!map[s.entryId]) map[s.entryId] = [];
      map[s.entryId].push(s);
    }
    return map;
  }, [scores]);

  const filteredEntries = useMemo(() => {
    const q = entrySearch.trim().toLowerCase();
    return entries.filter((e) => {
      if (!q) return true;
      const hay = [
        e.geckoName,
        e.participantName,
        e.farmName || '',
        e.morph,
        e.className,
        e.registrationNumber || '',
        e.ticketCode || ''
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [entries, entrySearch]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    const decisionActions = new Set([
      'score_submitted',
      'score_similarity_detected',
      'score_revision_requested',
      'score_panitia_approved',
      'results_admin_approved',
      'results_returned_to_panitia'
    ]);
    return auditLogs.filter((l) => {
      if (l.actorRole === 'admin') return false;
      if (
        auditFilterMode === 'decisions' &&
        l.actorRole !== 'panitia' &&
        !decisionActions.has(l.action)
      ) {
        return false;
      }
      if (!q) return true;
      return [l.actorName, l.actionLabel, l.targetLabel || '', l.details, l.timestampWib]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [auditLogs, auditSearch, auditFilterMode]);

  // Criterion handlers
  const openCriterionModal = (c?: JudgingCriterion) => {
    setEditingCriterion(c || null);
    setCritName(c?.name || '');
    setCritDesc(c?.description || '');
    setCritWeight(c ? String(c.weight) : '10');
    setCritMaxScore(c ? String(c.maxScore) : '10');
    setCritOrder(c ? String(c.order) : String(criteria.length + 1));
    setCritActive(c ? c.isActive : true);
    setCriterionModalOpen(true);
  };

  const handleSaveCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingCriterion(true);
    setErrorMsg(null);
    try {
      const url = editingCriterion
        ? `/api/admin/judging/criteria/${editingCriterion.id}`
        : '/api/admin/judging/criteria';
      const method = editingCriterion ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          name: critName.trim(),
          description: critDesc.trim(),
          weight: Number(critWeight),
          maxScore: Number(critMaxScore),
          order: Number(critOrder) || 1,
          isActive: critActive
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan kriteria penilaian.');
        return;
      }
      setCriterionModalOpen(false);
      showToast(
        editingCriterion
          ? `Kriteria "${data.criterion.name}" diperbarui.`
          : `Kriteria "${data.criterion.name}" ditambahkan.`
      );
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSavingCriterion(false);
    }
  };

  const handleToggleCriterion = async (c: JudgingCriterion) => {
    try {
      const res = await fetch(`/api/admin/judging/criteria/${c.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ isActive: !c.isActive })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengubah status kriteria.');
        return;
      }
      showToast(`Kriteria "${c.name}" ${!c.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  const handleDeleteCriterion = async (c: JudgingCriterion) => {
    try {
      const res = await fetch(`/api/admin/judging/criteria/${c.id}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus kriteria.');
        return;
      }
      showToast(`Kriteria "${c.name}" dihapus.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  // Class handlers
  const openClassModal = (cls?: JudgingCompetitionClass) => {
    setEditingClass(cls || null);
    setClassNameInput(cls?.name || '');
    setClassDescInput(cls?.description || '');
    setClassOrderInput(cls ? String(cls.order) : String(classes.length + 1));
    setClassActiveInput(cls ? cls.isActive : true);
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingClass(true);
    setErrorMsg(null);
    try {
      const url = editingClass
        ? `/api/admin/judging/classes/${editingClass.id}`
        : '/api/admin/judging/classes';
      const method = editingClass ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          name: classNameInput.trim(),
          description: classDescInput.trim(),
          order: Number(classOrderInput) || 1,
          isActive: classActiveInput
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan kelas kompetisi.');
        return;
      }
      setClassModalOpen(false);
      showToast(`Kelas "${data.competitionClass.name}" berhasil disimpan.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSavingClass(false);
    }
  };

  const handleDeleteClass = async (cls: JudgingCompetitionClass) => {
    try {
      const res = await fetch(`/api/admin/judging/classes/${cls.id}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus kelas kompetisi.');
        return;
      }
      showToast(`Kelas "${cls.name}" dihapus.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  // Settings handler
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/judging/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          tieBreakRule: tieBreakDraft,
          publishLeaderboard: publishLeaderboardDraft,
          showScoresOnCertificate: showScoresCertDraft,
          gradeBands: gradeBandsDraft
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan pengaturan penjurian.');
        return;
      }
      showToast('Aturan penjurian dan tie-break berhasil disimpan.');
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Judge CRUD handlers
  const openJudgeModal = (judge?: JudgeAccount) => {
    setEditingJudge(judge || null);
    setJName(judge?.name || '');
    setJUsername(judge?.username || '');
    setJPassword('');
    setJPhone(judge?.phone || '');
    setJSpecialty(judge?.specialty || '');
    setJActive(judge ? judge.isActive : true);
    setJCanJudgeGc(Boolean(judge?.canJudgeGrandChampion));
    setJEventIds(judge ? [...judge.assignedEventIds] : events.slice(0, 1).map((e) => e.id));
    setJClassNames(judge ? [...judge.assignedClassNames] : []);
    setJEntryIds(judge ? [...judge.assignedEntryIds] : []);
    setJudgeModalOpen(true);
  };

  const handleSaveJudge = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingJudge(true);
    setErrorMsg(null);
    try {
      const url = editingJudge
        ? `/api/admin/judging/judges/${editingJudge.id}`
        : '/api/admin/judging/judges';
      const method = editingJudge ? 'PUT' : 'POST';
      const payload: Record<string, unknown> = {
        name: jName.trim(),
        username: jUsername.trim(),
        phone: jPhone.trim(),
        specialty: jSpecialty.trim(),
        isActive: jActive,
        canJudgeGrandChampion: jCanJudgeGc,
        assignedEventIds: jEventIds,
        assignedClassNames: jClassNames,
        assignedEntryIds: jEntryIds
      };
      if (jPassword.trim()) {
        payload.password = jPassword;
      }
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan akun juri.');
        return;
      }
      if (Array.isArray(data.backupRecords)) {
        saveJudgeBackup(data.backupRecords);
      }
      setJudgeModalOpen(false);
      showToast(`Akun juri "${data.judge.name}" (@${data.judge.username}) disimpan.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSavingJudge(false);
    }
  };

  const handleToggleJudgeStatus = async (judge: JudgeAccount) => {
    try {
      const res = await fetch(`/api/admin/judging/judges/${judge.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ isActive: !judge.isActive })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengubah status juri.');
        return;
      }
      if (Array.isArray(data.backupRecords)) {
        saveJudgeBackup(data.backupRecords);
      }
      showToast(`Akun juri ${judge.name} ${!judge.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  const handleDeleteJudge = async (judge: JudgeAccount) => {
    try {
      const res = await fetch(`/api/admin/judging/judges/${judge.id}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus akun juri.');
        return;
      }
      removeJudgeBackupById(judge.id);
      if (Array.isArray(data.backupRecords)) {
        saveJudgeBackup(data.backupRecords);
      }
      showToast(`Akun juri "${judge.name}" dihapus.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  // Sync & Manual Entry handlers
  const handleSyncEventEntries = async () => {
    const targetEventId =
      selectedEventId !== 'all' ? selectedEventId : events[0]?.id || '';
    if (!targetEventId) {
      setErrorMsg('Pilih event kontes terlebih dahulu untuk disinkronkan.');
      return;
    }
    setIsSyncingEntries(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/judging/entries/sync-event/${targetEventId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ includeUnpaid: includeUnpaidSync })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyinkronkan peserta event.');
        return;
      }
      showToast(
        `Sinkronisasi selesai: ${data.addedCount} peserta baru, ${data.updatedCount} diperbarui.`
      );
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSyncingEntries(false);
    }
  };

  const openManualEntryModal = () => {
    setMEventId(selectedEventId !== 'all' ? selectedEventId : events[0]?.id || '');
    setMParticipantName('');
    setMFarmName('');
    setMRegNo('');
    setMGeckoName('');
    setMSpecies('Eublepharis macularius (Leopard Gecko)');
    setMMorph('');
    setMSex('Male');
    setMWeight('');
    setMAge('');
    setMClassName(classes[0]?.name || 'General / Open');
    setMPhotoUrl('');
    setManualEntryModalOpen(true);
  };

  const handleSaveManualEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingManualEntry(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/judging/entries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          eventId: mEventId,
          participantName: mParticipantName.trim(),
          farmName: mFarmName.trim(),
          registrationNumber: mRegNo.trim(),
          geckoName: mGeckoName.trim(),
          species: mSpecies.trim(),
          morph: mMorph.trim(),
          sex: mSex.trim(),
          weight: mWeight.trim(),
          age: mAge.trim(),
          className: mClassName.trim(),
          photoUrl: mPhotoUrl.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menambah peserta kontes.');
        return;
      }
      setManualEntryModalOpen(false);
      showToast(`Peserta "${data.entry.geckoName}" ditambahkan ke daftar penjurian.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSavingManualEntry(false);
    }
  };

  const handleDeleteEntry = async (entry: JudgingEntry) => {
    try {
      const res = await fetch(`/api/admin/judging/entries/${entry.id}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus peserta.');
        return;
      }
      if (inspectEntry?.id === entry.id) setInspectEntry(null);
      showToast(`Peserta "${entry.geckoName}" dihapus dari penjurian.`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  const handleToggleEntryLock = async (entry: JudgingEntry, locked: boolean) => {
    try {
      const res = await fetch(`/api/admin/judging/entries/${entry.id}/lock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ locked, reason: lockReasonInput.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memperbarui status kunci peserta.');
        return;
      }
      setLockReasonInput('');
      if (inspectEntry?.id === entry.id) {
        setInspectEntry(data.entry);
      }
      showToast(
        `Penilaian "${entry.geckoName}" ${locked ? 'dikunci' : 'dibuka kembali'}.`
      );
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  const handleToggleScoreLock = async (score: JudgeScoreRecord, locked: boolean) => {
    try {
      const res = await fetch(`/api/admin/judging/scores/${score.id}/lock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ locked, reason: lockReasonInput.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengubah status kunci nilai juri.');
        return;
      }
      showToast(
        `Nilai juri ${score.judgeName} ${locked ? 'dikunci' : 'dibuka kembali'}.`
      );
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  // Certificate Handlers
  const handleIssueCertificate = async (params: {
    entryId?: string;
    eventId?: string;
    stage?: JudgingStage;
  }) => {
    setIsIssuingCert(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/judging/certificates/issue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify(params)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menerbitkan E-Sertifikat.');
        return;
      }
      showToast(`${data.issuedCount} E-Sertifikat resmi berhasil diterbitkan.`);
      if (Array.isArray(data.certificates) && data.certificates.length === 1) {
        setPreviewCert(data.certificates[0]);
      }
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsIssuingCert(false);
    }
  };

  const handleRevokeCertificate = async (certId: string) => {
    try {
      const res = await fetch(`/api/admin/judging/certificates/${certId}/revoke`, {
        method: 'PATCH',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mencabut E-Sertifikat.');
        return;
      }
      showToast('E-Sertifikat berhasil dicabut.');
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      const res = await fetch(`/api/judging/notifications/${encodeURIComponent(notifId)}/read`, {
        method: 'PATCH',
        headers: { 'x-admin-token': adminToken }
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
        );
      }
    } catch {
      // ignore transient network issue
    }
  };

  const handleLockEventScores = async (eventId: string) => {
    setIsGovernanceActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/judging/events/${encodeURIComponent(eventId)}/lock-scores`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengunci nilai kontes.');
        return;
      }
      showToast(
        `Nilai berhasil dikunci (${data.lockedEntryCount || 0} peserta, ${data.lockedScoreCount || 0} poin).`
      );
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsGovernanceActionBusy(false);
    }
  };

  const handleRatifyWinners = async (eventId: string) => {
    setIsRatifyingEvent(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/judging/events/${encodeURIComponent(eventId)}/ratify-winners`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengesahkan pemenang.');
        return;
      }
      showToast('Pemenang Juara 1–10 per kelas & Class Champion berhasil disahkan.');
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server untuk pengesahan.');
    } finally {
      setIsRatifyingEvent(false);
    }
  };

  const handleSendResultsToPanitia = async (eventId: string) => {
    setIsGovernanceActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/judging/events/${encodeURIComponent(eventId)}/send-to-panitia`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengirim hasil ke Panitia.');
        return;
      }
      showToast('Hasil resmi pemenang berhasil dikirim ke dashboard Panitia.');
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsGovernanceActionBusy(false);
    }
  };

  const handleInitGrandChampion = async (eventId: string) => {
    setIsGovernanceActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/judging/events/${encodeURIComponent(eventId)}/grand-champion/init`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menginisiasi Final Grand Champion.');
        return;
      }
      showToast(
        `Final Grand Champion dimulai (${data.finalistCount || 0} Class Champion · ${data.judgeCount || 0} Juri GC).`
      );
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsGovernanceActionBusy(false);
    }
  };

  const handleLockGcScores = async (eventId: string) => {
    setIsGovernanceActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/judging/events/${encodeURIComponent(eventId)}/grand-champion/lock-scores`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengunci nilai Grand Champion.');
        return;
      }
      showToast(`Nilai Grand Champion dikunci (${data.lockedScoreCount || 0} skor).`);
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsGovernanceActionBusy(false);
    }
  };

  const handleRatifyGc = async (eventId: string) => {
    setIsGovernanceActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/judging/events/${encodeURIComponent(eventId)}/grand-champion/ratify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengesahkan Grand Champion.');
        return;
      }
      showToast('Pemenang Final Grand Champion berhasil disahkan.');
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsGovernanceActionBusy(false);
    }
  };

  const handleSendGcToPanitia = async (eventId: string) => {
    setIsGovernanceActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/judging/events/${encodeURIComponent(eventId)}/grand-champion/send-to-panitia`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengirim hasil Grand Champion ke Panitia.');
        return;
      }
      showToast('Hasil resmi Grand Champion berhasil dikirim ke Panitia.');
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsGovernanceActionBusy(false);
    }
  };

  const handleRatifyEvent = async (eventId: string) => {
    await handleRatifyWinners(eventId);
  };

  const handleTogglePublishLeaderboard = async (nextPublished: boolean) => {
    if (!settings) return;
    setIsSavingSettings(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/judging/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          tieBreakRule: settings.tieBreakRule,
          publishLeaderboard: nextPublished,
          showScoresOnCertificate: settings.showScoresOnCertificate,
          gradeBands: settings.gradeBands
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengubah status publikasi leaderboard.');
        return;
      }
      showToast(
        nextPublished
          ? 'Leaderboard resmi dibuka untuk publik & peserta.'
          : 'Leaderboard disembunyikan dari publik.'
      );
      await fetchOverview();
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSubmitGovernanceReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!governanceModal) return;
    const cleanReason = governanceReason.trim();
    if (cleanReason.length < 5) {
      setGovernanceError('Alasan wajib diisi minimal 5 karakter (dicatat di Audit Log).');
      return;
    }
    setIsSubmittingGovernance(true);
    setGovernanceError(null);
    setErrorMsg(null);
    try {
      const endpoint =
        governanceModal.mode === 'return'
          ? `/api/admin/judging/events/${encodeURIComponent(governanceModal.eventId)}/return-to-panitia`
          : governanceModal.mode === 'reopen_gc'
          ? `/api/admin/judging/events/${encodeURIComponent(governanceModal.eventId)}/grand-champion/reopen`
          : `/api/admin/judging/events/${encodeURIComponent(governanceModal.eventId)}/reopen`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ reason: cleanReason })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setGovernanceError(data.error || 'Gagal memproses tindakan pengesahan.');
        return;
      }
      showToast(
        governanceModal.mode === 'return'
          ? `Hasil "${governanceModal.eventTitle}" dikembalikan ke Panitia.`
          : governanceModal.mode === 'reopen_gc'
          ? `Babak Grand Champion "${governanceModal.eventTitle}" dibuka kembali untuk koreksi resmi.`
          : `Hasil "${governanceModal.eventTitle}" dibuka kembali untuk koreksi resmi & dicatat di Audit Log.`
      );
      setGovernanceModal(null);
      setGovernanceReason('');
      await fetchOverview();
    } catch {
      setGovernanceError('Gagal terhubung ke server.');
    } finally {
      setIsSubmittingGovernance(false);
    }
  };

  const activeCertCount = certificates.filter((c) => !c.isRevoked).length;
  const submittedScoreCount = scores.filter((s) => s.status !== 'draft').length;
  const unreadNotifications = notifications.filter((n) => !n.isRead);
  const pendingApprovalWorkflows = Object.values(workflows).filter(
    (w) => w.status === 'submitted_to_admin' || w.status === 'reopened_for_correction'
  );
  const targetGovernanceEventId =
    selectedEventId !== 'all' ? selectedEventId : events[0]?.id || '';
  const targetWorkflow = targetGovernanceEventId
    ? workflows[targetGovernanceEventId] || null
    : null;
  const isTargetWorkflowRatified = targetWorkflow?.status === 'admin_approved';

  const getWorkflowBadge = (status?: JudgingEventWorkflowStatus) => {
    if (status === 'admin_approved') {
      return (
        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
          Disahkan &amp; Terkunci
        </span>
      );
    }
    if (status === 'submitted_to_admin') {
      return (
        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
          Menunggu Pengesahan Admin
        </span>
      );
    }
    if (status === 'returned_to_panitia') {
      return (
        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-rose-500/15 text-rose-300 border border-rose-500/40">
          Dikembalikan ke Panitia
        </span>
      );
    }
    if (status === 'reopened_for_correction') {
      return (
        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-sky-500/15 text-sky-300 border border-sky-500/40">
          Dibuka untuk Koreksi Resmi
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-neutral-800 text-neutral-300 border border-neutral-700">
        Validasi Hasil
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base sm:text-lg font-black text-white">
            Kontrol Penilaian, Bobot Kriteria, Juri &amp; E-Sertifikat Kontes
          </h3>
          <p className="text-xs text-neutral-400 text-justify">
            Kelola kategori &amp; bobot penilaian tanpa ubah kode, atur hak akses juri, pantau hasil penjurian, dan terbitkan leaderboard serta E-Sertifikat Kontes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchOverview(true)}
          disabled={isLoading}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* KPI Metrics & Validation Monitoring Row */}
      {(() => {
        const waitingCheck =
          validationSummary?.waitingCheck ??
          scores.filter((s) => s.status === 'submitted').length;
        const recheckRequested =
          validationSummary?.recheckRequested ??
          scores.filter((s) => s.status === 'revision_requested').length;
        const validCount =
          validationSummary?.validCount ??
          scores.filter(
            (s) =>
              s.status === 'panitia_approved' ||
              s.status === 'admin_approved' ||
              s.status === 'locked'
          ).length;
        const warningCount = validationSummary?.warningCount ?? 0;

        return (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
              <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                Akun Juri Aktif
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-white mt-1">
                {judges.filter((j) => j.isActive).length}
                <span className="text-xs font-normal text-neutral-500"> / {judges.length}</span>
              </div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
              <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                Peserta Kontes
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-white mt-1">
                {entries.length}
              </div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
              <div className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
                Menunggu Pemeriksaan
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-amber-300 mt-1">
                {waitingCheck}
              </div>
              {warningCount > 0 && (
                <div className="text-[10px] text-amber-200/80 mt-0.5">
                  {warningCount} perlu perhatian
                </div>
              )}
            </div>
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
              <div className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider">
                Sedang Diperiksa Ulang
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-rose-300 mt-1">
                {recheckRequested}
              </div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5 col-span-2 lg:col-span-1 text-center">
              <div className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
                Sudah Valid
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-emerald-400 mt-1">
                {validCount}
              </div>
            </div>
          </div>
        );
      })()}

      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-justify">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Unread Notifications & Pending Admin Ratification Alert */}
      {(unreadNotifications.length > 0 || pendingApprovalWorkflows.length > 0) && (
        <div className="bg-neutral-950 border border-amber-500/35 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Bell className="w-4 h-4 shrink-0" />
              <span>
                Notifikasi Pengesahan Kontes ({unreadNotifications.length} belum dibaca ·{' '}
                {pendingApprovalWorkflows.length} menunggu keputusan Admin)
              </span>
            </div>
            {pendingApprovalWorkflows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedEventId(pendingApprovalWorkflows[0].eventId);
                  setSubTab('entries');
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[11px] font-extrabold cursor-pointer"
              >
                Periksa &amp; Sahkan
              </button>
            )}
          </div>

          {unreadNotifications.slice(0, 3).map((notif) => (
            <div
              key={notif.id}
              className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-bold text-white">{notif.title}</div>
                <div className="text-[11px] text-neutral-300 mt-0.5">{notif.message}</div>
                <div className="text-[10px] font-mono tabular-nums text-neutral-500 mt-0.5">
                  {notif.timestampWib}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEventId(notif.eventId);
                    setSubTab('entries');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold cursor-pointer"
                >
                  Buka Event
                </button>
                <button
                  type="button"
                  onClick={() => void handleMarkNotificationRead(notif.id)}
                  className="px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 text-[11px] font-semibold cursor-pointer"
                >
                  Tandai Dibaca
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'criteria', label: 'Kriteria & Aturan' },
            { id: 'judges', label: 'Akun Juri' },
            { id: 'entries', label: 'Peserta & Penilaian' },
            { id: 'leaderboard', label: 'Leaderboard' },
            { id: 'audit', label: 'Audit Log' }
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-colors ${
                active
                  ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                  : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-700'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CRITERIA & GLOBAL RULES */}
      {subTab === 'criteria' && (
        <div className="space-y-6">
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-white">
                  Kategori &amp; Bobot Penilaian
                </h4>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Total bobot kriteria aktif saat ini:{' '}
                  <strong className="font-mono text-emerald-400">{activeWeightSum} poin</strong>{' '}
                  (otomatis dinormalisasi ke skala 0–100 di server).
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCriterionModal()}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Kriteria Penilaian</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-800 text-neutral-400 uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 pr-3">Urutan</th>
                    <th className="py-2.5 pr-3">Kriteria Penilaian</th>
                    <th className="py-2.5 pr-3 text-right">Bobot</th>
                    <th className="py-2.5 pr-3 text-right">Poin Maks</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/70">
                  {criteria.map((c) => (
                    <tr key={c.id} className="hover:bg-neutral-900/50">
                      <td className="py-3 pr-3 font-mono tabular-nums text-neutral-400">
                        #{c.order}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-bold text-white">{c.name}</div>
                        {c.description && (
                          <div className="text-[11px] text-neutral-400 mt-0.5">
                            {c.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                        {c.weight} pts
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums text-neutral-200">
                        {c.maxScore}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            c.isActive
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                          }`}
                        >
                          {c.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleCriterion(c)}
                            className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-[11px] font-semibold text-neutral-200 cursor-pointer"
                          >
                            {c.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openCriterionModal(c)}
                            className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-amber-300 cursor-pointer"
                            title="Edit kriteria"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCriterion(c)}
                            className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 cursor-pointer"
                            title="Hapus kriteria"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Global Judging Settings (hidden per UI config) */}
          {false && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-emerald-400" />
                <h4 className="text-sm font-bold text-white">
                  Aturan Penjurian
                </h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1.5">
                    Aturan Penentuan Nilai Seri (Tie-Break)
                  </label>
                  <select
                    value={tieBreakDraft}
                    onChange={(e) => setTieBreakDraft(e.target.value as JudgingTieBreakRule)}
                    className="w-full min-h-[40px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="criteria_priority">{TIE_BREAK_LABELS.criteria_priority}</option>
                    <option value="shared_rank">{TIE_BREAK_LABELS.shared_rank}</option>
                  </select>
                </div>

                <label className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="font-bold text-white">Publikasikan Leaderboard</div>
                    <div className="text-[11px] text-neutral-400">
                      Peserta dapat melihat peringkat publik pada detail event
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={publishLeaderboardDraft}
                    onChange={(e) => setPublishLeaderboardDraft(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                </label>

                <label className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="font-bold text-white">Tampilkan Poin di E-Sertifikat</div>
                    <div className="text-[11px] text-neutral-400">
                      Sertakan poin akhir pada sertifikat yang diterbitkan
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showScoresCertDraft}
                    onChange={(e) => setShowScoresCertDraft(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingSettings}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {isSavingSettings ? 'Menyimpan...' : 'Simpan Aturan Penjurian'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: JUDGES & RBAC ASSIGNMENTS */}
      {subTab === 'judges' && (
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-white">Akun &amp; Hak Akses Juri Kontes</h4>
              <p className="text-xs text-neutral-400 mt-0.5 text-justify">
                Setiap juri login melalui tab <strong>Juri Kontes</strong> dan hanya dapat mengakses event/kelas/peserta yang ditugaskan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openJudgeModal()}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <UserPlus className="w-4 h-4" />
              <span>Akun Juri</span>
            </button>
          </div>

          {judges.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-neutral-400">
              Belum ada akun juri terdaftar. Klik <strong>Akun Juri</strong> untuk membuat kredensial juri pertama.
            </div>
          ) : (
            <div className="space-y-3">
              {judges.map((judge) => (
                <div
                  key={judge.id}
                  className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white">{judge.name}</span>
                      <span className="text-xs font-mono text-neutral-400">@{judge.username}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          judge.isActive
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {judge.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                      {judge.canJudgeGrandChampion && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/40">
                          Juri Grand Champion
                        </span>
                      )}
                    </div>
                    {judge.phone && (
                      <div className="text-xs text-neutral-400">{judge.phone}</div>
                    )}
                    <div className="text-[11px] text-neutral-300">
                      Akses Event: <strong className="text-emerald-400">{judge.assignedEventIds.length} event</strong> · Kelas:{' '}
                      <strong className="text-neutral-200">
                        {judge.assignedClassNames.length > 0
                          ? judge.assignedClassNames.join(', ')
                          : 'Semua Kelas'}
                      </strong>
                      {judge.assignedEntryIds.length > 0 && (
                        <span> · Spesifik {judge.assignedEntryIds.length} peserta</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleJudgeStatus(judge)}
                      className="px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 text-xs font-semibold text-neutral-200 cursor-pointer"
                    >
                      {judge.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openJudgeModal(judge)}
                      className="p-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 text-amber-300 cursor-pointer"
                      title="Edit akun & penugasan juri"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteJudge(judge)}
                      className="p-2 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 cursor-pointer"
                      title="Hapus akun juri"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ENTRIES & ALL SCORES */}
      {subTab === 'entries' && (
        <div className="space-y-4">
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={entrySearch}
                  onChange={(e) => setEntrySearch(e.target.value)}
                  placeholder="Cari gecko, peserta, morph, no. reg..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="min-h-[40px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="all">Semua Event ({events.length})</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.participantCount} pendaftar)
                  </option>
                ))}
              </select>

              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="min-h-[40px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="all">Semua Kelas</option>
                {availableClassNames.map((clsName) => (
                  <option key={clsName} value={clsName}>
                    {clsName}
                  </option>
                ))}
              </select>
            </div>

            {false && (
              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  disabled={isSyncingEntries || events.length === 0}
                  onClick={() => void handleSyncEventEntries()}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FolderSync className={`w-4 h-4 ${isSyncingEntries ? 'animate-spin' : ''}`} />
                  <span>Sinkronisasi Peserta Event</span>
                </button>
              </div>
            )}
          </div>

          {/* 3-Tier Governance: Admin Pengesahan Panel */}
          {targetWorkflow && (
            <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="space-y-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {getWorkflowBadge(targetWorkflow.status)}
                    {targetWorkflow.winnersRatified && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Pemenang Ditetapkan
                      </span>
                    )}
                    {targetWorkflow.sentToPanitia && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Terkirim ke Panitia
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-white truncate">
                    {targetWorkflow.eventTitle}
                  </div>
                  <div className="text-[11px] text-neutral-400 space-y-0.5">
                    {targetWorkflow.submittedToAdminBy && (
                      <div>
                        Dikirim Panitia:{' '}
                        <strong className="text-neutral-200">{targetWorkflow.submittedToAdminBy}</strong>
                        {targetWorkflow.panitiaSummaryNote ? ` — "${targetWorkflow.panitiaSummaryNote}"` : ''}
                      </div>
                    )}
                    {targetWorkflow.adminApprovedAt && (
                      <div className="text-emerald-300">
                        Disahkan oleh {targetWorkflow.adminApprovedBy || 'Admin Utama'}.
                      </div>
                    )}
                    {targetWorkflow.adminReturnReason && targetWorkflow.status === 'returned_to_panitia' && (
                      <div className="text-rose-300">
                        Alasan pengembalian ke Panitia: {targetWorkflow.adminReturnReason}
                      </div>
                    )}
                    {targetWorkflow.reopenReason && targetWorkflow.status === 'reopened_for_correction' && (
                      <div className="text-sky-300">
                        Dibuka kembali untuk koreksi resmi: {targetWorkflow.reopenReason}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2 w-full">
                  {!targetWorkflow.scoresLocked &&
                    (targetWorkflow.status === 'submitted_to_admin' ||
                      targetWorkflow.status === 'reopened_for_correction') && (
                      <button
                        type="button"
                        onClick={() => {
                          setGovernanceModal({
                            mode: 'return',
                            eventId: targetWorkflow.eventId,
                            eventTitle: targetWorkflow.eventTitle
                          });
                          setGovernanceReason('');
                          setGovernanceError(null);
                        }}
                        className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer text-center"
                      >
                        Kembalikan ke Panitia
                      </button>
                    )}

                  {/* Step 1: Kunci Nilai */}
                  <button
                    type="button"
                    disabled={
                      isGovernanceActionBusy ||
                      Boolean(targetWorkflow.scoresLocked)
                    }
                    onClick={() => void handleLockEventScores(targetWorkflow.eventId)}
                    className={`w-full min-h-[40px] px-4 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      targetWorkflow.scoresLocked
                        ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                        : 'bg-rose-600 hover:bg-rose-500 border-rose-500 text-white'
                    }`}
                  >
                    <span>{targetWorkflow.scoresLocked ? '1. Nilai Terkunci' : '1. Kunci Nilai'}</span>
                  </button>

                  {/* Step 2: Tetapkan Pemenang */}
                  <button
                    type="button"
                    disabled={
                      isRatifyingEvent ||
                      !targetWorkflow.scoresLocked ||
                      Boolean(targetWorkflow.winnersRatified)
                    }
                    onClick={() => void handleRatifyEvent(targetWorkflow.eventId)}
                    className={`w-full min-h-[40px] px-4 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      targetWorkflow.winnersRatified
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : 'bg-amber-400 hover:bg-amber-300 border-amber-300 text-neutral-950'
                    }`}
                  >
                    <span>
                      {isRatifyingEvent
                        ? 'Menetapkan...'
                        : targetWorkflow.winnersRatified
                        ? '2. Pemenang Ditetapkan'
                        : '2. Tetapkan Pemenang'}
                    </span>
                  </button>

                  {/* Step 3: Kirim ke Panitia */}
                  <button
                    type="button"
                    disabled={
                      isGovernanceActionBusy ||
                      !(targetWorkflow.winnersRatified || targetWorkflow.status === 'admin_approved') ||
                      Boolean(targetWorkflow.sentToPanitia)
                    }
                    onClick={() => void handleSendResultsToPanitia(targetWorkflow.eventId)}
                    className={`w-full min-h-[40px] px-4 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      targetWorkflow.sentToPanitia
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-400 text-neutral-950'
                    }`}
                  >
                    <span>
                      {targetWorkflow.sentToPanitia
                        ? '3. Terkirim ke Panitia'
                        : '3. Kirim ke Panitia'}
                    </span>
                  </button>

                  {(targetWorkflow.winnersRatified || targetWorkflow.status === 'admin_approved') && (
                    <button
                      type="button"
                      disabled={isSavingSettings}
                      onClick={() =>
                        void handleTogglePublishLeaderboard(!Boolean(settings?.publishLeaderboard))
                      }
                      className={`w-full min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                        settings?.publishLeaderboard
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-emerald-500 border-emerald-400 text-neutral-950 font-extrabold hover:bg-emerald-400'
                      }`}
                    >
                      {settings?.publishLeaderboard
                        ? 'Leaderboard Publik Aktif'
                        : 'Publikasikan Leaderboard'}
                    </button>
                  )}

                  {(targetWorkflow.scoresLocked ||
                    targetWorkflow.winnersRatified ||
                    targetWorkflow.status === 'admin_approved') && (
                    <button
                      type="button"
                      onClick={() => {
                        setGovernanceModal({
                          mode: 'reopen',
                          eventId: targetWorkflow.eventId,
                          eventTitle: targetWorkflow.eventTitle
                        });
                        setGovernanceReason('');
                        setGovernanceError(null);
                      }}
                      className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Buka Kembali untuk Koreksi Resmi</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {filteredEntries.length === 0 ? (
            <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
              Belum ada peserta pada daftar penjurian.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredEntries.map((entry) => {
                const entryScores = scoresByEntryId[entry.id] || [];
                const classSubmittedScores = entryScores.filter(
                  (s) =>
                    (s.stage || 'class') === 'class' &&
                    s.status !== 'draft' &&
                    s.status !== 'revision_requested'
                );
                const assignedJudgesCount = judges.filter((j) => {
                  if (!j.isActive) return false;
                  if (j.assignedEventIds.length > 0 && !j.assignedEventIds.includes(entry.eventId)) {
                    return false;
                  }
                  if (j.assignedEntryIds.length > 0 && !j.assignedEntryIds.includes(entry.id)) {
                    return false;
                  }
                  if (
                    j.assignedClassNames.length > 0 &&
                    !j.assignedClassNames.some(
                      (c) => c.toLowerCase() === entry.className.toLowerCase()
                    )
                  ) {
                    return false;
                  }
                  return true;
                }).length;
                const avg =
                  classSubmittedScores.length > 0
                    ? classSubmittedScores.reduce((sum, s) => sum + s.normalizedScore, 0) /
                      classSubmittedScores.length
                    : null;
                const hasPhoto = Boolean(entry.photoUrl) && !brokenImages[entry.id];

                return (
                  <div
                    key={entry.id}
                    className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {hasPhoto ? (
                        <img
                          src={entry.photoUrl}
                          alt={entry.geckoName}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [entry.id]: true }))
                          }
                          className="w-16 h-16 rounded-xl object-cover border border-neutral-800 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-600 shrink-0">
                          <ImageOff className="w-5 h-5" />
                        </div>
                      )}

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="text-sm font-bold text-white">{entry.geckoName}</h5>
                          <span className="text-xs font-semibold text-emerald-400">
                            {entry.className}
                          </span>
                          {entry.isLocked && (
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Dikunci</span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-neutral-300">
                          {entry.farmName || entry.participantName} · {entry.morph} ({entry.sex})
                          {entry.registrationNumber ? ` · #${entry.registrationNumber}` : ''}
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {entry.eventTitle} ·{' '}
                          <strong className="font-mono text-white">
                            {classSubmittedScores.length}
                            {assignedJudgesCount > 0 ? `/${assignedJudgesCount}` : ''} juri
                          </strong>
                          {avg !== null && (
                            <span className="ml-2 font-mono font-bold text-emerald-400">
                              {entry.isLocked || workflows[entry.eventId]?.scoresLocked
                                ? 'Poin Akhir'
                                : 'Poin'}
                              : {avg.toFixed(2)}/100
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setInspectEntry(entry)}
                        className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Detail Nilai ({entryScores.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleEntryLock(entry, !entry.isLocked)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                          entry.isLocked
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                            : 'bg-neutral-900 border-neutral-700 text-neutral-200 hover:bg-neutral-800'
                        }`}
                      >
                        {entry.isLocked ? (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Buka Kunci</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Kunci Nilai</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteEntry(entry)}
                        className="p-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 cursor-pointer"
                        title="Hapus peserta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: LEADERBOARD & GRAND CHAMPION */}
      {subTab === 'leaderboard' && (
        <div className="space-y-4">
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLeaderboardStage('class')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    leaderboardStage === 'class'
                      ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                      : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:text-white'
                  }`}
                >
                  Juara 1–10 Per Kelas
                </button>
                <button
                  type="button"
                  onClick={() => setLeaderboardStage('grand_champion')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
                    leaderboardStage === 'grand_champion'
                      ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                      : 'bg-neutral-900 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10'
                  }`}
                >
                  <span>Final Grand Champion</span>
                </button>
              </div>

              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="min-h-[38px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="all">Semua Event</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>

              {leaderboardStage === 'class' && (
                <select
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  className="min-h-[38px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="all">Semua Kelas</option>
                  {availableClassNames.map((clsName) => (
                    <option key={clsName} value={clsName}>
                      {clsName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {leaderboardStage === 'class' &&
              targetGovernanceEventId &&
              (targetWorkflow?.winnersRatified || targetWorkflow?.status === 'admin_approved') && (
                <button
                  type="button"
                  disabled={isIssuingCert}
                  onClick={() =>
                    void handleIssueCertificate({
                      eventId: targetGovernanceEventId,
                      stage: 'class'
                    })
                  }
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Award className="w-4 h-4" />
                  <span>Terbitkan E-Sertifikat Juara Kelas (1–10)</span>
                </button>
              )}
          </div>

          {leaderboardStage === 'class' ? (
            leaderboard.length === 0 ? (
              <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
                Belum ada peserta di leaderboard untuk filter event/kelas yang dipilih.
              </div>
            ) : (
              <div className="space-y-4">
                {Array.from(
                  leaderboard.reduce((map, r) => {
                    const key = r.className || 'Lainnya';
                    if (!map.has(key)) map.set(key, []);
                    map.get(key)!.push(r);
                    return map;
                  }, new Map<string, JudgingLeaderboardRow[]>())
                ).map(([clsName, clsRows]) => {
                  const championRow = clsRows.find((r) => r.isClassChampion);
                  return (
                    <div
                      key={clsName}
                      className="bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden"
                    >
                      <div className="px-4 py-3 bg-neutral-900/70 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-emerald-400" />
                          <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                            Kelas: {clsName}
                          </span>
                        </div>
                        {championRow && championRow.judgeCount > 0 && (
                          <span className="px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[11px] font-bold text-amber-300">
                            Class Champion: {championRow.geckoName} ({championRow.farmName || championRow.participantName})
                          </span>
                        )}
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-neutral-800 bg-neutral-900/40 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                              <th className="py-2.5 px-4">Peringkat</th>
                              <th className="py-2.5 px-3">Peserta / Farm</th>
                              <th className="py-2.5 px-3">Gecko &amp; Morph</th>
                              <th className="py-2.5 px-3 text-center">Juri</th>
                              <th className="py-2.5 px-3 text-right">Poin</th>
                              <th className="py-2.5 px-4 text-right">E-Sertifikat</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-800/70">
                            {clsRows.map((row) => {
                              const rankNum = row.classRank || row.rank;
                              const existingClassCert =
                                certificates.find(
                                  (c) =>
                                    !c.isRevoked &&
                                    c.entryId === row.entryId &&
                                    (c.stage || 'class') === 'class'
                                ) || row.certificate;
                              const eventRatified =
                                workflows[row.eventId]?.winnersRatified ||
                                workflows[row.eventId]?.status === 'admin_approved';

                              return (
                                <tr key={row.entryId} className="hover:bg-neutral-900/40">
                                  <td className="py-3 px-4 font-mono font-black tabular-nums">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span
                                        className={`inline-flex items-center justify-center min-w-[68px] h-7 px-2 rounded-lg ${
                                          rankNum === 1
                                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                            : rankNum === 2
                                            ? 'bg-neutral-200/15 text-neutral-200 border border-neutral-400/30'
                                            : rankNum === 3
                                            ? 'bg-orange-500/15 text-orange-300 border border-orange-500/30'
                                            : 'bg-neutral-900 text-neutral-300 border border-neutral-800'
                                        }`}
                                      >
                                        {formatRankLabel(rankNum, 'class')}
                                      </span>
                                      {row.isClassChampion && (
                                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-sans font-extrabold text-amber-300">
                                          Class Champion
                                        </span>
                                      )}
                                    </div>
                                    {row.needsSpecialRejudge && (
                                      <div className="text-[10px] font-sans font-bold text-rose-300 mt-1">
                                        Perlu Penilaian Ulang Khusus
                                      </div>
                                    )}
                                    {row.tieBreakNote && !row.needsSpecialRejudge && (
                                      <div className="text-[10px] font-sans font-normal text-amber-400 mt-1 max-w-[180px]">
                                        {row.tieBreakNote}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3 px-3">
                                    <div className="font-bold text-white">
                                      {row.farmName || row.participantName}
                                    </div>
                                    {row.farmName && (
                                      <div className="text-[11px] text-neutral-400">
                                        {row.participantName}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3 px-3">
                                    <div className="font-semibold text-white">{row.geckoName}</div>
                                    <div className="text-[11px] text-neutral-400">{row.morph}</div>
                                  </td>
                                  <td className="py-3 px-3 text-center font-mono tabular-nums text-neutral-300">
                                    {row.judgeCount}
                                    {row.assignedJudgeCount ? `/${row.assignedJudgeCount}` : ''}
                                  </td>
                                  <td className="py-3 px-3 text-right">
                                    <div className="font-mono font-black tabular-nums text-white">
                                      {row.judgeCount > 0 ? row.averageScore.toFixed(2) : '-'}
                                    </div>
                                    {row.skorStatus === 'akhir' && (
                                      <div className="text-[10px] text-neutral-400">
                                        Poin Akhir
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    {existingClassCert && !existingClassCert.isRevoked ? (
                                      <button
                                        type="button"
                                        onClick={() => setPreviewCert(existingClassCert)}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold cursor-pointer"
                                      >
                                        Lihat
                                      </button>
                                    ) : eventRatified && rankNum <= 10 && row.judgeCount > 0 ? (
                                      <button
                                        type="button"
                                        disabled={isIssuingCert}
                                        onClick={() =>
                                          void handleIssueCertificate({
                                            entryId: row.entryId,
                                            stage: 'class'
                                          })
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                      >
                                        Terbitkan
                                      </button>
                                    ) : (
                                      <span className="text-[11px] text-neutral-500">-</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-4">
              {targetWorkflow && (
                <div className="bg-neutral-950 border border-amber-500/35 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h5 className="text-sm font-extrabold text-white">
                          Kontrol Final Grand Champion — {targetWorkflow.eventTitle}
                        </h5>
                        <span className="px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/40 text-[10px] font-bold text-amber-300 uppercase">
                          {targetWorkflow.gcStatus === 'sent_to_panitia'
                            ? 'Terkirim ke Panitia'
                            : targetWorkflow.gcStatus === 'ratified'
                            ? 'Grand Champion Ditetapkan'
                            : targetWorkflow.gcStatus === 'scores_locked'
                            ? 'Nilai GC Terkunci'
                            : targetWorkflow.gcStatus === 'in_progress'
                            ? 'Penilaian GC Berlangsung'
                            : 'Belum Dimulai'}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 text-justify">
                        Final Grand Champion hanya diikuti seluruh Class Champion (Juara 1 setiap kelas) dan dinilai ulang dari nol menggunakan 7 kriteria standar oleh Juri.
                      </p>
                    </div>

                    {(() => {
                      const gcNotStarted =
                        !targetWorkflow.gcStatus || targetWorkflow.gcStatus === 'not_started';
                      const gcFinalized =
                        targetWorkflow.gcStatus === 'scores_locked' ||
                        targetWorkflow.gcStatus === 'ratified' ||
                        targetWorkflow.gcStatus === 'sent_to_panitia';
                      const gcRatifiedOrSent =
                        targetWorkflow.gcStatus === 'ratified' ||
                        targetWorkflow.gcStatus === 'sent_to_panitia';

                      return (
                        <div className="flex flex-col gap-2 w-full">
                          <button
                            type="button"
                            disabled={isGovernanceActionBusy || gcFinalized}
                            onClick={() => {
                              if (gcNotStarted) {
                                void handleInitGrandChampion(targetWorkflow.eventId);
                              } else {
                                void handleLockGcScores(targetWorkflow.eventId);
                              }
                            }}
                            className={`w-full min-h-[40px] px-4 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              gcFinalized
                                ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                                : 'bg-rose-600 hover:bg-rose-500 border-rose-500 text-white'
                            }`}
                          >
                            {gcFinalized ? '1. GC Terfinalisasi' : '1. Finalisasi GC'}
                          </button>

                          <button
                            type="button"
                            disabled={
                              isGovernanceActionBusy ||
                              targetWorkflow.gcStatus !== 'scores_locked'
                            }
                            onClick={() => void handleRatifyGc(targetWorkflow.eventId)}
                            className={`w-full min-h-[40px] px-4 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              gcRatifiedOrSent
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                : 'bg-amber-400 hover:bg-amber-300 border-amber-300 text-neutral-950'
                            }`}
                          >
                            {gcRatifiedOrSent ? '2. GC Ditetapkan' : '2. Tetapkan GC'}
                          </button>

                          <button
                            type="button"
                            disabled={
                              isGovernanceActionBusy || targetWorkflow.gcStatus !== 'ratified'
                            }
                            onClick={() => void handleSendGcToPanitia(targetWorkflow.eventId)}
                            className={`w-full min-h-[40px] px-4 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-center cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              targetWorkflow.gcStatus === 'sent_to_panitia'
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-400 text-neutral-950'
                            }`}
                          >
                            {targetWorkflow.gcStatus === 'sent_to_panitia'
                              ? '3. GC Terkirim ke Panitia'
                              : '3. Kirim GC ke Panitia'}
                          </button>

                          {gcRatifiedOrSent && (
                            <button
                              type="button"
                              disabled={isIssuingCert}
                              onClick={() =>
                                void handleIssueCertificate({
                                  eventId: targetWorkflow.eventId,
                                  stage: 'grand_champion'
                                })
                              }
                              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              Terbitkan E-Sertifikat GC
                            </button>
                          )}

                          {gcFinalized && (
                            <button
                              type="button"
                              onClick={() => {
                                setGovernanceModal({
                                  mode: 'reopen_gc',
                                  eventId: targetWorkflow.eventId,
                                  eventTitle: targetWorkflow.eventTitle
                                });
                                setGovernanceReason('');
                                setGovernanceError(null);
                              }}
                              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-amber-500/40 text-amber-300 text-xs font-bold cursor-pointer"
                            >
                              Buka Kembali GC
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {gcLeaderboard.length === 0 ? (
                <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
                  Final Grand Champion belum dimulai. Tetapkan Pemenang Kelas terlebih dahulu.
                </div>
              ) : (
                <div className="bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-neutral-800 bg-neutral-900/70 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          <th className="py-3 px-4">Gelar Final GC</th>
                          <th className="py-3 px-3">Peserta / Farm</th>
                          <th className="py-3 px-3">Gecko &amp; Morph</th>
                          <th className="py-3 px-3">Kelas Asal</th>
                          <th className="py-3 px-3 text-center">Juri GC</th>
                          <th className="py-3 px-3 text-right">Poin GC</th>
                          <th className="py-3 px-4 text-right">E-Sertifikat</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-800/70">
                        {gcLeaderboard.map((row) => {
                          const existingGcCert =
                            certificates.find(
                              (c) =>
                                !c.isRevoked &&
                                c.entryId === row.entryId &&
                                c.stage === 'grand_champion'
                            ) || row.certificate;
                          const gcRatified =
                            workflows[row.eventId]?.gcStatus === 'ratified' ||
                            workflows[row.eventId]?.gcStatus === 'sent_to_panitia';

                          return (
                            <tr key={`gc-${row.entryId}`} className="hover:bg-neutral-900/40">
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-flex items-center px-2.5 py-1 rounded-lg font-bold ${
                                    row.rank === 1
                                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                                      : 'bg-neutral-900 text-neutral-200 border border-neutral-700'
                                  }`}
                                >
                                  {formatRankLabel(row.rank, 'grand_champion')}
                                </span>
                                {row.needsSpecialRejudge && (
                                  <div className="text-[10px] font-bold text-rose-300 mt-1">
                                    Perlu Penilaian Ulang Khusus
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 font-bold text-white">
                                {row.farmName || row.participantName}
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-semibold text-white">{row.geckoName}</div>
                                <div className="text-[11px] text-neutral-400">{row.morph}</div>
                              </td>
                              <td className="py-3 px-3 text-emerald-400 font-semibold">
                                {row.className}
                              </td>
                              <td className="py-3 px-3 text-center font-mono tabular-nums text-neutral-300">
                                {row.judgeCount}
                                {row.assignedJudgeCount ? `/${row.assignedJudgeCount}` : ''}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-black tabular-nums text-white">
                                {row.judgeCount > 0 ? row.averageScore.toFixed(2) : '-'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                {existingGcCert && !existingGcCert.isRevoked ? (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewCert(existingGcCert)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold cursor-pointer"
                                  >
                                    Lihat
                                  </button>
                                ) : gcRatified && row.judgeCount > 0 ? (
                                  <button
                                    type="button"
                                    disabled={isIssuingCert}
                                    onClick={() =>
                                      void handleIssueCertificate({
                                        entryId: row.entryId,
                                        stage: 'grand_champion'
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    Terbitkan
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-neutral-500">-</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-white">Log Aktivitas Penjurian</h4>
              <p className="text-xs text-neutral-400 text-justify">
                Mencatat riwayat keputusan panitia, pembaruan nilai juri, pemeriksaan kesamaan nilai, penguncian, dan penerbitan E-Sertifikat kontes.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                value={auditFilterMode}
                onChange={(e) => setAuditFilterMode(e.target.value as 'all' | 'decisions')}
                className="min-h-[38px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="all">Semua Aktivitas</option>
                <option value="decisions">Keputusan Panitia &amp; Juri</option>
              </select>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Cari nama, keputusan, atau gecko..."
                  className="w-full min-h-[38px] pl-9 pr-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          {filteredAuditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-400">
              Belum ada catatan audit log penjurian.
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {filteredAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          log.actorRole === 'admin'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : log.actorRole === 'panitia'
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {log.actorRole}
                      </span>
                      <span className="font-bold text-white">{log.actorName}</span>
                      <span className="text-neutral-500">·</span>
                      <span className="font-semibold text-amber-300">{log.actionLabel}</span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                      {log.timestampWib}
                    </span>
                  </div>
                  <p className="text-neutral-300">{log.details}</p>
                  {log.reason && (
                    <div className="text-[11px] text-amber-200 bg-neutral-950 border border-neutral-800 px-2.5 py-1.5 rounded-lg">
                      <strong>Alasan Resmi:</strong> {log.reason}
                    </div>
                  )}
                  {(log.previousValue || log.newValue) && (
                    <div className="text-[11px] font-mono text-neutral-400">
                      {log.previousValue ? `${log.previousValue} -> ` : ''}
                      {log.newValue || ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CRITERION MODAL */}
      {criterionModalOpen && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setCriterionModalOpen(false)}
        >
          <form
            onSubmit={handleSaveCriterion}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">
                {editingCriterion ? 'Edit Kriteria Penilaian' : 'Tambah Kriteria Penilaian'}
              </h4>
              <button
                type="button"
                onClick={() => setCriterionModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-300 mb-1">
                  Nama Kriteria *
                </label>
                <input
                  type="text"
                  required
                  value={critName}
                  onChange={(e) => setCritName(e.target.value)}
                  placeholder="Contoh: Color Quality"
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-300 mb-1">Deskripsi</label>
                <input
                  type="text"
                  value={critDesc}
                  onChange={(e) => setCritDesc(e.target.value)}
                  placeholder="Keterangan aspek penilaian"
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Bobot Poin *</label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    required
                    value={critWeight}
                    onChange={(e) => setCritWeight(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Poin Maks *</label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    required
                    value={critMaxScore}
                    onChange={(e) => setCritMaxScore(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    value={critOrder}
                    onChange={(e) => setCritOrder(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-neutral-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={critActive}
                  onChange={(e) => setCritActive(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500"
                />
                <span>Aktifkan kriteria pada formulir juri</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCriterionModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingCriterion}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isSavingCriterion ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CLASS MODAL */}
      {classModalOpen && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setClassModalOpen(false)}
        >
          <form
            onSubmit={handleSaveClass}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">
                {editingClass ? 'Edit Kelas Kompetisi' : 'Tambah Kelas Kompetisi'}
              </h4>
              <button
                type="button"
                onClick={() => setClassModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-300 mb-1">Nama Kelas *</label>
                <input
                  type="text"
                  required
                  value={classNameInput}
                  onChange={(e) => setClassNameInput(e.target.value)}
                  placeholder="Contoh: Tremper / Tangerine"
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-300 mb-1">Deskripsi</label>
                <input
                  type="text"
                  value={classDescInput}
                  onChange={(e) => setClassDescInput(e.target.value)}
                  placeholder="Keterangan kelas kompetisi"
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    value={classOrderInput}
                    onChange={(e) => setClassOrderInput(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white"
                  />
                </div>
                <label className="flex items-center gap-2 text-neutral-300 cursor-pointer pt-5">
                  <input
                    type="checkbox"
                    checked={classActiveInput}
                    onChange={(e) => setClassActiveInput(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                  <span>Kelas Aktif</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClassModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingClass}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isSavingClass ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* JUDGE ACCOUNT MODAL */}
      {judgeModalOpen && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
          onClick={() => setJudgeModalOpen(false)}
        >
          <form
            onSubmit={handleSaveJudge}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">
                {editingJudge ? 'Edit Akun & Penugasan Juri' : 'Buat Akun Juri Baru'}
              </h4>
              <button
                type="button"
                onClick={() => setJudgeModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs max-h-[70vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Nama Juri *</label>
                  <input
                    type="text"
                    required
                    value={jName}
                    onChange={(e) => setJName(e.target.value)}
                    placeholder="Nama Lengkap Juri"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Username *</label>
                  <input
                    type="text"
                    required
                    value={jUsername}
                    onChange={(e) => setJUsername(e.target.value)}
                    placeholder="juri_satu"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-300 mb-1">
                  {editingJudge ? 'Password Baru (Opsional)' : 'Password *'}
                </label>
                <input
                  type="password"
                  required={!editingJudge}
                  minLength={6}
                  value={jPassword}
                  onChange={(e) => setJPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-300 mb-1.5">
                  Penugasan Event Kontes ({jEventIds.length} dipilih)
                </label>
                <div className="space-y-1.5 max-h-32 overflow-y-auto p-2.5 rounded-xl bg-neutral-950 border border-neutral-800">
                  {events.length === 0 ? (
                    <span className="text-neutral-500">Belum ada event kontes.</span>
                  ) : (
                    events.map((ev) => (
                      <label key={ev.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={jEventIds.includes(ev.id)}
                          onChange={(e) =>
                            setJEventIds((prev) =>
                              e.target.checked
                                ? [...prev, ev.id]
                                : prev.filter((id) => id !== ev.id)
                            )
                          }
                          className="w-4 h-4 accent-emerald-500"
                        />
                        <span className="text-neutral-200 truncate">{ev.title}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <label className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="font-bold text-white">Juri Babak Final Grand Champion</div>
                  <div className="text-[11px] text-neutral-400">
                    Izinkan juri ini menilai seluruh Class Champion di babak Grand Champion
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={jCanJudgeGc}
                  onChange={(e) => setJCanJudgeGc(e.target.checked)}
                  className="w-4 h-4 accent-amber-400"
                />
              </label>

            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setJudgeModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingJudge}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isSavingJudge ? 'Menyimpan...' : 'Simpan Akun'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANUAL ENTRY MODAL */}
      {manualEntryModalOpen && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
          onClick={() => setManualEntryModalOpen(false)}
        >
          <form
            onSubmit={handleSaveManualEntry}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Tambah Peserta Penjurian Manual</h4>
              <button
                type="button"
                onClick={() => setManualEntryModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs max-h-[70vh] overflow-y-auto pr-1">
              <div>
                <label className="block font-semibold text-neutral-300 mb-1">Event Kontes *</label>
                <select
                  required
                  value={mEventId}
                  onChange={(e) => setMEventId(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                >
                  <option value="">Pilih event...</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Nama Peserta *
                  </label>
                  <input
                    type="text"
                    required
                    value={mParticipantName}
                    onChange={(e) => setMParticipantName(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Nama Farm</label>
                  <input
                    type="text"
                    value={mFarmName}
                    onChange={(e) => setMFarmName(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Nama Gecko *</label>
                  <input
                    type="text"
                    required
                    value={mGeckoName}
                    onChange={(e) => setMGeckoName(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Kelas Kompetisi *
                  </label>
                  <select
                    required
                    value={mClassName}
                    onChange={(e) => setMClassName(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Morph</label>
                  <input
                    type="text"
                    value={mMorph}
                    onChange={(e) => setMMorph(e.target.value)}
                    placeholder="Black Night"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Kelamin</label>
                  <select
                    value={mSex}
                    onChange={(e) => setMSex(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">No. Reg</label>
                  <input
                    type="text"
                    value={mRegNo}
                    onChange={(e) => setMRegNo(e.target.value)}
                    placeholder="Otomatis jika kosong"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-300 mb-1">
                  URL Foto Gecko (Opsional)
                </label>
                <input
                  type="text"
                  value={mPhotoUrl}
                  onChange={(e) => setMPhotoUrl(e.target.value)}
                  placeholder="https://... atau /assets/..."
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setManualEntryModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingManualEntry}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isSavingManualEntry ? 'Menyimpan...' : 'Tambah Peserta'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* INSPECT ALL JUDGES' SCORES MODAL */}
      {inspectEntry && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
          onClick={() => setInspectEntry(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[88vh]"
          >
            <div className="px-5 py-4 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold text-emerald-400 uppercase">
                  Rincian Penilaian Semua Juri · {inspectEntry.className}
                </div>
                <h4 className="text-base font-bold text-white">
                  {inspectEntry.geckoName} — {inspectEntry.farmName || inspectEntry.participantName}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectEntry(null)}
                className="p-2 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {(scoresByEntryId[inspectEntry.id] || []).length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
                  Belum ada juri yang mengisi nilai untuk peserta ini.
                </div>
              ) : (
                <div className="space-y-3">
                  {(scoresByEntryId[inspectEntry.id] || []).map((s) => (
                    <div
                      key={s.id}
                      className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-emerald-400" />
                          <span className="font-bold text-white">{s.judgeName}</span>
                          {s.stage === 'grand_champion' && (
                            <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-[10px] font-bold text-amber-300">
                              Final GC
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-[10px] font-bold uppercase text-neutral-300">
                            {s.status}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-sm text-emerald-400">
                            {s.normalizedScore.toFixed(2)}/100
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleToggleScoreLock(s, !s.isLocked)}
                            className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-[11px] font-semibold text-amber-300 cursor-pointer"
                          >
                            {s.isLocked ? 'Buka Kunci' : 'Kunci'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {s.weightedBreakdown.map((b) => (
                          <div
                            key={b.criterionId}
                            className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-between"
                          >
                            <span className="text-neutral-400 truncate pr-2">{b.criterionName}</span>
                            <span className="font-mono font-bold text-white shrink-0">
                              {b.pointsEarned}/{b.weight}
                            </span>
                          </div>
                        ))}
                      </div>

                      {s.notes && (
                        <div className="p-2.5 rounded-lg bg-neutral-900/70 border border-neutral-800 text-neutral-300">
                          <strong className="text-neutral-200">Catatan Juri:</strong> {s.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-neutral-800">
                <input
                  type="text"
                  value={lockReasonInput}
                  onChange={(e) => setLockReasonInput(e.target.value)}
                  placeholder="Catatan / alasan kunci atau buka kunci (dicatat di Audit Log)..."
                  className="flex-1 px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleToggleEntryLock(inspectEntry, !inspectEntry.isLocked)}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-extrabold cursor-pointer shrink-0"
                >
                  {inspectEntry.isLocked ? 'Buka Kunci Peserta' : 'Kunci Seluruh Nilai'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RETURN TO PANITIA / REOPEN LOCKED RESULTS MODAL */}
      {governanceModal && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => !isSubmittingGovernance && setGovernanceModal(null)}
        >
          <form
            onSubmit={handleSubmitGovernanceReason}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">
                {governanceModal.mode === 'return'
                  ? 'Kembalikan Rekap ke Panitia'
                  : governanceModal.mode === 'reopen_gc'
                  ? 'Buka Kembali Babak Grand Champion (Koreksi Resmi)'
                  : 'Buka Kembali Hasil Terkunci (Koreksi Resmi)'}
              </h4>
              <button
                type="button"
                disabled={isSubmittingGovernance}
                onClick={() => setGovernanceModal(null)}
                className="p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs space-y-1">
              <div className="font-bold text-white">{governanceModal.eventTitle}</div>
              <p className="text-neutral-400">
                {governanceModal.mode === 'return'
                  ? 'Panitia akan menerima notifikasi untuk meninjau ulang atau meminta revisi kepada Juri.'
                  : 'Seluruh tindakan pembukaan kembali tercatat permanen di Audit Log dengan identitas Admin, timestamp WIB, dan alasan resmi.'}
              </p>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-neutral-300">
                Alasan Wajib (Minimal 5 karakter) *
              </label>
              <textarea
                required
                rows={3}
                value={governanceReason}
                onChange={(e) => {
                  setGovernanceReason(e.target.value);
                  if (governanceError) setGovernanceError(null);
                }}
                placeholder={
                  governanceModal.mode === 'return'
                    ? 'Contoh: Terdapat peserta kelas Open yang belum dinilai juri kedua...'
                    : 'Contoh: Koreksi resmi penjumlahan entri peserta #GH-102 sesuai berita acara...'
                }
                className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 resize-none"
              />
              {governanceError && (
                <p className="text-xs text-rose-400 font-medium">{governanceError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isSubmittingGovernance}
                onClick={() => setGovernanceModal(null)}
                className="px-3.5 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmittingGovernance}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                  governanceModal.mode === 'return'
                    ? 'bg-rose-500 hover:bg-rose-400 text-neutral-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-neutral-950'
                }`}
              >
                {isSubmittingGovernance
                  ? 'Memproses...'
                  : governanceModal.mode === 'return'
                    ? 'Kembalikan ke Panitia'
                    : 'Buka Kembali & Catat Log'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* E-Certificate Modal */}
      <JudgingCertificateModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
      />
    </div>
  );
};
