import React, { useState } from 'react';
import { UserAccount } from '../types/user';
import {
  ShieldAlert,
  X,
  Search,
  UserX,
  UserCheck,
  ShieldCheck,
  Users,
  Store,
  ShoppingBag,
  AlertTriangle,
  Phone,
  MapPin,
  Calendar,
  Lock,
  Unlock,
  History,
  LogOut,
  Gavel
} from 'lucide-react';
import { CommitteeManagementView } from './CommitteeManagementView';
import { CommitteeDashboardView } from './CommitteeDashboardView';
import { GradingScreeningDashboardView } from './GradingScreeningDashboardView';
import { MonitoringUserView } from './MonitoringUserView';
import { AdminJastipView } from './AdminJastipView';
import { AdminSponsorshipView } from './AdminSponsorshipView';
import { AdminLiveRecordingsView } from './AdminLiveRecordingsView';
import { AdminLiveModerationView } from './AdminLiveModerationView';
import { AdminRekberRatesView } from './AdminRekberRatesView';
import { AdminJudgingView } from './AdminJudgingView';
import { AdminProductStatusView } from './AdminProductStatusView';
import { AdminMaintenanceView } from './AdminMaintenanceView';
import { AdminSeoView } from './AdminSeoView';
import { JudgeDashboardView } from './JudgeDashboardView';
import { BlacklistHistoryModal } from './BlacklistHistoryModal';
import { GeckoItem, ProductStatusRecord } from '../types/gecko';
import { CommitteeAccount } from '../types/forum';
import { JudgeAccount } from '../types/judging';
import { StaffSession } from '../types/staff';
import {
  loadCommitteeBackup,
  restoreMissingCommitteeAccountsToServer
} from '../utils/committeeBackup';
import {
  loadJudgeBackup,
  restoreMissingJudgeAccountsToServer
} from '../utils/judgeBackup';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: UserAccount[];
  onToggleBlacklist: (userId: string, reason?: string) => void;
  onUserUpdated?: (updatedUser: UserAccount, toastText?: string) => void;
  onAddUser?: (user: UserAccount) => void;
  onResetUsers?: () => void;
  onTransactionsSynced?: (sellerDealsMap: Record<string, number>) => void;
  geckos?: GeckoItem[];
  onProductStatusesSynced?: (statuses: Record<string, ProductStatusRecord>) => void;
  staffSession?: StaffSession | null;
  onStaffAuthenticated?: (session: StaffSession) => void;
  onStaffLogout?: () => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  users,
  onToggleBlacklist,
  onUserUpdated,
  onTransactionsSynced,
  geckos = [],
  onProductStatusesSynced,
  staffSession,
  onStaffAuthenticated,
  onStaffLogout
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'Breeder' | 'Bidder' | 'blacklisted'>('all');
  const [selectedUserForBlacklist, setSelectedUserForBlacklist] = useState<UserAccount | null>(null);
  const [blacklistReasonInput, setBlacklistReasonInput] = useState('');
  const [blacklistNoteInput, setBlacklistNoteInput] = useState('');
  const [selectedUserForUnblacklist, setSelectedUserForUnblacklist] = useState<UserAccount | null>(null);
  const [unblacklistReasonInput, setUnblacklistReasonInput] = useState('');
  const [unblacklistNoteInput, setUnblacklistNoteInput] = useState('');
  const [isSubmittingBlacklistAction, setIsSubmittingBlacklistAction] = useState(false);
  const [blacklistActionError, setBlacklistActionError] = useState<string | null>(null);

  // Permanent Blacklist History & Appeal Archive State
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyModalUser, setHistoryModalUser] = useState<UserAccount | null>(null);
  const [perUserArchiveCounts, setPerUserArchiveCounts] = useState<
    Record<string, { sanctions: number; appeals: number; pendingAppeals: number; decisions: number }>
  >({});
  const [totalPendingAppeals, setTotalPendingAppeals] = useState(0);

  // Navigation menu inside Admin Panel
  const [adminMenu, setAdminMenu] = useState<
    'users' | 'committee' | 'screening' | 'judging' | 'monitoring' | 'product_status' | 'jastip' | 'sponsorship' | 'rekber_rates' | 'live_recordings' | 'live_moderation' | 'maintenance' | 'seo'
  >('users');
  const [panitiaSubView, setPanitiaSubView] = useState<'admin_ops' | 'screening'>('admin_ops');

  // Role-Based Access Control (Admin Utama vs Panitia Kontes vs Juri Kontes)
  const [loginRoleMode, setLoginRoleMode] = useState<'admin' | 'panitia' | 'judge'>('admin');
  const [authRole, setAuthRole] = useState<'admin' | 'panitia' | 'judge'>('admin');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [adminToken, setAdminToken] = useState<string>('');
  const [committeeToken, setCommitteeToken] = useState<string>('');
  const [committeeAccount, setCommitteeAccount] = useState<CommitteeAccount | null>(null);
  const [judgeToken, setJudgeToken] = useState<string>('');
  const [judgeAccount, setJudgeAccount] = useState<JudgeAccount | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [committeeUsername, setCommitteeUsername] = useState('');
  const [committeePassword, setCommitteePassword] = useState('');
  const [judgeUsername, setJudgeUsername] = useState('');
  const [judgePassword, setJudgePassword] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);
  const [showPin, setShowPin] = useState(false);

  // Change Admin PIN Modal State
  const [isChangePinOpen, setIsChangePinOpen] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [changePinError, setChangePinError] = useState<string | null>(null);
  const [changePinSuccess, setChangePinSuccess] = useState<string | null>(null);
  const [isSubmittingPinChange, setIsSubmittingPinChange] = useState(false);

  const refreshArchiveSummary = React.useCallback(async () => {
    if (!isOpen || !isUnlocked || authRole !== 'admin' || !adminToken) return;
    try {
      const res = await fetch('/api/admin/blacklist-archive', {
        headers: { 'x-admin-token': adminToken }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPerUserArchiveCounts(data.perUserCounts || {});
        setTotalPendingAppeals(Number(data.summary?.pendingAppeals || 0));
      }
    } catch {}
  }, [isOpen, isUnlocked, authRole, adminToken]);

  React.useEffect(() => {
    void refreshArchiveSummary();
  }, [refreshArchiveSummary, adminMenu]);

  React.useEffect(() => {
    if (!isOpen) return;
    if (staffSession === undefined) return;
    if (!staffSession) {
      setIsUnlocked(false);
      setAdminToken('');
      setCommitteeToken('');
      setCommitteeAccount(null);
      setJudgeToken('');
      setJudgeAccount(null);
      return;
    }
    if (staffSession.role === 'admin') {
      setAuthRole('admin');
      setAdminToken(staffSession.token);
      setCommitteeToken('');
      setCommitteeAccount(null);
      setJudgeToken('');
      setJudgeAccount(null);
      setIsUnlocked(true);
    } else if (staffSession.role === 'panitia') {
      setAuthRole('panitia');
      setCommitteeToken(staffSession.token);
      setCommitteeAccount(staffSession.account);
      setAdminToken('');
      setJudgeToken('');
      setJudgeAccount(null);
      setIsUnlocked(true);
    } else if (staffSession.role === 'judge') {
      setAuthRole('judge');
      setJudgeToken(staffSession.token);
      setJudgeAccount(staffSession.account);
      setAdminToken('');
      setCommitteeToken('');
      setCommitteeAccount(null);
      setIsUnlocked(true);
    }
  }, [isOpen, staffSession]);

  if (!isOpen) return null;

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pinInput.trim();
    if (!trimmed) return;
    setIsVerifyingPin(true);
    setPinError(null);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: trimmed })
      });
      const data = await res.json();

      if (res.ok && data.success && data.adminToken) {
        try {
          sessionStorage.setItem('geckohub_admin_token', data.adminToken);
        } catch {}
        setAuthRole('admin');
        setCommitteeToken('');
        setCommitteeAccount(null);
        setJudgeToken('');
        setJudgeAccount(null);
        setAdminToken(data.adminToken);
        setIsUnlocked(true);
        setPinInput('');
        onStaffAuthenticated?.({
          role: 'admin',
          token: data.adminToken,
          actorName: 'Admin Utama'
        });
      } else {
        setPinError(data.error || 'PIN Admin salah! Silakan coba lagi.');
      }
    } catch {
      setPinError('Gagal memverifikasi PIN Admin dengan server.');
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleCommitteeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const uname = committeeUsername.trim();
    if (!uname || !committeePassword) return;
    setIsVerifyingPin(true);
    setPinError(null);
    try {
      let res = await fetch('/api/committee/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: uname, password: committeePassword })
      });
      let data = await res.json();
      if ((!res.ok || !data.success) && loadCommitteeBackup().length > 0) {
        const restored = await restoreMissingCommitteeAccountsToServer();
        if (restored) {
          res = await fetch('/api/committee/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: uname, password: committeePassword })
          });
          data = await res.json();
        }
      }
      if (!res.ok || !data.success || !data.committeeToken) {
        setPinError(data.error || 'Username atau password panitia salah.');
        return;
      }
      setAuthRole('panitia');
      setAdminToken('');
      setJudgeToken('');
      setJudgeAccount(null);
      setCommitteeToken(data.committeeToken);
      setCommitteeAccount(data.account || null);
      setCommitteePassword('');
      setIsUnlocked(true);
      onStaffAuthenticated?.({
        role: 'panitia',
        token: data.committeeToken,
        actorName: data.account?.name || uname,
        account: data.account || null
      });
    } catch {
      setPinError('Gagal terhubung ke portal panitia kontes.');
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleJudgeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const uname = judgeUsername.trim();
    if (!uname || !judgePassword) return;
    setIsVerifyingPin(true);
    setPinError(null);
    try {
      let res = await fetch('/api/judging/judge/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: uname, password: judgePassword })
      });
      let data = await res.json();
      if ((!res.ok || !data.success) && loadJudgeBackup().length > 0) {
        const restored = await restoreMissingJudgeAccountsToServer();
        if (restored) {
          res = await fetch('/api/judging/judge/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: uname, password: judgePassword })
          });
          data = await res.json();
        }
      }
      if (!res.ok || !data.success || !data.judgeToken) {
        setPinError(data.error || 'Username atau password juri salah.');
        return;
      }
      setAuthRole('judge');
      setAdminToken('');
      setCommitteeToken('');
      setCommitteeAccount(null);
      setJudgeToken(data.judgeToken);
      setJudgeAccount(data.account || null);
      setJudgePassword('');
      setIsUnlocked(true);
      onStaffAuthenticated?.({
        role: 'judge',
        token: data.judgeToken,
        actorName: data.account?.name || uname,
        account: data.account || null
      });
    } catch {
      setPinError('Gagal terhubung ke portal juri kontes.');
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleClose = () => {
    setPinInput('');
    setCommitteePassword('');
    setJudgePassword('');
    setPinError(null);
    onClose();
  };

  const handleLogoutStaffSession = () => {
    const activeAdminToken = adminToken;
    if (authRole === 'admin' && activeAdminToken) {
      void fetch('/api/admin/logout', {
        method: 'POST',
        headers: { 'x-admin-token': activeAdminToken }
      }).catch(() => {});
    }
    setIsUnlocked(false);
    setAuthRole('admin');
    setAdminToken('');
    setCommitteeToken('');
    setCommitteeAccount(null);
    setJudgeToken('');
    setJudgeAccount(null);
    setPinInput('');
    setCommitteePassword('');
    setJudgePassword('');
    setPinError(null);
    setIsChangePinOpen(false);
    try {
      sessionStorage.removeItem('geckohub_admin_token');
    } catch {
      // fallback
    }
    onStaffLogout?.();
    onClose();
  };

  const handleOpenChangePin = () => {
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setChangePinError(null);
    setChangePinSuccess(null);
    setIsChangePinOpen(true);
  };

  const handleSubmitChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cur = currentPinInput.trim();
    const next = newPinInput.trim();
    const conf = confirmPinInput.trim();
    if (!cur) {
      setChangePinError('PIN lama wajib diisi.');
      return;
    }
    if (!/^\d{8}$/.test(next)) {
      setChangePinError('PIN baru harus tepat 8 digit angka.');
      return;
    }
    if (next !== conf) {
      setChangePinError('Konfirmasi PIN baru tidak cocok.');
      return;
    }
    setIsSubmittingPinChange(true);
    setChangePinError(null);
    setChangePinSuccess(null);
    try {
      const res = await fetch('/api/admin/pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({ currentPin: cur, newPin: next })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setChangePinError(data.error || 'Gagal mengganti PIN Admin.');
        return;
      }
      if (data.adminToken) {
        setAdminToken(data.adminToken);
        try {
          sessionStorage.setItem('geckohub_admin_token', data.adminToken);
        } catch {}
        onStaffAuthenticated?.({
          role: 'admin',
          token: data.adminToken,
          actorName: 'Admin Utama'
        });
      }
      setCurrentPinInput('');
      setNewPinInput('');
      setConfirmPinInput('');
      setChangePinSuccess('PIN Admin berhasil diubah dan sesi lama telah dicabut.');
    } catch {
      setChangePinError('Gagal terhubung ke server untuk mengubah PIN.');
    } finally {
      setIsSubmittingPinChange(false);
    }
  };

  // If locked, render 3-role authentication modal (Admin Utama / Panitia Kontes / Juri Kontes)
  if (!isUnlocked) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
        <div className="relative w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden p-6 animate-in zoom-in-95 duration-200">
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 p-2 text-neutral-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="text-center space-y-3 pt-2">
            <h3 className="text-lg font-black text-white tracking-tight">
              {loginRoleMode === 'admin'
                ? 'Panel Dashboard Admin'
                : loginRoleMode === 'panitia'
                ? 'Portal Panitia Kontes'
                : 'Portal Juri Kontes'}
            </h3>
          </div>

          {/* Role Switcher */}
          <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-neutral-950 border border-neutral-800">
            <button
              type="button"
              onClick={() => {
                setLoginRoleMode('admin');
                setPinError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                loginRoleMode === 'admin'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Admin Utama
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginRoleMode('panitia');
                setPinError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                loginRoleMode === 'panitia'
                  ? 'bg-emerald-500 text-neutral-950 shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Panitia Kontes
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginRoleMode('judge');
                setPinError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                loginRoleMode === 'judge'
                  ? 'bg-yellow-500 text-neutral-950 shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Juri Kontes
            </button>
          </div>

          {loginRoleMode === 'admin' ? (
            <form onSubmit={handleVerifyPin} className="mt-5 space-y-4">
              <div>
                <div className="relative max-w-xs mx-auto">
                  <input
                    type={showPin ? 'text' : 'password'}
                    maxLength={8}
                    autoFocus
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      if (pinError) setPinError(null);
                    }}
                    className="w-full text-center tracking-widest font-mono text-2xl placeholder:text-sm placeholder:tracking-normal placeholder:font-sans placeholder:font-medium placeholder:text-neutral-500 py-3 pl-14 pr-14 bg-neutral-950 border border-neutral-700 rounded-xl text-white focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white text-xs cursor-pointer select-none"
                  >
                    {showPin ? 'Sembunyi' : 'Lihat'}
                  </button>
                </div>
                {pinError && (
                  <p className="text-xs text-rose-400 mt-2 font-medium flex items-center justify-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{pinError}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="py-2.5 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingPin}
                  className="py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-95 text-white text-xs font-bold transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <span>{isVerifyingPin ? 'Memeriksa...' : 'Masuk'}</span>
                </button>
              </div>
            </form>
          ) : loginRoleMode === 'panitia' ? (
            <form onSubmit={handleCommitteeLogin} className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Username *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={committeeUsername}
                  onChange={(e) => {
                    setCommitteeUsername(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  value={committeePassword}
                  onChange={(e) => {
                    setCommitteePassword(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {pinError && (
                <p className="text-xs text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{pinError}</span>
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="py-2.5 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingPin}
                  className="py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-neutral-950 text-xs font-extrabold transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <span>{isVerifyingPin ? 'Memeriksa...' : 'Masuk'}</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleJudgeLogin} className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Username *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={judgeUsername}
                  onChange={(e) => {
                    setJudgeUsername(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-yellow-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  value={judgePassword}
                  onChange={(e) => {
                    setJudgePassword(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-xs text-white focus:outline-none focus:border-yellow-500"
                />
              </div>

              {pinError && (
                <p className="text-xs text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{pinError}</span>
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="py-2.5 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingPin}
                  className="py-2.5 px-4 rounded-xl bg-yellow-500 hover:bg-yellow-400 active:scale-95 text-neutral-950 text-xs font-extrabold transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <span>{isVerifyingPin ? 'Memeriksa...' : 'Masuk'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Isolated Dashboard Panitia (strictly scoped — no access to app settings, user blacklist, or global finance)
  if (authRole === 'panitia') {
    const isGradingRole = committeeAccount?.roleTitle === 'Grading & Screening';
    const hasScreeningPermission =
      typeof committeeAccount?.canScreenAnimals === 'boolean'
        ? committeeAccount.canScreenAnimals
        : committeeAccount?.roleTitle === 'Grading & Screening' ||
          committeeAccount?.roleTitle === 'Ketua Pelaksana';

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/90 overflow-hidden">
        <div className="relative w-full max-w-6xl min-[1440px]:max-w-[1360px] bg-neutral-900 border border-neutral-750 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh] sm:max-h-[90vh]">
          <div className="relative p-4 sm:p-6 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between shrink-0 gap-2 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base sm:text-xl font-black text-white tracking-tight">
                  {isGradingRole ? 'Dashboard Panitia Grading & Screening' : 'Dashboard Panitia Kontes'}
                </h2>
                <p className="text-[11px] text-neutral-400">
                  {committeeAccount ? `${committeeAccount.name} · ${committeeAccount.roleTitle}` : 'Petugas Event Terdaftar'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {!isGradingRole && hasScreeningPermission && (
                <div className="flex items-center gap-1 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setPanitiaSubView('admin_ops')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      panitiaSubView === 'admin_ops'
                        ? 'bg-emerald-600 text-white'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Administrasi
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanitiaSubView('screening')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      panitiaSubView === 'screening'
                        ? 'bg-emerald-600 text-white'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Grading &amp; Screening
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogoutStaffSession}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-rose-500/60 text-neutral-300 hover:text-rose-300 text-xs font-semibold cursor-pointer transition-colors"
                title="Keluar Sesi Panitia"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden sm:inline">Keluar Sesi</span>
              </button>
              <button
                onClick={handleClose}
                aria-label="Tutup Panel"
                className="p-2 rounded-xl bg-neutral-850 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-750 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
            {isGradingRole ? (
              hasScreeningPermission ? (
                <GradingScreeningDashboardView role="panitia" committeeToken={committeeToken} />
              ) : (
                <div className="p-6 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-center space-y-2">
                  <h3 className="text-sm font-bold text-rose-300">Akses Screening Ditolak</h3>
                  <p className="text-xs text-neutral-300">
                    Akun panitia Anda belum memiliki hak akses <strong>Izin Validasi Screening Hewan</strong>. Hubungi Admin Utama untuk mengaktifkan izin ini.
                  </p>
                </div>
              )
            ) : panitiaSubView === 'screening' && hasScreeningPermission ? (
              <GradingScreeningDashboardView role="panitia" committeeToken={committeeToken} />
            ) : (
              <CommitteeDashboardView role="panitia" committeeToken={committeeToken} />
            )}
          </div>
        </div>
      </div>
    );
  }

  // Isolated Judge Dashboard (strictly scoped — only assigned contest entries and own scores)
  if (authRole === 'judge') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/90 overflow-hidden">
        <div className="relative w-full max-w-6xl min-[1440px]:max-w-[1360px] bg-neutral-900 border border-neutral-750 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh] sm:max-h-[90vh]">
          <div className="relative p-4 sm:p-6 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-yellow-500/15 border border-yellow-500/30 flex items-center justify-center text-yellow-400 shrink-0">
                <Gavel className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base sm:text-xl font-black text-white tracking-tight">
                  Dashboard Juri Kontes
                </h2>
                <p className="text-[11px] text-neutral-400">
                  {judgeAccount ? `${judgeAccount.name} · Juri Kontes` : 'Juri Kontes'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLogoutStaffSession}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-rose-500/60 text-neutral-300 hover:text-rose-300 text-xs font-semibold cursor-pointer transition-colors"
                title="Keluar Sesi Juri"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden sm:inline">Keluar Sesi</span>
              </button>
              <button
                onClick={handleClose}
                aria-label="Tutup Panel"
                className="p-2 rounded-xl bg-neutral-850 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-750 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
            <JudgeDashboardView judgeToken={judgeToken} initialAccount={judgeAccount} />
          </div>
        </div>
      </div>
    );
  }

  // Counters for User Directory tab
  const totalUsers = users.length;
  const totalBreeders = users.filter(u => u.role.toLowerCase() === 'breeder').length;
  const totalBidders = users.filter(u => u.role.toLowerCase() === 'bidder' || u.role.toLowerCase() === 'buyer').length;
  const totalBlacklisted = users.filter(u => u.isBlacklisted).length;

  // Filtered users
  const filteredUsers = users.filter(user => {
    const uname = (user.username || user.name.toLowerCase().replace(/\s+/g, '_')).toLowerCase();
    const matchesSearch =
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      uname.includes(searchTerm.toLowerCase()) ||
      user.phone.includes(searchTerm) ||
      (user.farmName && user.farmName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      user.location.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    const r = user.role.toLowerCase();
    if (roleFilter === 'blacklisted') return user.isBlacklisted;
    if (roleFilter === 'Breeder') return r === 'breeder';
    if (roleFilter === 'Bidder') return r === 'bidder' || r === 'buyer';
    return true;
  });

  const handleConfirmBlacklist = async () => {
    if (!selectedUserForBlacklist) return;
    const reason = blacklistReasonInput.trim() || 'Pelanggaran aturan lelang atau transaksi SafePay GeckoHub.';
    const note = blacklistNoteInput.trim() || undefined;
    setBlacklistActionError(null);

    if (adminToken) {
      setIsSubmittingBlacklistAction(true);
      try {
        const res = await fetch('/api/admin/blacklist-actions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({
            userId: selectedUserForBlacklist.id,
            actionType: 'Pemberian Blacklist',
            reason,
            note
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setBlacklistActionError(data.error || 'Gagal mencatat pemberian blacklist.');
          setIsSubmittingBlacklistAction(false);
          return;
        }
        if (data.user && onUserUpdated) {
          onUserUpdated(
            data.user,
            `Akun @${data.user.username || data.user.name} berhasil dimasukkan ke daftar BLACKLIST dan dicatat permanen.`
          );
        } else {
          onToggleBlacklist(selectedUserForBlacklist.id, reason);
        }
        void refreshArchiveSummary();
        setSelectedUserForBlacklist(null);
        setBlacklistReasonInput('');
        setBlacklistNoteInput('');
      } catch {
        setBlacklistActionError('Gagal terhubung ke server.');
      } finally {
        setIsSubmittingBlacklistAction(false);
      }
      return;
    }

    onToggleBlacklist(selectedUserForBlacklist.id, reason);
    setSelectedUserForBlacklist(null);
    setBlacklistReasonInput('');
    setBlacklistNoteInput('');
  };

  const handleConfirmUnblacklist = async () => {
    if (!selectedUserForUnblacklist) return;
    const reason =
      unblacklistReasonInput.trim() ||
      'Blacklist dicabut oleh Admin Utama; status akun dipulihkan menjadi AKTIF / NORMAL.';
    const note = unblacklistNoteInput.trim() || undefined;
    setBlacklistActionError(null);

    if (adminToken) {
      setIsSubmittingBlacklistAction(true);
      try {
        const res = await fetch('/api/admin/blacklist-actions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-token': adminToken
          },
          body: JSON.stringify({
            userId: selectedUserForUnblacklist.id,
            actionType: 'Pencabutan Blacklist',
            reason,
            note
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setBlacklistActionError(data.error || 'Gagal mencabut blacklist.');
          setIsSubmittingBlacklistAction(false);
          return;
        }
        if (data.user && onUserUpdated) {
          onUserUpdated(
            data.user,
            `Akun @${data.user.username || data.user.name} dipulihkan ke AKTIF / NORMAL. Seluruh riwayat tetap tersimpan permanen.`
          );
        } else {
          onToggleBlacklist(selectedUserForUnblacklist.id, reason);
        }
        void refreshArchiveSummary();
        setSelectedUserForUnblacklist(null);
        setUnblacklistReasonInput('');
        setUnblacklistNoteInput('');
      } catch {
        setBlacklistActionError('Gagal terhubung ke server.');
      } finally {
        setIsSubmittingBlacklistAction(false);
      }
      return;
    }

    onToggleBlacklist(selectedUserForUnblacklist.id, reason);
    setSelectedUserForUnblacklist(null);
    setUnblacklistReasonInput('');
    setUnblacklistNoteInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/90 overflow-hidden">
      <div className="relative w-full max-w-6xl min-[1440px]:max-w-[1360px] bg-neutral-900 border border-neutral-750 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh] sm:max-h-[90vh]">
        
        {/* Header Admin Panel */}
        <div className="relative p-4 sm:p-6 pr-3 sm:pr-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black text-white tracking-tight">
                Panel Dashboard Admin
              </h2>
              <p className="text-[11px] text-neutral-400 hidden sm:block">
                Kontrol Keamanan, Blacklist &amp; Manajemen Panitia Terintegrasi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenChangePin}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-amber-500/60 text-neutral-300 hover:text-amber-300 text-xs font-semibold cursor-pointer transition-colors"
              title="Ganti PIN Admin Utama"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Ganti PIN</span>
            </button>

            <button
              type="button"
              onClick={handleLogoutStaffSession}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-rose-500/60 text-neutral-300 hover:text-rose-300 text-xs font-semibold cursor-pointer transition-colors"
              title="Keluar Sesi Admin Utama"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden sm:inline">Keluar Sesi</span>
            </button>

            <button
              onClick={handleClose}
              aria-label="Tutup Panel"
              title="Tutup Panel"
              className="p-2 rounded-xl bg-neutral-850 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-750 transition-colors cursor-pointer shadow-sm"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Menu Navigasi Admin */}
        <div className="px-4 sm:px-6 py-2.5 bg-neutral-950/90 border-b border-neutral-800 flex items-center gap-2 overflow-x-auto lg:overflow-x-visible lg:flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setAdminMenu('users')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'users'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Daftar Pengguna &amp; Blacklist</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('committee')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'committee'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Manajemen Panitia</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('screening')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'screening'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Grading &amp; Screening</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('monitoring')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'monitoring'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Monitoring User</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('product_status')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'product_status'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Monitoring Produk</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('jastip')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'jastip'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Jastip Kontes</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('sponsorship')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'sponsorship'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Sponsorship</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('live_recordings')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'live_recordings'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Rekaman Live</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('live_moderation')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'live_moderation'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Moderasi Live</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('rekber_rates')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'rekber_rates'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Pengaturan Tarif Rekber</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('judging')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'judging'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Manajemen Juri</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('maintenance')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'maintenance'
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-amber-300 hover:border-amber-500/30'
            }`}
          >
            <span>Maintenance &amp; Backup</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMenu('seo')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${
              adminMenu === 'seo'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:text-emerald-300 hover:border-emerald-500/30'
            }`}
          >
            <span>Pengaturan SEO</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {adminMenu === 'users' ? (
            <>
              {/* Statistic Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 sm:p-6 bg-neutral-900/60 border-b border-neutral-800">
                <div className="bg-neutral-950/80 border border-neutral-800 p-3 sm:p-4 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">Total Pengguna</span>
                    <p className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5">{totalUsers}</p>
                  </div>
                  <Users className="w-5 h-5 text-neutral-400" />
                </div>

                <div className="bg-neutral-950/80 border border-neutral-800 p-3 sm:p-4 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider">Breeder Aktif</span>
                    <p className="text-xl sm:text-2xl font-black text-emerald-400 font-mono mt-0.5">{totalBreeders}</p>
                  </div>
                  <Store className="w-5 h-5 text-emerald-400" />
                </div>

                <div className="bg-neutral-950/80 border border-neutral-800 p-3 sm:p-4 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-neutral-300 uppercase tracking-wider">Buyer / Bidder</span>
                    <p className="text-xl sm:text-2xl font-black text-neutral-200 font-mono mt-0.5">{totalBidders}</p>
                  </div>
                  <ShoppingBag className="w-5 h-5 text-neutral-400" />
                </div>

                <div className="bg-neutral-950/80 border border-rose-900/40 p-3 sm:p-4 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-rose-400 uppercase tracking-wider">Akun Di-Blacklist</span>
                    <p className="text-xl sm:text-2xl font-black text-rose-500 font-mono mt-0.5">{totalBlacklisted}</p>
                  </div>
                  <UserX className="w-5 h-5 text-rose-500 animate-pulse" />
                </div>
              </div>

              {/* Toolbar Filter & Search */}
              <div className="p-4 sm:p-6 bg-neutral-900/95 backdrop-blur-md border-b border-neutral-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sticky top-0 z-10">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari nama, @username, farm, atau no telepon..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  <button
                    onClick={() => setRoleFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      roleFilter === 'all'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'text-neutral-400 hover:text-emerald-300'
                    }`}
                  >
                    Semua ({totalUsers})
                  </button>
                  <button
                    onClick={() => setRoleFilter('Breeder')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      roleFilter === 'Breeder'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'text-neutral-400 hover:text-emerald-300'
                    }`}
                  >
                    Breeder ({totalBreeders})
                  </button>
                  <button
                    onClick={() => setRoleFilter('Bidder')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      roleFilter === 'Bidder'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'text-neutral-400 hover:text-emerald-300'
                    }`}
                  >
                    Buyer/Bidder ({totalBidders})
                  </button>
                  <button
                    onClick={() => setRoleFilter('blacklisted')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
                      roleFilter === 'blacklisted'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'text-neutral-400 hover:text-rose-300'
                    }`}
                  >
                    <UserX className="w-3.5 h-3.5 text-rose-400" />
                    <span>Blacklisted ({totalBlacklisted})</span>
                  </button>
                </div>
              </div>

              {/* User Accounts List */}
              <div className="p-4 sm:p-6 space-y-3 pb-10">
                {filteredUsers.length === 0 ? (
                  <div className="text-center py-12 text-neutral-400">
                    <Users className="w-10 h-10 mx-auto text-neutral-600 mb-2" />
                    <p className="text-sm font-medium">Tidak ada akun pengguna yang cocok dengan kriteria pencarian.</p>
                  </div>
                ) : (
                  filteredUsers.map((user) => {
                    const isBlacklisted = user.isBlacklisted;

                    return (
                      <div
                        key={user.id}
                        className={`p-4 rounded-xl border transition-all ${
                          isBlacklisted
                            ? 'bg-rose-950/20 border-rose-800/60 ring-1 ring-rose-600/30'
                            : 'bg-neutral-950/70 border-neutral-800 hover:border-neutral-700'
                        }`}
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                              isBlacklisted
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/50'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            }`}>
                              {user.name.charAt(0).toUpperCase()}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm sm:text-base font-bold text-white truncate">
                                  {user.name}
                                </h4>
                                <span className="text-xs text-neutral-400 font-mono">
                                  @{user.username || user.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}
                                </span>

                                {isBlacklisted && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-rose-500/20 text-rose-400 border border-rose-500/40 flex items-center gap-1">
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>Akun Di-Blacklist</span>
                                  </span>
                                )}
                              </div>

                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-400">
                                {user.farmName && (
                                  <div className="flex items-center gap-1 text-neutral-300 font-medium">
                                    <Store className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>{user.farmName}</span>
                                  </div>
                                )}
                                <div className="flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-neutral-500" />
                                  <span>{user.location}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Phone className="w-3.5 h-3.5 text-neutral-500" />
                                  <span>{user.phone}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-neutral-500" />
                                  <span>Bergabung {user.joinDate}</span>
                                </div>
                              </div>

                              {isBlacklisted && (
                                <div className="mt-2.5 p-2.5 bg-rose-950/40 border border-rose-900/60 rounded-lg text-xs text-rose-300 flex items-start gap-2">
                                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                                  <div>
                                    <strong className="font-semibold text-rose-200">Alasan Sanksi Blacklist:</strong> {user.blacklistReason || 'Pelanggaran ketentuan SafePay / Lelang GeckoHub.'}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2 self-end md:self-center shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setHistoryModalUser(user);
                                setHistoryModalOpen(true);
                              }}
                              className="px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-amber-300 border border-neutral-700 hover:border-amber-500/50 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                              title="Buka detail permanen Riwayat Sanksi, Pengajuan Banding & Catatan Keputusan Admin Utama"
                            >
                              <History className="w-3.5 h-3.5 text-amber-400" />
                              <span>RIWAYAT SANKSI &amp; BANDING</span>
                              {(perUserArchiveCounts[user.id]?.pendingAppeals || 0) > 0 && (
                                <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-neutral-950 font-mono text-[10px] font-black">
                                  {perUserArchiveCounts[user.id].pendingAppeals}
                                </span>
                              )}
                            </button>

                            {isBlacklisted ? (
                              <button
                                onClick={() => {
                                  setSelectedUserForUnblacklist(user);
                                  setUnblacklistReasonInput(
                                    'Masalah telah diselesaikan dan akun dipulihkan ke status AKTIF / NORMAL.'
                                  );
                                  setUnblacklistNoteInput('');
                                  setBlacklistActionError(null);
                                }}
                                className="px-3.5 py-2 bg-neutral-800 hover:bg-neutral-750 active:scale-95 text-emerald-400 border border-neutral-700 hover:border-emerald-500/50 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                                title="Pulihkan akun dari daftar blacklist (riwayat tetap tersimpan permanen)"
                              >
                                <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Cabut Blacklist</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  setSelectedUserForBlacklist(user);
                                  setBlacklistReasonInput('');
                                  setBlacklistNoteInput('');
                                  setBlacklistActionError(null);
                                }}
                                className="px-3.5 py-2 bg-rose-950/80 hover:bg-rose-900 active:scale-95 text-rose-300 border border-rose-800/80 hover:border-rose-600 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                                title="Blacklist akun ini dari transaksi dan lelang"
                              >
                                <UserX className="w-3.5 h-3.5 text-rose-400" />
                                <span>Blacklist Pengguna</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : adminMenu === 'committee' ? (
            <div className="p-4 sm:p-6">
              <CommitteeManagementView adminToken={adminToken} />
            </div>
          ) : adminMenu === 'jastip' ? (
            <div className="p-4 sm:p-6">
              <AdminJastipView adminToken={adminToken} />
            </div>
          ) : adminMenu === 'sponsorship' ? (
            <div className="p-4 sm:p-6">
              <AdminSponsorshipView adminToken={adminToken} />
            </div>
          ) : adminMenu === 'live_recordings' ? (
            <div className="p-4 sm:p-6">
              <AdminLiveRecordingsView adminToken={adminToken} />
            </div>
          ) : adminMenu === 'live_moderation' ? (
            <div className="p-4 sm:p-6">
              <AdminLiveModerationView adminToken={adminToken} />
            </div>
          ) : adminMenu === 'rekber_rates' ? (
            <div className="p-4 sm:p-6">
              <AdminRekberRatesView adminToken={adminToken} />
            </div>
          ) : adminMenu === 'screening' ? (
            <div className="p-4 sm:p-6">
              <GradingScreeningDashboardView role="admin" adminToken={adminToken} />
            </div>
          ) : adminMenu === 'judging' ? (
            <div className="p-4 sm:p-6">
              <AdminJudgingView adminToken={adminToken} />
            </div>
          ) : adminMenu === 'product_status' ? (
            <div className="p-4 sm:p-6">
              <AdminProductStatusView
                adminToken={adminToken}
                geckos={geckos}
                onStatusesSynced={onProductStatusesSynced}
              />
            </div>
          ) : adminMenu === 'maintenance' ? (
            <div className="p-4 sm:p-6">
              <AdminMaintenanceView adminToken={adminToken} />
            </div>
          ) : adminMenu === 'seo' ? (
            <div className="p-4 sm:p-6">
              <AdminSeoView adminToken={adminToken} />
            </div>
          ) : (
            <div className="p-4 sm:p-6">
              <MonitoringUserView adminToken={adminToken} onTransactionsSynced={onTransactionsSynced} />
            </div>
          )}

          {/* Footer info (kept only for live_recordings; removed for all other sections per layout update) */}
          {adminMenu === 'live_recordings' && (
            <div className="p-3 sm:p-4 bg-neutral-950 border-t border-neutral-800 flex flex-wrap items-center justify-between text-xs text-neutral-400 gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>
                  Admin Utama memiliki akses penuh untuk memantau, memutar ulang, mengunduh MP4, menyembunyikan, atau menghapus rekaman Live sesuai kebijakan platform.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal for Blacklisting */}
      {selectedUserForBlacklist && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-neutral-900 border border-rose-600 rounded-2xl p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <UserX className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">Konfirmasi Blacklist Pengguna</h3>
                <p className="text-xs text-neutral-400">Terapkan sanksi penangguhan akun</p>
              </div>
            </div>

            <div className="bg-neutral-950 border border-neutral-800 p-3 rounded-xl text-xs space-y-1">
              <div className="text-white font-bold">{selectedUserForBlacklist.name} (@{selectedUserForBlacklist.username || selectedUserForBlacklist.name.toLowerCase().replace(/[^a-z0-9]/g, '_')})</div>
              <div className="text-neutral-400">{selectedUserForBlacklist.phone} · {selectedUserForBlacklist.location}</div>
              <div className="text-neutral-400">Peran: {selectedUserForBlacklist.role}</div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                Alasan Blacklist (Wajib dicatat permanen):
              </label>
              <textarea
                value={blacklistReasonInput}
                onChange={(e) => setBlacklistReasonInput(e.target.value)}
                placeholder="Contoh: Bid and Run lelang, melanggar ketentuan garansi DOA, atau indikasi penipuan transaksi."
                rows={3}
                className="w-full p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                Keterangan Tambahan (Opsional):
              </label>
              <input
                type="text"
                value={blacklistNoteInput}
                onChange={(e) => setBlacklistNoteInput(e.target.value)}
                placeholder="Catatan internal Admin Utama"
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500"
              />
            </div>

            {blacklistActionError && (
              <p className="text-xs text-rose-400 font-medium">{blacklistActionError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedUserForBlacklist(null)}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-750 text-neutral-300 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmBlacklist}
                disabled={isSubmittingBlacklistAction}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <UserX className="w-4 h-4" />
                <span>{isSubmittingBlacklistAction ? 'Menyimpan...' : 'Eksekusi Blacklist'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Cabut Blacklist (Permanent Decision Record) */}
      {selectedUserForUnblacklist && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-neutral-900 border border-emerald-600 rounded-2xl p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">Konfirmasi Cabut Blacklist</h3>
              </div>
            </div>

            <div className="bg-neutral-950 border border-neutral-800 p-3 rounded-xl text-xs space-y-1">
              <div className="text-white font-bold">
                {selectedUserForUnblacklist.name} (@
                {selectedUserForUnblacklist.username ||
                  selectedUserForUnblacklist.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}
                )
              </div>
              <div className="text-rose-300">
                Alasan Blacklist Sebelumnya: {selectedUserForUnblacklist.blacklistReason || '-'}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                Alasan Pencabutan Blacklist
              </label>
              <textarea
                value={unblacklistReasonInput}
                onChange={(e) => setUnblacklistReasonInput(e.target.value)}
                rows={3}
                className="w-full p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            {blacklistActionError && (
              <p className="text-xs text-rose-400 font-medium">{blacklistActionError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedUserForUnblacklist(null)}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-750 text-neutral-300 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmUnblacklist}
                disabled={isSubmittingBlacklistAction}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span>{isSubmittingBlacklistAction ? 'Menyimpan...' : 'Simpan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Admin PIN Modal */}
      {isChangePinOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-neutral-900 border border-neutral-750 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">Ganti PIN Admin Utama</h4>
                  <p className="text-[11px] text-neutral-400">Wajib 8 digit angka. Sesi lama akan dicabut.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsChangePinOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitChangePin} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">PIN Lama *</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="8 digit PIN lama"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">PIN Baru (8 digit) *</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="8 digit angka baru"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">Konfirmasi PIN Baru *</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Ulangi 8 digit PIN baru"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {changePinError && (
                <p className="text-xs text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{changePinError}</span>
                </p>
              )}
              {changePinSuccess && (
                <p className="text-xs text-emerald-400 font-medium">{changePinSuccess}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsChangePinOpen(false)}
                  className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-semibold text-xs rounded-xl cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPinChange}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-extrabold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingPinChange ? 'Menyimpan...' : 'Simpan PIN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permanent User / Global History Modal */}
      {historyModalOpen && (
        <BlacklistHistoryModal
          isOpen={historyModalOpen}
          onClose={() => setHistoryModalOpen(false)}
          adminToken={adminToken}
          initialUser={historyModalUser}
          users={users}
          onUserUpdated={onUserUpdated}
          onArchiveUpdated={() => {
            void refreshArchiveSummary();
          }}
        />
      )}
    </div>
  );
};
