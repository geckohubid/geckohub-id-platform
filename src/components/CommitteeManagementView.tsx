import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X
} from 'lucide-react';
import {
  CommitteeAccount,
  CommitteeAuditLog,
  CommitteeRoleTitle
} from '../types/forum';
import {
  loadCommitteeBackup,
  removeCommitteeBackupById,
  restoreMissingCommitteeAccountsToServer,
  saveCommitteeBackup
} from '../utils/committeeBackup';

interface EventOption {
  id: string;
  title: string;
  eventDate?: string;
  eventLocation?: string;
  participantCount: number;
}

interface CommitteeManagementViewProps {
  adminToken: string;
}

const ROLE_TITLES: CommitteeRoleTitle[] = [
  'Ketua Pelaksana',
  'Verifikator Pembayaran',
  'Rekap Peserta',
  'Grading & Screening',
  'Rekap Nilai',
  'Crew CI & CO'
];

function normalizeCommitteeRoleTitle(role?: string): CommitteeRoleTitle {
  const trimmed = String(role || '').trim();
  if (trimmed === 'Ketua Panitia') return 'Ketua Pelaksana';
  if (trimmed === 'Petugas Check-In') return 'Rekap Peserta';
  if (ROLE_TITLES.includes(trimmed as CommitteeRoleTitle)) {
    return trimmed as CommitteeRoleTitle;
  }
  return 'Ketua Pelaksana';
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
      minute: '2-digit',
      second: '2-digit'
    }) + ' WIB'
  );
}

export const CommitteeManagementView: React.FC<CommitteeManagementViewProps> = ({
  adminToken
}) => {
  const [subView, setSubView] = useState<'accounts' | 'audit'>('accounts');

  const [accounts, setAccounts] = useState<CommitteeAccount[]>([]);
  const [eventOptions, setEventOptions] = useState<EventOption[]>([]);
  const [auditLogs, setAuditLogs] = useState<CommitteeAuditLog[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('all');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Add / Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<CommitteeAccount | null>(null);
  const [formName, setFormName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formRoleTitle, setFormRoleTitle] = useState<string>('Ketua Pelaksana');
  const [formCanCheckIn, setFormCanCheckIn] = useState<boolean>(true);
  const [formCanCheckOut, setFormCanCheckOut] = useState<boolean>(true);
  const [formCanValidateJudging, setFormCanValidateJudging] = useState<boolean>(true);
  const [formCanValidateScreening, setFormCanValidateScreening] = useState<boolean>(true);
  const [formAssignedEventIds, setFormAssignedEventIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const fetchCommitteeData = useCallback(async () => {
    if (!adminToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [accRes, logRes] = await Promise.all([
        fetch('/api/committee/accounts', {
          headers: { 'x-admin-token': adminToken }
        }),
        fetch('/api/committee/audit-logs', {
          headers: { 'x-admin-token': adminToken }
        })
      ]);
      const accData = await accRes.json();
      const logData = await logRes.json();
      if (!accRes.ok || !accData.success) {
        setErrorMsg(accData.error || 'Gagal memuat daftar akun panitia.');
        return;
      }
      let loadedAccounts: CommitteeAccount[] = Array.isArray(accData.accounts) ? accData.accounts : [];
      if (loadedAccounts.length === 0 && loadCommitteeBackup().length > 0) {
        const restored = await restoreMissingCommitteeAccountsToServer();
        if (restored) {
          const retryRes = await fetch('/api/committee/accounts', {
            headers: { 'x-admin-token': adminToken }
          });
          const retryData = await retryRes.json();
          if (retryRes.ok && retryData.success) {
            loadedAccounts = Array.isArray(retryData.accounts) ? retryData.accounts : [];
            if (Array.isArray(retryData.backupRecords)) {
              saveCommitteeBackup(retryData.backupRecords);
            }
          }
        }
      } else if (Array.isArray(accData.backupRecords)) {
        saveCommitteeBackup(accData.backupRecords);
      }
      setAccounts(loadedAccounts);
      setEventOptions(Array.isArray(accData.events) ? accData.events : []);
      if (logRes.ok && logData.success && Array.isArray(logData.logs)) {
        setAuditLogs(logData.logs);
      }
    } catch {
      setErrorMsg('Gagal menghubungi server manajemen panitia.');
    } finally {
      setIsLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    fetchCommitteeData();
  }, [fetchCommitteeData]);

  const openCreateForm = () => {
    setEditingAccount(null);
    setFormName('');
    setFormUsername('');
    setFormPassword('');
    setFormPhone('');
    setFormRoleTitle('Ketua Pelaksana');
    setFormCanCheckIn(true);
    setFormCanCheckOut(true);
    setFormCanValidateJudging(true);
    setFormCanValidateScreening(true);
    setFormAssignedEventIds(eventOptions[0] ? [eventOptions[0].id] : []);
    setErrorMsg(null);
    setIsFormOpen(true);
  };

  const openEditForm = (acc: CommitteeAccount) => {
    setEditingAccount(acc);
    setFormName(acc.name);
    setFormUsername(acc.username);
    setFormPassword('');
    setFormPhone(acc.phone);
    setFormRoleTitle(normalizeCommitteeRoleTitle(acc.roleTitle));
    setFormCanCheckIn(typeof acc.canCheckIn === 'boolean' ? acc.canCheckIn : true);
    setFormCanCheckOut(
      typeof acc.canCheckOut === 'boolean'
        ? acc.canCheckOut
        : acc.roleTitle !== 'Verifikator Pembayaran'
    );
    setFormCanValidateJudging(
      typeof acc.canValidateJudging === 'boolean'
        ? acc.canValidateJudging
        : acc.roleTitle !== 'Verifikator Pembayaran' &&
          acc.roleTitle !== 'Rekap Peserta' &&
          acc.roleTitle !== 'Grading & Screening'
    );
    setFormCanValidateScreening(
      typeof acc.canValidateScreening === 'boolean'
        ? acc.canValidateScreening
        : acc.roleTitle === 'Grading & Screening' || acc.roleTitle === 'Ketua Pelaksana'
    );
    setFormAssignedEventIds(acc.assignedEventIds || []);
    setErrorMsg(null);
    setIsFormOpen(true);
  };

  const toggleEventAssignment = (eventId: string) => {
    setFormAssignedEventIds((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId]
    );
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const payload: Record<string, any> = {
        name: formName.trim(),
        username: formUsername.trim(),
        phone: formPhone.trim(),
        roleTitle: formRoleTitle,
        canCheckIn: formCanCheckIn,
        canCheckOut: formCanCheckOut,
        canValidateJudging: formCanValidateJudging,
        canValidateScreening: formCanValidateScreening,
        assignedEventIds: formAssignedEventIds
      };
      if (formPassword.trim()) {
        payload.password = formPassword.trim();
      }

      const url = editingAccount
        ? `/api/committee/accounts/${encodeURIComponent(editingAccount.id)}`
        : '/api/committee/accounts';
      const method = editingAccount ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menyimpan data panitia.');
        return;
      }

      if (Array.isArray(data.backupRecords)) {
        saveCommitteeBackup(data.backupRecords);
      }
      setFeedbackMsg(
        editingAccount
          ? `Data panitia ${data.account.name} berhasil diperbarui.`
          : `Akun panitia ${data.account.name} (@${data.account.username}) berhasil ditambahkan.`
      );
      setIsFormOpen(false);
      await fetchCommitteeData();
    } catch {
      setErrorMsg('Gagal menghubungi server saat menyimpan akun panitia.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (acc: CommitteeAccount) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/committee/accounts/${encodeURIComponent(acc.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ isActive: !acc.isActive })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal mengubah status akun panitia.');
        return;
      }
      if (Array.isArray(data.backupRecords)) {
        saveCommitteeBackup(data.backupRecords);
      }
      setFeedbackMsg(
        `Akun panitia ${acc.name} kini ${!acc.isActive ? 'Aktif' : 'Dinonaktifkan'}.`
      );
      await fetchCommitteeData();
    } catch {
      setErrorMsg('Gagal menghubungi server.');
    }
  };

  const handleDeleteAccount = async (acc: CommitteeAccount) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/committee/accounts/${encodeURIComponent(acc.id)}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal menghapus akun panitia.');
        return;
      }
      if (Array.isArray(data.backupRecords)) {
        saveCommitteeBackup(data.backupRecords);
      } else {
        removeCommitteeBackupById(acc.id);
      }
      setFeedbackMsg(`Akun panitia ${acc.name} telah dihapus.`);
      await fetchCommitteeData();
    } catch {
      setErrorMsg('Gagal menghubungi server.');
    }
  };

  const filteredAccounts = accounts.filter((a) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      a.username.toLowerCase().includes(q) ||
      a.phone.includes(q) ||
      a.roleTitle.toLowerCase().includes(q)
    );
  });

  const filteredLogs = auditLogs.filter((l) => {
    if (auditActionFilter !== 'all' && l.action !== auditActionFilter) return false;
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return [
      l.actorId,
      l.actorName,
      l.eventTitle,
      l.registrationNumber,
      l.ticketCode,
      l.targetParticipantName,
      l.correctionNote,
      l.details,
      l.action,
      l.actionLabel
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const activeCount = accounts.filter((a) => a.isActive).length;

  return (
    <div className="space-y-5">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-black text-white">
            Manajemen Panitia Kontes
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5 text-justify">
            Kelola akun panitia, tetapkan penugasan event kontes, dan pantau audit log aktivitas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-neutral-950 border border-neutral-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setSubView('accounts')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                subView === 'accounts'
                  ? 'bg-emerald-500 text-neutral-950'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Akun Panitia ({accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('audit')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                subView === 'audit'
                  ? 'bg-emerald-500 text-neutral-950'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Audit Log ({auditLogs.length})
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Panitia Kontes</span>
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div className="p-3 bg-emerald-950/70 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-950/60 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {subView === 'accounts' ? (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-neutral-950/90 border border-neutral-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase text-neutral-400 block">
                  Total Akun Panitia
                </span>
                <p className="text-2xl font-black text-white font-mono mt-0.5">{accounts.length}</p>
              </div>
              <Users className="w-5 h-5 text-neutral-400" />
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/90 border border-emerald-500/30 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase text-emerald-400 block">
                  Panitia Aktif
                </span>
                <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5">{activeCount}</p>
              </div>
              <UserCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/90 border border-neutral-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase text-rose-400 block">
                  Nonaktif
                </span>
                <p className="text-2xl font-black text-rose-400 font-mono mt-0.5">
                  {accounts.length - activeCount}
                </p>
              </div>
              <UserX className="w-5 h-5 text-rose-400" />
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-950/90 border border-neutral-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase text-emerald-400 block">
                  Event Kontes Tersedia
                </span>
                <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5">{eventOptions.length}</p>
              </div>
              <Calendar className="w-5 h-5 text-emerald-400" />
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama panitia, username, jabatan, atau nomor WhatsApp..."
              className="w-full min-h-[40px] pl-10 pr-4 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Committee Accounts List */}
          {filteredAccounts.length === 0 ? (
            <div className="p-10 text-center bg-neutral-950/70 border border-neutral-800 rounded-2xl space-y-2">
              <Users className="w-9 h-9 text-neutral-600 mx-auto" />
              <p className="text-xs font-bold text-neutral-300">Belum Ada Akun Panitia Terdaftar</p>
              <p className="text-xs text-neutral-500">
                Klik tombol &quot;Panitia Kontes&quot; untuk membuat akun panitia dan menugaskannya ke event kontes tertentu.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAccounts.map((acc) => {
                const assignedTitles = acc.assignedEventIds
                  .map((id) => eventOptions.find((e) => e.id === id)?.title || id)
                  .filter(Boolean);

                return (
                  <div
                    key={acc.id}
                    className={`relative p-4 rounded-2xl border transition-all ${
                      acc.isActive
                        ? 'bg-neutral-950/85 border-neutral-800'
                        : 'bg-rose-950/15 border-rose-900/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleDeleteAccount(acc)}
                      className="absolute top-3.5 right-3.5 p-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/40 cursor-pointer"
                      title="Hapus akun panitia"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1 pr-11">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white">{acc.name}</span>
                          <span className="text-xs font-mono text-neutral-400">@{acc.username}</span>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                            {normalizeCommitteeRoleTitle(acc.roleTitle)}
                          </span>
                          {(acc.canCheckIn ?? true) && (
                            <span className="px-2 py-0.5 rounded bg-neutral-900 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold">
                              Izin Check-In
                            </span>
                          )}
                          {(typeof acc.canCheckOut === 'boolean'
                            ? acc.canCheckOut
                            : acc.roleTitle !== 'Verifikator Pembayaran') && (
                            <span className="px-2 py-0.5 rounded bg-yellow-500/15 text-yellow-300 border border-yellow-500/40 text-[10px] font-semibold">
                              Izin Check-Out
                            </span>
                          )}
                          {(typeof acc.canValidateJudging === 'boolean'
                            ? acc.canValidateJudging
                            : acc.roleTitle !== 'Verifikator Pembayaran' &&
                              acc.roleTitle !== 'Rekap Peserta' &&
                              acc.roleTitle !== 'Grading & Screening') && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-[10px] font-semibold">
                              Validasi Hasil Penjurian
                            </span>
                          )}
                          {(typeof acc.canValidateScreening === 'boolean'
                            ? acc.canValidateScreening
                            : acc.roleTitle === 'Grading & Screening' ||
                              acc.roleTitle === 'Ketua Pelaksana') && (
                            <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 border border-teal-500/40 text-[10px] font-semibold">
                              Validasi Screening Hewan
                            </span>
                          )}
                          {acc.isActive ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                              Aktif
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold">
                              Nonaktif
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-neutral-400">
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-emerald-400" />
                            <span>{acc.phone}</span>
                          </span>
                          <span>
                            Login terakhir: {acc.lastLoginAt ? formatDateTimeId(acc.lastLoginAt) : 'Belum pernah'}
                          </span>
                        </div>

                        <div className="pt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-neutral-400 font-semibold">
                            Event Ditugaskan:
                          </span>
                          {assignedTitles.length === 0 ? (
                            <span className="text-[11px] text-amber-300">Belum ada event ditugaskan</span>
                          ) : (
                            assignedTitles.map((title, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 rounded-lg bg-neutral-900 border border-neutral-800 text-[10px] text-emerald-300 font-semibold"
                              >
                                {title}
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 md:pr-11">
                        <button
                          type="button"
                          onClick={() => openEditForm(acc)}
                          className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleActive(acc)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                            acc.isActive
                              ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40'
                              : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          {acc.isActive ? (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              <span>Nonaktifkan</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Aktifkan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* AUDIT LOG AKTIVITAS PANITIA (ADMIN UTAMA ONLY) */
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-justify">
              <strong>Audit Log :</strong> Seluruh aktivitas Check-In, Check-Out, dan Koreksi Admin dicatat otomatis.
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Cari ID petugas, nama panitia, peserta, no. reg, atau aktivitas audit log..."
                className="w-full min-h-[40px] pl-10 pr-4 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
              className="min-h-[40px] px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="all">Semua Aktivitas</option>
              <option value="participant_checkin">Check-In Peserta</option>
              <option value="participant_checkout">Check-Out Peserta</option>
              <option value="attendance_correction">Koreksi Admin</option>
              <option value="committee_login">Login Panitia</option>
              <option value="payment_approved">Setujui Pembayaran</option>
              <option value="payment_rejected">Tolak Pembayaran</option>
              <option value="participant_checkin_undo">Riwayat Pembatalan Lama</option>
              <option value="report_exported">Unduh Laporan CSV</option>
              <option value="screening_passed">Screening: Lolos</option>
              <option value="screening_revision_requested">Screening: Perlu Perbaikan Foto</option>
              <option value="screening_failed">Screening: Tidak Lolos</option>
              <option value="screening_reset_pending">Screening: Reset Menunggu</option>
              <option value="screening_photo_resubmitted">Screening: Unggah Ulang Foto</option>
              <option value="screening_data_exported">Screening: Ekspor Rekap</option>
              <option value="committee_created">Buat Akun Panitia</option>
              <option value="committee_updated">Edit Panitia</option>
              <option value="committee_status_toggled">Aktif/Nonaktif Panitia</option>
            </select>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center bg-neutral-950/70 border border-neutral-800 rounded-2xl space-y-2 text-xs text-neutral-400">
              <ClipboardList className="w-9 h-9 text-neutral-600 mx-auto" />
              <p>Belum ada catatan audit log aktivitas yang cocok.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl bg-neutral-950/85 border border-neutral-800 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          log.actorRole === 'admin'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {log.actorRole === 'admin' ? 'Admin' : 'Panitia'}
                      </span>
                      <span className="font-bold text-white">{log.actorName}</span>
                      <span className="text-[10px] font-mono text-neutral-400">
                        ({log.actorId})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                          log.action === 'participant_checkout'
                            ? 'bg-yellow-500/15 border-yellow-500/40 text-yellow-300'
                            : log.action === 'attendance_correction'
                              ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                              : 'bg-neutral-900 border-neutral-700 text-neutral-300'
                        }`}
                      >
                        {log.actionLabel || log.action}
                      </span>
                      {log.eventTitle && (
                        <span className="text-[11px] text-emerald-400 font-semibold truncate">
                          · {log.eventTitle}
                        </span>
                      )}
                    </div>
                    {(log.registrationNumber || log.ticketCode || log.targetParticipantName || log.previousStatus) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-400">
                        {log.targetParticipantName && (
                          <span>
                            Peserta/Farm: <strong className="text-neutral-200">{log.targetParticipantName}</strong>
                          </span>
                        )}
                        {log.registrationNumber && (
                          <span className="font-mono text-emerald-300">
                            ID Reg: {log.registrationNumber}
                          </span>
                        )}
                        {log.ticketCode && (
                          <span className="font-mono text-neutral-300">
                            Kode: {log.ticketCode}
                          </span>
                        )}
                        {log.previousStatus && log.newStatus && (
                          <span>
                            Status: <span className="text-neutral-300">{log.previousStatus}</span> →{' '}
                            <strong className="text-white">{log.newStatus}</strong>
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-neutral-300 text-xs">{log.details}</p>
                    {log.correctionNote && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                        Alasan Koreksi Admin: {log.correctionNote}
                      </div>
                    )}
                  </div>
                  <div className="text-[11px] text-neutral-400 font-mono shrink-0">
                    {log.timestampWib || formatDateTimeId(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Akun Panitia */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-70 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsFormOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h4 className="text-sm font-black text-white">
                  {editingAccount ? 'Edit Akun & Penugasan Panitia' : 'Tambah Akun Panitia Kontes'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Contoh: Dimas Pratama"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Username Login *</label>
                  <input
                    type="text"
                    required
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))}
                    placeholder="Contoh: panitia_bandung"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    {editingAccount ? 'Password Baru (Opsional)' : 'Password Login *'}
                  </label>
                  <input
                    type="password"
                    required={!editingAccount}
                    minLength={editingAccount ? undefined : 6}
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={editingAccount ? 'Kosongkan jika tidak diganti' : 'Minimal 6 karakter'}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">Jabatan / Peran *</label>
                  <select
                    value={formRoleTitle}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setFormRoleTitle(nextRole);
                      if (!editingAccount) {
                        if (nextRole === 'Grading & Screening') {
                          setFormCanCheckIn(false);
                          setFormCanCheckOut(false);
                          setFormCanValidateJudging(false);
                          setFormCanValidateScreening(true);
                        } else {
                          setFormCanCheckIn(nextRole !== 'Rekap Nilai');
                          setFormCanCheckOut(
                            nextRole !== 'Verifikator Pembayaran' && nextRole !== 'Rekap Nilai'
                          );
                          setFormCanValidateJudging(
                            nextRole !== 'Verifikator Pembayaran' && nextRole !== 'Rekap Peserta'
                          );
                          setFormCanValidateScreening(nextRole === 'Ketua Pelaksana');
                        }
                      }
                    }}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {ROLE_TITLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-300 mb-1">No. WhatsApp *</label>
                <input
                  type="tel"
                  required
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="Contoh: 08123456789"
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Committee Permissions */}
              <div className="space-y-2 pt-2 border-t border-neutral-800">
                <label className="block font-bold text-white">Hak Akses Panitia</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer ${
                      formCanCheckIn
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={formCanCheckIn}
                      onChange={(e) => setFormCanCheckIn(e.target.checked)}
                      className="rounded border-neutral-700 text-emerald-500 focus:ring-0 cursor-pointer"
                    />
                    <span className="font-semibold">Izin Check-In Peserta</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer ${
                      formCanCheckOut
                        ? 'bg-yellow-500/10 border-yellow-500/40 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={formCanCheckOut}
                      onChange={(e) => setFormCanCheckOut(e.target.checked)}
                      className="rounded border-neutral-700 text-yellow-400 focus:ring-0 cursor-pointer"
                    />
                    <span className="font-semibold">Izin Check-Out Kepulangan Peserta</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer ${
                      formCanValidateJudging
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={formCanValidateJudging}
                      onChange={(e) => setFormCanValidateJudging(e.target.checked)}
                      className="rounded border-neutral-700 text-emerald-500 focus:ring-0 cursor-pointer"
                    />
                    <span className="font-semibold">Validasi Hasil Penjurian</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer ${
                      formCanValidateScreening
                        ? 'bg-teal-500/10 border-teal-500/40 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={formCanValidateScreening}
                      onChange={(e) => setFormCanValidateScreening(e.target.checked)}
                      className="rounded border-neutral-700 text-teal-400 focus:ring-0 cursor-pointer"
                    />
                    <span className="font-semibold">Izin Validasi Screening Hewan</span>
                  </label>
                </div>
              </div>

              {/* Event Assignment */}
              <div className="space-y-2 pt-2 border-t border-neutral-800">
                <label className="block font-bold text-white">
                  Event yang Dapat Diakses Panitia :
                </label>
                {eventOptions.length === 0 ? (
                  <p className="text-neutral-500 text-[11px]">
                    Belum ada event kontes di forum. Buat event terlebih dahulu melalui menu Forum.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {eventOptions.map((ev) => {
                      const checked = formAssignedEventIds.includes(ev.id);
                      return (
                        <label
                          key={ev.id}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            checked
                              ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEventAssignment(ev.id)}
                            className="mt-0.5 rounded border-neutral-700 text-emerald-500 focus:ring-0 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold truncate">{ev.title}</div>
                            <div className="text-[10px] text-neutral-400">
                              {ev.eventDate || '-'} · {ev.eventLocation || '-'} ({ev.participantCount} peserta)
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[38px] px-5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
