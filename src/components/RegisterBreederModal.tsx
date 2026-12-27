import React, { useEffect, useState } from 'react';
import { SellerInfo } from '../types/gecko';
import { 
  X, 
  CheckCircle, 
  Award, 
  Sparkles, 
  MapPin, 
  Phone, 
  User, 
  Store, 
  KeyRound, 
  Copy, 
  Check, 
  AlertCircle,
  Instagram,
  Youtube
} from 'lucide-react';
import { upsertJastipProviderBackup } from '../utils/jastipBackup';
import { formatIndonesianJoinDate } from '../utils/formatJoinDate';

const TikTokIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg 
    viewBox="0 0 24 24" 
    fill="currentColor" 
    className={`${className} inline-block shrink-0`}
  >
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.89 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.31 0 .61.05.9.14V9.38a6.37 6.37 0 0 0-.9-.06A6.34 6.34 0 0 0 3.15 15.66 6.34 6.34 0 0 0 9.49 22a6.34 6.34 0 0 0 6.34-6.34V8.58c1.37.99 3.03 1.57 4.82 1.57V6.69h-1.06z"/>
  </svg>
);

interface RegisterBreederModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegisterSuccess: (breeder: SellerInfo) => void;
  onLoginWithCode?: (uniqueCode: string) => boolean | Promise<boolean>;
  onSignOut?: () => void;
  currentBreeder: SellerInfo | null;
}

export const RegisterBreederModal: React.FC<RegisterBreederModalProps> = ({
  isOpen,
  onClose,
  onRegisterSuccess,
  onLoginWithCode,
  onSignOut,
  currentBreeder
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'jastip'>('login');
  
  // Login form state
  const [inputCode, setInputCode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Register form state
  const [name, setName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [bio, setBio] = useState('');
  const [instagram, setInstagram] = useState('');
  const [youtube, setYoutube] = useState('');
  const [tiktok, setTiktok] = useState('');

  // Registered success card state
  const [newlyCreatedBreeder, setNewlyCreatedBreeder] = useState<SellerInfo | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Jastiper Kontes Apply form state
  const [applyUsername, setApplyUsername] = useState('');
  const [applyPassword, setApplyPassword] = useState('');
  const [applyServiceName, setApplyServiceName] = useState('');
  const [applyOwnerName, setApplyOwnerName] = useState('');
  const [applyPhone, setApplyPhone] = useState('');
  const [applyCity, setApplyCity] = useState('');
  const [applyBio, setApplyBio] = useState('');
  const [applyFee, setApplyFee] = useState('');
  const [applyAddFee, setApplyAddFee] = useState('');
  const [applyQuota, setApplyQuota] = useState('');
  const [applyBankInfo, setApplyBankInfo] = useState('');
  const [applyMsg, setApplyMsg] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [isSubmittingApply, setIsSubmittingApply] = useState(false);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!inputCode.trim() || isLoggingIn) return;

    if (onLoginWithCode) {
      setIsLoggingIn(true);
      try {
        const success = await onLoginWithCode(inputCode.trim());
        if (success) {
          onClose();
        } else {
          setLoginError('Kode akun tidak ditemukan. Pastikan format kode benar (contoh: GH-XXXXXX).');
        }
      } catch {
        setLoginError('Gagal terhubung ke server untuk verifikasi kode akun.');
      } finally {
        setIsLoggingIn(false);
      }
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !farmName.trim() || !phone.trim()) return;

    // Generate unique code for breeder (e.g. GH-784291)
    const generatedCode = `GH-${Math.floor(100000 + Math.random() * 900000)}`;
    const nowIso = new Date().toISOString();

    const newBreeder: SellerInfo = {
      name: name.trim(),
      farmName: farmName.trim(),
      location: location.trim(),
      phone: phone.trim(),
      rating: 0,
      dealsCount: 0,
      totalSales: 0,
      joinDate: formatIndonesianJoinDate(nowIso) || undefined,
      createdAt: nowIso,
      accountCreatedAt: nowIso,
      specialty: specialty.trim(),
      bio: bio.trim(),
      positiveReviewPercent: 0,
      verified: true,
      uniqueCode: generatedCode,
      instagram: instagram.trim() || undefined,
      youtube: youtube.trim() || undefined,
      tiktok: tiktok.trim() || undefined
    };

    setNewlyCreatedBreeder(newBreeder);
    onRegisterSuccess(newBreeder);
  };

  const handleJastipApplySubmit = async (e: React.FormEvent) => {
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
          servedEventIds: [],
          jastipFeePerReptile: Math.max(0, Math.floor(Number(applyFee || 0))),
          additionalFeeDefault: Math.max(0, Math.floor(Number(applyAddFee || 0))),
          quotaPerEvent: Math.max(1, Math.floor(Number(applyQuota || 10))),
          paymentBankInfo: applyBankInfo.trim()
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
    } catch {
      setApplyError('Gagal terhubung ke server saat mengajukan pendaftaran.');
    } finally {
      setIsSubmittingApply(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-3 sm:p-4 border-b border-neutral-800 flex items-center justify-end bg-neutral-950">
          <button
            onClick={() => {
              setNewlyCreatedBreeder(null);
              onClose();
            }}
            aria-label="Tutup"
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        {!newlyCreatedBreeder && (
          <div className="grid grid-cols-3 border-b border-neutral-800 bg-neutral-950/60">
            <button
              type="button"
              onClick={() => { setActiveTab('login'); setLoginError(''); }}
              className={`py-3 px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold flex items-center justify-center border-b-2 cursor-pointer transition-colors ${
                activeTab === 'login'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <span className="leading-tight text-center">Masuk Akun Breeder</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('register'); setLoginError(''); }}
              className={`py-3 px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold flex items-center justify-center border-b-2 cursor-pointer transition-colors ${
                activeTab === 'register'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <span className="leading-tight text-center">Daftar Breeder Baru</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('jastip'); setLoginError(''); }}
              className={`py-3 px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold flex items-center justify-center border-b-2 cursor-pointer transition-colors ${
                activeTab === 'jastip'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <span className="leading-tight text-center">Daftar Jastiper Kontes</span>
            </button>
          </div>
        )}

        {/* Success View after Registering: Displays unique code securely */}
        {newlyCreatedBreeder ? (
          <div className="p-6 space-y-4 text-center animate-in fade-in">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center border border-emerald-500/40">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-white">Akun Breeder Berhasil Dibuat!</h3>
              <p className="text-xs text-neutral-400 mt-1">
                Selamat, farm <strong className="text-white">{newlyCreatedBreeder.farmName}</strong> kini resmi terdaftar.
              </p>
            </div>

            <div className="p-4 bg-neutral-950 rounded-xl border border-emerald-500/40 space-y-2 text-left">
              <span className="text-[10px] text-neutral-400 block font-semibold">
                KODE MASUK AKUN ANDA
              </span>
              <div className="flex items-center justify-between gap-3 bg-neutral-900 p-2.5 rounded-lg border border-neutral-800">
                <span className="font-mono text-base font-black text-emerald-400 tracking-wider">
                  {newlyCreatedBreeder.uniqueCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(newlyCreatedBreeder.uniqueCode || '');
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2500);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
              <p className="text-[11px] text-neutral-400 leading-relaxed pt-1">
                🔒 <strong>Penting:</strong> Kode unik ini bersifat rahasia dan <em>tidak akan pernah diperlihatkan kepada pengguna akun lainnya</em>. Gunakan kode ini untuk masuk akun kembali jika Anda berganti perangkat atau keluar.
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setNewlyCreatedBreeder(null);
                  onClose();
                }}
                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-sm transition-all cursor-pointer shadow-md"
              >
                Buka Dashboard Profil Farm
              </button>
            </div>
          </div>
        ) : activeTab === 'login' ? (
          /* TAB 1: MASUK DENGAN KODE UNIK */
          <form onSubmit={handleLoginSubmit} className="p-5 sm:p-6 space-y-4">
            {loginError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1.5 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                <span>Kode Akun Breeder *</span>
              </label>
              <input
                type="text"
                required
                value={inputCode}
                onChange={(e) => {
                  setInputCode(e.target.value);
                  setLoginError('');
                }}
                placeholder="Contoh: GH-XXXXXX"
                className="w-full px-3.5 py-2.5 text-sm font-mono font-bold bg-neutral-950 border border-neutral-800 rounded-xl text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 tracking-wider"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isLoggingIn}
                className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-60"
              >
                <span>{isLoggingIn ? 'Memeriksa...' : 'Lanjut'}</span>
              </button>
            </div>
          </form>
        ) : activeTab === 'register' ? (
          /* TAB 2: DAFTAR BREEDER BARU */
          <form onSubmit={handleRegisterSubmit} className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1 flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Nama Farm *</span>
                </label>
                <input
                  type="text"
                  required
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="Contoh: Space Gecko"
                  className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Nama *</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Rian Prakoso"
                  className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Lokasi (Kota, Provinsi) *</span>
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Contoh: Malang, Jawa Timur"
                  className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Nomor WhatsApp *</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 0812xxxxxx"
                  className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-emerald-400" />
                <span>Spesialisasi Morph & Spesies</span>
              </label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="Contoh: Pure Black Night, Lilly White, AFT Oreo"
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1">
                Latar Belakang
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ceritakan pengalaman breeding, standar pakan, dan jaminan kualitas gecko Anda..."
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            {/* Media Sosial Farm (Instagram, YouTube, TikTok) */}
            <div className="space-y-2 pt-2 border-t border-neutral-800">
              <span className="text-xs font-semibold text-neutral-300 block">
                Akun Media Sosial Farm
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-neutral-400 block mb-1 flex items-center gap-1.5">
                    <Instagram className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                    <span>Instagram</span>
                  </label>
                  <input
                    type="text"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="Contoh: @spacegecko"
                    className="w-full px-2.5 py-1.5 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-neutral-400 block mb-1 flex items-center gap-1.5">
                    <Youtube className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span>YouTube</span>
                  </label>
                  <input
                    type="text"
                    value={youtube}
                    onChange={(e) => setYoutube(e.target.value)}
                    placeholder="Contoh: @SpaceGeckoReptile"
                    className="w-full px-2.5 py-1.5 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-neutral-400 block mb-1 flex items-center gap-1.5">
                    <TikTokIcon className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span>TikTok</span>
                  </label>
                  <input
                    type="text"
                    value={tiktok}
                    onChange={(e) => setTiktok(e.target.value)}
                    placeholder="Contoh: @spacegecko.official"
                    className="w-full px-2.5 py-1.5 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <span>Simpan</span>
              </button>
            </div>
          </form>
        ) : (
          /* TAB 3: DAFTAR JASTIPER KONTES */
          <form onSubmit={handleJastipApplySubmit} className="p-5 sm:p-6 space-y-3.5 text-xs max-h-[75vh] overflow-y-auto">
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white font-mono"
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white placeholder-neutral-500"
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white placeholder-neutral-500"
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
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-white placeholder-neutral-500"
                />
              </div>
            </div>

            <input
              type="text"
              value={applyBankInfo}
              onChange={(e) => setApplyBankInfo(e.target.value)}
              placeholder="Nomer Rekening a.n. Nama Rekening (nama bank)"
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white"
            />

            <textarea
              rows={2}
              value={applyBio}
              onChange={(e) => setApplyBio(e.target.value)}
              placeholder="Bio singkat layanan Anda"
              className="w-full p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white resize-none"
            />

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmittingApply}
                className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmittingApply ? 'Mengirim...' : 'Simpan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
