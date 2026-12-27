import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  Download,
  RefreshCw,
  ShieldCheck,
  HardDrive,
  Trash2,
  Lock,
  CheckCircle2,
  AlertTriangle,
  X,
  FileJson,
  Clock,
  RotateCcw,
  Calendar,
  Sparkles,
  Eraser,
  Users
} from 'lucide-react';

interface MaintenanceSummary {
  users: number;
  nonAdminUsers?: number;
  transactions: number;
  forumPosts: number;
  events: number;
  totalEventParticipants: number;
  committeeAccounts: number;
  judgeAccounts: number;
  judgingEntries: number;
  judgingScores: number;
  jastipProviders: number;
  jastipOrders: number;
  jastipComplaints: number;
  sponsorships: number;
  liveRecordings: number;
  geckoCertificates: number;
  blacklistSanctions: number;
  rekberRateTiers: number;
}

interface DataFileInfo {
  fileName: string;
  sizeBytes: number;
  updatedAt: string;
}

interface SnapshotInfo {
  fileName: string;
  sizeBytes: number;
  createdAt: string;
}

interface MaintenanceEventSummary {
  id: string;
  title: string;
  eventDate: string;
  eventLocation: string;
  participantsCount: number;
  demoParticipantsCount?: number;
  judgingEntriesCount: number;
  demoJudgingEntriesCount?: number;
  judgingScoresCount: number;
  demoJudgingScoresCount?: number;
  judgingCertificatesCount: number;
  judgingNotificationsCount: number;
  judgingAuditLogsCount: number;
  hasWorkflow: boolean;
  jastipOrdersCount: number;
  demoJastipOrdersCount?: number;
  jastipComplaintsCount: number;
}

interface AdminMaintenanceViewProps {
  adminToken: string;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTimeId(iso: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch {
    return iso;
  }
}

function extractFilenameFromHeader(headerVal: string | null, fallback: string): string {
  if (!headerVal) return fallback;
  const match = headerVal.match(/filename="?([^"]+)"?/i);
  return match && match[1] ? match[1] : fallback;
}

export const AdminMaintenanceView: React.FC<AdminMaintenanceViewProps> = ({ adminToken }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [serverTimeWib, setServerTimeWib] = useState('');
  const [summary, setSummary] = useState<MaintenanceSummary | null>(null);
  const [dataFiles, setDataFiles] = useState<DataFileInfo[]>([]);
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);

  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [isDownloadingSafe, setIsDownloadingSafe] = useState(false);
  const [deletingFileName, setDeletingFileName] = useState<string | null>(null);

  // Full backup PIN confirmation modal
  const [isFullModalOpen, setIsFullModalOpen] = useState(false);
  const [fullPinInput, setFullPinInput] = useState('');
  const [fullPinError, setFullPinError] = useState<string | null>(null);
  const [isDownloadingFull, setIsDownloadingFull] = useState(false);

  // Per-event reset state (Tahap 2)
  const [demoResetEnabled, setDemoResetEnabled] = useState(true);
  const [events, setEvents] = useState<MaintenanceEventSummary[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [resetParticipants, setResetParticipants] = useState(true);
  const [resetJudging, setResetJudging] = useState(true);
  const [resetJastip, setResetJastip] = useState(true);
  const [resetJudgingAuditLogs, setResetJudgingAuditLogs] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetPinInput, setResetPinInput] = useState('');
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [resetModalError, setResetModalError] = useState<string | null>(null);
  const [isResettingEvent, setIsResettingEvent] = useState(false);

  // Snapshot restore modal state (Tahap 2)
  const [restoreTargetFile, setRestoreTargetFile] = useState<string | null>(null);
  const [restorePinInput, setRestorePinInput] = useState('');
  const [restoreConfirmInput, setRestoreConfirmInput] = useState('');
  const [restoreModalError, setRestoreModalError] = useState<string | null>(null);
  const [isRestoringSnapshot, setIsRestoringSnapshot] = useState(false);

  // Dummy data seed & clear state (Tahap 3)
  const [demoCount, setDemoCount] = useState<number>(5);
  const [demoIncludeEntries, setDemoIncludeEntries] = useState(true);
  const [demoIncludeScores, setDemoIncludeScores] = useState(true);
  const [demoIncludeJastip, setDemoIncludeJastip] = useState(false);
  const [isSeedingDemo, setIsSeedingDemo] = useState(false);
  const [isClearingDemo, setIsClearingDemo] = useState(false);

  // Platform users reset modal state
  const [isUsersResetModalOpen, setIsUsersResetModalOpen] = useState(false);
  const [usersResetPinInput, setUsersResetPinInput] = useState('');
  const [usersResetConfirmInput, setUsersResetConfirmInput] = useState('');
  const [usersResetError, setUsersResetError] = useState<string | null>(null);
  const [isResettingUsers, setIsResettingUsers] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [ovRes, evRes] = await Promise.all([
        fetch(`/api/admin/maintenance/overview?_ts=${Date.now()}`, {
          headers: { 'x-admin-token': adminToken },
          cache: 'no-store'
        }),
        fetch(`/api/admin/maintenance/events?_ts=${Date.now()}`, {
          headers: { 'x-admin-token': adminToken },
          cache: 'no-store'
        })
      ]);
      const data = await ovRes.json();
      if (!ovRes.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memuat ringkasan data maintenance.');
        return;
      }
      setServerTimeWib(data.serverTimeWib || '');
      setSummary(data.summary || null);
      setDataFiles(Array.isArray(data.dataFiles) ? data.dataFiles : []);
      setSnapshots(Array.isArray(data.snapshots) ? data.snapshots : []);

      if (evRes.ok) {
        const evData = await evRes.json().catch(() => null);
        if (evData?.success) {
          setDemoResetEnabled(evData.demoResetEnabled !== false);
          const list: MaintenanceEventSummary[] = Array.isArray(evData.events) ? evData.events : [];
          setEvents(list);
          setSelectedEventId((prev) =>
            prev && list.some((e) => e.id === prev) ? prev : list[0]?.id || ''
          );
        }
      }
    } catch {
      setErrorMsg('Gagal menghubungi server untuk memuat status backup.');
    } finally {
      setIsLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const triggerBlobDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadSafeBackup = async () => {
    if (!adminToken || isDownloadingSafe) return;
    setIsDownloadingSafe(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/admin/maintenance/backup/download', {
        headers: { 'x-admin-token': adminToken },
        cache: 'no-store'
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setErrorMsg(data?.error || 'Gagal mengunduh backup aman.');
        return;
      }
      const fileName = extractFilenameFromHeader(
        res.headers.get('Content-Disposition'),
        'geckohub-backup-safe.json'
      );
      const blob = await res.blob();
      triggerBlobDownload(blob, fileName);
      setSuccessMsg(`Backup aman berhasil diunduh: ${fileName}`);
    } catch {
      setErrorMsg('Gagal mengunduh file backup aman dari server.');
    } finally {
      setIsDownloadingSafe(false);
    }
  };

  const handleOpenFullBackupModal = () => {
    setFullPinInput('');
    setFullPinError(null);
    setIsFullModalOpen(true);
  };

  const handleDownloadFullBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    const pin = fullPinInput.trim();
    if (!pin) {
      setFullPinError('PIN Admin Utama wajib diisi.');
      return;
    }
    setIsDownloadingFull(true);
    setFullPinError(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/admin/maintenance/backup/download-full', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ currentPin: pin })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setFullPinError(data?.error || 'Gagal mengunduh backup lengkap.');
        return;
      }
      const fileName = extractFilenameFromHeader(
        res.headers.get('Content-Disposition'),
        'geckohub-backup-full.json'
      );
      const blob = await res.blob();
      triggerBlobDownload(blob, fileName);
      setIsFullModalOpen(false);
      setFullPinInput('');
      setSuccessMsg(`Backup lengkap berhasil diunduh: ${fileName}. Simpan di tempat aman.`);
    } catch {
      setFullPinError('Gagal terhubung ke server.');
    } finally {
      setIsDownloadingFull(false);
    }
  };

  const handleCreateServerSnapshot = async () => {
    if (!adminToken || isCreatingSnapshot) return;
    setIsCreatingSnapshot(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/admin/maintenance/snapshots', {
        method: 'POST',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan snapshot di server.');
        return;
      }
      setSnapshots(Array.isArray(data.snapshots) ? data.snapshots : []);
      setSuccessMsg(
        `Snapshot server tersimpan: ${data.snapshot?.fileName || 'geckohub-snapshot.json'}`
      );
    } catch {
      setErrorMsg('Gagal menghubungi server untuk membuat snapshot.');
    } finally {
      setIsCreatingSnapshot(false);
    }
  };

  const handleDeleteSnapshot = async (fileName: string) => {
    if (!adminToken || deletingFileName) return;
    setDeletingFileName(fileName);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/admin/maintenance/snapshots/${encodeURIComponent(fileName)}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus snapshot.');
        return;
      }
      setSnapshots(Array.isArray(data.snapshots) ? data.snapshots : []);
      setSuccessMsg(`Snapshot ${fileName} telah dihapus.`);
    } catch {
      setErrorMsg('Gagal terhubung ke server saat menghapus snapshot.');
    } finally {
      setDeletingFileName(null);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId) || null;

  const handleOpenResetModal = () => {
    if (!selectedEvent) return;
    if (!resetParticipants && !resetJudging && !resetJastip && !resetJudgingAuditLogs) {
      setErrorMsg('Pilih minimal satu jenis data event yang ingin di-reset.');
      return;
    }
    setResetPinInput('');
    setResetConfirmInput('');
    setResetModalError(null);
    setErrorMsg(null);
    setIsResetModalOpen(true);
  };

  const handleConfirmEventReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    const pin = resetPinInput.trim();
    const confirm = resetConfirmInput.trim().toUpperCase();
    if (!pin) {
      setResetModalError('PIN Admin Utama wajib diisi.');
      return;
    }
    if (confirm !== 'RESET') {
      setResetModalError('Ketik tepat kata RESET untuk melanjutkan.');
      return;
    }
    setIsResettingEvent(true);
    setResetModalError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/admin/maintenance/events/${encodeURIComponent(selectedEvent.id)}/reset`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({
            currentPin: pin,
            confirmText: confirm,
            resetParticipants,
            resetJudging,
            resetJastip,
            resetJudgingAuditLogs
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setResetModalError(data.error || 'Gagal mereset data event.');
        return;
      }
      setIsResetModalOpen(false);
      setResetPinInput('');
      setResetConfirmInput('');
      if (Array.isArray(data.events)) setEvents(data.events);
      if (Array.isArray(data.snapshots)) setSnapshots(data.snapshots);
      void loadOverview();
      const rem = data.removed || {};
      setSuccessMsg(
        `Event "${data.eventTitle}" berhasil di-reset (peserta: ${rem.participants || 0}, entri juri: ${rem.judgingEntries || 0}, skor: ${rem.judgingScores || 0}, jastip: ${rem.jastipOrders || 0}). Auto-snapshot: ${data.snapshot?.fileName || '-'}`
      );
    } catch {
      setResetModalError('Gagal menghubungi server saat mereset event.');
    } finally {
      setIsResettingEvent(false);
    }
  };

  const handleOpenRestoreModal = (fileName: string) => {
    setRestoreTargetFile(fileName);
    setRestorePinInput('');
    setRestoreConfirmInput('');
    setRestoreModalError(null);
    setErrorMsg(null);
  };

  const handleConfirmRestoreSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreTargetFile) return;
    const pin = restorePinInput.trim();
    const confirm = restoreConfirmInput.trim().toUpperCase();
    if (!pin) {
      setRestoreModalError('PIN Admin Utama wajib diisi.');
      return;
    }
    if (confirm !== 'RESTORE') {
      setRestoreModalError('Ketik tepat kata RESTORE untuk melanjutkan.');
      return;
    }
    setIsRestoringSnapshot(true);
    setRestoreModalError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/admin/maintenance/snapshots/${encodeURIComponent(restoreTargetFile)}/restore`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({
            currentPin: pin,
            confirmText: confirm
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setRestoreModalError(data.error || 'Gagal memulihkan snapshot.');
        return;
      }
      setRestoreTargetFile(null);
      setRestorePinInput('');
      setRestoreConfirmInput('');
      if (Array.isArray(data.events)) setEvents(data.events);
      if (Array.isArray(data.snapshots)) setSnapshots(data.snapshots);
      void loadOverview();
      setSuccessMsg(
        `Database berhasil dipulihkan dari ${data.restoredFrom}. Snapshot pengaman: ${data.safetySnapshot?.fileName || '-'}`
      );
    } catch {
      setRestoreModalError('Gagal menghubungi server saat memulihkan snapshot.');
    } finally {
      setIsRestoringSnapshot(false);
    }
  };

  const handleSeedDemoData = async () => {
    if (!selectedEvent || !demoResetEnabled || isSeedingDemo) return;
    setIsSeedingDemo(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/admin/maintenance/events/${encodeURIComponent(selectedEvent.id)}/seed-demo`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({
            participantCount: demoCount,
            includeJudgingEntries: demoIncludeEntries,
            includeJudgeScores: demoIncludeEntries && demoIncludeScores,
            includeJastipOrders: demoIncludeJastip
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal membuat data dummy.');
        return;
      }
      if (Array.isArray(data.events)) setEvents(data.events);
      void loadOverview();
      const s = data.seeded || {};
      const notesText =
        Array.isArray(data.notes) && data.notes.length > 0 ? ` Catatan: ${data.notes.join(' ')}` : '';
      setSuccessMsg(
        `Berhasil seed data dummy untuk "${data.eventTitle}": ${s.participants || 0} peserta, ${s.judgingEntries || 0} entri juri, ${s.judgingScores || 0} skor, ${s.jastipOrders || 0} order jastip.${notesText}`
      );
    } catch {
      setErrorMsg('Gagal menghubungi server saat seed data dummy.');
    } finally {
      setIsSeedingDemo(false);
    }
  };

  const handleClearDemoData = async () => {
    if (!selectedEvent || !demoResetEnabled || isClearingDemo) return;
    setIsClearingDemo(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(
        `/api/admin/maintenance/events/${encodeURIComponent(selectedEvent.id)}/clear-demo`,
        {
          method: 'POST',
          headers: { 'x-admin-token': adminToken }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus data dummy.');
        return;
      }
      if (Array.isArray(data.events)) setEvents(data.events);
      if (Array.isArray(data.snapshots)) setSnapshots(data.snapshots);
      void loadOverview();
      const rem = data.removed || {};
      setSuccessMsg(
        `Data dummy [DEMO] untuk "${data.eventTitle}" dibersihkan: ${rem.participants || 0} peserta, ${rem.judgingEntries || 0} entri, ${rem.judgingScores || 0} skor, ${rem.jastipOrders || 0} order jastip.`
      );
    } catch {
      setErrorMsg('Gagal menghubungi server saat membersihkan data dummy.');
    } finally {
      setIsClearingDemo(false);
    }
  };

  const handleOpenUsersResetModal = () => {
    setUsersResetPinInput('');
    setUsersResetConfirmInput('');
    setUsersResetError(null);
    setErrorMsg(null);
    setIsUsersResetModalOpen(true);
  };

  const handleConfirmUsersReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const pin = usersResetPinInput.trim();
    const confirm = usersResetConfirmInput.trim().toUpperCase();
    if (!pin) {
      setUsersResetError('PIN Admin Utama wajib diisi.');
      return;
    }
    if (confirm !== 'RESET USERS') {
      setUsersResetError('Ketik tepat kata RESET USERS untuk melanjutkan.');
      return;
    }
    setIsResettingUsers(true);
    setUsersResetError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/admin/maintenance/users/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          currentPin: pin,
          confirmText: confirm
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setUsersResetError(data.error || 'Gagal mereset akun user platform.');
        return;
      }
      setIsUsersResetModalOpen(false);
      setUsersResetPinInput('');
      setUsersResetConfirmInput('');
      if (Array.isArray(data.snapshots)) setSnapshots(data.snapshots);
      void loadOverview();
      setSuccessMsg(
        `Berhasil mereset ${data.removedUsersCount || 0} akun user non-admin di platform. Akun Admin Utama tetap dipertahankan. Auto-snapshot: ${data.snapshot?.fileName || '-'}`
      );
    } catch {
      setUsersResetError('Gagal menghubungi server saat mereset akun user.');
    } finally {
      setIsResettingUsers(false);
    }
  };

  const totalDemoInSelected = selectedEvent
    ? (selectedEvent.demoParticipantsCount || 0) +
      (selectedEvent.demoJudgingEntriesCount || 0) +
      (selectedEvent.demoJudgingScoresCount || 0) +
      (selectedEvent.demoJastipOrdersCount || 0)
    : 0;

  const totalDataSizeBytes = dataFiles.reduce((sum, f) => sum + (f.sizeBytes || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
              Maintenance &amp; Backup Data
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Pantau ukuran file database JSON, simpan snapshot server, dan unduh arsip backup sebelum melakukan perubahan atau uji coba event.
              {serverTimeWib ? ` · Sinkron: ${serverTimeWib}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={isLoading}
          className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-750 text-neutral-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Feedback messages */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-800/70 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Database summary metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Pengguna', value: summary?.users ?? 0, accent: 'text-white' },
          { label: 'Event Kontes', value: summary?.events ?? 0, accent: 'text-emerald-400' },
          { label: 'Peserta Event', value: summary?.totalEventParticipants ?? 0, accent: 'text-emerald-300' },
          { label: 'Entri Penjurian', value: summary?.judgingEntries ?? 0, accent: 'text-amber-300' },
          { label: 'Transaksi Rekber', value: summary?.transactions ?? 0, accent: 'text-sky-300' },
          { label: 'Order Jastip', value: summary?.jastipOrders ?? 0, accent: 'text-purple-300' }
        ].map((card) => (
          <div
            key={card.label}
            className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3"
          >
            <span className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">
              {card.label}
            </span>
            <p className={`text-xl font-black font-mono mt-0.5 ${card.accent}`}>
              {isLoading ? '—' : card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Backup actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>Backup Aman (Direkomendasikan)</span>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Mengunduh gabungan <code className="text-neutral-200">geckohub-db.json</code> dan semua file backup JSON. PIN admin, private key push, dan hash password otomatis disembunyikan (<code className="text-neutral-200">[REDACTED]</code>).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleDownloadSafeBackup()}
            disabled={isDownloadingSafe || isLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{isDownloadingSafe ? 'Menyiapkan Backup...' : 'Unduh Backup Aman (.json)'}</span>
          </button>
        </div>

        <div className="bg-neutral-950 border border-amber-900/50 rounded-2xl p-4 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
              <Lock className="w-4 h-4" />
              <span>Backup Lengkap (Full Restore)</span>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Menyertakan seluruh data mentah server termasuk hash akun panitia/juri dan VAPID key untuk migrasi server atau pemulihan total. Wajib konfirmasi PIN Admin Utama.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenFullBackupModal}
            disabled={isLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Backup Lengkap (.json)</span>
          </button>
        </div>

        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sky-400 font-bold text-xs uppercase tracking-wider">
              <HardDrive className="w-4 h-4" />
              <span>Snapshot di Server</span>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Menyimpan salinan lengkap langsung di folder <code className="text-neutral-200">.data/manual-backups/</code> pada server sebelum Anda melakukan pembersihan atau uji coba event.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCreateServerSnapshot()}
            disabled={isCreatingSnapshot || isLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
          >
            <HardDrive className="w-4 h-4" />
            <span>{isCreatingSnapshot ? 'Menyimpan Snapshot...' : 'Simpan Snapshot di Server'}</span>
          </button>
        </div>
      </div>

      {/* Event Reset Section (Tahap 2) */}
      <div className="bg-neutral-950 border border-rose-900/50 rounded-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-rose-900/40 bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-black text-white">
                Reset Data per Event (Trial &amp; Error)
              </h4>
              <p className="text-[11px] text-neutral-400">
                Server otomatis menyimpan snapshot backup sebelum menghapus data event terpilih.
              </p>
            </div>
          </div>
          {!demoResetEnabled && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
              Dinonaktifkan (ALLOW_DEMO_RESET=false)
            </span>
          )}
        </div>

        <div className="p-4 space-y-4">
          {events.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center py-4">
              Belum ada event kontes yang tersedia untuk di-reset.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Pilih Event</span>
                </label>
                <select
                  value={selectedEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-750 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-rose-500"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} {ev.eventDate ? `· ${ev.eventDate}` : ''} ({ev.participantsCount} peserta)
                    </option>
                  ))}
                </select>
              </div>

              {selectedEvent && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 hover:border-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetParticipants}
                      onChange={(e) => setResetParticipants(e.target.checked)}
                      className="mt-0.5 accent-rose-500"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-white">Peserta &amp; Tiket QR</p>
                      <p className="text-neutral-400 font-mono">{selectedEvent.participantsCount} peserta</p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 hover:border-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetJudging}
                      onChange={(e) => setResetJudging(e.target.checked)}
                      className="mt-0.5 accent-rose-500"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-white">Data Penjurian</p>
                      <p className="text-neutral-400 font-mono">
                        {selectedEvent.judgingEntriesCount} entri · {selectedEvent.judgingScoresCount} skor · {selectedEvent.judgingCertificatesCount} sertifikat
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 hover:border-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetJastip}
                      onChange={(e) => setResetJastip(e.target.checked)}
                      className="mt-0.5 accent-rose-500"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-white">Order &amp; Komplain Jastip</p>
                      <p className="text-neutral-400 font-mono">
                        {selectedEvent.jastipOrdersCount} order · {selectedEvent.jastipComplaintsCount} komplain
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 hover:border-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetJudgingAuditLogs}
                      onChange={(e) => setResetJudgingAuditLogs(e.target.checked)}
                      className="mt-0.5 accent-rose-500"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-white">Audit Log Juri Event</p>
                      <p className="text-neutral-400 font-mono">{selectedEvent.judgingAuditLogsCount} log (opsional)</p>
                    </div>
                  </label>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-neutral-400">
                  Mereset peserta juga memperbarui timestamp cutoff sehingga cache browser lama tidak mengembalikan data dummy.
                </p>
                <button
                  type="button"
                  disabled={!demoResetEnabled || !selectedEvent || isLoading}
                  onClick={handleOpenResetModal}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.99] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset Event Terpilih</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Platform Users Reset Section (Non-Event) */}
      <div className="bg-neutral-950 border border-rose-900/50 rounded-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-rose-900/40 bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-black text-white">
                Reset Semua Akun User Platform (Bukan Peserta Event)
              </h4>
              <p className="text-[11px] text-neutral-400">
                Menghapus semua akun user/breeder/buyer terdaftar di platform, tetap mempertahankan akun Admin Utama &amp; menyimpan auto-snapshot.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-mono font-bold shrink-0">
            Akun Non-Admin: {summary?.nonAdminUsers ?? Math.max(0, (summary?.users ?? 0) - 1)}
          </span>
        </div>

        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[11px] text-neutral-400">
            Data peserta event kontes tidak ikut terhapus oleh aksi ini. Gunakan fitur ini untuk membersihkan akun uji coba sebelum peluncuran.
          </p>
          <button
            type="button"
            disabled={!demoResetEnabled || isLoading}
            onClick={handleOpenUsersResetModal}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.99] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 shrink-0"
          >
            <Users className="w-4 h-4" />
            <span>Reset Semua Akun User</span>
          </button>
        </div>
      </div>

      {/* Seed & Clear Dummy Data Section (Tahap 3) */}
      <div className="bg-neutral-950 border border-indigo-900/50 rounded-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-indigo-900/40 bg-indigo-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-black text-white">
                Seed &amp; Bersihkan Data Dummy (<code className="text-indigo-300">isTestData</code>)
              </h4>
              <p className="text-[11px] text-neutral-400">
                Buat peserta, tiket QR, skor juri, dan order jastip simulasi untuk event terpilih. Hapus dummy tidak menyentuh data asli.
              </p>
            </div>
          </div>
          {selectedEvent && (
            <span className="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[11px] font-mono font-bold shrink-0">
              Dummy aktif: {selectedEvent.demoParticipantsCount || 0} peserta · {selectedEvent.demoJudgingScoresCount || 0} skor · {selectedEvent.demoJastipOrdersCount || 0} jastip
            </span>
          )}
        </div>

        <div className="p-4 space-y-4">
          {!selectedEvent ? (
            <p className="text-xs text-neutral-500 text-center py-3">
              Pilih event pada panel Reset di atas untuk membuat atau membersihkan data dummy.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-300 mb-1">
                    Jumlah Peserta Dummy
                  </label>
                  <select
                    value={demoCount}
                    onChange={(e) => setDemoCount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-750 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value={1}>1 Peserta Dummy</option>
                    <option value={3}>3 Peserta Dummy</option>
                    <option value={5}>5 Peserta Dummy</option>
                    <option value={10}>10 Peserta Dummy</option>
                  </select>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={demoIncludeEntries}
                    onChange={(e) => setDemoIncludeEntries(e.target.checked)}
                    className="mt-0.5 accent-indigo-500"
                  />
                  <div className="text-xs">
                    <p className="font-bold text-white">Entri Penjurian</p>
                    <p className="text-[11px] text-neutral-400">Otomatis masuk daftar kontes</p>
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 ${demoIncludeEntries ? 'cursor-pointer' : 'opacity-50'}`}>
                  <input
                    type="checkbox"
                    disabled={!demoIncludeEntries}
                    checked={demoIncludeEntries && demoIncludeScores}
                    onChange={(e) => setDemoIncludeScores(e.target.checked)}
                    className="mt-0.5 accent-indigo-500"
                  />
                  <div className="text-xs">
                    <p className="font-bold text-white">Skor Juri Simulasi</p>
                    <p className="text-[11px] text-neutral-400">Uji leaderboard &amp; juara</p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={demoIncludeJastip}
                    onChange={(e) => setDemoIncludeJastip(e.target.checked)}
                    className="mt-0.5 accent-indigo-500"
                  />
                  <div className="text-xs">
                    <p className="font-bold text-white">Order Jastip Simulasi</p>
                    <p className="text-[11px] text-neutral-400">Maks 2 order jika ada provider</p>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!demoResetEnabled || isClearingDemo || totalDemoInSelected === 0}
                  onClick={() => void handleClearDemoData()}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-rose-800/60 text-rose-300 text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  <Eraser className="w-4 h-4" />
                  <span>{isClearingDemo ? 'Membersihkan...' : `Hapus Data Dummy (${totalDemoInSelected})`}</span>
                </button>
                <button
                  type="button"
                  disabled={!demoResetEnabled || isSeedingDemo || isLoading}
                  onClick={() => void handleSeedDemoData()}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isSeedingDemo ? 'Membuat Data Dummy...' : 'Seed Data Dummy'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Saved manual snapshots on server */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-400" />
            <h4 className="text-xs sm:text-sm font-black text-white">
              Riwayat Snapshot Manual di Server ({snapshots.length})
            </h4>
          </div>
          <span className="text-[11px] font-mono text-neutral-500">.data/manual-backups/</span>
        </div>

        {snapshots.length === 0 ? (
          <div className="p-6 text-center text-xs text-neutral-500">
            Belum ada snapshot manual yang disimpan di server. Klik &quot;Simpan Snapshot di Server&quot; untuk membuat titik cadangan.
          </div>
        ) : (
          <div className="divide-y divide-neutral-800/80">
            {snapshots.map((snap) => (
              <div
                key={snap.fileName}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono font-bold text-neutral-200 truncate">
                    {snap.fileName}
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    {formatBytes(snap.sizeBytes)} · {formatDateTimeId(snap.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenRestoreModal(snap.fileName)}
                    disabled={!demoResetEnabled || deletingFileName === snap.fileName}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSnapshot(snap.fileName)}
                    disabled={deletingFileName === snap.fileName}
                    className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/60 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingFileName === snap.fileName ? 'Menghapus...' : 'Hapus'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active .data/*.json files table */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileJson className="w-4 h-4 text-emerald-400" />
            <h4 className="text-xs sm:text-sm font-black text-white">
              File Database Aktif ({dataFiles.length} file · {formatBytes(totalDataSizeBytes)})
            </h4>
          </div>
          <span className="text-[11px] font-mono text-neutral-500">.data/</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-900/70 text-neutral-400 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Nama File</th>
                <th className="px-4 py-2.5 font-semibold text-right">Ukuran</th>
                <th className="px-4 py-2.5 font-semibold text-right">Terakhir Diubah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/70">
              {dataFiles.map((file) => (
                <tr key={file.fileName} className="hover:bg-neutral-900/40">
                  <td className="px-4 py-2.5 font-mono text-neutral-200">{file.fileName}</td>
                  <td className="px-4 py-2.5 font-mono text-neutral-300 text-right whitespace-nowrap">
                    {formatBytes(file.sizeBytes)}
                  </td>
                  <td className="px-4 py-2.5 text-neutral-400 text-right whitespace-nowrap">
                    {formatDateTimeId(file.updatedAt)}
                  </td>
                </tr>
              ))}
              {!isLoading && dataFiles.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-neutral-500">
                    Tidak ada file JSON ditemukan di folder .data/.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation modal for Platform Users Reset */}
      {isUsersResetModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-neutral-900 border border-rose-700/70 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">Reset Semua Akun User Platform</h4>
                  <p className="text-[11px] text-neutral-400">Auto-snapshot backup dibuat sebelum eksekusi.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUsersResetModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-neutral-300 space-y-1">
              <p>
                Sebanyak <span className="font-mono font-bold text-rose-300">{summary?.nonAdminUsers ?? Math.max(0, (summary?.users ?? 0) - 1)}</span> akun breeder/buyer non-admin di platform akan dihapus permanen.
              </p>
              <p className="text-neutral-400">Akun Admin Utama dan data peserta event tetap aman.</p>
            </div>

            <form onSubmit={handleConfirmUsersReset} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  PIN Admin Utama *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  autoFocus
                  required
                  value={usersResetPinInput}
                  onChange={(e) => setUsersResetPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Masukkan 8 digit PIN"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Ketik <span className="font-mono text-rose-400">RESET USERS</span> untuk konfirmasi *
                </label>
                <input
                  type="text"
                  required
                  value={usersResetConfirmInput}
                  onChange={(e) => setUsersResetConfirmInput(e.target.value)}
                  placeholder="RESET USERS"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white uppercase focus:outline-none focus:border-rose-500"
                />
              </div>

              {usersResetError && (
                <p className="text-xs text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{usersResetError}</span>
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsUsersResetModalOpen(false)}
                  className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-semibold text-xs rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isResettingUsers}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {isResettingUsers ? 'Mereset...' : 'Eksekusi Reset User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation modal for Per-Event Reset */}
      {isResetModalOpen && selectedEvent && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-neutral-900 border border-rose-700/70 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">Konfirmasi Reset Event</h4>
                  <p className="text-[11px] text-neutral-400">Auto-snapshot backup dibuat otomatis sebelum reset.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs space-y-1.5">
              <p className="font-bold text-white">{selectedEvent.title}</p>
              <ul className="text-neutral-300 space-y-0.5 list-disc list-inside">
                {resetParticipants && (
                  <li>Peserta &amp; Tiket QR: <span className="font-mono text-rose-300">{selectedEvent.participantsCount}</span> data</li>
                )}
                {resetJudging && (
                  <li>Penjurian: <span className="font-mono text-rose-300">{selectedEvent.judgingEntriesCount}</span> entri, <span className="font-mono text-rose-300">{selectedEvent.judgingScoresCount}</span> skor, <span className="font-mono text-rose-300">{selectedEvent.judgingCertificatesCount}</span> sertifikat</li>
                )}
                {resetJastip && (
                  <li>Jastip Event: <span className="font-mono text-rose-300">{selectedEvent.jastipOrdersCount}</span> order, <span className="font-mono text-rose-300">{selectedEvent.jastipComplaintsCount}</span> komplain</li>
                )}
                {resetJudgingAuditLogs && (
                  <li>Audit Log Juri: <span className="font-mono text-rose-300">{selectedEvent.judgingAuditLogsCount}</span> log</li>
                )}
              </ul>
            </div>

            <form onSubmit={handleConfirmEventReset} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  PIN Admin Utama *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  autoFocus
                  required
                  value={resetPinInput}
                  onChange={(e) => setResetPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Masukkan 8 digit PIN"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Ketik <span className="font-mono text-rose-400">RESET</span> untuk konfirmasi *
                </label>
                <input
                  type="text"
                  required
                  value={resetConfirmInput}
                  onChange={(e) => setResetConfirmInput(e.target.value)}
                  placeholder="RESET"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white uppercase focus:outline-none focus:border-rose-500"
                />
              </div>

              {resetModalError && (
                <p className="text-xs text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{resetModalError}</span>
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(false)}
                  className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-semibold text-xs rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isResettingEvent}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {isResettingEvent ? 'Mereset...' : 'Eksekusi Reset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation modal for Snapshot Restore */}
      {restoreTargetFile && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-neutral-900 border border-amber-700/70 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">Restore Snapshot Server</h4>
                  <p className="text-[11px] text-neutral-400">Snapshot pengaman dibuat otomatis sebelum restore.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRestoreTargetFile(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs">
              <p className="text-neutral-400">Memulihkan database dari file:</p>
              <p className="font-mono font-bold text-amber-300 mt-1 break-all">{restoreTargetFile}</p>
            </div>

            <form onSubmit={handleConfirmRestoreSnapshot} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  PIN Admin Utama *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  autoFocus
                  required
                  value={restorePinInput}
                  onChange={(e) => setRestorePinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Masukkan 8 digit PIN"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Ketik <span className="font-mono text-amber-400">RESTORE</span> untuk konfirmasi *
                </label>
                <input
                  type="text"
                  required
                  value={restoreConfirmInput}
                  onChange={(e) => setRestoreConfirmInput(e.target.value)}
                  placeholder="RESTORE"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white uppercase focus:outline-none focus:border-amber-500"
                />
              </div>

              {restoreModalError && (
                <p className="text-xs text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{restoreModalError}</span>
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRestoreTargetFile(null)}
                  className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-semibold text-xs rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isRestoringSnapshot}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-extrabold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {isRestoringSnapshot ? 'Memulihkan...' : 'Verifikasi & Restore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PIN confirmation modal for Full Backup */}
      {isFullModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-neutral-900 border border-amber-700/60 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">Konfirmasi Backup Lengkap</h4>
                  <p className="text-[11px] text-neutral-400">File ini berisi data sensitif server.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFullModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDownloadFullBackup} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  PIN Admin Utama *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  autoFocus
                  required
                  value={fullPinInput}
                  onChange={(e) => {
                    setFullPinInput(e.target.value.replace(/\D/g, ''));
                    if (fullPinError) setFullPinError(null);
                  }}
                  placeholder="Masukkan 8 digit PIN"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {fullPinError && (
                <p className="text-xs text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fullPinError}</span>
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsFullModalOpen(false)}
                  className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-semibold text-xs rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isDownloadingFull}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-extrabold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {isDownloadingFull ? 'Mengunduh...' : 'Verifikasi & Unduh'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
