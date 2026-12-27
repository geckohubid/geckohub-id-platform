import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Instagram,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { SponsorFarm, SponsorshipQuotaSummary } from '../types/sponsorship';
import {
  cacheSponsorLogoDataUrl,
  getCachedSponsorLogoDataUrl,
  loadSponsorshipsBackup,
  markSponsorDeletedInBackup,
  restoreMissingSponsorshipsToServer,
  syncSponsorshipBackupFromServer
} from '../utils/sponsorshipBackup';

interface AdminSponsorshipViewProps {
  adminToken: string;
}

export const AdminSponsorshipView: React.FC<AdminSponsorshipViewProps> = ({
  adminToken
}) => {
  const [sponsors, setSponsors] = useState<SponsorFarm[]>([]);
  const [quota, setQuota] = useState<SponsorshipQuotaSummary>({
    activeCount: 0,
    maxQuota: 10,
    remainingQuota: 10,
    instagramFollowers: 100,
    maxAllowedOverall: 20
  });
  const [followersInput, setFollowersInput] = useState('100');
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add / Edit Sponsor Form State
  const [editingSponsor, setEditingSponsor] = useState<SponsorFarm | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [farmNameInput, setFarmNameInput] = useState('');
  const [instagramInput, setInstagramInput] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [isActiveInput, setIsActiveInput] = useState(true);
  const [isApprovedInput, setIsApprovedInput] = useState(true);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => {
      setSuccessMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const fetchAdminSponsorships = useCallback(async (manual = false) => {
    if (!adminToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      let res = await fetch(`/api/admin/sponsorships?_ts=${Date.now()}`, {
        headers: { 'x-admin-token': adminToken },
        cache: 'no-store'
      });
      let data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal memuat data sponsorship.');
      }
      let serverSponsors: SponsorFarm[] = Array.isArray(data.sponsors) ? data.sponsors : [];
      const localBackup = loadSponsorshipsBackup();
      if (localBackup.length > 0 && serverSponsors.length < localBackup.length) {
        const restored = await restoreMissingSponsorshipsToServer(adminToken);
        if (restored.restoredCount > 0) {
          res = await fetch('/api/admin/sponsorships', {
            headers: { 'x-admin-token': adminToken },
            cache: 'no-store'
          });
          data = await res.json();
          if (res.ok && data.success) {
            serverSponsors = Array.isArray(data.sponsors) ? data.sponsors : serverSponsors;
          }
        }
      }

      setSponsors(serverSponsors);
      if (data.quota) {
        setQuota(data.quota);
        setFollowersInput(String(data.quota.instagramFollowers ?? 100));
      }
      syncSponsorshipBackupFromServer(serverSponsors, data.settings || undefined, {
        isFullAdminList: true
      });
      if (manual) {
        showSuccess('Data sponsorship berhasil dimuat ulang.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal terhubung ke server.');
    } finally {
      setIsLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchAdminSponsorships();
  }, [fetchAdminSponsorships]);

  const openAddForm = () => {
    setEditingSponsor(null);
    setFarmNameInput('');
    setInstagramInput('');
    setLogoDataUrl(null);
    setIsActiveInput(true);
    setIsApprovedInput(true);
    setErrorMsg(null);
    setIsFormOpen(true);
  };

  const openEditForm = (sponsor: SponsorFarm) => {
    setEditingSponsor(sponsor);
    setFarmNameInput(sponsor.farmName);
    setInstagramInput(
      sponsor.instagramUsername ? `@${sponsor.instagramUsername}` : sponsor.instagramUrl || ''
    );
    setLogoDataUrl(null);
    setIsActiveInput(sponsor.isActive);
    setIsApprovedInput(sponsor.isApproved);
    setErrorMsg(null);
    setIsFormOpen(true);
  };

  const handleSelectLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar logo farm (JPG, PNG, WEBP, GIF).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Ukuran logo maksimal 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveFollowersQuota = async (nextFollowersVal?: number) => {
    if (!adminToken || isSavingSettings) return;
    const parsed =
      typeof nextFollowersVal === 'number'
        ? nextFollowersVal
        : Number(followersInput.replace(/\D/g, ''));
    if (!Number.isFinite(parsed) || parsed < 0) {
      setErrorMsg('Masukkan jumlah followers Instagram yang valid.');
      return;
    }
    setIsSavingSettings(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/sponsorships/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ instagramFollowers: Math.floor(parsed) })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memperbarui kuota followers.');
        return;
      }
      if (data.quota) {
        setQuota(data.quota);
        setFollowersInput(String(data.quota.instagramFollowers));
      }
      syncSponsorshipBackupFromServer(sponsors, data.settings || undefined, {
        isFullAdminList: true
      });
      showSuccess('Kuota sponsorship berdasarkan followers Instagram berhasil diperbarui.');
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSubmitSponsorForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || isSubmittingForm) return;
    const cleanName = farmNameInput.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Nama farm wajib diisi minimal 2 karakter.');
      return;
    }
    if (!editingSponsor && !logoDataUrl) {
      setErrorMsg('Silakan upload logo farm terlebih dahulu.');
      return;
    }

    setIsSubmittingForm(true);
    setErrorMsg(null);
    try {
      const url = editingSponsor
        ? `/api/admin/sponsorships/${editingSponsor.id}`
        : '/api/admin/sponsorships';
      const method = editingSponsor ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          farmName: cleanName,
          instagramInput: instagramInput.trim(),
          ...(logoDataUrl ? { logoDataUrl } : {}),
          isActive: isActiveInput,
          isApproved: isApprovedInput
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan data sponsor.');
        return;
      }
      const nextSponsors: SponsorFarm[] = Array.isArray(data.sponsors) ? data.sponsors : [];
      if (logoDataUrl && data.sponsor?.id) {
        void cacheSponsorLogoDataUrl(data.sponsor.id, data.sponsor.logoUrl, logoDataUrl);
      }
      setSponsors(nextSponsors);
      if (data.quota) setQuota(data.quota);
      syncSponsorshipBackupFromServer(
        nextSponsors,
        data.quota
          ? {
              instagramFollowers: data.quota.instagramFollowers,
              updatedAt: new Date().toISOString()
            }
          : undefined,
        { isFullAdminList: true }
      );
      setIsFormOpen(false);
      setEditingSponsor(null);
      setLogoDataUrl(null);
      showSuccess(
        editingSponsor
          ? `Sponsor "${cleanName}" berhasil diperbarui.`
          : `Sponsor "${cleanName}" berhasil ditambahkan.`
      );
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleToggleSponsorField = async (
    sponsor: SponsorFarm,
    field: 'isActive' | 'isApproved'
  ) => {
    if (!adminToken) return;
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/sponsorships/${sponsor.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          [field]: !sponsor[field]
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengubah status sponsor.');
        return;
      }
      const nextSponsors: SponsorFarm[] = Array.isArray(data.sponsors) ? data.sponsors : [];
      setSponsors(nextSponsors);
      if (data.quota) setQuota(data.quota);
      syncSponsorshipBackupFromServer(nextSponsors, undefined, { isFullAdminList: true });
      showSuccess('Status sponsor diperbarui.');
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  const handleMoveSponsor = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sponsors.length || !adminToken) return;
    const reordered = [...sponsors];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const orderedIds = reordered.map((s) => s.id);

    setSponsors(
      reordered.map((s, idx) => ({ ...s, displayOrder: idx + 1 }))
    );

    try {
      const res = await fetch('/api/admin/sponsorships/reorder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ orderedIds })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengubah urutan sponsor.');
        void fetchAdminSponsorships();
        return;
      }
      const nextSponsors: SponsorFarm[] = Array.isArray(data.sponsors) ? data.sponsors : reordered;
      setSponsors(nextSponsors);
      syncSponsorshipBackupFromServer(nextSponsors, undefined, { isFullAdminList: true });
      showSuccess('Urutan tampilan sponsor diperbarui.');
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
      void fetchAdminSponsorships();
    }
  };

  const handleDeleteSponsor = async (sponsorId: string) => {
    if (!adminToken) return;
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/sponsorships/${sponsorId}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus sponsor.');
        return;
      }
      markSponsorDeletedInBackup(sponsorId);
      const nextSponsors: SponsorFarm[] = Array.isArray(data.sponsors) ? data.sponsors : [];
      setSponsors(nextSponsors);
      if (data.quota) setQuota(data.quota);
      syncSponsorshipBackupFromServer(nextSponsors, undefined, { isFullAdminList: true });
      setConfirmDeleteId(null);
      showSuccess('Data sponsor berhasil dihapus.');
    } catch {
      setErrorMsg('Gagal terhubung ke server.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Metrics & Quota Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
              Sponsor Aktif
            </span>
            <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5">
              {quota.activeCount} / {quota.maxQuota}
            </p>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              Maks. keseluruhan: {quota.maxAllowedOverall} Farm
            </p>
          </div>
          <Award className="w-6 h-6 text-emerald-400 shrink-0" />
        </div>

        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
              Sisa Kuota Aktif
            </span>
            <p className="text-2xl font-black text-white font-mono mt-0.5">
              {quota.remainingQuota} Slot
            </p>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              Total tersimpan: {sponsors.length} Farm
            </p>
          </div>
          <Users className="w-6 h-6 text-neutral-400 shrink-0" />
        </div>

        <div className="bg-neutral-950 border border-emerald-500/30 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
              Followers @geckohub.id
            </span>
            <span className="text-[10px] text-neutral-400">
              100=10 · 200=20
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              value={followersInput}
              onChange={(e) => setFollowersInput(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              disabled={isSavingSettings}
              onClick={() => void handleSaveFollowersQuota()}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
            >
              Simpan
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isSavingSettings}
              onClick={() => void handleSaveFollowersQuota(100)}
              className="px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-semibold text-neutral-300 cursor-pointer"
            >
              100 Followers (10 Slot)
            </button>
            <button
              type="button"
              disabled={isSavingSettings}
              onClick={() => void handleSaveFollowersQuota(200)}
              className="px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[10px] font-semibold text-emerald-300 cursor-pointer"
            >
              200 Followers (20 Slot)
            </button>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-black text-white">
            Kelola Official Sponsor GeckoHub.id
          </h3>
          <p className="text-xs text-neutral-400">
            Seluruh penambahan, logo, persetujuan, status aktif, dan urutan tampilan dikelola langsung oleh Admin Utama.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchAdminSponsorships(true)}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs font-semibold text-neutral-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Sponsor Farm</span>
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Add / Edit Sponsor Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmitSponsorForm}
          className="p-4 sm:p-5 rounded-2xl bg-neutral-950 border border-emerald-500/40 space-y-4 animate-in fade-in"
        >
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
            <h4 className="text-sm font-black text-white">
              {editingSponsor
                ? `Edit Sponsor: ${editingSponsor.farmName}`
                : 'Tambah Sponsor Farm Baru'}
            </h4>
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                setEditingSponsor(null);
              }}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleSelectLogoFile}
            className="hidden"
          />

          <div className="grid grid-cols-1 md:grid-cols-[160px_1fr] gap-4 items-start">
            {/* Logo Uploader */}
            <div className="flex flex-col items-center gap-2">
              <div className="w-36 h-36 rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden flex items-center justify-center p-2">
                {logoDataUrl || editingSponsor?.logoUrl ? (
                  <img
                    src={logoDataUrl || editingSponsor?.logoUrl}
                    alt="Preview logo farm"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center text-neutral-500 space-y-1">
                    <ImagePlus className="w-7 h-7 mx-auto" />
                    <span className="text-[11px] block">Belum ada logo</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="w-full px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-emerald-400 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>
                  {editingSponsor || logoDataUrl ? 'Ganti Logo' : 'Upload Logo Farm'}
                </span>
              </button>
            </div>

            {/* Farm Info Fields */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Nama Farm *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={farmNameInput}
                  onChange={(e) => setFarmNameInput(e.target.value)}
                  placeholder="Contoh: Omah Reptile Malang"
                  className="w-full px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Username atau Tautan Instagram (Opsional)
                </label>
                <div className="relative">
                  <Instagram className="w-4 h-4 text-pink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={instagramInput}
                    onChange={(e) => setInstagramInput(e.target.value)}
                    placeholder="@nama_farm atau https://instagram.com/nama_farm"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isApprovedInput}
                    onChange={(e) => setIsApprovedInput(e.target.checked)}
                    className="rounded border-neutral-700 bg-neutral-900 text-emerald-500 focus:ring-emerald-500"
                  />
                  <span className="font-semibold">Disetujui Admin Utama</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActiveInput}
                    onChange={(e) => setIsActiveInput(e.target.checked)}
                    className="rounded border-neutral-700 bg-neutral-900 text-emerald-500 focus:ring-emerald-500"
                  />
                  <span className="font-semibold">Status Aktif (Tampilkan)</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                setEditingSponsor(null);
              }}
              className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-300 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmittingForm}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {isSubmittingForm
                  ? 'Menyimpan...'
                  : editingSponsor
                  ? 'Simpan Perubahan'
                  : 'Simpan'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Sponsor List Table / Cards */}
      {sponsors.length === 0 ? (
        <div className="py-10 px-4 rounded-2xl bg-neutral-950 border border-neutral-800 text-center space-y-2">
          <Award className="w-8 h-8 text-neutral-600 mx-auto" />
          <p className="text-sm font-bold text-neutral-300">
            Belum ada sponsor yang ditambahkan
          </p>
          <p className="text-xs text-neutral-500">
            Klik &quot;+ Sponsor Farm&quot; untuk menambahkan sponsor farm resmi beserta logonya.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sponsors.map((sponsor, idx) => {
            const isVisibleOnSite = sponsor.isActive && sponsor.isApproved;
            return (
              <div
                key={sponsor.id}
                className="p-3.5 sm:p-4 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMoveSponsor(idx, -1)}
                      aria-label="Naikkan urutan"
                      title="Naikkan urutan"
                      className="p-1 rounded bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-mono font-bold text-neutral-400">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      disabled={idx === sponsors.length - 1}
                      onClick={() => void handleMoveSponsor(idx, 1)}
                      aria-label="Turunkan urutan"
                      title="Turunkan urutan"
                      className="p-1 rounded bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-16 h-16 rounded-xl bg-neutral-900 border border-neutral-800 overflow-hidden flex items-center justify-center p-1.5 shrink-0">
                    {sponsor.logoUrl && sponsor.logoUrl.trim() ? (
                      <img
                        src={sponsor.logoUrl}
                        alt={sponsor.farmName}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackTried) return;
                          img.dataset.fallbackTried = '1';
                          void getCachedSponsorLogoDataUrl(sponsor.id, sponsor.logoUrl).then((cached) => {
                            if (cached) img.src = cached;
                          });
                        }}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Award className="w-6 h-6 text-neutral-600" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-sm font-black text-white truncate">
                        {sponsor.farmName}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          isVisibleOnSite
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                        }`}
                      >
                        {isVisibleOnSite ? 'Aktif' : 'Nonaktif / Tersembunyi'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400">
                      <span className="inline-flex items-center gap-1 text-emerald-400/90 font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Official Sponsor</span>
                      </span>
                      {sponsor.instagramUsername && (
                        <span className="inline-flex items-center gap-1 text-neutral-300">
                          <Instagram className="w-3.5 h-3.5 text-pink-400" />
                          <span>@{sponsor.instagramUsername}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleSponsorField(sponsor, 'isActive')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      sponsor.isActive
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                    }`}
                  >
                    {sponsor.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditForm(sponsor)}
                    className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold text-neutral-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Edit</span>
                  </button>

                  {confirmDeleteId === sponsor.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDeleteSponsor(sponsor.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(sponsor.id)}
                      className="px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-800/70 text-xs font-bold text-rose-300 flex items-center gap-1 cursor-pointer"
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
    </div>
  );
};
