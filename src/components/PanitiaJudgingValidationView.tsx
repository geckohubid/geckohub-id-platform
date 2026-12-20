import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trophy,
  X
} from 'lucide-react';
import {
  JudgeScoreRecord,
  JudgingCompetitionClass,
  JudgingECertificate,
  JudgingEntry,
  JudgingEventWorkflow,
  JudgingInspectionAlert,
  JudgingLeaderboardRow,
  JudgingNotification,
  JudgingStage,
  formatRankLabel
} from '../types/judging';
import { JudgingCertificateModal } from './JudgingCertificateModal';
import { downloadStructuredPdfReport } from '../utils/printReport';

interface PanitiaEventOption {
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

const limitTopPerClass = (
  rows: JudgingLeaderboardRow[],
  maxPerClass = 10
): JudgingLeaderboardRow[] => {
  const counts = new Map<string, number>();
  const result: JudgingLeaderboardRow[] = [];
  for (const row of rows) {
    const classKey = `${row.eventId || ''}::${(row.className || '').trim().toLowerCase()}`;
    const currentCount = counts.get(classKey) || 0;
    if (currentCount >= maxPerClass) continue;
    if (row.judgeCount > 0 && (row.classRank || row.rank) > maxPerClass) continue;
    counts.set(classKey, currentCount + 1);
    result.push(row);
  }
  return result;
};

interface PanitiaJudgingValidationViewProps {
  authHeaders: Record<string, string>;
  preferredEventId?: string;
  onOpenCheckOut?: () => void;
}

export const PanitiaJudgingValidationView: React.FC<PanitiaJudgingValidationViewProps> = ({
  authHeaders,
  preferredEventId,
  onOpenCheckOut
}) => {
  const [events, setEvents] = useState<PanitiaEventOption[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(preferredEventId || '');
  const [classes, setClasses] = useState<JudgingCompetitionClass[]>([]);
  const [entries, setEntries] = useState<JudgingEntry[]>([]);
  const [scores, setScores] = useState<JudgeScoreRecord[]>([]);
  const [workflows, setWorkflows] = useState<Record<string, JudgingEventWorkflow>>({});
  const [officialRatifiedMap, setOfficialRatifiedMap] = useState<Record<string, boolean>>({});
  const [leaderboard, setLeaderboard] = useState<JudgingLeaderboardRow[]>([]);
  const [gcLeaderboard, setGcLeaderboard] = useState<JudgingLeaderboardRow[]>([]);
  const [inspectionAlerts, setInspectionAlerts] = useState<JudgingInspectionAlert[]>([]);
  const [certificates, setCertificates] = useState<JudgingECertificate[]>([]);
  const [notifications, setNotifications] = useState<JudgingNotification[]>([]);
  const [previewCert, setPreviewCert] = useState<JudgingECertificate | null>(null);
  const [isIssuingCert, setIsIssuingCert] = useState(false);
  const [isDownloadingRanking, setIsDownloadingRanking] = useState(false);
  const [isDownloadingWinners, setIsDownloadingWinners] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [busyScoreId, setBusyScoreId] = useState<string | null>(null);

  // Unified Inspection & 7-Criteria Comparison Modal State
  const [inspectedScoreId, setInspectedScoreId] = useState<string | null>(null);
  const [inspectStep, setInspectStep] = useState<'compare' | 'confirm_approve' | 'request_recheck'>('compare');
  const [recheckReason, setRecheckReason] = useState('');
  const [recheckError, setRecheckError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4500);
  };

  const fetchOverview = useCallback(
    async (targetEvent?: string, manual = false) => {
      const evId = targetEvent !== undefined ? targetEvent : selectedEventId;
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const qs = new URLSearchParams();
        if (evId) qs.set('eventId', evId);
        qs.set('_ts', String(Date.now()));
        const res = await fetch(`/api/committee/judging/overview?${qs.toString()}`, {
          headers: authHeaders,
          cache: 'no-store'
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setErrorMsg(data.error || 'Gagal memuat data validasi penjurian.');
          return;
        }
        const isLegacyTestText = (val?: string) => {
          const s = (val || '').toLowerCase();
          return (
            s.includes('test juri_') ||
            s.includes('juri_b_1796624867477') ||
            s.includes('juri_a_1796624867477') ||
            s.includes('juri_test_1') ||
            s.includes('juri_test_2')
          );
        };
        const loadedEvents: PanitiaEventOption[] = Array.isArray(data.events) ? data.events : [];
        setEvents(loadedEvents);
        setClasses(Array.isArray(data.classes) ? data.classes : []);
        setEntries(Array.isArray(data.entries) ? data.entries : []);
        setScores(
          (Array.isArray(data.scores) ? data.scores : []).filter(
            (s: JudgeScoreRecord) => !isLegacyTestText(s?.judgeName)
          )
        );
        setWorkflows(data.workflows && typeof data.workflows === 'object' ? data.workflows : {});
        setOfficialRatifiedMap(
          data.officialRatifiedMap && typeof data.officialRatifiedMap === 'object'
            ? data.officialRatifiedMap
            : {}
        );
        setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
        setGcLeaderboard(Array.isArray(data.gcLeaderboard) ? data.gcLeaderboard : []);
        setInspectionAlerts(
          (Array.isArray(data.inspectionAlerts) ? data.inspectionAlerts : []).filter(
            (a: JudgingInspectionAlert) => !isLegacyTestText(a?.judgeName)
          )
        );
        setCertificates(Array.isArray(data.certificates) ? data.certificates : []);
        setNotifications(
          (Array.isArray(data.notifications) ? data.notifications : []).filter(
            (n: JudgingNotification) =>
              !isLegacyTestText(n?.title) && !isLegacyTestText(n?.message)
          )
        );
        setSelectedEventId((prev) => {
          if (preferredEventId && loadedEvents.some((e) => e.id === preferredEventId)) {
            return prev && loadedEvents.some((e) => e.id === prev) ? prev : preferredEventId;
          }
          if (prev && loadedEvents.some((e) => e.id === prev)) return prev;
          return loadedEvents[0]?.id || '';
        });
        if (manual) {
          showToast('Data validasi penjurian berhasil dimuat ulang.');
        }
      } catch {
        setErrorMsg('Gagal terhubung ke server validasi penjurian.');
      } finally {
        setIsLoading(false);
      }
    },
    [authHeaders, preferredEventId, selectedEventId]
  );

  useEffect(() => {
    void fetchOverview(preferredEventId || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredEventId]);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0] || null,
    [events, selectedEventId]
  );

  const activeWorkflow: JudgingEventWorkflow | null = activeEvent
    ? workflows[activeEvent.id] || {
        eventId: activeEvent.id,
        eventTitle: activeEvent.title,
        status: 'in_progress',
        revisionCount: 0,
        updatedAt: new Date().toISOString()
      }
    : null;

  const isEventLockedByAdmin = Boolean(
    activeWorkflow?.scoresLocked ||
      activeWorkflow?.winnersRatified ||
      activeWorkflow?.status === 'admin_approved'
  );
  const isEventRatifiedByAdmin = Boolean(
    activeWorkflow?.winnersRatified || activeWorkflow?.status === 'admin_approved'
  );
  const isOfficialResultsRatified = activeEvent
    ? typeof officialRatifiedMap[activeEvent.id] === 'boolean'
      ? officialRatifiedMap[activeEvent.id]
      : Boolean(
          activeWorkflow?.scoresLocked &&
            (activeWorkflow?.winnersRatified || activeWorkflow?.status === 'admin_approved')
        )
    : false;
  const isGcRatifiedByAdmin = Boolean(
    activeWorkflow?.gcStatus === 'ratified' || activeWorkflow?.gcStatus === 'sent_to_panitia'
  );

  const eventEntries = useMemo(
    () => (activeEvent ? entries.filter((e) => e.eventId === activeEvent.id) : []),
    [entries, activeEvent]
  );

  const availableClassNames = useMemo(() => {
    const set = new Set<string>();
    const baseClasses =
      activeEvent?.eventClasses && activeEvent.eventClasses.length > 0
        ? activeEvent.eventClasses
        : DEFAULT_EVENT_REGISTRATION_CLASSES;
    for (const c of baseClasses) {
      if (c) set.add(c);
    }
    for (const e of eventEntries) {
      if (e.className) set.add(e.className);
    }
    if (set.size === 0) {
      for (const c of classes) set.add(c.name);
    }
    return Array.from(set);
  }, [activeEvent, eventEntries, classes]);

  const scoresByEntryId = useMemo(() => {
    const map: Record<string, JudgeScoreRecord[]> = {};
    for (const s of scores) {
      if (!map[s.entryId]) map[s.entryId] = [];
      map[s.entryId].push(s);
    }
    return map;
  }, [scores]);

  const alertByScoreId = useMemo(() => {
    const map: Record<string, JudgingInspectionAlert> = {};
    for (const a of inspectionAlerts) {
      map[a.scoreId] = a;
    }
    return map;
  }, [inspectionAlerts]);

  const validationStats = useMemo(() => {
    const entryIds = new Set(eventEntries.map((e) => e.id));
    const evScores = scores.filter((s) => entryIds.has(s.entryId));
    const warningPending = inspectionAlerts.filter(
      (a) =>
        (!activeEvent || a.eventId === activeEvent.id) &&
        a.hasWarning &&
        a.status === 'submitted'
    ).length;
    return {
      totalEntries: eventEntries.length,
      submittedPending: evScores.filter((s) => s.status === 'submitted').length,
      panitiaApproved: evScores.filter(
        (s) => s.status === 'panitia_approved' || s.status === 'admin_approved' || s.status === 'locked'
      ).length,
      revisionRequested: evScores.filter((s) => s.status === 'revision_requested').length,
      warningPending
    };
  }, [eventEntries, scores, inspectionAlerts, activeEvent]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return eventEntries.filter((e) => {
      if (classFilter !== 'all' && e.className.toLowerCase() !== classFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = [e.geckoName, e.participantName, e.farmName || '', e.morph, e.className, e.registrationNumber || '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [eventEntries, classFilter, searchTerm]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.isRead && (!activeEvent || n.eventId === activeEvent.id)),
    [notifications, activeEvent]
  );

  const handleMarkNotificationRead = async (notifId: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)));
    try {
      await fetch(`/api/judging/notifications/${encodeURIComponent(notifId)}/read`, {
        method: 'PATCH',
        headers: authHeaders
      });
    } catch {}
  };

  const openInspectionModal = (scoreId: string, notifId?: string) => {
    setInspectedScoreId(scoreId);
    setInspectStep('compare');
    setRecheckReason('');
    setRecheckError(null);
    if (notifId) {
      void handleMarkNotificationRead(notifId);
    }
  };

  const handleConfirmApproveScore = async (score: JudgeScoreRecord) => {
    setBusyScoreId(score.id);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/committee/judging/scores/${encodeURIComponent(score.id)}/review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ action: 'approve' })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyetujui hasil penilaian.');
        return;
      }
      setInspectedScoreId(null);
      setInspectStep('compare');
      showToast(`Hasil penilaian juri ${score.judgeName} dinyatakan Valid.`);
      await fetchOverview(activeEvent?.id);
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setBusyScoreId(null);
    }
  };

  const handleSubmitRecheckRequest = async (e: React.FormEvent, score: JudgeScoreRecord) => {
    e.preventDefault();
    const clean = recheckReason.trim();
    if (clean.length < 5) {
      setRecheckError('Mohon isi alasan singkat minimal 5 karakter.');
      return;
    }
    setBusyScoreId(score.id);
    setRecheckError(null);
    try {
      const res = await fetch(
        `/api/committee/judging/scores/${encodeURIComponent(score.id)}/review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ action: 'request_revision', reason: clean })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setRecheckError(data.error || 'Gagal mengirim permintaan penilaian ulang.');
        return;
      }
      setInspectedScoreId(null);
      setInspectStep('compare');
      setRecheckReason('');
      showToast(`Permintaan penilaian ulang otomatis dikirim ke juri ${score.judgeName}.`);
      await fetchOverview(activeEvent?.id);
    } catch {
      setRecheckError('Gagal terhubung ke server.');
    } finally {
      setBusyScoreId(null);
    }
  };

  const handleDownloadRankingSummary = async () => {
    if (!activeEvent || isDownloadingRanking) return;
    setIsDownloadingRanking(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/committee/judging/events/${encodeURIComponent(activeEvent.id)}/download-ranking?_ts=${Date.now()}`,
        {
          headers: authHeaders,
          cache: 'no-store'
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengunduh rekap peringkat kontes.');
        return;
      }

      const rawRows: JudgingLeaderboardRow[] = Array.isArray(data.rows) ? data.rows : [];
      const rows = limitTopPerClass(rawRows, 10);
      const eventTitle = data.event?.title || activeEvent.title;
      const safeSlug = eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40);
      const isFinal = Boolean(data.isOfficialFinal);

      const ok = downloadStructuredPdfReport({
        fileName: `rekap_peringkat_${safeSlug}_${new Date().toISOString().slice(0, 10)}.pdf`,
        title: `Rekap Peringkat · ${eventTitle}`,
        subtitle: isFinal ? 'Rekap Peringkat (Hasil Final & Terkunci)' : undefined,
        metaRows: [
          { label: 'Nama Event', value: eventTitle },
          { label: 'Lokasi', value: data.event?.eventLocation || activeEvent.eventLocation || '-' },
          { label: 'Tanggal Event', value: data.event?.eventDate || activeEvent.eventDate || '-' }
        ],
        summaryCards: [
          { label: 'Total Peserta', value: String(rows.length) },
          { label: 'Sudah Dinilai', value: String(rows.filter((r) => r.judgeCount > 0).length) },
          { label: 'Status Data', value: isFinal ? 'Hasil Final' : 'Hasil Sementara' }
        ],
        tableHeaders: isFinal
          ? ['Nama Peserta', 'Nama Team', 'Nama Hewan', 'No. Peserta', 'Poin']
          : ['Nama Peserta', 'Nama Team', 'Nama Hewan', 'No. Peserta'],
        tableRows: rows.map((r) =>
          isFinal
            ? [
                r.participantName || '-',
                r.farmName || '-',
                `${r.geckoName} (${r.morph})`,
                r.ticketCode || r.registrationNumber || '-',
                r.judgeCount > 0 ? r.averageScore.toFixed(2) : '-'
              ]
            : [
                r.participantName || '-',
                r.farmName || '-',
                `${r.geckoName} (${r.morph})`,
                r.ticketCode || r.registrationNumber || '-'
              ]
        ),
        emptyMessage: 'Belum ada peserta yang tercatat pada rekap peringkat event ini.',
        footerNote: 'Diunduh melalui Dashboard Panitia Kontes GeckoHub.Id',
        centerBodyColumns: true,
        centerSummaryCards: true
      });

      if (ok) {
        showToast('Rekap peringkat kontes berhasil diunduh.');
      } else {
        setErrorMsg('Gagal membuat berkas PDF rekap peringkat.');
      }
    } catch {
      setErrorMsg('Gagal terhubung ke server untuk mengunduh rekap peringkat.');
    } finally {
      setIsDownloadingRanking(false);
    }
  };

  const handleDownloadOfficialWinners = async () => {
    if (!activeEvent || !isOfficialResultsRatified || isDownloadingWinners) return;
    setIsDownloadingWinners(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/committee/judging/events/${encodeURIComponent(activeEvent.id)}/download-winners?_ts=${Date.now()}`,
        {
          headers: authHeaders,
          cache: 'no-store'
        }
      );
      const data = await res.json();
      if (res.status === 403) {
        setErrorMsg(
          data.error ||
            'Daftar pemenang resmi belum dapat diunduh sebelum hasil kontes disahkan dan skor akhir dikunci.'
        );
        void fetchOverview(activeEvent.id);
        return;
      }
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengunduh daftar pemenang resmi.');
        return;
      }

      const rawWinnerRows: JudgingLeaderboardRow[] = Array.isArray(data.winnerRows)
        ? data.winnerRows
        : [];
      const winnerRows = limitTopPerClass(
        rawWinnerRows.filter((r) => r.judgeCount > 0 && (r.classRank || r.rank) <= 10),
        10
      );
      const gcWinners: JudgingLeaderboardRow[] = Array.isArray(data.gcWinners)
        ? data.gcWinners
        : [];
      const eventTitle = data.event?.title || activeEvent.title;
      const safeSlug = eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40);

      const combinedRows = [
        ...winnerRows.map((r) => [
          r.participantName || '-',
          r.farmName || '-',
          `${r.geckoName} (${r.morph})`,
          r.ticketCode || r.registrationNumber || '-',
          r.averageScore.toFixed(2)
        ]),
        ...gcWinners.map((r) => [
          r.participantName || '-',
          r.farmName || '-',
          `${r.geckoName} (${r.morph})`,
          r.ticketCode || r.registrationNumber || '-',
          r.averageScore.toFixed(2)
        ])
      ];

      const ok = downloadStructuredPdfReport({
        fileName: `daftar_pemenang_${safeSlug}_${new Date().toISOString().slice(0, 10)}.pdf`,
        title: `Daftar Pemenang · ${eventTitle}`,
        metaRows: [
          { label: 'Nama Event', value: eventTitle },
          { label: 'Lokasi', value: data.event?.eventLocation || activeEvent.eventLocation || '-' },
          { label: 'Tanggal Event', value: data.event?.eventDate || activeEvent.eventDate || '-' }
        ],
        summaryCards: [
          { label: 'Pemenang Kelas (1-10)', value: String(winnerRows.length) },
          {
            label: 'Class Champion',
            value: String(winnerRows.filter((r) => r.isClassChampion).length)
          },
          { label: 'Status Data', value: 'Hasil Final' }
        ],
        tableHeaders: [
          'Nama Peserta',
          'Nama Team',
          'Nama Hewan',
          'No. Peserta',
          'Poin'
        ],
        tableRows: combinedRows,
        emptyMessage: 'Belum ada pemenang resmi yang tercatat pada event ini.',
        footerNote: 'Dokumen Resmi Disahkan · Dashboard Panitia Kontes GeckoHub.Id',
        centerBodyColumns: true,
        centerSummaryCards: true
      });

      if (ok) {
        showToast('Daftar pemenang resmi berhasil diunduh.');
      } else {
        setErrorMsg('Gagal membuat berkas PDF daftar pemenang resmi.');
      }
    } catch {
      setErrorMsg('Gagal terhubung ke server untuk mengunduh daftar pemenang resmi.');
    } finally {
      setIsDownloadingWinners(false);
    }
  };

  const handleIssuePanitiaCertificate = async (params: {
    entryId?: string;
    eventId?: string;
    stage: JudgingStage;
  }) => {
    setIsIssuingCert(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/committee/judging/certificates/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify(params)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menerbitkan E-Sertifikat.');
        return;
      }
      showToast(`${data.issuedCount || 1} E-Sertifikat resmi berhasil diterbitkan.`);
      if (Array.isArray(data.certificates) && data.certificates.length === 1) {
        setPreviewCert(data.certificates[0]);
      }
      await fetchOverview(activeEvent?.id);
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsIssuingCert(false);
    }
  };

  const inspectedScore = useMemo(
    () => (inspectedScoreId ? scores.find((s) => s.id === inspectedScoreId) || null : null),
    [inspectedScoreId, scores]
  );
  const inspectedEntry = useMemo(
    () => (inspectedScore ? entries.find((e) => e.id === inspectedScore.entryId) || null : null),
    [inspectedScore, entries]
  );
  const inspectedAlert = useMemo(() => {
    if (!inspectedScore) return null;
    if (alertByScoreId[inspectedScore.id]) return alertByScoreId[inspectedScore.id];
    if (!inspectedEntry) return null;
    return {
      scoreId: inspectedScore.id,
      entryId: inspectedEntry.id,
      eventId: inspectedEntry.eventId,
      stage: inspectedScore.stage || 'class',
      className: inspectedEntry.className,
      geckoName: inspectedEntry.geckoName,
      farmName: inspectedEntry.farmName,
      participantName: inspectedEntry.participantName,
      judgeId: inspectedScore.judgeId,
      judgeName: inspectedScore.judgeName,
      normalizedScore: inspectedScore.normalizedScore,
      status: inspectedScore.status,
      hasWarning: false,
      warningType: 'pending_review' as const,
      warningTitle: 'Pemeriksaan Hasil Penilaian',
      warningReason:
        'Periksa rincian tujuh kriteria di bawah ini sebelum menyetujui atau meminta penilaian ulang.',
      peerComparisons: [
        {
          entryId: inspectedEntry.id,
          geckoName: inspectedEntry.geckoName,
          farmName: inspectedEntry.farmName,
          participantName: inspectedEntry.participantName,
          className: inspectedEntry.className,
          averageScore: inspectedScore.normalizedScore,
          judgeCount: 1,
          criterionAverages: inspectedScore.weightedBreakdown.map((b, idx) => ({
            criterionId: b.criterionId,
            criterionName: b.criterionName,
            order: idx + 1,
            averagePoints: b.pointsEarned,
            weight: b.weight
          })),
          isCurrentEntry: true,
          isExactSevenMatch: false,
          isSameTotalScore: false
        }
      ]
    } satisfies JudgingInspectionAlert;
  }, [inspectedScore, inspectedEntry, alertByScoreId]);

  return (
    <div className="space-y-5">
      {/* Header & Event Selector */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-base font-bold text-white">
            Pemeriksaan &amp; Validasi Hasil Penilaian
          </h4>
          <p className="text-xs text-neutral-400 text-justify">
            Pilih pemberitahuan atau peserta yang perlu diperiksa untuk melihat perbandingan tujuh kriteria, lalu tentukan hasil Valid atau minta penilaian ulang kepada juri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {events.length > 1 && (
            <select
              value={activeEvent?.id || ''}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedEventId(nextId);
                void fetchOverview(nextId);
              }}
              className="min-h-[38px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-emerald-500 max-w-xs"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void fetchOverview(activeEvent?.id, true)}
            disabled={isLoading}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* Unread Notifications */}
      {unreadNotifications.length > 0 && (
        <div className="bg-neutral-950 border border-amber-500/40 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <Bell className="w-4 h-4 shrink-0" />
            <span>Notifikasi ({unreadNotifications.length})</span>
          </div>
          <div className="space-y-2">
            {unreadNotifications.slice(0, 6).map((n) => {
              const targetScore =
                (n.scoreId ? scores.find((s) => s.id === n.scoreId) : undefined) ||
                (n.entryId
                  ? scores.find((s) => s.entryId === n.entryId && s.status !== 'draft')
                  : undefined);
              const normalizedNotifTitle =
                n.title === 'Hasil Resmi Pemenang Kontes Diterima dari Admin'
                  ? 'Hasil Pemenang Kontes Diterima dari Admin'
                  : n.title;
              return (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{normalizedNotifTitle}</div>
                    <p className="text-neutral-300 mt-0.5 text-justify leading-relaxed">{n.message}</p>
                    <span className="text-[11px] font-mono text-neutral-500">{n.timestampWib}</span>
                  </div>
                  {targetScore ? (
                    <button
                      type="button"
                      onClick={() => openInspectionModal(targetScore.id, n.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[11px] font-extrabold cursor-pointer self-start sm:self-center shrink-0 flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Periksa Detail</span>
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
        <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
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

      {!activeEvent ? (
        <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
          {isLoading ? 'Memuat event kontes...' : 'Belum ada event yang ditugaskan kepada akun Panitia Anda.'}
        </div>
      ) : (
        <>
          {activeWorkflow?.status === 'returned_to_panitia' && activeWorkflow.adminReturnReason && (
            <div className="p-3 rounded-xl bg-neutral-950/80 border border-rose-500/40 text-xs text-rose-200">
              <strong>Catatan Pengembalian Admin:</strong> {activeWorkflow.adminReturnReason}
            </div>
          )}
          {activeWorkflow?.status === 'reopened_for_correction' && activeWorkflow.reopenReason && (
            <div className="p-3 rounded-xl bg-neutral-950/80 border border-amber-500/40 text-xs text-amber-200">
              <strong>Alasan Koreksi Resmi Admin:</strong> {activeWorkflow.reopenReason}
            </div>
          )}

          {/* Validation Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
              <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                Peserta Kontes
              </div>
              <div className="text-2xl font-black font-mono tabular-nums text-white mt-1">
                {validationStats.totalEntries}
              </div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
              <div className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
                Menunggu Pemeriksaan
              </div>
              <div className="text-2xl font-black font-mono tabular-nums text-amber-300 mt-1">
                {validationStats.submittedPending}
              </div>
              {validationStats.warningPending > 0 && (
                <div className="text-[10px] text-amber-200/80 mt-0.5">
                  {validationStats.warningPending} perlu perbandingan nilai
                </div>
              )}
            </div>
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
              <div className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
                Valid
              </div>
              <div className="text-2xl font-black font-mono tabular-nums text-emerald-400 mt-1">
                {validationStats.panitiaApproved}
              </div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
              <div className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider">
                Perlu Penilaian Ulang
              </div>
              <div className="text-2xl font-black font-mono tabular-nums text-rose-300 mt-1">
                {validationStats.revisionRequested}
              </div>
            </div>
          </div>

          {/* Filter Entries */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari gecko, peserta, farm, atau morph..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="min-h-[40px] px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="all">Semua Kelas Kontes</option>
              {availableClassNames.map((clsName) => (
                <option key={clsName} value={clsName}>
                  {clsName}
                </option>
              ))}
            </select>
          </div>

          {/* Scores Inspection & Validation List */}
          {isLoading ? (
            <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl text-xs text-neutral-400 flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              <span>Memuat hasil penilaian juri...</span>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
              Belum ada peserta penjurian pada event atau kelas yang dipilih.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEntries.map((entry) => {
                const entryScores = scoresByEntryId[entry.id] || [];
                const activeClassScored = entryScores.filter(
                  (s) =>
                    (s.stage || 'class') === 'class' &&
                    (s.status === 'submitted' ||
                      s.status === 'panitia_approved' ||
                      s.status === 'admin_approved' ||
                      s.status === 'locked')
                );
                const avg =
                  activeClassScored.length > 0
                    ? activeClassScored.reduce((sum, s) => sum + s.normalizedScore, 0) /
                      activeClassScored.length
                    : null;

                return (
                  <div
                    key={entry.id}
                    className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-neutral-800/80">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="text-sm font-bold text-white">{entry.geckoName}</h5>
                          <span className="text-xs font-semibold text-emerald-400">
                            {entry.className}
                          </span>
                          {(entry.isLocked || isEventLockedByAdmin) && (
                            <span className="px-2 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-[10px] font-bold text-neutral-300 flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Terkunci Admin</span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-neutral-400 mt-0.5">
                          {entry.farmName || entry.participantName} · {entry.morph} ({entry.sex})
                          {entry.registrationNumber ? ` · #${entry.registrationNumber}` : ''}
                        </div>
                      </div>

                      <div className="text-left sm:text-right">
                        {(isEventLockedByAdmin || entry.isLocked) && (
                          <div className="text-[11px] text-neutral-400">
                            Poin Akhir
                          </div>
                        )}
                        <div className="text-base font-black font-mono tabular-nums text-emerald-400">
                          {avg !== null ? `${avg.toFixed(2)} / 100` : 'Belum ada nilai'}
                        </div>
                      </div>
                    </div>

                    {entryScores.length === 0 ? (
                      <div className="text-xs text-neutral-500">
                        Menunggu penilaian dari Juri yang ditugaskan.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {entryScores.map((sc) => {
                          const isBusy = busyScoreId === sc.id;
                          const isGcScore = sc.stage === 'grand_champion';
                          const isStageLocked = isGcScore
                            ? activeWorkflow?.gcStatus === 'scores_locked' ||
                              activeWorkflow?.gcStatus === 'ratified' ||
                              activeWorkflow?.gcStatus === 'sent_to_panitia'
                            : isEventLockedByAdmin || entry.isLocked;
                          const canReview =
                            !isStageLocked && !sc.isLocked && sc.status !== 'draft';

                          const alertInfo = alertByScoreId[sc.id];
                          const canInspect = sc.status !== 'draft';

                          return (
                            <div
                              key={sc.id}
                              className={`p-3 rounded-xl bg-neutral-900 border space-y-2.5 text-xs ${
                                alertInfo?.hasWarning && sc.status === 'submitted'
                                  ? 'border-amber-500/45'
                                  : 'border-neutral-800'
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-white">{sc.judgeName}</span>
                                  {isGcScore && (
                                    <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold">
                                      Final Grand Champion
                                    </span>
                                  )}
                                  {sc.status === 'admin_approved' || sc.status === 'locked' ? (
                                    <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-200 border border-neutral-700 text-[10px] font-bold">
                                      Disahkan Admin
                                    </span>
                                  ) : sc.status === 'panitia_approved' ? (
                                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                                      Valid
                                    </span>
                                  ) : sc.status === 'submitted' ? (
                                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                                      Menunggu Pemeriksaan
                                    </span>
                                  ) : sc.status === 'revision_requested' ? (
                                    <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                                      Perlu Penilaian Ulang
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-400 text-[10px] font-semibold">
                                      Draf Juri (Belum Submit)
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-3">
                                  <span className="font-mono font-black tabular-nums text-white">
                                    {sc.normalizedScore.toFixed(2)}/100
                                  </span>
                                </div>
                              </div>

                              {alertInfo?.hasWarning && sc.status === 'submitted' && (
                                <div className="p-2.5 rounded-lg bg-amber-950/35 border border-amber-500/35 text-[11px] text-yellow-400 flex items-start gap-2">
                                  <AlertTriangle className="w-3.5 h-3.5 text-yellow-400 shrink-0 mt-0.5" />
                                  <div className="text-justify leading-relaxed text-yellow-400">
                                    <span className="font-bold text-yellow-400">{alertInfo.warningTitle}:</span>{' '}
                                    {alertInfo.warningReason}
                                  </div>
                                </div>
                              )}

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                {sc.weightedBreakdown.map((b) => (
                                  <div
                                    key={b.criterionId}
                                    className="px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800/80 flex items-center justify-between gap-2"
                                  >
                                    <span className="text-[11px] text-neutral-400 truncate">
                                      {b.criterionName}
                                    </span>
                                    <span className="font-mono font-bold tabular-nums text-neutral-200 shrink-0">
                                      {b.pointsEarned}/{b.weight}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              {sc.notes && (
                                <p className="text-[11px] text-neutral-300 bg-neutral-950/60 px-2.5 py-1.5 rounded-lg border border-neutral-800/70">
                                  <strong>Catatan Juri:</strong> {sc.notes}
                                </p>
                              )}

                              {sc.status === 'revision_requested' && sc.revisionReason && (
                                <p className="text-[11px] text-rose-300 bg-rose-950/40 px-2.5 py-1.5 rounded-lg border border-rose-500/30">
                                  <strong>Alasan Penilaian Ulang:</strong> {sc.revisionReason}
                                </p>
                              )}

                              {canInspect && (
                                <div className="flex items-center justify-end pt-1">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => openInspectionModal(sc.id)}
                                    className={`px-3.5 py-1.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                      alertInfo?.hasWarning && sc.status === 'submitted'
                                        ? 'bg-amber-500 hover:bg-amber-400 text-neutral-950'
                                        : canReview
                                        ? 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950'
                                        : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200'
                                    }`}
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>
                                      {alertInfo?.hasWarning && sc.status === 'submitted'
                                        ? 'Periksa Peringatan & Perbandingan'
                                        : canReview
                                        ? 'Periksa Nilai & Tentukan Hasil'
                                        : 'Lihat Validasi Nilai'}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Rekap Peringkat Per Kelas */}
          {(() => {
            const eventClassRows = leaderboard.filter((r) => r.eventId === activeEvent.id);
            const eventGcRows = gcLeaderboard.filter((r) => r.eventId === activeEvent.id);
            const eventCerts = certificates.filter(
              (c) => c.eventId === activeEvent.id && !c.isRevoked
            );
            const findCertForRow = (entryId: string, stage: JudgingStage) =>
              eventCerts.find(
                (c) => c.entryId === entryId && (c.stage || 'class') === stage
              ) || null;

            const groupedByClass = Array.from(
              eventClassRows.reduce((map, r) => {
                const k = r.className || 'Lainnya';
                if (!map.has(k)) map.set(k, []);
                map.get(k)!.push(r);
                return map;
              }, new Map<string, JudgingLeaderboardRow[]>())
            );

            return (
              <div className="space-y-5">
                <div className="bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 bg-neutral-900/60 border-b border-neutral-800 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-white">
                        {isOfficialResultsRatified
                          ? `Rekap Peringkat Resmi Per Kelas (${activeEvent.title})`
                          : `Rekap Peringkat Per Kelas (${activeEvent.title})`}
                      </h5>
                    </div>
                    {(isOfficialResultsRatified || isEventLockedByAdmin) && (
                      <span className="text-[11px] text-neutral-400">
                        {isOfficialResultsRatified
                          ? 'Hasil Final'
                          : 'Poin Akhir Terkunci'}
                      </span>
                    )}
                  </div>

                  {eventClassRows.length > 0 ? (
                    <div className="divide-y divide-neutral-800">
                      {groupedByClass.map(([clsName, rawRowsInClass]) => {
                        const rowsInClass = limitTopPerClass(rawRowsInClass, 10);
                        return (
                        <div key={clsName} className="space-y-0">
                          <div className="px-4 py-2 bg-neutral-900/35 flex items-center justify-between text-[11px]">
                            <span className="font-extrabold uppercase tracking-wider text-emerald-400">
                              Kelas: {clsName}
                            </span>
                            <span className="text-neutral-400">
                              {rowsInClass.length} peserta
                            </span>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="border-b border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                  <th className="py-2 px-4">Peringkat</th>
                                  <th className="py-2 px-3">Peserta / Farm</th>
                                  <th className="py-2 px-3">Gecko &amp; Morph</th>
                                  <th className="py-2 px-3 text-center">Juri</th>
                                  <th className="py-2 px-4 text-right">
                                    {isEventLockedByAdmin ? 'Poin Akhir' : 'Poin'}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-neutral-800/70">
                                {rowsInClass.map((row) => {
                                  const rankNum = row.classRank || row.rank;
                                  return (
                                    <tr key={row.entryId} className="hover:bg-neutral-900/40">
                                      <td className="py-2.5 px-4 font-mono font-black tabular-nums">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="text-amber-300">
                                            {formatRankLabel(rankNum, 'class')}
                                          </span>
                                          {row.isClassChampion && (
                                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-sans font-extrabold text-amber-300">
                                              Class Champion
                                            </span>
                                          )}
                                          {row.needsSpecialRejudge && (
                                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] font-sans font-bold text-rose-300">
                                              Penilaian Ulang Khusus
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-3 text-white font-semibold">
                                        {row.farmName || row.participantName}
                                      </td>
                                      <td className="py-2.5 px-3 text-neutral-300">
                                        {row.geckoName} ·{' '}
                                        <span className="text-neutral-400">{row.morph}</span>
                                      </td>
                                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-neutral-300">
                                        {row.judgeCount}
                                        {row.assignedJudgeCount ? `/${row.assignedJudgeCount}` : ''}
                                      </td>
                                      <td className="py-2.5 px-4 text-right font-mono font-black tabular-nums text-white">
                                        {row.judgeCount > 0 ? row.averageScore.toFixed(2) : '-'}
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
                  ) : (
                    <div className="px-4 py-8 text-center text-xs text-neutral-400">
                      Belum ada data peringkat penilaian untuk ditampilkan pada event ini.
                    </div>
                  )}

                  {/* Rekap Peringkat & Daftar Pemenang Download Controls (Selalu Ditampilkan di Bawah Tabel) */}
                  <div className="px-4 py-4 bg-neutral-900/40 border-t border-neutral-800 space-y-3">
                    {isOfficialResultsRatified && (
                      <div className="px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2 bg-emerald-950/50 border-emerald-500/40 text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          Hasil kontes telah disahkan. Daftar pemenang sudah dapat di download.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => void handleDownloadRankingSummary()}
                        disabled={isDownloadingRanking}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-emerald-500/50 hover:border-emerald-400 text-white text-xs font-extrabold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isDownloadingRanking ? (
                          <Loader2 className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
                        ) : (
                          <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        <span className="flex flex-col items-center text-center leading-tight">
                          <span>Download Rekap Peringkat</span>
                          <span className="text-[10px] font-semibold text-emerald-400">
                            (Hasil Sementara)
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isOfficialResultsRatified) return;
                          void handleDownloadOfficialWinners();
                        }}
                        disabled={!isOfficialResultsRatified || isDownloadingWinners}
                        aria-disabled={!isOfficialResultsRatified}
                        className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2.5 transition-all ${
                          isOfficialResultsRatified
                            ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-400 text-neutral-950 shadow-lg shadow-emerald-500/20 cursor-pointer'
                            : 'bg-emerald-500/15 border-emerald-500/25 text-emerald-300/45 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        {isDownloadingWinners ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        ) : (
                          <Download className="w-4 h-4 shrink-0" />
                        )}
                        <span className="flex flex-col items-center text-center leading-tight">
                          <span>Download Daftar Pemenang</span>
                          <span
                            className={`text-[10px] font-semibold ${
                              isOfficialResultsRatified
                                ? 'text-neutral-900/80'
                                : 'text-emerald-300/45'
                            }`}
                          >
                            (Hasil Final)
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Official Admin-Ratified Results & E-Certificate Issuance Panel */}
                {(isEventRatifiedByAdmin || activeWorkflow?.sentToPanitia || isGcRatifiedByAdmin) && (
                  <div className="bg-neutral-950 border border-emerald-500/40 rounded-2xl overflow-hidden space-y-4 p-4 sm:p-5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <ShieldCheck className="w-4 h-4 text-emerald-400" />
                          <h5 className="text-sm font-extrabold text-white">
                            Hasil Resmi Disahkan Admin &amp; E-Sertifikat
                          </h5>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold text-emerald-300">
                            {activeWorkflow?.sentToPanitia
                              ? 'Diterima Panitia dari Admin'
                              : 'Disahkan Admin'}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-400">
                          Terbitkan E-Sertifikat resmi untuk Juara 1–10 per kelas dan Grand Champion, lalu lanjutkan ke proses Check-Out Peserta.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0">
                        {isEventRatifiedByAdmin && eventClassRows.length > 0 && (
                          <button
                            type="button"
                            disabled={isIssuingCert}
                            onClick={() =>
                              void handleIssuePanitiaCertificate({
                                eventId: activeEvent.id,
                                stage: 'class'
                              })
                            }
                            className="w-full sm:w-auto min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>Terbitkan E-Sertifikat Juara Kelas (1–10)</span>
                          </button>
                        )}
                        {onOpenCheckOut && (
                          <button
                            type="button"
                            onClick={onOpenCheckOut}
                            className="w-full sm:w-auto min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Check-Out Peserta</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Ratified Class Champions & Top 10 Winners */}
                    {isEventRatifiedByAdmin && eventClassRows.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                          Pemenang Resmi Kelas (Juara 1–10 &amp; Class Champion)
                        </div>
                        <div className="overflow-x-auto border border-neutral-800 rounded-xl">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-neutral-800 bg-neutral-900/60 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                <th className="py-2.5 px-3">Kelas</th>
                                <th className="py-2.5 px-3">Peringkat</th>
                                <th className="py-2.5 px-3">Peserta / Farm</th>
                                <th className="py-2.5 px-3">Gecko &amp; Morph</th>
                                <th className="py-2.5 px-3 text-right">Poin Akhir</th>
                                <th className="py-2.5 px-3 text-right">E-Sertifikat</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-800/70">
                              {limitTopPerClass(
                                eventClassRows.filter((r) => (r.classRank || r.rank) <= 10 && r.judgeCount > 0),
                                10
                              ).map((row) => {
                                  const rankNum = row.classRank || row.rank;
                                  const existingCert =
                                    findCertForRow(row.entryId, 'class') || row.certificate;
                                  return (
                                    <tr key={`ratified-${row.entryId}`} className="hover:bg-neutral-900/40">
                                      <td className="py-2.5 px-3 text-emerald-400 font-semibold">
                                        {row.className}
                                      </td>
                                      <td className="py-2.5 px-3 font-bold">
                                        <span className="text-amber-300">
                                          {formatRankLabel(rankNum, 'class')}
                                        </span>
                                        {row.isClassChampion && (
                                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] text-amber-300">
                                            Class Champion
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-2.5 px-3 text-white font-semibold">
                                        {row.farmName || row.participantName}
                                      </td>
                                      <td className="py-2.5 px-3 text-neutral-300">
                                        {row.geckoName} ·{' '}
                                        <span className="text-neutral-400">{row.morph}</span>
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono font-black tabular-nums text-white">
                                        {row.averageScore.toFixed(2)} / 100
                                      </td>
                                      <td className="py-2.5 px-3 text-right">
                                        {existingCert && !existingCert.isRevoked ? (
                                          <button
                                            type="button"
                                            onClick={() => setPreviewCert(existingCert)}
                                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold cursor-pointer"
                                          >
                                            Lihat E-Sertifikat
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            disabled={isIssuingCert}
                                            onClick={() =>
                                              void handleIssuePanitiaCertificate({
                                                entryId: row.entryId,
                                                stage: 'class'
                                              })
                                            }
                                            className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                          >
                                            Terbitkan E-Sertifikat
                                          </button>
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

                    {/* Ratified Grand Champion Results */}
                    {isGcRatifiedByAdmin && eventGcRows.length > 0 && (
                      <div className="space-y-2.5 pt-2 border-t border-neutral-800">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                            <Trophy className="w-4 h-4 text-amber-400" />
                            <span>Hasil Resmi Babak Final Grand Champion</span>
                          </div>
                          <button
                            type="button"
                            disabled={isIssuingCert}
                            onClick={() =>
                              void handleIssuePanitiaCertificate({
                                eventId: activeEvent.id,
                                stage: 'grand_champion'
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            Terbitkan E-Sertifikat Grand Champion
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {eventGcRows.map((row) => {
                            const existingGcCert =
                              findCertForRow(row.entryId, 'grand_champion') || row.certificate;
                            return (
                              <div
                                key={`gc-ratified-${row.entryId}`}
                                className="p-3.5 rounded-xl bg-neutral-900 border border-amber-500/35 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-[10px] font-extrabold text-amber-300">
                                      {formatRankLabel(row.rank, 'grand_champion')}
                                    </span>
                                    <span className="text-xs font-bold text-white truncate">
                                      {row.geckoName}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-neutral-300 truncate">
                                    {row.farmName || row.participantName} · {row.morph} (
                                    {row.className})
                                  </div>
                                  <div className="text-xs font-mono font-black text-emerald-400">
                                    Poin Akhir: {row.averageScore.toFixed(2)} / 100
                                  </div>
                                </div>

                                {existingGcCert && !existingGcCert.isRevoked ? (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewCert(existingGcCert)}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold cursor-pointer shrink-0"
                                  >
                                    Lihat E-Sertifikat
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isIssuingCert}
                                    onClick={() =>
                                      void handleIssuePanitiaCertificate({
                                        entryId: row.entryId,
                                        stage: 'grand_champion'
                                      })
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
                                  >
                                    Terbitkan
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </>
      )}

      {/* Detail Peringatan & Perbandingan 7 Kriteria Modal (Strictly Two Primary Actions) */}
      {inspectedScore && inspectedEntry && inspectedAlert && (() => {
        const isGc = inspectedScore.stage === 'grand_champion';
        const isLockedStage = isGc
          ? activeWorkflow?.gcStatus === 'scores_locked' ||
            activeWorkflow?.gcStatus === 'ratified' ||
            activeWorkflow?.gcStatus === 'sent_to_panitia'
          : isEventLockedByAdmin || inspectedEntry.isLocked;
        const canDecide =
          !isLockedStage && !inspectedScore.isLocked && inspectedScore.status !== 'draft';
        const isBusy = busyScoreId === inspectedScore.id;
        const comparisons = inspectedAlert.peerComparisons;
        const criteriaRows = comparisons[0]?.criterionAverages || [];

        return (
          <div
            className="fixed inset-0 z-80 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto"
            onClick={() => !isBusy && setInspectedScoreId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 bg-neutral-950 border-b border-neutral-800 flex items-start justify-between gap-3 shrink-0">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      Validasi Nilai
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        inspectedScore.status === 'panitia_approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : inspectedScore.status === 'revision_requested'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : inspectedScore.status === 'admin_approved' || inspectedScore.status === 'locked'
                          ? 'bg-neutral-800 text-neutral-200 border-neutral-700'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {inspectedScore.status === 'panitia_approved'
                        ? 'Valid'
                        : inspectedScore.status === 'revision_requested'
                        ? 'Perlu Penilaian Ulang'
                        : inspectedScore.status === 'admin_approved' || inspectedScore.status === 'locked'
                        ? 'Disahkan Admin'
                        : 'Menunggu Pemeriksaan'}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-white truncate">
                    {inspectedEntry.geckoName} — {inspectedEntry.farmName || inspectedEntry.participantName}
                  </h4>
                  <div className="text-xs text-neutral-400">
                    Kelas: <strong className="text-neutral-200">{inspectedEntry.className}</strong> · Juri:{' '}
                    <strong className="text-neutral-200">{inspectedScore.judgeName}</strong> · Poin:{' '}
                    <strong className="font-mono text-emerald-400">
                      {inspectedScore.normalizedScore.toFixed(2)} / 100
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setInspectedScoreId(null)}
                  className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body: Single-Page Warning & 7-Criteria Comparison */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4 text-xs">
                <div
                  className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
                    inspectedAlert.hasWarning
                      ? 'bg-amber-950/35 border-amber-500/40 text-yellow-400'
                      : 'bg-neutral-950 border-neutral-800 text-neutral-300'
                  }`}
                >
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      inspectedAlert.hasWarning ? 'text-yellow-400' : 'text-emerald-400'
                    }`}
                  />
                  <div>
                    <div className={`font-bold ${inspectedAlert.hasWarning ? 'text-yellow-400' : 'text-white'}`}>
                      {inspectedAlert.warningTitle}
                    </div>
                    <p className={`mt-0.5 leading-relaxed text-justify ${inspectedAlert.hasWarning ? 'text-yellow-400' : ''}`}>
                      {inspectedAlert.warningReason}
                    </p>
                  </div>
                </div>

                {/* Single-Page 7 Criteria Comparison Table (No per-criterion buttons) */}
                <div className="bg-neutral-950 border border-neutral-800 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-neutral-900/60 border-b border-neutral-800 flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      Rincian Penilaian Peserta
                    </span>
                    {comparisons.length > 1 && (
                      <span className="text-[11px] text-neutral-400">
                        Membandingkan {comparisons.length} peserta sekelas
                      </span>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-neutral-800 bg-neutral-900/30 text-[11px] text-neutral-400">
                          <th className="py-2.5 px-3.5 font-bold">Kriteria (Bobot)</th>
                          {comparisons.map((peer) => (
                            <th
                              key={peer.entryId}
                              className={`py-2.5 px-3 font-bold ${
                                peer.isCurrentEntry ? 'text-white bg-emerald-950/20' : 'text-neutral-200'
                              }`}
                            >
                              <div>{peer.geckoName}</div>
                              <div className="text-[10px] font-normal text-neutral-400">
                                {peer.farmName || peer.participantName} ({peer.judgeCount} juri)
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-800/70">
                        {criteriaRows.map((crit) => (
                          <tr key={crit.criterionId} className="hover:bg-neutral-900/30">
                            <td className="py-2.5 px-3.5 text-neutral-200 font-medium">
                              {crit.criterionName}
                            </td>
                            {comparisons.map((peer) => {
                              const match = peer.criterionAverages.find(
                                (c) => c.criterionId === crit.criterionId
                              );
                              return (
                                <td
                                  key={`${peer.entryId}-${crit.criterionId}`}
                                  className={`py-2.5 px-3 font-mono font-bold tabular-nums ${
                                    peer.isCurrentEntry
                                      ? 'text-white bg-emerald-950/10'
                                      : 'text-neutral-300'
                                  }`}
                                >
                                  {match ? match.averagePoints.toFixed(2) : '-'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        <tr className="border-t-2 border-neutral-800 bg-neutral-900/40 font-bold">
                          <td className="py-2.5 px-3.5 text-white">Total Poin</td>
                          {comparisons.map((peer) => (
                            <td
                              key={`${peer.entryId}-total`}
                              className={`py-2.5 px-3 font-mono text-sm font-black tabular-nums ${
                                peer.isCurrentEntry
                                  ? 'text-emerald-400 bg-emerald-950/20'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {peer.averageScore.toFixed(2)}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {inspectedScore.notes && (
                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-300">
                    <strong className="text-white">Catatan Juri:</strong> {inspectedScore.notes}
                  </div>
                )}

                {inspectedScore.status === 'revision_requested' && inspectedScore.revisionReason && (
                  <div className="p-3 rounded-xl bg-rose-950/35 border border-rose-500/35 text-rose-200">
                    <strong className="text-rose-300">Alasan Penilaian Ulang Terakhir:</strong>{' '}
                    {inspectedScore.revisionReason}
                  </div>
                )}

                {/* Confirmation Step before Saving Valid */}
                {canDecide && inspectStep === 'confirm_approve' && (
                  <div className="p-4 rounded-xl bg-emerald-950/35 border border-emerald-500/40 space-y-3">
                    <div className="font-bold text-emerald-300">
                      Konfirmasi Persetujuan Hasil Penilaian
                    </div>
                    <p className="text-neutral-200 leading-relaxed">
                      Apakah Anda yakin hasil penilaian untuk{' '}
                      <strong>{inspectedEntry.geckoName}</strong> sudah sesuai?
                    </p>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setInspectStep('compare')}
                        className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
                      >
                        Kembali
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleConfirmApproveScore(inspectedScore)}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? 'Menyimpan...' : 'Ya, Simpan'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Short Reason Step before Requesting Re-Evaluation */}
                {canDecide && inspectStep === 'request_recheck' && (
                  <form
                    onSubmit={(e) => void handleSubmitRecheckRequest(e, inspectedScore)}
                    className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 space-y-3"
                  >
                    <div className="font-bold text-rose-300">
                      Alasan Permintaan Penilaian Ulang
                    </div>
                    <p className="text-neutral-300 text-justify">
                      Isi alasan singkat untuk juri. Sistem akan langsung mengirimkan pemberitahuan ke
                      akun juri <strong>{inspectedScore.judgeName}</strong>.
                    </p>
                    <textarea
                      required
                      rows={3}
                      autoFocus
                      value={recheckReason}
                      onChange={(e) => {
                        setRecheckReason(e.target.value);
                        if (recheckError) setRecheckError(null);
                      }}
                      placeholder="Contoh: Nilai tujuh kriteria sama persis dengan peserta lain, mohon periksa kembali Color Quality dan Body Structure."
                      className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 resize-none"
                    />
                    {recheckError && <p className="text-xs text-rose-400">{recheckError}</p>}
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setInspectStep('compare');
                          setRecheckError(null);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
                      >
                        Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? 'Mengirim...' : 'Kirim Pemberitahuan ke Juri'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Modal Footer: Strictly ONLY TWO Primary Actions when inspecting */}
              {canDecide && inspectStep === 'compare' && (
                <div className="px-5 py-4 bg-neutral-950 border-t border-neutral-800 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy || inspectedScore.status === 'revision_requested'}
                    onClick={() => {
                      setInspectStep('request_recheck');
                      setRecheckReason('');
                      setRecheckError(null);
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Penilaian Ulang</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy || inspectedScore.status === 'panitia_approved'}
                    onClick={() => setInspectStep('confirm_approve')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Setujui Hasil</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* E-Certificate Preview Modal */}
      <JudgingCertificateModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
      />
    </div>
  );
};
