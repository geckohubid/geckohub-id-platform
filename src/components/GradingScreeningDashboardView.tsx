import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileText,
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
  AlertTriangle
} from 'lucide-react';
import {
  CommitteeAccount,
  CommitteeAuditLog,
  EventPaymentStatus,
  ScreeningPhotoHistoryEntry,
  ScreeningStatus
} from '../types/forum';

interface GradingScreeningDashboardViewProps {
  role: 'admin' | 'panitia';
  adminToken?: string;
  committeeToken?: string;
  onAuthError?: (msg: string) => void;
}

interface ScreeningEventOption {
  id: string;
  title: string;
  eventDate?: string;
  eventLocation?: string;
  eventClasses: string[];
}

interface ScreeningEntryItem {
  postId: string;
  eventTitle: string;
  eventDate?: string;
  eventClasses: string[];
  participantUserId: string;
  participantName: string;
  farmName?: string;
  phone?: string;
  city?: string;
  registrationNumber?: string;
  ticketCode?: string;
  registeredAt: string;
  paymentStatus: EventPaymentStatus;
  checkInStatus?: string;
  geckoId: string;
  entryCode?: string;
  geckoName: string;
  species: string;
  morph: string;
  sex: string;
  weight?: string;
  age?: string;
  eventClass: string;
  photoUrl?: string;
  topPhotoUrl?: string;
  sidePhotoUrl?: string;
  frontPhotoUrl?: string;
  notes?: string;
  screeningStatus: ScreeningStatus;
  screeningNote?: string;
  screeningUpdatedAt?: string;
  screeningUpdatedBy?: string;
  screeningUpdatedById?: string;
  screeningDeadline?: string;
  screeningPhotoHistory: ScreeningPhotoHistoryEntry[];
  judgingStatus: string;
}

interface ScreeningSummary {
  total: number;
  pending: number;
  passed: number;
  needsFix: number;
  failed: number;
}

type DashboardMenu = 'dashboard' | 'screening' | 'participants' | 'recap' | 'settings';

function formatDateTimeId(iso?: string): string {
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

function getPaymentBadge(status: EventPaymentStatus): { label: string; cls: string } {
  if (status === 'paid') {
    return { label: 'Pembayaran Valid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  if (status === 'pending_verification') {
    return { label: 'Menunggu Verifikasi', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  if (status === 'rejected') {
    return { label: 'Pembayaran Ditolak', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
  }
  return { label: 'Belum Dibayar', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
}

function getScreeningBadge(status: ScreeningStatus): { label: string; cls: string } {
  if (status === 'passed_screening') {
    return { label: 'Lolos Screening', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  }
  if (status === 'needs_photo_fix') {
    return { label: 'Perlu Perbaikan Foto', cls: 'bg-amber-100 text-amber-800 border-amber-300' };
  }
  if (status === 'failed_screening') {
    return { label: 'Tidak Lolos Screening', cls: 'bg-rose-100 text-rose-800 border-rose-300' };
  }
  return { label: 'Menunggu Screening', cls: 'bg-slate-100 text-slate-700 border-slate-300' };
}

function getJudgingBadge(status: string): { label: string; cls: string } {
  if (status === 'Hasil Disahkan') {
    return { label: 'Hasil Disahkan', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  if (status === 'Menunggu Validasi Hasil') {
    return { label: 'Menunggu Validasi Hasil', cls: 'bg-teal-50 text-teal-700 border-teal-200' };
  }
  if (status === 'Sedang Dinilai') {
    return { label: 'Sedang Dinilai', cls: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  return { label: 'Menunggu Penilaian', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
}

export const GradingScreeningDashboardView: React.FC<GradingScreeningDashboardViewProps> = ({
  role,
  adminToken,
  committeeToken,
  onAuthError
}) => {
  const [activeMenu, setActiveMenu] = useState<DashboardMenu>('dashboard');
  const [account, setAccount] = useState<CommitteeAccount | null>(null);
  const [events, setEvents] = useState<ScreeningEventOption[]>([]);
  const [entries, setEntries] = useState<ScreeningEntryItem[]>([]);
  const [summary, setSummary] = useState<ScreeningSummary>({
    total: 0,
    pending: 0,
    passed: 0,
    needsFix: 0,
    failed: 0
  });
  const [auditLogs, setAuditLogs] = useState<CommitteeAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Filters
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Detail & Decision Modal
  const [selectedEntry, setSelectedEntry] = useState<ScreeningEntryItem | null>(null);
  const [decisionStatus, setDecisionStatus] = useState<ScreeningStatus>('passed_screening');
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionDeadline, setDecisionDeadline] = useState('');
  const [isSavingDecision, setIsSavingDecision] = useState(false);

  // Photo Lightbox & Zoom
  const [lightboxPhoto, setLightboxPhoto] = useState<{ label: string; url: string } | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1);

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (role === 'admin' && adminToken) h['x-admin-token'] = adminToken;
    if (role === 'panitia' && committeeToken) h['x-committee-token'] = committeeToken;
    return h;
  }, [role, adminToken, committeeToken]);

  const fetchDashboard = useCallback(async () => {
    if (role === 'admin' && !adminToken) return;
    if (role === 'panitia' && !committeeToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/screening/dashboard', { headers: authHeaders });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.error || 'Gagal memuat Dashboard Panitia Grading & Screening.';
        if (res.status === 401 || res.status === 403) {
          onAuthError?.(msg);
        }
        throw new Error(msg);
      }
      setAccount(data.account || null);
      setEvents(data.events || []);
      setEntries(data.entries || []);
      setSummary(
        data.summary || { total: 0, pending: 0, passed: 0, needsFix: 0, failed: 0 }
      );
      setAuditLogs(data.auditLogs || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memuat data screening.');
    } finally {
      setIsLoading(false);
    }
  }, [role, adminToken, committeeToken, authHeaders, onAuthError]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      if (selectedEventId === 'all' || e.postId === selectedEventId) {
        if (e.eventClass) set.add(e.eventClass);
      }
    });
    return Array.from(set).sort();
  }, [entries, selectedEventId]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedEventId !== 'all' && e.postId !== selectedEventId) return false;
      if (classFilter !== 'all' && e.eventClass !== classFilter) return false;
      if (statusFilter !== 'all' && e.screeningStatus !== statusFilter) return false;
      if (q) {
        const hay = [
          e.participantUserId,
          e.registrationNumber,
          e.ticketCode,
          e.entryCode,
          e.farmName,
          e.participantName,
          e.geckoName,
          e.morph,
          e.eventClass
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedEventId, classFilter, statusFilter, searchTerm]);

  const openEntryDetail = (entry: ScreeningEntryItem) => {
    setSelectedEntry(entry);
    setDecisionStatus(entry.screeningStatus || 'pending_screening');
    setDecisionNote(entry.screeningNote || '');
    setDecisionDeadline(entry.screeningDeadline || '');
    setErrorMsg(null);
    setFeedbackMsg(null);
  };

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;
    if (
      (decisionStatus === 'needs_photo_fix' || decisionStatus === 'failed_screening') &&
      !decisionNote.trim()
    ) {
      setErrorMsg('Catatan Panitia wajib diisi untuk status Perlu Perbaikan Foto atau Tidak Lolos.');
      return;
    }

    setIsSavingDecision(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(
        `/api/screening/events/${encodeURIComponent(selectedEntry.postId)}/geckos/${encodeURIComponent(selectedEntry.geckoId)}/decision`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders
          },
          body: JSON.stringify({
            status: decisionStatus,
            screeningNote: decisionNote.trim(),
            screeningDeadline: decisionDeadline.trim() || undefined
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menyimpan keputusan screening.');
      }

      setFeedbackMsg(
        data.ticketIssuedNow
          ? `Keputusan screening "${selectedEntry.geckoName}" disimpan & E-Ticket peserta resmi diterbitkan!`
          : `Keputusan screening "${selectedEntry.geckoName}" berhasil disimpan.`
      );
      setSelectedEntry(null);
      await fetchDashboard();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan keputusan screening.');
    } finally {
      setIsSavingDecision(false);
    }
  };

  const handleDownloadPhoto = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const countMissingPhotos = (e: ScreeningEntryItem): number => {
    let missing = 0;
    if (!e.topPhotoUrl) missing += 1;
    if (!e.sidePhotoUrl) missing += 1;
    if (!e.frontPhotoUrl) missing += 1;
    return missing;
  };

  const menuItems: Array<{ id: DashboardMenu; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'screening', label: 'Grading & Screening', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'participants', label: 'Data Peserta', icon: <Users className="w-4 h-4" /> },
    { id: 'recap', label: 'Rekap Kontes', icon: <FileText className="w-4 h-4" /> },
    { id: 'settings', label: 'Pengaturan', icon: <Settings className="w-4 h-4" /> }
  ];

  return (
    <div className="bg-white text-slate-900 rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-700 to-emerald-600 text-white px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-100" />
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
              Dashboard Panitia Grading &amp; Screening
            </h2>
          </div>
          <p className="text-xs text-emerald-100 mt-0.5">
            GeckoHub.Id · Pemeriksaan Kelengkapan Foto &amp; Administrasi Awal Hewan Kontes
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {account && (
            <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-semibold">
              {account.name} (@{account.username})
            </span>
          )}
          <button
            type="button"
            onClick={fetchDashboard}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Navigation Tabs (Mobile-first scrollable + Desktop row) */}
      <div className="bg-emerald-50/70 border-b border-emerald-200 px-3 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto">
        {menuItems.map((item) => {
          const active = activeMenu === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveMenu(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-emerald-900 hover:bg-emerald-100/80'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="p-4 sm:p-6 space-y-5 bg-white">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {feedbackMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{feedbackMsg}</span>
            <button type="button" onClick={() => setFeedbackMsg(null)} className="text-emerald-600 hover:text-emerald-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-2xl bg-white border border-emerald-200 shadow-xs">
            <div className="text-[11px] font-semibold text-slate-500">Total Hewan Terdaftar</div>
            <div className="text-2xl font-black text-slate-900 mt-1">{summary.total}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-500" /> Menunggu Screening
            </div>
            <div className="text-2xl font-black text-slate-800 mt-1">{summary.pending}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Lolos Screening
            </div>
            <div className="text-2xl font-black text-emerald-700 mt-1">{summary.passed}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="text-[11px] font-semibold text-amber-700 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Perlu Perbaikan
            </div>
            <div className="text-2xl font-black text-amber-700 mt-1">{summary.needsFix}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 col-span-2 sm:col-span-1">
            <div className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5 text-rose-600" /> Tidak Lolos
            </div>
            <div className="text-2xl font-black text-rose-700 mt-1">{summary.failed}</div>
          </div>
        </div>

        {/* MENU 1: DASHBOARD */}
        {activeMenu === 'dashboard' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-emerald-900">
                  Pemisahan Kewenangan Screening &amp; Penjurian
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Panitia Grading &amp; Screening memeriksa kelengkapan foto (Tampak Atas, Samping, Depan), kesesuaian identitas, kelas, berat, dan jenis kelamin. E-Ticket terbit setelah pembayaran valid &amp; screening dinyatakan lolos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveMenu('screening')}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Mulai Screening ({summary.pending + summary.needsFix} Antrean)
              </button>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                <History className="w-4 h-4 text-emerald-600" />
                Aktivitas Screening Terbaru
              </h3>
              {auditLogs.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 text-xs text-slate-500 text-center">
                  Belum ada aktivitas screening yang tercatat.
                </div>
              ) : (
                <div className="space-y-2">
                  {auditLogs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">{log.actorName}</span>{' '}
                        <span className="text-slate-600">{log.details}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 whitespace-nowrap">
                        {log.timestampWib || formatDateTimeId(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MENU 2: GRADING & SCREENING */}
        {activeMenu === 'screening' && (
          <div className="space-y-4">
            {/* Search & Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari ID peserta, kode farm, nama hewan..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <select
                value={selectedEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setClassFilter('all');
                }}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              >
                <option value="all">Semua Event ({events.length})</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              >
                <option value="all">Semua Kelas Kontes</option>
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5">
                <Filter className="w-4 h-4 text-emerald-600 shrink-0" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                >
                  <option value="all">Semua Status Screening</option>
                  <option value="pending_screening">Menunggu Screening</option>
                  <option value="passed_screening">Lolos Screening</option>
                  <option value="needs_photo_fix">Perlu Perbaikan Foto</option>
                  <option value="failed_screening">Tidak Lolos Screening</option>
                </select>
              </div>
            </div>

            {/* Animal List */}
            {filteredEntries.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                Tidak ada data hewan yang sesuai dengan filter pencarian.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredEntries.map((item) => {
                  const payBadge = getPaymentBadge(item.paymentStatus);
                  const scrBadge = getScreeningBadge(item.screeningStatus);
                  const judgBadge = getJudgingBadge(item.judgingStatus);
                  const missingPhotos = countMissingPhotos(item);

                  return (
                    <div
                      key={`${item.postId}-${item.participantUserId}-${item.geckoId}`}
                      className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs hover:border-emerald-400 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-20 h-20 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {item.topPhotoUrl ? (
                            <img
                              src={item.topPhotoUrl}
                              alt={item.geckoName}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Camera className="w-6 h-6 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-sm font-extrabold text-slate-900 truncate">
                              {item.geckoName}
                            </span>
                            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {item.entryCode || item.ticketCode || item.registrationNumber || item.participantUserId}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">
                              {item.farmName || item.participantName}
                            </span>{' '}
                            · {item.eventClass}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.sex} · {item.weight ? `${item.weight}` : 'Berat -'} · Daftar:{' '}
                            {formatDateTimeId(item.registeredAt)}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap pt-1">
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${payBadge.cls}`}>
                              {payBadge.label}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${scrBadge.cls}`}>
                              {scrBadge.label}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${judgBadge.cls}`}>
                              {judgBadge.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span
                          className={`text-[11px] font-semibold ${
                            missingPhotos === 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {missingPhotos === 0
                            ? '3/3 Foto Screening Lengkap'
                            : `${3 - missingPhotos}/3 Foto (${missingPhotos} belum diunggah)`}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEntryDetail(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Periksa &amp; Screening
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MENU 3: DATA PESERTA */}
        {activeMenu === 'participants' && (
          <div className="overflow-x-auto rounded-2xl border border-emerald-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-emerald-50 text-emerald-900 border-b border-emerald-200">
                  <th className="p-3 font-bold">Kode / ID</th>
                  <th className="p-3 font-bold">Peserta / Farm</th>
                  <th className="p-3 font-bold">Hewan &amp; Kelas</th>
                  <th className="p-3 font-bold">Pembayaran</th>
                  <th className="p-3 font-bold">Screening</th>
                  <th className="p-3 font-bold">Penjurian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.map((item) => {
                  const payBadge = getPaymentBadge(item.paymentStatus);
                  const scrBadge = getScreeningBadge(item.screeningStatus);
                  const judgBadge = getJudgingBadge(item.judgingStatus);
                  return (
                    <tr key={`tbl-${item.postId}-${item.geckoId}`} className="hover:bg-emerald-50/30">
                      <td className="p-3 font-mono font-bold text-slate-700">
                        {item.entryCode || item.ticketCode || item.registrationNumber || item.participantUserId}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{item.participantName}</div>
                        <div className="text-[11px] text-slate-500">{item.farmName || '-'}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-emerald-800">{item.geckoName}</div>
                        <div className="text-[11px] text-slate-500">
                          {item.eventClass} · {item.sex} · {item.weight || '-'}
                        </div>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${payBadge.cls}`}>
                          {payBadge.label}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${scrBadge.cls}`}>
                          {scrBadge.label}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${judgBadge.cls}`}>
                          {judgBadge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* MENU 4: REKAP KONTES & RIWAYAT AUDIT SCREENING */}
        {activeMenu === 'recap' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {events.map((ev) => {
                const evEntries = entries.filter((e) => e.postId === ev.id);
                const evPassed = evEntries.filter((e) => e.screeningStatus === 'passed_screening').length;
                const evFix = evEntries.filter((e) => e.screeningStatus === 'needs_photo_fix').length;
                const evFailed = evEntries.filter((e) => e.screeningStatus === 'failed_screening').length;
                const evPending = evEntries.length - evPassed - evFix - evFailed;
                return (
                  <div key={ev.id} className="p-4 rounded-2xl border border-emerald-200 bg-white space-y-2">
                    <div className="font-bold text-sm text-slate-900">{ev.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {ev.eventDate || '-'} · {ev.eventLocation || '-'}
                    </div>
                    <div className="grid grid-cols-4 gap-2 pt-2 text-center">
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[10px] text-slate-500">Menunggu</div>
                        <div className="font-black text-slate-800">{evPending}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                        <div className="text-[10px] text-emerald-700">Lolos</div>
                        <div className="font-black text-emerald-700">{evPassed}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
                        <div className="text-[10px] text-amber-700">Perbaikan</div>
                        <div className="font-black text-amber-700">{evFix}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-rose-50 border border-rose-200">
                        <div className="text-[10px] text-rose-700">Tidak Lolos</div>
                        <div className="font-black text-rose-700">{evFailed}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2">
                Riwayat &amp; Audit Log Screening
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-emerald-800">
                        {log.actorName} ({log.actorRole})
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {log.timestampWib || formatDateTimeId(log.createdAt)}
                      </span>
                    </div>
                    <div className="text-slate-700">{log.details}</div>
                    {(log.previousStatus || log.newStatus) && (
                      <div className="text-[11px] text-slate-500">
                        Status: {log.previousStatus || '-'} &rarr; {log.newStatus || '-'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MENU 5: PENGATURAN */}
        {activeMenu === 'settings' && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-emerald-900">Informasi Akun &amp; Kewenangan Screening</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <div className="text-slate-500">Role Aktif</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {role === 'admin' ? 'Admin Utama (Akses Penuh)' : account?.roleTitle || 'Grading & Screening'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <div className="text-slate-500">Izin Validasi Screening Hewan</div>
                <div className="font-bold text-emerald-700 mt-0.5">
                  Aktif (Terverifikasi Backend)
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white border border-slate-200 text-slate-600 space-y-1">
              <div className="font-bold text-slate-800">Batasan Hak Akses:</div>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Panitia Grading &amp; Screening tidak dapat mengubah status pembayaran atau verifikasi transfer.</li>
                <li>Panitia Grading &amp; Screening tidak dapat mengubah skor atau hasil penjurian Juri.</li>
                <li>Foto unggahan asli peserta tersimpan permanen dan riwayat unggah ulang tercatat di Audit Log.</li>
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* DETAIL & DECISION MODAL */}
      {selectedEntry && (
        <div className="fixed inset-0 z-[120] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 w-full max-w-3xl rounded-2xl border border-emerald-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="bg-emerald-700 text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold">
                  Detail Screening: {selectedEntry.geckoName}
                </h3>
                <p className="text-[11px] text-emerald-100">
                  {selectedEntry.eventTitle} · {selectedEntry.farmName || selectedEntry.participantName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {/* 3 Separate Statuses */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase">
                    1. Status Pembayaran (Admin)
                  </div>
                  <div className="mt-1">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-bold ${
                        getPaymentBadge(selectedEntry.paymentStatus).cls
                      }`}
                    >
                      {getPaymentBadge(selectedEntry.paymentStatus).label}
                    </span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50">
                  <div className="text-[10px] font-semibold text-emerald-700 uppercase">
                    2. Status Screening (Grading)
                  </div>
                  <div className="mt-1">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-bold ${
                        getScreeningBadge(selectedEntry.screeningStatus).cls
                      }`}
                    >
                      {getScreeningBadge(selectedEntry.screeningStatus).label}
                    </span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase">
                    3. Status Penjurian (Juri)
                  </div>
                  <div className="mt-1">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-bold ${
                        getJudgingBadge(selectedEntry.judgingStatus).cls
                      }`}
                    >
                      {getJudgingBadge(selectedEntry.judgingStatus).label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Detail Info */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500 block text-[10px]">Kode Peserta / Farm</span>
                  <span className="font-mono font-bold text-slate-900">
                    {selectedEntry.entryCode ||
                      selectedEntry.ticketCode ||
                      selectedEntry.registrationNumber ||
                      selectedEntry.participantUserId}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Nama Peserta / Farm</span>
                  <span className="font-bold text-slate-900">
                    {selectedEntry.participantName}
                    {selectedEntry.farmName ? ` (${selectedEntry.farmName})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Kelas Kontes</span>
                  <span className="font-bold text-emerald-700">{selectedEntry.eventClass}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Kelamin &amp; Berat</span>
                  <span className="font-bold text-slate-900">
                    {selectedEntry.sex} · {selectedEntry.weight || '-'}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 block text-[10px]">Morph / Spesies</span>
                  <span className="font-semibold text-slate-800">
                    {selectedEntry.morph} · {selectedEntry.species}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 block text-[10px]">Waktu Pendaftaran</span>
                  <span className="font-semibold text-slate-800">
                    {formatDateTimeId(selectedEntry.registeredAt)}
                  </span>
                </div>
                {selectedEntry.notes && (
                  <div className="col-span-2 sm:col-span-4 pt-1 border-t border-slate-200">
                    <span className="text-slate-500 block text-[10px]">Catatan Peserta</span>
                    <span className="text-slate-800">{selectedEntry.notes}</span>
                  </div>
                )}
              </div>

              {/* 3 Mandatory Photos */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-800">
                    Foto Wajib Screening Hewan (Asli Unggahan Peserta)
                  </h4>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {3 - countMissingPhotos(selectedEntry)}/3 Foto Tersedia
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'top', label: '1. Tampak Atas', url: selectedEntry.topPhotoUrl },
                    { key: 'side', label: '2. Tampak Samping', url: selectedEntry.sidePhotoUrl },
                    { key: 'front', label: '3. Tampak Depan', url: selectedEntry.frontPhotoUrl }
                  ].map((photo) => (
                    <div
                      key={photo.key}
                      className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex flex-col"
                    >
                      <div className="px-2.5 py-1.5 bg-white border-b border-slate-200 text-[11px] font-bold text-slate-700">
                        {photo.label}
                      </div>
                      <div className="h-36 bg-slate-100 flex items-center justify-center relative">
                        {photo.url ? (
                          <img
                            src={photo.url}
                            alt={photo.label}
                            className="w-full h-full object-cover cursor-pointer"
                            onClick={() => {
                              setZoomScale(1);
                              setLightboxPhoto({ label: photo.label, url: photo.url! });
                            }}
                          />
                        ) : (
                          <span className="text-[11px] text-amber-700 font-semibold px-2 text-center">
                            Belum diunggah
                          </span>
                        )}
                      </div>
                      {photo.url && (
                        <div className="p-1.5 flex items-center justify-between gap-1 bg-white border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => {
                              setZoomScale(1);
                              setLightboxPhoto({ label: photo.label, url: photo.url! });
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold cursor-pointer"
                          >
                            <ZoomIn className="w-3.5 h-3.5" /> Perbesar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadPhoto(
                                photo.url!,
                                `${selectedEntry.geckoName}-${photo.key}.jpg`
                              )
                            }
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Photo Reupload History */}
              {selectedEntry.screeningPhotoHistory.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                  <div className="font-bold text-amber-900">
                    Riwayat Unggahan Ulang Foto ({selectedEntry.screeningPhotoHistory.length})
                  </div>
                  {selectedEntry.screeningPhotoHistory.map((h, i) => (
                    <div key={i} className="text-[11px] text-amber-800">
                      • {formatDateTimeId(h.uploadedAt)} oleh {h.uploadedBy} — {h.note || 'Perbaikan foto'}
                    </div>
                  ))}
                </div>
              )}

              {/* Screening Decision Form */}
              <form onSubmit={handleSaveDecision} className="space-y-3 pt-2 border-t border-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Keputusan Status Screening *
                    </label>
                    <select
                      value={decisionStatus}
                      onChange={(e) => setDecisionStatus(e.target.value as ScreeningStatus)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-emerald-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                    >
                      <option value="pending_screening">Menunggu Screening</option>
                      <option value="passed_screening">Lolos Screening</option>
                      <option value="needs_photo_fix">Perlu Perbaikan Foto</option>
                      <option value="failed_screening">Tidak Lolos Screening</option>
                    </select>
                  </div>
                  {decisionStatus === 'needs_photo_fix' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Batas Waktu Perbaikan Foto (Opsional)
                      </label>
                      <input
                        type="text"
                        value={decisionDeadline}
                        onChange={(e) => setDecisionDeadline(e.target.value)}
                        placeholder="Contoh: 28 Des 2026, 18.00 WIB"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Catatan Panitia Screening{' '}
                    {(decisionStatus === 'needs_photo_fix' ||
                      decisionStatus === 'failed_screening') && <span className="text-rose-600">*</span>}
                  </label>
                  <textarea
                    rows={3}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Tulis hasil pemeriksaan kelengkapan foto, kesesuaian kelas/berat/kelamin, atau instruksi perbaikan foto..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEntry(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingDecision}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {isSavingDecision ? 'Menyimpan...' : 'Simpan Keputusan Screening'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* PHOTO LIGHTBOX & ZOOM MODAL */}
      {lightboxPhoto && (
        <div className="fixed inset-0 z-[130] bg-black/85 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-4xl flex items-center justify-between text-white mb-3">
            <span className="text-sm font-bold">{lightboxPhoto.label}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
                className="p-2 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono">{Math.round(zoomScale * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))))}
                className="p-2 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-2 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="w-full max-w-4xl max-h-[80vh] overflow-auto rounded-2xl bg-neutral-900 flex items-center justify-center p-2">
            <img
              src={lightboxPhoto.url}
              alt={lightboxPhoto.label}
              style={{ transform: `scale(${zoomScale})`, transformOrigin: 'center' }}
              className="max-h-[75vh] object-contain transition-transform duration-150"
            />
          </div>
        </div>
      )}
    </div>
  );
};
