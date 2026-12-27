import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  MapPin,
  Phone,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  Ticket,
  UserCheck,
  Users,
  X,
  XCircle
} from 'lucide-react';
import {
  EventPaymentStatus,
  ForumEventParticipant,
  ForumPost
} from '../types/forum';
import { getPaymentStatusLabel } from '../utils/eventTicket';
import { TicketVerificationModal } from './TicketVerificationModal';
import { BarcodeScannerModal, prewarmCameraStream } from './BarcodeScannerModal';
import { PrintReportOptions } from '../utils/printReport';
import { PdfReportModal } from './PdfReportModal';
import { PanitiaJudgingValidationView } from './PanitiaJudgingValidationView';

interface CommitteeDashboardViewProps {
  role: 'admin' | 'panitia';
  adminToken?: string;
  committeeToken?: string;
  initialEventId?: string;
  onBackToManagement?: () => void;
}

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

export const CommitteeDashboardView: React.FC<CommitteeDashboardViewProps> = ({
  role,
  adminToken,
  committeeToken,
  initialEventId,
  onBackToManagement
}) => {
  const [events, setEvents] = useState<ForumPost[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(initialEventId || '');
  const [committeeSubView, setCommitteeSubView] = useState<'participants' | 'judging_validation'>('participants');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | EventPaymentStatus>('all');
  const [classFilter, setClassFilter] = useState<string>('all');

  // Proof Lightbox
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [previewProofCaption, setPreviewProofCaption] = useState('');

  // Reject Reason Modal
  const [rejectTarget, setRejectTarget] = useState<{
    postId: string;
    eventTitle: string;
    participant: ForumEventParticipant;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [processingUserId, setProcessingUserId] = useState<string | null>(null);

  // Ticket Verification & Barcode Check-Out
  const [verifyCode, setVerifyCode] = useState<string | null>(null);
  const [quickTicketInput, setQuickTicketInput] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerTargetParticipant, setScannerTargetParticipant] =
    useState<ForumEventParticipant | null>(null);
  const [pdfPreviewReport, setPdfPreviewReport] = useState<PrintReportOptions | null>(null);
  const [accountPermissions, setAccountPermissions] = useState<{
    roleTitle: string;
    canCheckIn: boolean;
    canCheckOut: boolean;
    canValidateJudging: boolean;
  }>({
    roleTitle: role === 'admin' ? 'Admin Utama' : '',
    canCheckIn: true,
    canCheckOut: role === 'admin',
    canValidateJudging: role === 'admin'
  });

  // Admin-Only Attendance Correction Modal
  const [correctionTarget, setCorrectionTarget] = useState<{
    postId: string;
    eventTitle: string;
    participant: ForumEventParticipant;
  } | null>(null);
  const [correctionStatus, setCorrectionStatus] = useState<
    'not_checked_in' | 'checked_in' | 'checked_out'
  >('checked_in');
  const [correctionNote, setCorrectionNote] = useState('');
  const [correctionError, setCorrectionError] = useState<string | null>(null);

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
        const res = await fetch('/api/committee/me/dashboard', {
          headers: authHeaders
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (!silent) setErrorMsg(data.error || 'Gagal memuat dashboard panitia.');
          return;
        }
        if (role === 'admin') {
          setAccountPermissions({
            roleTitle: 'Admin Utama',
            canCheckIn: true,
            canCheckOut: true,
            canValidateJudging: true
          });
        } else if (data.account) {
          const normalizedRoleTitle = String(data.account.roleTitle || '').trim();
          const effectiveCanValidateJudging =
            typeof data.account.canValidateJudging === 'boolean'
              ? data.account.canValidateJudging
              : normalizedRoleTitle !== 'Verifikator Pembayaran' &&
                normalizedRoleTitle !== 'Rekap Peserta';
          setAccountPermissions({
            roleTitle: normalizedRoleTitle,
            canCheckIn: typeof data.account.canCheckIn === 'boolean' ? data.account.canCheckIn : true,
            canCheckOut:
              typeof data.account.canCheckOut === 'boolean'
                ? data.account.canCheckOut
                : normalizedRoleTitle !== 'Verifikator Pembayaran',
            canValidateJudging: effectiveCanValidateJudging
          });
        }
        const loadedEvents: ForumPost[] = Array.isArray(data.events) ? data.events : [];
        setEvents(loadedEvents);
        setSelectedEventId((prev) => {
          if (initialEventId && loadedEvents.some((e) => e.id === initialEventId)) {
            return initialEventId;
          }
          if (prev && loadedEvents.some((e) => e.id === prev)) return prev;
          return loadedEvents[0]?.id || '';
        });
      } catch {
        if (!silent) setErrorMsg('Gagal terhubung ke server dashboard panitia.');
      } finally {
        isFetchingRef.current = false;
        if (!silent) setIsLoading(false);
      }
    },
    [role, adminToken, committeeToken, authHeaders, initialEventId]
  );

  useEffect(() => {
    fetchDashboard(false);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchDashboard(true);
    }, 15000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchDashboard(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchDashboard]);

  const isRekapNilaiRole = role === 'panitia' && accountPermissions.roleTitle === 'Rekap Nilai';
  const isParticipantsOnlyRole =
    role === 'panitia' &&
    (accountPermissions.roleTitle === 'Verifikator Pembayaran' ||
      accountPermissions.roleTitle === 'Rekap Peserta');

  const canViewParticipantsTab = role === 'admin' || !isRekapNilaiRole;
  const canViewJudgingTab =
    role === 'admin' ||
    (!isParticipantsOnlyRole && (isRekapNilaiRole || accountPermissions.canValidateJudging));

  useEffect(() => {
    if (!canViewParticipantsTab && canViewJudgingTab && committeeSubView !== 'judging_validation') {
      setCommitteeSubView('judging_validation');
    } else if (canViewParticipantsTab && !canViewJudgingTab && committeeSubView !== 'participants') {
      setCommitteeSubView('participants');
    }
  }, [canViewParticipantsTab, canViewJudgingTab, committeeSubView]);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0] || null,
    [events, selectedEventId]
  );

  const participants = useMemo(
    () => (activeEvent?.eventParticipants || []) as ForumEventParticipant[],
    [activeEvent]
  );

  // Contest category breakdown
  const classBreakdown = useMemo(() => {
    if (!activeEvent) return [];
    const baseClasses = activeEvent.eventClasses && activeEvent.eventClasses.length > 0
      ? activeEvent.eventClasses
      : [];
    const map = new Map<string, { className: string; animalCount: number; paidAnimalCount: number }>();
    for (const c of baseClasses) {
      map.set(c, { className: c, animalCount: 0, paidAnimalCount: 0 });
    }
    for (const p of participants) {
      const isPaid = p.paymentStatus === 'paid';
      for (const g of p.geckos || []) {
        const cls = g.eventClass || 'Open Class';
        const current = map.get(cls) || { className: cls, animalCount: 0, paidAnimalCount: 0 };
        current.animalCount += 1;
        if (isPaid) current.paidAnimalCount += 1;
        map.set(cls, current);
      }
    }
    return Array.from(map.values());
  }, [activeEvent, participants]);

  // Event KPIs
  const metrics = useMemo(() => {
    let totalAnimals = 0;
    let pendingVerification = 0;
    let paidCount = 0;
    let rejectedCount = 0;
    let unpaidCount = 0;
    let checkedInCount = 0;
    let checkedOutCount = 0;
    let totalPaidAmount = 0;
    let totalExpectedAmount = 0;

    for (const p of participants) {
      const animalLen = Array.isArray(p.geckos) ? p.geckos.length : 0;
      totalAnimals += animalLen;
      const amt = Number(p.totalAmount || 0);
      totalExpectedAmount += amt;
      const st = p.paymentStatus || 'unpaid';
      if (st === 'pending_verification') pendingVerification += 1;
      else if (st === 'paid') {
        paidCount += 1;
        totalPaidAmount += amt;
      } else if (st === 'rejected') rejectedCount += 1;
      else unpaidCount += 1;

      if (p.checkInStatus === 'checked_in' || p.checkInStatus === 'checked_out') {
        checkedInCount += 1;
      }
      if (p.checkInStatus === 'checked_out') {
        checkedOutCount += 1;
      }
    }

    return {
      totalParticipants: participants.length,
      totalAnimals,
      pendingVerification,
      paidCount,
      rejectedCount,
      unpaidCount,
      checkedInCount,
      checkedOutCount,
      totalPaidAmount,
      totalExpectedAmount
    };
  }, [participants]);

  const filteredParticipants = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return participants
      .filter((p) => {
        const st = p.paymentStatus || 'unpaid';
        if (paymentFilter !== 'all' && st !== paymentFilter) return false;
        if (classFilter !== 'all') {
          const hasClass = (p.geckos || []).some((g) => g.eventClass === classFilter);
          if (!hasClass) return false;
        }
        if (q) {
          const hay = [
            p.userName,
            p.farmName,
            p.phone,
            p.city,
            p.registrationNumber,
            p.ticketCode,
            ...(p.geckos || []).map((g) => `${g.geckoName} ${g.morph} ${g.eventClass}`)
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        const aTime = new Date(a.paymentSubmittedAt || a.registeredAt).getTime();
        const bTime = new Date(b.paymentSubmittedAt || b.registeredAt).getTime();
        return bTime - aTime;
      });
  }, [participants, paymentFilter, classFilter, searchTerm]);

  const handleApprovePayment = async (p: ForumEventParticipant) => {
    if (!activeEvent) return;
    setProcessingUserId(p.userId);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(
        `/api/admin/event-payments/${encodeURIComponent(activeEvent.id)}/${encodeURIComponent(p.userId)}/verify`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders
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
        data.awaitingScreening
          ? `Pembayaran ${p.farmName || p.userName} Valid! No. Registrasi: ${data.participant?.registrationNumber || ''}. E-Ticket menunggu status Lolos Screening dari Panitia Grading.`
          : `Pembayaran ${p.farmName || p.userName} disetujui (Lunas). No. Registrasi: ${data.participant?.registrationNumber || ''} · E-Ticket: ${data.participant?.ticketCode || ''}`
      );
      await fetchDashboard(true);
    } catch {
      setErrorMsg('Gagal terhubung ke server untuk menyetujui pembayaran.');
    } finally {
      setProcessingUserId(null);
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
    setProcessingUserId(rejectTarget.participant.userId);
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
            ...authHeaders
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
        `Pembayaran ${rejectTarget.participant.farmName || rejectTarget.participant.userName} ditolak.`
      );
      setRejectTarget(null);
      setRejectReason('');
      await fetchDashboard(true);
    } catch {
      setRejectError('Gagal menghubungi server.');
    } finally {
      setProcessingUserId(null);
    }
  };

  const handleCheckInParticipant = async (p: ForumEventParticipant) => {
    if (!activeEvent) return;
    setProcessingUserId(p.userId);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/forum/posts/${encodeURIComponent(activeEvent.id)}/checkin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders
        },
        body: JSON.stringify({
          participantUserId: p.userId,
          action: 'check_in',
          expectedCurrentStatus: 'not_checked_in'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memperbarui kehadiran peserta.');
        return;
      }
      setFeedbackMsg(
        `Check-In berhasil untuk ${p.farmName || p.userName} (${p.ticketCode || ''}).`
      );
      await fetchDashboard(true);
    } catch {
      setErrorMsg('Gagal terhubung ke server untuk Check-In.');
    } finally {
      setProcessingUserId(null);
    }
  };

  const handleQuickCodeCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawCode = quickTicketInput.trim();
    if (!activeEvent || !rawCode) return;
    setErrorMsg(null);
    setFeedbackMsg(null);

    const upperCode = rawCode.toUpperCase();
    const matched = participants.find(
      (p) =>
        (p.ticketCode || '').toUpperCase() === upperCode ||
        (p.classCodes || []).some((c) => c.toUpperCase() === upperCode) ||
        (p.geckos || []).some((g) => (g.entryCode || '').toUpperCase() === upperCode) ||
        (p.registrationNumber || '').toUpperCase() === upperCode
    );
    if (
      matched &&
      (matched.checkInStatus === 'checked_in' || matched.checkInStatus === 'checked_out')
    ) {
      setQuickTicketInput('');
      setVerifyCode(rawCode);
      return;
    }

    try {
      const res = await fetch(`/api/forum/posts/${encodeURIComponent(activeEvent.id)}/checkin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders
        },
        body: JSON.stringify({
          barcode: rawCode,
          action: 'check_in',
          expectedCurrentStatus: 'not_checked_in'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Kode tiket tidak ditemukan pada event ini.');
        return;
      }
      setFeedbackMsg(
        `Check-In berhasil untuk ${data.participant?.farmName || data.participant?.userName || ''} (${data.participant?.ticketCode || ''})!`
      );
      setQuickTicketInput('');
      await fetchDashboard(true);
    } catch {
      setErrorMsg('Gagal memproses kode Check-In.');
    }
  };

  const handleBarcodeScanned = async (decodedValue: string) => {
    const target = scannerTargetParticipant;
    setIsScannerOpen(false);
    setScannerTargetParticipant(null);
    setErrorMsg(null);

    if (!target) {
      setVerifyCode(decodedValue);
      return;
    }

    try {
      const res = await fetch(`/api/forum/tickets/verify?code=${encodeURIComponent(decodedValue)}`);
      const data = await res.json();
      if (!res.ok || !data.success || data.type !== 'event_ticket' || !data.participant) {
        setErrorMsg(data.error || 'Barcode E-Ticket tidak valid.');
        return;
      }
      if (data.participant.userId !== target.userId) {
        setErrorMsg(
          `Barcode yang dipindai milik ${data.participant.farmName || data.participant.userName}, bukan ${target.farmName || target.userName}. Pastikan memindai barcode E-Ticket peserta yang sesuai.`
        );
        return;
      }
      setVerifyCode(decodedValue);
    } catch {
      setErrorMsg('Gagal memverifikasi barcode E-Ticket peserta.');
    }
  };

  const handleSubmitAdminCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionTarget || role !== 'admin' || !adminToken) return;
    const cleanNote = correctionNote.trim();
    if (cleanNote.length < 5) {
      setCorrectionError('Alasan koreksi wajib diisi minimal 5 karakter.');
      return;
    }
    setProcessingUserId(correctionTarget.participant.userId);
    setCorrectionError(null);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const currentStatus: 'not_checked_in' | 'checked_in' | 'checked_out' =
        correctionTarget.participant.checkInStatus === 'checked_out'
          ? 'checked_out'
          : correctionTarget.participant.checkInStatus === 'checked_in'
            ? 'checked_in'
            : 'not_checked_in';
      const res = await fetch(
        `/api/admin/forum/events/${encodeURIComponent(correctionTarget.postId)}/participants/${encodeURIComponent(correctionTarget.participant.userId)}/attendance-correction`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({
            targetStatus: correctionStatus,
            correctionNote: cleanNote,
            expectedCurrentStatus: currentStatus
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setCorrectionError(data.error || 'Gagal menyimpan koreksi kehadiran.');
        return;
      }
      setFeedbackMsg(
        `Koreksi kehadiran oleh Admin Utama untuk ${correctionTarget.participant.farmName || correctionTarget.participant.userName} berhasil disimpan dan dicatat ke Audit Log.`
      );
      setCorrectionTarget(null);
      setCorrectionNote('');
      await fetchDashboard(true);
    } catch {
      setCorrectionError('Gagal terhubung ke server untuk koreksi kehadiran.');
    } finally {
      setProcessingUserId(null);
    }
  };

  const handleExportCsvReport = async () => {
    if (!activeEvent) return;
    try {
      const headers = [
        'No',
        'Event',
        'No. Registrasi',
        'Kode E-Ticket',
        'Nama Peserta',
        'Nama Farm',
        'Kota',
        'No. WhatsApp',
        'Jumlah Hewan',
        'Daftar Hewan & Kelas',
        'Total Biaya (Rp)',
        'Metode Pembayaran',
        'Status Pembayaran',
        'Waktu Daftar',
        'Status Kehadiran',
        'Waktu Check-In',
        'Waktu Check-Out'
      ];
      const rows = participants.map((p, idx) => {
        const animals = (p.geckos || [])
          .map((g) => `${g.geckoName} (${g.morph} - ${g.eventClass})`)
          .join('; ');
        const attendanceLabel =
          p.checkInStatus === 'checked_out'
            ? 'Sudah Check-Out'
            : p.checkInStatus === 'checked_in'
              ? 'Sudah Check-In'
              : 'Belum Check-In';
        return [
          idx + 1,
          `"${(activeEvent.title || '').replace(/"/g, '""')}"`,
          `"${p.registrationNumber || '-'}"`,
          `"${p.ticketCode || '-'}"`,
          `"${(p.userName || '').replace(/"/g, '""')}"`,
          `"${(p.farmName || '-').replace(/"/g, '""')}"`,
          `"${(p.city || '-').replace(/"/g, '""')}"`,
          `"${p.phone || '-'}"`,
          (p.geckos || []).length,
          `"${animals.replace(/"/g, '""')}"`,
          Number(p.totalAmount || 0),
          `"${p.paymentMethod === 'bank' ? `Transfer ${p.bankName || 'Bank'}` : 'QRIS'}"`,
          `"${getPaymentStatusLabel(p.paymentStatus)}"`,
          `"${formatDateTimeId(p.registeredAt)}"`,
          `"${attendanceLabel}"`,
          `"${p.checkedInAt ? formatDateTimeId(p.checkedInAt) : '-'}"`,
          `"${p.checkedOutAt ? formatDateTimeId(p.checkedOutAt) : '-'}"`
        ];
      });
      const csvString = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeTitle = activeEvent.title.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 40);
      link.setAttribute('href', url);
      link.setAttribute('download', `laporan_pendaftaran_${safeTitle}_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // Record export action in backend audit log
      await fetch(`/api/committee/events/${encodeURIComponent(activeEvent.id)}/audit-export`, {
        method: 'POST',
        headers: authHeaders
      }).catch(() => {});

      setFeedbackMsg(`Laporan pendaftaran CSV untuk "${activeEvent.title}" berhasil diunduh.`);
    } catch {
      setErrorMsg('Gagal mengunduh laporan pendaftaran CSV.');
    }
  };

  const buildEventPdfPayload = (): PrintReportOptions | null => {
    if (!activeEvent) return null;
    const paidCount = participants.filter((p) => p.paymentStatus === 'paid').length;
    const checkedInCount = participants.filter((p) => p.checkInStatus === 'checked_in').length;
    const checkedOutCount = participants.filter((p) => p.checkInStatus === 'checked_out').length;
    const totalAnimals = participants.reduce((acc, p) => acc + (p.geckos || []).length, 0);
    const safeTitle = activeEvent.title.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 40);

    const rawDate = (activeEvent.eventDate || '').trim();
    const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate.split('-').reverse().join('-')
      : rawDate;
    const rawTime = (activeEvent.eventTime || '').replace(/\s*wib\s*$/i, '').trim();
    const formattedTimeAndDate =
      rawTime && formattedDate
        ? `(${rawTime}) & ${formattedDate}`
        : rawTime
          ? `(${rawTime})`
          : formattedDate || '-';

    return {
      fileName: `laporan_peserta_${safeTitle}_${new Date().toISOString().slice(0, 10)}.pdf`,
      title: `Laporan Peserta Kontes · ${activeEvent.title}`,
      metaRows: [
        { label: 'Nama Event', value: activeEvent.title || '-' },
        { label: 'Lokasi', value: activeEvent.eventLocation || '-' },
        { label: 'Waktu & Tanggal', value: formattedTimeAndDate },
        {
          label: 'Biaya Pendaftaran',
          value: `Rp ${Number(activeEvent.eventFee || 0).toLocaleString('id-ID')} / hewan`
        }
      ],
      summaryCards: [
        { label: 'Total Peserta', value: `${participants.length} (${totalAnimals} hewan)` },
        { label: 'Pembayaran Lunas', value: String(paidCount) },
        { label: 'Sudah Check-In', value: String(checkedInCount) },
        { label: 'Sudah Check-Out', value: String(checkedOutCount) }
      ],
      tableHeaders: [
        'No',
        'No. Registrasi',
        'Kode Tiket',
        'Peserta / Farm',
        'WhatsApp',
        'Hewan & Kelas',
        'Total Biaya',
        'Pembayaran',
        'Kehadiran'
      ],
      tableRows: participants.map((p, idx) => {
        const animals = (p.geckos || [])
          .map((g) => `${g.geckoName} (${g.morph} · ${g.eventClass})`)
          .join(', ');
        const attendanceLabel =
          p.checkInStatus === 'checked_out'
            ? 'Sudah Check-Out'
            : p.checkInStatus === 'checked_in'
              ? 'Sudah Check-In'
              : 'Belum Check-In';
        return [
          idx + 1,
          p.registrationNumber || '-',
          p.ticketCode || '-',
          `${p.userName}${p.farmName ? ` (${p.farmName})` : ''}`,
          p.phone || '-',
          animals || '-',
          `Rp ${Number(p.totalAmount || 0).toLocaleString('id-ID')}`,
          getPaymentStatusLabel(p.paymentStatus),
          attendanceLabel
        ];
      }),
      emptyMessage: 'Belum ada peserta terdaftar pada event ini.',
      footerNote: 'Dicetak melalui Dashboard Panitia Kontes GeckoHub.Id'
    };
  };

  const handlePrintPdfReport = async () => {
    const payload = buildEventPdfPayload();
    if (!payload) return;
    try {
      setPdfPreviewReport(payload);
    } catch {
      setErrorMsg('Gagal menyiapkan pratinjau laporan PDF.');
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
    <div className="space-y-5">
      {/* Sub-Portal Switcher (Peserta & Tiket vs Validasi Penjurian) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-neutral-800/80">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {canViewParticipantsTab && (
            <button
              type="button"
              onClick={() => setCommitteeSubView('participants')}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-colors ${
                committeeSubView === 'participants'
                  ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                  : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:text-white hover:border-neutral-700'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>Manajemen Peserta &amp; Tiket</span>
            </button>
          )}
          {canViewJudgingTab && (
            <button
              type="button"
              onClick={() => setCommitteeSubView('judging_validation')}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-colors ${
                committeeSubView === 'judging_validation'
                  ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                  : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:text-white hover:border-neutral-700'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Validasi Hasil Penjurian</span>
            </button>
          )}
        </div>

        {onBackToManagement && (
          <button
            type="button"
            onClick={onBackToManagement}
            className="px-2.5 py-1.5 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-emerald-500/50 text-xs font-bold text-neutral-300 hover:text-white flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
        )}
      </div>

      {committeeSubView === 'judging_validation' && canViewJudgingTab ? (
        <PanitiaJudgingValidationView
          authHeaders={authHeaders}
          preferredEventId={activeEvent?.id}
          onOpenCheckOut={canViewParticipantsTab ? () => setCommitteeSubView('participants') : undefined}
        />
      ) : (
        <>
          {/* Top Bar: Identity (Admin only) + Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {role === 'admin' && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    <span>Dashboard Operasional Kontes Event</span>
                  </h3>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {role === 'admin' && events.length > 1 && (
                <select
                  value={activeEvent?.id || ''}
                  onChange={(e) => {
                    setSelectedEventId(e.target.value);
                    setClassFilter('all');
                  }}
                  className="min-h-[38px] px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-emerald-500 cursor-pointer max-w-xs"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({ev.eventParticipants?.length || 0} peserta)
                    </option>
                  ))}
                </select>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsvReport}
                  disabled={!activeEvent}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Laporan CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintPdfReport}
                  disabled={!activeEvent}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-neutral-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Laporan PDF</span>
                </button>
              </div>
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

      {!activeEvent ? (
        <div className="p-10 text-center bg-neutral-950/80 border border-neutral-800 rounded-2xl space-y-2">
          <Calendar className="w-10 h-10 text-neutral-600 mx-auto" />
          <p className="text-sm font-bold text-neutral-300">
            {isLoading ? 'Memuat event yang ditugaskan...' : 'Belum Ada Event Ditugaskan'}
          </p>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            {role === 'panitia'
              ? 'Akun panitia Anda hanya dapat mengakses event kontes yang ditetapkan oleh Admin Utama.'
              : 'Belum ada event resmi yang terdaftar di forum komunitas.'}
          </p>
        </div>
      ) : (
        <>
          {/* 1. INFORMASI EVENT */}
          <div className="p-4 sm:p-5 rounded-2xl bg-neutral-950/90 border border-emerald-500/30 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Informasi Event Kontes
                </span>
                <h4 className="text-base sm:text-lg font-black text-white">{activeEvent.title}</h4>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-300">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{activeEvent.eventDate || '-'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{activeEvent.eventTime || '-'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{activeEvent.eventLocation || '-'}</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs">
                  <span className="text-neutral-400 block text-[10px]">Biaya Pendaftaran</span>
                  <span className="font-mono font-bold text-emerald-400">
                    Rp {Number(activeEvent.eventFee ?? 50000).toLocaleString('id-ID')} / hewan
                  </span>
                </div>
                {activeEvent.eventQuota && (
                  <div className="px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs">
                    <span className="text-neutral-400 block text-[10px]">Kuota Peserta</span>
                    <span className="font-mono font-bold text-white">
                      {metrics.totalParticipants} / {activeEvent.eventQuota}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. JUMLAH PESERTA & LAPORAN RINGKAS (KPI CARDS) */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold text-neutral-400 uppercase block">
                  Peserta Terdaftar
                </span>
                <p className="text-2xl font-black text-white font-mono mt-0.5 tabular-nums">
                  {metrics.totalParticipants}
                </p>
                <span className="text-[10px] text-neutral-500">{metrics.totalAnimals} hewan kontes</span>
              </div>
              <Users className="w-5 h-5 text-neutral-400" />
            </div>

            <div className="bg-neutral-950/90 border border-amber-500/30 p-3.5 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold text-amber-400 uppercase block">
                  Menunggu Verifikasi
                </span>
                <p className="text-2xl font-black text-amber-300 font-mono mt-0.5 tabular-nums">
                  {metrics.pendingVerification}
                </p>
                <span className="text-[10px] text-neutral-500">Perlu cek bukti</span>
              </div>
              <Clock className="w-5 h-5 text-amber-400" />
            </div>

            <div className="bg-neutral-950/90 border border-emerald-500/30 p-3.5 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold text-emerald-400 uppercase block">
                  Lunas / Tiket Terbit
                </span>
                <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5 tabular-nums">
                  {metrics.paidCount}
                </p>
                <span className="text-[10px] text-neutral-500">
                  Rp {metrics.totalPaidAmount.toLocaleString('id-ID')}
                </span>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>

            <div className="bg-neutral-950/90 border border-emerald-500/30 p-3.5 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold text-white uppercase block">
                  Kehadiran Check-In
                </span>
                <p className="text-2xl font-black text-white font-mono mt-0.5 tabular-nums">
                  {metrics.checkedInCount}
                  <span className="text-sm text-neutral-500">/{metrics.paidCount}</span>
                </p>
                <span className="text-[10px] text-neutral-500">
                  Peserta hadir{metrics.checkedOutCount > 0 ? ` · ${metrics.checkedOutCount} Check-Out` : ''}
                </span>
              </div>
              <UserCheck className="w-5 h-5 text-white" />
            </div>

            <div className="bg-neutral-950/90 border border-neutral-800 p-3.5 rounded-xl flex items-center justify-between col-span-2 lg:col-span-1">
              <div>
                <span className="text-[10px] font-semibold text-emerald-400 uppercase block">
                  Laporan Pendaftaran
                </span>
                <p className="text-sm font-black text-emerald-400 font-mono mt-1">
                  Rp {metrics.totalExpectedAmount.toLocaleString('id-ID')}
                </p>
                <span className="text-[10px] text-neutral-500">Total nilai pendaftaran</span>
              </div>
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            </div>
          </div>

          {/* 3. KATEGORI KONTES */}
          <div className="p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-400" />
                <span>Kategori Kontes &amp; Jumlah Entri Hewan ({classBreakdown.length} Kelas)</span>
              </div>
              {classFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setClassFilter('all')}
                  className="text-[11px] font-bold text-emerald-400 hover:underline cursor-pointer"
                >
                  Tampilkan Semua Kelas
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {classBreakdown.map((cls) => {
                const isSelected = classFilter === cls.className;
                return (
                  <button
                    key={cls.className}
                    type="button"
                    onClick={() =>
                      setClassFilter(isSelected ? 'all' : cls.className)
                    }
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200'
                        : 'bg-neutral-900 border-neutral-800 hover:border-neutral-700 text-neutral-200'
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate">{cls.className}</div>
                    <div className="text-[10px] text-neutral-400 mt-0.5 font-mono">
                      {cls.animalCount} entri · {cls.paidAnimalCount} lunas
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. CHECK-IN CEPAT & FILTER DAFTAR PESERTA */}
          <div className="p-3.5 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-3">
            <div className="flex flex-col lg:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari nama peserta, farm, no. registrasi, kode tiket, atau morph hewan..."
                  className="w-full min-h-[40px] pl-10 pr-4 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <form onSubmit={handleQuickCodeCheckIn} className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  type="text"
                  value={quickTicketInput}
                  onChange={(e) => setQuickTicketInput(e.target.value)}
                  placeholder="Input Kode Tiket / No. Reg..."
                  className="min-h-[40px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 flex-1 sm:w-56"
                />
              </form>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Filter Status Pembayaran */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {([
                  { id: 'all', label: `Semua (${metrics.totalParticipants})` },
                  { id: 'pending_verification', label: `Menunggu Verifikasi (${metrics.pendingVerification})` },
                  { id: 'paid', label: `Lunas (${metrics.paidCount})` },
                  { id: 'rejected', label: `Ditolak (${metrics.rejectedCount})` },
                  { id: 'unpaid', label: `Belum Dibayar (${metrics.unpaidCount})` }
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPaymentFilter(tab.id)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                      paymentFilter === tab.id
                        ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                        : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 5. DAFTAR PESERTA, VERIFIKASI PEMBAYARAN & KEHADIRAN */}
          {filteredParticipants.length === 0 ? (
            <div className="p-10 text-center bg-neutral-950/70 border border-neutral-800 rounded-2xl text-xs text-neutral-400 space-y-2">
              <Receipt className="w-9 h-9 text-neutral-600 mx-auto" />
              <p>Tidak ada peserta yang cocok dengan filter saat ini.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredParticipants.map((p) => {
                const status = p.paymentStatus || 'unpaid';
                const geckos = p.geckos || [];
                const proofSrc = p.paymentProofUrl || p.paymentProof;
                const isBusy = processingUserId === p.userId;
                const isCheckedOut = p.checkInStatus === 'checked_out';
                const isCheckedIn = p.checkInStatus === 'checked_in';

                return (
                  <div
                    key={p.userId}
                    className="p-4 rounded-2xl bg-neutral-950/85 border border-neutral-800 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-neutral-800/80">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {renderPaymentBadge(status)}
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              isCheckedOut
                                ? 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40'
                                : isCheckedIn
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                                  : 'bg-neutral-900 text-neutral-400 border-neutral-700'
                            }`}
                          >
                            {isCheckedOut
                              ? 'Sudah Check-Out'
                              : isCheckedIn
                                ? 'Sudah Check-In'
                                : 'Belum Check-In'}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            {p.farmName ? `${p.farmName} (${p.userName})` : p.userName}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-400">
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-emerald-400" />
                            <span>{p.phone || '-'}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-emerald-400" />
                            <span>{p.city || '-'}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-emerald-400" />
                            <span>Daftar: {formatDateTimeId(p.registeredAt)}</span>
                          </span>
                        </div>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-[11px] text-neutral-400">{geckos.length} Hewan Terdaftar</div>
                        <div className="text-base font-black font-mono text-emerald-400 tabular-nums">
                          Rp {Number(p.totalAmount || 0).toLocaleString('id-ID')}
                        </div>
                      </div>
                    </div>

                    {/* Payment Proof */}
                    <div className="text-xs">
                      <div className="p-3 rounded-xl bg-neutral-900/80 border border-neutral-800 flex items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                            Metode &amp; Bukti Pembayaran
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
                              Disetujui ({p.paymentVerifiedBy || 'Admin'}): {formatDateTimeId(p.paymentVerifiedAt)}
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
                                `Bukti Pembayaran · ${p.farmName || p.userName} · ${activeEvent.title}`
                              );
                            }}
                            className="shrink-0 flex flex-col items-center gap-1 p-1.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 hover:border-emerald-500/60 cursor-pointer"
                          >
                            <img
                              src={proofSrc}
                              alt="Bukti Transfer"
                              className="w-12 h-12 rounded-lg object-cover"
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

                    {/* Registered Animals */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {geckos.map((g, idx) => (
                        <div
                          key={g.id || idx}
                          className="px-3 py-2 rounded-xl bg-neutral-900/70 border border-neutral-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {idx + 1}. {g.entryCode ? `[${g.entryCode}] ` : ''}
                              {g.geckoName} · {g.morph}
                            </div>
                            <div className="text-[10px] text-neutral-400">
                              {g.sex}
                              {g.weight ? ` · ${g.weight}` : ''}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                              {g.eventClass}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                g.screeningStatus === 'passed'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : g.screeningStatus === 'needs_revision'
                                  ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                                  : g.screeningStatus === 'failed'
                                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                              }`}
                            >
                              {g.screeningStatus === 'passed'
                                ? 'Lolos Screening'
                                : g.screeningStatus === 'needs_revision'
                                ? 'Perlu Perbaikan'
                                : g.screeningStatus === 'failed'
                                ? 'Tidak Lolos'
                                : 'Menunggu Screening'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Actions: Verify Payment or Check-In */}
                    <div
                      className={`pt-2.5 border-t border-neutral-800/80 ${
                        status === 'paid'
                          ? 'flex items-center justify-center gap-2 flex-nowrap overflow-x-auto'
                          : 'flex flex-col gap-2 w-full'
                      }`}
                    >
                      {status !== 'paid' ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy || !proofSrc}
                            onClick={() => handleApprovePayment(p)}
                            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            <span>{isBusy ? 'Memproses...' : 'Setujui & Terbitkan Tiket'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectTarget({
                                postId: activeEvent.id,
                                eventTitle: activeEvent.title,
                                participant: p
                              });
                              setRejectReason('');
                              setRejectError(null);
                            }}
                            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            <span>Tolak Pembayaran</span>
                          </button>
                        </>
                      ) : (
                        <>
                          {p.ticketCode && (
                            <button
                              type="button"
                              onClick={() => setVerifyCode(p.registrationNumber || p.ticketCode || null)}
                              className="min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>Detail E-Ticket</span>
                            </button>
                          )}
                          {isCheckedOut ? (
                            <span className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-yellow-500/15 text-yellow-300 border border-yellow-500/40 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>SUDAH CHECK-OUT</span>
                            </span>
                          ) : isCheckedIn ? (
                            accountPermissions.canCheckOut ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  prewarmCameraStream();
                                  setScannerTargetParticipant(p);
                                  setIsScannerOpen(true);
                                }}
                                className="min-h-[38px] px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 bg-yellow-400 hover:bg-yellow-300 text-neutral-950"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>Check-Out</span>
                              </button>
                            ) : (
                              <span className="min-h-[38px] px-3 py-1.5 rounded-xl bg-neutral-900 text-neutral-400 border border-neutral-800 text-[11px] font-semibold flex items-center whitespace-nowrap shrink-0">
                                Tidak Ada Izin Check-Out
                              </span>
                            )
                          ) : accountPermissions.canCheckIn ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCheckInParticipant(p)}
                              className="min-h-[38px] px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 bg-emerald-500 hover:bg-emerald-400 text-neutral-950"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Memproses...' : 'Konfirmasi Check-In'}</span>
                            </button>
                          ) : (
                            <span className="min-h-[38px] px-3 py-1.5 rounded-xl bg-neutral-900 text-neutral-400 border border-neutral-800 text-[11px] font-semibold flex items-center whitespace-nowrap shrink-0">
                              Tidak Ada Izin Check-In
                            </span>
                          )}
                          {role === 'admin' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                const currentSt: 'not_checked_in' | 'checked_in' | 'checked_out' =
                                  p.checkInStatus === 'checked_out'
                                    ? 'checked_out'
                                    : p.checkInStatus === 'checked_in'
                                      ? 'checked_in'
                                      : 'not_checked_in';
                                setCorrectionTarget({
                                  postId: activeEvent.id,
                                  eventTitle: activeEvent.title,
                                  participant: p
                                });
                                setCorrectionStatus(
                                  currentSt === 'checked_out'
                                    ? 'checked_in'
                                    : currentSt === 'checked_in'
                                      ? 'not_checked_in'
                                      : 'checked_in'
                                );
                                setCorrectionNote('');
                                setCorrectionError(null);
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              <span>Koreksi (Admin)</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Proof Zoom Lightbox */}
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
                  disabled={Boolean(processingUserId)}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {processingUserId ? 'Memproses...' : 'Konfirmasi Tolak'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin-Only Attendance Correction Modal */}
      {correctionTarget && role === 'admin' && (
        <div
          className="fixed inset-0 z-70 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCorrectionTarget(null)}
        >
          <div
            className="w-full max-w-md bg-neutral-900 border border-amber-500/40 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <h4 className="text-sm font-bold text-white">
                  Koreksi Data Kehadiran (Khusus Admin Utama)
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setCorrectionTarget(null)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 space-y-1">
              <div className="font-bold text-white">
                {correctionTarget.participant.farmName || correctionTarget.participant.userName}
              </div>
              <div>
                {correctionTarget.eventTitle} · {correctionTarget.participant.registrationNumber || '-'} · Kode{' '}
                {correctionTarget.participant.ticketCode || '-'}
              </div>
            </div>

            <form onSubmit={handleSubmitAdminCorrection} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-300 mb-1">
                  Ubah Status Kehadiran Menjadi *
                </label>
                <select
                  value={correctionStatus}
                  onChange={(e) =>
                    setCorrectionStatus(
                      e.target.value as 'not_checked_in' | 'checked_in' | 'checked_out'
                    )
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="not_checked_in">Belum Check-In</option>
                  <option value="checked_in">Sudah Check-In</option>
                  <option value="checked_out">Sudah Check-Out</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-neutral-300 mb-1">
                  Alasan Koreksi Data *
                </label>
                <textarea
                  required
                  rows={3}
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder="Jelaskan alasan koreksi (minimal 5 karakter, dicatat permanen di Audit Log)..."
                  className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              {correctionError && (
                <p className="text-xs text-rose-400 font-medium">{correctionError}</p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCorrectionTarget(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={Boolean(processingUserId)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {processingUserId ? 'Menyimpan...' : 'Simpan Koreksi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => {
          setIsScannerOpen(false);
          setScannerTargetParticipant(null);
        }}
        onDetected={handleBarcodeScanned}
        title={
          scannerTargetParticipant
            ? `Scan Barcode Check-Out · ${scannerTargetParticipant.farmName || scannerTargetParticipant.userName}`
            : 'Scan Barcode / QR Code E-Ticket'
        }
        subtitle={
          scannerTargetParticipant
            ? 'Pindai barcode E-Ticket yang sama untuk memverifikasi identitas & daftar hewan sebelum konfirmasi Check-Out.'
            : undefined
        }
      />

      <TicketVerificationModal
        scannedCode={verifyCode}
        onClose={() => setVerifyCode(null)}
        adminToken={role === 'admin' ? adminToken : undefined}
        committeeToken={role === 'panitia' ? committeeToken : undefined}
        onTicketUpdated={() => fetchDashboard(true)}
      />

      <PdfReportModal
        report={pdfPreviewReport}
        onClose={() => setPdfPreviewReport(null)}
        onDownloaded={() => {
          if (activeEvent) {
            fetch(`/api/committee/events/${encodeURIComponent(activeEvent.id)}/audit-export`, {
              method: 'POST',
              headers: authHeaders
            }).catch(() => {});
          }
        }}
        onPrinted={() => {
          if (activeEvent) {
            fetch(`/api/committee/events/${encodeURIComponent(activeEvent.id)}/audit-export`, {
              method: 'POST',
              headers: authHeaders
            }).catch(() => {});
            setFeedbackMsg(`Tampilan cetak Laporan PDF untuk "${activeEvent.title}" dibuka.`);
          }
        }}
      />
        </>
      )}
    </div>
  );
};
