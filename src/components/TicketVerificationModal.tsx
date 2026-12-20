import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Ticket,
  UserCheck,
  X,
  XCircle
} from 'lucide-react';
import { ForumEventParticipant } from '../types/forum';
import { formatParticipantTicketCodeLabel, getPaymentStatusLabel } from '../utils/eventTicket';
import {
  loadCommitteeBackup,
  restoreMissingCommitteeAccountsToServer
} from '../utils/committeeBackup';
import { CertificateVerificationModal } from './CertificateVerificationModal';
import { StaffSession } from '../types/staff';

function extractScannedCertificate(raw: string | null): { certCode: string; sig?: string } | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/^GH-CERT-[A-Z0-9-]+$/i.test(trimmed)) {
    return { certCode: trimmed.toUpperCase() };
  }
  try {
    const normalized = trimmed.includes('://') ? trimmed : `https://geckohub.id/?${trimmed.replace(/^\?/, '')}`;
    const url = new URL(normalized);
    const cert = url.searchParams.get('cert');
    if (cert && cert.trim()) {
      return {
        certCode: cert.trim().toUpperCase(),
        sig: url.searchParams.get('sig')?.trim() || undefined
      };
    }
  } catch {
    // fallback regex if malformed URL
  }
  const certMatch = trimmed.match(/[?&]cert=([^&#]+)/i);
  if (certMatch && certMatch[1]) {
    const sigMatch = trimmed.match(/[?&]sig=([^&#]+)/i);
    return {
      certCode: decodeURIComponent(certMatch[1]).trim().toUpperCase(),
      sig: sigMatch?.[1] ? decodeURIComponent(sigMatch[1]).trim() : undefined
    };
  }
  return null;
}

interface VerifiedTicketResult {
  success: boolean;
  type: 'event_ticket' | 'user_account';
  valid: boolean;
  signatureValid?: boolean;
  event?: {
    id: string;
    title: string;
    eventDate?: string;
    eventTime?: string;
    eventLocation?: string;
  };
  participant?: ForumEventParticipant;
  account?: {
    id: string;
    name: string;
    farmName?: string;
    username?: string;
    location?: string;
    role?: string;
    uniqueCode?: string;
    isBlacklisted?: boolean;
    rating?: number;
    dealsCount?: number;
  };
  tickets?: Array<{
    eventId: string;
    eventTitle: string;
    eventDate?: string;
    eventTime?: string;
    eventLocation?: string;
    participant: ForumEventParticipant;
  }>;
}

interface TicketVerificationModalProps {
  scannedCode: string | null;
  onClose: () => void;
  adminToken?: string | null;
  committeeToken?: string | null;
  onAdminTokenObtained?: (token: string) => void;
  onStaffAuthenticated?: (session: StaffSession) => void;
  onTicketUpdated?: () => void;
}

function formatWibDateTime(iso?: string): string {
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
      minute: '2-digit',
      second: '2-digit'
    }) + ' WIB'
  );
}

function buildWhatsAppUrl(phone: string, text: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
    ? digits
    : `62${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export const TicketVerificationModal: React.FC<TicketVerificationModalProps> = ({
  scannedCode,
  onClose,
  adminToken: externalAdminToken,
  committeeToken: externalCommitteeToken,
  onAdminTokenObtained,
  onStaffAuthenticated,
  onTicketUpdated
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<VerifiedTicketResult | null>(null);

  const [localAdminToken, setLocalAdminToken] = useState<string | null>(
    externalAdminToken || null
  );
  const [localCommitteeToken, setLocalCommitteeToken] = useState<string | null>(
    externalCommitteeToken || null
  );

  const [showAuthForm, setShowAuthForm] = useState(false);
  const [authRole] = useState<'admin' | 'panitia'>('panitia');
  const [pinInput, setPinInput] = useState('');
  const [committeeUsername, setCommitteeUsername] = useState('');
  const [committeePassword, setCommitteePassword] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pendingCheckInAction, setPendingCheckInAction] = useState<{
    barcode: string;
    action: 'check_in' | 'check_out';
    expectedCurrentStatus: 'not_checked_in' | 'checked_in';
    confirmCheckOut?: boolean;
  } | null>(null);
  const [confirmCheckOutTarget, setConfirmCheckOutTarget] = useState<{
    barcode: string;
    participantName: string;
    registrationNumber?: string;
    ticketCode?: string;
    animalCount: number;
  } | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (externalAdminToken !== undefined) {
      setLocalAdminToken(externalAdminToken);
    }
  }, [externalAdminToken]);

  useEffect(() => {
    if (externalCommitteeToken !== undefined) {
      setLocalCommitteeToken(externalCommitteeToken);
    }
  }, [externalCommitteeToken]);

  const effectiveAdminToken = externalAdminToken || localAdminToken;
  const effectiveCommitteeToken = externalCommitteeToken || localCommitteeToken;
  const hasStaffAuth = Boolean(effectiveAdminToken || effectiveCommitteeToken);

  const verifyCode = useCallback(async (codeToVerify: string) => {
    setLoading(true);
    setErrorMsg(null);
    setActionNotice(null);
    setConfirmCheckOutTarget(null);
    try {
      const res = await fetch(
        `/api/forum/tickets/verify?code=${encodeURIComponent(codeToVerify)}`
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Barcode tidak ditemukan atau tidak valid.');
        setResult(null);
        return;
      }
      setResult(data);
    } catch {
      setErrorMsg('Gagal menghubungi server untuk verifikasi barcode.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const parsedScannedCert = React.useMemo(
    () => extractScannedCertificate(scannedCode),
    [scannedCode]
  );

  useEffect(() => {
    if (!scannedCode || parsedScannedCert) {
      setResult(null);
      setErrorMsg(null);
      setShowAuthForm(false);
      setPendingCheckInAction(null);
      setConfirmCheckOutTarget(null);
      return;
    }
    verifyCode(scannedCode);
  }, [scannedCode, parsedScannedCert, verifyCode]);

  const executeAttendanceAction = async (
    barcodeValue: string,
    action: 'check_in' | 'check_out',
    expectedCurrentStatus: 'not_checked_in' | 'checked_in',
    confirmCheckOut = false,
    tokenOverride?: { adminToken?: string | null; committeeToken?: string | null }
  ) => {
    const useAdminTok = tokenOverride?.adminToken ?? effectiveAdminToken;
    const useCommTok = tokenOverride?.committeeToken ?? effectiveCommitteeToken;
    if (!useAdminTok && !useCommTok) {
      setPendingCheckInAction({
        barcode: barcodeValue,
        action,
        expectedCurrentStatus,
        confirmCheckOut
      });
      setShowAuthForm(true);
      return;
    }
    setIsCheckingIn(true);
    setActionNotice(null);
    setErrorMsg(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (useAdminTok) headers['x-admin-token'] = useAdminTok;
      else if (useCommTok) headers['x-committee-token'] = useCommTok;

      const res = await fetch('/api/forum/tickets/checkin-by-barcode', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          barcode: barcodeValue,
          action,
          confirmCheckOut: action === 'check_out' ? confirmCheckOut : undefined,
          expectedCurrentStatus
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (res.status === 401) {
          if (useAdminTok) setLocalAdminToken(null);
          if (useCommTok) setLocalCommitteeToken(null);
          setPendingCheckInAction({
            barcode: barcodeValue,
            action,
            expectedCurrentStatus,
            confirmCheckOut
          });
          setShowAuthForm(true);
        }
        setErrorMsg(
          data.error ||
            (action === 'check_out'
              ? 'Gagal memperbarui status Check-Out.'
              : 'Gagal memperbarui status Check-In.')
        );
        return;
      }
      setActionNotice(
        action === 'check_in'
          ? `Check-In berhasil untuk tiket ${data.participant?.ticketCode || ''}!`
          : `Check-Out kepulangan berhasil! Status tiket ${data.participant?.ticketCode || ''} kini SUDAH CHECK-OUT.`
      );
      setShowAuthForm(false);
      setPendingCheckInAction(null);
      setConfirmCheckOutTarget(null);
      await verifyCode(barcodeValue);
      onTicketUpdated?.();
    } catch {
      setErrorMsg(
        action === 'check_out'
          ? 'Gagal menghubungi server saat melakukan Check-Out.'
          : 'Gagal menghubungi server saat melakukan Check-In.'
      );
    } finally {
      setIsCheckingIn(false);
    }
  };

  const handleStaffAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    try {
      if (authRole === 'admin') {
        const res = await fetch('/api/admin/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: pinInput.trim() })
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.adminToken) {
          setPinError(data.error || 'PIN Admin salah.');
          return;
        }
        setLocalAdminToken(data.adminToken);
        onAdminTokenObtained?.(data.adminToken);
        onStaffAuthenticated?.({
          role: 'admin',
          token: data.adminToken,
          actorName: 'Admin Utama'
        });
        setPinInput('');
        setShowAuthForm(false);
        if (pendingCheckInAction) {
          await executeAttendanceAction(
            pendingCheckInAction.barcode,
            pendingCheckInAction.action,
            pendingCheckInAction.expectedCurrentStatus,
            Boolean(pendingCheckInAction.confirmCheckOut),
            { adminToken: data.adminToken }
          );
        }
      } else {
        let res = await fetch('/api/committee/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: committeeUsername.trim(),
            password: committeePassword
          })
        });
        let data = await res.json();
        if ((!res.ok || !data.success) && loadCommitteeBackup().length > 0) {
          const restored = await restoreMissingCommitteeAccountsToServer();
          if (restored) {
            res = await fetch('/api/committee/auth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                username: committeeUsername.trim(),
                password: committeePassword
              })
            });
            data = await res.json();
          }
        }
        if (!res.ok || !data.success || !data.committeeToken) {
          setPinError(data.error || 'Username atau password panitia salah.');
          return;
        }
        setLocalCommitteeToken(data.committeeToken);
        onStaffAuthenticated?.({
          role: 'panitia',
          token: data.committeeToken,
          actorName: data.account?.name || committeeUsername.trim(),
          account: data.account || null
        });
        setCommitteePassword('');
        setShowAuthForm(false);
        if (pendingCheckInAction) {
          await executeAttendanceAction(
            pendingCheckInAction.barcode,
            pendingCheckInAction.action,
            pendingCheckInAction.expectedCurrentStatus,
            Boolean(pendingCheckInAction.confirmCheckOut),
            { committeeToken: data.committeeToken }
          );
        }
      }
    } catch {
      setPinError('Gagal memverifikasi akses petugas.');
    }
  };

  if (!scannedCode) return null;

  if (parsedScannedCert) {
    return (
      <CertificateVerificationModal
        certCode={parsedScannedCert.certCode}
        sig={parsedScannedCert.sig}
        onClose={onClose}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-70 bg-black/90 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-neutral-900 border border-emerald-500/40 rounded-2xl overflow-hidden shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 block truncate">
                Barcode GeckoHub.Id
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-full bg-neutral-900 text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {loading ? (
            <div className="py-10 text-center space-y-2">
              <QrCode className="w-10 h-10 text-emerald-400 mx-auto animate-pulse" />
              <p className="text-xs text-neutral-300">Memverifikasi keaslian barcode...</p>
            </div>
          ) : errorMsg && !result ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 space-y-2 text-xs text-rose-200">
              <div className="flex items-center gap-2 font-bold text-rose-300">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>Barcode Tidak Valid / Tidak Ditemukan</span>
              </div>
              <p>{errorMsg}</p>
            </div>
          ) : result?.type === 'event_ticket' && result.participant && result.event ? (
            <>
              {/* Status Banner */}
              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 flex-wrap ${
                  result.valid
                    ? result.participant.checkInStatus === 'checked_out'
                      ? 'bg-yellow-500/15 border-yellow-500/40 text-yellow-200'
                      : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                }`}
              >
                <div className="flex items-start gap-2.5 w-full">
                  {result.valid ? (
                    <ShieldCheck
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        result.participant.checkInStatus === 'checked_out'
                          ? 'text-yellow-400'
                          : 'text-emerald-400'
                      }`}
                    />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="text-xs flex-1 min-w-0">
                    <div className="font-extrabold">
                      {result.valid
                        ? result.participant.checkInStatus === 'checked_out'
                          ? 'E-TICKET VALID · SUDAH CHECK-OUT'
                          : result.participant.checkInStatus === 'checked_in'
                            ? 'E-TICKET VALID · SUDAH CHECK-IN'
                            : 'E-TICKET VALID'
                        : 'E-TICKET BELUM LUNAS'}
                    </div>
                    <div className="text-[11px] opacity-85 space-y-0.5">
                      <p className="text-justify leading-relaxed">
                        Status: {getPaymentStatusLabel(result.participant.paymentStatus)}
                        {result.participant.checkedInAt
                          ? ` · Check-In: ${formatWibDateTime(result.participant.checkedInAt)}${
                              result.participant.checkedInBy
                                ? ` (${result.participant.checkedInBy})`
                                : ''
                            }, Catatan : jika user pakai via jastip, mohon screenshoot barcode GeckoHub.Id kemudian kirim ke WhatsApp Jastiper`
                          : ''}
                      </p>
                      {result.participant.checkedOutAt && (
                        <div>
                          Check-Out: {formatWibDateTime(result.participant.checkedOutAt)}
                          {result.participant.checkedOutBy
                            ? ` (${result.participant.checkedOutBy})`
                            : ''}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                {formatParticipantTicketCodeLabel(result.participant) && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-neutral-300">Kode :</span>
                    <span className="px-2.5 py-1 rounded-lg bg-neutral-950 border border-emerald-500/40 font-mono text-xs font-black text-emerald-300">
                      {formatParticipantTicketCodeLabel(result.participant)}
                    </span>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {actionNotice && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{actionNotice}</span>
                </div>
              )}

              {/* Event & Participant Summary */}
              <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2 text-xs">
                <div className="font-bold text-white text-sm">{result.event.title}</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-neutral-400">
                  {result.event.eventDate && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                      {result.event.eventDate}
                    </span>
                  )}
                  {result.event.eventTime && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-emerald-400" />
                      {result.event.eventTime}
                    </span>
                  )}
                  {result.event.eventLocation && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                      {result.event.eventLocation}
                    </span>
                  )}
                </div>

                <div className="pt-2 border-t border-neutral-800 space-y-1">
                  {result.participant.registrationNumber && (
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-400">No. Registrasi:</span>
                      <span className="font-mono font-bold text-emerald-300">
                        {result.participant.registrationNumber}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">Peserta / Farm:</span>
                    <span className="font-semibold text-white text-right">
                      {result.participant.farmName
                        ? `${result.participant.farmName} (${result.participant.userName})`
                        : result.participant.userName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">Kota &amp; WhatsApp:</span>
                    <span className="text-neutral-200 text-right">
                      {result.participant.city || '-'} · {result.participant.phone || '-'}
                    </span>
                  </div>
                  {result.participant.lastAttendanceCorrectionNote && (
                    <div className="pt-1.5 text-[11px] text-amber-300">
                      Koreksi Admin ({result.participant.lastAttendanceCorrectedBy || 'Admin Utama'}):{' '}
                      {result.participant.lastAttendanceCorrectionNote}
                    </div>
                  )}
                </div>
              </div>

              {/* Registered Geckos */}
              {result.participant.geckos && result.participant.geckos.length > 0 && (
                <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2 text-xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Daftar Hewan &amp; Kelas Terdaftar ({result.participant.geckos.length})
                  </div>
                  <div className="space-y-1.5">
                    {result.participant.geckos.map((g, idx) => (
                      <div
                        key={g.id || idx}
                        className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {idx + 1}. {g.entryCode ? `[${g.entryCode}] ` : ''}
                            {g.geckoName} ({g.morph})
                          </div>
                          <div className="text-[10px] text-neutral-400">
                            {g.sex}
                            {g.weight ? ` · ${g.weight}` : ''}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold shrink-0">
                          {g.eventClass}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Check-In / Check-Out Action (Admin / Panitia Event) */}
              {result.valid && result.participant.ticketCode && (
                <div className="space-y-2.5 pt-1">
                  {result.participant.jastipProviderPhone && (
                    <a
                      href={buildWhatsAppUrl(
                        result.participant.jastipProviderPhone,
                        `Halo ${result.participant.jastipProviderName || 'Jastiper'}, berikut barcode E-Ticket GeckoHub.Id untuk peserta ${
                          result.participant.farmName
                            ? `${result.participant.farmName} (${result.participant.userName})`
                            : result.participant.userName
                        } (No. Reg: ${result.participant.registrationNumber || '-'}, Kode: ${
                          result.participant.ticketCode
                        }) pada event ${result.event.title}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>WhatsApp Jastiper</span>
                    </a>
                  )}
                  {result.participant.checkInStatus === 'checked_out' ? (
                    <div className="p-3.5 rounded-xl bg-yellow-500/10 border border-yellow-500/40 text-xs text-yellow-200 space-y-1 text-center">
                      <div className="font-extrabold text-yellow-300 flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>SUDAH CHECK-OUT</span>
                      </div>
                      <p className="text-[11px] opacity-90">
                        Kepulangan peserta telah selesai diproses pada{' '}
                        {formatWibDateTime(result.participant.checkedOutAt)} menggunakan barcode E-Ticket yang sama.
                      </p>
                    </div>
                  ) : result.participant.checkInStatus === 'checked_in' ? (
                    confirmCheckOutTarget ? (
                      <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 space-y-2.5 text-xs">
                        <div className="font-extrabold text-emerald-300">
                          Konfirmasi Kedua Check-Out
                        </div>
                        <div className="space-y-1 text-[11px] text-neutral-200 bg-neutral-950/90 border border-neutral-800 rounded-lg p-2.5">
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-400">Peserta / Farm:</span>
                            <span className="font-bold text-white text-right">
                              {confirmCheckOutTarget.participantName}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-400">No. Registrasi &amp; Kode:</span>
                            <span className="font-mono text-emerald-300 text-right">
                              {confirmCheckOutTarget.registrationNumber || '-'} ·{' '}
                              {confirmCheckOutTarget.ticketCode || '-'}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-400">Jumlah Hewan Terdaftar:</span>
                            <span className="font-bold text-white">
                              {confirmCheckOutTarget.animalCount} hewan
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-emerald-200/90">
                          Pastikan identitas peserta dan daftar hewan di atas telah sesuai. Setelah disimpan, status berubah menjadi SUDAH CHECK-OUT dan tercatat permanen di Audit Log.
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isCheckingIn}
                            onClick={() => setConfirmCheckOutTarget(null)}
                            className="flex-1 min-h-[40px] py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={isCheckingIn}
                            onClick={() =>
                              executeAttendanceAction(
                                confirmCheckOutTarget.barcode,
                                'check_out',
                                'checked_in',
                                true
                              )
                            }
                            className="flex-1 min-h-[40px] py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            {isCheckingIn ? 'Menyimpan...' : 'Lanjut'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isCheckingIn}
                        onClick={() =>
                          setConfirmCheckOutTarget({
                            barcode: result.participant!.registrationNumber || result.participant!.ticketCode!,
                            participantName: result.participant!.farmName
                              ? `${result.participant!.farmName} (${result.participant!.userName})`
                              : result.participant!.userName,
                            registrationNumber: result.participant!.registrationNumber,
                            ticketCode: formatParticipantTicketCodeLabel(result.participant!),
                            animalCount: result.participant!.geckos?.length || 0
                          })
                        }
                        className="w-full min-h-[44px] py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 bg-yellow-400 hover:bg-yellow-300 text-neutral-950"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Check-Out Sekarang</span>
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={isCheckingIn}
                      onClick={() =>
                        executeAttendanceAction(
                          result.participant!.registrationNumber || result.participant!.ticketCode!,
                          'check_in',
                          'not_checked_in',
                          false
                        )
                      }
                      className="w-full min-h-[44px] py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 bg-emerald-500 hover:bg-emerald-400 text-neutral-950"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>
                        {isCheckingIn
                          ? 'Memproses Check-In...'
                          : 'Konfirmasi Check-In'}
                      </span>
                    </button>
                  )}

                  {showAuthForm && (
                    <form
                      onSubmit={handleStaffAuthSubmit}
                      className="p-3.5 rounded-xl bg-neutral-950 border border-emerald-500/30 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          Verifikasi Akses Petugas Event
                        </span>
                        <span className="px-2 py-1 rounded text-[10px] font-bold bg-emerald-500 text-neutral-950">
                          Panitia Event
                        </span>
                      </div>

                      {pinError && (
                        <div className="text-[11px] text-rose-400 font-semibold">{pinError}</div>
                      )}

                      <div className="space-y-2">
                        <input
                          type="text"
                          required
                          value={committeeUsername}
                          onChange={(e) => setCommitteeUsername(e.target.value)}
                          placeholder="Username..."
                          className="w-full min-h-[38px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                        <div className="flex gap-2">
                          <input
                            type="password"
                            required
                            value={committeePassword}
                            onChange={(e) => setCommitteePassword(e.target.value)}
                            placeholder="Password..."
                            className="flex-1 min-h-[38px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                          />
                          <button
                            type="submit"
                            className="min-h-[38px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs cursor-pointer"
                          >
                            Konfirmasi
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          ) : result?.type === 'user_account' && result.account ? (
            <>
              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 flex-wrap ${
                  result.valid
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div className="text-xs">
                    <div className="font-extrabold">
                      {result.valid
                        ? 'AKUN TERDAFTAR RESMI GECKOHUB.ID'
                        : 'AKUN BERSTATUS BLACKLIST'}
                    </div>
                    <div className="text-[11px] opacity-85">
                      {result.account.farmName || result.account.name} ·{' '}
                      {result.account.location || 'Indonesia'}
                    </div>
                  </div>
                </div>
                {result.account.uniqueCode && (
                  <span className="px-2.5 py-1 rounded-lg bg-neutral-950 border border-emerald-500/40 font-mono text-xs font-bold text-emerald-300">
                    {result.account.uniqueCode}
                  </span>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Ticket className="w-4 h-4 text-emerald-400" />
                    <span>Tiket Event Terdaftar ({result.tickets?.length || 0})</span>
                  </span>
                </div>
                {!result.tickets || result.tickets.length === 0 ? (
                  <p className="text-neutral-400 text-[11px]">
                    Akun ini belum mendaftar pada event resmi saat ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {result.tickets.map((t) => {
                      const isPaidTicket =
                        t.participant.paymentStatus === 'paid' && Boolean(t.participant.ticketCode);
                      const checkedOut = t.participant.checkInStatus === 'checked_out';
                      const checkedIn = t.participant.checkInStatus === 'checked_in';
                      return (
                        <div
                          key={`${t.eventId}-${t.participant.userId}`}
                          className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-bold text-white">{t.eventTitle}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                isPaidTicket
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                                  : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                              }`}
                            >
                              {getPaymentStatusLabel(t.participant.paymentStatus)}
                            </span>
                          </div>
                          {t.participant.ticketCode && (
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono text-emerald-300 font-bold">
                                Kode {t.participant.ticketCode} · {t.participant.registrationNumber}
                              </span>
                              <span className="text-neutral-300">
                                {checkedOut
                                  ? 'Sudah Check-Out'
                                  : checkedIn
                                    ? 'Sudah Check-In'
                                    : 'Belum Check-In'}
                              </span>
                            </div>
                          )}
                          {isPaidTicket && hasStaffAuth && t.participant.ticketCode && (
                            checkedOut ? (
                              <div className="w-full py-1.5 rounded-lg bg-yellow-500/15 text-yellow-300 border border-yellow-500/40 font-bold text-[11px] text-center">
                                SUDAH CHECK-OUT
                              </div>
                            ) : checkedIn ? (
                              <button
                                type="button"
                                disabled={isCheckingIn}
                                onClick={() => verifyCode(t.participant.registrationNumber || t.participant.ticketCode!)}
                                className="w-full py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-neutral-950 font-bold text-[11px] cursor-pointer"
                              >
                                Proses Check-Out (Periksa Tiket &amp; Konfirmasi)
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isCheckingIn}
                                onClick={() =>
                                  executeAttendanceAction(
                                    t.participant.registrationNumber || t.participant.ticketCode!,
                                    'check_in',
                                    'not_checked_in',
                                    false
                                  )
                                }
                                className="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-[11px] cursor-pointer"
                              >
                                Konfirmasi Check-In
                              </button>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
