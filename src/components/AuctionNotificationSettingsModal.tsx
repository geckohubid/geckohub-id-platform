import React, { useEffect, useState } from 'react';
import { X, Bell, BellRing, Clock, Gavel, Check, Smartphone, AlertCircle } from 'lucide-react';
import { AuctionBidFrequency, AuctionWatchPreferences } from '../types/auctionWatch';
import {
  checkCurrentWebPushSubscribed,
  disableWebPushForAuctionWatch,
  enableWebPushForAuctionWatch,
  getBrowserPushPermissionState
} from '../utils/auctionWatchApi';

interface AuctionNotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  preferences: AuctionWatchPreferences;
  userId: string;
  onSave: (nextPreferences: AuctionWatchPreferences) => Promise<void> | void;
}

export const AuctionNotificationSettingsModal: React.FC<AuctionNotificationSettingsModalProps> = ({
  isOpen,
  onClose,
  preferences,
  userId,
  onSave
}) => {
  const [notifyNewBid, setNotifyNewBid] = useState(preferences.notifyNewBid);
  const [notifyLastHour, setNotifyLastHour] = useState(preferences.notifyLastHour);
  const [notifyAuctionEnded, setNotifyAuctionEnded] = useState(preferences.notifyAuctionEnded);
  const [bidFrequency, setBidFrequency] = useState<AuctionBidFrequency>(
    preferences.bidFrequency || 'summary'
  );
  const [isSaving, setIsSaving] = useState(false);

  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushPermission, setPushPermission] = useState(getBrowserPushPermissionState());
  const [isUpdatingPush, setIsUpdatingPush] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setNotifyNewBid(preferences.notifyNewBid);
    setNotifyLastHour(preferences.notifyLastHour);
    setNotifyAuctionEnded(preferences.notifyAuctionEnded);
    setBidFrequency(preferences.bidFrequency || 'summary');
    setPushError(null);
    const perm = getBrowserPushPermissionState();
    setPushPermission(perm);

    void checkCurrentWebPushSubscribed().then(async (alreadySubscribed) => {
      if (!active) return;
      if (alreadySubscribed) {
        setPushSubscribed(true);
        return;
      }
      setPushSubscribed(false);
      // Automatically activate push notification when browser supports it and has not blocked it
      if (perm !== 'unsupported' && perm !== 'denied') {
        setIsUpdatingPush(true);
        try {
          const res = await enableWebPushForAuctionWatch(userId);
          if (!active) return;
          setPushPermission(getBrowserPushPermissionState());
          if (res.success) {
            setPushSubscribed(true);
          }
        } finally {
          if (active) setIsUpdatingPush(false);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [isOpen, preferences, userId]);

  if (!isOpen) return null;

  const handleTogglePush = async () => {
    setPushError(null);
    setIsUpdatingPush(true);
    try {
      if (pushSubscribed) {
        await disableWebPushForAuctionWatch(userId);
        setPushSubscribed(false);
        setPushPermission(getBrowserPushPermissionState());
      } else {
        const res = await enableWebPushForAuctionWatch(userId);
        setPushPermission(getBrowserPushPermissionState());
        if (res.success) {
          setPushSubscribed(true);
        } else {
          setPushError(res.error || 'Gagal mengaktifkan notifikasi push browser.');
        }
      }
    } finally {
      setIsUpdatingPush(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave({
        userId,
        notifyNewBid,
        notifyLastHour,
        notifyAuctionEnded,
        bidFrequency,
        updatedAt: new Date().toISOString()
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between gap-3 bg-neutral-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <BellRing className="w-4.5 h-4.5 text-emerald-400" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white leading-tight">
              Pengaturan Notif Lelang
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Pengaturan Notif Lelang"
            className="w-8 h-8 rounded-lg bg-neutral-800/80 hover:bg-neutral-800 text-neutral-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* A. Jenis Notifikasi */}
          <section className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              A. Jenis Notifikasi
            </h4>
            <div className="rounded-xl border border-neutral-800 bg-neutral-950/60 divide-y divide-neutral-800/80">
              {/* Bid Baru */}
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Gavel className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Bid Baru</div>
                    <p className="text-[11px] text-neutral-400">
                      Kabar ketika terdapat penawaran baru pada lelang yang dipantau
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyNewBid}
                  onClick={() => setNotifyNewBid((v) => !v)}
                  className={`relative inline-flex items-center w-14 h-7 rounded-full transition-colors cursor-pointer shrink-0 px-1 ${
                    notifyNewBid ? 'bg-emerald-500 justify-end' : 'bg-neutral-700 justify-start'
                  }`}
                >
                  <span
                    className={`text-[9px] font-black uppercase px-1 ${
                      notifyNewBid ? 'text-neutral-950 mr-auto' : 'text-neutral-300 ml-auto order-2'
                    }`}
                  >
                    {notifyNewBid ? 'ON' : 'OFF'}
                  </span>
                  <span className="w-5 h-5 rounded-full bg-white shadow shrink-0" />
                </button>
              </div>

              {/* 1 Jam Terakhir */}
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">1 Jam Terakhir</div>
                    <p className="text-[11px] text-neutral-400">
                      Pengingat saat sisa waktu lelang mencapai 1 jam sebelum selesai
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyLastHour}
                  onClick={() => setNotifyLastHour((v) => !v)}
                  className={`relative inline-flex items-center w-14 h-7 rounded-full transition-colors cursor-pointer shrink-0 px-1 ${
                    notifyLastHour ? 'bg-emerald-500 justify-end' : 'bg-neutral-700 justify-start'
                  }`}
                >
                  <span
                    className={`text-[9px] font-black uppercase px-1 ${
                      notifyLastHour
                        ? 'text-neutral-950 mr-auto'
                        : 'text-neutral-300 ml-auto order-2'
                    }`}
                  >
                    {notifyLastHour ? 'ON' : 'OFF'}
                  </span>
                  <span className="w-5 h-5 rounded-full bg-white shadow shrink-0" />
                </button>
              </div>

              {/* Lelang Berakhir */}
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Lelang Berakhir</div>
                    <p className="text-[11px] text-neutral-400">
                      Pemberitahuan otomatis ketika waktu lelang telah selesai
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyAuctionEnded}
                  onClick={() => setNotifyAuctionEnded((v) => !v)}
                  className={`relative inline-flex items-center w-14 h-7 rounded-full transition-colors cursor-pointer shrink-0 px-1 ${
                    notifyAuctionEnded ? 'bg-emerald-500 justify-end' : 'bg-neutral-700 justify-start'
                  }`}
                >
                  <span
                    className={`text-[9px] font-black uppercase px-1 ${
                      notifyAuctionEnded
                        ? 'text-neutral-950 mr-auto'
                        : 'text-neutral-300 ml-auto order-2'
                    }`}
                  >
                    {notifyAuctionEnded ? 'ON' : 'OFF'}
                  </span>
                  <span className="w-5 h-5 rounded-full bg-white shadow shrink-0" />
                </button>
              </div>
            </div>
          </section>

          {/* B. Frekuensi Notifikasi Bid Baru */}
          <section className={`space-y-2.5 ${!notifyNewBid ? 'opacity-60' : ''}`}>
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              B. Frekuensi Notifikasi Bid Baru
            </h4>

            <div className="space-y-2.5">
              {/* 1. Update Langsung */}
              <button
                type="button"
                onClick={() => setBidFrequency('instant')}
                className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                  bidFrequency === 'instant'
                    ? 'bg-emerald-500/10 border-emerald-500 ring-1 ring-emerald-500/40'
                    : 'bg-neutral-950/60 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-sm font-bold text-white">1. Update Langsung</span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      bidFrequency === 'instant'
                        ? 'bg-emerald-500 border-emerald-400 text-neutral-950'
                        : 'border-neutral-600'
                    }`}
                  >
                    {bidFrequency === 'instant' && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </div>
                <ul className="text-xs text-neutral-300 space-y-1 list-disc pl-4">
                  <li>Memberikan notifikasi ketika ada bid baru.</li>
                  <li>Batasi maksimal satu notifikasi setiap 5 menit untuk satu lelang yang sama.</li>
                  <li>Gabungkan bid yang masuk selama periode pembatasan menjadi satu ringkasan.</li>
                </ul>
              </button>

              {/* 2. Ringkasan Berkala (DEFAULT) */}
              <button
                type="button"
                onClick={() => setBidFrequency('summary')}
                className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                  bidFrequency === 'summary'
                    ? 'bg-emerald-500/10 border-emerald-500 ring-1 ring-emerald-500/40'
                    : 'bg-neutral-950/60 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-white">2. Ringkasan Berkala</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Default
                    </span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      bidFrequency === 'summary'
                        ? 'bg-emerald-500 border-emerald-400 text-neutral-950'
                        : 'border-neutral-600'
                    }`}
                  >
                    {bidFrequency === 'summary' && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </div>
                <ul className="text-xs text-neutral-300 space-y-1 list-disc pl-4">
                  <li>Menggabungkan aktivitas bid menjadi satu notifikasi.</li>
                  <li>Maksimal satu notifikasi ringkasan setiap 1 jam per lelang.</li>
                  <li>Menampilkan jumlah bid baru dan harga bid terbaru.</li>
                </ul>
              </button>
            </div>
          </section>

          {/* Push Background Delivery Status */}
          <section className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-2.5">
            <div className="w-full space-y-1.5">
              <div className="flex items-center gap-2 w-full">
                <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="text-xs font-bold text-white w-full">
                  Notifikasi Push Perangkat
                </div>
              </div>
              <p className="text-[11px] text-neutral-400 leading-relaxed text-justify w-full">
                Tetap menerima notifikasi lelang meskipun Anda tidak sedang membuka aplikasi.
              </p>
            </div>
            <button
              type="button"
              disabled={isUpdatingPush || pushPermission === 'unsupported'}
              onClick={handleTogglePush}
              className={`w-full px-3 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                pushSubscribed
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950'
              }`}
            >
              {isUpdatingPush
                ? 'Memproses...'
                : pushSubscribed
                ? 'Push Aktif'
                : 'Aktifkan Push'}
            </button>
            {pushError && (
              <div className="flex items-start gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{pushError}</span>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-neutral-800 bg-neutral-950/60 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 shadow-lg shadow-emerald-500/15"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
};
