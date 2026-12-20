import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  ImageOff,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trophy,
  X,
  ZoomIn
} from 'lucide-react';
import {
  JudgeAccount,
  JudgeScoreRecord,
  JudgingCompetitionClass,
  JudgingContestSettings,
  JudgingCriterion,
  JudgingEntry,
  JudgingEventWorkflow,
  JudgingNotification,
  JudgingStage
} from '../types/judging';
import { safeLocalStorageSetItem } from '../utils/safeStorage';

const JUDGE_WORKSPACE_CACHE_PREFIX = 'geckohub_judge_workspace_v1_';
const JUDGE_RESET_AT_KEY = 'geckohub_judge_reset_at_v1';

function loadJudgeWorkspaceCache(
  judgeId: string
): { entries: JudgingEntry[]; myScores: JudgeScoreRecord[] } | null {
  if (!judgeId) return null;
  try {
    const raw = localStorage.getItem(`${JUDGE_WORKSPACE_CACHE_PREFIX}${judgeId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      myScores: Array.isArray(parsed.myScores) ? parsed.myScores : []
    };
  } catch {
    return null;
  }
}

function saveJudgeWorkspaceCache(
  judgeId: string,
  entries: JudgingEntry[],
  myScores: JudgeScoreRecord[]
): void {
  if (!judgeId) return;
  try {
    const fullPayload = JSON.stringify({
      entries: entries || [],
      myScores: myScores || [],
      updatedAt: new Date().toISOString()
    });
    if (safeLocalStorageSetItem(`${JUDGE_WORKSPACE_CACHE_PREFIX}${judgeId}`, fullPayload)) {
      return;
    }
    const compactEntries = (entries || []).map((e) => ({
      ...e,
      photoUrl:
        e.photoUrl && e.photoUrl.startsWith('data:image/') && e.photoUrl.length > 24_000
          ? undefined
          : e.photoUrl
    }));
    safeLocalStorageSetItem(
      `${JUDGE_WORKSPACE_CACHE_PREFIX}${judgeId}`,
      JSON.stringify({
        entries: compactEntries,
        myScores: myScores || [],
        updatedAt: new Date().toISOString()
      })
    );
  } catch {}
}

interface JudgeAssignedEvent {
  id: string;
  title: string;
  eventDate?: string;
  eventLocation?: string;
  eventClasses?: string[];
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

interface JudgeDashboardViewProps {
  judgeToken: string;
  initialAccount?: JudgeAccount | null;
}

function previewScoreSummary(
  criteria: JudgingCriterion[],
  draftScores: Record<string, string>
): { totalWeighted: number; totalWeight: number; normalized: number } {
  let totalWeighted = 0;
  let totalWeight = 0;

  for (const c of criteria) {
    totalWeight += c.weight;
    const rawStr = draftScores[c.id];
    const parsed = rawStr !== undefined && rawStr !== '' ? Number(rawStr) : 0;
    const clamped = Number.isFinite(parsed) ? Math.min(c.maxScore, Math.max(0, parsed)) : 0;
    const ratio = c.maxScore > 0 ? clamped / c.maxScore : 0;
    totalWeighted += ratio * c.weight;
  }

  const normalized =
    totalWeight > 0 ? Math.round((totalWeighted / totalWeight) * 10000) / 100 : 0;
  return {
    totalWeighted: Math.round(totalWeighted * 100) / 100,
    totalWeight: Math.round(totalWeight * 100) / 100,
    normalized
  };
}

export const JudgeDashboardView: React.FC<JudgeDashboardViewProps> = ({
  judgeToken,
  initialAccount
}) => {
  const [account, setAccount] = useState<JudgeAccount | null>(initialAccount || null);
  const [criteria, setCriteria] = useState<JudgingCriterion[]>([]);
  const [classes, setClasses] = useState<JudgingCompetitionClass[]>([]);
  const [settings, setSettings] = useState<JudgingContestSettings | null>(null);
  const [events, setEvents] = useState<JudgeAssignedEvent[]>([]);
  const [entries, setEntries] = useState<JudgingEntry[]>([]);
  const [gcFinalists, setGcFinalists] = useState<JudgingEntry[]>([]);
  const [activeStage, setActiveStage] = useState<JudgingStage>('class');
  const [myScores, setMyScores] = useState<JudgeScoreRecord[]>([]);
  const [workflows, setWorkflows] = useState<Record<string, JudgingEventWorkflow>>({});
  const [notifications, setNotifications] = useState<JudgingNotification[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Filters
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'draft' | 'revision_requested' | 'submitted' | 'locked'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Scoring Modal State
  const [activeEntry, setActiveEntry] = useState<JudgingEntry | null>(null);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState('');
  const [isSavingScore, setIsSavingScore] = useState(false);
  const [scoreFormError, setScoreFormError] = useState<string | null>(null);
  const [confirmSubmitModalOpen, setConfirmSubmitModalOpen] = useState(false);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const didRestoreJudgeCacheRef = useRef<Record<string, boolean>>({});

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4500);
  };

  const fetchWorkspace = useCallback(async (manual = false) => {
    if (!judgeToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      let res = await fetch(`/api/judging/judge/me?_ts=${Date.now()}`, {
        headers: { 'x-judge-token': judgeToken },
        cache: 'no-store'
      });
      let data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memuat workspace penilaian juri.');
        return;
      }

      const resolvedJudgeId = String(data.account?.id || initialAccount?.id || '').trim();
      let loadedEntries: JudgingEntry[] = Array.isArray(data.entries) ? data.entries : [];
      let loadedScores: JudgeScoreRecord[] = Array.isArray(data.myScores) ? data.myScores : [];

      const serverResetAt =
        typeof data.contestParticipantsResetAt === 'string' && data.contestParticipantsResetAt.trim()
          ? data.contestParticipantsResetAt.trim()
          : '';
      const prevJudgeResetAt = localStorage.getItem(JUDGE_RESET_AT_KEY) || '';
      const hasNewContestReset = Boolean(serverResetAt && serverResetAt !== prevJudgeResetAt);
      const deletedEventIdsSet = new Set<string>(
        Array.isArray(data.deletedEventIds)
          ? data.deletedEventIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)
          : []
      );
      if (hasNewContestReset && resolvedJudgeId) {
        localStorage.removeItem(`${JUDGE_WORKSPACE_CACHE_PREFIX}${resolvedJudgeId}`);
        safeLocalStorageSetItem(JUDGE_RESET_AT_KEY, serverResetAt);
      }

      if (resolvedJudgeId && !didRestoreJudgeCacheRef.current[resolvedJudgeId] && !hasNewContestReset) {
        didRestoreJudgeCacheRef.current[resolvedJudgeId] = true;
        const cached = loadJudgeWorkspaceCache(resolvedJudgeId);
        if (cached && (cached.entries.length > 0 || cached.myScores.length > 0)) {
          const resetMs = serverResetAt ? Date.parse(serverResetAt) : NaN;
          const validCachedEntries = cached.entries.filter((ce) => {
            if (deletedEventIdsSet.has(ce.eventId)) return false;
            if (Number.isFinite(resetMs)) {
              const t = Date.parse(ce.createdAt || ce.updatedAt || '');
              if (!Number.isFinite(t) || t <= resetMs) return false;
            }
            return true;
          });
          const validEntryIdSet = new Set(validCachedEntries.map((e) => e.id));
          const missingEntries = validCachedEntries.filter(
            (ce) =>
              !loadedEntries.some(
                (le) =>
                  le.id === ce.id ||
                  (le.eventId === ce.eventId &&
                    le.participantUserId === ce.participantUserId &&
                    le.geckoId === ce.geckoId)
              )
          );
          const missingScores = cached.myScores.filter((cs) => {
            if (!validEntryIdSet.has(cs.entryId) && !loadedEntries.some((le) => le.id === cs.entryId)) {
              return false;
            }
            const srv = loadedScores.find(
              (ls) => ls.entryId === cs.entryId && (ls.stage || 'class') === (cs.stage || 'class')
            );
            return (
              !srv ||
              (srv.status === 'draft' &&
                (cs.status === 'submitted' || cs.status === 'panitia_approved'))
            );
          });

          if (missingEntries.length > 0 || missingScores.length > 0) {
            try {
              const restoreRes = await fetch('/api/judging/judge/restore-cache', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'x-judge-token': judgeToken
                },
                body: JSON.stringify({
                  entries: missingEntries,
                  myScores: missingScores
                })
              });
              const restoreData = await restoreRes.json().catch(() => null);
              if (
                restoreRes.ok &&
                restoreData?.success &&
                (Number(restoreData.restoredEntries || 0) > 0 ||
                  Number(restoreData.restoredScores || 0) > 0)
              ) {
                res = await fetch(`/api/judging/judge/me?_ts=${Date.now()}`, {
                  headers: { 'x-judge-token': judgeToken },
                  cache: 'no-store'
                });
                const refreshed = await res.json();
                if (res.ok && refreshed?.success) {
                  data = refreshed;
                  loadedEntries = Array.isArray(data.entries) ? data.entries : loadedEntries;
                  loadedScores = Array.isArray(data.myScores) ? data.myScores : loadedScores;
                }
              }
            } catch {}
          }
        }
      }

      const loadedGcFinalists = Array.isArray(data.gcFinalists) ? data.gcFinalists : [];
      setAccount(data.account || null);
      setCriteria(Array.isArray(data.criteria) ? data.criteria : []);
      setClasses(Array.isArray(data.classes) ? data.classes : []);
      setSettings(data.settings || null);
      setEvents(Array.isArray(data.events) ? data.events : []);
      setEntries(loadedEntries);
      setGcFinalists(loadedGcFinalists);
      setBrokenImages({});
      if (loadedGcFinalists.length === 0) {
        setActiveStage('class');
      }
      setMyScores(loadedScores);
      setWorkflows(data.workflows && typeof data.workflows === 'object' ? data.workflows : {});
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);

      if (resolvedJudgeId && (loadedEntries.length > 0 || loadedScores.length > 0)) {
        saveJudgeWorkspaceCache(resolvedJudgeId, loadedEntries, loadedScores);
      }
      if (manual) {
        showToast('Daftar penilaian juri berhasil dimuat ulang.');
      }
    } catch {
      setErrorMsg('Gagal terhubung ke server penjurian.');
    } finally {
      setIsLoading(false);
    }
  }, [judgeToken, initialAccount?.id]);

  useEffect(() => {
    void fetchWorkspace();
  }, [fetchWorkspace]);

  const handleMarkNotificationRead = async (notifId: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)));
    try {
      await fetch(`/api/judging/notifications/${encodeURIComponent(notifId)}/read`, {
        method: 'PATCH',
        headers: { 'x-judge-token': judgeToken }
      });
    } catch {}
  };

  const activeEntriesList = useMemo(
    () => (activeStage === 'grand_champion' ? gcFinalists : entries),
    [activeStage, gcFinalists, entries]
  );

  const scoreByEntryId = useMemo(() => {
    const map: Record<string, JudgeScoreRecord> = {};
    for (const s of myScores) {
      if ((s.stage || 'class') === activeStage) {
        map[s.entryId] = s;
      }
    }
    return map;
  }, [myScores, activeStage]);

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
    for (const e of activeEntriesList) {
      if ((selectedEventId === 'all' || e.eventId === selectedEventId) && e.className) {
        set.add(e.className);
      }
    }
    if (set.size === 0) {
      for (const c of classes) set.add(c.name);
    }
    return Array.from(set);
  }, [events, classes, activeEntriesList, selectedEventId]);

  const getEffectiveEntryStatus = useCallback(
    (entry: JudgingEntry): 'pending' | 'draft' | 'revision_requested' | 'submitted' | 'locked' => {
      const s = scoreByEntryId[entry.id];
      const wf = workflows[entry.eventId];
      const stageLocked =
        activeStage === 'grand_champion'
          ? wf?.gcStatus === 'scores_locked' ||
            wf?.gcStatus === 'ratified' ||
            wf?.gcStatus === 'sent_to_panitia'
          : Boolean(
              wf?.scoresLocked ||
                wf?.winnersRatified ||
                wf?.status === 'admin_approved' ||
                entry.isLocked
            );
      if (
        stageLocked ||
        s?.isLocked ||
        s?.status === 'admin_approved' ||
        s?.status === 'locked'
      ) {
        return 'locked';
      }
      if (s?.status === 'revision_requested') return 'revision_requested';
      if (s?.status === 'submitted' || s?.status === 'panitia_approved') return 'submitted';
      if (s?.status === 'draft') return 'draft';
      return 'pending';
    },
    [scoreByEntryId, workflows, activeStage]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeEntriesList.filter((entry) => {
      if (selectedEventId !== 'all' && entry.eventId !== selectedEventId) return false;
      if (selectedClass !== 'all' && entry.className.toLowerCase() !== selectedClass.toLowerCase()) {
        return false;
      }
      const effectiveStatus = getEffectiveEntryStatus(entry);
      if (statusFilter !== 'all' && effectiveStatus !== statusFilter) return false;

      if (q) {
        const hay = [
          entry.geckoName,
          entry.participantName,
          entry.farmName || '',
          entry.morph,
          entry.species,
          entry.className,
          entry.registrationNumber || '',
          entry.ticketCode || ''
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeEntriesList, selectedEventId, selectedClass, statusFilter, searchQuery, getEffectiveEntryStatus]);

  const stats = useMemo(() => {
    let submitted = 0;
    let locked = 0;
    let draft = 0;
    let revisionRequested = 0;
    for (const e of activeEntriesList) {
      const st = getEffectiveEntryStatus(e);
      if (st === 'locked') locked++;
      else if (st === 'submitted') submitted++;
      else if (st === 'revision_requested') revisionRequested++;
      else if (st === 'draft') draft++;
    }
    return {
      total: activeEntriesList.length,
      submitted: submitted + locked,
      draft,
      revisionRequested,
      pending: Math.max(0, activeEntriesList.length - submitted - locked - draft - revisionRequested),
      locked
    };
  }, [activeEntriesList, getEffectiveEntryStatus]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications]
  );

  const openScoringModal = (entry: JudgingEntry, explicitScore?: JudgeScoreRecord) => {
    const existing = explicitScore ?? scoreByEntryId[entry.id];
    const initialMap: Record<string, string> = {};
    for (const c of criteria) {
      const val = existing?.scores?.[c.id];
      initialMap[c.id] = val !== undefined && val !== null ? String(val) : '';
    }
    setDraftScores(initialMap);
    setDraftNotes(existing?.notes || '');
    setScoreFormError(null);
    setConfirmSubmitModalOpen(false);
    if (entry.photoUrl) {
      const imgKey = `${entry.id}::${entry.photoUrl}`;
      setBrokenImages((prev) => {
        if (!prev[imgKey] && !prev[entry.id]) return prev;
        const next = { ...prev };
        delete next[imgKey];
        delete next[entry.id];
        return next;
      });
    }
    setActiveEntry(entry);
  };

  const handleOpenNotificationAction = (n: JudgingNotification) => {
    const matchedScore = n.scoreId ? myScores.find((s) => s.id === n.scoreId) : undefined;
    const targetStage: JudgingStage =
      matchedScore?.stage ||
      (n.entryId && entries.some((e) => e.id === n.entryId)
        ? 'class'
        : n.entryId && gcFinalists.some((e) => e.id === n.entryId)
        ? 'grand_champion'
        : activeStage);
    const pool = targetStage === 'grand_champion' ? gcFinalists : entries;
    const targetEntry = n.entryId ? pool.find((e) => e.id === n.entryId) : undefined;

    void handleMarkNotificationRead(n.id);

    if (targetEntry) {
      if (targetStage !== activeStage) {
        setActiveStage(targetStage);
      }
      const existing =
        matchedScore ||
        myScores.find(
          (s) => s.entryId === targetEntry.id && (s.stage || 'class') === targetStage
        );
      openScoringModal(targetEntry, existing);
    }
  };

  const livePreview = useMemo(
    () => previewScoreSummary(criteria, draftScores),
    [criteria, draftScores]
  );

  const validateAllScoresFilled = (): boolean => {
    for (const c of criteria) {
      const raw = draftScores[c.id];
      if (raw === undefined || raw.trim() === '') {
        setScoreFormError(`Nilai kriteria "${c.name}" wajib diisi sebelum Submit Hasil.`);
        return false;
      }
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > c.maxScore) {
        setScoreFormError(`Nilai "${c.name}" harus berada di antara 0 dan ${c.maxScore}.`);
        return false;
      }
    }
    return true;
  };

  const handleSaveScore = async (mode: 'draft' | 'submit') => {
    if (!activeEntry) return;
    setScoreFormError(null);

    const numericScores: Record<string, number> = {};
    for (const c of criteria) {
      const raw = draftScores[c.id];
      if (raw === undefined || raw.trim() === '') {
        if (mode === 'submit') {
          setScoreFormError(`Nilai kriteria "${c.name}" wajib diisi sebelum Submit Hasil.`);
          return;
        }
        continue;
      }
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > c.maxScore) {
        setScoreFormError(`Nilai "${c.name}" harus berada di antara 0 dan ${c.maxScore}.`);
        return;
      }
      numericScores[c.id] = parsed;
    }

    setIsSavingScore(true);
    try {
      const res = await fetch('/api/judging/judge/scores', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-judge-token': judgeToken
        },
        body: JSON.stringify({
          entryId: activeEntry.id,
          stage: activeStage,
          mode,
          scores: numericScores,
          notes: draftNotes.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.score) {
        setScoreFormError(data.error || 'Gagal menyimpan penilaian.');
        return;
      }

      const savedScore: JudgeScoreRecord = data.score;
      setMyScores((prev) => {
        const idx = prev.findIndex(
          (s) =>
            s.id === savedScore.id ||
            (s.entryId === savedScore.entryId &&
              (s.stage || 'class') === (savedScore.stage || activeStage))
        );
        const next =
          idx >= 0
            ? prev.map((item, i) => (i === idx ? savedScore : item))
            : [...prev, savedScore];
        const jId = account?.id || initialAccount?.id || '';
        if (jId) {
          saveJudgeWorkspaceCache(jId, entries, next);
        }
        return next;
      });
      setConfirmSubmitModalOpen(false);
      setActiveEntry(null);
      showToast(
        mode === 'submit'
          ? `Submit berhasil untuk ${activeEntry.geckoName} (${savedScore.normalizedScore.toFixed(2)} / 100). Hasil kini diteruskan ke Panitia.`
          : `Draf penilaian sementara ${activeEntry.geckoName} disimpan.`
      );
    } catch {
      setScoreFormError('Gagal terhubung ke server penjurian.');
    } finally {
      setIsSavingScore(false);
    }
  };

  const resolvedActiveEntry = useMemo(() => {
    if (!activeEntry) return null;
    const fresh = activeEntriesList.find((e) => e.id === activeEntry.id);
    if (!fresh) return activeEntry;
    return {
      ...fresh,
      photoUrl: fresh.photoUrl || activeEntry.photoUrl
    };
  }, [activeEntry, activeEntriesList]);

  const activeExistingScore = resolvedActiveEntry ? scoreByEntryId[resolvedActiveEntry.id] : undefined;
  const activeWorkflow = resolvedActiveEntry ? workflows[resolvedActiveEntry.eventId] : undefined;
  const isEntryAdminLocked = Boolean(
    (activeStage === 'grand_champion'
      ? activeWorkflow?.gcStatus === 'scores_locked' ||
        activeWorkflow?.gcStatus === 'ratified' ||
        activeWorkflow?.gcStatus === 'sent_to_panitia'
      : activeWorkflow?.scoresLocked ||
        activeWorkflow?.winnersRatified ||
        activeWorkflow?.status === 'admin_approved' ||
        activeEntry?.isLocked) ||
      activeExistingScore?.isLocked ||
      activeExistingScore?.status === 'admin_approved' ||
      activeExistingScore?.status === 'locked'
  );
  const isAlreadySubmittedReadOnly = Boolean(
    activeExistingScore &&
      (activeExistingScore.status === 'submitted' ||
        activeExistingScore.status === 'panitia_approved')
  );
  const isFormReadOnly = isEntryAdminLocked || isAlreadySubmittedReadOnly;

  return (
    <div className="space-y-5">
      {/* Top Info & Scope Summary */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-neutral-400 text-justify">
            Nilai peserta sesuai kriteria kontes, simpan draf sementara, lalu tekan <strong>Submit</strong>. Hasil terkirim diteruskan ke Panitia dan tidak dapat diubah kecuali Panitia meminta revisi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchWorkspace(true)}
          disabled={isLoading}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Automatic Notifications Feed (Re-evaluation & Official Updates) */}
      {unreadNotifications.length > 0 && (
        <div className="bg-neutral-950 border border-amber-500/40 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Bell className="w-4 h-4 shrink-0" />
              <span>Pemberitahuan dari Panitia ({unreadNotifications.length} belum dibaca)</span>
            </div>
          </div>
          <div className="space-y-2">
            {unreadNotifications.slice(0, 6).map((n) => {
              const hasTargetEntry = Boolean(
                n.entryId &&
                  (entries.some((e) => e.id === n.entryId) ||
                    gcFinalists.some((e) => e.id === n.entryId))
              );
              return (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-white">{n.title}</div>
                    <p className="text-neutral-300">{n.message}</p>
                    <div className="text-[11px] font-mono text-neutral-500">{n.timestampWib}</div>
                  </div>
                  {hasTargetEntry ? (
                    <button
                      type="button"
                      onClick={() => handleOpenNotificationAction(n)}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[11px] font-extrabold cursor-pointer self-start sm:self-center shrink-0"
                    >
                      Periksa &amp; Perbarui Nilai
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleMarkNotificationRead(n.id)}
                      className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-semibold cursor-pointer self-start sm:self-center shrink-0"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
            Peserta Ditugaskan
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-white mt-1">
            {stats.total}
          </div>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
            Belum / Draf
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-amber-300 mt-1">
            {stats.pending + stats.draft}
          </div>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider">
            Perlu Revisi
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-rose-300 mt-1">
            {stats.revisionRequested}
          </div>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
            Sudah Submit
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-emerald-400 mt-1">
            {stats.submitted}
          </div>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5 col-span-2 lg:col-span-1 text-center">
          <div className="text-[11px] font-semibold text-neutral-300 uppercase tracking-wider">
            Disahkan &amp; Terkunci
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-neutral-200 mt-1">
            {stats.locked}
          </div>
        </div>
      </div>

      {/* Stage Switcher when Grand Champion Round is Active for Judge */}
      {gcFinalists.length > 0 && (
        <div className="bg-neutral-950 border border-amber-500/35 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveStage('class');
                setSelectedClass('all');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                activeStage === 'class'
                  ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                  : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:text-white'
              }`}
            >
              Penilaian Kelas ({entries.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveStage('grand_champion');
                setSelectedClass('all');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
                activeStage === 'grand_champion'
                  ? 'bg-amber-400 text-neutral-950 border-amber-300'
                  : 'bg-neutral-900 text-amber-300 border-amber-500/30 hover:bg-amber-500/10'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Babak Final Grand Champion ({gcFinalists.length})</span>
            </button>
          </div>
          {activeStage === 'grand_champion' && (
            <span className="text-[11px] text-amber-200/80">
              Penilaian ulang Class Champion menggunakan 7 kriteria standar (terpisah dari skor kelas).
            </span>
          )}
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama gecko, farm, morph, no. reg..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="min-h-[40px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="all">Semua Event Ditugaskan ({events.length})</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="min-h-[40px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="all">Semua Kelas Kontes</option>
            {availableClassNames.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Entries List */}
      {isLoading ? (
        <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl text-xs text-neutral-400 flex flex-col items-center gap-2">
          <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
          <span>Memuat daftar peserta penjurian...</span>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl space-y-2">
          <ClipboardCheck className="w-10 h-10 text-neutral-600 mx-auto" />
          <h4 className="text-sm font-bold text-white">Belum ada peserta penjurian</h4>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">
            {entries.length === 0
              ? 'Admin belum menugaskan peserta kontes untuk akun juri Anda, atau peserta event belum disinkronisasi.'
              : 'Tidak ada peserta yang sesuai dengan filter pencarian saat ini.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredEntries.map((entry) => {
            const score = scoreByEntryId[entry.id];
            const wf = workflows[entry.eventId];
            const locked = Boolean(
              (activeStage === 'grand_champion'
                ? wf?.gcStatus === 'scores_locked' ||
                  wf?.gcStatus === 'ratified' ||
                  wf?.gcStatus === 'sent_to_panitia'
                : wf?.scoresLocked ||
                  wf?.winnersRatified ||
                  wf?.status === 'admin_approved' ||
                  entry.isLocked) ||
                score?.isLocked ||
                score?.status === 'admin_approved' ||
                score?.status === 'locked'
            );
            const isRevisionRequested = !locked && score?.status === 'revision_requested';
            const isSubmittedReadOnly =
              !locked &&
              Boolean(score && (score.status === 'submitted' || score.status === 'panitia_approved'));
            const imgKey = entry.photoUrl ? `${entry.id}::${entry.photoUrl}` : entry.id;
            const hasPhoto = Boolean(entry.photoUrl) && !brokenImages[imgKey];

            return (
              <div
                key={entry.id}
                className="bg-neutral-950 border border-neutral-800 hover:border-neutral-700 rounded-2xl p-4 flex flex-col justify-between gap-3.5 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {hasPhoto ? (
                    <button
                      type="button"
                      onClick={() => setZoomPhotoUrl(entry.photoUrl!)}
                      className="relative w-20 h-20 rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 shrink-0 group cursor-pointer"
                      title="Perbesar foto gecko"
                    >
                      <img
                        src={entry.photoUrl}
                        alt={entry.geckoName}
                        referrerPolicy={entry.photoUrl?.startsWith('http') ? 'no-referrer' : undefined}
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                        <ZoomIn className="w-4 h-4" />
                      </span>
                    </button>
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col items-center justify-center text-neutral-600 shrink-0">
                      <ImageOff className="w-5 h-5" />
                      <span className="text-[10px] mt-1">Tanpa Foto</span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-white truncate">{entry.geckoName}</h4>
                      {locked ? (
                        <span className="px-2 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-[10px] font-bold text-neutral-200 flex items-center gap-1 shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          <span>Disahkan Admin</span>
                        </span>
                      ) : isRevisionRequested ? (
                        <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-[10px] font-bold text-rose-300 flex items-center gap-1 shrink-0">
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Perlu Penilaian Ulang</span>
                        </span>
                      ) : score?.status === 'panitia_approved' ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 shrink-0">
                          Valid
                        </span>
                      ) : score?.status === 'submitted' ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 shrink-0">
                          Terkirim
                        </span>
                      ) : score?.status === 'draft' ? (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-300 shrink-0">
                          Draf
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-[10px] font-semibold text-neutral-400 shrink-0">
                          Belum Dinilai
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-emerald-400 font-semibold truncate">
                      {entry.className}
                    </div>
                    <div className="text-xs text-neutral-300 truncate">
                      {entry.morph} · {entry.sex}
                      {entry.weight ? ` · ${entry.weight}` : ''}
                    </div>
                    <div className="text-[11px] text-neutral-400 truncate">
                      Peserta: {entry.farmName || entry.participantName}
                      {entry.registrationNumber ? ` · #${entry.registrationNumber}` : ''}
                    </div>
                    <div className="text-[11px] text-neutral-500 truncate">{entry.eventTitle}</div>
                  </div>
                </div>

                {isRevisionRequested && score?.revisionReason && (
                  <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/30 text-[11px] text-rose-200">
                    <strong className="text-rose-300">Catatan Panitia:</strong>{' '}
                    {score.revisionReason}
                  </div>
                )}

                <div className={`pt-3 border-t border-neutral-800/80 flex items-center gap-3 ${score ? 'justify-end' : 'justify-between'}`}>
                  {!score && (
                    <span className="text-xs text-neutral-500">
                      Siap dinilai ({criteria.length} kriteria)
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => openScoringModal(entry)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 transition-colors ${
                      locked || isSubmittedReadOnly
                        ? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200'
                        : isRevisionRequested
                        ? 'bg-rose-500 hover:bg-rose-400 text-white font-extrabold'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-extrabold'
                    }`}
                  >
                    {locked || isSubmittedReadOnly
                      ? 'Lihat Nilai'
                      : isRevisionRequested
                      ? 'Periksa & Perbarui Nilai'
                      : score?.status === 'draft'
                      ? 'Lanjutkan Penilaian'
                      : 'Nilai Sekarang'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Scoring Workspace Modal */}
      {activeEntry && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-2 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto"
          onClick={() => setActiveEntry(null)}
        >
          <div
            className="w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  {activeStage === 'grand_champion'
                    ? 'Formulir Penilaian Juri · Babak Final Grand Champion'
                    : 'Formulir Penilaian Juri'}
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white truncate">
                  {activeEntry.geckoName} — {activeEntry.farmName || activeEntry.participantName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveEntry(null)}
                className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
              {isEntryAdminLocked ? (
                <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Hasil Kontes Disahkan &amp; Terkunci</div>
                    <p className="text-amber-200/80 mt-0.5 text-justify">
                      Penilaian telah disahkan oleh Admin GeckoHub.Id dan terkunci otomatis. Hanya Admin GeckoHub.Id yang dapat membuka kembali untuk koreksi resmi.
                    </p>
                  </div>
                </div>
              ) : isAlreadySubmittedReadOnly ? (
                <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-200">
                  <div>
                    <div className="font-bold">
                      {activeExistingScore?.status === 'panitia_approved'
                        ? 'Nilai Telah Divalidasi Panitia'
                        : 'Nilai Sudah Dikirim ke Panitia'}
                    </div>
                    <p className="text-emerald-200/80 mt-0.5 text-justify">
                      Sesuai alur penjurian, hasil yang telah dikirim melalui Submit tidak dapat diubah lagi oleh Juri, kecuali Panitia mengembalikan untuk revisi.
                    </p>
                  </div>
                </div>
              ) : activeExistingScore?.status === 'revision_requested' ? (
                <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5">
                  <RotateCcw className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">
                      Permintaan Penilaian Ulang dari Panitia ({activeExistingScore.revisionRequestedBy || 'Panitia'})
                    </div>
                    <p className="text-rose-100 mt-1">
                      {activeExistingScore.revisionReason || 'Panitia meminta pemeriksaan ulang pada penilaian ini.'}
                    </p>
                    <p className="text-rose-200/80 mt-1">
                      Silakan periksa dan perbarui nilai di bawah ini, lalu tekan <strong>Submit</strong> untuk mengirim ulang ke Panitia.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Gecko Identity Card */}
              <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row gap-4">
                {(() => {
                  const modalPhotoUrl = resolvedActiveEntry?.photoUrl || activeEntry.photoUrl;
                  const modalImgKey = modalPhotoUrl ? `${activeEntry.id}::${modalPhotoUrl}` : activeEntry.id;
                  return modalPhotoUrl && !brokenImages[modalImgKey] ? (
                    <button
                      type="button"
                      onClick={() => setZoomPhotoUrl(modalPhotoUrl)}
                      className="relative w-full sm:w-40 h-44 sm:h-36 rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 shrink-0 group cursor-pointer"
                    >
                      <img
                        src={modalPhotoUrl}
                        alt={activeEntry.geckoName}
                        referrerPolicy={modalPhotoUrl.startsWith('http') ? 'no-referrer' : undefined}
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [modalImgKey]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/70 text-[10px] font-semibold text-white flex items-center gap-1">
                        <ZoomIn className="w-3 h-3" />
                        <span>Perbesar</span>
                      </span>
                    </button>
                  ) : (
                    <div className="w-full sm:w-40 h-36 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col items-center justify-center text-neutral-600 shrink-0">
                      <ImageOff className="w-6 h-6" />
                      <span className="text-xs mt-1">Foto tidak tersedia</span>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs flex-1">
                  <div>
                    <span className="text-neutral-500 block">Nama Hewan</span>
                    <span className="font-bold text-white">{activeEntry.geckoName}</span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Kelas Kontes</span>
                    <span className="font-bold text-emerald-400">{activeEntry.className}</span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Spesies &amp; Morph</span>
                    <span className="text-neutral-200 font-medium">
                      {activeEntry.morph} · {activeEntry.species}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Kelamin &amp; Berat</span>
                    <span className="text-neutral-200">
                      {activeEntry.sex}
                      {activeEntry.weight ? ` · ${activeEntry.weight}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Peserta / Farm</span>
                    <span className="text-neutral-200 font-semibold">
                      {activeEntry.farmName
                        ? `${activeEntry.farmName} (${activeEntry.participantName})`
                        : activeEntry.participantName}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">No. Registrasi</span>
                    <span className="font-mono text-neutral-300">
                      {activeEntry.registrationNumber || activeEntry.ticketCode || '-'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Criteria Inputs */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                    Kriteria Penilaian
                  </h4>
                </div>

                {criteria.map((criterion) => {
                  const rawVal = draftScores[criterion.id] ?? '';
                  const numVal = rawVal !== '' ? Number(rawVal) : 0;
                  const clamped = Number.isFinite(numVal)
                    ? Math.min(criterion.maxScore, Math.max(0, numVal))
                    : 0;
                  const earned =
                    criterion.maxScore > 0
                      ? Math.round((clamped / criterion.maxScore) * criterion.weight * 100) / 100
                      : 0;

                  return (
                    <div
                      key={criterion.id}
                      className="p-3.5 sm:p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-white">{criterion.name}</span>
                            <span className="text-[11px] font-mono text-emerald-400">
                              Bobot {criterion.weight} pts · Maks {criterion.maxScore}
                            </span>
                          </div>
                          {criterion.description && (
                            <p className="text-xs text-neutral-400 mt-0.5">
                              {criterion.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min={0}
                            max={criterion.maxScore}
                            step="0.5"
                            disabled={isFormReadOnly}
                            value={rawVal}
                            onChange={(e) => {
                              setDraftScores((prev) => ({
                                ...prev,
                                [criterion.id]: e.target.value
                              }));
                              if (scoreFormError) setScoreFormError(null);
                            }}
                            placeholder={`0 - ${criterion.maxScore}`}
                            className="w-24 px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-xl text-sm font-mono font-bold text-white text-center focus:outline-none focus:border-emerald-500 disabled:opacity-60"
                          />
                          <span className="text-xs font-mono text-neutral-500 w-14 text-right tabular-nums">
                            +{earned.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={criterion.maxScore}
                        step={0.5}
                        disabled={isFormReadOnly}
                        value={clamped}
                        onChange={(e) => {
                          setDraftScores((prev) => ({
                            ...prev,
                            [criterion.id]: e.target.value
                          }));
                          if (scoreFormError) setScoreFormError(null);
                        }}
                        className="w-full accent-emerald-500 cursor-pointer disabled:opacity-50"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Score Summary Preview */}
              <div className="p-4 rounded-2xl bg-emerald-950/25 border border-emerald-500/30 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-[10px] text-neutral-400 uppercase">Poin</div>
                  <div className="text-xl font-black font-mono tabular-nums text-white mt-0.5">
                    {livePreview.normalized.toFixed(2)}
                    <span className="text-xs font-normal text-neutral-400"> / 100</span>
                  </div>
                </div>
              </div>

              {/* Notes & Evaluation */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Catatan &amp; Evaluasi Juri</span>
                </label>
                <textarea
                  rows={3}
                  disabled={isFormReadOnly}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Tuliskan catatan objektif mengenai kualitas warna, pola, struktur tubuh, kesehatan, atau potensi morph gecko..."
                  className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 resize-none disabled:opacity-60"
                />
              </div>

              {scoreFormError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{scoreFormError}</span>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            {!isFormReadOnly && (
              <div className="px-4 sm:px-6 py-4 bg-neutral-950 border-t border-neutral-800 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isSavingScore}
                  onClick={() => void handleSaveScore('draft')}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <span>Simpan Draf</span>
                </button>
                <button
                  type="button"
                  disabled={isSavingScore}
                  onClick={() => {
                    if (validateAllScoresFilled()) {
                      setConfirmSubmitModalOpen(true);
                    }
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <span>{isSavingScore ? 'Mengirim...' : 'Submit'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialog before Submit */}
      {confirmSubmitModalOpen && activeEntry && (
        <div
          className="fixed inset-0 z-80 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setConfirmSubmitModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-neutral-900 border border-emerald-500/50 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Kirim Formulir Penilaian ?</h4>
                <p className="text-xs text-neutral-400 mt-1 leading-relaxed text-justify">
                  Hasil penilaian untuk <strong>{activeEntry.geckoName}</strong> (Poin{' '}
                  <strong className="font-mono text-emerald-300">
                    {livePreview.normalized.toFixed(2)}/100
                  </strong>
                  ) akan otomatis dikirim ke Panitia untuk divalidasi. Setelah dikirim, Anda tidak dapat mengubahnya kembali kecuali Panitia meminta revisi.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={isSavingScore}
                onClick={() => void handleSaveScore('submit')}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isSavingScore ? 'Mengirim...' : 'Ya, Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Zoom Modal */}
      {zoomPhotoUrl && (
        <div
          className="fixed inset-0 z-80 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          onClick={() => setZoomPhotoUrl(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomPhotoUrl(null)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-neutral-900 border border-neutral-700 text-white flex items-center justify-center cursor-pointer shadow-lg"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={zoomPhotoUrl}
              alt="Detail Gecko"
              referrerPolicy="no-referrer"
              className="max-h-[85vh] max-w-full rounded-2xl border border-neutral-800 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
