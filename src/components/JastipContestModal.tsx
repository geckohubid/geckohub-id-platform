import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileText,
  ImagePlus,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquareWarning,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  UserCheck,
  X,
  XCircle
} from 'lucide-react';
import {
  JASTIP_ORDER_STATUSES,
  JastipComplaint,
  JastipOrder,
  JastipOrderStatus,
  JastipProvider,
  JastipProviderFinancialRow
} from '../types/jastip';
import { PrintReportOptions } from '../utils/printReport';
import { PdfReportModal } from './PdfReportModal';
import {
  loadJastipOrdersBackup,
  loadJastipProvidersBackup,
  mergeJastipOrdersBackup,
  mergePublicJastipProvidersBackup,
  restoreMissingJastipDataToServer,
  upsertJastipProviderBackup
} from '../utils/jastipBackup';

const JASTIP_TOKEN_KEY = 'geckohub_jastip_token';

const DEFAULT_EVENT_CLASSES = [
  'Baby / Juvenile (< 20g)',
  'Sub-Adult (20g - 40g)',
  'Adult Male',
  'Adult Female',
  'High Morph / Black Night',
  'Tangerine / Sunglow',
  'Snow / Super Snow',
  'Open Class'
];

interface JastipOverviewEvent {
  id: string;
  title: string;
  eventDate?: string;
  eventTime?: string;
  eventLocation?: string;
  eventFee: number;
  eventClassFees: Record<string, number>;
  eventClasses: string[];
  jastipEnabled: boolean;
  eventQuota?: number;
  participantCount: number;
}

interface JastipContestModalProps {
  isOpen: boolean;
  onClose: () => void;
  callerIdentity: {
    userId: string;
    name: string;
    farmName?: string;
    phone: string;
    avatar?: string;
    role: string;
  };
  initialEventId?: string | null;
  initialPortal?: 'peserta' | 'penyedia';
  applyOnlyMode?: boolean;
  onJastipActivity?: () => void;
}

interface DraftReptileEntry {
  id: string;
  reptileName: string;
  species: string;
  morph: string;
  sex: string;
  weightAge: string;
  eventClass: string;
  photoUrl?: string;
}

function formatRp(n: number): string {
  return `Rp ${Math.max(0, Math.round(n || 0)).toLocaleString('id-ID')}`;
}

function formatOrderDateSlash(iso?: string): string {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  } catch {
    return '-';
  }
}

function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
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

function getOfficialClassFee(ev: JastipOverviewEvent | undefined, eventClass: string): number {
  if (!ev) return 50000;
  const clean = eventClass.trim();
  if (ev.eventClassFees && typeof ev.eventClassFees[clean] === 'number') {
    return ev.eventClassFees[clean];
  }
  const lower = clean.toLowerCase();
  for (const [k, v] of Object.entries(ev.eventClassFees || {})) {
    if (k.trim().toLowerCase() === lower && typeof v === 'number') {
      return v;
    }
  }
  return typeof ev.eventFee === 'number' ? ev.eventFee : 50000;
}

function formatOrderStatusLabel(status: JastipOrderStatus): string {
  return status === 'Menunggu Konfirmasi Penyedia' ? 'Menunggu Konfirmasi' : status;
}

function getStatusBadgeClass(status: JastipOrderStatus): string {
  switch (status) {
    case 'Selesai':
    case 'Berhasil Terdaftar':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'Pembayaran Terverifikasi':
    case 'Pendaftaran Diproses':
      return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50';
    case 'Pesanan Diterima':
    case 'Menunggu Pembayaran':
    case 'Menunggu Verifikasi':
    case 'Menunggu Konfirmasi Penyedia':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    case 'Ditolak':
    case 'Dibatalkan':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    default:
      return 'bg-neutral-800 text-neutral-300 border-neutral-700';
  }
}

async function compressUploadImage(file: File): Promise<{ dataUrl: string; fileName: string }> {
  const mime = (file.type || '').toLowerCase();
  const lowerName = file.name.toLowerCase();
  if (!/\.(jpe?g|png|webp)$/.test(lowerName) && !mime.startsWith('image/')) {
    throw new Error('Format file gambar harus JPG, JPEG, PNG, atau WEBP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran gambar maksimal 10 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Gambar tidak valid atau rusak.'));
      img.onload = () => {
        const maxWidth = 1280;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: String(reader.result), fileName: file.name });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.84),
          fileName: file.name
        });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const JastipContestModal: React.FC<JastipContestModalProps> = ({
  isOpen,
  onClose,
  callerIdentity,
  initialEventId,
  initialPortal = 'peserta',
  applyOnlyMode = false,
  onJastipActivity
}) => {
  const [portalRole, setPortalRole] = useState<'peserta' | 'penyedia'>(initialPortal);
  const [pesertaTab, setPesertaTab] = useState<'order' | 'my_orders' | 'apply'>(
    applyOnlyMode ? 'apply' : 'order'
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [pdfPreviewReport, setPdfPreviewReport] = useState<PrintReportOptions | null>(null);

  // Overview state (Peserta)
  const [globalEnabled, setGlobalEnabled] = useState(true);
  const [events, setEvents] = useState<JastipOverviewEvent[]>([]);
  const [providers, setProviders] = useState<JastipProvider[]>(() =>
    loadJastipProvidersBackup().filter((p) => p.status === 'approved' && p.isActive)
  );
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [isLoadingOverview, setIsLoadingOverview] = useState(false);

  // Order creation form (Peserta)
  const [partName, setPartName] = useState('');
  const [partFarm, setPartFarm] = useState('');
  const [partPhone, setPartPhone] = useState('');
  const [partCity, setPartCity] = useState('');
  const [draftReptiles, setDraftReptiles] = useState<DraftReptileEntry[]>([]);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // My Orders (Peserta)
  const [myOrders, setMyOrders] = useState<JastipOrder[]>([]);
  const [myComplaints, setMyComplaints] = useState<JastipComplaint[]>([]);
  const [mySummary, setMySummary] = useState({
    totalOrders: 0,
    activeOrders: 0,
    completedOrders: 0,
    totalRegistrationFee: 0,
    totalJastipFee: 0,
    totalAdditionalFee: 0,
    totalPaidAmount: 0
  });
  const [myOrderStatusFilter, setMyOrderStatusFilter] = useState('all');

  // Payment proof upload modal/inline (Peserta)
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<'qris' | 'bank'>('qris');
  const [paySenderName, setPaySenderName] = useState('');
  const [payProofUrl, setPayProofUrl] = useState<string | undefined>(undefined);
  const [payProofName, setPayProofName] = useState<string | undefined>(undefined);
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  // Complaint modal (Peserta)
  const [complaintOrder, setComplaintOrder] = useState<JastipOrder | null>(null);
  const [complaintType, setComplaintType] = useState<'komplain' | 'pembatalan'>('komplain');
  const [complaintMessage, setComplaintMessage] = useState('');
  const [isSubmittingComplaint, setIsSubmittingComplaint] = useState(false);

  // Provider Apply form
  const [applyUsername, setApplyUsername] = useState('');
  const [applyPassword, setApplyPassword] = useState('');
  const [applyServiceName, setApplyServiceName] = useState('');
  const [applyOwnerName, setApplyOwnerName] = useState('');
  const [applyPhone, setApplyPhone] = useState('');
  const [applyCity, setApplyCity] = useState('');
  const [applyBio, setApplyBio] = useState('');
  const [applyEventIds, setApplyEventIds] = useState<string[]>([]);
  const [applyFee, setApplyFee] = useState('');
  const [applyAddFee, setApplyAddFee] = useState('');
  const [applyAddNote, setApplyAddNote] = useState('');
  const [applyQuota, setApplyQuota] = useState('');
  const [applyBankInfo, setApplyBankInfo] = useState('');
  const [applyQrisUrl, setApplyQrisUrl] = useState('');
  const [applyMsg, setApplyMsg] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [isSubmittingApply, setIsSubmittingApply] = useState(false);

  // Provider Portal Auth & Dashboard State (Role 2)
  const [jastipToken, setJastipToken] = useState<string>(() => {
    try {
      return sessionStorage.getItem(JASTIP_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [providerTab, setProviderTab] = useState<'orders' | 'profile' | 'income'>('orders');
  const [providerProfile, setProviderProfile] = useState<JastipProvider | null>(null);
  const [providerEvents, setProviderEvents] = useState<
    Array<JastipOverviewEvent & { usedQuota: number; remainingQuota: number }>
  >([]);
  const [providerOrders, setProviderOrders] = useState<JastipOrder[]>([]);
  const [providerFinancials, setProviderFinancials] = useState<JastipProviderFinancialRow | null>(null);
  const [provOrderFilter, setProvOrderFilter] = useState('all');
  const [provOrderSearch, setProvOrderSearch] = useState('');

  // Provider Order Action states
  const [rejectOrderId, setRejectOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [registerOrderId, setRegisterOrderId] = useState<string | null>(null);
  const [regCodeDraft, setRegCodeDraft] = useState('');
  const [regNoteDraft, setRegNoteDraft] = useState('');
  const [regProofUrl, setRegProofUrl] = useState<string | undefined>(undefined);
  const [regProofFileName, setRegProofFileName] = useState<string | undefined>(undefined);
  const [isUpdatingProviderOrder, setIsUpdatingProviderOrder] = useState(false);
  const [isRefreshingMyOrders, setIsRefreshingMyOrders] = useState(false);
  const [isRefreshingProvider, setIsRefreshingProvider] = useState(false);

  // Provider Profile edit drafts
  const [editServiceName, setEditServiceName] = useState('');
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editSpecies, setEditSpecies] = useState<string[]>(['Leopard Gecko']);
  const [editEventIds, setEditEventIds] = useState<string[]>([]);
  const [editFee, setEditFee] = useState('35000');
  const [editAddFee, setEditAddFee] = useState('0');
  const [editAddNote, setEditAddNote] = useState('');
  const [editQuota, setEditQuota] = useState('15');
  const [editBankInfo, setEditBankInfo] = useState('');
  const [editQrisUrl, setEditQrisUrl] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3400);
  }, []);

  const fetchOverview = useCallback(
    async (eventIdParam?: string) => {
      setIsLoadingOverview(true);
      try {
        const targetEvId = eventIdParam !== undefined ? eventIdParam : selectedEventId;
        const qs = new URLSearchParams();
        if (targetEvId) qs.set('eventId', targetEvId);
        qs.set('_ts', String(Date.now()));
        const url = `/api/jastip/overview?${qs.toString()}`;
        let res = await fetch(url, { cache: 'no-store' });
        let data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error);

        let provList: JastipProvider[] = Array.isArray(data.providers) ? data.providers : [];
        const cachedApproved = loadJastipProvidersBackup().filter(
          (p) =>
            p.status === 'approved' &&
            p.isActive &&
            (!targetEvId || !p.servedEventIds?.length || p.servedEventIds.includes(targetEvId))
        );
        const serverIds = new Set(provList.map((p) => p.id));
        const hasMissingCached = cachedApproved.some((cp) => !serverIds.has(cp.id));
        if (hasMissingCached) {
          const restored = await restoreMissingJastipDataToServer();
          if (restored.restoredCount > 0) {
            res = await fetch(url);
            data = await res.json();
            if (res.ok && data.success) {
              provList = Array.isArray(data.providers) ? data.providers : [];
            }
          }
        }

        setGlobalEnabled(data.globalEnabled !== false);
        const evList: JastipOverviewEvent[] = Array.isArray(data.events) ? data.events : [];
        setEvents(evList);
        if (provList.length > 0) {
          mergePublicJastipProvidersBackup(provList);
          setProviders(provList);
        } else if (cachedApproved.length > 0) {
          setProviders(cachedApproved);
        } else {
          setProviders([]);
        }
        if (!targetEvId && evList.length > 0) {
          const preferred =
            (initialEventId && evList.find((e) => e.id === initialEventId)) ||
            evList.find((e) => e.jastipEnabled) ||
            evList[0];
          if (preferred) {
            setSelectedEventId(preferred.id);
          }
        }
      } catch (err: any) {
        const cachedApproved = loadJastipProvidersBackup().filter(
          (p) => p.status === 'approved' && p.isActive
        );
        if (cachedApproved.length > 0) {
          setProviders(cachedApproved);
        }
        showToast(err?.message || 'Gagal memuat daftar Jastip Kontes.');
      } finally {
        setIsLoadingOverview(false);
      }
    },
    [initialEventId, selectedEventId, showToast]
  );

  const fetchMyOrders = useCallback(
    async (showFeedback = false) => {
      setIsRefreshingMyOrders(true);
      try {
        let res = await fetch(`/api/jastip/my-orders?_ts=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'x-user-id': callerIdentity.userId }
        });
        let data = await res.json();
        if (
          res.ok &&
          data.success &&
          Array.isArray(data.orders) &&
          data.orders.length === 0 &&
          loadJastipOrdersBackup().length > 0
        ) {
          const restored = await restoreMissingJastipDataToServer();
          if (restored.restoredCount > 0) {
            res = await fetch(`/api/jastip/my-orders?_ts=${Date.now()}`, {
              cache: 'no-store',
              headers: { 'x-user-id': callerIdentity.userId }
            });
            data = await res.json();
          }
        }
        if (res.ok && data.success) {
          const ordersList: JastipOrder[] = Array.isArray(data.orders) ? data.orders : [];
          if (ordersList.length > 0) {
            mergeJastipOrdersBackup(ordersList);
          }
          setMyOrders(ordersList);
          setMyComplaints(Array.isArray(data.complaints) ? data.complaints : []);
          if (data.summary) setMySummary(data.summary);
          if (showFeedback) {
            showToast('Data pesanan Jastip berhasil dimuat ulang.');
          }
        } else if (showFeedback) {
          showToast(data?.error || 'Gagal memuat ulang pesanan Jastip.');
        }
      } catch {
        if (showFeedback) {
          showToast('Gagal menghubungi server saat memuat ulang data.');
        }
      } finally {
        setIsRefreshingMyOrders(false);
      }
    },
    [callerIdentity.userId, showToast]
  );

  const fetchProviderDashboard = useCallback(
    async (showFeedback = false) => {
      if (!jastipToken) return;
      setIsRefreshingProvider(true);
      try {
        let res = await fetch(`/api/jastip/provider/dashboard?_ts=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'x-jastip-token': jastipToken }
        });
        if ((res.status === 401 || res.status === 403) && loadJastipProvidersBackup().length > 0) {
          const restored = await restoreMissingJastipDataToServer();
          if (restored.restoredCount > 0) {
            res = await fetch(`/api/jastip/provider/dashboard?_ts=${Date.now()}`, {
              cache: 'no-store',
              headers: { 'x-jastip-token': jastipToken }
            });
          }
        }
        const data = await res.json();
        if (res.status === 401 || res.status === 403) {
          setJastipToken('');
          try {
            sessionStorage.removeItem(JASTIP_TOKEN_KEY);
          } catch {}
          setLoginError(data.error || 'Sesi penyedia jastip berakhir.');
          return;
        }
        if (res.ok && data.success) {
          if (data.backupProvider) {
            upsertJastipProviderBackup(data.backupProvider);
          }
          const prov: JastipProvider = data.provider;
          setProviderProfile(prov);
          setProviderEvents(Array.isArray(data.events) ? data.events : []);
          const provOrders: JastipOrder[] = Array.isArray(data.orders) ? data.orders : [];
          if (provOrders.length > 0) {
            mergeJastipOrdersBackup(provOrders);
          }
          setProviderOrders(provOrders);
          setProviderFinancials(data.financials || null);

          setEditServiceName(prov.serviceName || '');
          setEditOwnerName(prov.ownerName || '');
          setEditPhone(prov.phone || '');
          setEditCity(prov.city || '');
          setEditBio(prov.bio || '');
          setEditSpecies(prov.supportedSpecies?.length ? prov.supportedSpecies : ['Leopard Gecko']);
          setEditEventIds(prov.servedEventIds || []);
          setEditFee(String(prov.jastipFeePerReptile ?? 0));
          setEditAddFee(String(prov.additionalFeeDefault ?? 0));
          setEditAddNote(prov.additionalFeeNote || '');
          setEditQuota(String(prov.quotaPerEvent ?? 10));
          setEditBankInfo(prov.paymentBankInfo || '');
          setEditQrisUrl(prov.paymentQrisUrl || '');
          if (showFeedback) {
            showToast('Data Portal Jastiper berhasil dimuat ulang.');
          }
        } else if (showFeedback) {
          showToast(data?.error || 'Gagal memuat ulang Portal Jastiper.');
        }
      } catch {
        if (showFeedback) {
          showToast('Gagal menghubungi server saat memuat ulang data.');
        }
      } finally {
        setIsRefreshingProvider(false);
      }
    },
    [jastipToken, showToast]
  );

  useEffect(() => {
    if (!isOpen) return;
    if (applyOnlyMode) {
      setPortalRole('peserta');
      setPesertaTab('apply');
    } else {
      setPortalRole(initialPortal);
      setPesertaTab('order');
    }
    if (initialEventId) setSelectedEventId(initialEventId);
    setPartName(callerIdentity.name === 'Kolektor_Gecko' ? '' : callerIdentity.name || '');
    setPartFarm(callerIdentity.farmName || '');
    setPartPhone(callerIdentity.phone && callerIdentity.phone !== '-' ? callerIdentity.phone : '');
    if (!applyOnlyMode) {
      fetchOverview(initialEventId || undefined);
      fetchMyOrders();
      if (jastipToken) fetchProviderDashboard();
    }
  }, [
    isOpen,
    applyOnlyMode,
    initialEventId,
    initialPortal,
    callerIdentity.name,
    callerIdentity.farmName,
    callerIdentity.phone,
    fetchOverview,
    fetchMyOrders,
    jastipToken,
    fetchProviderDashboard
  ]);

  // Refetch providers when selected event changes so quotas are exact
  useEffect(() => {
    if (!isOpen || !selectedEventId) return;
    fetchOverview(selectedEventId);
  }, [isOpen, selectedEventId]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0],
    [events, selectedEventId]
  );

  const eventClassList = useMemo(() => {
    if (currentEvent?.eventClasses && currentEvent.eventClasses.length > 0) {
      return currentEvent.eventClasses;
    }
    return DEFAULT_EVENT_CLASSES;
  }, [currentEvent]);

  // Ensure at least 1 draft reptile with valid class
  useEffect(() => {
    if (!isOpen) return;
    setDraftReptiles((prev) => {
      if (prev.length === 0) {
        return [
          {
            id: `dr-${Date.now()}`,
            reptileName: '',
            species: 'Leopard Gecko',
            morph: '',
            sex: 'Male',
            weightAge: '',
            eventClass: eventClassList[0] || 'Open Class'
          }
        ];
      }
      return prev.map((r) =>
        eventClassList.includes(r.eventClass)
          ? r
          : { ...r, eventClass: eventClassList[0] || 'Open Class' }
      );
    });
  }, [isOpen, eventClassList]);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId),
    [providers, selectedProviderId]
  );

  // Live transparent itemized breakdown preview (Authoritative calculation runs again on backend)
  const breakdownPreview = useMemo(() => {
    const totalReg = draftReptiles.reduce(
      (sum, r) => sum + getOfficialClassFee(currentEvent, r.eventClass),
      0
    );
    const totalJastip = selectedProvider
      ? (selectedProvider.jastipFeePerReptile || 0) * draftReptiles.length
      : 0;
    const totalAdd = selectedProvider ? selectedProvider.additionalFeeDefault || 0 : 0;
    return {
      totalReg,
      totalJastip,
      totalAdd,
      totalAmount: totalReg + totalJastip + totalAdd
    };
  }, [draftReptiles, currentEvent, selectedProvider]);

  if (!isOpen) return null;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError(null);
    if (!currentEvent) {
      setOrderError('Pilih event kontes terlebih dahulu.');
      return;
    }
    if (!selectedProvider) {
      setOrderError('Pilih Penyedia Jastip resmi terlebih dahulu.');
      return;
    }
    if (!partName.trim() || !partPhone.trim() || !partCity.trim()) {
      setOrderError('Nama peserta, nomor WhatsApp aktif, dan kota asal wajib diisi.');
      return;
    }
    if (
      draftReptiles.length === 0 ||
      draftReptiles.some((r) => !r.reptileName.trim() || !r.morph.trim() || !r.eventClass.trim())
    ) {
      setOrderError('Lengkapi Nama/ID Reptil, Morph, dan Kelas Kontes pada setiap entri reptil.');
      return;
    }

    setIsSubmittingOrder(true);
    try {
      const res = await fetch('/api/jastip/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': callerIdentity.userId
        },
        body: JSON.stringify({
          participantUserId: callerIdentity.userId,
          eventId: currentEvent.id,
          providerId: selectedProvider.id,
          participantName: partName.trim(),
          participantFarmName: partFarm.trim() || undefined,
          participantPhone: partPhone.trim(),
          participantCity: partCity.trim(),
          reptiles: draftReptiles.map((r) => ({
            reptileName: r.reptileName.trim(),
            species: r.species,
            morph: r.morph.trim(),
            sex: r.sex,
            weightAge: r.weightAge.trim() || undefined,
            eventClass: r.eventClass,
            photoUrl: r.photoUrl
          }))
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setOrderError(data.error || 'Gagal mengajukan pesanan Jastip Kontes.');
        return;
      }
      if (data.order) {
        mergeJastipOrdersBackup([data.order]);
      }
      await fetchMyOrders();
      await fetchOverview(currentEvent.id);
      onJastipActivity?.();
      setDraftReptiles([
        {
          id: `dr-${Date.now()}`,
          reptileName: '',
          species: 'Leopard Gecko',
          morph: '',
          sex: 'Male',
          weightAge: '',
          eventClass: eventClassList[0] || 'Open Class'
        }
      ]);
      setPesertaTab('my_orders');
      showToast(`Pesanan Jastip ${data.order.id} berhasil diajukan ke ${selectedProvider.serviceName}.`);
    } catch {
      setOrderError('Gagal terhubung ke server saat mengirim pesanan Jastip.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleUploadPaymentProof = async (orderId: string) => {
    if (!payProofUrl) return;
    setIsSubmittingPay(true);
    try {
      const res = await fetch(`/api/jastip/orders/${orderId}/payment-proof`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': callerIdentity.userId
        },
        body: JSON.stringify({
          paymentMethod: payMethod,
          paymentAccountSender: paySenderName.trim() || undefined,
          paymentProof: payProofUrl,
          paymentProofFileName: payProofName
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      if (data.order) {
        mergeJastipOrdersBackup([data.order]);
      }
      setPayingOrderId(null);
      setPayProofUrl(undefined);
      setPayProofName(undefined);
      setPaySenderName('');
      await fetchMyOrders();
      onJastipActivity?.();
      showToast('Bukti pembayaran Jastip berhasil diunggah. Menunggu verifikasi jastiper.');
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      const res = await fetch(`/api/jastip/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': callerIdentity.userId
        },
        body: JSON.stringify({ reason: 'Dibatalkan oleh peserta kontes.' })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      if (data.order) {
        mergeJastipOrdersBackup([data.order]);
      }
      await fetchMyOrders();
      await fetchOverview(selectedEventId || undefined);
      showToast(`Pesanan ${orderId} berhasil dibatalkan.`);
    } catch (err: any) {
      showToast(err?.message || 'Gagal membatalkan pesanan.');
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintOrder || !complaintMessage.trim()) return;
    setIsSubmittingComplaint(true);
    try {
      const res = await fetch(`/api/jastip/orders/${complaintOrder.id}/complaint`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': callerIdentity.userId
        },
        body: JSON.stringify({
          type: complaintType,
          message: complaintMessage.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      setComplaintOrder(null);
      setComplaintMessage('');
      await fetchMyOrders();
      showToast('Laporan komplain dikirim ke Admin Utama GeckoHub.Id.');
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengirim komplain.');
    } finally {
      setIsSubmittingComplaint(false);
    }
  };

  const handleSubmitProviderApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyError(null);
    setApplyMsg(null);
    setIsSubmittingApply(true);
    try {
      const res = await fetch('/api/jastip/provider-apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: applyUsername.trim(),
          password: applyPassword,
          serviceName: applyServiceName.trim(),
          ownerName: applyOwnerName.trim(),
          phone: applyPhone.trim(),
          city: applyCity.trim(),
          bio: applyBio.trim(),
          supportedSpecies: ['Leopard Gecko'],
          servedEventIds: applyEventIds,
          jastipFeePerReptile: Math.max(0, Math.floor(Number(applyFee || 0))),
          additionalFeeDefault: Math.max(0, Math.floor(Number(applyAddFee || 0))),
          additionalFeeNote: applyAddNote.trim(),
          quotaPerEvent: Math.max(1, Math.floor(Number(applyQuota || 10))),
          paymentBankInfo: applyBankInfo.trim(),
          paymentQrisUrl: applyQrisUrl || undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setApplyError(data.error || 'Gagal mengajukan pendaftaran Penyedia Jastip.');
        return;
      }
      if (data.backupProvider) {
        upsertJastipProviderBackup(data.backupProvider);
      } else if (data.provider) {
        upsertJastipProviderBackup(data.provider);
      }
      setApplyMsg(
        `Pengajuan "${data.provider.serviceName}" (@${data.provider.username}) terkirim! Menunggu persetujuan Admin Utama sebelum dapat login.`
      );
      setApplyUsername('');
      setApplyPassword('');
      setApplyServiceName('');
      setApplyQrisUrl('');
    } catch {
      setApplyError('Gagal terhubung ke server saat mengajukan pendaftaran.');
    } finally {
      setIsSubmittingApply(false);
    }
  };

  // Role 2 Actions
  const handleProviderLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      let res = await fetch('/api/jastip/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword
        })
      });
      if ((res.status === 401 || res.status === 403) && loadJastipProvidersBackup().length > 0) {
        const restored = await restoreMissingJastipDataToServer();
        if (restored.restoredCount > 0) {
          res = await fetch('/api/jastip/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: loginUsername.trim(),
              password: loginPassword
            })
          });
        }
      }
      const data = await res.json();
      if (!res.ok || !data.success || !data.jastipToken) {
        setLoginError(data.error || 'Username atau password salah !');
        return;
      }
      if (data.backupProvider) {
        upsertJastipProviderBackup(data.backupProvider);
      }
      setJastipToken(data.jastipToken);
      try {
        sessionStorage.setItem(JASTIP_TOKEN_KEY, data.jastipToken);
      } catch {}
      setLoginPassword('');
      showToast(`Selamat datang di Portal Jastiper Kontes, ${data.provider?.serviceName || ''}!`);
    } catch {
      setLoginError('Gagal terhubung ke portal jastiper kontes.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleProviderLogout = () => {
    setJastipToken('');
    setProviderProfile(null);
    setProviderOrders([]);
    try {
      sessionStorage.removeItem(JASTIP_TOKEN_KEY);
    } catch {}
  };

  const handleProviderDecision = async (
    orderId: string,
    decision: 'accept' | 'reject',
    reason?: string
  ) => {
    setIsUpdatingProviderOrder(true);
    try {
      const res = await fetch(`/api/jastip/provider/orders/${orderId}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-jastip-token': jastipToken
        },
        body: JSON.stringify({ decision, reason })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      setRejectOrderId(null);
      setRejectReason('');
      await fetchProviderDashboard();
      onJastipActivity?.();
      showToast(
        decision === 'accept'
          ? `Pesanan ${orderId} diterima. Menunggu pembayaran peserta.`
          : `Pesanan ${orderId} ditolak.`
      );
    } catch (err: any) {
      showToast(err?.message || 'Gagal memproses keputusan pesanan.');
    } finally {
      setIsUpdatingProviderOrder(false);
    }
  };

  const handleProviderStatusUpdate = async (
    orderId: string,
    nextStatus: JastipOrderStatus,
    extra?: {
      contestRegCode?: string;
      registrationNotes?: string;
      registrationProof?: string;
      registrationProofFileName?: string;
    }
  ) => {
    setIsUpdatingProviderOrder(true);
    try {
      const res = await fetch(`/api/jastip/provider/orders/${orderId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-jastip-token': jastipToken
        },
        body: JSON.stringify({ nextStatus, ...extra })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      setRegisterOrderId(null);
      setRegCodeDraft('');
      setRegNoteDraft('');
      setRegProofUrl(undefined);
      setRegProofFileName(undefined);
      await fetchProviderDashboard();
      onJastipActivity?.();
      showToast(`Status pesanan ${orderId} diperbarui: ${nextStatus}`);
    } catch (err: any) {
      showToast(err?.message || 'Gagal memperbarui status pesanan.');
    } finally {
      setIsUpdatingProviderOrder(false);
    }
  };

  const handleSaveProviderProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const res = await fetch('/api/jastip/provider/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-jastip-token': jastipToken
        },
        body: JSON.stringify({
          serviceName: editServiceName.trim(),
          ownerName: editOwnerName.trim(),
          phone: editPhone.trim(),
          city: editCity.trim(),
          bio: editBio.trim(),
          supportedSpecies: editSpecies.length ? editSpecies : ['Leopard Gecko'],
          servedEventIds: editEventIds,
          jastipFeePerReptile: Math.max(0, Math.floor(Number(editFee || 0))),
          additionalFeeDefault: Math.max(0, Math.floor(Number(editAddFee || 0))),
          additionalFeeNote: editAddNote.trim(),
          quotaPerEvent: Math.max(1, Math.floor(Number(editQuota || 10))),
          paymentBankInfo: editBankInfo.trim(),
          paymentQrisUrl: editQrisUrl || ''
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      if (data.backupProvider) {
        upsertJastipProviderBackup(data.backupProvider);
      } else if (data.provider) {
        upsertJastipProviderBackup(data.provider);
      }
      await fetchProviderDashboard();
      await fetchOverview(selectedEventId || undefined);
      showToast('Profil, tarif jasa titip, dan kuota berhasil disimpan.');
    } catch (err: any) {
      showToast(err?.message || 'Gagal menyimpan profil penyedia jastip.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleDownloadProviderIncomeCsv = () => {
    const escapeXmlCell = (val: string | number) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const headers = [
      'ID Pesanan',
      'Waktu',
      'Event Kontes',
      'Peserta',
      'Jumlah Hewan',
      'Status',
      'Dana Pendaftaran Kontes [Diteruskan] (Rp)',
      'Pendapatan Jasa Titip Anda (Rp)',
      'Biaya Tambahan (Rp)',
      'Total Pembayaran (Rp)'
    ];
    const rows = providerOrders.map((o) => [
      { value: o.id, isText: true },
      { value: formatOrderDateSlash(o.createdAt), isText: true },
      { value: o.eventTitle, isText: true },
      { value: o.participantFarmName || o.participantName, isText: true },
      { value: Number(o.reptileCount || 0), isText: false },
      { value: formatOrderStatusLabel(o.status), isText: true },
      { value: Number(o.totalRegistrationFee || 0), isText: false },
      { value: Number(o.totalJastipFee || 0), isText: false },
      { value: Number(o.totalAdditionalFee || 0), isText: false },
      { value: Number(o.totalAmount || 0), isText: false }
    ]);

    const headerHtml = headers
      .map(
        (h) =>
          `<th align="center" valign="middle" style="text-align:center;vertical-align:middle;font-weight:bold;border:1px solid #d1d5db;background:#f3f4f6;padding:6px 10px;">${escapeXmlCell(h)}</th>`
      )
      .join('');

    const rowsHtml = rows
      .map(
        (row) =>
          `<tr>${row
            .map(
              (cell) =>
                `<td align="center" valign="middle" style="text-align:center;vertical-align:middle;border:1px solid #e5e7eb;padding:5px 10px;${
                  cell.isText ? "mso-number-format:'\\@';" : "mso-number-format:'0';"
                }">${escapeXmlCell(cell.value)}</td>`
            )
            .join('')}</tr>`
      )
      .join('');

    const excelHtml =
      `\uFEFF<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">` +
      `<head><meta charset="utf-8" /><style>table{border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt;}th,td{text-align:center;vertical-align:middle;}</style></head>` +
      `<body><table><thead><tr>${headerHtml}</tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Pendapatan-Jastip-${providerProfile?.username || 'provider'}-${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildProviderIncomeReportPayload = (): PrintReportOptions => {
    const totalJastip = providerOrders.reduce((acc, o) => acc + Number(o.totalJastipFee || 0), 0);
    const totalRegistration = providerOrders.reduce(
      (acc, o) => acc + Number(o.totalRegistrationFee || 0),
      0
    );
    const totalBruto = providerOrders.reduce((acc, o) => acc + Number(o.totalAmount || 0), 0);

    return {
      fileName: `Laporan-Pendapatan-Jastip-${providerProfile?.username || 'provider'}-${new Date().toISOString().slice(0, 10)}.pdf`,
      title: `Laporan Pendapatan Jastiper Kontes · ${providerProfile?.serviceName || 'Jastiper Kontes'}`,
      metaRows: [
        { label: 'Nama Jastiper', value: providerProfile?.serviceName || '-' },
        { label: 'Handle', value: providerProfile?.ownerName || '-' },
        { label: 'Kota / Alamat', value: providerProfile?.city || '-' },
        { label: 'No. WhatsApp', value: providerProfile?.phone || '-' }
      ],
      summaryCards: [
        { label: 'Total Pesanan', value: String(providerOrders.length) },
        { label: 'Pendapatan Jasa Titip', value: formatRp(totalJastip) },
        { label: 'Pendaftaran Kontes (Diteruskan)', value: formatRp(totalRegistration) },
        { label: 'Total Nilai Transaksi', value: formatRp(totalBruto) }
      ],
      tableHeaders: [
        'No',
        'ID Pesanan',
        'Waktu',
        'Event Kontes',
        'Peserta',
        'Jumlah Hewan',
        'Status',
        'Dana Pendaftaran',
        'Pendapatan Jastip',
        'Total Pembayaran'
      ],
      tableRows: providerOrders.map((o, idx) => [
        idx + 1,
        o.id,
        formatOrderDateSlash(o.createdAt),
        o.eventTitle,
        o.participantFarmName || o.participantName,
        `${o.reptileCount} hewan`,
        formatOrderStatusLabel(o.status),
        formatRp(o.totalRegistrationFee),
        formatRp(o.totalJastipFee),
        formatRp(o.totalAmount)
      ]),
      emptyMessage: 'Belum ada transaksi pada layanan Jastip Anda.',
      footerNote: 'Dicetak melalui Portal Jastiper Kontes GeckoHub.Id',
      centerBodyColumns: true,
      centerSummaryCards: true
    };
  };

  const handlePrintProviderIncomePdf = () => {
    setPdfPreviewReport(buildProviderIncomeReportPayload());
  };

  const filteredMyOrders = myOrders.filter((o) =>
    myOrderStatusFilter === 'all' ? true : o.status === myOrderStatusFilter
  );

  const filteredProviderOrders = providerOrders.filter((o) => {
    if (provOrderFilter !== 'all' && o.status !== provOrderFilter) return false;
    const q = provOrderSearch.trim().toLowerCase();
    if (q) {
      const hay = `${o.id} ${o.participantName} ${o.participantFarmName || ''} ${o.eventTitle} ${o.reptiles.map((r) => `${r.reptileName} ${r.morph}`).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-70 px-4 py-3 bg-neutral-900 border border-emerald-500/40 text-white rounded-xl shadow-2xl flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className="relative w-full max-w-6xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[93vh]">
        {/* Top Modal Header */}
        <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                {applyOnlyMode ? 'Daftar Jastiper Kontes' : 'Jasa Titip Kontes Hewan'}
              </h2>
              {!applyOnlyMode && (
                <p className="text-[11px] text-neutral-400">
                  Layanan Pendaftaran &amp; Pengantaran Kontes Terverifikasi
                </p>
              )}
            </div>
            {applyOnlyMode && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup Halaman"
                className="sm:hidden p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className={`flex items-center ${applyOnlyMode ? 'hidden sm:flex sm:justify-end' : 'justify-between sm:justify-end'} gap-2`}>
            {!applyOnlyMode && (
              /* Role Portal Switcher: Peserta Kontes vs Portal Jastiper Kontes */
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-900 border border-neutral-800">
                <button
                  type="button"
                  onClick={() => setPortalRole('peserta')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    portalRole === 'peserta'
                      ? 'bg-emerald-500 text-neutral-950'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  Peserta Kontes
                </button>
                <button
                  type="button"
                  onClick={() => setPortalRole('penyedia')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    portalRole === 'penyedia'
                      ? 'bg-emerald-500 text-neutral-950'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  Portal Jastiper Kontes
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Halaman"
              className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {portalRole === 'peserta' ? (
            <>
              {/* Peserta Sub-Tabs (Hidden in applyOnlyMode; Daftar Penyedia Jastip moved to Navbar) */}
              {!applyOnlyMode && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setPesertaTab('order')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border cursor-pointer ${
                      pesertaTab === 'order'
                        ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                        : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Pesan Jastip Kontes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPesertaTab('my_orders');
                      fetchMyOrders();
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border cursor-pointer ${
                      pesertaTab === 'my_orders'
                        ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                        : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                    }`}
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>Riwayat Pesanan Saya</span>
                  </button>
                </div>
              )}

              {/* PESERTA TAB 1: PESAN JASTIP */}
              {pesertaTab === 'order' && (
                <form onSubmit={handleSubmitOrder} className="space-y-5">
                  {!globalEnabled && (
                    <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        Layanan Jastip Kontes sedang dinonaktifkan sementara oleh Admin Utama.
                      </span>
                    </div>
                  )}

                  {/* Step 1: Pilih Event Kontes & Lihat Tarif Resmi Per Kelas */}
                  <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-emerald-400" />
                        <span>1. Pilih Event Kontes &amp; Biaya Pendaftaran</span>
                      </h3>
                      {isLoadingOverview && (
                        <span className="text-[11px] text-neutral-400">Memuat data...</span>
                      )}
                    </div>

                    {events.length === 0 ? (
                      <p className="text-xs text-neutral-400">
                        Belum ada event kontes resmi yang tersedia saat ini.
                      </p>
                    ) : (
                      <>
                        <select
                          value={selectedEventId}
                          onChange={(e) => {
                            setSelectedEventId(e.target.value);
                            setSelectedProviderId('');
                          }}
                          className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs sm:text-sm font-semibold text-white focus:outline-none focus:border-emerald-500"
                        >
                          {events.map((ev) => (
                            <option key={ev.id} value={ev.id}>
                              {ev.title} ({ev.eventDate || '-'} · {ev.eventLocation || '-'})
                              {!ev.jastipEnabled ? ' [Jastip Nonaktif]' : ''}
                            </option>
                          ))}
                        </select>

                        {currentEvent && !currentEvent.jastipEnabled && (
                          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300">
                            Layanan Jastip untuk event ini sedang dinonaktifkan oleh Admin Utama.
                          </div>
                        )}

                        {currentEvent && (
                          <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-2 text-xs">
                            <div className="text-[11px] font-bold text-emerald-400">
                              Tarif Pendaftaran Event
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {eventClassList.map((cls) => (
                                <span
                                  key={cls}
                                  className="px-2.5 py-1 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] text-neutral-300"
                                >
                                  {cls}:{' '}
                                  <strong className="text-emerald-400 font-mono">
                                    {formatRp(getOfficialClassFee(currentEvent, cls))}
                                  </strong>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Step 2: Pilih Jastiper Kontes Hewan */}
                  <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Store className="w-4 h-4 text-emerald-400" />
                      <span>2. Pilih Jastiper Kontes Hewan</span>
                    </h3>

                    {providers.length === 0 ? (
                      <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-neutral-400">
                        <span>
                          Belum ada jastiper kontes aktif untuk event ini.
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {providers.map((prov) => {
                          const isSelected = selectedProviderId === prov.id;
                          const remQuota = prov.remainingQuotaForEvent ?? prov.quotaPerEvent;
                          const isFull = remQuota <= 0;
                          return (
                            <div
                              key={prov.id}
                              onClick={() => !isFull && setSelectedProviderId(prov.id)}
                              className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                                isFull
                                  ? 'bg-neutral-900/40 border-neutral-800 opacity-60 cursor-not-allowed'
                                  : isSelected
                                  ? 'bg-emerald-500/10 border-emerald-500 ring-1 ring-emerald-500/40 cursor-pointer'
                                  : 'bg-neutral-900 border-neutral-800 hover:border-neutral-700 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-sm font-black text-white min-w-0">
                                  {prov.serviceName}
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${
                                    isFull
                                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                                  }`}
                                >
                                  {isFull ? 'Kuota Penuh' : `Sisa Kuota: ${remQuota} slot`}
                                </span>
                              </div>

                              <div className="text-[11px] text-neutral-400">
                                Handler: {prov.ownerName}
                              </div>

                              {prov.bio && prov.bio.trim() && (
                                <p className="text-[11px] text-neutral-300 leading-snug">
                                  {prov.bio}
                                </p>
                              )}

                              {prov.city && prov.city.trim() && (
                                <div className="w-full overflow-x-auto no-scrollbar">
                                  <p className="text-[11px] text-neutral-400 whitespace-nowrap">
                                    {prov.city}
                                  </p>
                                </div>
                              )}

                              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                                <div className="p-2 rounded-lg bg-neutral-950 border border-neutral-800">
                                  <div className="text-[10px] text-neutral-400">Biaya Jasa Titip</div>
                                  <div className="font-mono font-bold text-white">
                                    {formatRp(prov.jastipFeePerReptile)}/ hewan
                                  </div>
                                </div>
                                <div className="p-2 rounded-lg bg-neutral-950 border border-neutral-800">
                                  <div className="text-[10px] text-neutral-400">Biaya Tambahan</div>
                                  <div className="font-mono font-bold text-neutral-200">
                                    {prov.additionalFeeDefault > 0
                                      ? formatRp(prov.additionalFeeDefault)
                                      : 'Rp 0'}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                                <span className="text-neutral-400">
                                  {prov.completedOrdersCount || 0} pesanan selesai
                                </span>
                                <a
                                  href={buildWhatsAppUrl(
                                    prov.phone,
                                    `Halo ${prov.serviceName}, saya ingin menanyakan layanan Jastip untuk event ${currentEvent?.title || ''}.`
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>Chat WA</span>
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Step 3: Data Peserta & Reptil */}
                  <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-400" />
                      <span>3. Data Peserta &amp; Hewan yang Dititipkan</span>
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-neutral-300 mb-1">
                          Nama Lengkap *
                        </label>
                        <input
                          type="text"
                          required
                          value={partName}
                          onChange={(e) => setPartName(e.target.value)}
                          placeholder="Nama peserta"
                          className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-neutral-300 mb-1">
                          Nama Farm (Opsional)
                        </label>
                        <input
                          type="text"
                          value={partFarm}
                          onChange={(e) => setPartFarm(e.target.value)}
                          placeholder="Contoh: Omah Reptile"
                          className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-neutral-300 mb-1">
                          No. WhatsApp Aktif *
                        </label>
                        <input
                          type="text"
                          required
                          value={partPhone}
                          onChange={(e) => setPartPhone(e.target.value)}
                          placeholder="Contoh: 0812xxxxxx"
                          className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-neutral-300 mb-1">
                          Kota Asal *
                        </label>
                        <input
                          type="text"
                          required
                          value={partCity}
                          onChange={(e) => setPartCity(e.target.value)}
                          placeholder="Malang / Jakarta / dll"
                          className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      {draftReptiles.map((rep, idx) => {
                        const clsFee = getOfficialClassFee(currentEvent, rep.eventClass);
                        return (
                          <div
                            key={rep.id}
                            className="p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 space-y-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-emerald-400">
                                Hewan #{idx + 1} · Biaya Kelas: {formatRp(clsFee)}
                              </span>
                              {draftReptiles.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftReptiles((prev) => prev.filter((x) => x.id !== rep.id))
                                  }
                                  aria-label="Hapus Hewan"
                                  title="Hapus"
                                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                  Kelas Kontes *
                                </label>
                                <select
                                  value={rep.eventClass}
                                  onChange={(e) =>
                                    setDraftReptiles((prev) =>
                                      prev.map((x) =>
                                        x.id === rep.id ? { ...x, eventClass: e.target.value } : x
                                      )
                                    )
                                  }
                                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                                >
                                  {eventClassList.map((cls) => (
                                    <option key={cls} value={cls}>
                                      {cls} ({formatRp(getOfficialClassFee(currentEvent, cls))})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                  Nama Hewan *
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={rep.reptileName}
                                  onChange={(e) =>
                                    setDraftReptiles((prev) =>
                                      prev.map((x) =>
                                        x.id === rep.id ? { ...x, reptileName: e.target.value } : x
                                      )
                                    )
                                  }
                                  placeholder="Contoh: BN-01 Obsidian"
                                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                  Morph *
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={rep.morph}
                                  onChange={(e) =>
                                    setDraftReptiles((prev) =>
                                      prev.map((x) =>
                                        x.id === rep.id ? { ...x, morph: e.target.value } : x
                                      )
                                    )
                                  }
                                  placeholder="Contoh: Black Night Pure"
                                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                  Jenis Kelamin
                                </label>
                                <select
                                  value={rep.sex}
                                  onChange={(e) =>
                                    setDraftReptiles((prev) =>
                                      prev.map((x) =>
                                        x.id === rep.id ? { ...x, sex: e.target.value } : x
                                      )
                                    )
                                  }
                                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                                >
                                  <option value="Male">Male</option>
                                  <option value="Female">Female</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                  Foto Hewan (Opsional)
                                </label>
                                {!rep.photoUrl && (
                                  <label className="w-full px-3 py-2 bg-neutral-950 hover:bg-neutral-800 border border-dashed border-neutral-700 rounded-xl text-neutral-300 flex items-center justify-center gap-1.5 cursor-pointer">
                                    <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Upload Foto</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={async (e) => {
                                        const f = e.target.files?.[0];
                                        if (!f) return;
                                        try {
                                          const enc = await compressUploadImage(f);
                                          setDraftReptiles((prev) =>
                                            prev.map((x) =>
                                              x.id === rep.id ? { ...x, photoUrl: enc.dataUrl } : x
                                            )
                                          );
                                        } catch (err: any) {
                                          showToast(err?.message || 'Gagal memuat foto.');
                                        } finally {
                                          e.target.value = '';
                                        }
                                      }}
                                    />
                                  </label>
                                )}
                              </div>
                            </div>

                            {rep.photoUrl && (
                              <div className="mt-2 rounded-xl overflow-hidden bg-neutral-950 border border-neutral-800 p-1.5 space-y-1">
                                <img
                                  src={rep.photoUrl}
                                  alt={rep.reptileName || 'Preview Foto Hewan'}
                                  className="w-full max-h-48 object-contain rounded-lg bg-black mx-auto"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftReptiles((prev) =>
                                      prev.map((x) =>
                                        x.id === rep.id ? { ...x, photoUrl: undefined } : x
                                      )
                                    )
                                  }
                                  className="w-full text-[11px] text-rose-400 hover:text-rose-300 font-semibold text-center cursor-pointer"
                                >
                                  Hapus Foto
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setDraftReptiles((prev) => [
                          ...prev,
                          {
                            id: `dr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                            reptileName: '',
                            species: 'Leopard Gecko',
                            morph: '',
                            sex: 'Male',
                            weightAge: '',
                            eventClass: eventClassList[0] || 'Open Class'
                          }
                        ])
                      }
                      className="w-full py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-dashed border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Hewan Lainnya</span>
                    </button>
                  </div>

                  {/* Step 4: Ringkasan Biaya */}
                  <div className="p-4 rounded-2xl bg-neutral-950 border border-emerald-500/30 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3 text-neutral-300">
                      <span>Biaya Pendaftaran Kontes ({draftReptiles.length} hewan):</span>
                      <span className="font-mono font-bold text-white whitespace-nowrap shrink-0">
                        {formatRp(breakdownPreview.totalReg)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-neutral-300">
                      <span>
                        Biaya Jasa Titip ({selectedProvider?.serviceName || 'Belum dipilih'}):
                      </span>
                      <span className="font-mono font-bold text-emerald-400 whitespace-nowrap shrink-0">
                        {formatRp(breakdownPreview.totalJastip)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-neutral-300">
                      <span>
                        Biaya Tambahan
                        {selectedProvider?.additionalFeeNote
                          ? ` (${selectedProvider.additionalFeeNote})`
                          : ''}
                        :
                      </span>
                      <span className="font-mono text-neutral-200 whitespace-nowrap shrink-0">
                        {formatRp(breakdownPreview.totalAdd)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-neutral-800 flex items-center justify-between">
                      <span className="font-black text-white text-sm">TOTAL PEMBAYARAN:</span>
                      <span className="text-lg font-black font-mono text-emerald-400">
                        {formatRp(breakdownPreview.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {orderError && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{orderError}</span>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={
                        isSubmittingOrder ||
                        !globalEnabled ||
                        !currentEvent?.jastipEnabled ||
                        !selectedProvider
                      }
                      className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-black text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                    >
                      {isSubmittingOrder ? 'Mengirim Pesanan...' : 'Lanjut'}
                    </button>
                  </div>
                </form>
              )}

              {/* PESERTA TAB 2: PESANAN & RIWAYAT SAYA */}
              {pesertaTab === 'my_orders' && (
                <div className="space-y-4">
                  {/* Personal Payment Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                      <div className="text-[11px] text-neutral-400">Total Pesanan Saya</div>
                      <div className="text-lg font-black font-mono text-white">
                        {mySummary.totalOrders}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                      <div className="text-[11px] text-neutral-400">Pendaftaran Kontes</div>
                      <div className="text-sm sm:text-base font-black font-mono text-white">
                        {formatRp(mySummary.totalRegistrationFee)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                      <div className="text-[11px] text-neutral-400">Total Jasa Titip</div>
                      <div className="text-sm sm:text-base font-black font-mono text-white">
                        {formatRp(mySummary.totalJastipFee)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-neutral-950 border border-emerald-500/30">
                      <div className="text-[11px] text-emerald-400">Total Terverifikasi</div>
                      <div className="text-sm sm:text-base font-black font-mono text-emerald-400">
                        {formatRp(mySummary.totalPaidAmount)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <select
                      value={myOrderStatusFilter}
                      onChange={(e) => setMyOrderStatusFilter(e.target.value)}
                      className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white"
                    >
                      <option value="all">Semua Status Pesanan ({myOrders.length})</option>
                      {JASTIP_ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {formatOrderStatusLabel(st)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isRefreshingMyOrders}
                      onClick={() => {
                        void fetchMyOrders(true);
                        void fetchOverview();
                      }}
                      className="px-3 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingMyOrders ? 'animate-spin' : ''}`} />
                      <span>Muat Ulang</span>
                    </button>
                  </div>

                  {filteredMyOrders.length === 0 ? (
                    <div className="p-10 text-center rounded-2xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
                      Anda belum memiliki pesanan Jastip Kontes pada filter ini.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredMyOrders.map((order) => {
                        const canUploadPay =
                          order.status === 'Pesanan Diterima' ||
                          order.status === 'Menunggu Pembayaran' ||
                          order.status === 'Menunggu Verifikasi';
                        const canCancelDirectly =
                          order.status !== 'Berhasil Terdaftar' &&
                          order.status !== 'Selesai' &&
                          order.status !== 'Ditolak' &&
                          order.status !== 'Dibatalkan';
                        return (
                          <div
                            key={order.id}
                            className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-xs font-black text-emerald-400">
                                    {order.id}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadgeClass(
                                      order.status
                                    )}`}
                                  >
                                    {formatOrderStatusLabel(order.status)}
                                  </span>
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {order.eventTitle}
                                </div>
                                <div className="text-xs text-neutral-300">
                                  Jastiper: <strong className="text-emerald-300">{order.providerServiceName}</strong> (
                                  {order.providerOwnerName}) · {order.reptileCount} Hewan
                                </div>
                              </div>

                              <div className="text-left sm:text-right text-xs space-y-0.5 shrink-0">
                                <div className="text-neutral-400">
                                  Pendaftaran: <span className="font-mono text-white">{formatRp(order.totalRegistrationFee)}</span>
                                </div>
                                <div className="text-neutral-400">
                                  Jasa Titip: <span className="font-mono text-emerald-400">{formatRp(order.totalJastipFee)}</span>
                                </div>
                                {order.totalAdditionalFee > 0 && (
                                  <div className="text-neutral-400">
                                    Tambahan: <span className="font-mono text-neutral-200">{formatRp(order.totalAdditionalFee)}</span>
                                  </div>
                                )}
                                <div className="text-sm font-black font-mono text-emerald-400">
                                  Total: {formatRp(order.totalAmount)}
                                </div>
                              </div>
                            </div>

                            {/* Rejection Reason */}
                            {order.rejectionReason && (
                              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                                Alasan Penolakan: {order.rejectionReason}
                              </div>
                            )}

                            {/* Bukti Pendaftaran Event */}
                            {(order.contestRegCode || order.registrationProofUrl) && (
                              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2 text-xs">
                                <div className="font-bold text-emerald-300 flex items-center justify-between gap-2 flex-wrap">
                                  <span>Bukti Pendaftaran Event</span>
                                  {order.contestRegCode && (
                                    <span className="px-2.5 py-0.5 rounded bg-neutral-950 border border-emerald-500/40 font-mono text-emerald-300">
                                      No. Reg: {order.contestRegCode}
                                    </span>
                                  )}
                                </div>
                                {order.registrationNotes && (
                                  <div className="text-neutral-200">{order.registrationNotes}</div>
                                )}
                                {order.registrationProofUrl && (
                                  <div className="flex flex-col gap-2 w-full">
                                    <button
                                      type="button"
                                      onClick={() => setZoomImageUrl(order.registrationProofUrl || null)}
                                      className="w-full px-3 py-2 rounded-lg bg-neutral-950 text-emerald-300 border border-emerald-500/30 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5 shrink-0" />
                                      <span>Lihat Bukti Registrasi</span>
                                    </button>
                                    <a
                                      href={order.registrationProofUrl}
                                      download={`Bukti-Registrasi-${order.id}.jpg`}
                                      className="w-full px-3 py-2 rounded-lg bg-emerald-500 text-neutral-950 font-bold flex items-center justify-center gap-1.5"
                                    >
                                      <Download className="w-3.5 h-3.5 shrink-0" />
                                      <span>Unduh Bukti</span>
                                    </a>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Inline Payment Upload Form */}
                            {payingOrderId === order.id && (
                              <div className="p-3.5 rounded-xl bg-neutral-900 border border-emerald-500/40 space-y-3 text-xs">
                                <div className="font-bold text-white">
                                  Kirim Bukti ({formatRp(order.totalAmount)})
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setPayMethod('qris')}
                                    className={`py-2 rounded-xl border font-bold cursor-pointer ${
                                      payMethod === 'qris'
                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                                        : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                                    }`}
                                  >
                                    QRIS
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPayMethod('bank')}
                                    className={`py-2 rounded-xl border font-bold cursor-pointer ${
                                      payMethod === 'bank'
                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                                        : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                                    }`}
                                  >
                                    Transfer Bank
                                  </button>
                                </div>

                                {payMethod === 'qris' ? (
                                  (() => {
                                    const orderProvider = providers.find((p) => p.id === order.providerId);
                                    const jastiperQrisUrl =
                                      orderProvider?.paymentQrisUrl || order.providerPaymentQrisUrl || '';
                                    return (
                                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
                                        {jastiperQrisUrl ? (
                                          <>
                                            <img
                                              src={jastiperQrisUrl}
                                              alt={`QRIS ${order.providerServiceName}`}
                                              onClick={() => setZoomImageUrl(jastiperQrisUrl)}
                                              className="w-40 h-40 object-contain mx-auto bg-white p-1.5 rounded-lg cursor-zoom-in"
                                            />
                                            <p className="text-[11px] font-semibold text-emerald-300">
                                              QRIS {order.providerServiceName}
                                            </p>
                                          </>
                                        ) : (
                                          <p className="py-3 text-[11px] text-neutral-400">
                                            Jastiper belum menghubungkan QRIS
                                          </p>
                                        )}
                                      </div>
                                    );
                                  })()
                                ) : (
                                  <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-300">
                                    Rekening Jastiper:{' '}
                                    <strong className="text-emerald-300 font-mono">
                                      {providers.find((p) => p.id === order.providerId)?.paymentBankInfo ||
                                        order.providerPaymentBankInfo ||
                                        'Hubungi jastiper via WhatsApp untuk nomor rekening tujuan'}
                                    </strong>
                                  </div>
                                )}

                                <input
                                  type="text"
                                  value={paySenderName}
                                  onChange={(e) => setPaySenderName(e.target.value)}
                                  placeholder="Nama pengirim rekening (opsional)"
                                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                                />

                                <label className="w-full py-2.5 px-3 bg-neutral-950 hover:bg-neutral-800 border border-dashed border-emerald-500/40 rounded-xl text-neutral-200 font-semibold flex items-center justify-center gap-2 cursor-pointer">
                                  <Upload className="w-4 h-4 text-emerald-400" />
                                  <span>
                                    {payProofName || 'Pilih Foto Bukti Pembayaran (JPG/PNG)'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={async (e) => {
                                      const f = e.target.files?.[0];
                                      if (!f) return;
                                      try {
                                        const enc = await compressUploadImage(f);
                                        setPayProofUrl(enc.dataUrl);
                                        setPayProofName(enc.fileName);
                                      } catch (err: any) {
                                        showToast(err?.message || 'Gagal memuat bukti bayar.');
                                      } finally {
                                        e.target.value = '';
                                      }
                                    }}
                                  />
                                </label>

                                {payProofUrl && (
                                  <img
                                    src={payProofUrl}
                                    alt="Preview"
                                    className="max-h-40 rounded-lg mx-auto border border-neutral-800"
                                  />
                                )}

                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setPayingOrderId(null)}
                                    className="px-3 py-1.5 rounded-xl bg-neutral-800 text-neutral-300 font-semibold cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!payProofUrl || isSubmittingPay}
                                    onClick={() => handleUploadPaymentProof(order.id)}
                                    className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    {isSubmittingPay ? 'Mengirim...' : 'Kirim Bukti Bayar'}
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Action Bar */}
                            <div className="flex flex-col gap-2 pt-2 border-t border-neutral-800 text-xs">
                              {((canUploadPay && payingOrderId !== order.id) || canCancelDirectly) && (
                                <div className="flex items-center gap-2 w-full">
                                  {canUploadPay && payingOrderId !== order.id && (
                                    <button
                                      type="button"
                                      onClick={() => setPayingOrderId(order.id)}
                                      className="flex-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                      <Upload className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        {order.paymentProofUrl
                                          ? 'Ganti Bukti'
                                          : 'Kirim Bukti'}
                                      </span>
                                    </button>
                                  )}

                                  {canCancelDirectly && (
                                    <button
                                      type="button"
                                      onClick={() => handleCancelOrder(order.id)}
                                      className="flex-1 px-3 py-2 rounded-xl bg-neutral-900 hover:bg-rose-950 border border-neutral-800 text-rose-300 font-semibold flex items-center justify-center cursor-pointer"
                                    >
                                      Batalkan Pesanan
                                    </button>
                                  )}
                                </div>
                              )}

                              <a
                                href={buildWhatsAppUrl(
                                  order.providerPhone,
                                  `Halo ${order.providerServiceName}, saya peserta pesanan Jastip ${order.id} untuk event ${order.eventTitle}.`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-emerald-300 font-semibold flex items-center justify-center gap-1.5"
                              >
                                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Chat Whatsapp</span>
                              </a>

                              {order.status !== 'Dibatalkan' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setComplaintOrder(order);
                                    setComplaintType('komplain');
                                    setComplaintMessage('');
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <MessageSquareWarning className="w-3.5 h-3.5 shrink-0" />
                                  <span>Komplain</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* PESERTA TAB 3: DAFTAR JADI PENYEDIA JASTIP */}
              {pesertaTab === 'apply' && (
                <form
                  onSubmit={handleSubmitProviderApply}
                  className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3.5 text-xs"
                >
                  <div>
                    <h3 className="text-sm font-black text-white">
                      Pendaftaran Jastiper Kontes
                    </h3>
                    <p className="text-neutral-400 mt-0.5">
                      Pengajuan Anda akan diverifikasi oleh Admin Utama sebelum login portal jastiper kontes
                    </p>
                  </div>

                  {applyMsg && (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                      {applyMsg}
                    </div>
                  )}
                  {applyError && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300">
                      {applyError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Username Login*
                      </label>
                      <input
                        type="text"
                        required
                        value={applyUsername}
                        onChange={(e) => setApplyUsername(e.target.value)}
                        placeholder="contoh: jastip_jakarta"
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Password Login * (min. 6)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={applyPassword}
                        onChange={(e) => setApplyPassword(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Nama Jastiper *
                      </label>
                      <input
                        type="text"
                        required
                        value={applyServiceName}
                        onChange={(e) => setApplyServiceName(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Nama Pemilik *
                      </label>
                      <input
                        type="text"
                        required
                        value={applyOwnerName}
                        onChange={(e) => setApplyOwnerName(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Nomor WhatsApp*
                      </label>
                      <input
                        type="text"
                        required
                        value={applyPhone}
                        onChange={(e) => setApplyPhone(e.target.value)}
                        placeholder="Contoh: 0812xxxxxx"
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">Alamat Lengkap *</label>
                      <input
                        type="text"
                        required
                        value={applyCity}
                        onChange={(e) => setApplyCity(e.target.value)}
                        placeholder=""
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Tarif Jasa Titip / Hewan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={applyFee}
                        onChange={(e) => setApplyFee(e.target.value)}
                        placeholder="35000"
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl font-mono text-white placeholder-neutral-500"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Biaya Tambahan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={applyAddFee}
                        onChange={(e) => setApplyAddFee(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl font-mono text-white placeholder-neutral-500"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Kuota / Event
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={applyQuota}
                        onChange={(e) => setApplyQuota(e.target.value)}
                        placeholder="15"
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl font-mono text-white placeholder-neutral-500"
                      />
                    </div>
                  </div>

                  <input
                    type="text"
                    value={applyBankInfo}
                    onChange={(e) => setApplyBankInfo(e.target.value)}
                    placeholder="Nomer Rekening a.n. Nama Rekening (nama bank)"
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                  />

                  <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-2.5">
                    <div className="text-xs font-semibold text-neutral-300">
                      QRIS Pembayaran Jastip (Opsional)
                    </div>
                    <label className="w-full py-2.5 px-3 bg-neutral-950 hover:bg-neutral-800 border border-dashed border-emerald-500/40 rounded-xl text-neutral-200 font-semibold flex items-center justify-center gap-2 cursor-pointer text-xs">
                      <Upload className="w-4 h-4 text-emerald-400" />
                      <span>{applyQrisUrl ? 'Ganti QRIS Jastip' : 'Upload QRIS Jastip (JPG/PNG)'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            const enc = await compressUploadImage(f);
                            setApplyQrisUrl(enc.dataUrl);
                          } catch (err: any) {
                            showToast(err?.message || 'Gagal memuat gambar QRIS.');
                          } finally {
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {applyQrisUrl && (
                      <div className="flex flex-col items-center gap-2 pt-1">
                        <img
                          src={applyQrisUrl}
                          alt="Preview QRIS Jastip"
                          className="w-28 h-28 object-contain mx-auto bg-white p-1.5 rounded-lg border border-neutral-700"
                        />
                        <button
                          type="button"
                          onClick={() => setApplyQrisUrl('')}
                          className="px-3 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold cursor-pointer"
                        >
                          Hapus QRIS
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmittingApply}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isSubmittingApply ? 'Mengirim...' : 'Simpan'}
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : !jastipToken || !providerProfile ? (
            /* ROLE 2: LOGIN PORTAL JASTIPER KONTES */
            <div className="max-w-md mx-auto py-4">
              <div className="p-6 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
                <div className="text-center">
                  <h3 className="text-base font-black text-white">Portal Jastiper Kontes</h3>
                </div>

                <form onSubmit={handleProviderLogin} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">Username *</label>
                    <input
                      type="text"
                      required
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">Password *</label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                    />
                  </div>
                  {loginError && (
                    <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300">
                      {loginError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isLoggingIn}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-black cursor-pointer disabled:opacity-50"
                  >
                    {isLoggingIn ? 'Memeriksa...' : 'Masuk'}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            /* ROLE 2: DASHBOARD TERISOLASI PENYEDIA JASTIP */
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-black text-white">
                      {providerProfile.serviceName}
                    </h3>
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {providerProfile.ownerName} · {providerProfile.city} · Biaya Jastip Anda:{' '}
                    <strong className="text-white font-mono">
                      {formatRp(providerProfile.jastipFeePerReptile)}/ hewan
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isRefreshingProvider}
                    onClick={() => void fetchProviderDashboard(true)}
                    className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingProvider ? 'animate-spin' : ''}`} />
                    <span>Muat Ulang</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleProviderLogout}
                    className="px-3 py-1.5 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar Akun</span>
                  </button>
                </div>
              </div>

              {/* Financial KPIs (Strictly separated from Contest Registration Fees) */}
              {providerFinancials && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-emerald-500/30">
                    <div className="text-[11px] text-emerald-400 font-semibold">
                      Pendapatan Jastip Anda
                    </div>
                    <div className="text-lg font-black font-mono text-emerald-400 mt-0.5">
                      {formatRp(providerFinancials.totalJastipIncome)}
                    </div>
                    <div className="text-[10px] text-neutral-500">
                      Terpisah dari dana pendaftaran kontes
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800">
                    <div className="text-[11px] text-neutral-400">
                      Dana Pendaftaran Kontes (Diteruskan)
                    </div>
                    <div className="text-lg font-black font-mono text-white mt-0.5">
                      {formatRp(providerFinancials.totalRegistrationFee)}
                    </div>
                    <div className="text-[10px] text-neutral-500">Hak pendaftaran resmi event</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800">
                    <div className="text-[11px] text-neutral-400">Total Pesanan Masuk</div>
                    <div className="text-lg font-black font-mono text-white mt-0.5">
                      {providerFinancials.totalOrders}
                    </div>
                    <div className="text-[10px] text-neutral-500">
                      {providerFinancials.completedOrders} selesai/terdaftar
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800">
                    <div className="text-[11px] text-neutral-400">Total Hewan Dititipkan</div>
                    <div className="text-lg font-black font-mono text-white mt-0.5">
                      {providerFinancials.totalReptiles}
                    </div>
                    <div className="text-[10px] text-neutral-500">
                      Kuota per event: {providerProfile.quotaPerEvent}
                    </div>
                  </div>
                </div>
              )}

              {/* Provider Sub-Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setProviderTab('orders')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    providerTab === 'orders'
                      ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                      : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                  }`}
                >
                  Pesanan Masuk
                </button>
                <button
                  type="button"
                  onClick={() => setProviderTab('profile')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    providerTab === 'profile'
                      ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                      : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                  }`}
                >
                  Profil, Tarif &amp; Kuota
                </button>
                <button
                  type="button"
                  onClick={() => setProviderTab('income')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    providerTab === 'income'
                      ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                      : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                  }`}
                >
                  Laporan Pendapatan
                </button>
              </div>

              {providerTab === 'orders' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={provOrderSearch}
                      onChange={(e) => setProvOrderSearch(e.target.value)}
                      placeholder="Cari ID pesanan, peserta, event, morph..."
                      className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white"
                    />
                    <select
                      value={provOrderFilter}
                      onChange={(e) => setProvOrderFilter(e.target.value)}
                      className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white"
                    >
                      <option value="all">Semua Status Pesanan ({providerOrders.length})</option>
                      {JASTIP_ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {formatOrderStatusLabel(st)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredProviderOrders.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
                      Belum ada pesanan Jastip yang masuk ke layanan Anda.
                    </div>
                  ) : (
                    filteredProviderOrders.map((order) => (
                      <div
                        key={order.id}
                        className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-black text-emerald-400">
                                {order.id}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadgeClass(
                                  order.status
                                )}`}
                              >
                                {formatOrderStatusLabel(order.status)}
                              </span>
                            </div>
                            <div className="text-sm font-bold text-white">{order.eventTitle}</div>
                            <div className="text-xs text-neutral-300">
                              Peserta:{' '}
                              <strong className="text-white">
                                {order.participantFarmName
                                  ? `${order.participantFarmName} (${order.participantName})`
                                  : order.participantName}
                              </strong>{' '}
                              · WA: {order.participantPhone} · {order.participantCity}
                            </div>
                          </div>

                          <div className="text-left sm:text-right text-xs space-y-0.5 shrink-0">
                            <div className="text-neutral-400">
                              Pendaftaran Kontes: {formatRp(order.totalRegistrationFee)}
                            </div>
                            <div className="text-emerald-400 font-bold">
                              Jasa Titip: {formatRp(order.totalJastipFee)}
                            </div>
                            <div className="font-black font-mono text-emerald-400">
                              Total: {formatRp(order.totalAmount)}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {order.reptiles.map((r) => (
                            <div
                              key={r.id}
                              className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {r.photoUrl && (
                                  <img
                                    src={r.photoUrl}
                                    alt={r.reptileName}
                                    onClick={() => setZoomImageUrl(r.photoUrl || null)}
                                    className="w-9 h-9 rounded-lg object-cover cursor-pointer shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="font-bold text-white truncate">
                                    {r.reptileName} ({r.morph})
                                  </div>
                                  <div className="text-[11px] text-neutral-400">
                                    {r.species} · {r.sex} · {r.eventClass}
                                  </div>
                                </div>
                              </div>
                              <span className="font-mono text-[11px] text-neutral-300 shrink-0">
                                {formatRp(r.officialClassFee)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Reject Order Reason Box */}
                        {rejectOrderId === order.id && (
                          <div className="p-3 rounded-xl bg-neutral-900 border border-rose-500/40 space-y-2 text-xs">
                            <input
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="Tulis alasan penolakan pesanan (wajib)..."
                              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setRejectOrderId(null)}
                                className="px-3 py-1.5 rounded-xl bg-neutral-800 text-neutral-300 cursor-pointer"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                disabled={!rejectReason.trim() || isUpdatingProviderOrder}
                                onClick={() =>
                                  handleProviderDecision(order.id, 'reject', rejectReason.trim())
                                }
                                className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white font-bold cursor-pointer disabled:opacity-50"
                              >
                                Konfirmasi Tolak
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Upload Registration Proof Box */}
                        {registerOrderId === order.id && (
                          <div className="p-3.5 rounded-xl bg-neutral-900 border border-emerald-500/40 space-y-2.5 text-xs">
                            <div className="font-bold text-emerald-400">
                              Unggah Bukti Pendaftaran
                            </div>
                            <input
                              type="text"
                              value={regCodeDraft}
                              onChange={(e) => setRegCodeDraft(e.target.value)}
                              placeholder="Kode Registrasi Kontes dari Panitia (contoh: REG-2026-001)"
                              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white font-mono"
                            />
                            <input
                              type="text"
                              value={regNoteDraft}
                              onChange={(e) => setRegNoteDraft(e.target.value)}
                              placeholder="Catatan pendaftaran / nomor kandang (opsional)"
                              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                            />
                            <label className="w-full py-2 px-3 bg-neutral-950 hover:bg-neutral-800 border border-dashed border-emerald-500/40 rounded-xl text-neutral-200 font-semibold flex items-center justify-center gap-2 cursor-pointer">
                              <Upload className="w-4 h-4 text-emerald-400" />
                              <span>
                                {regProofFileName || 'Upload Foto Bukti'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  try {
                                    const enc = await compressUploadImage(f);
                                    setRegProofUrl(enc.dataUrl);
                                    setRegProofFileName(enc.fileName);
                                  } catch (err: any) {
                                    showToast(err?.message || 'Gagal memuat file bukti.');
                                  } finally {
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setRegisterOrderId(null)}
                                className="px-3 py-1.5 rounded-xl bg-neutral-800 text-neutral-300 cursor-pointer"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                disabled={isUpdatingProviderOrder}
                                onClick={() =>
                                  handleProviderStatusUpdate(order.id, 'Berhasil Terdaftar', {
                                    contestRegCode: regCodeDraft.trim(),
                                    registrationNotes: regNoteDraft.trim(),
                                    registrationProof: regProofUrl,
                                    registrationProofFileName: regProofFileName
                                  })
                                }
                                className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold cursor-pointer"
                              >
                                Simpan
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-col gap-2 pt-2 border-t border-neutral-800 text-xs">
                          {order.status === 'Menunggu Konfirmasi Penyedia' && (
                            <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                              <button
                                type="button"
                                disabled={isUpdatingProviderOrder}
                                onClick={() => handleProviderDecision(order.id, 'accept')}
                                className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold cursor-pointer"
                              >
                                Terima Pesanan
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectOrderId(order.id)}
                                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                              >
                                Tolak Pesanan
                              </button>
                            </div>
                          )}

                          {(order.status === 'Menunggu Verifikasi' ||
                            order.status === 'Menunggu Pembayaran') && (
                            <div className="w-full">
                              <button
                                type="button"
                                disabled={
                                  isUpdatingProviderOrder || order.status === 'Menunggu Pembayaran'
                                }
                                onClick={() =>
                                  handleProviderStatusUpdate(order.id, 'Pembayaran Terverifikasi')
                                }
                                className={`w-full px-3 py-2 rounded-xl font-bold text-center transition-colors ${
                                  order.status === 'Menunggu Pembayaran'
                                    ? 'bg-neutral-800 border border-neutral-700 text-neutral-500 cursor-not-allowed opacity-60'
                                    : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950 cursor-pointer disabled:opacity-50'
                                }`}
                              >
                                Verifikasi Pembayaran
                              </button>
                            </div>
                          )}

                          {order.status === 'Pembayaran Terverifikasi' && (
                            <div className="w-full">
                              <button
                                type="button"
                                disabled={isUpdatingProviderOrder}
                                onClick={() =>
                                  handleProviderStatusUpdate(order.id, 'Pendaftaran Diproses')
                                }
                                className="w-full px-3 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-neutral-950 font-bold text-center cursor-pointer"
                              >
                                Proses Pendaftaran
                              </button>
                            </div>
                          )}

                          {order.status === 'Pendaftaran Diproses' && (
                            <div className="w-full">
                              <button
                                type="button"
                                onClick={() => setRegisterOrderId(order.id)}
                                className="w-full px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-center cursor-pointer"
                              >
                                Upload Bukti Registrasi
                              </button>
                            </div>
                          )}

                          {order.status === 'Berhasil Terdaftar' && (
                            <div className="w-full">
                              <button
                                type="button"
                                disabled={isUpdatingProviderOrder}
                                onClick={() => handleProviderStatusUpdate(order.id, 'Selesai')}
                                className="w-full px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-center cursor-pointer"
                              >
                                Tandai Selesai
                              </button>
                            </div>
                          )}

                          <div className="flex flex-col gap-2 w-full">
                            {/* Bukti Pendaftaran Event */}
                            {(order.contestRegCode || order.registrationProofUrl) && (
                              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2 text-xs">
                                <div className="font-bold text-emerald-300 flex items-center justify-between gap-2 flex-wrap">
                                  <span>Bukti Pendaftaran Event</span>
                                  {order.contestRegCode && (
                                    <span className="px-2.5 py-0.5 rounded bg-neutral-950 border border-emerald-500/40 font-mono text-emerald-300">
                                      No. Reg: {order.contestRegCode}
                                    </span>
                                  )}
                                </div>
                                {order.registrationNotes && (
                                  <div className="text-neutral-200">{order.registrationNotes}</div>
                                )}
                                {order.registrationProofUrl && (
                                  <div className="flex flex-col gap-2 w-full">
                                    <button
                                      type="button"
                                      onClick={() => setZoomImageUrl(order.registrationProofUrl || null)}
                                      className="w-full px-3 py-2 rounded-lg bg-neutral-950 text-emerald-300 border border-emerald-500/30 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5 shrink-0" />
                                      <span>Lihat Bukti Registrasi</span>
                                    </button>
                                    <a
                                      href={order.registrationProofUrl}
                                      download={`Bukti-Registrasi-${order.id}.jpg`}
                                      className="w-full px-3 py-2 rounded-lg bg-emerald-500 text-neutral-950 font-bold flex items-center justify-center gap-1.5"
                                    >
                                      <Download className="w-3.5 h-3.5 shrink-0" />
                                      <span>Unduh Bukti</span>
                                    </a>
                                  </div>
                                )}
                              </div>
                            )}

                            {order.paymentProofUrl && (
                              <button
                                type="button"
                                onClick={() => setZoomImageUrl(order.paymentProofUrl || null)}
                                className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-700 text-emerald-300 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 shrink-0" />
                                <span>Lihat Bukti Bayar</span>
                              </button>
                            )}

                            <a
                              href={buildWhatsAppUrl(
                                order.participantPhone,
                                `Halo ${order.participantName}, kami dari ${providerProfile.serviceName} mengonfirmasi pesanan Jastip ${order.id} untuk event ${order.eventTitle}.`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-700 text-emerald-300 font-semibold flex items-center justify-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>Whatsapp</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {providerTab === 'profile' && (
                <form
                  onSubmit={handleSaveProviderProfile}
                  className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3.5 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Nama Jastip *
                      </label>
                      <input
                        type="text"
                        required
                        value={editServiceName}
                        onChange={(e) => setEditServiceName(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Nama Pemilik *
                      </label>
                      <input
                        type="text"
                        required
                        value={editOwnerName}
                        onChange={(e) => setEditOwnerName(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Nomor WhatsApp *
                      </label>
                      <input
                        type="text"
                        required
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">Kota *</label>
                      <input
                        type="text"
                        required
                        value={editCity}
                        onChange={(e) => setEditCity(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Biaya Jasa Titip / Hewan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={editFee}
                        onChange={(e) => setEditFee(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl font-mono text-emerald-300"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Biaya Tambahan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={editAddFee}
                        onChange={(e) => setEditAddFee(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1">
                        Kuota / Event
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={editQuota}
                        onChange={(e) => setEditQuota(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl font-mono text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={editAddNote}
                      onChange={(e) => setEditAddNote(e.target.value)}
                      placeholder="Keterangan biaya tambahan (opsional)"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                    />
                    <input
                      type="text"
                      value={editBankInfo}
                      onChange={(e) => setEditBankInfo(e.target.value)}
                      placeholder="Info Rekening Pembayaran Jastip"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-2.5">
                    <div className="text-xs font-semibold text-neutral-300">
                      QRIS Pembayaran Jastip
                    </div>
                    <label className="w-full py-2.5 px-3 bg-neutral-950 hover:bg-neutral-800 border border-dashed border-emerald-500/40 rounded-xl text-neutral-200 font-semibold flex items-center justify-center gap-2 cursor-pointer text-xs">
                      <Upload className="w-4 h-4 text-emerald-400" />
                      <span>{editQrisUrl ? 'Ganti QRIS Jastip' : 'Upload QRIS Jastip (JPG/PNG)'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            const enc = await compressUploadImage(f);
                            setEditQrisUrl(enc.dataUrl);
                          } catch (err: any) {
                            showToast(err?.message || 'Gagal memuat gambar QRIS.');
                          } finally {
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {editQrisUrl && (
                      <div className="flex flex-col items-center gap-2 pt-1">
                        <img
                          src={editQrisUrl}
                          alt="QRIS Jastip"
                          onClick={() => setZoomImageUrl(editQrisUrl)}
                          className="w-28 h-28 object-contain mx-auto bg-white p-1.5 rounded-lg border border-neutral-700 cursor-zoom-in"
                        />
                        <button
                          type="button"
                          onClick={() => setEditQrisUrl('')}
                          className="px-3 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold cursor-pointer"
                        >
                          Hapus QRIS
                        </button>
                      </div>
                    )}
                  </div>

                  {providerEvents.length > 0 && (
                    <div>
                      <label className="block font-semibold text-neutral-300 mb-1.5">
                        Event yang dilayani
                      </label>
                      <div className="space-y-1.5 p-3 rounded-xl bg-neutral-900 border border-neutral-800 max-h-36 overflow-y-auto">
                        {providerEvents.map((ev) => (
                          <label key={ev.id} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editEventIds.includes(ev.id)}
                              onChange={(e) =>
                                setEditEventIds((prev) =>
                                  e.target.checked
                                    ? [...prev, ev.id]
                                    : prev.filter((x) => x !== ev.id)
                                )
                              }
                              className="w-4 h-4 accent-emerald-500"
                            />
                            <span className="text-neutral-200">
                              {ev.title} (Terpakai: {ev.usedQuota} slot)
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Bio singkat layanan Anda"
                    className="w-full p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-white resize-none"
                  />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isSavingProfile ? 'Menyimpan...' : 'Simpan'}
                    </button>
                  </div>
                </form>
              )}

              {providerTab === 'income' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-end gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handlePrintProviderIncomePdf}
                      className="px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-neutral-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Laporan PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadProviderIncomeCsv}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Laporan CSV</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-neutral-800 bg-neutral-950">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-900 border-b border-neutral-800 text-[11px] text-neutral-400 uppercase">
                        <tr>
                          <th className="p-3">Pesanan</th>
                          <th className="p-3 text-center whitespace-nowrap">Waktu</th>
                          <th className="p-3 text-center">Event &amp; Peserta</th>
                          <th className="p-3 text-center">Status</th>
                          <th className="p-3 text-right">Pendaftaran Kontes (Diteruskan)</th>
                          <th className="p-3 text-right">Pendapatan Jastip</th>
                          <th className="p-3 text-right">Total Pembayaran</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-800/80">
                        {providerOrders.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-6 text-center text-neutral-500">
                              Belum ada transaksi pada layanan Jastip Anda.
                            </td>
                          </tr>
                        ) : (
                          providerOrders.map((o) => (
                            <tr key={o.id}>
                              <td className="p-3 font-mono font-bold text-emerald-400">{o.id}</td>
                              <td className="p-3 text-center font-mono text-neutral-300 whitespace-nowrap">
                                {formatOrderDateSlash(o.createdAt)}
                              </td>
                              <td className="p-3 text-center">
                                <div className="text-white font-semibold">{o.eventTitle}</div>
                                <div className="text-[11px] text-neutral-400">
                                  {o.participantFarmName || o.participantName} · {o.reptileCount} hewan
                                </div>
                              </td>
                              <td className="p-3 text-center text-neutral-200">{formatOrderStatusLabel(o.status)}</td>
                              <td className="p-3 text-right font-mono text-neutral-300">
                                {formatRp(o.totalRegistrationFee)}
                              </td>
                              <td className="p-3 text-right font-mono font-bold text-emerald-400">
                                {formatRp(o.totalJastipFee)}
                              </td>
                              <td className="p-3 text-right font-mono font-bold text-emerald-400">
                                {formatRp(o.totalAmount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* COMPLAINT MODAL */}
      {complaintOrder && (
        <div
          className="fixed inset-0 z-70 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setComplaintOrder(null)}
        >
          <div
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Ajukan Komplain / Pembatalan ({complaintOrder.id})
              </h3>
              <button
                type="button"
                onClick={() => setComplaintOrder(null)}
                className="p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitComplaint} className="space-y-3 text-xs">
              <select
                value={complaintType}
                onChange={(e) => setComplaintType(e.target.value as any)}
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
              >
                <option value="komplain">Komplain Layanan Penyedia Jastip</option>
                <option value="pembatalan">Permintaan Pembatalan ke Admin Utama</option>
              </select>
              <textarea
                required
                rows={3}
                value={complaintMessage}
                onChange={(e) => setComplaintMessage(e.target.value)}
                placeholder="Jelaskan kendala atau alasan permintaan pembatalan Anda..."
                className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-white resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComplaintOrder(null)}
                  className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingComplaint}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold cursor-pointer"
                >
                  {isSubmittingComplaint ? 'Mengirim...' : 'Kirim ke Admin Utama'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMAGE ZOOM LIGHTBOX */}
      {zoomImageUrl && (
        <div
          className="fixed inset-0 z-70 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomImageUrl(null)}
        >
          <div className="relative max-w-3xl w-full bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between">
              <span className="text-xs font-bold text-white">Pratinjau Gambar</span>
              <button
                type="button"
                onClick={() => setZoomImageUrl(null)}
                className="p-1.5 rounded-full bg-neutral-900 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex justify-center bg-black">
              <img
                src={zoomImageUrl}
                alt="Preview"
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
      <PdfReportModal
        report={pdfPreviewReport}
        onClose={() => setPdfPreviewReport(null)}
        onDownloaded={() => showToast('Laporan PDF berhasil diunduh.')}
        onPrinted={() => showToast('Tampilan cetak Laporan PDF dibuka.')}
      />
    </div>
  );
};
