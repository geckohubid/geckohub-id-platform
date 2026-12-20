import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ClipboardList,
  Flag,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X,
  XCircle
} from 'lucide-react';
import { LiveModerationAuditLog, LiveUserBlock, LiveUserReport } from '../types/live';

interface AdminLiveModerationViewProps {
  adminToken: string;
}

interface LiveModerationSummary {
  pendingReports: number;
  totalReports: number;
  activeBlocks: number;
  auditCount: number;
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

export const AdminLiveModerationView: React.FC<AdminLiveModerationViewProps> = ({ adminToken }) => {
  const [subTab, setSubTab] = useState<'reports' | 'blocks' | 'audit'>('reports');
  const [reportFilter, setReportFilter] = useState<'pending' | 'all'>('pending');
  const [reports, setReports] = useState<LiveUserReport[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<LiveUserBlock[]>([]);
  const [auditLogs, setAuditLogs] = useState<LiveModerationAuditLog[]>([]);
  const [summary, setSummary] = useState<LiveModerationSummary>({
    pendingReports: 0,
    totalReports: 0,
    activeBlocks: 0,
    auditCount: 0
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const [reviewingReport, setReviewingReport] = useState<{
    report: LiveUserReport;
    actionType: 'block_live' | 'resolve' | 'dismiss';
  } | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  const fetchModeration = useCallback(
    async (showFeedback = false) => {
      if (!adminToken) return;
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch('/api/admin/live-moderation', {
          cache: 'no-store',
          headers: { 'x-admin-token': adminToken }
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setErrorMsg(data.error || 'Gagal memuat data moderasi Live Video.');
          return;
        }
        setReports(Array.isArray(data.reports) ? data.reports : []);
        setBlockedUsers(Array.isArray(data.blockedUsers) ? data.blockedUsers : []);
        setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
        if (data.summary) setSummary(data.summary);
        if (showFeedback) {
          setRefreshNotice('Data moderasi Live Video berhasil dimuat ulang.');
          setTimeout(() => setRefreshNotice(null), 2500);
        }
      } catch {
        setErrorMsg('Gagal terhubung ke server untuk memuat moderasi Live Video.');
      } finally {
        setIsLoading(false);
      }
    },
    [adminToken]
  );

  useEffect(() => {
    void fetchModeration();
  }, [fetchModeration]);

  const handleConfirmReviewReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingReport || !adminToken || actionBusyId) return;
    const { report, actionType } = reviewingReport;
    setActionBusyId(report.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/live-reports/${encodeURIComponent(report.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          actionType,
          status: actionType === 'dismiss' ? 'dismissed' : 'resolved',
          adminNote: adminNoteInput.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memproses laporan Live Video.');
        return;
      }
      setReviewingReport(null);
      setAdminNoteInput('');
      void fetchModeration();
    } catch {
      setErrorMsg('Gagal menghubungi server.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleLiftBlock = async (block: LiveUserBlock) => {
    if (!adminToken || actionBusyId || !block.isActive) return;
    setActionBusyId(block.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/live-blocks/${encodeURIComponent(block.id)}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal membuka blokir pengguna.');
        return;
      }
      void fetchModeration();
    } catch {
      setErrorMsg('Gagal menghubungi server saat mencabut blokir.');
    } finally {
      setActionBusyId(null);
    }
  };

  const visibleReports =
    reportFilter === 'pending' ? reports.filter((r) => r.status === 'pending') : reports;

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-amber-300 uppercase tracking-wider">
              Laporan Pending
            </span>
            <p className="text-xl font-black text-amber-300 font-mono mt-0.5">{summary.pendingReports}</p>
          </div>
          <Flag className="w-5 h-5 text-amber-300" />
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
              Total Laporan
            </span>
            <p className="text-xl font-black text-white font-mono mt-0.5">{summary.totalReports}</p>
          </div>
          <ShieldAlert className="w-5 h-5 text-white" />
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-rose-400 uppercase tracking-wider">
              Blokir Aktif
            </span>
            <p className="text-xl font-black text-rose-400 font-mono mt-0.5">{summary.activeBlocks}</p>
          </div>
          <Ban className="w-5 h-5 text-rose-400" />
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider">
              Audit Log Live
            </span>
            <p className="text-xl font-black text-emerald-400 font-mono mt-0.5">{summary.auditCount}</p>
          </div>
          <ClipboardList className="w-5 h-5 text-emerald-400" />
        </div>
      </div>

      {/* Sub-navigation & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full p-1.5 rounded-xl bg-neutral-950 border border-neutral-800 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('reports')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer transition-colors ${
              subTab === 'reports'
                ? 'bg-rose-600 text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <span>Laporan Pengguna ({summary.totalReports})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('blocks')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer transition-colors ${
              subTab === 'blocks'
                ? 'bg-rose-600 text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <span>Pengguna Diblokir ({blockedUsers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`col-span-2 justify-self-center min-h-[38px] px-5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer transition-colors ${
              subTab === 'audit'
                ? 'bg-emerald-500 text-neutral-950'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <span>Audit Log Live</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'reports' && (
            <div className="inline-flex items-center rounded-xl bg-neutral-950 border border-neutral-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setReportFilter('pending')}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  reportFilter === 'pending'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Pending ({summary.pendingReports})
              </button>
              <button
                type="button"
                onClick={() => setReportFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  reportFilter === 'all'
                    ? 'bg-neutral-800 text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Semua ({summary.totalReports})
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void fetchModeration(true)}
            disabled={isLoading}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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

      {isLoading && reports.length === 0 && blockedUsers.length === 0 && auditLogs.length === 0 ? (
        <div className="py-12 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
          <Loader2 className="w-6 h-6 text-rose-400 animate-spin mx-auto" />
          <p className="text-xs text-neutral-400">Memuat data moderasi Live Video...</p>
        </div>
      ) : subTab === 'reports' ? (
        visibleReports.length === 0 ? (
          <div className="py-12 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-emerald-500/70 mx-auto" />
            <p className="text-sm font-bold text-neutral-200">
              {reportFilter === 'pending'
                ? 'Tidak ada laporan Live pending saat ini'
                : 'Belum ada laporan pengguna Live'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleReports.map((rep) => (
              <div
                key={rep.id}
                className={`rounded-2xl bg-neutral-950 border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  rep.status === 'pending' ? 'border-amber-500/40' : 'border-neutral-800'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {rep.status === 'pending' ? (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-extrabold">
                        Pending
                      </span>
                    ) : rep.status === 'resolved' ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-extrabold">
                        Selesai
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-400 font-bold">
                        Diabaikan
                      </span>
                    )}
                    <span className="text-neutral-500 font-mono">{formatDateId(rep.createdAt)}</span>
                    <span className="text-neutral-600">·</span>
                    <span className="text-neutral-300 font-semibold truncate">{rep.streamTitle}</span>
                  </div>

                  <p className="text-sm font-black text-white">
                    Terlapor: <span className="text-rose-400">{rep.reportedUserName}</span>
                  </p>
                  <p className="text-xs text-neutral-300">
                    <span className="text-neutral-400">Alasan laporan:</span> {rep.reason}
                  </p>
                  {rep.commentText && (
                    <p className="text-xs text-neutral-300 bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1.5">
                      Komentar: &ldquo;{rep.commentText}&rdquo;
                    </p>
                  )}
                  <p className="text-[11px] text-neutral-400">
                    Pelapor: {rep.reporterName} ({rep.reporterRole})
                    {rep.actionTaken ? ` · Tindakan: ${rep.actionTaken}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rep.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingReport({ report: rep, actionType: 'block_live' });
                          setAdminNoteInput(rep.reason);
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Blokir dari Live</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingReport({ report: rep, actionType: 'resolve' });
                          setAdminNoteInput('');
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tandai Selesai</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingReport({ report: rep, actionType: 'dismiss' });
                          setAdminNoteInput('');
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Abaikan</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : subTab === 'blocks' ? (
        blockedUsers.length === 0 ? (
          <div className="py-12 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
            <Ban className="w-8 h-8 text-neutral-600 mx-auto" />
            <p className="text-sm font-bold text-neutral-300">Belum ada riwayat pemblokiran Live</p>
          </div>
        ) : (
          <div className="space-y-3">
            {blockedUsers.map((blk) => (
              <div
                key={blk.id}
                className={`rounded-2xl bg-neutral-950 border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  blk.isActive ? 'border-rose-500/40' : 'border-neutral-800 opacity-75'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {blk.isActive ? (
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 font-extrabold">
                        Blokir Aktif
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-400 font-bold">
                        Blokir Dicabut
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300 font-semibold">
                      Oleh {blk.blockedByRole === 'admin' ? 'Admin Utama' : 'Host Live'}: {blk.blockedByName}
                    </span>
                    <span className="text-neutral-500 font-mono">{formatDateId(blk.createdAt)}</span>
                  </div>
                  <p className="text-sm font-black text-white">{blk.targetUserName}</p>
                  <p className="text-xs text-neutral-400">
                    Alasan: {blk.reason} {blk.streamTitle ? `· Room: ${blk.streamTitle}` : ''}
                  </p>
                </div>

                {blk.isActive && (
                  <button
                    type="button"
                    disabled={actionBusyId === blk.id}
                    onClick={() => void handleLiftBlock(blk)}
                    className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>{actionBusyId === blk.id ? 'Memproses...' : 'Buka Blokir'}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      ) : auditLogs.length === 0 ? (
        <div className="py-12 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
          <ClipboardList className="w-8 h-8 text-neutral-600 mx-auto" />
          <p className="text-sm font-bold text-neutral-300">Belum ada Audit Log Live Video</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl bg-neutral-950 border border-neutral-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 font-mono text-emerald-400 font-bold">
                    {log.action}
                  </span>
                  <span className="font-bold text-white">
                    {log.actorName} ({log.actorRole})
                  </span>
                  {log.streamTitle && <span className="text-neutral-400 truncate">· {log.streamTitle}</span>}
                </div>
                <p className="text-neutral-300">{log.detail}</p>
              </div>
              <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                {formatDateId(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Confirmation Dialog for Report Action */}
      {reviewingReport && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmReviewReport}
            className="w-full max-w-md rounded-2xl bg-neutral-900 border border-neutral-700 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-black text-white">
                {reviewingReport.actionType === 'block_live'
                  ? 'Blokir Pengguna dari Live Video'
                  : reviewingReport.actionType === 'resolve'
                  ? 'Tandai Laporan Selesai'
                  : 'Abaikan Laporan'}
              </h3>
              <button
                type="button"
                onClick={() => setReviewingReport(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs space-y-1">
              <p className="font-bold text-white">{reviewingReport.report.reportedUserName}</p>
              <p className="text-neutral-400">{reviewingReport.report.reason}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                Catatan Admin Utama (Opsional)
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={adminNoteInput}
                onChange={(e) => setAdminNoteInput(e.target.value)}
                placeholder="Tulis catatan keputusan moderasi..."
                className="w-full p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewingReport(null)}
                className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={Boolean(actionBusyId)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                  reviewingReport.actionType === 'block_live'
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950'
                }`}
              >
                {actionBusyId ? 'Memproses...' : 'Konfirmasi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
