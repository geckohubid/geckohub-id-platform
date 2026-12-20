import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileVideo,
  HardDrive,
  Heart,
  Loader2,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { LiveRecording } from '../types/live';

interface AdminLiveRecordingsViewProps {
  adminToken: string;
}

interface RecordingSummary {
  total: number;
  ready: number;
  processing: number;
  failed: number;
  hidden: number;
  totalBytes: number;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(secondsTotal: number): string {
  const mins = Math.floor(secondsTotal / 60);
  const secs = secondsTotal % 60;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(remMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(remMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDateId(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const AdminLiveRecordingsView: React.FC<AdminLiveRecordingsViewProps> = ({ adminToken }) => {
  const [recordings, setRecordings] = useState<LiveRecording[]>([]);
  const [summary, setSummary] = useState<RecordingSummary>({
    total: 0,
    ready: 0,
    processing: 0,
    failed: 0,
    hidden: 0,
    totalBytes: 0
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'processing' | 'failed' | 'hidden'>('all');

  const [replayingRec, setReplayingRec] = useState<LiveRecording | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [editingPolicyRec, setEditingPolicyRec] = useState<LiveRecording | null>(null);
  const [policyHiddenInput, setPolicyHiddenInput] = useState(false);
  const [policyNoteInput, setPolicyNoteInput] = useState('');
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  const fetchAdminRecordings = useCallback(
    async (showFeedback = false) => {
      if (!adminToken) return;
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch('/api/admin/live-recordings', {
          cache: 'no-store',
          headers: { 'x-admin-token': adminToken }
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setErrorMsg(data.error || 'Gagal memuat daftar rekaman Live Video.');
          return;
        }
        setRecordings(Array.isArray(data.recordings) ? data.recordings : []);
        if (data.summary) setSummary(data.summary);
        if (showFeedback) {
          setRefreshNotice('Daftar rekaman Live Video berhasil dimuat ulang.');
          setTimeout(() => setRefreshNotice(null), 2500);
        }
      } catch {
        setErrorMsg('Gagal terhubung ke server untuk memuat rekaman Live Video.');
      } finally {
        setIsLoading(false);
      }
    },
    [adminToken]
  );

  useEffect(() => {
    void fetchAdminRecordings();
  }, [fetchAdminRecordings]);

  useEffect(() => {
    if (!recordings.some((r) => r.status === 'processing')) return;
    const timer = setInterval(() => {
      void fetchAdminRecordings();
    }, 3000);
    return () => clearInterval(timer);
  }, [fetchAdminRecordings, recordings]);

  const filteredRecordings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return recordings.filter((rec) => {
      if (statusFilter === 'ready' && rec.status !== 'ready') return false;
      if (statusFilter === 'processing' && rec.status !== 'processing') return false;
      if (statusFilter === 'failed' && rec.status !== 'failed') return false;
      if (statusFilter === 'hidden' && !rec.isHiddenByAdmin) return false;
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.hostFarmName.toLowerCase().includes(q) ||
        rec.hostName.toLowerCase().includes(q) ||
        (rec.hostUniqueCode && rec.hostUniqueCode.toLowerCase().includes(q))
      );
    });
  }, [recordings, searchTerm, statusFilter]);

  const handleDownloadMp4 = async (rec: LiveRecording) => {
    if (rec.status !== 'ready' || !adminToken || downloadingId) return;
    setDownloadingId(rec.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/live/recordings/${encodeURIComponent(rec.id)}/download`, {
        method: 'GET',
        headers: { 'x-admin-token': adminToken }
      });
      if (!res.ok) {
        let msg = 'Gagal mengunduh file MP4 rekaman.';
        try {
          const errData = await res.json();
          if (errData?.error) msg = errData.error;
        } catch {}
        setErrorMsg(msg);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const slug =
        rec.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 48) || 'live-geckohub';
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `GeckoHub-${slug}.mp4`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch {}
      }, 4000);
    } catch {
      setErrorMsg('Gangguan jaringan saat mengunduh file MP4.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleOpenPolicyModal = (rec: LiveRecording) => {
    setEditingPolicyRec(rec);
    setPolicyHiddenInput(!rec.isHiddenByAdmin);
    setPolicyNoteInput(rec.adminNote || '');
    setErrorMsg(null);
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPolicyRec || !adminToken || isSavingPolicy) return;
    setIsSavingPolicy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/live-recordings/${encodeURIComponent(editingPolicyRec.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          isHiddenByAdmin: policyHiddenInput,
          adminNote: policyNoteInput.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan kebijakan rekaman.');
        return;
      }
      setEditingPolicyRec(null);
      void fetchAdminRecordings();
    } catch {
      setErrorMsg('Gagal menghubungi server.');
    } finally {
      setIsSavingPolicy(false);
    }
  };

  const handleDeleteRecording = async (recId: string) => {
    if (!adminToken || deletingId) return;
    setDeletingId(recId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/live/recordings/${encodeURIComponent(recId)}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus rekaman.');
        return;
      }
      if (replayingRec?.id === recId) setReplayingRec(null);
      setConfirmDeleteId(null);
      void fetchAdminRecordings();
    } catch {
      setErrorMsg('Gagal menghubungi server saat menghapus rekaman.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
              Total Rekaman
            </span>
            <p className="text-xl font-black text-white font-mono mt-0.5">{summary.total}</p>
          </div>
          <FileVideo className="w-5 h-5 text-white" />
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider">
              Berhasil Disimpan
            </span>
            <p className="text-xl font-black text-emerald-400 font-mono mt-0.5">{summary.ready}</p>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-amber-300 uppercase tracking-wider">
              Proses / Gagal
            </span>
            <p className="text-xl font-black text-amber-300 font-mono mt-0.5">
              {summary.processing} / {summary.failed}
            </p>
          </div>
          <AlertCircle className="w-5 h-5 text-amber-300" />
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
              Penyimpanan MP4
            </span>
            <p className="text-xl font-black text-white font-mono mt-0.5">
              {formatBytes(summary.totalBytes)}
            </p>
          </div>
          <HardDrive className="w-5 h-5 text-white" />
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari judul siaran, nama farm, breeder, atau kode akun..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs font-semibold text-neutral-200 focus:outline-none focus:border-rose-500 cursor-pointer"
          >
            <option value="all">Semua Status ({summary.total})</option>
            <option value="ready">Berhasil Disimpan ({summary.ready})</option>
            <option value="processing">Sedang Memproses ({summary.processing})</option>
            <option value="failed">Gagal Diproses ({summary.failed})</option>
            <option value="hidden">Disembunyikan Admin ({summary.hidden})</option>
          </select>

          <button
            type="button"
            onClick={() => void fetchAdminRecordings(true)}
            disabled={isLoading}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {refreshNotice && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{refreshNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Admin Inline MP4 Replay Player */}
      {replayingRec && (
        <div className="rounded-2xl bg-neutral-950 border border-rose-500/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-bold text-rose-400 uppercase tracking-wider">
                <Play className="w-3.5 h-3.5" />
                <span>Tonton Ulang Admin · MP4</span>
              </div>
              <h4 className="text-sm font-black text-white truncate mt-0.5">{replayingRec.title}</h4>
              <p className="text-xs text-neutral-400">
                {replayingRec.hostFarmName} · {formatDuration(replayingRec.durationSeconds)} ·{' '}
                {formatBytes(replayingRec.fileSizeBytes)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {replayingRec.status === 'ready' && (
                <button
                  type="button"
                  onClick={() => void handleDownloadMp4(replayingRec)}
                  disabled={downloadingId === replayingRec.id}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {downloadingId === replayingRec.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Download MP4</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setReplayingRec(null)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <video
            key={replayingRec.id}
            src={`/api/live/recordings/${encodeURIComponent(replayingRec.id)}/stream?adminToken=${encodeURIComponent(adminToken)}`}
            controls
            playsInline
            autoPlay
            className="w-full max-h-[50vh] rounded-xl bg-black border border-neutral-800"
          />
        </div>
      )}

      {/* Recordings Table / Cards */}
      {isLoading && recordings.length === 0 ? (
        <div className="py-12 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
          <Loader2 className="w-6 h-6 text-rose-400 animate-spin mx-auto" />
          <p className="text-xs text-neutral-400">Memuat arsip rekaman Live Video...</p>
        </div>
      ) : filteredRecordings.length === 0 ? (
        <div className="py-12 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
          <FileVideo className="w-8 h-8 text-neutral-600 mx-auto" />
          <p className="text-sm font-bold text-neutral-300">Tidak ada rekaman ditemukan</p>
          <p className="text-xs text-neutral-500">
            Rekaman Live Video dari breeder yang mengaktifkan izin penyimpanan akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecordings.map((rec) => {
            const isReady = rec.status === 'ready';
            const isProcessing = rec.status === 'processing';
            const isFailed = rec.status === 'failed';

            return (
              <div
                key={rec.id}
                className={`rounded-2xl bg-neutral-950 border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  rec.isHiddenByAdmin ? 'border-amber-500/40' : 'border-neutral-800'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {isProcessing && (
                      <span className="inline-flex items-center gap-1 font-extrabold text-amber-300">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sedang Memproses</span>
                      </span>
                    )}
                    {isReady && (
                      <span className="inline-flex items-center gap-1 font-extrabold text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Berhasil Disimpan</span>
                      </span>
                    )}
                    {isFailed && (
                      <span className="inline-flex items-center gap-1 font-extrabold text-rose-400">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Gagal Diproses</span>
                      </span>
                    )}

                    <span className="text-neutral-600">·</span>
                    <span className="font-mono text-neutral-400">
                      {isReady ? `MP4 · ${formatBytes(rec.fileSizeBytes)}` : 'MP4'}
                    </span>
                    <span className="text-neutral-600">·</span>
                    <span className="font-mono text-neutral-400">{formatDuration(rec.durationSeconds)}</span>

                    {rec.isHiddenByAdmin && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
                        Disembunyikan Admin
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-black text-white truncate">{rec.title}</h4>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
                    <span className="font-semibold text-neutral-200">{rec.hostFarmName}</span>
                    <span>Host: {rec.hostName}</span>
                    {rec.hostUniqueCode && (
                      <span className="font-mono text-emerald-400">{rec.hostUniqueCode}</span>
                    )}
                    <span>{formatDateId(rec.createdAt)}</span>
                    {typeof rec.viewerPeakCount === 'number' && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Users className="w-3 h-3" /> {rec.viewerPeakCount}
                      </span>
                    )}
                    {typeof rec.likesCount === 'number' && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Heart className="w-3 h-3 text-rose-400" /> {rec.likesCount}
                      </span>
                    )}
                  </div>

                  {rec.adminNote && (
                    <p className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5 mt-1">
                      Catatan Kebijakan Admin: {rec.adminNote}
                    </p>
                  )}
                  {isFailed && rec.errorMessage && (
                    <p className="text-xs text-rose-300">{rec.errorMessage}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isReady && (
                    <>
                      <button
                        type="button"
                        onClick={() => setReplayingRec(rec)}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Tonton Ulang</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDownloadMp4(rec)}
                        disabled={downloadingId === rec.id}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {downloadingId === rec.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>Download MP4</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenPolicyModal(rec)}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    {rec.isHiddenByAdmin ? (
                      <>
                        <Eye className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Tampilkan</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                        <span>Sembunyikan</span>
                      </>
                    )}
                  </button>

                  {confirmDeleteId === rec.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDeleteRecording(rec.id)}
                        disabled={deletingId === rec.id}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {deletingId === rec.id ? 'Menghapus...' : 'Konfirmasi Hapus'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-2.5 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(rec.id)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-800/70 text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Policy Modal (Hide/Show + Admin Note) */}
      {editingPolicyRec && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleSavePolicy}
            className="w-full max-w-md rounded-2xl bg-neutral-900 border border-neutral-700 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-rose-400" />
                <h3 className="text-sm font-black text-white">Kelola Kebijakan Rekaman</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPolicyRec(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs">
              <p className="font-bold text-white truncate">{editingPolicyRec.title}</p>
              <p className="text-neutral-400 mt-0.5">{editingPolicyRec.hostFarmName}</p>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-neutral-950 border border-neutral-800 cursor-pointer">
              <span className="text-xs font-semibold text-neutral-200">
                Sembunyikan dari Riwayat Live Publik
              </span>
              <input
                type="checkbox"
                checked={policyHiddenInput}
                onChange={(e) => setPolicyHiddenInput(e.target.checked)}
                className="accent-rose-500 w-4 h-4"
              />
            </label>

            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                Catatan Kebijakan Admin (Opsional)
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={policyNoteInput}
                onChange={(e) => setPolicyNoteInput(e.target.value)}
                placeholder="Contoh: Disembunyikan karena melanggar pedoman konten GeckoHub.Id."
                className="w-full p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPolicyRec(null)}
                className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingPolicy}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isSavingPolicy ? 'Menyimpan...' : 'Simpan Kebijakan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
