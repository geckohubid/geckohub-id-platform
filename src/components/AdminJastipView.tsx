import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  Filter,
  History,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Users,
  X,
  XCircle
} from 'lucide-react';
import {
  JASTIP_ORDER_STATUSES,
  JastipAdminFinancialSummary,
  JastipComplaint,
  JastipOrder,
  JastipOrderStatus,
  JastipProvider,
  JastipProviderFinancialRow,
  JastipSettings
} from '../types/jastip';
import {
  loadJastipComplaintsBackup,
  loadJastipOrdersBackup,
  loadJastipProvidersBackup,
  removeJastipProviderBackupById,
  restoreMissingJastipDataToServer,
  saveJastipComplaintsBackup,
  saveJastipOrdersBackup,
  saveJastipProvidersBackup
} from '../utils/jastipBackup';

interface AdminJastipEventItem {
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

interface AdminJastipViewProps {
  adminToken: string;
}

const SPECIES_OPTIONS = [
  'Leopard Gecko',
  'African Fat Tail',
  'Crested Gecko',
  'Gargoyle Gecko',
  'Gecko Lainnya'
];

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

function formatRp(n: number): string {
  return `Rp ${Math.max(0, Math.round(n || 0)).toLocaleString('id-ID')}`;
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

export const AdminJastipView: React.FC<AdminJastipViewProps> = ({ adminToken }) => {
  const [subTab, setSubTab] = useState<
    'settings' | 'providers' | 'orders' | 'complaints' | 'financials'
  >('providers');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [jastipSettings, setJastipSettings] = useState<JastipSettings>({
    globalEnabled: true,
    updatedAt: ''
  });
  const [events, setEvents] = useState<AdminJastipEventItem[]>([]);
  const [providers, setProviders] = useState<JastipProvider[]>([]);
  const [orders, setOrders] = useState<JastipOrder[]>([]);
  const [complaints, setComplaints] = useState<JastipComplaint[]>([]);
  const [financialSummary, setFinancialSummary] = useState<JastipAdminFinancialSummary>({
    totalOrders: 0,
    pendingOrders: 0,
    inProgressOrders: 0,
    completedOrders: 0,
    cancelledOrRejectedOrders: 0,
    totalReptiles: 0,
    totalRegistrationFee: 0,
    totalJastipFee: 0,
    totalAdditionalFee: 0,
    totalGrossAmount: 0
  });
  const [providerFinancialRows, setProviderFinancialRows] = useState<
    JastipProviderFinancialRow[]
  >([]);

  // Event class fee editor state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventFeeDraft, setEventFeeDraft] = useState<string>('50000');
  const [classFeesDraft, setClassFeesDraft] = useState<Record<string, string>>({});
  const [newClassNameInput, setNewClassNameInput] = useState('');
  const [newClassFeeInput, setNewClassFeeInput] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Provider Add/Edit modal state
  const [providerFilter, setProviderFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [providerSearch, setProviderSearch] = useState('');
  const [isProviderFormOpen, setIsProviderFormOpen] = useState(false);
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);
  const [provUsername, setProvUsername] = useState('');
  const [provPassword, setProvPassword] = useState('');
  const [provServiceName, setProvServiceName] = useState('');
  const [provOwnerName, setProvOwnerName] = useState('');
  const [provPhone, setProvPhone] = useState('');
  const [provCity, setProvCity] = useState('');
  const [provBio, setProvBio] = useState('');
  const [provSpecies, setProvSpecies] = useState<string[]>(['Leopard Gecko']);
  const [provServedEventIds, setProvServedEventIds] = useState<string[]>([]);
  const [provFee, setProvFee] = useState('35000');
  const [provAddFee, setProvAddFee] = useState('0');
  const [provAddFeeNote, setProvAddFeeNote] = useState('');
  const [provQuota, setProvQuota] = useState('15');
  const [provBankInfo, setProvBankInfo] = useState('');
  const [isSavingProvider, setIsSavingProvider] = useState(false);
  const [confirmDeleteProvId, setConfirmDeleteProvId] = useState<string | null>(null);

  // Orders filters & control
  const [orderEventFilter, setOrderEventFilter] = useState('all');
  const [orderProviderFilter, setOrderProviderFilter] = useState('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [adminStatusTarget, setAdminStatusTarget] = useState<Record<string, JastipOrderStatus>>({});
  const [adminRegCodeInput, setAdminRegCodeInput] = useState<Record<string, string>>({});
  const [adminVerifyNoteInput, setAdminVerifyNoteInput] = useState<Record<string, string>>({});
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);

  // Complaint resolution state
  const [complaintFilter, setComplaintFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const [complaintNoteDraft, setComplaintNoteDraft] = useState<Record<string, string>>({});
  const [complaintCancelDraft, setComplaintCancelDraft] = useState<Record<string, boolean>>({});
  const [updatingComplaintId, setUpdatingComplaintId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  }, []);

  const authHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      'x-admin-token': adminToken
    }),
    [adminToken]
  );

  const fetchDashboard = useCallback(
    async (showFeedback = false) => {
      if (!adminToken) return;
      setIsLoading(true);
      setErrorMsg(null);
      try {
        let res = await fetch(`/api/jastip/admin/dashboard?_ts=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'x-admin-token': adminToken }
        });
        let data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Gagal memuat data manajemen Jastip Kontes.');
        }

        const cachedProvs = loadJastipProvidersBackup();
        const cachedOrders = loadJastipOrdersBackup();
        const cachedComplaints = loadJastipComplaintsBackup();
        const serverProvs: JastipProvider[] = Array.isArray(data.providers) ? data.providers : [];
        const serverOrders: JastipOrder[] = Array.isArray(data.orders) ? data.orders : [];
        const serverComplaints: JastipComplaint[] = Array.isArray(data.complaints) ? data.complaints : [];

        const serverProvIds = new Set(serverProvs.map((p) => p.id));
        const serverOrderIds = new Set(serverOrders.map((o) => o.id));
        const needsRestore =
          cachedProvs.some((cp) => !serverProvIds.has(cp.id)) ||
          cachedOrders.some((co) => !serverOrderIds.has(co.id)) ||
          (serverComplaints.length === 0 && cachedComplaints.length > 0);

        if (needsRestore) {
          const restored = await restoreMissingJastipDataToServer(adminToken);
          if (restored.restoredCount > 0) {
            res = await fetch(`/api/jastip/admin/dashboard?_ts=${Date.now()}`, {
              cache: 'no-store',
              headers: { 'x-admin-token': adminToken }
            });
            const retryData = await res.json();
            if (res.ok && retryData.success) {
              data = retryData;
            }
          }
        }

        setJastipSettings(data.jastipSettings || { globalEnabled: true, updatedAt: '' });
        setEvents(Array.isArray(data.events) ? data.events : []);
        const finalProvs = Array.isArray(data.providers) ? data.providers : [];
        const finalOrders = Array.isArray(data.orders) ? data.orders : [];
        const finalComplaints = Array.isArray(data.complaints) ? data.complaints : [];

        setProviders(finalProvs);
        setOrders(finalOrders);
        setComplaints(finalComplaints);
        if (Array.isArray(data.backupProviders) && data.backupProviders.length > 0) {
          saveJastipProvidersBackup(data.backupProviders);
        }
        if (finalOrders.length > 0) {
          saveJastipOrdersBackup(finalOrders);
        }
        if (finalComplaints.length > 0) {
          saveJastipComplaintsBackup(finalComplaints);
        }
        if (data.financialSummary) setFinancialSummary(data.financialSummary);
        setProviderFinancialRows(
          Array.isArray(data.providerFinancialRows) ? data.providerFinancialRows : []
        );
        if (showFeedback) {
          showToast('Data Jastip Kontes berhasil dimuat ulang.');
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Gagal memuat dashboard Jastip Admin Utama.');
      } finally {
        setIsLoading(false);
      }
    },
    [adminToken, showToast]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleToggleGlobalJastip = async () => {
    setIsSavingSettings(true);
    try {
      const next = !jastipSettings.globalEnabled;
      const res = await fetch('/api/jastip/admin/settings', {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ globalEnabled: next })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      setJastipSettings(data.jastipSettings);
      showToast(next ? 'Fitur Jastip Kontes diaktifkan.' : 'Fitur Jastip Kontes dinonaktifkan.');
    } catch (err: any) {
      showToast(err?.message || 'Gagal memperbarui pengaturan Jastip.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleToggleEventJastip = async (ev: AdminJastipEventItem) => {
    setIsSavingSettings(true);
    try {
      const res = await fetch('/api/jastip/admin/settings', {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({
          eventId: ev.id,
          jastipEnabled: !ev.jastipEnabled
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      await fetchDashboard();
      showToast(
        !ev.jastipEnabled
          ? `Jastip diaktifkan untuk "${ev.title}".`
          : `Jastip dinonaktifkan untuk "${ev.title}".`
      );
    } catch (err: any) {
      showToast(err?.message || 'Gagal memperbarui status Jastip event.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const openEditEventFees = (ev: AdminJastipEventItem) => {
    setEditingEventId(ev.id);
    setEventFeeDraft(String(ev.eventFee ?? 50000));
    const classList = ev.eventClasses.length > 0 ? ev.eventClasses : DEFAULT_EVENT_CLASSES;
    const draftMap: Record<string, string> = {};
    for (const cls of classList) {
      const val =
        ev.eventClassFees && typeof ev.eventClassFees[cls] === 'number'
          ? ev.eventClassFees[cls]
          : ev.eventFee ?? 50000;
      draftMap[cls] = String(val);
    }
    if (ev.eventClassFees) {
      for (const [k, v] of Object.entries(ev.eventClassFees)) {
        if (!(k in draftMap)) draftMap[k] = String(v);
      }
    }
    setClassFeesDraft(draftMap);
    setNewClassNameInput('');
    setNewClassFeeInput('');
  };

  const handleSaveEventFees = async (eventId: string) => {
    setIsSavingSettings(true);
    try {
      const numericFees: Record<string, number> = {};
      for (const [cls, raw] of Object.entries(classFeesDraft)) {
        const val = Math.max(0, Math.floor(Number(raw || 0)));
        if (cls.trim() && !Number.isNaN(val)) {
          numericFees[cls.trim()] = val;
        }
      }
      const res = await fetch('/api/jastip/admin/settings', {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({
          eventId,
          eventFee: Math.max(0, Math.floor(Number(eventFeeDraft || 0))),
          eventClassFees: numericFees
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      setEditingEventId(null);
      await fetchDashboard();
      showToast('Biaya pendaftaran resmi kontes per kelas berhasil disimpan.');
    } catch (err: any) {
      showToast(err?.message || 'Gagal menyimpan biaya kelas event.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const resetProviderForm = () => {
    setEditingProviderId(null);
    setProvUsername('');
    setProvPassword('');
    setProvServiceName('');
    setProvOwnerName('');
    setProvPhone('');
    setProvCity('');
    setProvBio('');
    setProvSpecies(['Leopard Gecko']);
    setProvServedEventIds([]);
    setProvFee('35000');
    setProvAddFee('0');
    setProvAddFeeNote('');
    setProvQuota('15');
    setProvBankInfo('');
  };

  const openAddProvider = () => {
    resetProviderForm();
    setIsProviderFormOpen(true);
  };

  const openEditProvider = (prov: JastipProvider) => {
    setEditingProviderId(prov.id);
    setProvUsername(prov.username);
    setProvPassword('');
    setProvServiceName(prov.serviceName);
    setProvOwnerName(prov.ownerName);
    setProvPhone(prov.phone);
    setProvCity(prov.city);
    setProvBio(prov.bio || '');
    setProvSpecies(prov.supportedSpecies.length > 0 ? prov.supportedSpecies : ['Leopard Gecko']);
    setProvServedEventIds(prov.servedEventIds || []);
    setProvFee(String(prov.jastipFeePerReptile ?? 0));
    setProvAddFee(String(prov.additionalFeeDefault ?? 0));
    setProvAddFeeNote(prov.additionalFeeNote || '');
    setProvQuota(String(prov.quotaPerEvent ?? 10));
    setProvBankInfo(prov.paymentBankInfo || '');
    setIsProviderFormOpen(true);
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProvider(true);
    try {
      const payload: Record<string, any> = {
        serviceName: provServiceName.trim(),
        ownerName: provOwnerName.trim(),
        phone: provPhone.trim(),
        city: provCity.trim(),
        bio: provBio.trim(),
        supportedSpecies: provSpecies.length > 0 ? provSpecies : ['Leopard Gecko'],
        servedEventIds: provServedEventIds,
        jastipFeePerReptile: Math.max(0, Math.floor(Number(provFee || 0))),
        additionalFeeDefault: Math.max(0, Math.floor(Number(provAddFee || 0))),
        additionalFeeNote: provAddFeeNote.trim(),
        quotaPerEvent: Math.max(1, Math.floor(Number(provQuota || 10))),
        paymentBankInfo: provBankInfo.trim()
      };
      if (!editingProviderId) {
        payload.username = provUsername.trim();
        payload.password = provPassword;
      } else if (provPassword.trim()) {
        payload.password = provPassword.trim();
      }

      const url = editingProviderId
        ? `/api/jastip/admin/providers/${editingProviderId}`
        : '/api/jastip/admin/providers';
      const method = editingProviderId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);

      if (Array.isArray(data.backupProviders)) {
        saveJastipProvidersBackup(data.backupProviders);
      }
      setIsProviderFormOpen(false);
      resetProviderForm();
      await fetchDashboard();
      showToast(
        editingProviderId
          ? 'Data Penyedia Jastip berhasil diperbarui.'
          : 'Akun Penyedia Jastip baru berhasil ditambahkan dan diaktifkan.'
      );
    } catch (err: any) {
      showToast(err?.message || 'Gagal menyimpan data Penyedia Jastip.');
    } finally {
      setIsSavingProvider(false);
    }
  };

  const handleUpdateProviderStatus = async (
    providerId: string,
    patch: { status?: 'approved' | 'rejected' | 'pending'; isActive?: boolean },
    successMsg: string
  ) => {
    try {
      const res = await fetch(`/api/jastip/admin/providers/${providerId}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify(patch)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      if (Array.isArray(data.backupProviders)) {
        saveJastipProvidersBackup(data.backupProviders);
      }
      await fetchDashboard();
      showToast(successMsg);
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengubah status penyedia jastip.');
    }
  };

  const handleDeleteProvider = async (providerId: string) => {
    try {
      const res = await fetch(`/api/jastip/admin/providers/${providerId}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      removeJastipProviderBackupById(providerId);
      if (Array.isArray(data.backupProviders)) {
        saveJastipProvidersBackup(data.backupProviders);
      }
      setConfirmDeleteProvId(null);
      await fetchDashboard();
      showToast('Akun Penyedia Jastip berhasil dihapus.');
    } catch (err: any) {
      showToast(err?.message || 'Gagal menghapus Penyedia Jastip.');
    }
  };

  const handleAdminOrderStatusUpdate = async (order: JastipOrder) => {
    const nextStatus = adminStatusTarget[order.id] || order.status;
    setUpdatingOrderId(order.id);
    try {
      const res = await fetch(`/api/jastip/admin/orders/${order.id}/verify`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          nextStatus,
          contestRegCode: adminRegCodeInput[order.id] ?? order.contestRegCode ?? '',
          note: adminVerifyNoteInput[order.id] || ''
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      await fetchDashboard();
      showToast(`Status pesanan ${order.id} diperbarui menjadi "${nextStatus}".`);
    } catch (err: any) {
      showToast(err?.message || 'Gagal memperbarui status pesanan.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleResolveComplaint = async (
    complaint: JastipComplaint,
    status: 'in_review' | 'resolved' | 'rejected'
  ) => {
    setUpdatingComplaintId(complaint.id);
    try {
      const res = await fetch(`/api/jastip/admin/complaints/${complaint.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({
          status,
          adminNote: complaintNoteDraft[complaint.id] || '',
          cancelOrder: Boolean(complaintCancelDraft[complaint.id])
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      await fetchDashboard();
      showToast('Tindak lanjut komplain berhasil disimpan.');
    } catch (err: any) {
      showToast(err?.message || 'Gagal menindaklanjuti komplain.');
    } finally {
      setUpdatingComplaintId(null);
    }
  };

  const handleDownloadFinancialCsv = () => {
    const headers = [
      'Penyedia Jastip',
      'Pemilik',
      'Username',
      'Status',
      'Total Pesanan',
      'Pesanan Selesai/Terdaftar',
      'Total Reptil',
      'Dana Pendaftaran Kontes (Rp)',
      'Pendapatan Jasa Titip (Rp)',
      'Biaya Tambahan (Rp)',
      'Total Bruto (Rp)'
    ];
    const rows = providerFinancialRows.map((r) => [
      `"${r.serviceName.replace(/"/g, '""')}"`,
      `"${r.ownerName.replace(/"/g, '""')}"`,
      r.username,
      r.isActive && r.status === 'approved' ? 'Aktif' : r.status,
      r.totalOrders,
      r.completedOrders,
      r.totalReptiles,
      r.totalRegistrationFee,
      r.totalJastipIncome,
      r.totalAdditionalFee,
      r.totalGrossAmount
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan-Keuangan-Jastip-GeckoHub-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredProviders = useMemo(() => {
    const q = providerSearch.trim().toLowerCase();
    return providers.filter((p) => {
      if (providerFilter !== 'all' && p.status !== providerFilter) return false;
      if (q) {
        const hay = `${p.serviceName} ${p.ownerName} ${p.username} ${p.city} ${p.phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [providers, providerFilter, providerSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderEventFilter !== 'all' && o.eventId !== orderEventFilter) return false;
      if (orderProviderFilter !== 'all' && o.providerId !== orderProviderFilter) return false;
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (q) {
        const hay = `${o.id} ${o.participantName} ${o.participantFarmName || ''} ${o.providerServiceName} ${o.eventTitle} ${o.contestRegCode || ''} ${o.reptiles.map((r) => `${r.reptileName} ${r.morph} ${r.eventClass}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, orderEventFilter, orderProviderFilter, orderStatusFilter, orderSearch]);

  const filteredComplaints = useMemo(() => {
    if (complaintFilter === 'all') return complaints;
    if (complaintFilter === 'pending') {
      return complaints.filter((c) => c.status === 'pending' || c.status === 'in_review');
    }
    return complaints.filter((c) => c.status === 'resolved' || c.status === 'rejected');
  }, [complaints, complaintFilter]);

  const pendingProvidersCount = providers.filter((p) => p.status === 'pending').length;
  const pendingComplaintsCount = complaints.filter(
    (c) => c.status === 'pending' || c.status === 'in_review'
  ).length;

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-60 px-4 py-3 bg-neutral-900 border border-emerald-500/40 text-white rounded-xl shadow-2xl flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header & Global Toggle */}
      <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-black text-white">
            Manajemen Jastip Kontes
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5 text-justify">
            Kontrol penuh event, biaya pendaftaran per kelas, akun penyedia jastip, verifikasi pesanan, komplain, dan laporan keuangan terpisah.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            disabled={isSavingSettings}
            onClick={handleToggleGlobalJastip}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 cursor-pointer transition-all ${
              jastipSettings.globalEnabled
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
            }`}
          >
            {jastipSettings.globalEnabled ? (
              <ToggleRight className="w-4 h-4 text-emerald-400" />
            ) : (
              <ToggleLeft className="w-4 h-4 text-rose-400" />
            )}
            <span>
              {jastipSettings.globalEnabled ? 'Fitur Jastip Aktif' : 'Fitur Jastip Nonaktif'}
            </span>
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void fetchDashboard(true)}
            className="px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSubTab('providers')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border cursor-pointer ${
            subTab === 'providers'
              ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
              : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <span>Jastiper Kontes</span>
          {pendingProvidersCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-neutral-950 text-[10px] font-black">
              {pendingProvidersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('settings')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border cursor-pointer ${
            subTab === 'settings'
              ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
              : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <span>Event &amp; Tarif Kelas</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('orders')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border cursor-pointer ${
            subTab === 'orders'
              ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
              : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <span>Semua Pesanan</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('complaints')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border cursor-pointer ${
            subTab === 'complaints'
              ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
              : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <span>Komplain &amp; Pembatalan</span>
          {pendingComplaintsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
              {pendingComplaintsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('financials')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border cursor-pointer ${
            subTab === 'financials'
              ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
              : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <span>Laporan Keuangan</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: PENYEDIA JASTIP */}
      {subTab === 'providers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={providerSearch}
                  onChange={(e) => setProviderSearch(e.target.value)}
                  placeholder="Cari nama jasa, pemilik, username, atau kota..."
                  className="w-full pl-9 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <select
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value as any)}
                className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="all">Semua Status</option>
                <option value="pending">Menunggu Persetujuan</option>
                <option value="approved">Disetujui</option>
                <option value="rejected">Ditolak</option>
              </select>
            </div>

            <button
              type="button"
              onClick={openAddProvider}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Jastiper Kontes</span>
            </button>
          </div>

          {filteredProviders.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
              Belum ada akun Penyedia Jastip yang sesuai dengan filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredProviders.map((prov) => (
                <div
                  key={prov.id}
                  className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-black text-white">{prov.serviceName}</h4>
                        <span className="text-xs font-mono text-neutral-400">@{prov.username}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            prov.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                              : prov.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                          }`}
                        >
                          {prov.status === 'approved'
                            ? 'Disetujui'
                            : prov.status === 'rejected'
                            ? 'Ditolak'
                            : 'Pending Approval'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            prov.isActive
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                          }`}
                        >
                          {prov.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>

                      <div className="text-xs text-neutral-300">
                        Handle: <strong className="text-white">{prov.ownerName}</strong> · Kota:{' '}
                        {prov.city} · WA: <span className="font-mono">{prov.phone}</span>
                      </div>

                      <div className="flex flex-wrap gap-3 text-[11px] text-neutral-400">
                        <span>
                          Tarif Jasa Titip:{' '}
                          <strong className="text-emerald-400 font-mono">
                            {formatRp(prov.jastipFeePerReptile)} / Hewan
                          </strong>
                        </span>
                        <span>
                          Biaya Tambahan:{' '}
                          <strong className="text-neutral-200 font-mono">
                            {formatRp(prov.additionalFeeDefault)}
                          </strong>
                        </span>
                        <span>
                          Kuota/Event:{' '}
                          <strong className="text-white font-mono">{prov.quotaPerEvent} slot</strong>
                        </span>
                        <span>
                          Pesanan Selesai:{' '}
                          <strong className="text-emerald-300 font-mono">
                            {prov.completedOrdersCount || 0}
                          </strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {prov.supportedSpecies.map((sp) => (
                          <span
                            key={sp}
                            className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-[10px] text-neutral-300"
                          >
                            {sp}
                          </span>
                        ))}
                      </div>
                      {prov.paymentBankInfo && (
                        <div className="text-[11px] text-neutral-400">
                          Info Rekening Penyedia:{' '}
                          <span className="text-neutral-200 font-mono">{prov.paymentBankInfo}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {prov.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateProviderStatus(
                                prov.id,
                                { status: 'approved', isActive: true },
                                `${prov.serviceName} disetujui dan diaktifkan.`
                              )
                            }
                            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Setujui</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateProviderStatus(
                                prov.id,
                                { status: 'rejected', isActive: false },
                                `${prov.serviceName} ditolak.`
                              )
                            }
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </>
                      )}

                      {prov.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateProviderStatus(
                              prov.id,
                              { isActive: !prov.isActive },
                              prov.isActive
                                ? `${prov.serviceName} dinonaktifkan.`
                                : `${prov.serviceName} diaktifkan kembali.`
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            prov.isActive
                              ? 'bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border-rose-800/60'
                              : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          {prov.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditProvider(prov)}
                        className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteProvId === prov.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteProvider(prov.id)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Konfirmasi Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProvId(null)}
                            className="px-2 py-1.5 rounded-xl bg-neutral-800 text-neutral-300 text-xs cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProvId(prov.id)}
                          className="p-2 rounded-xl bg-neutral-900 hover:bg-rose-950 border border-neutral-800 text-rose-400 cursor-pointer"
                          title="Hapus Penyedia Jastip"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EVENT & TARIF KELAS RESMI */}
      {subTab === 'settings' && (
        <div className="space-y-3">
          {events.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
              Belum ada event kontes di forum komunitas. Buat event kontes terlebih dahulu melalui menu Forum.
            </div>
          ) : (
            events.map((ev) => {
              const isEditing = editingEventId === ev.id;
              return (
                <div
                  key={ev.id}
                  className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-black text-white">{ev.title}</h4>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            ev.jastipEnabled
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                          }`}
                        >
                          {ev.jastipEnabled ? 'Jastip Aktif' : 'Jastip Nonaktif'}
                        </span>
                      </div>
                      <div className="text-xs text-neutral-400 flex flex-wrap gap-x-3 gap-y-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                          {ev.eventDate || '-'} · {ev.eventTime || '-'}
                        </span>
                        <span>{ev.eventLocation || '-'}</span>
                        <span className="text-emerald-400 font-mono font-semibold">
                          Tarif Dasar: {formatRp(ev.eventFee)} / Hewan
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleEventJastip(ev)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          ev.jastipEnabled
                            ? 'bg-rose-950/60 text-rose-300 border-rose-800/60'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        {ev.jastipEnabled ? 'Nonaktifkan Jastip' : 'Aktifkan Jastip'}
                      </button>

                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingEventId(null) : openEditEventFees(ev))}
                        className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-emerald-300 text-xs font-bold cursor-pointer"
                      >
                        {isEditing ? 'Tutup Editor' : 'Atur Biaya Per Kelas'}
                      </button>
                    </div>
                  </div>

                  {/* Preview current class fees */}
                  {!isEditing && ev.eventClassFees && Object.keys(ev.eventClassFees).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {Object.entries(ev.eventClassFees).map(([cls, fee]) => (
                        <span
                          key={cls}
                          className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-300"
                        >
                          {cls}: <strong className="text-emerald-400 font-mono">{formatRp(fee)}</strong>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Per-class fee editor */}
                  {isEditing && (
                    <div className="p-3.5 rounded-xl bg-neutral-900 border border-emerald-500/30 space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-neutral-200 mb-1">
                          Biaya Pendaftaran Event (Rp / Hewan)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={5000}
                          value={eventFeeDraft}
                          onChange={(e) => setEventFeeDraft(e.target.value)}
                          className="w-full sm:w-64 px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="text-xs font-bold text-emerald-400">
                          Biaya Pendaftaran Per Kelas Kontes
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {Object.entries(classFeesDraft).map(([cls, val]) => (
                            <div
                              key={cls}
                              className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between gap-2"
                            >
                              <span className="text-xs text-neutral-200 truncate">{cls}</span>
                              <input
                                type="number"
                                min={0}
                                step={5000}
                                value={val}
                                onChange={(e) =>
                                  setClassFeesDraft((prev) => ({ ...prev, [cls]: e.target.value }))
                                }
                                className="w-28 px-2.5 py-1.5 bg-neutral-900 border border-neutral-700 rounded-lg text-xs font-mono text-emerald-300 text-right focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={newClassNameInput}
                            onChange={(e) => setNewClassNameInput(e.target.value)}
                            placeholder="Tambah nama kelas custom..."
                            className="flex-1 min-w-[160px] px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs text-white"
                          />
                          <input
                            type="number"
                            min={0}
                            step={5000}
                            value={newClassFeeInput}
                            onChange={(e) => setNewClassFeeInput(e.target.value)}
                            placeholder="Biaya Rp"
                            className="w-28 px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const k = newClassNameInput.trim();
                              if (!k) return;
                              setClassFeesDraft((prev) => ({
                                ...prev,
                                [k]: newClassFeeInput.trim() || eventFeeDraft || '50000'
                              }));
                              setNewClassNameInput('');
                              setNewClassFeeInput('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-white cursor-pointer"
                          >
                            + Tambah Kelas
                          </button>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setEditingEventId(null)}
                          className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={isSavingSettings}
                          onClick={() => handleSaveEventFees(ev.id)}
                          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer"
                        >
                          Simpan
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: SEMUA PESANAN JASTIP */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-neutral-950 border border-neutral-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Cari ID, peserta, morph, kode..."
                className="w-full pl-9 pr-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={orderEventFilter}
              onChange={(e) => setOrderEventFilter(e.target.value)}
              className="px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white"
            >
              <option value="all">Semua Event Kontes</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>

            <select
              value={orderProviderFilter}
              onChange={(e) => setOrderProviderFilter(e.target.value)}
              className="px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white"
            >
              <option value="all">Semua Penyedia Jastip</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.serviceName}
                </option>
              ))}
            </select>

            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white"
            >
              <option value="all">Semua Status ({orders.length})</option>
              {JASTIP_ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
              Tidak ada transaksi Jastip Kontes yang sesuai dengan filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => {
                const isExpanded = expandedOrderId === order.id;
                const selectedStatus = adminStatusTarget[order.id] || order.status;
                return (
                  <div
                    key={order.id}
                    className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-black text-emerald-400">
                            {order.id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadgeClass(
                              order.status
                            )}`}
                          >
                            {order.status}
                          </span>
                          {order.contestRegCode && (
                            <span className="px-2 py-0.5 rounded bg-neutral-900 border border-emerald-500/30 font-mono text-[10px] text-emerald-300">
                              Reg: {order.contestRegCode}
                            </span>
                          )}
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
                        <div className="text-xs text-neutral-400">
                          Jastiper:{' '}
                          <strong className="text-emerald-300">{order.providerServiceName}</strong> (
                          {order.providerOwnerName}) · {order.reptileCount} Hewan
                        </div>
                      </div>

                      <div className="text-left sm:text-right shrink-0 space-y-0.5 text-xs">
                        <div className="text-[11px] text-neutral-400">
                          Pendaftaran: <span className="font-mono text-white">{formatRp(order.totalRegistrationFee)}</span>
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          Jasa Titip: <span className="font-mono text-emerald-400">{formatRp(order.totalJastipFee)}</span>
                        </div>
                        {order.totalAdditionalFee > 0 && (
                          <div className="text-[11px] text-neutral-400">
                            Tambahan: <span className="font-mono text-neutral-200">{formatRp(order.totalAdditionalFee)}</span>
                          </div>
                        )}
                        <div className="text-sm font-black font-mono text-white pt-0.5">
                          Total: {formatRp(order.totalAmount)}
                        </div>
                      </div>
                    </div>

                    {/* Reptiles */}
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
                                className="w-10 h-10 rounded-lg object-cover border border-neutral-700 cursor-pointer shrink-0"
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
                          <span className="font-mono text-[11px] text-emerald-400 shrink-0">
                            {formatRp(r.officialClassFee)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Proofs + Admin Status Control */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-800">
                      <div className="flex flex-wrap items-center gap-2">
                        {order.paymentProofUrl && (
                          <button
                            type="button"
                            onClick={() => setZoomImageUrl(order.paymentProofUrl || null)}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-emerald-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Bukti Pembayaran</span>
                          </button>
                        )}
                        {order.registrationProofUrl && (
                          <button
                            type="button"
                            onClick={() => setZoomImageUrl(order.registrationProofUrl || null)}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Bukti Registrasi Kontes</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>{isExpanded ? 'Tutup Kontrol & Log' : 'Kontrol Admin & Riwayat'}</span>
                        </button>
                      </div>
                      <span className="text-[11px] text-neutral-500">
                        Dibuat: {formatDateTime(order.createdAt)}
                      </span>
                    </div>

                    {isExpanded && (
                      <div className="p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 space-y-3">
                        <div className="text-xs font-bold text-white">
                          Kontrol Status &amp; Verifikasi Admin Utama
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={selectedStatus}
                            onChange={(e) =>
                              setAdminStatusTarget((prev) => ({
                                ...prev,
                                [order.id]: e.target.value as JastipOrderStatus
                              }))
                            }
                            className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white"
                          >
                            {JASTIP_ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={adminRegCodeInput[order.id] ?? order.contestRegCode ?? ''}
                            onChange={(e) =>
                              setAdminRegCodeInput((prev) => ({
                                ...prev,
                                [order.id]: e.target.value
                              }))
                            }
                            placeholder="No. Registrasi Kontes (Opsional)"
                            className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-mono text-white"
                          />
                          <input
                            type="text"
                            value={adminVerifyNoteInput[order.id] || ''}
                            onChange={(e) =>
                              setAdminVerifyNoteInput((prev) => ({
                                ...prev,
                                [order.id]: e.target.value
                              }))
                            }
                            placeholder="Catatan Admin Utama..."
                            className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={updatingOrderId === order.id}
                            onClick={() => handleAdminOrderStatusUpdate(order)}
                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {updatingOrderId === order.id ? 'Menyimpan...' : 'Terapkan Status Admin'}
                          </button>
                        </div>

                        <div className="pt-2 border-t border-neutral-800 space-y-1.5">
                          <div className="text-[11px] font-bold text-neutral-300">
                            Riwayat Aktivitas Pesanan
                          </div>
                          <div className="space-y-1.5 max-h-44 overflow-y-auto">
                            {order.activityHistory.map((log) => (
                              <div
                                key={log.id}
                                className="p-2 rounded-lg bg-neutral-950 border border-neutral-800/80 text-[11px] flex items-start justify-between gap-2"
                              >
                                <div>
                                  <span className="font-bold text-emerald-400">{log.status}</span>{' '}
                                  <span className="text-neutral-400">({log.actorName})</span>:{' '}
                                  <span className="text-neutral-200">{log.note}</span>
                                </div>
                                <span className="text-[10px] text-neutral-500 shrink-0">
                                  {formatDateTime(log.createdAt)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: KOMPLAIN & PEMBATALAN */}
      {subTab === 'complaints' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {(['all', 'pending', 'resolved'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setComplaintFilter(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  complaintFilter === f
                    ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                    : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                }`}
              >
                {f === 'all' ? 'Semua' : f === 'pending' ? 'Perlu Tindak Lanjut' : 'Selesai / Ditolak'}
              </button>
            ))}
          </div>

          {filteredComplaints.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400">
              Belum ada laporan komplain atau permintaan pembatalan Jastip.
            </div>
          ) : (
            filteredComplaints.map((comp) => (
              <div
                key={comp.id}
                className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-emerald-400">{comp.orderId}</span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold uppercase">
                      {comp.type}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        comp.status === 'resolved'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : comp.status === 'rejected'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      }`}
                    >
                      {comp.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-neutral-500">
                    {formatDateTime(comp.createdAt)}
                  </span>
                </div>

                <div className="text-xs text-neutral-300">
                  Event: <strong className="text-white">{comp.eventTitle}</strong> · Penyedia:{' '}
                  <strong className="text-emerald-300">{comp.providerServiceName}</strong> · Pelapor:{' '}
                  <strong className="text-white">{comp.participantName}</strong>
                </div>

                <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-neutral-200">
                  {comp.message}
                </div>

                {comp.adminNote && (
                  <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-300">
                    Catatan Admin: {comp.adminNote}
                  </div>
                )}

                {(comp.status === 'pending' || comp.status === 'in_review') && (
                  <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-2.5">
                    <input
                      type="text"
                      value={complaintNoteDraft[comp.id] || ''}
                      onChange={(e) =>
                        setComplaintNoteDraft((prev) => ({ ...prev, [comp.id]: e.target.value }))
                      }
                      placeholder="Tulis tanggapan / keputusan Admin Utama..."
                      className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white"
                    />
                    <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(complaintCancelDraft[comp.id])}
                        onChange={(e) =>
                          setComplaintCancelDraft((prev) => ({
                            ...prev,
                            [comp.id]: e.target.checked
                          }))
                        }
                        className="w-4 h-4 accent-rose-500"
                      />
                      <span>Batalkan pesanan terkait secara resmi (status menjadi Dibatalkan)</span>
                    </label>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={updatingComplaintId === comp.id}
                        onClick={() => handleResolveComplaint(comp, 'rejected')}
                        className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-rose-300 text-xs font-bold cursor-pointer"
                      >
                        Tolak Komplain
                      </button>
                      <button
                        type="button"
                        disabled={updatingComplaintId === comp.id}
                        onClick={() => handleResolveComplaint(comp, 'resolved')}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer"
                      >
                        Selesaikan Komplain
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: LAPORAN KEUANGAN TERPISAH */}
      {subTab === 'financials' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800">
              <div className="text-[11px] text-neutral-400">Total Pesanan Jastip</div>
              <div className="text-xl font-black font-mono text-white mt-0.5">
                {financialSummary.totalOrders}
              </div>
              <div className="text-[10px] text-neutral-500">
                {financialSummary.completedOrders} selesai/terdaftar · {financialSummary.totalReptiles} reptil
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-950 border border-emerald-500/30">
              <div className="text-[11px] text-emerald-400 font-semibold">
                Biaya Pendaftaran Kontes
              </div>
              <div className="text-lg font-black font-mono text-emerald-400 mt-0.5">
                {formatRp(financialSummary.totalRegistrationFee)}
              </div>
              <div className="text-[10px] text-neutral-500">Dana resmi penyelenggara event</div>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-950 border border-yellow-500/30">
              <div className="text-[11px] text-yellow-400 font-semibold">
                Total Biaya Jasa Titip
              </div>
              <div className="text-lg font-black font-mono text-yellow-400 mt-0.5">
                {formatRp(financialSummary.totalJastipFee)}
              </div>
              <div className="text-[10px] text-neutral-500">Pendapatan murni penyedia jastip</div>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800">
              <div className="text-[11px] text-neutral-400">Biaya Tambahan</div>
              <div className="text-lg font-black font-mono text-neutral-200 mt-0.5">
                {formatRp(financialSummary.totalAdditionalFee)}
              </div>
              <div className="text-[10px] text-neutral-500">Akomodasi / handling</div>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-950 border border-emerald-500/30 col-span-2 lg:col-span-1 text-center">
              <div className="text-[11px] text-emerald-400 font-semibold">Total Nilai Bruto</div>
              <div className="text-lg font-black font-mono text-emerald-400 mt-0.5">
                {formatRp(financialSummary.totalGrossAmount)}
              </div>
              <div className="text-[10px] text-neutral-500">Pembayaran terverifikasi</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-white">
              Rincian Keuangan Jastiper
            </h4>
            <button
              type="button"
              onClick={handleDownloadFinancialCsv}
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
                  <th className="p-3">Jastiper</th>
                  <th className="p-3 text-center">Pesanan</th>
                  <th className="p-3 text-right">Pendaftaran Kontes</th>
                  <th className="p-3 text-right">Pendapatan Jasa Titip</th>
                  <th className="p-3 text-right">Tambahan</th>
                  <th className="p-3 text-right">Total Bruto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/80">
                {providerFinancialRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-neutral-500">
                      Belum ada data keuangan jastiper.
                    </td>
                  </tr>
                ) : (
                  providerFinancialRows.map((row) => (
                    <tr key={row.providerId} className="hover:bg-neutral-900/50">
                      <td className="p-3">
                        <div className="font-bold text-white">{row.serviceName}</div>
                        <div className="text-[11px] text-neutral-400">
                          {row.ownerName} (@{row.username})
                        </div>
                      </td>
                      <td className="p-3 text-center font-mono text-neutral-200">
                        {row.totalReptiles} Hewan
                      </td>
                      <td className="p-3 text-right font-mono text-neutral-200">
                        {formatRp(row.totalRegistrationFee)}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-400">
                        {formatRp(row.totalJastipIncome)}
                      </td>
                      <td className="p-3 text-right font-mono text-neutral-300">
                        {formatRp(row.totalAdditionalFee)}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-white">
                        {formatRp(row.totalGrossAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD / EDIT PROVIDER MODAL */}
      {isProviderFormOpen && (
        <div
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setIsProviderFormOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-black text-white">
                {editingProviderId ? 'Edit Penyedia Jastip' : 'Tambah Akun Penyedia Jastip Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsProviderFormOpen(false)}
                className="p-1.5 rounded-full bg-neutral-900 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProvider}
              className="p-4 sm:p-5 space-y-3.5 max-h-[80vh] overflow-y-auto text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Username Login *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingProviderId)}
                    value={provUsername}
                    onChange={(e) => setProvUsername(e.target.value)}
                    placeholder="jastip_bandung"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    {editingProviderId ? 'Password Baru (Opsional)' : 'Password Login * (min. 6)'}
                  </label>
                  <input
                    type="password"
                    required={!editingProviderId}
                    minLength={editingProviderId ? undefined : 6}
                    value={provPassword}
                    onChange={(e) => setProvPassword(e.target.value)}
                    placeholder={editingProviderId ? 'Kosongkan jika tetap' : 'Minimal 6 karakter'}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Nama Jastip *
                  </label>
                  <input
                    type="text"
                    required
                    value={provServiceName}
                    onChange={(e) => setProvServiceName(e.target.value)}
                    placeholder="Contoh: Bandung Reptile Express"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Nama Pemilik / Handler *
                  </label>
                  <input
                    type="text"
                    required
                    value={provOwnerName}
                    onChange={(e) => setProvOwnerName(e.target.value)}
                    placeholder="Nama lengkap penanggung jawab"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    No. WhatsApp Aktif *
                  </label>
                  <input
                    type="text"
                    required
                    value={provPhone}
                    onChange={(e) => setProvPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Kota Domisili *
                  </label>
                  <input
                    type="text"
                    required
                    value={provCity}
                    onChange={(e) => setProvCity(e.target.value)}
                    placeholder="Bandung / Surabaya / Jakarta"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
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
                    value={provFee}
                    onChange={(e) => setProvFee(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-emerald-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Biaya Tambahan / Pesanan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={provAddFee}
                    onChange={(e) => setProvAddFee(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Kuota / Event (Slot)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={provQuota}
                    onChange={(e) => setProvQuota(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Keterangan Biaya Tambahan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={provAddFeeNote}
                    onChange={(e) => setProvAddFeeNote(e.target.value)}
                    placeholder="Contoh: Packing & transportasi lokal"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Info Rekening / Pembayaran Jastiper
                  </label>
                  <input
                    type="text"
                    value={provBankInfo}
                    onChange={(e) => setProvBankInfo(e.target.value)}
                    placeholder="BCA 1234567890 a.n. Handler"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-300 mb-1.5">
                  Jenis Hewan yang Didukung
                </label>
                <div className="flex flex-wrap gap-2">
                  {SPECIES_OPTIONS.map((sp) => {
                    const checked = provSpecies.includes(sp);
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() =>
                          setProvSpecies((prev) =>
                            checked ? prev.filter((x) => x !== sp) : [...prev, sp]
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                            : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                        }`}
                      >
                        {sp}
                      </button>
                    );
                  })}
                </div>
              </div>

              {events.length > 0 && (
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1.5">
                    Event yang Dilayani (Kosongkan jika melayani semua event)
                  </label>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto p-2.5 rounded-xl bg-neutral-950 border border-neutral-800">
                    {events.map((ev) => {
                      const checked = provServedEventIds.includes(ev.id);
                      return (
                        <label key={ev.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setProvServedEventIds((prev) =>
                                e.target.checked
                                  ? [...prev, ev.id]
                                  : prev.filter((id) => id !== ev.id)
                              )
                            }
                            className="w-4 h-4 accent-emerald-500"
                          />
                          <span className="text-neutral-200">{ev.title}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-neutral-300 mb-1">
                  Deskripsi Layanan / Bio
                </label>
                <textarea
                  rows={2}
                  value={provBio}
                  onChange={(e) => setProvBio(e.target.value)}
                  placeholder="Pengalaman handling kontes, pengamanan box, pemantauan suhu..."
                  className="w-full p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsProviderFormOpen(false)}
                  className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingProvider}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSavingProvider ? 'Menyimpan...' : 'Simpan'}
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
    </div>
  );
};
