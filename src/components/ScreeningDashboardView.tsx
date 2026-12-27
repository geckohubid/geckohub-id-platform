import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  History,
  LayoutDashboard,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
  RotateCcw
} from 'lucide-react';
import {
  CommitteeAccount,
  CommitteeAuditLog,
  EventPaymentStatus,
  ScreeningChecklist,
  ScreeningJudgingStageStatus,
  ScreeningQueueRecord,
  ScreeningStatus
} from '../types/forum';

interface ScreeningEventOption {
  id: string;
  title: string;
  eventDate?: string;
  eventLocation?: string;
  eventClasses: string[];
  participantCount: number;
  geckoCount: number;
}

interface ScreeningDashboardViewProps {
  role: 'admin' | 'panitia';
  adminToken?: string;
  committeeToken?: string;
}

type ScreeningMenuTab = 'dashboard' | 'screening' | 'participants' | 'recap' | 'settings';

const SCREENING_STATUS_META: Record<
  ScreeningStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  pending_screening: {
    label: 'Menunggu Screening',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    dotClass: 'bg-[#D97706]'
  },
  passed: {
    label: 'Lolos Screening',
    badgeClass: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    dotClass: 'bg-[#059669]'
  },
  needs_revision: {
    label: 'Perlu Perbaikan Foto',
    badgeClass: 'bg-[#FFEDD5] text-[#9A3412] border-[#FED7AA]',
    dotClass: 'bg-[#EA580C]'
  },
  failed: {
    label: 'Tidak Lolos Screening',
    badgeClass: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
    dotClass: 'bg-[#DC2626]'
  }
};

const PAYMENT_STATUS_META: Record<EventPaymentStatus, { label: string; badgeClass: string }> = {
  unpaid: {
    label: 'Belum Dibayar',
    badgeClass: 'bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]'
  },
  pending_verification: {
    label: 'Menunggu Verifikasi',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
  },
  paid: {
    label: 'Pembayaran Valid',
    badgeClass: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
  },
  rejected: {
    label: 'Pembayaran Ditolak',
    badgeClass: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]'
  }
};

const JUDGING_STATUS_META: Record<ScreeningJudgingStageStatus, { badgeClass: string }> = {
  waiting: { badgeClass: 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]' },
  in_progress: { badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
  scored: { badgeClass: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]' },
  pending_validation: { badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]' },
  ratified: { badgeClass: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]' }
};

const CHECKLIST_ITEMS: Array<{ key: keyof ScreeningChecklist; label: string; desc: string }> = [
  {
    key: 'photoComplete',
    label: 'Kelengkapan 3 Foto Wajib',
    desc: 'Tampak Atas, Tampak Samping, dan Tampak Depan tersedia.'
  },
  {
    key: 'photoClear',
    label: 'Kejelasan & Pencahayaan Foto',
    desc: 'Foto tajam, tidak buram, tanpa filter berlebih.'
  },
  {
    key: 'identityMatch',
    label: 'Kesesuaian Identitas Hewan',
    desc: 'Nama, spesies, dan morph sesuai penampakan visual.'
  },
  {
    key: 'classMatch',
    label: 'Kesesuaian Kelas Kontes',
    desc: 'Kelas yang didaftarkan sesuai kategori morph/ukuran.'
  },
  {
    key: 'weightSexMatch',
    label: 'Kesesuaian Berat & Jenis Kelamin',
    desc: 'Data berat dan sex proporsional serta konsisten.'
  },
  {
    key: 'initialConditionOk',
    label: 'Kondisi Fisik Awal Baik',
    desc: 'Tidak terlihat cacat/cedera berat yang mendiskualifikasi.'
  }
];

function isSafeImageUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(?:jpeg|png|webp|gif);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatWib(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    d.toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' WIB'
  );
}

function csvSafeCell(val: unknown): string {
  const s = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function countPhotoAngles(r: ScreeningQueueRecord): number {
  let c = 0;
  if (isSafeImageUrl(r.photoTopUrl || r.photoUrl)) c += 1;
  if (isSafeImageUrl(r.photoSideUrl)) c += 1;
  if (isSafeImageUrl(r.photoFrontUrl)) c += 1;
  return c;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export const ScreeningDashboardView: React.FC<ScreeningDashboardViewProps> = ({
  role,
  adminToken,
  committeeToken
}) => {
  const [activeMenu, setActiveMenu] = useState<ScreeningMenuTab>('dashboard');
  const [events, setEvents] = useState<ScreeningEventOption[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [records, setRecords] = useState<ScreeningQueueRecord[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending_screening: 0,
    passed: 0,
    needs_revision: 0,
    failed: 0
  });
  const [auditLogs, setAuditLogs] = useState<CommitteeAuditLog[]>([]);
  const [accountInfo, setAccountInfo] = useState<CommitteeAccount | null>(null);

  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Inspection & Decision Modal State
  const [inspectRecord, setInspectRecord] = useState<ScreeningQueueRecord | null>(null);
  const [decisionStatus, setDecisionStatus] = useState<ScreeningStatus>('passed');
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionDeadline, setDecisionDeadline] = useState('');
  const [decisionChecklist, setDecisionChecklist] = useState<ScreeningChecklist>({});
  const [isSavingDecision, setIsSavingDecision] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [downloadingAngle, setDownloadingAngle] = useState<string | null>(null);

  // Lightbox Zoom Viewer
  const [zoomPhoto, setZoomPhoto] = useState<{
    url: string;
    label: string;
    angle: 'top' | 'side' | 'front' | 'main';
    record: ScreeningQueueRecord;
  } | null>(null);
  const [zoomScale, setZoomScale] = useState(1);

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = {};
    if (role === 'admin' && adminToken) h['x-admin-token'] = adminToken;
    else if (committeeToken) h['x-committee-token'] = committeeToken;
    return h;
  }, [role, adminToken, committeeToken]);

  const isFetchingRef = useRef(false);

  const fetchDashboard = useCallback(
    async (silent = false) => {
      if (role === 'admin' && !adminToken) return;
      if (role === 'panitia' && !committeeToken) return;
      if (silent && isFetchingRef.current) return;
      isFetchingRef.current = true;
      if (!silent) {
        setIsLoading(true);
        setErrorMsg(null);
      }
      try {
        const params = new URLSearchParams();
        if (selectedEventId && selectedEventId !== 'all') params.set('eventId', selectedEventId);
        if (searchTerm.trim()) params.set('search', searchTerm.trim());
        if (classFilter && classFilter !== 'all') params.set('eventClass', classFilter);
        if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);

        const res = await fetch(`/api/screening/dashboard?${params.toString()}`, {
          headers: authHeaders
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (!silent) setErrorMsg(data.error || 'Gagal memuat Dashboard Grading & Screening.');
          return;
        }
        setEvents(Array.isArray(data.events) ? data.events : []);
        setClasses(Array.isArray(data.classes) ? data.classes : []);
        setRecords(Array.isArray(data.records) ? data.records : []);
        setSummary(
          data.summary || {
            total: 0,
            pending_screening: 0,
            passed: 0,
            needs_revision: 0,
            failed: 0
          }
        );
        setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
        setAccountInfo(data.account || null);

        // Keep open modal synced with freshest data
        if (inspectRecord) {
          const fresh = (data.records || []).find(
            (r: ScreeningQueueRecord) =>
              r.postId === inspectRecord.postId &&
              r.participantUserId === inspectRecord.participantUserId &&
              r.geckoId === inspectRecord.geckoId
          );
          if (fresh) {
            setInspectRecord(fresh);
          }
        }
      } catch {
        if (!silent) setErrorMsg('Gagal terhubung ke server Grading & Screening.');
      } finally {
        isFetchingRef.current = false;
        if (!silent) setIsLoading(false);
      }
    },
    [
      role,
      adminToken,
      committeeToken,
      authHeaders,
      selectedEventId,
      searchTerm,
      classFilter,
      statusFilter,
      inspectRecord
    ]
  );

  // Trigger fetch on filter change (debounced slightly for search)
  useEffect(() => {
    const t = setTimeout(() => {
      fetchDashboard(false);
    }, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEventId, searchTerm, classFilter, statusFilter, role, adminToken, committeeToken]);

  const openInspectModal = (record: ScreeningQueueRecord) => {
    setInspectRecord(record);
    setDecisionStatus(record.screeningStatus || 'pending_screening');
    setDecisionNote(record.screeningNote || '');
    setDecisionDeadline(toDatetimeLocalValue(record.screeningRevisionDeadline));
    setDecisionChecklist({
      photoComplete: Boolean(record.screeningChecklist?.photoComplete),
      photoClear: Boolean(record.screeningChecklist?.photoClear),
      identityMatch: Boolean(record.screeningChecklist?.identityMatch),
      classMatch: Boolean(record.screeningChecklist?.classMatch),
      weightSexMatch: Boolean(record.screeningChecklist?.weightSexMatch),
      initialConditionOk: Boolean(record.screeningChecklist?.initialConditionOk)
    });
    setDecisionError(null);
  };

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectRecord || isSavingDecision) return;
    setDecisionError(null);

    const trimmedNote = decisionNote.trim();
    if ((decisionStatus === 'needs_revision' || decisionStatus === 'failed') && !trimmedNote) {
      setDecisionError(
        'Catatan Panitia wajib diisi untuk status Perlu Perbaikan Foto atau Tidak Lolos Screening.'
      );
      return;
    }

    setIsSavingDecision(true);
    try {
      const deadlineIso =
        decisionStatus === 'needs_revision' && decisionDeadline
          ? new Date(decisionDeadline).toISOString()
          : '';
      const res = await fetch(
        `/api/screening/events/${encodeURIComponent(inspectRecord.postId)}/${encodeURIComponent(
          inspectRecord.participantUserId
        )}/${encodeURIComponent(inspectRecord.geckoId)}/decision`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders
          },
          body: JSON.stringify({
            status: decisionStatus,
            note: trimmedNote,
            checklist: decisionChecklist,
            revisionDeadline: deadlineIso
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setDecisionError(data.error || 'Gagal menyimpan keputusan screening.');
        return;
      }
      if (data.record) {
        setInspectRecord(data.record);
      }
      const statusLabel = SCREENING_STATUS_META[decisionStatus].label;
      setFeedbackMsg(
        data.ticketIssuedNow
          ? `Keputusan "${statusLabel}" disimpan untuk ${inspectRecord.geckoName}. Seluruh hewan peserta lolos dan pembayaran valid — E-Ticket diterbitkan otomatis!`
          : `Keputusan "${statusLabel}" berhasil disimpan untuk ${inspectRecord.geckoName}.`
      );
      await fetchDashboard(true);
    } catch {
      setDecisionError('Gagal menghubungi server untuk menyimpan keputusan.');
    } finally {
      setIsSavingDecision(false);
    }
  };

  const handleDownloadAnglePhoto = async (
    record: ScreeningQueueRecord,
    angle: 'top' | 'side' | 'front' | 'main'
  ) => {
    setDownloadingAngle(angle);
    try {
      const res = await fetch(
        `/api/screening/events/${encodeURIComponent(record.postId)}/${encodeURIComponent(
          record.participantUserId
        )}/${encodeURIComponent(record.geckoId)}/photo/${angle}`,
        { headers: authHeaders }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setDecisionError(errData.error || 'Gagal mengunduh foto.');
        return;
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
      const safeName = (record.geckoName || 'hewan')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-');
      a.download = `${safeName}-${angle}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    } catch {
      setDecisionError('Terjadi kendala saat mengunduh foto.');
    } finally {
      setDownloadingAngle(null);
    }
  };

  const classRecap = useMemo(() => {
    const map = new Map<
      string,
      {
        className: string;
        total: number;
        pending: number;
        passed: number;
        revision: number;
        failed: number;
        ticketReady: number;
      }
    >();
    for (const r of records) {
      const key = r.eventClass || 'Tanpa Kelas';
      const existing = map.get(key) || {
        className: key,
        total: 0,
        pending: 0,
        passed: 0,
        revision: 0,
        failed: 0,
        ticketReady: 0
      };
      existing.total += 1;
      if (r.screeningStatus === 'pending_screening') existing.pending += 1;
      else if (r.screeningStatus === 'passed') existing.passed += 1;
      else if (r.screeningStatus === 'needs_revision') existing.revision += 1;
      else if (r.screeningStatus === 'failed') existing.failed += 1;
      if (r.ticketCode) existing.ticketReady += 1;
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.className.localeCompare(b.className));
  }, [records]);

  const handleExportCsv = async () => {
    const headers = [
      'Event',
      'ID Registrasi',
      'No Registrasi',
      'Kode Peserta/Farm',
      'Nama Peserta',
      'Nama Farm',
      'Kota',
      'ID Hewan',
      'Kode Entry',
      'Nama Hewan',
      'Spesies',
      'Morph',
      'Sex',
      'Berat',
      'Kelas Kontes',
      'Kelengkapan Foto',
      'Status Pembayaran',
      'Status Screening',
      'Catatan Screening',
      'Petugas Screening',
      'Update Screening',
      'Status Penjurian',
      'E-Ticket',
      'Waktu Daftar'
    ];
    const rows = records.map((r) => [
      r.eventTitle,
      r.registrationId,
      r.registrationNumber || '-',
      r.participantUserId,
      r.participantName,
      r.farmName || '-',
      r.city || '-',
      r.geckoId,
      r.entryCode || '-',
      r.geckoName,
      r.species,
      r.morph,
      r.sex,
      r.weight || '-',
      r.eventClass,
      `${countPhotoAngles(r)}/3`,
      PAYMENT_STATUS_META[r.paymentStatus]?.label || r.paymentStatus,
      SCREENING_STATUS_META[r.screeningStatus]?.label || r.screeningStatus,
      r.screeningNote || '-',
      r.screeningUpdatedBy || '-',
      formatWib(r.screeningUpdatedAt),
      r.judgingLabel || '-',
      r.ticketCode || 'Belum Terbit',
      formatWib(r.registeredAt)
    ]);
    const csvContent =
      '\uFEFF' +
      [headers.map(csvSafeCell).join(','), ...rows.map((row) => row.map(csvSafeCell).join(','))].join(
        '\n'
      );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-grading-screening-${selectedEventId || 'all'}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);

    try {
      await fetch(`/api/screening/events/${encodeURIComponent(selectedEventId || 'all')}/export-audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ count: records.length })
      });
      await fetchDashboard(true);
    } catch {}
  };

  const quickQueue = useMemo(
    () =>
      records
        .filter((r) => r.screeningStatus === 'pending_screening' || r.screeningStatus === 'needs_revision')
        .slice(0, 6),
    [records]
  );

  const navItems: Array<{ id: ScreeningMenuTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'screening', label: 'Grading & Screening', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'participants', label: 'Data Peserta', icon: <Users className="w-4 h-4" /> },
    { id: 'recap', label: 'Rekap Kontes', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'settings', label: 'Pengaturan', icon: <Settings className="w-4 h-4" /> }
  ];

  const renderStatusTriple = (r: ScreeningQueueRecord, compact = false) => {
    const payMeta = PAYMENT_STATUS_META[r.paymentStatus] || PAYMENT_STATUS_META.unpaid;
    const scrMeta = SCREENING_STATUS_META[r.screeningStatus] || SCREENING_STATUS_META.pending_screening;
    const jdgMeta = JUDGING_STATUS_META[r.judgingStatus] || JUDGING_STATUS_META.waiting;
    return (
      <div className={`flex flex-wrap gap-1.5 ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
        <span
          title="Status Pembayaran (Panitia Administrasi)"
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${payMeta.badgeClass}`}
        >
          <span className="opacity-70">Bayar:</span> {payMeta.label}
        </span>
        <span
          title="Status Screening (Panitia Grading & Screening)"
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${scrMeta.badgeClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${scrMeta.dotClass}`} />
          <span className="opacity-70">Screening:</span> {scrMeta.label}
        </span>
        <span
          title="Status Penjurian (Juri Kontes - Hanya Baca)"
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${jdgMeta.badgeClass}`}
        >
          <span className="opacity-70">Juri:</span> {r.judgingLabel}
        </span>
      </div>
    );
  };

  return (
    <div className="bg-[#F8FAFC] text-[#1F2937] rounded-2xl border border-[#E5E7EB] p-3 sm:p-5 space-y-4">
      {/* Header Banner */}
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#059669] shrink-0">
              <ClipboardCheck className="w-4 h-4" />
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#1F2937] tracking-tight truncate">
              Dashboard Panitia Grading &amp; Screening
            </h3>
          </div>
          <p className="text-xs text-[#6B7280]">
            Pemeriksaan kelengkapan foto &amp; kesesuaian hewan terintegrasi langsung dengan pendaftaran kontes.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fetchDashboard(false)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* 5 Navigation Menus */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {navItems.map((item) => {
          const active = activeMenu === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveMenu(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#059669] text-[#FFFFFF] border-[#059669] shadow-sm'
                  : 'bg-[#FFFFFF] text-[#4B5563] border-[#E5E7EB] hover:bg-[#ECFDF5] hover:text-[#059669] hover:border-[#A7F3D0]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="p-1 text-[#991B1B] hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669]" />
            {feedbackMsg}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="p-1 text-[#065F46] hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Shared Event & Search Filter Bar (on Dashboard, Screening, Participants, Recap) */}
      {activeMenu !== 'settings' && (
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 shadow-sm">
          <div>
            <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Event Kontes</label>
            <select
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setClassFilter('all');
              }}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#1F2937] focus:outline-none focus:border-[#059669]"
            >
              <option value="all">Semua Event yang Ditugaskan ({events.length})</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.geckoCount} hewan)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">
              Cari ID / Farm / Nama Hewan
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ID peserta, farm, nama hewan..."
                className="w-full min-h-[40px] pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#1F2937] placeholder-[#9CA3AF] focus:outline-none focus:border-[#059669]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Filter Kelas</label>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#1F2937] focus:outline-none focus:border-[#059669]"
            >
              <option value="all">Semua Kelas Kontes</option>
              {classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">
              Filter Status Screening
            </label>
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#059669] shrink-0" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#1F2937] focus:outline-none focus:border-[#059669]"
              >
                <option value="all">Semua Status Screening</option>
                <option value="pending_screening">Menunggu Screening</option>
                <option value="passed">Lolos Screening</option>
                <option value="needs_revision">Perlu Perbaikan Foto</option>
                <option value="failed">Tidak Lolos Screening</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* 5 Summary KPIs */}
      {activeMenu !== 'settings' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#6B7280] block">
              Total Hewan Terdaftar
            </span>
            <p className="text-2xl font-black text-[#1F2937] mt-1 tabular-nums">{summary.total}</p>
          </div>
          <div className="bg-[#FFFFFF] border border-[#FDE68A] rounded-2xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#92400E] block">
              Menunggu Screening
            </span>
            <p className="text-2xl font-black text-[#D97706] mt-1 tabular-nums">
              {summary.pending_screening}
            </p>
          </div>
          <div className="bg-[#FFFFFF] border border-[#A7F3D0] rounded-2xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#065F46] block">
              Lolos Screening
            </span>
            <p className="text-2xl font-black text-[#059669] mt-1 tabular-nums">{summary.passed}</p>
          </div>
          <div className="bg-[#FFFFFF] border border-[#FED7AA] rounded-2xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#9A3412] block">
              Perlu Perbaikan
            </span>
            <p className="text-2xl font-black text-[#EA580C] mt-1 tabular-nums">
              {summary.needs_revision}
            </p>
          </div>
          <div className="bg-[#FFFFFF] border border-[#FECACA] rounded-2xl p-3.5 shadow-sm col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#991B1B] block">
              Tidak Lolos Screening
            </span>
            <p className="text-2xl font-black text-[#DC2626] mt-1 tabular-nums">{summary.failed}</p>
          </div>
        </div>
      )}

      {/* TAB 1: DASHBOARD */}
      {activeMenu === 'dashboard' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Quick Queue */}
          <div className="lg:col-span-2 bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-[#1F2937] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#059669]" />
                <span>Antrean Prioritas Screening</span>
              </h4>
              <button
                type="button"
                onClick={() => setActiveMenu('screening')}
                className="text-xs font-bold text-[#059669] hover:underline cursor-pointer"
              >
                Lihat Semua →
              </button>
            </div>
            {quickQueue.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#6B7280]">
                <CheckCircle2 className="w-8 h-8 text-[#059669] mx-auto mb-2" />
                Semua hewan pada filter ini sudah selesai discreening.
              </div>
            ) : (
              <div className="space-y-2">
                {quickQueue.map((r) => {
                  const thumb = r.photoTopUrl || r.photoUrl || r.photoSideUrl || r.photoFrontUrl;
                  return (
                    <div
                      key={`${r.postId}-${r.participantUserId}-${r.geckoId}`}
                      className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#E5E7EB] border border-[#D1D5DB] shrink-0 flex items-center justify-center">
                          {isSafeImageUrl(thumb) ? (
                            <img
                              src={thumb}
                              alt={r.geckoName}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Camera className="w-4 h-4 text-[#9CA3AF]" />
                          )}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-extrabold text-[#1F2937] truncate">
                            {r.geckoName} · <span className="font-semibold text-[#6B7280]">{r.morph}</span>
                          </div>
                          <div className="text-[11px] text-[#6B7280] truncate">
                            {r.farmName || r.participantName} · {r.eventClass} · Foto {countPhotoAngles(r)}/3
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openInspectModal(r)}
                        className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Periksa</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Class Summary & Recent Audit */}
          <div className="space-y-4">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5 shadow-sm">
              <h4 className="text-sm font-extrabold text-[#1F2937]">Ringkasan Per Kelas</h4>
              {classRecap.length === 0 ? (
                <p className="text-xs text-[#6B7280]">Belum ada data kelas terdaftar.</p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {classRecap.map((c) => (
                    <div
                      key={c.className}
                      className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-bold text-[#1F2937] truncate">{c.className}</span>
                      <span className="text-[11px] font-semibold text-[#059669] shrink-0 tabular-nums">
                        {c.passed}/{c.total} lolos
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5 shadow-sm">
              <h4 className="text-sm font-extrabold text-[#1F2937] flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#059669]" />
                <span>Riwayat Aktivitas Terbaru</span>
              </h4>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-[#6B7280]">Belum ada aktivitas screening tercatat.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {auditLogs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[11px] space-y-0.5"
                    >
                      <div className="font-bold text-[#1F2937]">
                        {log.actorName} ·{' '}
                        <span className="text-[#059669]">{log.actionLabel || log.action}</span>
                      </div>
                      <p className="text-[#6B7280] line-clamp-2">{log.details}</p>
                      <div className="text-[10px] text-[#9CA3AF]">{log.timestampWib || formatWib(log.createdAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GRADING & SCREENING QUEUE */}
      {activeMenu === 'screening' && (
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3 sm:p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-sm font-extrabold text-[#1F2937]">
              Daftar Antrean Hewan ({records.length})
            </h4>
            <span className="text-[11px] text-[#6B7280]">
              Peserta dengan lebih dari 1 hewan ditampilkan terpisah per entri.
            </span>
          </div>

          {records.length === 0 ? (
            <div className="p-10 text-center bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-xs text-[#6B7280]">
              Tidak ada entri hewan yang sesuai dengan filter pencarian.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {records.map((r) => {
                const thumb = r.photoTopUrl || r.photoUrl || r.photoSideUrl || r.photoFrontUrl;
                const photoCount = countPhotoAngles(r);
                return (
                  <div
                    key={`${r.postId}-${r.participantUserId}-${r.geckoId}`}
                    className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] hover:border-[#A7F3D0] transition-colors space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#E5E7EB] border border-[#D1D5DB] shrink-0 flex items-center justify-center">
                        {isSafeImageUrl(thumb) ? (
                          <img
                            src={thumb}
                            alt={r.geckoName}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Camera className="w-5 h-5 text-[#9CA3AF]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h5 className="text-sm font-extrabold text-[#1F2937] truncate">
                              {r.entryCode ? `[${r.entryCode}] ` : ''}
                              {r.geckoName}
                            </h5>
                            <p className="text-xs text-[#6B7280] truncate">
                              {r.species} · {r.morph} · {r.sex}
                              {r.weight ? ` · ${r.weight}` : ''}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${
                              photoCount >= 3
                                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                : 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                            }`}
                          >
                            Foto {photoCount}/3
                          </span>
                        </div>
                        <div className="text-[11px] text-[#4B5563]">
                          <strong className="text-[#1F2937]">{r.farmName || r.participantName}</strong>{' '}
                          <span className="text-[#9CA3AF]">({r.registrationNumber || r.participantUserId})</span> ·{' '}
                          <span className="font-semibold text-[#059669]">{r.eventClass}</span>
                        </div>
                      </div>
                    </div>

                    {renderStatusTriple(r, true)}

                    {r.screeningNote && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#E5E7EB] text-[11px] text-[#4B5563]">
                        <span className="font-bold text-[#1F2937]">Catatan Panitia:</span> {r.screeningNote}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5E7EB]">
                      <span className="text-[10px] text-[#6B7280] truncate">{r.eventTitle}</span>
                      <button
                        type="button"
                        onClick={() => openInspectModal(r)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] text-xs font-bold cursor-pointer shrink-0"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>Periksa &amp; Putuskan</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DATA PESERTA */}
      {activeMenu === 'participants' && (
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3 sm:p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-sm font-extrabold text-[#1F2937]">
              Data Peserta &amp; Identitas Hewan ({records.length})
            </h4>
            <span className="text-[11px] text-[#6B7280]">Terhubung langsung ke database pendaftaran kontes.</span>
          </div>

          <div className="overflow-x-auto border border-[#E5E7EB] rounded-xl">
            <table className="w-full text-left border-collapse text-xs min-w-[900px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#4B5563]">
                <tr>
                  <th className="py-2.5 px-3 font-bold">ID Reg / Entry</th>
                  <th className="py-2.5 px-3 font-bold">Peserta / Farm</th>
                  <th className="py-2.5 px-3 font-bold">Hewan &amp; Spesifikasi</th>
                  <th className="py-2.5 px-3 font-bold">Kelas</th>
                  <th className="py-2.5 px-3 font-bold">Foto</th>
                  <th className="py-2.5 px-3 font-bold">3 Status Terpisah</th>
                  <th className="py-2.5 px-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#6B7280]">
                      Tidak ada data peserta yang ditemukan.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={`${r.postId}-${r.participantUserId}-${r.geckoId}`} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#1F2937] align-top">
                        <div className="font-bold">{r.registrationNumber || r.registrationId}</div>
                        <div className="text-[#6B7280]">{r.entryCode || r.geckoId}</div>
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <div className="font-bold text-[#1F2937]">{r.farmName || r.participantName}</div>
                        <div className="text-[11px] text-[#6B7280]">
                          {r.participantName} · {r.city || '-'}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF]">{formatWib(r.registeredAt)}</div>
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <div className="font-bold text-[#1F2937]">{r.geckoName}</div>
                        <div className="text-[11px] text-[#6B7280]">
                          {r.species} · {r.morph} · {r.sex}
                          {r.weight ? ` · ${r.weight}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-[11px] font-bold">
                          {r.eventClass}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            countPhotoAngles(r) >= 3
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                          }`}
                        >
                          {countPhotoAngles(r)}/3
                        </span>
                      </td>
                      <td className="py-2.5 px-3 align-top">{renderStatusTriple(r, true)}</td>
                      <td className="py-2.5 px-3 align-top text-right">
                        <button
                          type="button"
                          onClick={() => openInspectModal(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] text-[11px] font-bold cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Detail</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: REKAP KONTES */}
      {activeMenu === 'recap' && (
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-[#1F2937]">Rekapitulasi Screening per Kelas</h4>
              <p className="text-xs text-[#6B7280]">
                E-Ticket otomatis terbit hanya jika Pembayaran Valid dan seluruh hewan peserta Lolos Screening.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] text-xs font-bold cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Rekap CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-[#E5E7EB] rounded-xl">
            <table className="w-full text-left border-collapse text-xs min-w-[680px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#4B5563]">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Kelas Kontes</th>
                  <th className="py-2.5 px-3 font-bold text-center">Total Hewan</th>
                  <th className="py-2.5 px-3 font-bold text-center">Menunggu</th>
                  <th className="py-2.5 px-3 font-bold text-center">Lolos</th>
                  <th className="py-2.5 px-3 font-bold text-center">Perlu Perbaikan</th>
                  <th className="py-2.5 px-3 font-bold text-center">Tidak Lolos</th>
                  <th className="py-2.5 px-3 font-bold text-center">E-Ticket Terbit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {classRecap.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#6B7280]">
                      Belum ada data rekap untuk filter saat ini.
                    </td>
                  </tr>
                ) : (
                  classRecap.map((c) => (
                    <tr key={c.className} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-3 font-bold text-[#1F2937]">{c.className}</td>
                      <td className="py-2.5 px-3 text-center font-bold tabular-nums">{c.total}</td>
                      <td className="py-2.5 px-3 text-center text-[#D97706] font-semibold tabular-nums">
                        {c.pending}
                      </td>
                      <td className="py-2.5 px-3 text-center text-[#059669] font-bold tabular-nums">
                        {c.passed}
                      </td>
                      <td className="py-2.5 px-3 text-center text-[#EA580C] font-semibold tabular-nums">
                        {c.revision}
                      </td>
                      <td className="py-2.5 px-3 text-center text-[#DC2626] font-semibold tabular-nums">
                        {c.failed}
                      </td>
                      <td className="py-2.5 px-3 text-center text-[#065F46] font-bold tabular-nums">
                        {c.ticketReady}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: PENGATURAN & AUDIT LOG */}
      {activeMenu === 'settings' && (
        <div className="space-y-4">
          {/* Officer Profile */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-3 shadow-sm">
            <h4 className="text-sm font-extrabold text-[#1F2937] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#059669]" />
              <span>Profil &amp; Hak Akses Petugas</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                <span className="text-[#6B7280] block text-[11px]">Peran</span>
                <strong className="text-[#1F2937]">
                  {role === 'admin' ? 'Admin Utama' : accountInfo?.roleTitle || 'Panitia Grading & Screening'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                <span className="text-[#6B7280] block text-[11px]">Nama Petugas</span>
                <strong className="text-[#1F2937]">
                  {role === 'admin' ? 'Administrator GeckoHub.Id' : accountInfo?.name || '-'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                <span className="text-[#6B7280] block text-[11px]">Izin Screening Hewan</span>
                <strong className="text-[#059669]">Aktif (Tervalidasi Server)</strong>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                <span className="text-[#6B7280] block text-[11px]">Jumlah Event Ditugaskan</span>
                <strong className="text-[#1F2937]">{events.length} Event</strong>
              </div>
            </div>
          </div>

          {/* Separation of Duties Matrix */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-3 shadow-sm">
            <h4 className="text-sm font-extrabold text-[#1F2937]">Pemisahan Tugas &amp; Wewenang Kontes</h4>
            <div className="overflow-x-auto border border-[#E5E7EB] rounded-xl">
              <table className="w-full text-left border-collapse text-xs min-w-[600px]">
                <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#4B5563]">
                  <tr>
                    <th className="py-2 px-3 font-bold">Jabatan</th>
                    <th className="py-2 px-3 font-bold">Verifikasi Bayar</th>
                    <th className="py-2 px-3 font-bold">Screening Hewan</th>
                    <th className="py-2 px-3 font-bold">Penilaian Juri</th>
                    <th className="py-2 px-3 font-bold">Pengesahan Pemenang</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  <tr>
                    <td className="py-2 px-3 font-bold text-[#1F2937]">Admin Utama</td>
                    <td className="py-2 px-3 text-[#059669] font-semibold">Ya</td>
                    <td className="py-2 px-3 text-[#059669] font-semibold">Ya</td>
                    <td className="py-2 px-3 text-[#6B7280]">Pantau</td>
                    <td className="py-2 px-3 text-[#059669] font-semibold">Ya</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-bold text-[#1F2937]">Panitia Administrasi</td>
                    <td className="py-2 px-3 text-[#059669] font-semibold">Ya</td>
                    <td className="py-2 px-3 text-[#6B7280]">Tidak*</td>
                    <td className="py-2 px-3 text-[#6B7280]">Tidak</td>
                    <td className="py-2 px-3 text-[#6B7280]">Validasi sesuai izin</td>
                  </tr>
                  <tr className="bg-[#ECFDF5]/60">
                    <td className="py-2 px-3 font-bold text-[#065F46]">Panitia Grading &amp; Screening</td>
                    <td className="py-2 px-3 text-[#DC2626] font-semibold">Tidak</td>
                    <td className="py-2 px-3 text-[#059669] font-bold">Ya</td>
                    <td className="py-2 px-3 text-[#DC2626] font-semibold">Tidak</td>
                    <td className="py-2 px-3 text-[#DC2626] font-semibold">Tidak</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-bold text-[#1F2937]">Juri Kontes</td>
                    <td className="py-2 px-3 text-[#6B7280]">Tidak</td>
                    <td className="py-2 px-3 text-[#6B7280]">Tidak</td>
                    <td className="py-2 px-3 text-[#059669] font-semibold">Ya</td>
                    <td className="py-2 px-3 text-[#6B7280]">Tidak</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-[#6B7280]">
              *Kecuali Admin Utama secara khusus mengaktifkan checkbox &ldquo;Izin Validasi Screening Hewan&rdquo;.
            </p>
          </div>

          {/* Checklist Guide */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5 shadow-sm">
            <h4 className="text-sm font-extrabold text-[#1F2937]">Panduan Checklist Screening</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CHECKLIST_ITEMS.map((item) => (
                <div key={item.key} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs">
                  <div className="font-bold text-[#1F2937]">{item.label}</div>
                  <div className="text-[11px] text-[#6B7280]">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Full Screening Audit Log */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-3 shadow-sm">
            <h4 className="text-sm font-extrabold text-[#1F2937] flex items-center gap-2">
              <History className="w-4 h-4 text-[#059669]" />
              <span>Audit Log Grading &amp; Screening ({auditLogs.length})</span>
            </h4>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#6B7280]">Belum ada catatan audit log screening.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-[10px] font-bold">
                          {log.actionLabel || log.action}
                        </span>
                        <span className="font-bold text-[#1F2937]">{log.actorName}</span>
                        {log.eventTitle && (
                          <span className="text-[11px] text-[#059669] font-semibold">· {log.eventTitle}</span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-[#6B7280]">
                        {log.timestampWib || formatWib(log.createdAt)}
                      </span>
                    </div>
                    <p className="text-[#4B5563] text-[11px]">{log.details}</p>
                    {log.previousStatus && log.newStatus && (
                      <div className="text-[11px] text-[#6B7280]">
                        Status: <strong>{log.previousStatus}</strong> →{' '}
                        <strong className="text-[#059669]">{log.newStatus}</strong>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* INSPECTION & DECISION MODAL */}
      {inspectRecord && (
        <div
          className="fixed inset-0 z-70 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setInspectRecord(null)}
        >
          <div
            className="w-full max-w-4xl bg-[#FFFFFF] text-[#1F2937] border border-[#E5E7EB] rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-[#FFFFFF] border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#059669] block">
                  Pemeriksaan &amp; Keputusan Screening
                </span>
                <h4 className="text-base font-extrabold text-[#1F2937] truncate">
                  {inspectRecord.entryCode ? `[${inspectRecord.entryCode}] ` : ''}
                  {inspectRecord.geckoName} · {inspectRecord.morph}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-[#E5E7EB] text-[#4B5563] cursor-pointer"
                aria-label="Tutup detail screening"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#F8FAFC]">
              {/* Separated 3 Status Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] space-y-1">
                  <span className="text-[10px] font-bold uppercase text-[#6B7280] block">
                    1. Pembayaran (Administrasi)
                  </span>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                      PAYMENT_STATUS_META[inspectRecord.paymentStatus]?.badgeClass || ''
                    }`}
                  >
                    {PAYMENT_STATUS_META[inspectRecord.paymentStatus]?.label || inspectRecord.paymentStatus}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#FFFFFF] border border-[#A7F3D0] space-y-1">
                  <span className="text-[10px] font-bold uppercase text-[#059669] block">
                    2. Screening (Grading)
                  </span>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                      SCREENING_STATUS_META[inspectRecord.screeningStatus]?.badgeClass || ''
                    }`}
                  >
                    {SCREENING_STATUS_META[inspectRecord.screeningStatus]?.label || inspectRecord.screeningStatus}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] space-y-1">
                  <span className="text-[10px] font-bold uppercase text-[#6B7280] block">
                    3. Penjurian (Juri · Baca Saja)
                  </span>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                      JUDGING_STATUS_META[inspectRecord.judgingStatus]?.badgeClass || ''
                    }`}
                  >
                    {inspectRecord.judgingLabel}
                  </span>
                </div>
              </div>

              {/* Detail Hewan & Peserta */}
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Kode Peserta / Farm</span>
                  <strong className="text-[#1F2937] font-mono">
                    {inspectRecord.registrationNumber || inspectRecord.participantUserId}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Nama Peserta / Farm</span>
                  <strong className="text-[#1F2937]">
                    {inspectRecord.farmName || inspectRecord.participantName}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Nama Hewan</span>
                  <strong className="text-[#1F2937]">{inspectRecord.geckoName}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Spesies &amp; Morph</span>
                  <strong className="text-[#1F2937]">
                    {inspectRecord.species} · {inspectRecord.morph}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Jenis Kelamin</span>
                  <strong className="text-[#1F2937]">{inspectRecord.sex}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Berat</span>
                  <strong className="text-[#1F2937]">{inspectRecord.weight || '-'}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Kelas Kontes</span>
                  <strong className="text-[#059669]">{inspectRecord.eventClass}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Tanggal Daftar</span>
                  <strong className="text-[#1F2937]">{formatWib(inspectRecord.registeredAt)}</strong>
                </div>
                {inspectRecord.participantNote && (
                  <div className="col-span-2 sm:col-span-4 pt-2 border-t border-[#E5E7EB]">
                    <span className="text-[10px] font-bold text-[#6B7280] block">Catatan Peserta</span>
                    <p className="text-[#1F2937] mt-0.5">{inspectRecord.participantNote}</p>
                  </div>
                )}
              </div>

              {/* 3 Required Photos */}
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h5 className="text-xs font-extrabold text-[#1F2937] flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-[#059669]" />
                    <span>3 Foto Wajib Screening ({countPhotoAngles(inspectRecord)}/3 lengkap)</span>
                  </h5>
                  {inspectRecord.ticketCode && (
                    <span className="text-[11px] font-mono font-bold text-[#059669]">
                      E-Ticket: {inspectRecord.ticketCode}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        angle: 'top' as const,
                        label: 'Tampak Atas',
                        url: inspectRecord.photoTopUrl || inspectRecord.photoUrl
                      },
                      {
                        angle: 'side' as const,
                        label: 'Tampak Samping',
                        url: inspectRecord.photoSideUrl
                      },
                      {
                        angle: 'front' as const,
                        label: 'Tampak Depan',
                        url: inspectRecord.photoFrontUrl
                      }
                    ]
                  ).map((slot) => {
                    const valid = isSafeImageUrl(slot.url);
                    return (
                      <div
                        key={slot.angle}
                        className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] overflow-hidden flex flex-col"
                      >
                        <div className="px-2.5 py-1.5 border-b border-[#E5E7EB] flex items-center justify-between text-[11px] font-bold">
                          <span className="text-[#1F2937]">{slot.label}</span>
                          <span className={valid ? 'text-[#059669]' : 'text-[#D97706]'}>
                            {valid ? 'Tersedia' : 'Belum ada'}
                          </span>
                        </div>
                        <div className="aspect-square bg-[#E5E7EB]/60 flex items-center justify-center relative overflow-hidden">
                          {valid ? (
                            <img
                              src={slot.url}
                              alt={`${inspectRecord.geckoName} ${slot.label}`}
                              onClick={() => {
                                setZoomScale(1);
                                setZoomPhoto({
                                  url: slot.url!,
                                  label: `${inspectRecord.geckoName} — ${slot.label}`,
                                  angle: slot.angle,
                                  record: inspectRecord
                                });
                              }}
                              className="w-full h-full object-cover cursor-zoom-in hover:scale-[1.03] transition-transform"
                            />
                          ) : (
                            <div className="text-center text-[11px] text-[#6B7280] p-3">
                              <Camera className="w-6 h-6 text-[#9CA3AF] mx-auto mb-1" />
                              Foto belum diunggah
                            </div>
                          )}
                        </div>
                        {valid && (
                          <div className="p-2 flex items-center gap-1.5 border-t border-[#E5E7EB] bg-[#FFFFFF]">
                            <button
                              type="button"
                              onClick={() => {
                                setZoomScale(1);
                                setZoomPhoto({
                                  url: slot.url!,
                                  label: `${inspectRecord.geckoName} — ${slot.label}`,
                                  angle: slot.angle,
                                  record: inspectRecord
                                });
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] text-[11px] font-bold cursor-pointer"
                            >
                              <ZoomIn className="w-3 h-3" />
                              <span>Perbesar</span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingAngle === slot.angle}
                              onClick={() => handleDownloadAnglePhoto(inspectRecord, slot.angle)}
                              className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#FFFFFF] hover:bg-[#F3F4F6] text-[#374151] border border-[#D1D5DB] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3 h-3" />
                              <span>{downloadingAngle === slot.angle ? '...' : 'Unduh'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Form Keputusan Screening */}
              <form
                onSubmit={handleSaveDecision}
                className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-4"
              >
                <h5 className="text-xs font-extrabold text-[#1F2937]">Checklist &amp; Keputusan Screening</h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CHECKLIST_ITEMS.map((item) => {
                    const checked = Boolean(decisionChecklist[item.key]);
                    return (
                      <label
                        key={item.key}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                            : 'bg-[#F8FAFC] border-[#E5E7EB] text-[#374151]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setDecisionChecklist((prev) => ({
                              ...prev,
                              [item.key]: e.target.checked
                            }))
                          }
                          className="mt-0.5 accent-[#059669] cursor-pointer"
                        />
                        <div className="text-xs">
                          <div className="font-bold">{item.label}</div>
                          <div className="text-[10px] opacity-80">{item.desc}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#1F2937]">Pilih Status Screening *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      ['pending_screening', 'passed', 'needs_revision', 'failed'] as ScreeningStatus[]
                    ).map((st) => {
                      const active = decisionStatus === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setDecisionStatus(st)}
                          className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#059669] text-[#FFFFFF] border-[#059669] shadow-sm'
                              : 'bg-[#F8FAFC] text-[#374151] border-[#E5E7EB] hover:border-[#A7F3D0]'
                          }`}
                        >
                          {SCREENING_STATUS_META[st].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {decisionStatus === 'needs_revision' && (
                  <div>
                    <label className="block text-xs font-bold text-[#1F2937] mb-1">
                      Batas Waktu Unggah Ulang (Opsional)
                    </label>
                    <input
                      type="datetime-local"
                      value={decisionDeadline}
                      onChange={(e) => setDecisionDeadline(e.target.value)}
                      className="w-full sm:w-auto px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#1F2937] focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#1F2937] mb-1">
                    Catatan Panitia{' '}
                    {(decisionStatus === 'needs_revision' || decisionStatus === 'failed') && (
                      <span className="text-[#DC2626]">*Wajib</span>
                    )}
                  </label>
                  <textarea
                    rows={3}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Tuliskan hasil pemeriksaan foto, kesesuaian kelas, atau alasan perbaikan/penolakan..."
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#1F2937] placeholder-[#9CA3AF] focus:outline-none focus:border-[#059669]"
                  />
                </div>

                {decisionError && (
                  <div className="p-2.5 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>{decisionError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setInspectRecord(null)}
                    className="px-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#D1D5DB] text-[#374151] text-xs font-bold cursor-pointer hover:bg-[#F3F4F6]"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingDecision}
                    className="px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingDecision ? 'Menyimpan...' : 'Simpan Keputusan Screening'}
                  </button>
                </div>
              </form>

              {/* Immutable Screening History Timeline */}
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5">
                <h5 className="text-xs font-extrabold text-[#1F2937] flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#059669]" />
                  <span>Riwayat Screening ({inspectRecord.screeningHistory?.length || 0})</span>
                </h5>
                {!inspectRecord.screeningHistory || inspectRecord.screeningHistory.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">Belum ada riwayat perubahan screening.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {inspectRecord.screeningHistory.map((h) => (
                      <div
                        key={h.id}
                        className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[11px] space-y-0.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#1F2937]">
                            {h.actorName}{' '}
                            <span className="text-[#059669] font-semibold">
                              ({h.actorRole === 'participant' ? 'Peserta' : h.actorRole === 'admin' ? 'Admin' : 'Panitia'})
                            </span>
                          </span>
                          <span className="text-[10px] font-mono text-[#6B7280]">
                            {h.timestampWib || formatWib(h.createdAt)}
                          </span>
                        </div>
                        {h.newStatus && (
                          <div className="text-[#4B5563]">
                            {h.previousStatus ? (
                              <>
                                <span>{SCREENING_STATUS_META[h.previousStatus]?.label || h.previousStatus}</span> →{' '}
                              </>
                            ) : null}
                            <strong className="text-[#059669]">
                              {SCREENING_STATUS_META[h.newStatus]?.label || h.newStatus}
                            </strong>
                          </div>
                        )}
                        {h.note && <p className="text-[#4B5563]">{h.note}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ZOOM LIGHTBOX */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-80 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-3 sm:p-5"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2 mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-bold text-[#FFFFFF] truncate">
              {zoomPhoto.label} · {Math.round(zoomScale * 100)}%
            </div>
            <div className="flex items-center gap-1.5 bg-[#FFFFFF] rounded-xl p-1 border border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
                className="p-2 rounded-lg hover:bg-[#F3F4F6] text-[#1F2937] cursor-pointer"
                aria-label="Perkecil"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(1)}
                className="p-2 rounded-lg hover:bg-[#F3F4F6] text-[#1F2937] cursor-pointer"
                aria-label="Reset zoom"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.min(3.5, Number((s + 0.25).toFixed(2))))}
                className="p-2 rounded-lg hover:bg-[#F3F4F6] text-[#1F2937] cursor-pointer"
                aria-label="Perbesar"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDownloadAnglePhoto(zoomPhoto.record, zoomPhoto.angle)}
                className="p-2 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] cursor-pointer"
                aria-label="Unduh foto"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="p-2 rounded-lg bg-[#FEE2E2] hover:bg-[#FECACA] text-[#DC2626] cursor-pointer"
                aria-label="Tutup zoom"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className="w-full max-w-4xl max-h-[80vh] overflow-auto rounded-2xl bg-[#111827] border border-[#374151] flex items-center justify-center p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomPhoto.url}
              alt={zoomPhoto.label}
              style={{ transform: `scale(${zoomScale})`, transformOrigin: 'center center' }}
              className="max-w-full max-h-[76vh] object-contain transition-transform duration-150"
            />
          </div>
        </div>
      )}
    </div>
  );
};
