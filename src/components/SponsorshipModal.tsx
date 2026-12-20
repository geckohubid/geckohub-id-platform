import React, { useCallback, useEffect, useState } from 'react';
import { Award, ExternalLink, Instagram, X } from 'lucide-react';
import { SponsorFarm, SponsorshipQuotaSummary } from '../types/sponsorship';
import { AppLanguage, getSavedLanguage } from '../utils/autoTranslate';
import {
  getCachedSponsorLogoDataUrl,
  loadSponsorshipsBackup,
  restoreMissingSponsorshipsToServer,
  syncSponsorshipBackupFromServer
} from '../utils/sponsorshipBackup';

interface SponsorshipModalProps {
  isOpen: boolean;
  onClose: () => void;
  appLanguage?: AppLanguage;
}

function isSafeInstagramUrl(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'instagram.com' || parsed.hostname === 'www.instagram.com')
    );
  } catch {
    return false;
  }
}

export const SponsorshipModal: React.FC<SponsorshipModalProps> = ({
  isOpen,
  onClose,
  appLanguage
}) => {
  const lang: AppLanguage = appLanguage ?? getSavedLanguage();
  const isEn = lang === 'en';

  const [sponsors, setSponsors] = useState<SponsorFarm[]>(() =>
    loadSponsorshipsBackup().filter((s) => s.isActive && s.isApproved)
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchSponsorships = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      let res = await fetch('/api/sponsorships', { cache: 'no-store' });
      let data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal memuat daftar sponsor.');
      }

      let serverSponsors: SponsorFarm[] = Array.isArray(data.sponsors) ? data.sponsors : [];
      let serverQuota = data.quota as SponsorshipQuotaSummary | undefined;

      const localActiveBackup = loadSponsorshipsBackup().filter((s) => s.isActive && s.isApproved);
      if (localActiveBackup.length > 0 && serverSponsors.length < localActiveBackup.length) {
        const restored = await restoreMissingSponsorshipsToServer();
        if (restored.restoredCount > 0) {
          res = await fetch('/api/sponsorships', { cache: 'no-store' });
          data = await res.json();
          if (res.ok && data.success) {
            serverSponsors = Array.isArray(data.sponsors) ? data.sponsors : restored.sponsors;
            serverQuota = data.quota || restored.quota;
          }
        }
      }

      setSponsors(serverSponsors);
      syncSponsorshipBackupFromServer(
        serverSponsors,
        serverQuota
          ? {
              instagramFollowers: serverQuota.instagramFollowers,
              updatedAt: new Date().toISOString()
            }
          : undefined
      );
    } catch (err: any) {
      const cached = loadSponsorshipsBackup().filter((s) => s.isActive && s.isApproved);
      if (cached.length > 0) {
        setSponsors(cached);
      } else {
        setErrorMsg(
          err?.message ||
            (isEn ? 'Failed to load sponsors.' : 'Gagal memuat daftar sponsor.')
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [isEn]);

  useEffect(() => {
    if (isOpen) {
      void fetchSponsorships();
    }
  }, [isOpen, fetchSponsorships]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-black text-white tracking-tight truncate">
                {isEn ? 'SPONSORSHIP PARTNERS' : 'Mitra Sponsorship'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close Sponsorship Partners' : 'Tutup Mitra Sponsorship'}
              className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-7 overflow-y-auto space-y-6 modal-scroll overscroll-contain">
          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Sponsor Farm Grid */}
          {isLoading && sponsors.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-neutral-950 border border-neutral-800 p-4 animate-pulse space-y-3"
                >
                  <div className="w-full aspect-square rounded-xl bg-neutral-800" />
                  <div className="h-3.5 bg-neutral-800 rounded w-3/4 mx-auto" />
                  <div className="h-3 bg-neutral-800 rounded w-1/2 mx-auto" />
                </div>
              ))}
            </div>
          ) : sponsors.length === 0 ? (
            <div className="py-12 px-4 rounded-2xl bg-neutral-950/70 border border-neutral-800 text-center space-y-2">
              <Award className="w-9 h-9 text-neutral-600 mx-auto" />
              <p className="text-sm font-bold text-neutral-300">
                {isEn
                  ? 'No sponsors displayed yet'
                  : 'Belum ada sponsor yang ditampilkan'}
              </p>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                {isEn
                  ? 'Official sponsors approved by Admin will appear here.'
                  : 'Daftar sponsor resmi yang telah disetujui Admin akan tampil di sini.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4">
              {sponsors.map((sponsor) => {
                const safeIgUrl = isSafeInstagramUrl(sponsor.instagramUrl)
                  ? sponsor.instagramUrl
                  : undefined;

                return (
                  <div
                    key={sponsor.id}
                    className="group rounded-2xl bg-neutral-950 border border-neutral-800 hover:border-emerald-500/50 p-3.5 sm:p-4 flex flex-col items-center text-center transition-all shadow-sm hover:shadow-emerald-950/30"
                  >
                    {/* Logo Farm di Bagian Atas */}
                    {safeIgUrl ? (
                      <a
                        href={safeIgUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`${sponsor.farmName} Instagram`}
                        className="w-full aspect-square rounded-xl bg-neutral-900 border border-neutral-800 group-hover:border-emerald-500/40 overflow-hidden flex items-center justify-center p-2 transition-colors cursor-pointer"
                      >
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
                            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                          />
                        ) : (
                          <Award className="w-10 h-10 text-emerald-500/50" />
                        )}
                      </a>
                    ) : (
                      <div className="w-full aspect-square rounded-xl bg-neutral-900 border border-neutral-800 overflow-hidden flex items-center justify-center p-2">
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
                          <Award className="w-10 h-10 text-emerald-500/50" />
                        )}
                      </div>
                    )}

                    {/* Nama Farm Tepat di Bawah Logo */}
                    <div className="mt-3 min-h-[2.15rem] sm:min-h-[2.5rem] w-full flex items-center justify-center">
                      <h4 className="text-xs sm:text-sm font-black text-white leading-snug line-clamp-2">
                        {sponsor.farmName}
                      </h4>
                    </div>

                    {/* Username / Tautan Instagram (Opsional) */}
                    {safeIgUrl && sponsor.instagramUsername && (
                      <a
                        href={safeIgUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-400 hover:text-emerald-400 transition-colors max-w-full"
                      >
                        <Instagram className="w-3 h-3 shrink-0 text-pink-400" />
                        <span className="truncate">@{sponsor.instagramUsername}</span>
                        <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-70" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Modal */}
        <div className="p-3.5 sm:p-4 bg-neutral-950 border-t border-neutral-800 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            {isEn ? 'Close' : 'Tutup'}
          </button>
        </div>
      </div>
    </div>
  );
};
