import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import { GeckoItem, CartItem, GeckoSpecies, SellerInfo, BuyerReview, ProductStatusCode, ProductStatusRecord, isGeckoSold } from './types/gecko';
import { UserAccount } from './types/user';
import { INITIAL_GECKOS } from './data/initialGeckos';
import { INITIAL_USERS } from './data/initialUsers';
import { INITIAL_REVIEWS } from './data/initialReviews';
import { Navbar, AppNotification } from './components/Navbar';
import { LiveAuctionCard } from './components/LiveAuctionCard';
import { GeckoCard } from './components/GeckoCard';
import { AdBannerCarousel } from './components/AdBannerCarousel';
import { ForumNotification } from './types/forum';
import { StaffSession } from './types/staff';
import { AuctionWatchPreferences } from './types/auctionWatch';
import {
  ackAuctionWatchNotifications,
  fetchAuctionWatchNotifications,
  fetchAuctionWatchPreferences,
  fetchWatchedAuctionIds,
  getDefaultAuctionWatchPreferences,
  getWatchUserId,
  loadCachedPreferences,
  loadCachedWatchedIds,
  markAuctionWatchNotificationsRead,
  reportAuctionBidEvent,
  saveAuctionWatchPreferences,
  saveCachedWatchedIds,
  syncAuctionSnapshotsToServer,
  toggleWatchAuctionOnServer
} from './utils/auctionWatchApi';
import {
  getAllRekberTransactions,
  RekberTransaction,
  replaceAllRekberTransactionsFromServer
} from './utils/rekberStorage';
import {
  computeSellerDealsCountByUserId,
  resolveUserId
} from './utils/transactionMonitoring';
import { formatIndonesianJoinDate } from './utils/formatJoinDate';
import {
  applyAppLanguage,
  AppLanguage,
  getSavedLanguage
} from './utils/autoTranslate';
import { restoreMissingCommitteeAccountsToServer } from './utils/committeeBackup';
import { restoreMissingJudgeAccountsToServer } from './utils/judgeBackup';
import { restoreMissingJastipDataToServer } from './utils/jastipBackup';
import {
  restoreMissingSponsorshipsToServer,
  syncSponsorshipBackupFromServer
} from './utils/sponsorshipBackup';
import { restoreCachedForumEventsToServer } from './utils/forumEventBackup';
import { syncCurrentBreederPaymentBackup } from './utils/sellerPaymentApi';
import {
  applyProductStatusesToGeckos,
  fetchMarketplaceProductStatuses,
  loadLocalProductStatusBackup,
  restoreProductStatusBackup,
  updateProductSoldStatus
} from './utils/productStatusApi';
import {
  persistGeckosSafely,
  loadGeckosFromIdb,
  safeLocalStorageSetItem
} from './utils/safeStorage';
import {
  getServerNowMs,
  syncServerTime,
  useServerNow
} from './utils/serverTime';
import {
  AuctionSubFilter,
  deduplicateGeckosById,
  deriveAuctionFinalStatus,
  getValidWinnerHandle,
  isAuctionListingEnded,
  ONE_HOUR_MS,
  partitionAndSortAuctions
} from './utils/auctionUtils';
import { 
  Clock,
  Dna, 
  CheckCircle,
  Gavel,
  Globe,
  History,
  Moon,
  PlusCircle,
  Radio,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sun,
  Truck,
  X,
  Zap
} from 'lucide-react';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const delays = [250, 600, 1200];
    let lastError: unknown;
    for (let i = 0; i <= delays.length; i++) {
      try {
        const mod = await importer();
        try {
          sessionStorage.removeItem('geckohub_chunk_reload_once');
        } catch {
          // ignore
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (i < delays.length) {
          await new Promise((resolve) => setTimeout(resolve, delays[i]));
        }
      }
    }
    try {
      const reloadKey = 'geckohub_chunk_reload_once';
      if (!sessionStorage.getItem(reloadKey)) {
        sessionStorage.setItem(reloadKey, '1');
        window.location.reload();
        return new Promise<never>(() => {});
      }
    } catch {
      // ignore
    }
    throw lastError;
  });
}

class ModalErrorBoundary extends React.Component<
  { children: React.ReactNode; onReset?: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onReset?: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    const msg = error?.message || '';
    const isStaleBundleMismatch =
      msg.includes('useState') ||
      msg.includes('useEffect') ||
      msg.includes('useRef') ||
      msg.includes('Invalid hook call') ||
      msg.includes('dynamically imported module') ||
      msg.includes('Failed to fetch');
    if (isStaleBundleMismatch) {
      try {
        const reloadKey = 'geckohub_chunk_reload_once';
        if (!sessionStorage.getItem(reloadKey)) {
          sessionStorage.setItem(reloadKey, '1');
          window.location.reload();
        }
      } catch {
        // ignore
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-neutral-900 border border-neutral-800 p-5 text-center space-y-3 shadow-2xl">
            <p className="text-sm font-bold text-white">Gagal memuat jendela</p>
            <p className="text-xs text-neutral-400">
              Koneksi sempat terputus atau modul perlu dimuat ulang.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false });
                  this.props.onReset?.();
                }}
                className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-200 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer"
              >
                Muat Ulang
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const GeckoDetailModal = lazyWithRetry(() => import('./components/GeckoDetailModal').then(m => ({ default: m.GeckoDetailModal })));
const MorphCalculatorModal = lazyWithRetry(() => import('./components/MorphCalculatorModal').then(m => ({ default: m.MorphCalculatorModal })));
const CreateListingModal = lazyWithRetry(() => import('./components/CreateListingModal').then(m => ({ default: m.CreateListingModal })));
const CartAndCheckoutModal = lazyWithRetry(() => import('./components/CartAndCheckoutModal').then(m => ({ default: m.CartAndCheckoutModal })));
const DOAGuaranteeModal = lazyWithRetry(() => import('./components/DOAGuaranteeModal').then(m => ({ default: m.DOAGuaranteeModal })));
const BreederProfileModal = lazyWithRetry(() => import('./components/BreederProfileModal').then(m => ({ default: m.BreederProfileModal })));
const RegisterBreederModal = lazyWithRetry(() => import('./components/RegisterBreederModal').then(m => ({ default: m.RegisterBreederModal })));
const PolicyModal = lazyWithRetry(() => import('./components/PolicyModal').then(m => ({ default: m.PolicyModal })));
const AdminPanelModal = lazyWithRetry(() => import('./components/AdminPanelModal').then(m => ({ default: m.AdminPanelModal })));
const AboutUsModal = lazyWithRetry(() => import('./components/AboutUsModal').then(m => ({ default: m.AboutUsModal })));
const SponsorshipModal = lazyWithRetry(() => import('./components/SponsorshipModal').then(m => ({ default: m.SponsorshipModal })));
const DiscussionForumModal = lazyWithRetry(() => import('./components/DiscussionForumModal').then(m => ({ default: m.DiscussionForumModal })));
const TicketVerificationModal = lazyWithRetry(() => import('./components/TicketVerificationModal').then(m => ({ default: m.TicketVerificationModal })));
const CertificateVerificationModal = lazyWithRetry(() => import('./components/CertificateVerificationModal').then(m => ({ default: m.CertificateVerificationModal })));
const BlacklistAppealModal = lazyWithRetry(() => import('./components/BlacklistAppealModal').then(m => ({ default: m.BlacklistAppealModal })));
const BiteshipShippingModal = lazyWithRetry(() => import('./components/BiteshipShippingModal').then(m => ({ default: m.BiteshipShippingModal })));
const TermsModal = lazyWithRetry(() => import('./components/TermsModal').then(m => ({ default: m.TermsModal })));
const HelpCenterModal = lazyWithRetry(() => import('./components/HelpCenterModal').then(m => ({ default: m.HelpCenterModal })));
const FaqModal = lazyWithRetry(() => import('./components/FaqModal').then(m => ({ default: m.FaqModal })));
const ContactUsModal = lazyWithRetry(() => import('./components/ContactUsModal').then(m => ({ default: m.ContactUsModal })));
const LiveVideoModal = lazyWithRetry(() => import('./components/LiveVideoModal').then(m => ({ default: m.LiveVideoModal })));
const AuctionNotificationSettingsModal = lazyWithRetry(() => import('./components/AuctionNotificationSettingsModal').then(m => ({ default: m.AuctionNotificationSettingsModal })));

const isTargetDeletedGecko = (name: string) => {
  const n = name.toLowerCase().replace(/\s+/g, ' ').trim();
  if (n === 'tangerine' || n === 'tangerine tornado' || n === 'diablo blanco' || n === 'sunglow tremper') return true;
  if (n.includes('sunglow ct quality contest')) return true;
  if (n.includes('whiteout zero het oreo')) return true;
  if (n.includes('tangerine tornado carrot tail')) return true;
  if (n.includes('white knight (super snow')) return true;
  if (n.includes('tremper albino super giant')) return true;
  if (n.includes('msbn het tremper')) return true;
  if (n === 'bn') return true;
  if (n === 'black night tangerine') return true;
  if (n.includes('panda pied')) return true;
  return false;
};

export default function App() {
  // App state with local persistence
  const [geckos, setGeckos] = useState<GeckoItem[]>(() => {
    try {
      const saved = localStorage.getItem('geckohub_items_v1');
      if (saved) {
        const parsed: GeckoItem[] = JSON.parse(saved);
        // Hapus listing yang diminta untuk dihapus & deduplikasi by id
        const filtered = deduplicateGeckosById(parsed)
          .filter(g => !isTargetDeletedGecko(g.name))
          .map(g => {
            if (g.auctionDetails?.buyItNow && g.auctionDetails.currentBid > g.auctionDetails.buyItNow) {
              return {
                ...g,
                price: g.auctionDetails.buyItNow,
                auctionDetails: {
                  ...g.auctionDetails,
                  currentBid: g.auctionDetails.buyItNow,
                  status: 'ended' as const
                }
              };
            }
            return g;
          });
        persistGeckosSafely(filtered);
        return filtered;
      }
    } catch {
      // fallback
    }
    return deduplicateGeckosById(INITIAL_GECKOS.filter(g => !isTargetDeletedGecko(g.name)));
  });

  // Hydrate full gecko listings & uploaded photos from IndexedDB if localStorage was compacted
  useEffect(() => {
    let active = true;
    loadGeckosFromIdb().then((idbItems) => {
      if (!active || !idbItems || idbItems.length === 0) return;
      const filteredIdb = idbItems.filter(g => !isTargetDeletedGecko(g.name));
      setGeckos((prev) => {
        const byId = new Map(filteredIdb.map((g) => [g.id, g]));
        let changed = false;
        const merged = prev.map((g) => {
          const idbMatch = byId.get(g.id);
          if (!idbMatch) return g;
          const nextImage = (!g.image && idbMatch.image) ? idbMatch.image : g.image;
          const nextSecondary =
            (!g.secondaryImages || g.secondaryImages.length === 0) &&
            idbMatch.secondaryImages &&
            idbMatch.secondaryImages.length > 0
              ? idbMatch.secondaryImages
              : g.secondaryImages;
          if (nextImage !== g.image || nextSecondary !== g.secondaryImages) {
            changed = true;
            return { ...g, image: nextImage, secondaryImages: nextSecondary };
          }
          return g;
        });
        return changed ? merged : prev;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('geckohub_cart_v1');
      if (saved) {
        const parsed: CartItem[] = JSON.parse(saved);
        return parsed.filter(c => !isTargetDeletedGecko(c.gecko?.name || ''));
      }
    } catch {
      // fallback
    }
    return [];
  });

  // UI state (Light Mode Clean Emerald UI as default standard theme)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('geckohub_theme_v2');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // fallback
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('theme-white', theme === 'light');
    root.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme(prev => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('geckohub_theme_v2', next);
        localStorage.setItem('geckohub_theme', next);
      } catch {
        // fallback
      }
      return next;
    });
  }, []);

  const [appLanguage, setAppLanguage] = useState<AppLanguage>(() => getSavedLanguage());

  useEffect(() => {
    applyAppLanguage(appLanguage);
  }, [appLanguage]);

  const handleToggleLanguage = useCallback(() => {
    setAppLanguage((prev) => (prev === 'id' ? 'en' : 'id'));
  }, []);

  const [activeTab, setActiveTab] = useState<'all' | 'auction' | 'marketplace'>('all');
  const [auctionSubTab, setAuctionSubTab] = useState<AuctionSubFilter>('newest');
  const [selectedSpecies, setSelectedSpecies] = useState<'all' | GeckoSpecies>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Root App only ticks every 15s to auto-close ended auctions without re-rendering the entire page every 1s
  const serverNowMs = useServerNow(15000, true);
  const [rekberTransactions, setRekberTransactions] = useState<RekberTransaction[]>(() => getAllRekberTransactions());
  
  // Modals
  const [selectedGecko, setSelectedGecko] = useState<GeckoItem | null>(null);
  const [selectedBreeder, setSelectedBreeder] = useState<SellerInfo | null>(null);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [isDOAOpen, setIsDOAOpen] = useState(false);
  const [isCreateListingOpen, setIsCreateListingOpen] = useState(false);
  const [isRegisterBreederOpen, setIsRegisterBreederOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [activePolicyModal, setActivePolicyModal] = useState<'privacy' | 'prohibited' | null>(null);
  const [isAboutUsOpen, setIsAboutUsOpen] = useState(false);
  const [isSponsorshipOpen, setIsSponsorshipOpen] = useState(false);
  const [isTermsOpen, setIsTermsOpen] = useState(false);
  const [isHelpCenterOpen, setIsHelpCenterOpen] = useState(false);
  const [isFaqOpen, setIsFaqOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isDiscussionForumOpen, setIsDiscussionForumOpen] = useState(false);
  const [isBlacklistAppealOpen, setIsBlacklistAppealOpen] = useState(false);
  const [isShippingCheckOpen, setIsShippingCheckOpen] = useState(false);
  const [isLiveVideoOpen, setIsLiveVideoOpen] = useState(false);
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);
  const [appealDefaultIdentifier, setAppealDefaultIdentifier] = useState('');
  const [deepLinkBarcode, setDeepLinkBarcode] = useState<string | null>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('cert')) return null;
      if (sp.get('ticket') || sp.get('account') || sp.get('reg')) {
        return window.location.href;
      }
    } catch {}
    return null;
  });
  const [deepLinkCertificate, setDeepLinkCertificate] = useState<{ certCode: string; sig?: string } | null>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const cert = sp.get('cert');
      if (cert && cert.trim()) {
        return {
          certCode: cert.trim(),
          sig: sp.get('sig')?.trim() || undefined
        };
      }
    } catch {}
    return null;
  });

  // Hero Ad Carousel isolated in <AdBannerCarousel /> to prevent full-grid re-renders

  // User Accounts State (persisted for Admin Panel monitoring & blacklist)
  const [users, setUsers] = useState<UserAccount[]>(() => {
    try {
      const saved = localStorage.getItem('geckohub_users_v2');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return INITIAL_USERS;
  });

  // Helper: Restore persisted breeder media (avatar & cover background) from localStorage
  const restoreSavedBreederMedia = (b: SellerInfo): SellerInfo => {
    try {
      let avatar = b.avatar;
      let coverImage = b.coverImage;
      let bio = b.bio;
      let farmName = b.farmName;
      let name = b.name;
      let location = b.location;

      const keys = [
        b.uniqueCode ? 'geckohub_profile_media_' + b.uniqueCode : null,
        b.farmName ? 'geckohub_profile_media_' + b.farmName : null,
        b.farmName ? 'geckohub_profile_media_' + b.farmName.toLowerCase() : null,
      ].filter(Boolean) as string[];

      for (const k of keys) {
        const item = localStorage.getItem(k);
        if (item) {
          const parsed = JSON.parse(item);
          if (parsed.avatar) avatar = parsed.avatar;
          if (parsed.coverImage) coverImage = parsed.coverImage;
          if (parsed.bio) bio = parsed.bio;
          if (parsed.farmName) farmName = parsed.farmName;
          if (parsed.name) name = parsed.name;
          if (parsed.location) location = parsed.location;
        }
      }

      const masterStr = localStorage.getItem('geckohub_master_photos');
      if (masterStr) {
        const master = JSON.parse(masterStr);
        const match = master[(b.farmName || '').toLowerCase()] || (b.uniqueCode ? master[b.uniqueCode.toUpperCase()] : null);
        if (match) {
          if (match.avatar) avatar = match.avatar;
          if (match.coverImage) coverImage = match.coverImage;
          if (match.bio) bio = match.bio;
          if (match.farmName) farmName = match.farmName;
          if (match.name) name = match.name;
          if (match.location) location = match.location;
        }
      }

      return {
        ...b,
        avatar,
        coverImage,
        bio,
        farmName,
        name,
        location,
      };
    } catch (e) {
      console.error(e);
    }
    return b;
  };

  // Registered Breeder profile — restored securely from server-verified HttpOnly session cookie
  // (Never auto-login to a hardcoded default account or store uniqueCode in localStorage)
  const [currentBreeder, setCurrentBreeder] = useState<SellerInfo | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(true);

  const HIDDEN_NOTIFICATION_TITLES = new Set([
    'pesan resmi admin komunitas',
    'pesanan resmi admin komunitas',
    'jastip kontes berhasil terdaftar',
    'pesanan jastip kontes baru',
    'pesanan jastip ditolak'
  ]);

  const isHiddenNotificationTitle = (title?: string) =>
    HIDDEN_NOTIFICATION_TITLES.has(String(title || '').trim().toLowerCase());

  // Dynamic In-App Notifications (Persisted)
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      const saved = localStorage.getItem('geckohub_notifications_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((n: AppNotification) => !isHiddenNotificationTitle(n?.title));
        }
      }
    } catch {
      // fallback
    }
    return [
      {
        id: 'notif-1',
        title: 'Lelang Live Menjelang Berakhir',
        desc: 'MSBN het Tremper (Bid Rp 380.000). Penawaran di menit akhir dilindungi sistem Anti-Sniper 2 menit.',
        time: 'Baru saja',
        badge: 'Lelang',
        isRead: false
      },
      {
        id: 'notif-2',
        title: 'Garansi D.O.A & SafePay',
        desc: 'Transaksi Anda terjamin 100% aman dengan proteksi Rekber SafePay resmi dan pengiriman Kalog / TIKI ONS.',
        time: '15 mnt lalu',
        badge: 'Keamanan',
        isRead: true
      }
    ];
  });

  // Sync notifications to localStorage
  useEffect(() => {
    safeLocalStorageSetItem('geckohub_notifications_v2', JSON.stringify(notifications));
  }, [notifications]);

  // Helper to add new real-time notification
  const addNotification = (title: string, desc: string, badge: string = 'Bid Lelang') => {
    if (isHiddenNotificationTitle(title)) return;
    const newNotif: AppNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title,
      desc,
      time: 'Baru saja',
      badge,
      isRead: false
    };
    setNotifications(prev => [newNotif, ...prev]);
  };

  const watchUserId = useMemo(
    () => getWatchUserId(currentBreeder, users),
    [currentBreeder, users]
  );
  const [watchedGeckoIds, setWatchedGeckoIds] = useState<string[]>(() =>
    loadCachedWatchedIds(getWatchUserId(currentBreeder, users))
  );
  const [watchPreferences, setWatchPreferences] = useState<AuctionWatchPreferences>(() =>
    loadCachedPreferences(getWatchUserId(currentBreeder, users))
  );
  const [isWatchToggling, setIsWatchToggling] = useState(false);
  const [isWatchSettingsOpen, setIsWatchSettingsOpen] = useState(false);
  const shownAuctionNotifIdsRef = useRef<Set<string>>(new Set());

  const handleMarkNotificationsRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    fetch('/api/forum/notifications/read', { method: 'POST' }).catch(() => {});
    void markAuctionWatchNotificationsRead(watchUserId);
  }, [watchUserId]);

  const fetchForumNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/forum/notifications');
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.notifications)) return;
      const forumNotifs: ForumNotification[] = data.notifications;
      if (forumNotifs.length === 0) return;

      setNotifications(prev => {
        const existingIds = new Set(prev.map(n => n.id));
        const incoming: AppNotification[] = forumNotifs
          .filter(fn => !existingIds.has(fn.id) && !isHiddenNotificationTitle(fn.title))
          .map(fn => ({
            id: fn.id,
            title: fn.title,
            desc: fn.desc,
            time: new Date(fn.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
            badge:
              fn.notifType === 'event_reminder'
                ? 'Pengingat'
                : fn.category === 'pengumuman'
                ? 'Pengumuman'
                : fn.category === 'event'
                ? 'Event'
                : 'Forum',
            isRead: fn.isRead
          }));
        if (incoming.length === 0) return prev;
        return [...incoming, ...prev].slice(0, 40);
      });
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchForumNotifications();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchForumNotifications();
    }, 30000);
    return () => clearInterval(timer);
  }, [fetchForumNotifications]);

  // Reviews state (persisted per farm)
  const [reviews, setReviews] = useState<BuyerReview[]>(() => {
    try {
      const saved = localStorage.getItem('geckohub_reviews_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return INITIAL_REVIEWS;
  });

  // Notification Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Load auction watches & notification preferences per user
  useEffect(() => {
    let active = true;
    setWatchedGeckoIds(loadCachedWatchedIds(watchUserId));
    setWatchPreferences(loadCachedPreferences(watchUserId));

    void fetchWatchedAuctionIds(watchUserId).then((ids) => {
      if (active) setWatchedGeckoIds(ids);
    });
    void fetchAuctionWatchPreferences(watchUserId).then(({ preferences }) => {
      if (active) setWatchPreferences(preferences || getDefaultAuctionWatchPreferences(watchUserId));
    });

    return () => {
      active = false;
    };
  }, [watchUserId]);

  // Sync auction snapshots to backend so backend background ticker tracks 1h & end reminders offline
  useEffect(() => {
    const timer = setTimeout(() => {
      void syncAuctionSnapshotsToServer(geckos, getServerNowMs());
    }, 500);
    return () => clearTimeout(timer);
  }, [geckos]);

  // Poll backend auction watch notifications & send delivery acknowledgment upon receipt
  const pollAuctionWatchNotifications = useCallback(async () => {
    const serverNotifs = await fetchAuctionWatchNotifications(watchUserId);
    if (!serverNotifs || serverNotifs.length === 0) return;

    const unackedIds = serverNotifs
      .filter((n) => n.deliveryStatus !== 'confirmed_push' && n.deliveryStatus !== 'confirmed_in_app')
      .map((n) => n.id);

    if (unackedIds.length > 0) {
      await ackAuctionWatchNotifications(watchUserId, unackedIds);
    }

    setNotifications((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const incoming: AppNotification[] = serverNotifs
        .filter((sn) => !existingIds.has(sn.id))
        .map((sn) => ({
          id: sn.id,
          title: sn.title,
          desc: sn.body,
          time:
            new Date(sn.createdAt).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit'
            }) + ' WIB',
          badge:
            sn.eventType === 'last_hour'
              ? '1 Jam Terakhir'
              : sn.eventType === 'auction_ended'
              ? 'Lelang Selesai'
              : sn.eventType === 'bid_summary'
              ? 'Ringkasan Bid'
              : 'Pantau Lelang',
          isRead: sn.isRead
        }));

      if (incoming.length === 0) return prev;
      return [...incoming, ...prev].slice(0, 50);
    });

    const nowMs = Date.now();
    for (const sn of serverNotifs) {
      if (shownAuctionNotifIdsRef.current.has(sn.id)) continue;
      shownAuctionNotifIdsRef.current.add(sn.id);
      const createdMs = new Date(sn.createdAt).getTime();
      if (!sn.isRead && Number.isFinite(createdMs) && nowMs - createdMs <= 90_000) {
        showToast(`🔔 ${sn.title} — ${sn.body}`);
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted' &&
          sn.deliveryStatus !== 'confirmed_push'
        ) {
          try {
            new Notification(sn.title, {
              body: sn.body,
              tag: `geckohub-aw-inapp-${sn.id}`
            });
          } catch {}
        }
      }
    }
  }, [showToast, watchUserId]);

  useEffect(() => {
    void pollAuctionWatchNotifications();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void pollAuctionWatchNotifications();
    }, 25000);
    return () => clearInterval(timer);
  }, [pollAuctionWatchNotifications]);

  const handleToggleWatchAuction = useCallback(
    async (gecko: GeckoItem) => {
      if (isWatchToggling) return;
      if (isAuctionListingEnded(gecko, getServerNowMs())) {
        setWatchedGeckoIds((prev) => {
          const next = prev.filter((id) => id !== gecko.id);
          saveCachedWatchedIds(watchUserId, next);
          return next;
        });
        return;
      }
      const currentlyWatched = watchedGeckoIds.includes(gecko.id);
      const nextDesired = !currentlyWatched;

      // Optimistic update
      const optimistic = nextDesired
        ? Array.from(new Set([...watchedGeckoIds, gecko.id]))
        : watchedGeckoIds.filter((id) => id !== gecko.id);
      setWatchedGeckoIds(optimistic);
      saveCachedWatchedIds(watchUserId, optimistic);
      setIsWatchToggling(true);

      try {
        const result = await toggleWatchAuctionOnServer({
          userId: watchUserId,
          gecko,
          isActive: nextDesired,
          nowMs: getServerNowMs()
        });
        const finalList = result.isWatched
          ? Array.from(new Set([...watchedGeckoIds, gecko.id]))
          : watchedGeckoIds.filter((id) => id !== gecko.id);
        setWatchedGeckoIds(finalList);
        saveCachedWatchedIds(watchUserId, finalList);
        showToast(
          result.isWatched
            ? `Lelang "${gecko.name}" sedang dipantau. Pengaturan notifikasi dapat disesuaikan kapan saja.`
            : `Pemantauan lelang "${gecko.name}" dinonaktifkan.`
        );
      } finally {
        setIsWatchToggling(false);
      }
    },
    [isWatchToggling, showToast, watchUserId, watchedGeckoIds]
  );

  const handleSaveWatchPreferences = useCallback(
    async (nextPrefs: AuctionWatchPreferences) => {
      const normalized: AuctionWatchPreferences = {
        ...nextPrefs,
        userId: watchUserId
      };
      setWatchPreferences(normalized);
      await saveAuctionWatchPreferences(normalized);
      showToast('Pengaturan notifikasi lelang berhasil disimpan.');
    },
    [showToast, watchUserId]
  );

  const handleStaffAuthenticated = useCallback(async (session: StaffSession) => {
    setStaffSession(session);
    try {
      const headers: Record<string, string> = {};
      if (session.role === 'admin') {
        headers['x-admin-token'] = session.token;
      } else if (session.role === 'panitia') {
        headers['x-committee-token'] = session.token;
      } else if (session.role === 'judge') {
        headers['x-judge-token'] = session.token;
      }
      const res = await fetch('/api/staff/session', { headers });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.authenticated || !data?.role) {
        setStaffSession(null);
        return;
      }
      if (data.role === 'admin') {
        setStaffSession({
          role: 'admin',
          token: session.token,
          actorName: data.actorName || 'Admin Utama'
        });
      } else if (data.role === 'panitia') {
        setStaffSession({
          role: 'panitia',
          token: session.token,
          actorName: data.actorName || session.actorName,
          account: data.account || (session.role === 'panitia' ? session.account : null)
        });
      } else if (data.role === 'judge') {
        setStaffSession({
          role: 'judge',
          token: session.token,
          actorName: data.actorName || session.actorName,
          account: data.account || (session.role === 'judge' ? session.account : null)
        });
      }
    } catch {
      // Retain authenticated session if verification check encounters transient network failure
    }
  }, []);

  const handleStaffLogout = useCallback(() => {
    setStaffSession(null);
    void fetch('/api/staff/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'GeckoHub' }
    }).catch(() => {});
    try {
      sessionStorage.removeItem('geckohub_admin_token');
    } catch {
      // fallback
    }
    showToast('Anda telah keluar dari sesi petugas.');
  }, [showToast]);

  // Restore persistent breeder & staff sessions cleanly on app startup/refresh
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [breederRes, staffRes] = await Promise.all([
          fetch('/api/breeder/session', { credentials: 'include' }).catch(() => null),
          fetch('/api/staff/session', { credentials: 'include' }).catch(() => null)
        ]);

        let restoredFromServerCookie = false;
        if (breederRes && breederRes.ok) {
          const bData = await breederRes.json().catch(() => null);
          if (!cancelled && bData?.success && bData?.authenticated && bData?.breeder) {
            setCurrentBreeder(restoreSavedBreederMedia(bData.breeder));
            restoredFromServerCookie = true;
          }
        }

        // One-time cleanup/migration of legacy localStorage entry so no access code stays in localStorage
        let legacyRaw: string | null = null;
        try {
          legacyRaw = localStorage.getItem('geckohub_current_breeder');
        } catch {}

        if (legacyRaw) {
          try {
            localStorage.removeItem('geckohub_current_breeder');
          } catch {}

          if (!restoredFromServerCookie && !cancelled) {
            try {
              const parsed: SellerInfo = JSON.parse(legacyRaw);
              const legacyCode = String(parsed?.uniqueCode || '').trim().toUpperCase();
              const legacyFarm = String(parsed?.farmName || '').trim().toLowerCase();
              const isAutoSeededDefault =
                legacyCode === 'GH-784291' ||
                legacyFarm === 'omah reptile malang' ||
                legacyFarm === 'tester';
              if (legacyCode && !isAutoSeededDefault) {
                const migrateRes = await fetch('/api/breeder/auth', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ code: legacyCode })
                });
                const migrateData = await migrateRes.json().catch(() => null);
                if (!cancelled && migrateRes.ok && migrateData?.success && migrateData?.breeder) {
                  setCurrentBreeder(restoreSavedBreederMedia(migrateData.breeder));
                }
              }
            } catch {
              // ignore corrupt legacy storage entry
            }
          }
        }

        if (staffRes && staffRes.ok && !cancelled) {
          const sData = await staffRes.json().catch(() => null);
          if (sData?.success && sData?.authenticated && sData?.role && sData?.token) {
            if (sData.role === 'admin') {
              setStaffSession({
                role: 'admin',
                token: sData.token,
                actorName: sData.actorName || 'Admin Utama'
              });
            } else if (sData.role === 'panitia') {
              setStaffSession({
                role: 'panitia',
                token: sData.token,
                actorName: sData.actorName || 'Panitia',
                account: sData.account || null
              });
            } else if (sData.role === 'judge') {
              setStaffSession({
                role: 'judge',
                token: sData.token,
                actorName: sData.actorName || 'Juri',
                account: sData.account || null
              });
            }
          }
        }
      } finally {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync reviews to localStorage
  useEffect(() => {
    safeLocalStorageSetItem('geckohub_reviews_v1', JSON.stringify(reviews));
  }, [reviews]);

  // Add buyer review & dynamically recalculate farm rating so badge tier updates/downgrades automatically
  const handleAddReview = (newReview: BuyerReview) => {
    const updatedReviews = [newReview, ...reviews];
    setReviews(updatedReviews);

    const farmKey = newReview.farmName.toLowerCase();
    const farmRevs = updatedReviews.filter(r => r.farmName.toLowerCase() === farmKey);
    const avgRating = farmRevs.length > 0
      ? Math.round((farmRevs.reduce((s, r) => s + r.rating, 0) / farmRevs.length) * 10) / 10
      : 0;
    const posPercent = farmRevs.length > 0
      ? Math.round((farmRevs.filter(r => r.rating >= 4).length / farmRevs.length) * 100)
      : 0;

    setGeckos(prev => prev.map(g =>
      g.seller.farmName.toLowerCase() === farmKey
        ? { ...g, seller: { ...g.seller, rating: avgRating, positiveReviewPercent: posPercent } }
        : g
    ));
    setUsers(prev => prev.map(u =>
      u.farmName && u.farmName.toLowerCase() === farmKey
        ? { ...u, rating: avgRating }
        : u
    ));
    if (currentBreeder && currentBreeder.farmName.toLowerCase() === farmKey) {
      const updatedBreeder = { ...currentBreeder, rating: avgRating, positiveReviewPercent: posPercent };
      setCurrentBreeder(updatedBreeder);
    }
    if (selectedBreeder && selectedBreeder.farmName.toLowerCase() === farmKey) {
      setSelectedBreeder(prev => prev ? { ...prev, rating: avgRating, positiveReviewPercent: posPercent } : prev);
    }

    showToast(`Ulasan bintang ${newReview.rating} untuk "${newReview.farmName}" berhasil dikirim!`);
  };

  // Delete buyer review & dynamically recalculate farm rating
  const handleDeleteReview = (reviewId: string) => {
    const targetReview = reviews.find(r => r.id === reviewId);
    if (!targetReview) return;

    const updatedReviews = reviews.filter(r => r.id !== reviewId);
    setReviews(updatedReviews);

    const farmKey = targetReview.farmName.toLowerCase();
    const farmRevs = updatedReviews.filter(r => r.farmName.toLowerCase() === farmKey);
    const avgRating = farmRevs.length > 0
      ? Math.round((farmRevs.reduce((s, r) => s + r.rating, 0) / farmRevs.length) * 10) / 10
      : 0;
    const posPercent = farmRevs.length > 0
      ? Math.round((farmRevs.filter(r => r.rating >= 4).length / farmRevs.length) * 100)
      : 0;

    setGeckos(prev => prev.map(g =>
      g.seller.farmName.toLowerCase() === farmKey
        ? { ...g, seller: { ...g.seller, rating: avgRating, positiveReviewPercent: posPercent } }
        : g
    ));
    setUsers(prev => prev.map(u =>
      u.farmName && u.farmName.toLowerCase() === farmKey
        ? { ...u, rating: avgRating }
        : u
    ));
    if (currentBreeder && currentBreeder.farmName.toLowerCase() === farmKey) {
      const updatedBreeder = { ...currentBreeder, rating: avgRating, positiveReviewPercent: posPercent };
      setCurrentBreeder(updatedBreeder);
    }
    if (selectedBreeder && selectedBreeder.farmName.toLowerCase() === farmKey) {
      setSelectedBreeder(prev => prev ? { ...prev, rating: avgRating, positiveReviewPercent: posPercent } : prev);
    }

    showToast('Ulasan berhasil dihapus.');
  };

  // Update breeder profile / Deskripsi Profil & Media
  const handleUpdateBreeder = (updatedSeller: SellerInfo) => {
    // Persist avatar and coverImage into persistent storage safely
    try {
      const storageKey = 'geckohub_profile_media_' + (updatedSeller.uniqueCode || updatedSeller.farmName);
      const existing = JSON.parse(localStorage.getItem(storageKey) || '{}');
      const merged = {
        ...existing,
        avatar: updatedSeller.avatar,
        coverImage: updatedSeller.coverImage,
        bio: updatedSeller.bio,
        farmName: updatedSeller.farmName,
        name: updatedSeller.name,
        location: updatedSeller.location
      };
      safeLocalStorageSetItem(storageKey, JSON.stringify(merged));
    } catch {
      // ignore storage errors
    }

    const prevFarm = currentBreeder?.farmName?.toLowerCase();
    const prevName = currentBreeder?.name?.toLowerCase();
    const prevCode = currentBreeder?.uniqueCode;
    const isEditingCurrent = Boolean(
      currentBreeder && (
        (prevCode && updatedSeller.uniqueCode && prevCode === updatedSeller.uniqueCode) ||
        prevFarm === updatedSeller.farmName.toLowerCase() ||
        prevName === updatedSeller.name.toLowerCase() ||
        (selectedBreeder && (
          selectedBreeder.farmName.toLowerCase() === prevFarm ||
          selectedBreeder.name.toLowerCase() === prevName
        ))
      )
    );

    const prevJoinDate =
      (isEditingCurrent ? currentBreeder?.joinDate : undefined) ||
      selectedBreeder?.joinDate ||
      updatedSeller.joinDate;
    const prevCreatedAt =
      (isEditingCurrent ? currentBreeder?.createdAt : undefined) ||
      selectedBreeder?.createdAt ||
      updatedSeller.createdAt;
    const prevAccountCreatedAt =
      (isEditingCurrent ? currentBreeder?.accountCreatedAt : undefined) ||
      selectedBreeder?.accountCreatedAt ||
      updatedSeller.accountCreatedAt;
    const safeUpdatedSeller: SellerInfo = {
      ...updatedSeller,
      joinDate: prevJoinDate,
      createdAt: prevCreatedAt,
      accountCreatedAt: prevAccountCreatedAt
    };

    if (isEditingCurrent) {
      setCurrentBreeder(safeUpdatedSeller);
    }
    setSelectedBreeder(safeUpdatedSeller);

    // Update matching geckos (match by uniqueCode, current/previous farmName, or name)
    setGeckos(prev => prev.map(g => {
      const sellerFarm = g.seller.farmName.toLowerCase();
      const sellerName = g.seller.name.toLowerCase();
      const matchesUpdated =
        (updatedSeller.uniqueCode && g.seller.uniqueCode === updatedSeller.uniqueCode) ||
        sellerFarm === updatedSeller.farmName.toLowerCase() ||
        sellerName === updatedSeller.name.toLowerCase() ||
        (isEditingCurrent && (
          (prevFarm && sellerFarm === prevFarm) ||
          (prevName && sellerName === prevName)
        ));
      if (matchesUpdated) {
        return {
          ...g,
          seller: { ...g.seller, ...safeUpdatedSeller }
        };
      }
      return g;
    }));

    // Update matching user account in Admin panel
    setUsers(prev => prev.map(u => {
      const matchesUser =
        (updatedSeller.uniqueCode && u.uniqueCode === updatedSeller.uniqueCode) ||
        (u.farmName && u.farmName.toLowerCase() === updatedSeller.farmName.toLowerCase()) ||
        u.name.toLowerCase() === updatedSeller.name.toLowerCase() ||
        (isEditingCurrent && (
          (prevFarm && u.farmName?.toLowerCase() === prevFarm) ||
          (prevName && u.name.toLowerCase() === prevName)
        ));
      if (matchesUser) {
        return {
          ...u,
          name: updatedSeller.name,
          farmName: updatedSeller.farmName,
          phone: updatedSeller.phone,
          location: updatedSeller.location,
          avatar: updatedSeller.avatar || u.avatar,
          notes: updatedSeller.specialty || u.notes
        };
      }
      return u;
    }));

    showToast(`Profil "${updatedSeller.farmName}" berhasil diperbarui!`);
  };

  // Sync to localStorage & IndexedDB safely without QuotaExceededError
  useEffect(() => {
    persistGeckosSafely(geckos);
  }, [geckos]);

  useEffect(() => {
    const compactCart = cart.map((item) => ({
      ...item,
      gecko: {
        ...item.gecko,
        seller: {
          ...item.gecko.seller,
          ...(item.gecko.seller.avatar?.startsWith('data:image/') ? { avatar: undefined } : {}),
          ...(item.gecko.seller.coverImage?.startsWith('data:image/') ? { coverImage: undefined } : {})
        }
      }
    }));
    safeLocalStorageSetItem('geckohub_cart_v1', JSON.stringify(compactCart));
  }, [cart]);

  // Sync users to localStorage (strip oversized inline cover/avatar data URLs if needed)
  useEffect(() => {
    const payload = JSON.stringify(users);
    if (!safeLocalStorageSetItem('geckohub_users_v2', payload)) {
      const compactUsers = users.map((u) => ({
        ...u,
        ...(u.avatar?.startsWith('data:image/') ? { avatar: undefined } : {})
      }));
      safeLocalStorageSetItem('geckohub_users_v2', JSON.stringify(compactUsers));
    }
  }, [users]);

  const usersRef = useRef(users);
  usersRef.current = users;

  // Sinkronisasi otomatis dealsCount penjual & Reputasi Badge berdasarkan transaksi sukses aktual
  const applySellerDealsMap = useCallback((sellerDealsMap: Record<string, number>, currentUsersList?: UserAccount[]) => {
    const resolvedUsersList = currentUsersList || usersRef.current;

    setUsers(prev => {
      const hasChanges = prev.some(u => u.dealsCount !== (sellerDealsMap[u.id] ?? 0));
      if (!hasChanges) return prev;
      return prev.map(u => {
        const nextDeals = sellerDealsMap[u.id] ?? 0;
        return u.dealsCount === nextDeals ? u : { ...u, dealsCount: nextDeals };
      });
    });

    const resolveSellerDeals = (s: SellerInfo): number => {
      const uid = resolveUserId(
        undefined,
        [s.uniqueCode, s.farmName, s.name, s.phone],
        resolvedUsersList
      );
      return uid ? (sellerDealsMap[uid] ?? 0) : 0;
    };

    setGeckos(prev => {
      const hasChanges = prev.some(g => g.seller.dealsCount !== resolveSellerDeals(g.seller));
      if (!hasChanges) return prev;
      return prev.map(g => {
        const nextDeals = resolveSellerDeals(g.seller);
        return g.seller.dealsCount === nextDeals
          ? g
          : { ...g, seller: { ...g.seller, dealsCount: nextDeals } };
      });
    });

    setCurrentBreeder(prev => {
      if (!prev) return prev;
      const nextDeals = resolveSellerDeals(prev);
      if (prev.dealsCount === nextDeals) return prev;
      const updated = { ...prev, dealsCount: nextDeals };
      return updated;
    });

    setSelectedBreeder(prev => {
      if (!prev) return prev;
      const nextDeals = resolveSellerDeals(prev);
      return prev.dealsCount === nextDeals ? prev : { ...prev, dealsCount: nextDeals };
    });
  }, []);

  const handleTransactionsSynced = useCallback(
    (sellerDealsMap: Record<string, number>) => {
      applySellerDealsMap(sellerDealsMap, usersRef.current);
    },
    [applySellerDealsMap]
  );

  // Sinkronisasi waktu server berkala agar countdown & batas 1 jam konsisten di semua perangkat
  useEffect(() => {
    void syncServerTime(true);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void syncServerTime();
    }, 60000);
    const onFocusOrVisible = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void syncServerTime();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  // Bootstrap dengan backend & dengarkan perubahan transaksi real-time
  useEffect(() => {
    const syncLocalDeals = () => {
      const localTxs = getAllRekberTransactions();
      setRekberTransactions(localTxs);
      const map = computeSellerDealsCountByUserId(localTxs, users);
      applySellerDealsMap(map, users);
    };

    // Defer non-critical backup restore calls so initial paint & /api/bootstrap finish first
    const deferredRestoreTimer = setTimeout(() => {
      void restoreMissingCommitteeAccountsToServer();
      void restoreMissingJudgeAccountsToServer();
      void restoreMissingJastipDataToServer();
      void restoreCachedForumEventsToServer();
      void (async () => {
        await restoreMissingSponsorshipsToServer();
        try {
          const spRes = await fetch('/api/sponsorships', { cache: 'no-store' });
          const spData = await spRes.json();
          if (spRes.ok && spData?.success && Array.isArray(spData.sponsors)) {
            syncSponsorshipBackupFromServer(
              spData.sponsors,
              spData.quota
                ? {
                    instagramFollowers: spData.quota.instagramFollowers,
                    updatedAt: new Date().toISOString()
                  }
                : undefined
            );
          }
        } catch {}
      })();
    }, 1500);

    // Hydrate from server once on mount
    (async () => {
      try {
        const localTxs = getAllRekberTransactions();
        const compactUsers = users.map(u =>
          u.avatar && u.avatar.startsWith('data:') ? { ...u, avatar: undefined } : u
        );
        const res = await fetch('/api/bootstrap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ users: compactUsers, transactions: localTxs })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          if (Array.isArray(data.users) && data.users.length > 0) {
            const serverUserMap = new Map<string, UserAccount>(
              (data.users as UserAccount[]).map(su => [su.id, su])
            );
            setUsers(prev => {
              const merged = prev.map(lu => {
                const su = serverUserMap.get(lu.id);
                if (!su) return lu;
                serverUserMap.delete(lu.id);
                return {
                  ...lu,
                  joinDate: su.joinDate || lu.joinDate,
                  createdAt: su.createdAt || lu.createdAt,
                  accountCreatedAt: su.accountCreatedAt || lu.accountCreatedAt,
                  isBlacklisted: su.isBlacklisted,
                  blacklistReason: su.blacklistReason,
                  blacklistedAt: su.blacklistedAt,
                  restrictionStatus: su.restrictionStatus,
                  restrictionUntil: su.restrictionUntil,
                  blacklistUpdatedAt: su.blacklistUpdatedAt,
                  dealsCount: typeof su.dealsCount === 'number' ? su.dealsCount : lu.dealsCount
                };
              });
              const remainingServerUsers = Array.from(serverUserMap.values());
              return remainingServerUsers.length > 0 ? [...merged, ...remainingServerUsers] : merged;
            });
          }
          if (Array.isArray(data.transactions)) {
            replaceAllRekberTransactionsFromServer(data.transactions);
            setRekberTransactions(getAllRekberTransactions());
          }
          if (data.sellerDealsMap) {
            applySellerDealsMap(data.sellerDealsMap, users);
          }
          void syncCurrentBreederPaymentBackup(currentBreederRef.current);
        } else {
          syncLocalDeals();
        }
      } catch {
        syncLocalDeals();
      }
    })();

    // Sync Marketplace product SOLD statuses from server (fallback to local cache)
    (async () => {
      const localStatuses = loadLocalProductStatusBackup().statuses;
      if (Object.keys(localStatuses).length > 0) {
        setGeckos((prev) => applyProductStatusesToGeckos(prev, localStatuses));
      }
      const res = await fetchMarketplaceProductStatuses();
      if (res.success && Object.keys(res.statuses).length > 0) {
        setGeckos((prev) => applyProductStatusesToGeckos(prev, res.statuses));
        setCart((prev) =>
          prev.map((item) => {
            const rec = res.statuses[item.gecko.id];
            if (!rec) return item;
            return {
              ...item,
              gecko: {
                ...item.gecko,
                isSold: rec.status === 'sold',
                productStatus: rec.status,
                soldAt: rec.soldAt,
                statusUpdatedAt: rec.updatedAt
              }
            };
          })
        );
      }
    })();

    const handleTxChanged = () => syncLocalDeals();
    window.addEventListener('rekber_tx_updated', handleTxChanged);
    window.addEventListener('rekber_tx_deleted', handleTxChanged);
    return () => {
      clearTimeout(deferredRestoreTimer);
      window.removeEventListener('rekber_tx_updated', handleTxChanged);
      window.removeEventListener('rekber_tx_deleted', handleTxChanged);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Otomatis tutup & kunci lelang saat countdown menyentuh 00:00:00 berdasarkan waktu server
  useEffect(() => {
    const expiredActive = geckos.filter(
      (g) =>
        g.type === 'auction' &&
        g.auctionDetails &&
        g.auctionDetails.status === 'active' &&
        isAuctionListingEnded(g, serverNowMs)
    );
    if (expiredActive.length === 0) return;

    const expiredIds = new Set(expiredActive.map((g) => g.id));
    setGeckos((prev) =>
      prev.map((g) => {
        if (!expiredIds.has(g.id) || !g.auctionDetails) return g;
        const winnerHandle = getValidWinnerHandle(g);
        return {
          ...g,
          auctionDetails: {
            ...g.auctionDetails,
            status: 'ended',
            winner: winnerHandle || undefined,
            highestBidder: winnerHandle || 'Belum ada'
          }
        };
      })
    );
  }, [geckos, serverNowMs]);

  // Active auctions count (berdasarkan waktu server)
  const activeAuctionsCount = useMemo(() => {
    return partitionAndSortAuctions(geckos, serverNowMs).newestAuctions.length;
  }, [geckos, serverNowMs]);

  const geckosRef = useRef(geckos);
  geckosRef.current = geckos;
  const currentBreederRef = useRef(currentBreeder);
  currentBreederRef.current = currentBreeder;

  useEffect(() => {
    if (!currentBreeder) return;
    void syncCurrentBreederPaymentBackup(currentBreeder);
    void restoreProductStatusBackup({ seller: currentBreeder }).then((res) => {
      if (res.success && res.statuses && Object.keys(res.statuses).length > 0) {
        setGeckos((prev) => applyProductStatusesToGeckos(prev, res.statuses!));
      }
    });
  }, [currentBreeder?.uniqueCode, currentBreeder?.farmName]);

  useEffect(() => {
    if (staffSession?.role !== 'admin' || !staffSession.token) return;
    void restoreProductStatusBackup({ adminToken: staffSession.token }).then((res) => {
      if (res.success && res.statuses && Object.keys(res.statuses).length > 0) {
        setGeckos((prev) => applyProductStatusesToGeckos(prev, res.statuses!));
      }
    });
  }, [staffSession?.role, staffSession?.token]);

  // Check if a user/username is blacklisted
  const isUserBlacklisted = useCallback((identifier: string) => {
    const clean = identifier.trim().toLowerCase().replace(/^@/, '');
    return usersRef.current.find(u => 
      u.isBlacklisted && 
      ((Boolean(u.username) && (u.username || '').toLowerCase() === clean) || 
       u.name.toLowerCase() === clean || 
       u.email.toLowerCase() === clean ||
       (Boolean(u.farmName) && (u.farmName || '').toLowerCase() === clean))
    );
  }, []);

  // Toggle user blacklist status
  const handleToggleBlacklist = useCallback((userId: string, reason?: string) => {
    const target = usersRef.current.find(u => u.id === userId);
    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        const nextState = !u.isBlacklisted;
        const nowStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
        return {
          ...u,
          isBlacklisted: nextState,
          blacklistReason: nextState ? (reason || 'Pelanggaran ketentuan transaksi / lelang.') : undefined,
          blacklistedAt: nextState ? nowStr : undefined,
        };
      }
      return u;
    }));

    if (target) {
      const displayUname = target.username || target.name;
      if (!target.isBlacklisted) {
        showToast(`Akun @${displayUname} berhasil dimasukkan ke daftar BLACKLIST.`);
      } else {
        showToast(`Akun @${displayUname} telah dipulihkan dari blacklist.`);
      }
    }
  }, [showToast]);

  const handleAdminUserUpdated = useCallback((updatedUser: UserAccount, toastText?: string) => {
    setUsers(prev => {
      const exists = prev.some(u => u.id === updatedUser.id);
      if (!exists) return [updatedUser, ...prev];
      return prev.map(u => (u.id === updatedUser.id ? { ...u, ...updatedUser, avatar: u.avatar ?? updatedUser.avatar } : u));
    });
    if (toastText) {
      showToast(toastText);
    }
  }, [showToast]);

  const handleOpenBlacklistAppeal = useCallback((identifier: string) => {
    setAppealDefaultIdentifier(identifier);
    setIsBlacklistAppealOpen(true);
  }, []);

  const handleAddUser = useCallback((newUser: UserAccount) => {
    setUsers(prev => [newUser, ...prev]);
    showToast(`Akun @${newUser.username || newUser.name} berhasil didaftarkan oleh Admin.`);
  }, [showToast]);

  const handleResetUsers = useCallback(() => {
    setUsers(INITIAL_USERS);
    showToast('Daftar pengguna telah direset ke data default sistem.');
  }, [showToast]);

  // Simulate auction urgency (< 1 minute)
  const handleSimulateUrgency = useCallback((geckoId: string) => {
    const now = getServerNowMs();
    setGeckos(prev => prev.map(g => {
      if (g.id === geckoId && g.auctionDetails) {
        return {
          ...g,
          auctionDetails: {
            ...g.auctionDetails,
            endTime: now + 59000 // exactly 59 seconds left (server time)
          }
        };
      }
      return g;
    }));
    showToast('⚡ Simulasi Aktif: Waktu lelang tersisa 59 detik! Perhatikan alert urgensi.');
  }, [showToast]);

  // Cart operations (block SOLD marketplace products)
  const handleAddToCart = useCallback((gecko: GeckoItem) => {
    const latestGecko = geckosRef.current.find((g) => g.id === gecko.id) || gecko;
    if (latestGecko.type === 'marketplace' && isGeckoSold(latestGecko)) {
      showToast(`Produk "${latestGecko.name}" berstatus SOLD dan tidak dapat dibeli atau dimasukkan ke keranjang.`);
      return;
    }
    setCart(prev => {
      const exists = prev.find(item => item.gecko.id === latestGecko.id);
      if (exists) {
        showToast(`"${latestGecko.name}" sudah ada di keranjang.`);
        return prev;
      }
      showToast(`Berhasil menambahkan "${latestGecko.name}" ke keranjang belanja.`);
      return [...prev, { gecko: latestGecko, quantity: 1 }];
    });
  }, [showToast]);

  const handleBuyNow = useCallback((gecko: GeckoItem) => {
    const latestGecko = geckosRef.current.find((g) => g.id === gecko.id) || gecko;
    if (latestGecko.type === 'marketplace' && isGeckoSold(latestGecko)) {
      showToast(`Produk "${latestGecko.name}" berstatus SOLD dan tidak dapat dibeli.`);
      return;
    }
    handleAddToCart(latestGecko);
    setIsCartOpen(true);
  }, [handleAddToCart, showToast]);

  const handleToggleGeckoSoldStatus = useCallback(async (
    gecko: GeckoItem,
    targetStatus: ProductStatusCode,
    note?: string
  ): Promise<{ success: boolean; error?: string }> => {
    const res = await updateProductSoldStatus({
      gecko,
      targetStatus,
      note,
      seller: currentBreederRef.current || gecko.seller
    });
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Gagal memperbarui status produk.' };
    }
    const rec = res.record;
    setGeckos((prev) =>
      prev.map((item) =>
        item.id === gecko.id
          ? {
              ...item,
              isSold: rec.status === 'sold',
              productStatus: rec.status,
              soldAt: rec.soldAt,
              statusUpdatedAt: rec.updatedAt
            }
          : item
      )
    );
    setCart((prev) =>
      prev.map((item) =>
        item.gecko.id === gecko.id
          ? {
              ...item,
              gecko: {
                ...item.gecko,
                isSold: rec.status === 'sold',
                productStatus: rec.status,
                soldAt: rec.soldAt,
                statusUpdatedAt: rec.updatedAt
              }
            }
          : item
      )
    );
    showToast(
      rec.status === 'sold'
        ? `"${gecko.name}" berhasil ditandai Terjual (SOLD).`
        : `"${gecko.name}" berhasil diaktifkan kembali di Marketplace.`
    );
    return { success: true };
  }, [showToast]);

  const handleProductStatusesSynced = useCallback((statuses: Record<string, ProductStatusRecord>) => {
    if (!statuses || Object.keys(statuses).length === 0) return;
    setGeckos((prev) => applyProductStatusesToGeckos(prev, statuses));
  }, []);

  const handleUpdateQuantity = (geckoId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.gecko.id === geckoId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const handleRemoveFromCart = (geckoId: string) => {
    setCart(prev => prev.filter(item => item.gecko.id !== geckoId));
    showToast('Item berhasil dihapus dari keranjang.');
  };

  const handleClearCart = () => {
    setCart([]);
  };

  // Live Auction Bidding with Blacklist Guard
  const handlePlaceBid = useCallback((geckoId: string, amount: number, bidderName: string) => {
    const cleanBidder = bidderName.trim() || 'Kolektor_Gecko';

    // Blacklist validation
    const blacklisted = isUserBlacklisted(cleanBidder);
    if (blacklisted) {
      showToast(`⛔ Penawaran Ditolak: Akun @${blacklisted.username} berstatus BLACKLIST (${blacklisted.blacklistReason || 'Pelanggaran aturan'}).`);
      return;
    }

    const now = getServerNowMs();

    const targetGecko = geckosRef.current.find(g => g.id === geckoId);
    if (!targetGecko || !targetGecko.auctionDetails) return;

    if (isAuctionListingEnded(targetGecko, now)) {
      setGeckos(prev => prev.map(g => {
        if (g.id !== geckoId || !g.auctionDetails || g.auctionDetails.status !== 'active') return g;
        const winnerHandle = getValidWinnerHandle(g);
        return {
          ...g,
          auctionDetails: {
            ...g.auctionDetails,
            status: 'ended',
            winner: winnerHandle || undefined,
            highestBidder: winnerHandle || 'Belum ada'
          }
        };
      }));
      showToast('⛔ Waktu lelang telah berakhir. Penawaran ditutup otomatis.');
      return;
    }

    // Auto-record bidder into users list if not yet present
    setUsers(prev => {
      const targetLower = cleanBidder.toLowerCase().replace(/^@/, '');
      const exists = prev.some(u => 
        (u.username && u.username.toLowerCase() === targetLower) ||
        u.name.toLowerCase() === targetLower
      );
      if (!exists) {
        const newBidder: UserAccount = {
          id: `bidder-${now}`,
          name: cleanBidder,
          username: cleanBidder.replace(/^@/, ''),
          email: `${cleanBidder.toLowerCase().replace(/[^a-z0-9]/g, '')}@geckohub.user`,
          phone: '0812' + Math.floor(10000000 + Math.random() * 90000000),
          role: 'buyer',
          location: 'Indonesia',
          joinDate:
            formatIndonesianJoinDate(now) ||
            new Date(now).toLocaleDateString('id-ID', {
              timeZone: 'Asia/Jakarta',
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            }),
          createdAt: new Date(now).toISOString(),
          accountCreatedAt: new Date(now).toISOString(),
          dealsCount: 0,
          listingsCount: 0,
          bidsCount: 1,
          isBlacklisted: false,
          notes: 'Kolektor aktif terdaftar dari sesi penawaran lelang.'
        };
        return [...prev, newBidder];
      }
      return prev.map(u => {
        const matches = (u.username && u.username.toLowerCase() === targetLower) || u.name.toLowerCase() === targetLower;
        if (matches) {
          return {
            ...u,
            bidsCount: (u.bidsCount || 0) + 1
          };
        }
        return u;
      });
    });

    const breederSnapshot = currentBreederRef.current;
    // Tombol bid disembunyikan/dinonaktifkan bagi pemilik/pembuat lelang
    const isOwner = Boolean(breederSnapshot && (
      breederSnapshot.farmName.toLowerCase() === targetGecko.seller.farmName.toLowerCase() ||
      breederSnapshot.name.toLowerCase() === targetGecko.seller.name.toLowerCase()
    ));

    if (isOwner) {
      showToast('⛔ Anda adalah pemilik lelang ini (tidak dapat memasang bid pada lelang sendiri).');
      return;
    }

    const binPrice = targetGecko.auctionDetails.buyItNow;
    let finalAmount = amount;
    let isBinTriggered = false;

    // Jumlah ajukan bid disesuaikan dari Buy It Now (BIN), tidak boleh melebihi BIN
    if (binPrice && finalAmount >= binPrice) {
      finalAmount = binPrice;
      isBinTriggered = true;
    }

    const currentBid = targetGecko.auctionDetails.currentBid;
    const minBid = currentBid + (targetGecko.auctionDetails.nextBid || 50000);

    if (finalAmount < minBid && !(binPrice && finalAmount === binPrice)) {
      showToast(`Bid harus minimal Rp ${minBid.toLocaleString('id-ID')}`);
      return;
    }

    const realTimeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

    // Jika sisa waktu lelang <= 1 jam (3.600.000 ms) dan ada user mengajukan bid, waktu otomatis bertambah 5 menit (300.000 ms)
    const remainingMs = targetGecko.auctionDetails.endTime - now;
    let newEndTime = targetGecko.auctionDetails.endTime;
    let sniperTriggered = targetGecko.auctionDetails.antiSniperTriggered;

    if (remainingMs > 0 && remainingMs <= ONE_HOUR_MS && !isBinTriggered) {
      newEndTime = targetGecko.auctionDetails.endTime + 300000; // extend by 5 mins
      sniperTriggered = true;
      showToast(`Bid Rp ${finalAmount.toLocaleString('id-ID')} berhasil oleh @${cleanBidder}! Waktu lelang bertambah 5 menit.`);
    } else if (isBinTriggered) {
      showToast(`🎉 Buy It Now (BIN) Rp ${finalAmount.toLocaleString('id-ID')} dicapai oleh @${cleanBidder}! Lelang selesai & menunggu pembayaran.`);
    } else {
      showToast(`Bid Rp ${finalAmount.toLocaleString('id-ID')} berhasil dipasang oleh @${cleanBidder}!`);
    }

    // Kirim notifikasi sistem real-time untuk penawaran bid baru
    addNotification(
      isBinTriggered ? 'Lelang Selesai via BIN!' : 'Penawaran Bid Baru!',
      `Penawaran bid ${isBinTriggered ? 'BIN ' : ''}Rp ${finalAmount.toLocaleString('id-ID')} dipasang pada lelang "${targetGecko.name}" oleh @${cleanBidder}.`,
      'Bid Lelang'
    );

    const newBidRecord = {
      id: `bid-${now}`,
      bidder: cleanBidder,
      amount: finalAmount,
      time: realTimeStr
    };

    setGeckos(prev => prev.map(g => {
      if (g.id !== geckoId || !g.auctionDetails) return g;

      const updatedAuction = {
        ...g.auctionDetails,
        currentBid: finalAmount,
        highestBidder: cleanBidder,
        winner: isBinTriggered ? cleanBidder : g.auctionDetails.winner,
        endTime: isBinTriggered ? now : newEndTime,
        antiSniperTriggered: sniperTriggered,
        status: isBinTriggered ? ('ended' as const) : g.auctionDetails.status,
        bids: [...g.auctionDetails.bids, newBidRecord]
      };

      return {
        ...g,
        price: finalAmount,
        auctionDetails: updatedAuction
      };
    }));

    setSelectedGecko(prev => {
      if (!prev || prev.id !== geckoId || !prev.auctionDetails) return prev;
      return {
        ...prev,
        price: finalAmount,
        auctionDetails: {
          ...prev.auctionDetails,
          currentBid: finalAmount,
          highestBidder: cleanBidder,
          winner: isBinTriggered ? cleanBidder : prev.auctionDetails.winner,
          endTime: isBinTriggered ? now : newEndTime,
          antiSniperTriggered: sniperTriggered,
          status: isBinTriggered ? ('ended' as const) : prev.auctionDetails.status,
          bids: [
            ...prev.auctionDetails.bids,
            newBidRecord
          ]
        }
      };
    });

    void reportAuctionBidEvent({
      geckoId,
      title: targetGecko.name,
      amount: finalAmount,
      bidCount: (targetGecko.auctionDetails.bids?.length || 0) + 1,
      endTime: isBinTriggered ? now : newEndTime,
      status: isBinTriggered ? 'ended' : 'active'
    }).then(() => {
      void pollAuctionWatchNotifications();
    });
  }, [isUserBlacklisted, pollAuctionWatchNotifications, showToast]);

  // Buy It Now (BIN): Langsung menyelesaikan lelang sesuai nominal BIN pemilik lelang
  const handleBuyItNowAuction = useCallback((gecko: GeckoItem) => {
    const latestGecko = geckosRef.current.find(g => g.id === gecko.id) || gecko;
    if (!latestGecko.auctionDetails?.buyItNow) return;
    const now = getServerNowMs();
    if (isAuctionListingEnded(latestGecko, now)) {
      showToast('⛔ Waktu lelang telah berakhir.');
      return;
    }
    const binPrice = latestGecko.auctionDetails.buyItNow;
    const realTimeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    const breederSnapshot = currentBreederRef.current;
    const bidderName = breederSnapshot ? (breederSnapshot.farmName || breederSnapshot.name) : 'Kolektor_Gecko';
    
    // Selesaikan lelang secara langsung di sistem (menunggu pembayaran hingga transaksi Rekber selesai)
    setGeckos(prev => prev.map(g => {
      if (g.id !== latestGecko.id || !g.auctionDetails) return g;
      return {
        ...g,
        price: binPrice,
        auctionDetails: {
          ...g.auctionDetails,
          currentBid: binPrice,
          highestBidder: bidderName,
          winner: bidderName,
          status: 'ended' as const,
          endTime: now,
          bids: [
            ...g.auctionDetails.bids,
            { id: `bid-bin-${now}`, bidder: bidderName, amount: binPrice, time: realTimeStr }
          ]
        }
      };
    }));

    setSelectedGecko(prev => {
      if (!prev || prev.id !== latestGecko.id || !prev.auctionDetails) return prev;
      return {
        ...prev,
        price: binPrice,
        auctionDetails: {
          ...prev.auctionDetails,
          currentBid: binPrice,
          highestBidder: bidderName,
          winner: bidderName,
          status: 'ended' as const,
          endTime: now,
          bids: [
            ...prev.auctionDetails.bids,
            { id: `bid-bin-${now}`, bidder: bidderName, amount: binPrice, time: realTimeStr }
          ]
        }
      };
    });

    showToast(`⚡ Lelang Selesai! Anda memenangkan "${latestGecko.name}" melalui BIN seharga Rp ${binPrice.toLocaleString('id-ID')} (Menunggu Pembayaran).`);

    void reportAuctionBidEvent({
      geckoId: latestGecko.id,
      title: latestGecko.name,
      amount: binPrice,
      bidCount: (latestGecko.auctionDetails.bids?.length || 0) + 1,
      endTime: now,
      status: 'ended'
    }).then(() => {
      void pollAuctionWatchNotifications();
    });
  }, [pollAuctionWatchNotifications, showToast]);

  // Owner-only: Hapus bid tertentu dari daftar bid lelang
  const handleDeleteBid = useCallback((geckoId: string, bidId: string) => {
    const targetGecko = geckosRef.current.find((g) => g.id === geckoId);
    if (!targetGecko || !targetGecko.auctionDetails) return;
    if (!isAuctionOwner(targetGecko)) {
      showToast('⛔ Hanya pemilik/pembuat lelang yang dapat menghapus bid.');
      return;
    }

    const existingBids = targetGecko.auctionDetails.bids || [];
    const remainingBids = existingBids.filter((b) => b.id !== bidId);
    if (remainingBids.length === existingBids.length) return;

    const nextHighest = remainingBids.reduce<(typeof remainingBids)[number] | null>((best, curr) => {
      if (!best || curr.amount >= best.amount) return curr;
      return best;
    }, null);

    const baseOpenBid = targetGecko.auctionDetails.openBid ?? targetGecko.price;
    const nextCurrentBid = nextHighest ? nextHighest.amount : baseOpenBid;
    const nextHighestBidder = nextHighest ? nextHighest.bidder : 'Belum ada';
    const endedNow = isAuctionListingEnded(targetGecko, getServerNowMs());
    const nextWinner = endedNow
      ? nextHighest
        ? nextHighest.bidder
        : undefined
      : targetGecko.auctionDetails.winner;

    setGeckos((prev) =>
      prev.map((g) => {
        if (g.id !== geckoId || !g.auctionDetails) return g;
        return {
          ...g,
          price: nextCurrentBid,
          auctionDetails: {
            ...g.auctionDetails,
            currentBid: nextCurrentBid,
            highestBidder: nextHighestBidder,
            winner: nextWinner,
            bids: remainingBids
          }
        };
      })
    );

    setSelectedGecko((prev) => {
      if (!prev || prev.id !== geckoId || !prev.auctionDetails) return prev;
      return {
        ...prev,
        price: nextCurrentBid,
        auctionDetails: {
          ...prev.auctionDetails,
          currentBid: nextCurrentBid,
          highestBidder: nextHighestBidder,
          winner: nextWinner,
          bids: remainingBids
        }
      };
    });

    showToast('Bid berhasil dihapus dari riwayat lelang.');
  }, [showToast]);

  // Add new listing
  const handleAddListing = (newGecko: GeckoItem) => {
    // Check if breeder is blacklisted
    if (currentBreeder && isUserBlacklisted(currentBreeder.farmName || currentBreeder.name)) {
      showToast('⛔ Akun Anda berstatus BLACKLIST. Tidak dapat mempublikasikan lelang dan marketplace.');
      return;
    }

    setGeckos(prev => {
      if (prev.some(g => g.id === newGecko.id)) return prev;
      return [newGecko, ...prev];
    });
    showToast(`Listing "${newGecko.name}" berhasil dipublikasikan ke GeckoHub.Id!`);
  };

  // Bump/UP auction listing to top of list
  const handleBumpAuction = useCallback((geckoId: string) => {
    const currentTarget = geckos.find((g) => g.id === geckoId);
    if (!currentTarget) return;
    setGeckos((prev) => {
      const target = prev.find((g) => g.id === geckoId);
      if (!target) return prev;
      const maxRank = prev.reduce((max, item) => Math.max(max, item.bumpedAt || 0, item.createdAt || 0), 0);
      const nextBumpTs = Math.max(Date.now(), getServerNowMs(), maxRank + 1);
      const bumpedTarget: GeckoItem = { ...target, bumpedAt: nextBumpTs };
      return [bumpedTarget, ...prev.filter((g) => g.id !== geckoId)];
    });
    showToast(`Lelang "${currentTarget.name}" dinaikkan ke posisi teratas!`);
  }, [geckos, showToast]);

  // Register Breeder Success
  const handleRegisterSuccess = (breeder: SellerInfo) => {
    // Reset Keuangan Real Time ledger to Rp 0 for every newly registered breeder account
    try {
      if (breeder.uniqueCode) {
        safeLocalStorageSetItem('geckohub_finances_' + breeder.uniqueCode, '[]');
      }
      if (breeder.farmName) {
        safeLocalStorageSetItem('geckohub_finances_' + breeder.farmName, '[]');
      }
    } catch {}

    setCurrentBreeder(breeder);
    try {
      localStorage.removeItem('geckohub_current_breeder');
    } catch {}

    // Register breeder on backend DB and establish persistent HttpOnly session cookie
    void fetch('/api/breeder/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(breeder)
    })
      .then((res) => res.json().catch(() => null))
      .then((data) => {
        if (!data?.success || !data?.breeder) return;
        const authoritativeBreeder: SellerInfo = {
          ...breeder,
          joinDate: data.breeder.joinDate || breeder.joinDate,
          createdAt: data.breeder.createdAt || breeder.createdAt,
          accountCreatedAt: data.breeder.accountCreatedAt || breeder.accountCreatedAt
        };
        setCurrentBreeder((prev) =>
          prev && prev.uniqueCode === authoritativeBreeder.uniqueCode
            ? {
                ...prev,
                joinDate: authoritativeBreeder.joinDate,
                createdAt: authoritativeBreeder.createdAt,
                accountCreatedAt: authoritativeBreeder.accountCreatedAt
              }
            : prev
        );
        setSelectedBreeder((prev) =>
          prev && prev.uniqueCode === authoritativeBreeder.uniqueCode
            ? {
                ...prev,
                joinDate: authoritativeBreeder.joinDate,
                createdAt: authoritativeBreeder.createdAt,
                accountCreatedAt: authoritativeBreeder.accountCreatedAt
              }
            : prev
        );
        if (data.user?.id) {
          setUsers((prev) =>
            prev.map((u) =>
              u.uniqueCode && authoritativeBreeder.uniqueCode && u.uniqueCode === authoritativeBreeder.uniqueCode
                ? {
                    ...u,
                    joinDate: data.user.joinDate || u.joinDate,
                    createdAt: data.user.createdAt || u.createdAt,
                    accountCreatedAt: data.user.accountCreatedAt || u.accountCreatedAt
                  }
                : u
            )
          );
        }
      })
      .catch(() => {});

    // Register breeder in user accounts directory for Admin monitoring
    const regCreatedAt = breeder.accountCreatedAt || breeder.createdAt || new Date().toISOString();
    const regJoinDate =
      formatIndonesianJoinDate(regCreatedAt) ||
      formatIndonesianJoinDate(breeder.joinDate) ||
      new Date(regCreatedAt).toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    setUsers(prev => {
      const idx = prev.findIndex(u =>
        (breeder.uniqueCode && u.uniqueCode === breeder.uniqueCode) ||
        u.name.toLowerCase() === breeder.name.toLowerCase() ||
        (u.farmName && u.farmName.toLowerCase() === breeder.farmName.toLowerCase())
      );
      if (idx < 0) {
        const newBreederUser: UserAccount = {
          id: `breeder-${Date.now()}`,
          name: breeder.name,
          username: breeder.farmName.toLowerCase().replace(/[^a-z0-9]/g, '_'),
          email: `${breeder.farmName.toLowerCase().replace(/[^a-z0-9]/g, '')}@geckohub.breeder`,
          phone: breeder.phone,
          role: 'Breeder',
          farmName: breeder.farmName,
          location: breeder.location,
          joinDate: regJoinDate,
          createdAt: regCreatedAt,
          accountCreatedAt: regCreatedAt,
          dealsCount: breeder.dealsCount || 0,
          rating: breeder.rating || 0,
          isBlacklisted: false,
          notes: breeder.specialty || 'Breeder terverifikasi resmi GeckoHub.',
          uniqueCode: breeder.uniqueCode
        };
        return [newBreederUser, ...prev];
      }
      return prev.map((u, i) =>
        i === idx
          ? {
              ...u,
              name: breeder.name,
              farmName: breeder.farmName,
              phone: breeder.phone,
              location: breeder.location,
              uniqueCode: breeder.uniqueCode || u.uniqueCode
            }
          : u
      );
    });

    // Immediately open their brand new dashboard profile!
    setSelectedBreeder(breeder);
    showToast(`Selamat! Akun breeder "${breeder.farmName}" berhasil didaftarkan. Dashboard Anda siap digunakan.`);
  };

  // Sign out from breeder account & clear persistent server session cookie
  const handleSignOut = () => {
    setCurrentBreeder(null);
    setStaffSession(null);
    void fetch('/api/breeder/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'GeckoHub' }
    }).catch(() => {});
    void fetch('/api/staff/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'GeckoHub' }
    }).catch(() => {});
    try {
      localStorage.removeItem('geckohub_current_breeder');
      sessionStorage.removeItem('geckohub_admin_token');
    } catch {
      // fallback
    }
    setSelectedBreeder(null);
    setIsRegisterBreederOpen(true);
    showToast('Anda telah keluar dari akun breeder.');
  };

  // Login using unique secret code via persistent HttpOnly server session cookie
  const handleLoginWithCode = async (code: string): Promise<boolean> => {
    const clean = code.trim().toUpperCase();
    if (!clean) return false;

    try {
      const res = await fetch('/api/breeder/auth', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.breeder) {
        try {
          localStorage.removeItem('geckohub_current_breeder');
        } catch {}
        const restored = restoreSavedBreederMedia(data.breeder);
        setCurrentBreeder(restored);
        setSelectedBreeder(restored);
        showToast(`Selamat datang kembali, ${restored.farmName}!`);
        return true;
      }
    } catch {
      // Network error fallback: verify only against existing local user list in memory without storing code in localStorage
      const matchedUser = users.find((u) => u.uniqueCode?.toUpperCase() === clean);
      if (matchedUser) {
        const baseRestored: SellerInfo = {
          name: matchedUser.name,
          farmName: matchedUser.farmName || matchedUser.name,
          phone: matchedUser.phone,
          location: matchedUser.location,
          rating: matchedUser.rating || 0,
          dealsCount: matchedUser.dealsCount || 0,
          joinDate: matchedUser.joinDate || undefined,
          createdAt: matchedUser.createdAt || undefined,
          accountCreatedAt: matchedUser.accountCreatedAt || undefined,
          verified: true,
          specialty: matchedUser.notes || 'Leopard Gecko & High Morphs',
          bio: 'Peternakan gecko berfokus pada seleksi genetik indukan berkualitas dan perawatan standar profesional.',
          uniqueCode: clean
        };
        const restored = restoreSavedBreederMedia(baseRestored);
        setCurrentBreeder(restored);
        setSelectedBreeder(restored);
        showToast(`Selamat datang kembali, ${restored.farmName}!`);
        return true;
      }
    }

    return false;
  };

  // Filtering + deduplikasi by id
  const filteredGeckos = useMemo(() => {
    const filtered = geckos.filter(item => {
      // Tab filter
      if (activeTab === 'auction' && item.type !== 'auction') return false;
      if (activeTab === 'marketplace' && item.type !== 'marketplace') return false;

      // Species filter
      if (selectedSpecies !== 'all' && item.species !== selectedSpecies) return false;

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(query);
        const matchMorph = item.morph.toLowerCase().includes(query);
        const matchLineage = item.parents.toLowerCase().includes(query);
        const matchSpecies = item.species.toLowerCase().includes(query);
        const matchSeller =
          item.seller.farmName.toLowerCase().includes(query) ||
          item.seller.name.toLowerCase().includes(query) ||
          item.seller.location.toLowerCase().includes(query);
        if (!matchName && !matchMorph && !matchLineage && !matchSpecies && !matchSeller) return false;
      }

      return true;
    });
    return deduplicateGeckosById(filtered);
  }, [geckos, activeTab, selectedSpecies, searchQuery]);

  const {
    newestAuctions,
    endingSoonAuctions,
    auctionHistory
  } = useMemo(() => partitionAndSortAuctions(filteredGeckos, serverNowMs), [filteredGeckos, serverNowMs]);

  const hasAnyAuctionInFiltered = useMemo(
    () => newestAuctions.length > 0 || endingSoonAuctions.length > 0 || auctionHistory.length > 0,
    [newestAuctions.length, endingSoonAuctions.length, auctionHistory.length]
  );

  const displayedAuctions = useMemo(() => {
    if (auctionSubTab === 'ending_soon') return endingSoonAuctions;
    if (auctionSubTab === 'history') return auctionHistory;
    return newestAuctions;
  }, [auctionSubTab, newestAuctions, endingSoonAuctions, auctionHistory]);

  const marketplaceGeckos = useMemo(() => {
    return filteredGeckos.filter(g => g.type === 'marketplace');
  }, [filteredGeckos]);

  const blacklistedCount = useMemo(() => users.filter(u => u.isBlacklisted).length, [users]);
  const cartIdSet = useMemo(() => new Set(cart.map(c => c.gecko.id)), [cart]);

  const handleOpenCalculator = useCallback(() => setIsCalculatorOpen(true), []);
  const handleOpenDOA = useCallback(() => setIsDOAOpen(true), []);
  const handleOpenAdmin = useCallback(() => setIsAdminModalOpen(true), []);
  const handleOpenAboutUs = useCallback(() => setIsAboutUsOpen(true), []);
  const handleOpenDiscussionForum = useCallback(() => setIsDiscussionForumOpen(true), []);
  const isRestoringSessionRef = useRef(isRestoringSession);
  isRestoringSessionRef.current = isRestoringSession;
  const handleOpenRegisterOrProfile = useCallback(() => {
    if (isRestoringSessionRef.current) return;
    if (currentBreederRef.current) {
      setSelectedBreeder(currentBreederRef.current);
    } else {
      setIsRegisterBreederOpen(true);
    }
  }, []);

  const liveSelectedGecko = useMemo(() => {
    if (!selectedGecko) return null;
    return geckos.find(g => g.id === selectedGecko.id) || selectedGecko;
  }, [geckos, selectedGecko]);

  // Open winner profile for auction owners (supports all user types: registered breeders, buyers, initial/guest bidders)
  const handleOpenWinnerProfile = useCallback((winnerHandle: string) => {
    const cleanRaw = winnerHandle.trim().replace(/^@+/, '');
    const clean = cleanRaw.toLowerCase();
    const cleanAlnum = clean.replace(/[^a-z0-9]/g, '');

    const matchedUser = users.find(u => {
      const uname = (u.username || '').toLowerCase();
      const fname = (u.farmName || '').toLowerCase();
      const full = u.name.toLowerCase();
      return (
        uname === clean ||
        fname === clean ||
        full === clean ||
        full.includes(`(${clean})`) ||
        (cleanAlnum.length >= 4 && (
          uname.replace(/[^a-z0-9]/g, '') === cleanAlnum ||
          fname.replace(/[^a-z0-9]/g, '') === cleanAlnum ||
          full.replace(/[^a-z0-9]/g, '') === cleanAlnum
        ))
      );
    });

    const matchedSellerListing = geckos.find(
      g =>
        g.seller.farmName.toLowerCase() === clean ||
        g.seller.name.toLowerCase() === clean ||
        (cleanAlnum.length >= 4 && (
          g.seller.farmName.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanAlnum ||
          g.seller.name.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanAlnum
        ))
    )?.seller;

    if (
      currentBreeder && (
        currentBreeder.farmName.toLowerCase() === clean ||
        currentBreeder.name.toLowerCase() === clean
      )
    ) {
      setSelectedBreeder(restoreSavedBreederMedia(currentBreeder));
      return;
    }

    if (matchedSellerListing) {
      setSelectedBreeder(restoreSavedBreederMedia({
        ...matchedSellerListing,
        dealsCount: matchedUser?.dealsCount ?? matchedSellerListing.dealsCount ?? 0,
        rating: matchedUser?.rating ?? matchedSellerListing.rating ?? 0
      }));
      return;
    }

    const fallbackWinnerProfile: SellerInfo = restoreSavedBreederMedia({
      name: matchedUser?.name || cleanRaw,
      farmName: matchedUser?.farmName || matchedUser?.username || cleanRaw,
      location: matchedUser?.location || 'Indonesia',
      phone: matchedUser?.phone || '-',
      rating: matchedUser?.rating ?? 0,
      dealsCount: matchedUser?.dealsCount ?? 0,
      joinDate: matchedUser?.joinDate || undefined,
      createdAt: matchedUser?.createdAt || undefined,
      accountCreatedAt: matchedUser?.accountCreatedAt || undefined,
      verified: Boolean(matchedUser?.verified),
      avatar: matchedUser?.avatar,
      specialty: matchedUser?.notes || 'Kolektor & Pemenang Lelang GeckoHub.Id',
      bio: matchedUser?.notes || 'Pengguna aktif & pemenang lelang terverifikasi di GeckoHub.Id.',
      uniqueCode: matchedUser?.uniqueCode
    });
    setSelectedBreeder(fallbackWinnerProfile);
  }, [currentBreeder, geckos, users]);

  const isAuctionOwner = useCallback((gecko: GeckoItem): boolean => {
    if (!currentBreeder) return false;
    const curCode = (currentBreeder.uniqueCode || '').trim().toUpperCase();
    const sellerCode = (gecko.seller.uniqueCode || '').trim().toUpperCase();
    if (curCode && sellerCode) {
      return curCode === sellerCode;
    }
    if (curCode === 'GH-784291' && gecko.seller.farmName.trim().toLowerCase() === 'omah reptile malang') {
      return true;
    }
    const curFarm = (currentBreeder.farmName || '').trim().toLowerCase();
    const sellerFarm = (gecko.seller.farmName || '').trim().toLowerCase();
    if (curFarm && sellerFarm) {
      return curFarm === sellerFarm;
    }
    const curName = (currentBreeder.name || '').trim().toLowerCase();
    const sellerName = (gecko.seller.name || '').trim().toLowerCase();
    if (curName && sellerName && curName === sellerName) {
      return true;
    }
    return false;
  }, [currentBreeder]);

  return (
    <div className={`min-h-screen overflow-x-clip ${theme === 'light' ? 'theme-white bg-white text-[#172033] selection:bg-[#D1FAE5] selection:text-[#047857]' : 'bg-neutral-950 text-neutral-100 selection:bg-emerald-500/30 selection:text-emerald-200'} flex flex-col font-sans transition-colors duration-200`}>
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-neutral-900 border border-neutral-700 text-neutral-100 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-medium animate-in slide-in-from-bottom-5 duration-200">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Bar Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenCalculator={handleOpenCalculator}
        onOpenDOA={handleOpenDOA}
        onOpenRegisterBreeder={handleOpenRegisterOrProfile}
        onOpenAdmin={handleOpenAdmin}
        blacklistedCount={blacklistedCount}
        onSelectBreeder={setSelectedBreeder}
        currentBreeder={currentBreeder}
        isRestoringSession={isRestoringSession}
        activeAuctionsCount={activeAuctionsCount}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        notifications={notifications}
        onMarkNotificationsRead={handleMarkNotificationsRead}
        onOpenAboutUs={handleOpenAboutUs}
        onOpenDiscussionForum={handleOpenDiscussionForum}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-radial from-neutral-900/60 to-neutral-950">
        <div className="max-w-7xl min-[1440px]:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-2 sm:pb-3">
          <div className="max-w-4xl lg:max-w-none space-y-4">
            
            {/* Sliding Banner Carousel: Sewa Iklan Gecko & Promosi Farm */}
            <AdBannerCarousel />

            {/* Horizontal Scrolling Menu Bar (Lelang & Marketplace, Kalkulator Morph, Beli Langsung, Lelang Live) */}
            <div className="pt-1">
              <div className="flex items-center gap-3 overflow-x-auto lg:overflow-x-visible lg:flex-wrap lg:whitespace-normal whitespace-nowrap pb-2 pt-1 scroll-smooth horizontal-menu-scroll">
                {/* Tombol Lelang & Marketplace dengan Icon Plus Lingkaran */}
                <button
                  onClick={() => setIsCreateListingOpen(true)}
                  className="shrink-0 px-4 sm:px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-neutral-950 font-bold rounded-xl text-xs sm:text-sm transition-all flex items-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4 text-neutral-950" />
                  <span>Lelang & Marketplace</span>
                </button>

                {/* Tombol Kalkulator Morph */}
                <button
                  onClick={() => setIsCalculatorOpen(true)}
                  className="shrink-0 px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-800 hover:border-neutral-700 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Dna className="w-4 h-4 text-emerald-400" />
                  <span>Kalkulator Morph</span>
                </button>

                {/* Tombol Beli Langsung (Marketplace) */}
                <button
                  onClick={() => {
                    setActiveTab('marketplace');
                    window.scrollTo({ top: 380, behavior: 'smooth' });
                  }}
                  className={`shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap border ${
                    activeTab === 'marketplace'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-neutral-900/80 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4 text-emerald-400" />
                  <span>Marketplace</span>
                </button>

                {/* Tombol Lelang */}
                <button
                  onClick={() => {
                    setActiveTab('auction');
                    window.scrollTo({ top: 380, behavior: 'smooth' });
                  }}
                  className={`shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap border ${
                    activeTab === 'auction'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-neutral-900/80 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                  }`}
                >
                  <Gavel className="w-4 h-4 text-emerald-400" />
                  <span>Lelang</span>
                </button>

                {/* Tombol Panel Utama */}
                {(!currentBreeder || Boolean(staffSession)) && (
                  <button
                    type="button"
                    onClick={handleOpenAdmin}
                    aria-label="Buka Panel Utama"
                    title="Panel Utama: Admin Utama, Panitia & Juri"
                    className="shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap border bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30 active:scale-95"
                  >
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Panel Utama</span>
                    {blacklistedCount > 0 && (
                      <span className="bg-rose-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-mono font-black leading-none">
                        {blacklistedCount}
                      </span>
                    )}
                  </button>
                )}

                {/* Tombol Live Video (Disembunyikan) */}
                {false && (
                  <button
                    type="button"
                    onClick={() => setIsLiveVideoOpen(true)}
                    className="shrink-0 min-h-[40px] px-4 py-2.5 bg-neutral-900/90 hover:bg-neutral-800 active:scale-95 text-neutral-100 border border-rose-500/40 hover:border-rose-400/70 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Radio className="w-4 h-4 text-rose-400" />
                    <span>Live Video</span>
                  </button>
                )}

                {/* Tombol Cek Ongkir (Disembunyikan) */}
                {false && (
                  <button
                    onClick={() => setIsShippingCheckOpen(true)}
                    className="hidden shrink-0 px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-800 hover:border-neutral-700 rounded-xl text-xs sm:text-sm font-semibold transition-all items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Truck className="w-4 h-4 text-emerald-400" />
                    <span>Cek Ongkir</span>
                  </button>
                )}
              </div>
            </div>

            {/* Pencarian Katalog & Breeder (Lelang & Marketplace) */}
            <div className="relative">
              <Search className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari gecko atau breeder"
                aria-label="Cari gecko atau breeder"
                className="w-full min-h-[42px] pl-10 pr-10 py-2 bg-neutral-900/90 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 transition-colors shadow-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area - Jarak dirapatkan ke footer sesuai garis merah */}
      <main className="w-full max-w-7xl min-[1440px]:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-2 sm:pb-3 flex-1 space-y-6">
        
        {/* SECTION 1: LIVE AUCTIONS (Lelang Terbaru, Lelang Mau Berakhir <= 1 Jam, & Riwayat Lelang) */}
        {(activeTab === 'all' || activeTab === 'auction') && (hasAnyAuctionInFiltered || activeTab === 'auction') && (
          <section className="space-y-4">
            {/* Bar Filter Lelang: Kiri = Lelang Terbaru (Hijau), Kanan = Lelang Mau Berakhir (Merah + Jam) */}
            <div className="bg-neutral-900/70 border border-neutral-800 rounded-2xl p-3 sm:p-4 space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:justify-between lg:gap-3">
              <div className="flex items-center justify-between gap-2 sm:gap-3 lg:justify-start lg:flex-nowrap">
                <button
                  type="button"
                  onClick={() => setAuctionSubTab('newest')}
                  className={`flex-1 sm:flex-initial px-3.5 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border ${
                    auctionSubTab === 'newest'
                      ? 'bg-emerald-500 text-neutral-950 border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.3)]'
                      : 'bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  <Zap
                    className={`w-4 h-4 shrink-0 ${
                      auctionSubTab === 'newest'
                        ? 'text-emerald-950 fill-[#39FF14]'
                        : 'text-[#39FF14] fill-[#39FF14] drop-shadow-[0_0_6px_rgba(57,255,20,0.65)]'
                    }`}
                  />
                  <span>Lelang Terbaru</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded font-mono font-extrabold ${
                    auctionSubTab === 'newest' ? 'bg-black/25 text-white' : 'bg-emerald-500/20 text-emerald-300'
                  }`}>
                    {newestAuctions.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuctionSubTab('ending_soon')}
                  className={`flex-1 sm:flex-initial px-3.5 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border ${
                    auctionSubTab === 'ending_soon'
                      ? 'bg-red-600 text-white border-red-400 shadow-[0_0_16px_rgba(220,38,38,0.35)]'
                      : 'bg-red-950/50 hover:bg-red-900/60 text-red-300 border-red-500/45'
                  }`}
                >
                  <Clock className={`w-4 h-4 shrink-0 ${auctionSubTab === 'ending_soon' ? 'text-white' : 'text-red-400'}`} />
                  <span>Lelang Mau Berakhir</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded font-mono font-extrabold ${
                    auctionSubTab === 'ending_soon' ? 'bg-black/25 text-white' : 'bg-red-500/20 text-red-300'
                  }`}>
                    {endingSoonAuctions.length}
                  </span>
                </button>
              </div>

              <div className="pt-1 border-t border-neutral-800/80 lg:pt-0 lg:border-t-0 lg:ml-auto lg:shrink-0">
                <button
                  type="button"
                  onClick={() => setAuctionSubTab('history')}
                  className={`w-full lg:w-auto lg:px-5 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer border whitespace-nowrap ${
                    auctionSubTab === 'history'
                      ? 'bg-amber-400 text-neutral-950 border-amber-200 ring-2 ring-amber-300/60 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                      : 'bg-amber-400/90 hover:bg-amber-300 text-neutral-950 border-amber-300/80'
                  }`}
                >
                  <History className="w-4 h-4 shrink-0 text-neutral-950" />
                  <span>RIWAYAT LELANG</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded font-mono font-extrabold bg-black/25 text-white">
                    {auctionHistory.length}
                  </span>
                </button>
              </div>
            </div>

            {displayedAuctions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4 gap-6">
                {displayedAuctions.map((gecko) => (
                  <LiveAuctionCard
                    key={gecko.id}
                    gecko={gecko}
                    onBid={handlePlaceBid}
                    onBuyItNow={handleBuyItNowAuction}
                    onSelectDetail={setSelectedGecko}
                    onSelectBreeder={setSelectedBreeder}
                    onSelectWinner={handleOpenWinnerProfile}
                    onDeleteBid={handleDeleteBid}
                    onSimulateUrgency={handleSimulateUrgency}
                    currentBidderName={currentBreeder ? (currentBreeder.farmName || currentBreeder.name) : 'Kolektor_Gecko'}
                    isOwner={isAuctionOwner(gecko)}
                    finalStatus={auctionSubTab === 'history' ? deriveAuctionFinalStatus(gecko, rekberTransactions) : undefined}
                  />
                ))}
              </div>
            ) : (
              <div className="p-8 sm:p-10 text-center bg-neutral-900/50 rounded-2xl border border-neutral-800 space-y-3">
                <p className="text-sm text-neutral-300 font-medium">
                  {auctionSubTab === 'ending_soon'
                    ? 'Belum ada lelang dengan sisa waktu maksimal 1 jam.'
                    : auctionSubTab === 'history'
                    ? 'Belum ada riwayat lelang yang selesai.'
                    : 'Belum ada lelang aktif saat ini.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {auctionSubTab !== 'newest' && newestAuctions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setAuctionSubTab('newest')}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs transition-colors cursor-pointer"
                    >
                      Lihat Lelang Terbaru
                    </button>
                  )}
                  {(searchQuery.trim() || selectedSpecies !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedSpecies('all');
                        setActiveTab('all');
                      }}
                      className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-semibold rounded-lg text-xs transition-colors cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* SECTION 2: MARKETPLACE DIRECT BUY (Beli Langsung) */}
        {(activeTab === 'all' || activeTab === 'marketplace') && (
          <section>
            {marketplaceGeckos.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4 gap-6">
                {marketplaceGeckos.map((gecko) => (
                  <GeckoCard
                    key={gecko.id}
                    gecko={gecko}
                    onAddToCart={handleAddToCart}
                    onBuyNow={handleBuyNow}
                    onSelectDetail={setSelectedGecko}
                    onSelectBreeder={setSelectedBreeder}
                    isInCart={cartIdSet.has(gecko.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="p-12 text-center bg-neutral-900/50 rounded-2xl border border-neutral-800">
                <p className="text-sm text-neutral-400">Tidak ada gecko yang sesuai dengan kriteria pencarian.</p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedSpecies('all');
                    setActiveTab('all');
                  }}
                  className="mt-3 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            )}
          </section>
        )}

      </main>

      {/* Floating Transparent Controls: White/Dark Theme (top) & Translate EN/ID (bottom) */}
      <div
        data-no-translate="true"
        className="fixed bottom-4 right-3 sm:bottom-6 sm:right-5 z-40 flex flex-col items-center gap-2 pointer-events-none"
      >
        <button
          type="button"
          onClick={handleToggleTheme}
          aria-label={theme === 'dark' ? 'Ubah ke Tampilan Putih' : 'Ubah ke Tampilan Gelap'}
          title={theme === 'dark' ? 'Tampilan Putih' : 'Tampilan Gelap'}
          className={`pointer-events-auto w-10 h-10 rounded-full flex items-center justify-center border backdrop-blur-md transition-all cursor-pointer select-none shadow-sm ${
            theme === 'light'
              ? 'bg-white/75 border-slate-300/80 text-slate-700 hover:border-emerald-500 hover:text-emerald-600'
              : 'bg-neutral-950/35 border-neutral-500/50 text-neutral-200 hover:border-emerald-400/70 hover:text-emerald-300'
          }`}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={handleToggleLanguage}
          aria-label={appLanguage === 'en' ? 'Switch to Indonesian' : 'Translate all text to English'}
          title={appLanguage === 'en' ? 'Bahasa Indonesia (ID)' : 'Translate to English (EN)'}
          className={`pointer-events-auto w-10 h-10 rounded-full flex flex-col items-center justify-center border backdrop-blur-md transition-all cursor-pointer select-none shadow-sm ${
            appLanguage === 'en'
              ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-400 hover:bg-emerald-500/30'
              : theme === 'light'
              ? 'bg-white/75 border-slate-300/80 text-slate-700 hover:border-emerald-500 hover:text-emerald-600'
              : 'bg-neutral-950/35 border-neutral-500/50 text-neutral-200 hover:border-emerald-400/70 hover:text-emerald-300'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span className="text-[8px] font-black leading-none mt-0.5 tracking-tight">
            {appLanguage === 'en' ? 'ID' : 'EN'}
          </span>
        </button>
      </div>

      {/* Modals (Code-Split Lazy Loaded & Mounted Only When Open) */}
      <ModalErrorBoundary
        onReset={() => {
          setSelectedBreeder(null);
          setSelectedGecko(null);
          setIsBlacklistAppealOpen(false);
        }}
      >
      <Suspense fallback={null}>
        {isAboutUsOpen && (
          <AboutUsModal
            isOpen={isAboutUsOpen}
            onClose={() => setIsAboutUsOpen(false)}
            onOpenDOA={handleOpenDOA}
            onOpenCalculator={handleOpenCalculator}
            onOpenAdmin={staffSession ? handleOpenAdmin : undefined}
            staffRole={staffSession?.role || null}
          />
        )}

        {liveSelectedGecko && (
          <GeckoDetailModal
            gecko={liveSelectedGecko}
            onClose={() => setSelectedGecko(null)}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onBid={handlePlaceBid}
            onBuyItNowAuction={handleBuyItNowAuction}
            onSelectBreeder={setSelectedBreeder}
            onSelectWinner={handleOpenWinnerProfile}
            currentBidderName={currentBreeder ? (currentBreeder.farmName || currentBreeder.name) : 'Kolektor_Gecko'}
            currentBreeder={currentBreeder}
            users={users}
            isOwner={isAuctionOwner(liveSelectedGecko)}
            onToggleGeckoSoldStatus={handleToggleGeckoSoldStatus}
            onBumpAuction={handleBumpAuction}
            isWatchedAuction={watchedGeckoIds.includes(liveSelectedGecko.id)}
            isWatchLoading={isWatchToggling}
            onToggleWatchAuction={handleToggleWatchAuction}
            onOpenWatchSettings={() => setIsWatchSettingsOpen(true)}
          />
        )}

        {isWatchSettingsOpen && (
          <AuctionNotificationSettingsModal
            isOpen={isWatchSettingsOpen}
            onClose={() => setIsWatchSettingsOpen(false)}
            preferences={watchPreferences}
            userId={watchUserId}
            onSave={handleSaveWatchPreferences}
          />
        )}

        {selectedBreeder && (() => {
          const matchedBlacklistUser = isUserBlacklisted(selectedBreeder.farmName || selectedBreeder.name);
          const matchedProfileUser = users.find((u) => {
            if (selectedBreeder.uniqueCode && u.uniqueCode) {
              return u.uniqueCode.trim().toUpperCase() === selectedBreeder.uniqueCode.trim().toUpperCase();
            }
            const targetFarm = (selectedBreeder.farmName || '').trim().toLowerCase();
            if (targetFarm && u.farmName && u.farmName.trim().toLowerCase() === targetFarm) return true;
            const targetName = (selectedBreeder.name || '').trim().toLowerCase();
            return Boolean(targetName && u.name.trim().toLowerCase() === targetName);
          });
          const resolvedSelectedBreeder: SellerInfo = {
            ...selectedBreeder,
            accountCreatedAt:
              matchedProfileUser?.accountCreatedAt ||
              selectedBreeder.accountCreatedAt ||
              matchedProfileUser?.createdAt ||
              selectedBreeder.createdAt,
            createdAt:
              matchedProfileUser?.createdAt ||
              selectedBreeder.createdAt ||
              matchedProfileUser?.accountCreatedAt ||
              selectedBreeder.accountCreatedAt,
            joinDate: matchedProfileUser?.joinDate || selectedBreeder.joinDate
          };
          return (
            <BreederProfileModal
              seller={resolvedSelectedBreeder}
              onClose={() => setSelectedBreeder(null)}
              geckos={geckos}
              onSelectGecko={setSelectedGecko}
              isOwner={Boolean(
                currentBreeder &&
                  selectedBreeder &&
                  (currentBreeder.uniqueCode && selectedBreeder.uniqueCode
                    ? currentBreeder.uniqueCode.trim().toUpperCase() ===
                      selectedBreeder.uniqueCode.trim().toUpperCase()
                    : currentBreeder.farmName.trim().toLowerCase() ===
                      selectedBreeder.farmName.trim().toLowerCase())
              )}
              onUpdateBreeder={handleUpdateBreeder}
              onOpenCreateListing={() => setIsCreateListingOpen(true)}
              reviews={reviews}
              onAddReview={handleAddReview}
              onDeleteReview={handleDeleteReview}
              isAdmin={staffSession?.role === 'admin'}
              onSignOut={handleSignOut}
              isAccountBlacklisted={Boolean(matchedBlacklistUser)}
              blacklistReason={matchedBlacklistUser?.blacklistReason}
              onOpenBlacklistAppeal={handleOpenBlacklistAppeal}
              onOpenVerifyCertificate={(certCode, sig) =>
                setDeepLinkCertificate({ certCode, sig })
              }
              onToggleGeckoSoldStatus={handleToggleGeckoSoldStatus}
              currentBreeder={currentBreeder}
              theme={theme}
              appLanguage={appLanguage}
            />
          );
        })()}

        {isRegisterBreederOpen && !isRestoringSession && (
          <RegisterBreederModal
            isOpen={isRegisterBreederOpen}
            onClose={() => setIsRegisterBreederOpen(false)}
            onRegisterSuccess={handleRegisterSuccess}
            onLoginWithCode={handleLoginWithCode}
            onSignOut={handleSignOut}
            currentBreeder={currentBreeder}
          />
        )}

        {isCalculatorOpen && (
          <MorphCalculatorModal
            isOpen={isCalculatorOpen}
            onClose={() => setIsCalculatorOpen(false)}
          />
        )}

        {isDOAOpen && (
          <DOAGuaranteeModal
            isOpen={isDOAOpen}
            onClose={() => setIsDOAOpen(false)}
          />
        )}

        {isShippingCheckOpen && (
          <BiteshipShippingModal
            isOpen={isShippingCheckOpen}
            onClose={() => setIsShippingCheckOpen(false)}
          />
        )}

        {isCreateListingOpen && (
          <CreateListingModal
            isOpen={isCreateListingOpen}
            onClose={() => setIsCreateListingOpen(false)}
            onAddListing={handleAddListing}
            currentBreeder={currentBreeder}
          />
        )}

        {isCartOpen && (
          <CartAndCheckoutModal
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            cart={cart}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveFromCart}
            onClearCart={handleClearCart}
            users={users}
            currentBreeder={currentBreeder}
          />
        )}

        {activePolicyModal && (
          <PolicyModal
            type={activePolicyModal}
            onClose={() => setActivePolicyModal(null)}
          />
        )}

        {isSponsorshipOpen && (
          <SponsorshipModal
            isOpen={isSponsorshipOpen}
            onClose={() => setIsSponsorshipOpen(false)}
            appLanguage={appLanguage}
          />
        )}

        {isLiveVideoOpen && (
          <LiveVideoModal
            isOpen={isLiveVideoOpen}
            onClose={() => setIsLiveVideoOpen(false)}
            currentBreeder={currentBreeder}
            appLanguage={appLanguage}
            externalAdminToken={staffSession?.role === 'admin' ? staffSession.token : null}
          />
        )}

        {isTermsOpen && (
          <TermsModal
            isOpen={isTermsOpen}
            onClose={() => setIsTermsOpen(false)}
            appLanguage={appLanguage}
          />
        )}

        {isHelpCenterOpen && (
          <HelpCenterModal
            isOpen={isHelpCenterOpen}
            onClose={() => setIsHelpCenterOpen(false)}
            appLanguage={appLanguage}
            onOpenDOA={() => setIsDOAOpen(true)}
            onOpenFaq={() => setIsFaqOpen(true)}
            onOpenContact={() => setIsContactOpen(true)}
          />
        )}

        {isFaqOpen && (
          <FaqModal
            isOpen={isFaqOpen}
            onClose={() => setIsFaqOpen(false)}
            appLanguage={appLanguage}
          />
        )}

        {isContactOpen && (
          <ContactUsModal
            isOpen={isContactOpen}
            onClose={() => setIsContactOpen(false)}
            appLanguage={appLanguage}
          />
        )}

        {/* Admin Panel Modal for monitoring and blacklist */}
        {isAdminModalOpen && (
          <AdminPanelModal
            isOpen={isAdminModalOpen}
            onClose={() => setIsAdminModalOpen(false)}
            users={users}
            onToggleBlacklist={handleToggleBlacklist}
            onUserUpdated={handleAdminUserUpdated}
            onAddUser={handleAddUser}
            onResetUsers={handleResetUsers}
            onTransactionsSynced={handleTransactionsSynced}
            geckos={geckos}
            onProductStatusesSynced={handleProductStatusesSynced}
            staffSession={staffSession}
            onStaffAuthenticated={handleStaffAuthenticated}
            onStaffLogout={handleStaffLogout}
          />
        )}

        {isBlacklistAppealOpen && (
          <BlacklistAppealModal
            isOpen={isBlacklistAppealOpen}
            onClose={() => setIsBlacklistAppealOpen(false)}
            defaultIdentifier={appealDefaultIdentifier}
          />
        )}

        {/* GeckoHub Community Forum Modal */}
        {isDiscussionForumOpen && (
          <DiscussionForumModal
            isOpen={isDiscussionForumOpen}
            onClose={() => setIsDiscussionForumOpen(false)}
            currentBreeder={currentBreeder}
            users={users}
            appLanguage={appLanguage}
            onForumActivity={fetchForumNotifications}
            onOpenLiveVideo={() => setIsLiveVideoOpen(true)}
            externalAdminToken={staffSession?.role === 'admin' ? staffSession.token : null}
            onStaffAuthenticated={handleStaffAuthenticated}
            onStaffLogout={handleStaffLogout}
          />
        )}

        {/* Scanned QR / Barcode Verification Modal */}
        {deepLinkBarcode && (
          <TicketVerificationModal
            scannedCode={deepLinkBarcode}
            onClose={() => {
              setDeepLinkBarcode(null);
              try {
                const url = new URL(window.location.href);
                url.search = '';
                window.history.replaceState({}, '', url.toString());
              } catch {}
            }}
            adminToken={staffSession?.role === 'admin' ? staffSession.token : null}
            committeeToken={staffSession?.role === 'panitia' ? staffSession.token : null}
            onAdminTokenObtained={(tok) =>
              handleStaffAuthenticated({ role: 'admin', token: tok, actorName: 'Admin Utama' })
            }
            onStaffAuthenticated={handleStaffAuthenticated}
            onTicketUpdated={fetchForumNotifications}
          />
        )}

        {/* Scanned E-Sertifikat Data Gecko QR Verification Modal */}
        {deepLinkCertificate && (
          <CertificateVerificationModal
            certCode={deepLinkCertificate.certCode}
            sig={deepLinkCertificate.sig}
            theme={theme}
            appLanguage={appLanguage}
            onClose={() => {
              setDeepLinkCertificate(null);
              try {
                const url = new URL(window.location.href);
                url.searchParams.delete('cert');
                url.searchParams.delete('sig');
                window.history.replaceState({}, '', url.toString());
              } catch {}
            }}
            onViewBreederProfile={(farmName) => {
              const matchedGecko = geckos.find(
                (g) => g.seller.farmName.toLowerCase() === farmName.toLowerCase()
              );
              if (matchedGecko) {
                setSelectedBreeder(restoreSavedBreederMedia(matchedGecko.seller));
                return;
              }
              const matchedUser = users.find(
                (u) => u.farmName && u.farmName.toLowerCase() === farmName.toLowerCase()
              );
              if (matchedUser) {
                setSelectedBreeder(
                  restoreSavedBreederMedia({
                    name: matchedUser.name,
                    farmName: matchedUser.farmName || matchedUser.name,
                    location: matchedUser.location || 'Indonesia',
                    rating: matchedUser.rating || 0,
                    dealsCount: matchedUser.dealsCount || 0,
                    totalSales: matchedUser.dealsCount || 0,
                    joinDate: matchedUser.joinDate || undefined,
                    createdAt: matchedUser.createdAt || undefined,
                    accountCreatedAt: matchedUser.accountCreatedAt || undefined,
                    specialty: 'Breeder Terverifikasi GeckoHub.Id',
                    bio: '',
                    positiveReviewPercent: 100,
                    verified: Boolean(matchedUser.verified),
                    phone: matchedUser.phone || '',
                    uniqueCode: matchedUser.uniqueCode
                  })
                );
              }
            }}
          />
        )}
      </Suspense>
      </ModalErrorBoundary>

      {/* Footer - Minimalis, Modern, dan Responsif */}
      <footer className="border-t border-neutral-850 bg-neutral-950 pt-7 pb-6 sm:pt-9 sm:pb-7 px-4 sm:px-6 lg:px-8 mt-4">
        <div className="max-w-5xl lg:max-w-7xl min-[1440px]:max-w-[1440px] mx-auto">
          <div className="grid grid-cols-2 gap-4 sm:gap-8 lg:gap-12">
            {/* Platform & Kebijakan */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Platform & Kebijakan
              </h3>
              <ul className="space-y-2 text-xs text-neutral-400">
                <li>
                  <button
                    type="button"
                    onClick={() => setIsAboutUsOpen(true)}
                    className="hover:text-emerald-400 transition-colors cursor-pointer text-left"
                  >
                    Tentang Kami
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsTermsOpen(true)}
                    className="hover:text-emerald-400 transition-colors cursor-pointer text-left"
                  >
                    Syarat & Ketentuan
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActivePolicyModal('privacy')}
                    className="hover:text-emerald-400 transition-colors cursor-pointer text-left"
                  >
                    Kebijakan Privasi
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActivePolicyModal('prohibited')}
                    className="hover:text-emerald-400 transition-colors cursor-pointer text-left"
                  >
                    Hewan Terlarang
                  </button>
                </li>
              </ul>
            </div>

            {/* Layanan & Bantuan */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Layanan & Bantuan
              </h3>
              <ul className="space-y-2 text-xs text-neutral-400">
                <li>
                  <button
                    type="button"
                    onClick={() => setIsSponsorshipOpen(true)}
                    className="hover:text-emerald-400 transition-colors cursor-pointer text-left"
                  >
                    Mitra Sponsorship
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsHelpCenterOpen(true)}
                    className="hover:text-emerald-400 transition-colors cursor-pointer text-left"
                  >
                    Pusat Bantuan
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsLiveVideoOpen(true)}
                    className="hover:text-emerald-400 transition-colors cursor-pointer text-left"
                  >
                    Live Video
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsFaqOpen(true)}
                    className="hover:text-emerald-400 transition-colors cursor-pointer text-left"
                  >
                    FAQ
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
