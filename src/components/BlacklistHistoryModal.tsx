import React, { useState, useEffect, useCallback } from 'react';
import { UserAccount } from '../types/user';
import {
  AccountRestrictionStatus,
  AdminDecisionActionType,
  AdminDecisionLogRecord,
  BlacklistAppealRecord,
  BlacklistArchiveBackupMeta,
  BlacklistArchiveSummary,
  BlacklistSanctionRecord
} from '../types/blacklistHistory';
import {
  X,
  ShieldAlert,
  ShieldCheck,
  History,
  FileWarning,
  Clock,
  CheckCircle2,
  XCircle,
  Lock,
  Unlock,
  PlusCircle,
  Search,
  Download,
  UserCheck,
  UserX,
  AlertTriangle,
  Calendar,
  ExternalLink,
  SlidersHorizontal
} from 'lucide-react';

interface BlacklistHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminToken: string;
  initialUser: UserAccount | null; // null = buka arsip permanen lintas semua user
  users: UserAccount[];
  onUserUpdated?: (updatedUser: UserAccount, toastText?: string) => void;
  onArchiveUpdated?: () => void;
}

const ACTION_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Semua Jenis Tindakan' },
  { value: 'Pemberian Blacklist', label: 'Pemberian Blacklist' },
  { value: 'Perpanjangan Pembatasan', label: 'Perpanjangan Pembatasan' },
  { value: 'Persetujuan Banding', label: 'Persetujuan Banding' },
  { value: 'Penolakan Banding', label: 'Penolakan Banding' },
  { value: 'Pencabutan Blacklist', label: 'Pencabutan Blacklist' },
  { value: 'Perubahan Status Pembatasan', label: 'Perubahan Status Pembatasan' },
  { value: 'Catatan Koreksi Admin', label: 'Catatan Koreksi Admin' }
];

const RESTRICTION_STATUS_OPTIONS: AccountRestrictionStatus[] = [
  'DI-BLACKLIST',
  'PEMBATASAN DIPERPANJANG',
  'PEMBATASAN TERBATAS',
  'PANTAUAN KHUSUS',
  'AKTIF / NORMAL'
];

export const BlacklistHistoryModal: React.FC<BlacklistHistoryModalProps> = ({
  isOpen,
  onClose,
  adminToken,
  initialUser,
  users,
  onUserUpdated,
  onArchiveUpdated
}) => {
  const [focusedUser, setFocusedUser] = useState<UserAccount | null>(initialUser);
  const [sectionTab, setSectionTab] = useState<'all' | 'sanctions' | 'appeals' | 'decisions'>('all');
  const [globalTab, setGlobalTab] = useState<'appeals' | 'decisions' | 'sanctions'>('appeals');

  // Data state
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [sanctions, setSanctions] = useState<BlacklistSanctionRecord[]>([]);
  const [appeals, setAppeals] = useState<BlacklistAppealRecord[]>([]);
  const [decisions, setDecisions] = useState<AdminDecisionLogRecord[]>([]);
  const [summary, setSummary] = useState<BlacklistArchiveSummary | null>(null);
  const [backupMeta, setBackupMeta] = useState<BlacklistArchiveBackupMeta | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [actionTypeFilter, setActionTypeFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Action Dialogs (Pemberian Blacklist / Perpanjang / Ubah Status / Cabut Blacklist / Koreksi)
  const [actionDialog, setActionDialog] = useState<{
    actionType: AdminDecisionActionType;
    correctsDecisionId?: string;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionNote, setActionNote] = useState('');
  const [actionDurationLabel, setActionDurationLabel] = useState('30 Hari Tambahan');
  const [actionUntilDate, setActionUntilDate] = useState('');
  const [actionNewStatus, setActionNewStatus] = useState<AccountRestrictionStatus>('PEMBATASAN TERBATAS');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Appeal Decision Dialog (Setujui / Tolak Banding)
  const [appealDecisionModal, setAppealDecisionModal] = useState<{
    appeal: BlacklistAppealRecord;
    decision: 'Disetujui' | 'Ditolak';
  } | null>(null);
  const [appealDecisionReason, setAppealDecisionReason] = useState('');
  const [appealDecisionNote, setAppealDecisionNote] = useState('');
  const [isSubmittingAppealDecision, setIsSubmittingAppealDecision] = useState(false);

  // Evidence image lightbox
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  useEffect(() => {
    setFocusedUser(initialUser);
    setSectionTab('all');
    setErrorMsg(null);
    setFeedbackMsg(null);
  }, [initialUser, isOpen]);

  const fetchData = useCallback(async () => {
    if (!isOpen || !adminToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      if (focusedUser) {
        const res = await fetch(`/api/admin/blacklist-archive/user/${encodeURIComponent(focusedUser.id)}`, {
          headers: { 'x-admin-token': adminToken }
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setErrorMsg(data.error || 'Gagal memuat riwayat sanksi & banding.');
          return;
        }
        setSanctions(Array.isArray(data.sanctions) ? data.sanctions : []);
        setAppeals(Array.isArray(data.appeals) ? data.appeals : []);
        setDecisions(Array.isArray(data.decisions) ? data.decisions : []);
        if (data.user) {
          setFocusedUser(data.user);
        }
      } else {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (actionTypeFilter !== 'all') params.set('actionType', actionTypeFilter);
        if (dateFrom) params.set('dateFrom', dateFrom);
        if (dateTo) params.set('dateTo', dateTo);

        const res = await fetch(`/api/admin/blacklist-archive?${params.toString()}`, {
          headers: { 'x-admin-token': adminToken }
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setErrorMsg(data.error || 'Gagal memuat arsip permanen blacklist.');
          return;
        }
        setSanctions(Array.isArray(data.sanctions) ? data.sanctions : []);
        setAppeals(Array.isArray(data.appeals) ? data.appeals : []);
        setDecisions(Array.isArray(data.decisions) ? data.decisions : []);
        setSummary(data.summary || null);
        setBackupMeta(data.backupMeta || null);
      }
    } catch {
      setErrorMsg('Gagal terhubung ke server arsip permanen.');
    } finally {
      setLoading(false);
    }
  }, [isOpen, adminToken, focusedUser?.id, searchQuery, statusFilter, actionTypeFilter, dateFrom, dateTo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (!isOpen) return null;

  const openActionDialog = (actionType: AdminDecisionActionType, correctsDecisionId?: string) => {
    setActionDialog({ actionType, correctsDecisionId });
    setActionReason(
      actionType === 'Pencabutan Blacklist'
        ? 'Permohonan pemulihan disetujui / permasalahan transaksi telah diselesaikan.'
        : ''
    );
    setActionNote('');
    setActionDurationLabel('30 Hari Tambahan');
    setActionUntilDate('');
    setActionNewStatus('PEMBATASAN TERBATAS');
    setErrorMsg(null);
  };

  const handleSubmitAdminAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedUser || !actionDialog) return;
    if (actionReason.trim().length < 3) {
      setErrorMsg('Alasan keputusan Admin Utama wajib diisi (minimal 3 karakter).');
      return;
    }

    setIsSubmittingAction(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/blacklist-actions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          userId: focusedUser.id,
          actionType: actionDialog.actionType,
          reason: actionReason.trim(),
          note: actionNote.trim() || undefined,
          durationLabel:
            actionDialog.actionType === 'Perpanjangan Pembatasan' ? actionDurationLabel.trim() : undefined,
          untilDate:
            actionDialog.actionType === 'Perpanjangan Pembatasan' ||
            actionDialog.actionType === 'Pemberian Blacklist'
              ? actionUntilDate.trim() || undefined
              : undefined,
          newRestrictionStatus:
            actionDialog.actionType === 'Perubahan Status Pembatasan' ? actionNewStatus : undefined,
          correctsDecisionId: actionDialog.correctsDecisionId
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan tindakan administratif.');
        return;
      }

      setSanctions(Array.isArray(data.sanctions) ? data.sanctions : []);
      setAppeals(Array.isArray(data.appeals) ? data.appeals : []);
      setDecisions(Array.isArray(data.decisions) ? data.decisions : []);
      if (data.user) {
        setFocusedUser(data.user);
        onUserUpdated?.(
          data.user,
          `${actionDialog.actionType} untuk @${data.user.username || data.user.name} berhasil dicatat permanen.`
        );
      }
      onArchiveUpdated?.();
      setFeedbackMsg(`Tindakan "${actionDialog.actionType}" tersimpan permanen di arsip Admin Utama.`);
      setActionDialog(null);
    } catch {
      setErrorMsg('Gagal terhubung ke server saat mencatat keputusan.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleSubmitAppealDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealDecisionModal) return;
    if (appealDecisionReason.trim().length < 3) {
      setErrorMsg('Alasan keputusan banding wajib diisi.');
      return;
    }

    setIsSubmittingAppealDecision(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/blacklist-appeals/${encodeURIComponent(appealDecisionModal.appeal.id)}/decision`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({
            decision: appealDecisionModal.decision,
            reason: appealDecisionReason.trim(),
            note: appealDecisionNote.trim() || undefined
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memproses keputusan banding.');
        return;
      }

      if (focusedUser && data.user && data.user.id === focusedUser.id) {
        setSanctions(Array.isArray(data.sanctions) ? data.sanctions : []);
        setAppeals(Array.isArray(data.appeals) ? data.appeals : []);
        setDecisions(Array.isArray(data.decisions) ? data.decisions : []);
        setFocusedUser(data.user);
      } else {
        await fetchData();
      }

      if (data.user) {
        onUserUpdated?.(
          data.user,
          appealDecisionModal.decision === 'Disetujui'
            ? `Banding @${data.user.username || data.user.name} disetujui. Akun kini AKTIF / NORMAL.`
            : `Banding @${data.user.username || data.user.name} ditolak. Riwayat tercatat permanen.`
        );
      }
      onArchiveUpdated?.();
      setFeedbackMsg(
        appealDecisionModal.decision === 'Disetujui'
          ? 'Banding disetujui. Status akun dipulihkan menjadi AKTIF / NORMAL dan seluruh riwayat tetap tersimpan.'
          : 'Banding ditolak. Keputusan tersimpan permanen di arsip Admin Utama.'
      );
      setAppealDecisionModal(null);
      setAppealDecisionReason('');
      setAppealDecisionNote('');
    } catch {
      setErrorMsg('Gagal terhubung ke server saat memproses banding.');
    } finally {
      setIsSubmittingAppealDecision(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await fetch('/api/admin/blacklist-archive/backup', {
        method: 'POST',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal membuat backup JSON.');
        return;
      }
      setBackupMeta(data.backupMeta || null);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `geckohub_arsip_permanen_blacklist_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedbackMsg('Backup snapshot JSON berhasil dibuat & diunduh.');
    } catch {
      setErrorMsg('Gagal mengunduh backup JSON.');
    }
  };

  // Filtered per-user items when focusedUser is open
  const filteredUserDecisions = decisions.filter((d) => {
    if (actionTypeFilter !== 'all' && d.actionType !== actionTypeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = [d.id, d.actionType, d.reason, d.note, d.adminIdentity, d.statusBefore, d.statusAfter]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const renderAppealStatusBadge = (status: BlacklistAppealRecord['status']) => {
    if (status === 'Disetujui') {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" />
          <span>Disetujui</span>
        </span>
      );
    }
    if (status === 'Ditolak') {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-rose-500/15 text-rose-300 border border-rose-500/40 inline-flex items-center gap-1">
          <XCircle className="w-3 h-3" />
          <span>Ditolak</span>
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/40 inline-flex items-center gap-1">
        <Clock className="w-3 h-3" />
        <span>Menunggu</span>
      </span>
    );
  };

  const renderDecisionBadge = (actionType: AdminDecisionActionType) => {
    switch (actionType) {
      case 'Pemberian Blacklist':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'Perpanjangan Pembatasan':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'Persetujuan Banding':
      case 'Pencabutan Blacklist':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'Penolakan Banding':
        return 'bg-rose-900/40 text-rose-200 border-rose-700/60';
      case 'Catatan Koreksi Admin':
        return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
      default:
        return 'bg-neutral-800 text-neutral-200 border-neutral-600';
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-2 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-6xl bg-neutral-900 border border-neutral-750 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[94vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-400 shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-black text-white tracking-tight truncate">
                {focusedUser
                  ? 'RIWAYAT SANKSI & BANDING'
                  : 'Arsip Permanen Blacklist, Banding & Keputusan Admin Utama'}
              </h2>
              {!focusedUser && (
                <p className="text-[11px] text-neutral-400 truncate">
                  Semua riwayat sanksi, banding, dan catatan keputusan Admin Utama disimpan permanen
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
              title="Buat snapshot & unduh cadangan JSON arsip permanen"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Backup JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Riwayat Sanksi & Banding"
              className="p-2 rounded-xl bg-neutral-850 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-750 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-700/70 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {feedbackMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-700/70 text-xs text-emerald-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{feedbackMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackMsg(null)}
                className="text-emerald-300 hover:text-white text-[11px] font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {focusedUser ? (
            <>
              {/* User Status Summary & Admin Controls */}
              <div
                className={`p-4 rounded-xl border ${
                  focusedUser.isBlacklisted
                    ? 'bg-rose-950/20 border-rose-800/60'
                    : 'bg-emerald-950/15 border-emerald-800/40'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-black text-white">{focusedUser.name}</span>
                      <span className="text-xs font-mono text-neutral-400">
                        @{focusedUser.username || focusedUser.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}
                      </span>
                    </div>
                    {focusedUser.isBlacklisted && focusedUser.blacklistReason && (
                      <p className="text-xs text-rose-300">
                        <strong className="text-rose-200">Alasan Blacklist :</strong> {focusedUser.blacklistReason}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-400 pt-1">
                      <span>Total Sanksi: <strong className="text-white">{sanctions.length}</strong></span>
                      <span>·</span>
                      <span>Total Banding: <strong className="text-white">{appeals.length}</strong></span>
                      <span>·</span>
                      <span>Menunggu Keputusan: <strong className="text-white">{appeals.filter(a => a.status === 'Menunggu').length}</strong></span>
                      <span>·</span>
                      <span>Catatan Keputusan Admin: <strong className="text-white">{decisions.length}</strong></span>
                    </div>
                  </div>

                  {/* Admin Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {focusedUser.isBlacklisted ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openActionDialog('Pencabutan Blacklist')}
                          className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Cabut Blacklist</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openActionDialog('Perpanjangan Pembatasan')}
                          className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Perpanjang Pembatasan</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openActionDialog('Pemberian Blacklist')}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>Beri Blacklist</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* A. RIWAYAT PENGAJUAN BANDING */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-black text-white">
                    A. Riwayat Pengajuan Banding
                  </h3>
                  <span className="text-[11px] text-neutral-400">
                    Setiap pengajuan tersimpan permanen meski blacklist dicabut
                  </span>
                </div>

                {appeals.length === 0 ? (
                  <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 text-xs text-neutral-400">
                    Pengguna ini belum pernah mengajukan permohonan banding blacklist.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {appeals.map((ap) => (
                      <div
                        key={ap.id}
                        className="p-4 rounded-xl bg-neutral-950/80 border border-neutral-800 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-mono text-neutral-400 bg-neutral-900 px-2 py-0.5 rounded border border-neutral-800">
                              {ap.id}
                            </span>
                            {renderAppealStatusBadge(ap.status)}
                          </div>
                          <span className="text-[11px] text-neutral-400">
                            Diajukan: {ap.submittedAtWib}
                          </span>
                        </div>

                        <div className="space-y-2 text-xs">
                          <div className="p-2.5 rounded-lg bg-neutral-900/70 border border-neutral-800">
                            <span className="text-[10px] uppercase tracking-wider text-neutral-400 block">
                              Alasan Banding Pengguna
                            </span>
                            <p className="text-white mt-0.5 whitespace-pre-wrap">{ap.reason}</p>
                          </div>

                          {(ap.evidenceText || ap.evidenceImageUrl) && (
                            <div className="p-2.5 rounded-lg bg-neutral-900/70 border border-neutral-800 space-y-2">
                              <span className="text-[10px] uppercase tracking-wider text-neutral-400 block">
                                Bukti Pendukung
                              </span>
                              {ap.evidenceText && (
                                <p className="text-neutral-200 whitespace-pre-wrap">{ap.evidenceText}</p>
                              )}
                              {ap.evidenceImageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewImageUrl(ap.evidenceImageUrl!)}
                                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs text-emerald-300 font-semibold cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Lihat Lampiran Foto Bukti Pendukung</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {ap.status !== 'Menunggu' ? (
                          <div
                            className={`p-3 rounded-lg border text-xs space-y-1 ${
                              ap.status === 'Disetujui'
                                ? 'bg-emerald-950/25 border-emerald-800/50'
                                : 'bg-rose-950/25 border-rose-800/50'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-white">
                                Hasil Keputusan: {ap.status}
                              </span>
                              <span className="text-[11px] text-neutral-300">
                                Diproses: {ap.decidedAtWib} · Admin: <strong>{ap.decidedByAdmin}</strong>
                              </span>
                            </div>
                            <p className="text-neutral-200">Alasan Keputusan: {ap.decisionReason || '-'}</p>
                            {ap.decisionNote && (
                              <p className="text-[11px] text-neutral-400">Catatan Tambahan: {ap.decisionNote}</p>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setAppealDecisionModal({ appeal: ap, decision: 'Ditolak' });
                                setAppealDecisionReason('');
                                setAppealDecisionNote('');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-700 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Tolak Banding</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAppealDecisionModal({ appeal: ap, decision: 'Disetujui' });
                                setAppealDecisionReason('Banding diterima berdasarkan bukti pendukung yang valid.');
                                setAppealDecisionNote('');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Setujui Banding &amp; Pulihkan Akun</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            /* GLOBAL PERMANENT ARCHIVE VIEW */
            <>
              {/* Summary KPIs */}
              {summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] uppercase tracking-wider text-neutral-400">Banding Menunggu</span>
                    <p className="text-xl font-black text-amber-400 font-mono mt-0.5">{summary.pendingAppeals}</p>
                    <p className="text-[10px] text-neutral-500">Dari total {summary.totalAppeals} banding</p>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] uppercase tracking-wider text-neutral-400">Banding Disetujui / Ditolak</span>
                    <p className="text-xl font-black text-emerald-400 font-mono mt-0.5">
                      {summary.approvedAppeals} <span className="text-neutral-600">/</span>{' '}
                      <span className="text-rose-400">{summary.rejectedAppeals}</span>
                    </p>
                    <p className="text-[10px] text-neutral-500">Tersimpan permanen</p>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] uppercase tracking-wider text-neutral-400">Total Sanksi Blacklist</span>
                    <p className="text-xl font-black text-rose-400 font-mono mt-0.5">{summary.totalSanctions}</p>
                    <p className="text-[10px] text-neutral-500">Aktif saat ini: {summary.activeBlacklisted}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] uppercase tracking-wider text-neutral-400">Arsip Keputusan Admin</span>
                    <p className="text-xl font-black text-sky-400 font-mono mt-0.5">{summary.totalDecisions}</p>
                    <p className="text-[10px] text-neutral-500 truncate">
                      {backupMeta?.lastAutoBackupWib ? `Backup: ${backupMeta.lastAutoBackupWib}` : 'Auto-backup aktif'}
                    </p>
                  </div>
                </div>
              )}

              {/* Search & Multi-Criteria Filter Bar */}
              <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari username, nama, ID, alasan..."
                      className="w-full pl-8 pr-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-white"
                    />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-white"
                  >
                    <option value="all">Semua Status</option>
                    <option value="Menunggu">Banding: Menunggu</option>
                    <option value="Disetujui">Banding: Disetujui</option>
                    <option value="Ditolak">Banding: Ditolak</option>
                    <option value="DI-BLACKLIST">Status Akun: DI-BLACKLIST</option>
                    <option value="PEMBATASAN DIPERPANJANG">Status Akun: PEMBATASAN DIPERPANJANG</option>
                    <option value="AKTIF / NORMAL">Status Akun: AKTIF / NORMAL</option>
                    <option value="DICABUT">Sanksi: Dicabut</option>
                  </select>

                  <select
                    value={actionTypeFilter}
                    onChange={(e) => setActionTypeFilter(e.target.value)}
                    className="px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-white"
                  >
                    {ACTION_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      title="Tanggal Mulai"
                      className="flex-1 px-2 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-[11px] text-white"
                    />
                    <span className="text-neutral-500 text-xs">-</span>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      title="Tanggal Akhir"
                      className="flex-1 px-2 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-[11px] text-white"
                    />
                  </div>
                </div>

                {/* Global Archive Sub-Tabs */}
                <div className="flex items-center gap-2 overflow-x-auto pt-1 border-t border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setGlobalTab('appeals')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      globalTab === 'appeals'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Pengajuan Banding ({appeals.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGlobalTab('decisions')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      globalTab === 'decisions'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Catatan Keputusan Admin Utama ({decisions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGlobalTab('sanctions')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      globalTab === 'sanctions'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Riwayat Sanksi Blacklist ({sanctions.length})
                  </button>
                </div>
              </div>

              {/* Global List Content */}
              {globalTab === 'appeals' && (
                <div className="space-y-2.5">
                  {appeals.length === 0 ? (
                    <div className="p-8 text-center rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
                      Tidak ada pengajuan banding yang cocok dengan filter pencarian.
                    </div>
                  ) : (
                    appeals.map((ap) => {
                      const targetUser = users.find((u) => u.id === ap.userId);
                      return (
                        <div
                          key={ap.id}
                          className="p-4 rounded-xl bg-neutral-950/90 border border-neutral-800 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-white">{ap.userName}</span>
                              <span className="text-xs font-mono text-neutral-400">@{ap.username}</span>
                              {renderAppealStatusBadge(ap.status)}
                              <span className="text-[10px] font-mono text-neutral-500">{ap.id}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-neutral-400">{ap.submittedAtWib}</span>
                              {targetUser && (
                                <button
                                  type="button"
                                  onClick={() => setFocusedUser(targetUser)}
                                  className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] font-bold text-emerald-300 cursor-pointer"
                                >
                                  Detail Pengguna
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-neutral-200 bg-neutral-900/70 p-2.5 rounded-lg border border-neutral-800">
                            <strong className="text-neutral-400">Alasan Banding:</strong> {ap.reason}
                          </p>

                          {(ap.evidenceText || ap.evidenceImageUrl) && (
                            <div className="text-xs text-neutral-300 flex flex-wrap items-center gap-3">
                              {ap.evidenceText && <span>Bukti: {ap.evidenceText}</span>}
                              {ap.evidenceImageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewImageUrl(ap.evidenceImageUrl!)}
                                  className="text-emerald-400 hover:text-emerald-300 underline font-semibold cursor-pointer"
                                >
                                  Lihat Foto Bukti
                                </button>
                              )}
                            </div>
                          )}

                          {ap.status === 'Menunggu' ? (
                            <div className="flex justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setAppealDecisionModal({ appeal: ap, decision: 'Ditolak' });
                                  setAppealDecisionReason('');
                                  setAppealDecisionNote('');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-700 text-rose-200 text-xs font-bold cursor-pointer"
                              >
                                Tolak Banding
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAppealDecisionModal({ appeal: ap, decision: 'Disetujui' });
                                  setAppealDecisionReason('Banding disetujui berdasarkan bukti pendukung yang valid.');
                                  setAppealDecisionNote('');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer"
                              >
                                Setujui Banding
                              </button>
                            </div>
                          ) : (
                            <div className="text-[11px] text-neutral-400 pt-1">
                              Diputuskan oleh <strong className="text-white">{ap.decidedByAdmin}</strong> ({ap.decidedAtWib}) · Alasan: {ap.decisionReason}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {globalTab === 'decisions' && (
                <div className="space-y-2.5">
                  {decisions.length === 0 ? (
                    <div className="p-8 text-center rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
                      Tidak ada catatan keputusan Admin Utama yang cocok dengan filter.
                    </div>
                  ) : (
                    decisions.map((dec) => {
                      const targetUser = users.find((u) => u.id === dec.userId);
                      return (
                        <div
                          key={dec.id}
                          className="p-3.5 rounded-xl bg-neutral-950/90 border border-neutral-800 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${renderDecisionBadge(
                                  dec.actionType
                                )}`}
                              >
                                {dec.actionType}
                              </span>
                              <span className="text-xs font-bold text-white">{dec.userName}</span>
                              <span className="text-[11px] font-mono text-neutral-400">@{dec.username}</span>
                              <span className="text-[10px] font-mono text-neutral-500">{dec.id}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-neutral-400">{dec.timestampWib}</span>
                              {targetUser && (
                                <button
                                  type="button"
                                  onClick={() => setFocusedUser(targetUser)}
                                  className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-[11px] font-semibold text-emerald-300 cursor-pointer"
                                >
                                  Buka Riwayat
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="text-[11px] text-neutral-400">
                            Admin: <strong className="text-emerald-300">{dec.adminIdentity}</strong> · {dec.statusBefore} →{' '}
                            <strong className="text-white">{dec.statusAfter}</strong>
                          </div>
                          <p className="text-xs text-neutral-200">{dec.reason}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {globalTab === 'sanctions' && (
                <div className="space-y-2.5">
                  {sanctions.length === 0 ? (
                    <div className="p-8 text-center rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
                      Tidak ada riwayat sanksi blacklist yang cocok dengan filter.
                    </div>
                  ) : (
                    sanctions.map((s) => {
                      const targetUser = users.find((u) => u.id === s.userId);
                      return (
                        <div
                          key={s.id}
                          className="p-3.5 rounded-xl bg-neutral-950/90 border border-neutral-800 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-white">{s.userName}</span>
                              <span className="text-[11px] font-mono text-neutral-400">@{s.username}</span>
                              {s.isRevoked ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                                  Dicabut
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                  {s.restrictionStatus}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-neutral-400">{s.grantedAtWib}</span>
                              {targetUser && (
                                <button
                                  type="button"
                                  onClick={() => setFocusedUser(targetUser)}
                                  className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-[11px] font-semibold text-emerald-300 cursor-pointer"
                                >
                                  Buka Riwayat
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-neutral-200">Alasan: {s.reason}</p>
                          <p className="text-[11px] text-neutral-400">
                            Admin: {s.adminIdentity} · Perpanjangan: {s.extensions?.length || 0}x
                            {s.isRevoked ? ` · Dicabut: ${s.revokedAtWib}` : ''}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Sub-Modal: Tindakan Admin Utama */}
      {actionDialog && focusedUser && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitAdminAction}
            className="w-full max-w-md bg-neutral-900 border border-neutral-700 rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">{actionDialog.actionType}</h3>
              <button
                type="button"
                onClick={() => setActionDialog(null)}
                className="text-neutral-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {actionDialog.actionType === 'Perubahan Status Pembatasan' && (
              <div>
                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                  Status Pembatasan Baru
                </label>
                <select
                  value={actionNewStatus}
                  onChange={(e) => setActionNewStatus(e.target.value as AccountRestrictionStatus)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-xs text-white"
                >
                  {RESTRICTION_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                Alasan Keputusan Admin Utama (Wajib) *
              </label>
              <textarea
                required
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Tuliskan alasan keputusan yang akan dicatat permanen..."
                className="w-full p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white resize-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                Keterangan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Catatan internal / referensi kasus"
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-xs text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setActionDialog(null)}
                className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmittingAction}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isSubmittingAction ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sub-Modal: Keputusan Banding */}
      {appealDecisionModal && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitAppealDecision}
            className="w-full max-w-md bg-neutral-900 border border-neutral-700 rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">
                {appealDecisionModal.decision === 'Disetujui'
                  ? 'Setujui Banding & Pulihkan Akun'
                  : 'Tolak Pengajuan Banding'}
              </h3>
              <button
                type="button"
                onClick={() => setAppealDecisionModal(null)}
                className="text-neutral-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs space-y-1">
              <p className="text-white font-bold">
                {appealDecisionModal.appeal.userName} (@{appealDecisionModal.appeal.username})
              </p>
              <p className="text-neutral-400">ID Banding: {appealDecisionModal.appeal.id}</p>
              <p className="text-neutral-300">Alasan Banding: {appealDecisionModal.appeal.reason}</p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                Alasan Keputusan Admin Utama (Wajib) *
              </label>
              <textarea
                required
                rows={3}
                value={appealDecisionReason}
                onChange={(e) => setAppealDecisionReason(e.target.value)}
                placeholder="Tuliskan alasan persetujuan atau penolakan banding..."
                className="w-full p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white resize-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                Keterangan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={appealDecisionNote}
                onChange={(e) => setAppealDecisionNote(e.target.value)}
                placeholder="Catatan verifikasi bukti"
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-xs text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAppealDecisionModal(null)}
                className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmittingAppealDecision}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                  appealDecisionModal.decision === 'Disetujui'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950'
                    : 'bg-rose-600 hover:bg-rose-500 text-white'
                }`}
              >
                {isSubmittingAppealDecision
                  ? 'Memproses...'
                  : appealDecisionModal.decision === 'Disetujui'
                  ? 'Setujui & Pulihkan Akun'
                  : 'Tolak Banding'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lightbox Foto Bukti Pendukung */}
      {previewImageUrl && (
        <div
          className="fixed inset-0 z-80 flex items-center justify-center p-4 bg-black/90"
          onClick={() => setPreviewImageUrl(null)}
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImageUrl(null)}
              className="absolute -top-3 -right-3 p-2 rounded-full bg-neutral-900 border border-neutral-700 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImageUrl}
              alt="Bukti Pendukung Banding"
              className="w-full max-h-[80vh] object-contain rounded-xl border border-neutral-700 bg-neutral-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
