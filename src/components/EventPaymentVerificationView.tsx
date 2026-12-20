import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  Eye,
  Clock,
  Receipt,
  Users,
  Calendar,
  MapPin,
  Phone,
  X,
  AlertTriangle,
  Ticket,
  Image as ImageIcon,
  ShieldCheck,
  QrCode
} from 'lucide-react';
import { EventPaymentAdminRecord, EventPaymentStatus } from '../types/forum';
import { getPaymentStatusLabel } from '../utils/eventTicket';
import { BarcodeScannerModal, prewarmCameraStream } from './BarcodeScannerModal';
import { TicketVerificationModal } from './TicketVerificationModal';

interface EventPaymentVerificationViewProps {
  adminToken: string;
  onVerified?: () => void;
}

function formatDateTimeId(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }) + ' WIB';
}

export const EventPaymentVerificationView: React.FC<EventPaymentVerificationViewProps> = ({
  adminToken,
  onVerified
}) => {
  const [records, setRecords] = useState<EventPaymentAdminRecord[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    pending_verification: 0,
    paid: 0,
    rejected: 0,
    unpaid: 0,
    totalPaidAmount: 0
  });
  const [statusFilter, setStatusFilter] = useState<'all' | EventPaymentStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Proof Lightbox
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [previewProofCaption, setPreviewProofCaption] = useState<string>('');

  // Reject Reason Modal
  const [rejectTarget, setRejectTarget] = useState<EventPaymentAdminRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [processingKey, setProcessingKey] = useState<string | null>(null);

  // Barcode Scanner & Verification
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [verifyCode, setVerifyCode] = useState<string | null>(null);

  const isFetchingRef = useRef(false);

  const fetchPayments = useCallback(
    async (silent = false, manual = false) => {
      if (!adminToken) return;
      if (silent && isFetchingRef.current) return;
      isFetchingRef.current = true;
      if (!silent) {
        setIsLoading(true);
        setErrorMsg(null);
      }
      try {
        const params = new URLSearchParams();
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (searchTerm.trim()) params.set('search', searchTerm.trim());
        params.set('_ts', String(Date.now()));

        const res = await fetch(`/api/admin/event-payments?${params.toString()}`, {
          headers: { 'x-admin-token': adminToken },
          cache: 'no-store'
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (!silent) setErrorMsg(data.error || 'Gagal memuat daftar pembayaran event.');
          return;
        }
        setRecords(Array.isArray(data.records) ? data.records : []);
        if (data.counts) setCounts(data.counts);
        if (manual) {
          setFeedbackMsg('Data pembayaran event berhasil dimuat ulang.');
          setTimeout(() => setFeedbackMsg(null), 3000);
        }
      } catch {
        if (!silent) setErrorMsg('Gagal terhubung ke server verifikasi pembayaran.');
      } finally {
        isFetchingRef.current = false;
        if (!silent) setIsLoading(false);
      }
    },
    [adminToken, statusFilter, searchTerm]
  );

  useEffect(() => {
    fetchPayments(false);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchPayments(true);
    }, 15000);
    return () => clearInterval(interval);
  }, [fetchPayments]);

  const handleApprove = async (rec: EventPaymentAdminRecord) => {
    const key = `${rec.postId}:${rec.participant.userId}`;
    setProcessingKey(key);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(
        `/api/admin/event-payments/${encodeURIComponent(rec.postId)}/${encodeURIComponent(rec.participant.userId)}/verify`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({ action: 'approve' })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyetujui pembayaran.');
        return;
      }
      setFeedbackMsg(
        `Pembayaran ${rec.participant.farmName || rec.participant.userName} disetujui (Lunas). No. Registrasi: ${data.participant?.registrationNumber || ''} · E-Ticket: ${data.participant?.ticketCode || ''}`
      );
      await fetchPayments(true);
      onVerified?.();
    } catch {
      setErrorMsg('Gagal menghubungi server untuk menyetujui pembayaran.');
    } finally {
      setProcessingKey(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const cleanReason = rejectReason.trim();
    if (!cleanReason) {
      setRejectError('Alasan penolakan wajib diisi.');
      return;
    }

    const key = `${rejectTarget.postId}:${rejectTarget.participant.userId}`;
    setProcessingKey(key);
    setRejectError(null);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(
        `/api/admin/event-payments/${encodeURIComponent(rejectTarget.postId)}/${encodeURIComponent(rejectTarget.participant.userId)}/verify`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({ action: 'reject', rejectionReason: cleanReason })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setRejectError(data.error || 'Gagal menolak pembayaran.');
        return;
      }
      setFeedbackMsg(
        `Pembayaran ${rejectTarget.participant.farmName || rejectTarget.participant.userName} ditolak dengan alasan: "${cleanReason}".`
      );
      setRejectTarget(null);
      setRejectReason('');
      await fetchPayments(true);
      onVerified?.();
    } catch {
      setRejectError('Gagal menghubungi server untuk menolak pembayaran.');
    } finally {
      setProcessingKey(null);
    }
  };

  const renderPaymentBadge = (status?: EventPaymentStatus) => {
    const label = getPaymentStatusLabel(status);
    if (status === 'paid') {
      return (
        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
          {label}
        </span>
      );
    }
    if (status === 'pending_verification') {
      return (
        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
          {label}
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/40">
          {label}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-neutral-800 text-neutral-300 border border-neutral-700">
        {label}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span>Verifikasi Pembayaran Event</span>
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Periksa bukti transfer pendaftaran event resmi, setujui untuk menerbitkan tiket &amp; QR Code, atau tolak disertai alasan.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              prewarmCameraStream();
              setIsScannerOpen(true);
            }}
            className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan Barcode</span>
          </button>
          <button
            type="button"
            onClick={() => void fetchPayments(false, true)}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-emerald-500 text-neutral-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-400' : 'text-emerald-400'}`} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider block">
              Total Pendaftaran
            </span>
            <p className="text-2xl font-black text-white font-mono mt-0.5 tabular-nums">{counts.total}</p>
          </div>
          <Users className="w-5 h-5 text-neutral-400" />
        </div>

        <div className="bg-neutral-950/90 border border-amber-500/30 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-amber-400 uppercase tracking-wider block">
              Menunggu Verifikasi
            </span>
            <p className="text-2xl font-black text-amber-300 font-mono mt-0.5 tabular-nums">
              {counts.pending_verification}
            </p>
          </div>
          <Clock className="w-5 h-5 text-amber-400" />
        </div>

        <div className="bg-neutral-950/90 border border-emerald-500/30 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider block">
              Lunas / Terbit Tiket
            </span>
            <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5 tabular-nums">{counts.paid}</p>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider block">
              Total Dana Lunas
            </span>
            <p className="text-lg sm:text-xl font-black text-emerald-400 font-mono mt-0.5 tabular-nums">
              Rp {counts.totalPaidAmount.toLocaleString('id-ID')}
            </p>
          </div>
          <Receipt className="w-5 h-5 text-emerald-400" />
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-3.5 bg-neutral-950/80 border border-neutral-800 rounded-2xl flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama peserta, farm, event, nomor registrasi, atau morph gecko..."
            className="w-full min-h-[42px] pl-10 pr-4 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {([
            { id: 'all', label: `Semua (${counts.total})` },
            { id: 'pending_verification', label: `Menunggu Verifikasi (${counts.pending_verification})` },
            { id: 'paid', label: `Lunas (${counts.paid})` },
            { id: 'rejected', label: `Ditolak (${counts.rejected})` },
            { id: 'unpaid', label: `Belum Dibayar (${counts.unpaid})` }
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                statusFilter === tab.id
                  ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                  : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedbackMsg && (
        <div className="p-3 bg-emerald-950/70 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-justify">{feedbackMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-950/60 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Registrations List */}
      {records.length === 0 ? (
        <div className="p-10 text-center bg-neutral-950/70 border border-neutral-800 rounded-2xl text-xs text-neutral-400 space-y-2">
          <Receipt className="w-9 h-9 text-neutral-600 mx-auto" />
          <p>Belum ada data pendaftaran &amp; pembayaran event pada filter ini.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((rec) => {
            const p = rec.participant;
            const status = p.paymentStatus || 'unpaid';
            const geckos = p.geckos || [];
            const proofSrc = p.paymentProofUrl || p.paymentProof;
            const key = `${rec.postId}:${p.userId}`;
            const isBusy = processingKey === key;

            return (
              <div
                key={key}
                className="p-4 rounded-2xl bg-neutral-950/85 border border-neutral-800 space-y-3"
              >
                {/* Top Row: Event Name + Payment Status + Total */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-neutral-800/80">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {renderPaymentBadge(status)}
                      <span className="text-xs font-bold text-emerald-400 truncate">
                        {rec.eventTitle}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-emerald-400" />
                        <span>{rec.eventDate || '-'}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-emerald-400" />
                        <span>Dikirim: {formatDateTimeId(p.paymentSubmittedAt || p.registeredAt)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-[11px] text-neutral-400">
                      Total Tagihan ({geckos.length} Gecko)
                    </div>
                    <div className="text-base font-black font-mono text-emerald-400 tabular-nums">
                      Rp {Number(p.totalAmount || 0).toLocaleString('id-ID')}
                    </div>
                  </div>
                </div>

                {/* Participant Identity & Payment Method */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-neutral-900/80 border border-neutral-800/80 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Identitas Peserta
                    </div>
                    <div className="font-bold text-white">
                      {p.farmName ? `${p.farmName} (${p.userName})` : p.userName}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-300">
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-emerald-400" />
                        <span>{p.phone || '-'}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-emerald-400" />
                        <span>{p.city || '-'}</span>
                      </span>
                    </div>
                    {status === 'paid' && (p.registrationNumber || p.ticketCode) && (
                      <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono font-bold flex items-center gap-1">
                          <Ticket className="w-3 h-3" />
                          <span>{p.registrationNumber || '-'}</span>
                        </span>
                        {p.ticketCode && (
                          <span className="px-2 py-0.5 rounded bg-neutral-950 text-neutral-200 border border-neutral-700 font-mono">
                            {p.ticketCode}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-900/80 border border-neutral-800/80 flex items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Metode &amp; Bukti Transfer
                      </div>
                      <div className="font-semibold text-white">
                        {p.paymentMethod === 'bank' ? `Transfer Bank ${p.bankName || 'Bank'}` : 'QRIS GeckoHub.Id'}
                      </div>
                      {p.paymentAccountSender && (
                        <div className="text-[11px] text-neutral-400 break-words">
                          {/via jastip:/i.test(p.paymentAccountSender)
                            ? p.paymentAccountSender
                            : `Pengirim: ${p.paymentAccountSender}`}
                        </div>
                      )}
                      {p.paymentVerifiedAt && (
                        <div className="text-[11px] text-emerald-400">
                          Disetujui: {formatDateTimeId(p.paymentVerifiedAt)}
                        </div>
                      )}
                      {status === 'rejected' && p.paymentRejectionReason && (
                        <div className="text-[11px] text-rose-300">
                          Alasan ditolak: {p.paymentRejectionReason}
                        </div>
                      )}
                    </div>

                    {proofSrc ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewProofUrl(proofSrc);
                          setPreviewProofCaption(
                            `Bukti Pembayaran · ${p.farmName || p.userName} · ${rec.eventTitle}`
                          );
                        }}
                        className="shrink-0 flex flex-col items-center gap-1 p-1.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 hover:border-emerald-500/60 cursor-pointer transition-colors"
                        title="Klik untuk membuka foto bukti transfer"
                      >
                        <img
                          src={proofSrc}
                          alt="Bukti Transfer"
                          className="w-14 h-14 rounded-lg object-cover"
                        />
                        <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                          <Eye className="w-3 h-3" />
                          <span>Zoom Foto</span>
                        </span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-neutral-500 flex items-center gap-1 shrink-0">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Belum ada bukti</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Geckos List */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-neutral-300">
                    Daftar Gecko Didaftarkan ({geckos.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {geckos.map((g, idx) => (
                      <div
                        key={g.id || idx}
                        className="px-3 py-2 rounded-xl bg-neutral-900/70 border border-neutral-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">
                            {idx + 1}. {g.geckoName} · {g.morph}
                          </div>
                          <div className="text-[10px] text-neutral-400">
                            {g.species} · {g.sex}
                            {g.weight ? ` · ${g.weight}` : ''}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold shrink-0">
                          {g.eventClass}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Verification Actions */}
                {status !== 'paid' && (
                  <div className="pt-2.5 border-t border-neutral-800/80 flex flex-col gap-2 w-full">
                    <button
                      type="button"
                      disabled={isBusy || !proofSrc}
                      onClick={() => handleApprove(rec)}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <span>{isBusy ? 'Memproses...' : 'Setujui & Terbitkan Tiket'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectTarget(rec);
                        setRejectReason('');
                        setRejectError(null);
                      }}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <span>Tolak Pembayaran</span>
                    </button>
                  </div>
                )}
                {status === 'paid' && p.ticketCode && (
                  <div className="pt-2 border-t border-neutral-800 flex items-center justify-end gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setVerifyCode(p.ticketCode || null)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Verifikasi / Check-In Barcode</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Payment Proof Image Lightbox */}
      {previewProofUrl && (
        <div
          className="fixed inset-0 z-70 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          onClick={() => setPreviewProofUrl(null)}
        >
          <div
            className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3.5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white truncate">{previewProofCaption}</span>
              <button
                type="button"
                onClick={() => setPreviewProofUrl(null)}
                className="p-1.5 rounded-lg bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-black flex items-center justify-center max-h-[78vh] overflow-auto">
              <img
                src={previewProofUrl}
                alt={previewProofCaption}
                className="max-h-[72vh] max-w-full object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-70 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-rose-400" />
                <h4 className="text-sm font-bold text-white">Tolak Pembayaran Event</h4>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 space-y-1">
              <div className="font-bold text-white">
                {rejectTarget.participant.farmName || rejectTarget.participant.userName}
              </div>
              <div>
                {rejectTarget.eventTitle} · Rp{' '}
                {Number(rejectTarget.participant.totalAmount || 0).toLocaleString('id-ID')}
              </div>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Alasan Penolakan *
                </label>
                <textarea
                  required
                  rows={3}
                  autoFocus
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Nominal transfer kurang, foto bukti buram, atau dana belum masuk..."
                  className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 resize-none"
                />
              </div>

              {rejectError && <p className="text-xs text-rose-400 font-medium">{rejectError}</p>}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={Boolean(processingKey)}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {processingKey ? 'Memproses...' : 'Konfirmasi Tolak'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onDetected={(decodedValue) => {
          setIsScannerOpen(false);
          setVerifyCode(decodedValue);
        }}
      />

      <TicketVerificationModal
        scannedCode={verifyCode}
        onClose={() => setVerifyCode(null)}
        adminToken={adminToken}
        onTicketUpdated={() => {
          fetchPayments(true);
          onVerified?.();
        }}
      />
    </div>
  );
};
