import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'geckohub_pwa_install_dismissed_until';
const DISMISS_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function isIosSafariBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos = /iphone|ipad|ipod/i.test(ua);
  const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua);
  return isIos && isSafari;
}

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    if (isRunningStandalone()) return;

    try {
      const dismissedUntil = Number(localStorage.getItem(DISMISS_STORAGE_KEY) || 0);
      if (dismissedUntil > Date.now()) return;
    } catch {}

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowIosGuide(false);
      setIsVisible(true);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosGuide(false);
      setIsVisible(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    let iosTimer: ReturnType<typeof setTimeout> | null = null;
    if (isIosSafariBrowser()) {
      iosTimer = setTimeout(() => {
        setShowIosGuide(true);
        setIsVisible(true);
      }, 2500);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (iosTimer) clearTimeout(iosTimer);
    };
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now() + DISMISS_DURATION_MS));
    } catch {}
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt || isInstalling) return;
    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsVisible(false);
      } else {
        handleDismiss();
      }
      setDeferredPrompt(null);
    } catch {
      handleDismiss();
    } finally {
      setIsInstalling(false);
    }
  };

  if (!isVisible) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[370px] z-50 animate-in slide-in-from-bottom-4 duration-200"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="bg-neutral-900 border border-emerald-500/40 rounded-2xl shadow-2xl p-3.5 sm:p-4 flex items-start gap-3">
        <img
          src="/assets/icons/icon-192.png"
          alt="GeckoHub.Id"
          className="w-11 h-11 rounded-xl object-cover border border-emerald-500/40 bg-white shrink-0"
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-xs sm:text-sm font-black text-white leading-tight">
                Install Aplikasi GeckoHub.Id
              </h4>
              <p className="text-[11px] text-neutral-400 mt-0.5 leading-snug">
                {showIosGuide
                  ? 'Akses lebih cepat seperti aplikasi di layar utama iPhone Anda.'
                  : 'Pasang di layar utama untuk akses cepat lelang live & notifikasi.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Tutup banner install"
              className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {showIosGuide ? (
            <div className="mt-2.5 px-2.5 py-2 rounded-xl bg-neutral-950 border border-neutral-800 text-[11px] text-neutral-300 flex items-center gap-2">
              <Share className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Tap ikon <strong className="text-white">Share</strong> lalu pilih{' '}
                <strong className="text-emerald-400">Add to Home Screen</strong>.
              </span>
            </div>
          ) : (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                disabled={isInstalling}
                className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isInstalling ? 'Memasang...' : 'Install Sekarang'}</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="py-2 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-750 text-neutral-300 font-semibold text-xs cursor-pointer flex items-center gap-1"
              >
                <Smartphone className="w-3.5 h-3.5 text-neutral-400" />
                <span>Nanti</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
