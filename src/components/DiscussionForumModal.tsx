import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CornerDownRight,
  CreditCard,
  Download,
  Edit3,
  Eye,
  Flag,
  Heart,
  ImagePlus,
  KeyRound,
  Lock,
  MapPin,
  MessageCircle,
  MoreVertical,
  Plus,
  QrCode,
  Radio,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Ticket,
  Trash2,
  Trophy,
  Upload,
  UserCheck,
  UserMinus,
  Users,
  Video,
  X,
  XCircle
} from 'lucide-react';
import { SellerInfo } from '../types/gecko';
import { UserAccount } from '../types/user';
import {
  CommunityChatMessage,
  CommunityChatReport,
  CommunityMemberModeration,
  EventBankName,
  EventPaymentMethod,
  EventPaymentStatus,
  ForumEventGeckoEntry,
  ForumEventParticipant,
  ForumPost
} from '../types/forum';
import { resolveUserId } from '../utils/transactionMonitoring';
import { BarcodeScannerModal, prewarmCameraStream } from './BarcodeScannerModal';
import { TicketVerificationModal } from './TicketVerificationModal';
import { JastipContestModal } from './JastipContestModal';
import { ContestLeaderboardModal } from './ContestLeaderboardModal';
import {
  buildParticipantQrPayload,
  downloadEventTicketPng,
  formatParticipantTicketCodeLabel,
  generateQrDataUrl,
  getPaymentStatusLabel
} from '../utils/eventTicket';
import { safeLocalStorageSetItem } from '../utils/safeStorage';
import {
  applyServerForumSyncMeta,
  compactForumPostsForStorage,
  getStaticPosterFallbackUrl,
  hasForumEventsRestoreNeeded,
  loadDeletedForumPostIds,
  loadMergedCachedForumPosts,
  markForumPostDeletedLocally,
  PROTECTED_EVENT_ID,
  saveForumEventsIdbBackup
} from '../utils/forumEventBackup';
import { AppLanguage, getSavedLanguage } from '../utils/autoTranslate';
import { StaffSession } from '../types/staff';
import stickerGeckoHappy from '../assets/images/geckohub_sticker_happy_1795647313547.png';
import stickerGeckoLaugh from '../assets/images/geckohub_sticker_laugh_1795647313342.png';
import stickerGeckoLove from '../assets/images/geckohub_sticker_love_1795647314137.png';
import stickerGeckoCool from '../assets/images/geckohub_sticker_cool_1795647314302.png';
import stickerGeckoSad from '../assets/images/geckohub_sticker_sad_1795647314661.png';
import stickerCrestieHappy from '../assets/images/stk_crestie_happy_1795648927751.png';
import stickerCrestieLaugh from '../assets/images/stk_crestie_laugh_1795648928828.png';
import stickerCrestieLove from '../assets/images/stk_crestie_love_1795648929513.png';
import stickerCrestieSleepy from '../assets/images/stk_crestie_sleepy_1795648930054.png';
import stickerCrestieShocked from '../assets/images/stk_crestie_shocked_1795648930247.png';
import stickerAftHappy from '../assets/images/stk_aft_happy_1795648931344.png';
import stickerAftLove from '../assets/images/stk_aft_love_1795648930695.png';
import stickerAftCool from '../assets/images/stk_aft_cool_1795648931651.png';
import stickerAftGrumpy from '../assets/images/stk_aft_grumpy_1795648932573.png';
import stickerAftHungry from '../assets/images/stk_aft_hungry_1795648932768.png';
import stickerGeckoBid from '../assets/images/geckohub_stk_bid_1795648187990.png';
import stickerGeckoTrophy from '../assets/images/geckohub_stk_trophy_1795648188456.png';
import stickerGeckoCricket from '../assets/images/geckohub_stk_cricket_1795648188956.png';
import stickerGeckoShocked from '../assets/images/geckohub_stk_shocked_1795648190397.png';
import stickerGeckoRich from '../assets/images/geckohub_stk_rich_1795648189069.png';

const QUICK_ID_TO_EN_CHAT: Record<string, string> = {
  keren: 'Cool',
  mantap: 'Awesome',
  bagus: 'Good',
  cakep: 'Nice',
  cantik: 'Beautiful',
  lucu: 'Cute',
  halo: 'Hello',
  hai: 'Hi',
  pagi: 'Good morning',
  siang: 'Good afternoon',
  sore: 'Good evening',
  malam: 'Good night',
  makasih: 'Thank you',
  terimakasih: 'Thank you',
  'terima kasih': 'Thank you',
  siap: 'Ready',
  oke: 'Okay',
  ok: 'Okay',
  setuju: 'Agreed',
  gas: "Let's go",
  minat: 'Interested',
  harga: 'Price',
  murah: 'Affordable',
  mahal: 'Expensive',
  sehat: 'Healthy',
  mulus: 'Flawless',
  jinak: 'Tame',
  laku: 'Sold',
  sold: 'Sold'
};

function getQuickChatTranslation(text: string): string | null {
  const cleaned = text.trim();
  if (!cleaned) return null;
  const normalized = cleaned.toLowerCase().replace(/[.!?]+$/g, '').trim();
  return QUICK_ID_TO_EN_CHAT[normalized] || null;
}

const GECKOHUB_LOGO_URL = '/assets/aistudio/IMG-20261003-WA0061_1__6b1e0df1.jpg';
const GECKOHUB_QRIS_URL = '/assets/aistudio/IMG_20261214_175328_bd5dfd21.jpg';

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

const EVENT_BANK_ACCOUNTS: Record<EventBankName, { bank: EventBankName; number: string; holder: string }> = {
  BCA: { bank: 'BCA', number: '849022194401', holder: 'PT GeckoHub Digital Indonesia' },
  BRI: { bank: 'BRI', number: '034101008829503', holder: 'PT GeckoHub Digital Indonesia' },
  BNI: { bank: 'BNI', number: '1184772091', holder: 'PT GeckoHub Digital Indonesia' },
  Mandiri: { bank: 'Mandiri', number: '1440021988304', holder: 'PT GeckoHub Digital Indonesia' }
};

function getEventClasses(post?: ForumPost | null): string[] {
  if (post?.eventClasses && post.eventClasses.length > 0) return post.eventClasses;
  return DEFAULT_EVENT_CLASSES;
}

function getEventFeePerEntry(post?: ForumPost | null): number {
  if (typeof post?.eventFee === 'number' && post.eventFee >= 0) return post.eventFee;
  return 50000;
}

const RealEventQrCode: React.FC<{ payload: string; codeLabel: string }> = ({
  payload,
  codeLabel
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(payload, 240)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [payload]);

  return (
    <div className="w-40 h-40 sm:w-44 sm:h-44 bg-white p-2 rounded-xl border border-neutral-200 shadow-inner flex items-center justify-center">
      {qrDataUrl ? (
        <img
          src={qrDataUrl}
          alt={`QR Code E-Ticket ${codeLabel}`}
          className="w-full h-full object-contain"
        />
      ) : (
        <QrCode className="w-12 h-12 text-neutral-400 animate-pulse" />
      )}
    </div>
  );
};

function getPaymentStatusBadgeStyle(status?: EventPaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'pending_verification':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    case 'rejected':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    case 'unpaid':
    default:
      return 'bg-neutral-800 text-neutral-300 border-neutral-700';
  }
}

function resolveAuthorDisplayName(farmName?: string, authorName?: string): string {
  const raw = farmName || authorName || 'Anggota';
  return raw === 'GeckoHub Official' ? 'GeckoHub.Id' : raw;
}

interface DiscussionForumModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentBreeder?: SellerInfo | null;
  users?: UserAccount[];
  onForumActivity?: () => void;
  onOpenLiveVideo?: () => void;
  appLanguage?: AppLanguage;
  externalAdminToken?: string | null;
  onStaffAuthenticated?: (session: StaffSession) => void;
  onStaffLogout?: () => void;
}

type CommunityTab = 'chat' | 'events' | 'moderasi';

const COMMUNITY_EMOJIS = [
  '🦎', '🐍', '🐢', '🔥', '❤️', '👍', '👏', '😂',
  '😍', '🙏', '🎉', '🏆', '💯', '🤩', '😎', '🤔',
  '😮', '😢', '✅', '📸', '🎥', '✨', '💬', '🤝'
];

interface CartoonStickerItem {
  id: string;
  label: string;
  keywords: string;
  src: string;
  isCustom?: boolean;
}

const CUSTOM_STICKERS_STORAGE_KEY = 'geckohub_custom_stickers_v1';

function loadCustomStickers(): CartoonStickerItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STICKERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (s) =>
          s &&
          typeof s.id === 'string' &&
          typeof s.label === 'string' &&
          typeof s.src === 'string' &&
          s.src.startsWith('data:image/')
      )
      .slice(0, 12)
      .map((s) => ({ ...s, isCustom: true }));
  } catch {
    return [];
  }
}

function saveCustomStickersToStorage(stickers: CartoonStickerItem[]): void {
  try {
    const compact = stickers.slice(0, 12);
    if (!safeLocalStorageSetItem(CUSTOM_STICKERS_STORAGE_KEY, JSON.stringify(compact))) {
      safeLocalStorageSetItem(CUSTOM_STICKERS_STORAGE_KEY, JSON.stringify(compact.slice(0, 6)));
    }
  } catch {}
}

const GECKOHUB_CARTOON_STICKERS: CartoonStickerItem[] = [
  { id: 'gh-stk-happy', label: 'Halo', keywords: 'halo hi senyum happy sapa', src: stickerGeckoHappy },
  { id: 'gh-stk-laugh', label: 'Ngakak', keywords: 'haha ngakak ketawa laugh lucunya', src: stickerGeckoLaugh },
  { id: 'gh-stk-love', label: 'Love', keywords: 'love cinta suka gemes heart', src: stickerGeckoLove },
  { id: 'gh-stk-cool', label: 'Keren', keywords: 'keren mantap cool oke jempol', src: stickerGeckoCool },
  { id: 'gh-stk-sad', label: 'Sedih', keywords: 'sedih nangis sad cry', src: stickerGeckoSad },
  { id: 'gh-stk-crestie-happy', label: 'Crested Halo', keywords: 'crested gecko crestie halo senyum sapa ekspresi', src: stickerCrestieHappy },
  { id: 'gh-stk-crestie-laugh', label: 'Crested Ngakak', keywords: 'crested gecko crestie ngakak ketawa lucu ekspresi', src: stickerCrestieLaugh },
  { id: 'gh-stk-crestie-love', label: 'Crested Love', keywords: 'crested gecko crestie love cinta hati gemes ekspresi', src: stickerCrestieLove },
  { id: 'gh-stk-crestie-sleepy', label: 'Crested Ngantuk', keywords: 'crested gecko crestie ngantuk tidur menguap santai ekspresi', src: stickerCrestieSleepy },
  { id: 'gh-stk-crestie-shocked', label: 'Crested Kaget', keywords: 'crested gecko crestie kaget wow shocked ekspresi', src: stickerCrestieShocked },
  { id: 'gh-stk-aft-happy', label: 'AFT Halo', keywords: 'african fat tail aft gecko halo senyum sapa ekspresi', src: stickerAftHappy },
  { id: 'gh-stk-aft-love', label: 'AFT Gemes', keywords: 'african fat tail aft gecko blushing love gemes malu ekspresi', src: stickerAftLove },
  { id: 'gh-stk-aft-cool', label: 'AFT Keren', keywords: 'african fat tail aft gecko keren kacamata cool jempol ekspresi', src: stickerAftCool },
  { id: 'gh-stk-aft-grumpy', label: 'AFT Ngambek', keywords: 'african fat tail aft gecko ngambek marah cemberut grumpy ekspresi', src: stickerAftGrumpy },
  { id: 'gh-stk-aft-hungry', label: 'AFT Lapar', keywords: 'african fat tail aft gecko lapar makan enak ngiler ekspresi', src: stickerAftHungry },
  { id: 'gh-stk-bid', label: 'Gas Bid', keywords: 'bid lelang auction palu gas tawar', src: stickerGeckoBid },
  { id: 'gh-stk-trophy', label: 'Juara', keywords: 'juara kontes piala trophy winner menang champion', src: stickerGeckoTrophy },
  { id: 'gh-stk-cricket', label: 'Makan', keywords: 'makan jangkrik cricket lapar makan siang snack', src: stickerGeckoCricket },
  { id: 'gh-stk-shocked', label: 'Kaget', keywords: 'kaget wow shocked kagetin gila keren', src: stickerGeckoShocked },
  { id: 'gh-stk-rich', label: 'Cuan', keywords: 'cuan deal uang duit sold laku kaya', src: stickerGeckoRich }
];

function formatChatTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

function getChatDateKey(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  } catch {
    return '';
  }
}

function formatChatDateDivider(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const todayKey = getChatDateKey(new Date().toISOString());
    const yesterdayKey = getChatDateKey(new Date(Date.now() - 86400000).toISOString());
    const key = getChatDateKey(iso);
    if (key === todayKey) return 'Hari Ini';
    if (key === yesterdayKey) return 'Kemarin';
    return d.toLocaleDateString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return '';
  }
}

function formatIndoDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return (
      d.toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }) + ' WIB'
    );
  } catch {
    return iso;
  }
}

function formatEventDate(dateStr?: string): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const maxWidth = 1200;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function validateAndEncodePaymentProof(
  file: File
): Promise<{ dataUrl: string; fileName: string }> {
  const mime = (file.type || '').toLowerCase();
  const lowerName = file.name.toLowerCase();
  const isAllowedMime = mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/png';
  const isAllowedExt = /\.(jpe?g|png)$/.test(lowerName);

  if (!isAllowedMime && !isAllowedExt) {
    throw new Error('Format file harus JPG, JPEG, atau PNG.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran gambar bukti pembayaran maksimal 10 MB.');
  }

  const isPng = mime === 'image/png' || lowerName.endsWith('.png');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file bukti pembayaran.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar rusak atau tidak valid.'));
      img.onload = () => {
        const maxWidth = 1400;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawDataUrl, fileName: file.name });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outMime = isPng ? 'image/png' : 'image/jpeg';
        const encoded = isPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.86);
        // Ensure PNG doesn't exceed 6MB base64 payload
        if (outMime === 'image/png' && encoded.length > 5.5 * 1024 * 1024) {
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', 0.86),
            fileName: file.name.replace(/\.png$/i, '.jpg')
          });
          return;
        }
        resolve({ dataUrl: encoded, fileName: file.name });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

const SenderAvatar: React.FC<{
  name: string;
  avatar?: string;
  role?: string;
  size?: 'sm' | 'md';
}> = ({ name, avatar, role, size = 'sm' }) => {
  const dim = size === 'md' ? 'w-9 h-9 text-xs' : 'w-7 h-7 text-[11px]';
  const isGeckoHubOfficial =
    role === 'admin' || name.toLowerCase().includes('geckohub');
  const resolvedAvatar = isGeckoHubOfficial ? GECKOHUB_LOGO_URL : avatar;
  if (resolvedAvatar) {
    return (
      <img
        src={resolvedAvatar}
        alt={name}
        className={`${dim} rounded-full object-cover border border-emerald-500/40 shrink-0 bg-white`}
      />
    );
  }
  return (
    <div
      className={`${dim} rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold flex items-center justify-center shrink-0`}
    >
      {(name || 'G').charAt(0).toUpperCase()}
    </div>
  );
};

function normalizeImageList(rawUrls?: unknown, legacySingle?: unknown): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const add = (val: unknown) => {
    if (typeof val !== 'string') return;
    const clean = val.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    result.push(clean);
  };
  if (Array.isArray(rawUrls)) {
    for (const u of rawUrls) add(u);
  }
  add(legacySingle);
  return result;
}

function resolvePostImages(
  post?: { id?: string; imageUrl?: string; imageUrls?: string[] } | null,
  imageCache?: Record<string, string[]>
): string[] {
  if (!post) return [];
  const direct = normalizeImageList(post.imageUrls, post.imageUrl);
  if (direct.length > 0) {
    return direct;
  }
  if (post.id && imageCache && Array.isArray(imageCache[post.id])) {
    return normalizeImageList(imageCache[post.id]);
  }
  return [];
}

interface EventPosterSliderProps {
  images: string[];
  altPrefix: string;
  variant?: 'card' | 'detail' | 'preview';
  autoPlayMs?: number;
  fallbackCacheKey?: string;
}

const EventPosterSlider: React.FC<EventPosterSliderProps> = ({
  images,
  altPrefix,
  variant = 'card',
  autoPlayMs = 3500,
  fallbackCacheKey
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const prevCountRef = useRef(images.length);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (images.length > prevCountRef.current) {
      setActiveIndex(images.length - 1);
    } else if (activeIndex >= images.length) {
      setActiveIndex(Math.max(0, images.length - 1));
    }
    prevCountRef.current = images.length;
  }, [images.length, activeIndex]);

  useEffect(() => {
    if (images.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % images.length);
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [images.length, isPaused, autoPlayMs]);

  if (!images || images.length === 0) return null;

  const safeIndex = Math.min(activeIndex, images.length - 1);
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % images.length);

  const imgHeightClass =
    variant === 'detail'
      ? 'w-full max-h-[440px] object-contain mx-auto select-none'
      : variant === 'preview'
      ? 'w-full max-h-56 object-contain mx-auto select-none'
      : 'w-full max-h-72 object-contain mx-auto select-none';

  return (
    <div
      className="relative rounded-xl overflow-hidden bg-neutral-950 border border-neutral-800 group"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={(e) => {
        setIsPaused(true);
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const startX = touchStartXRef.current;
        const endX = e.changedTouches[0]?.clientX;
        touchStartXRef.current = null;
        setIsPaused(false);
        if (startX === null || endX === undefined || images.length <= 1) return;
        const delta = endX - startX;
        if (Math.abs(delta) > 36) {
          if (delta < 0) goNext();
          else goPrev();
        }
      }}
    >
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${safeIndex * 100}%)` }}
      >
        {images.map((src, idx) => (
          <div
            key={`${idx}-${src.slice(0, 40)}`}
            className="w-full shrink-0 relative flex items-center justify-center bg-neutral-950"
          >
            <img
              src={src}
              alt={`${altPrefix} ${idx + 1}`}
              draggable={false}
              onError={(e) => {
                const imgEl = e.currentTarget;
                const currentSrc = imgEl.getAttribute('src') || '';
                const step = imgEl.dataset.fallbackStep || '0';
                if (step === '0') {
                  const staticFallback = getStaticPosterFallbackUrl(src) || getStaticPosterFallbackUrl(currentSrc);
                  if (staticFallback && staticFallback !== currentSrc) {
                    imgEl.dataset.fallbackStep = '1';
                    imgEl.src = staticFallback;
                    return;
                  }
                }
                if (step !== '2' && fallbackCacheKey) {
                  imgEl.dataset.fallbackStep = '2';
                  const cached = loadForumImageCache()[fallbackCacheKey];
                  const fallback = cached?.[idx] || cached?.[0];
                  if (fallback && fallback !== currentSrc) {
                    imgEl.src = fallback;
                    return;
                  }
                  const protectedFallback = getStaticPosterFallbackUrl(fallback);
                  if (protectedFallback && protectedFallback !== currentSrc) {
                    imgEl.src = protectedFallback;
                  }
                }
              }}
              className={imgHeightClass}
            />
          </div>
        ))}
      </div>

      {images.length > 1 && (
        <>
          <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/75 text-white text-[11px] font-mono tabular-nums border border-white/15 pointer-events-none">
            {safeIndex + 1} / {images.length}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Poster sebelumnya"
            className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 text-white border border-white/15 flex items-center justify-center cursor-pointer transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Poster berikutnya"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 text-white border border-white/15 flex items-center justify-center cursor-pointer transition-all"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-center gap-1.5 py-2 bg-neutral-950/90 border-t border-neutral-800/80">
            {images.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex(idx);
                }}
                aria-label={`Poster ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  safeIndex === idx ? 'w-6 bg-emerald-400' : 'w-2 bg-neutral-700 hover:bg-neutral-500'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

const FORUM_POSTS_CACHE_KEY = 'geckohub_forum_posts_v1';
const FORUM_POST_IMAGES_CACHE_KEY = 'geckohub_forum_post_images_v1';

function loadForumImageCache(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(FORUM_POST_IMAGES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const list = Array.isArray(v) ? normalizeImageList(v) : normalizeImageList(undefined, v);
      if (list.length > 0) normalized[k] = list;
    }
    return normalized;
  } catch {
    return {};
  }
}

function saveForumImageToCache(postId: string, imageUrls?: string[] | string | null): void {
  if (!postId) return;
  try {
    const cache = loadForumImageCache();
    if (imageUrls === null) {
      if (!(postId in cache)) return;
      delete cache[postId];
    } else {
      const normalized = Array.isArray(imageUrls)
        ? normalizeImageList(imageUrls)
        : normalizeImageList(undefined, imageUrls);
      if (normalized.length === 0) {
        if (!(postId in cache)) return;
        delete cache[postId];
      } else {
        cache[postId] = normalized;
      }
    }

    if (!safeLocalStorageSetItem(FORUM_POST_IMAGES_CACHE_KEY, JSON.stringify(cache))) {
      const entries = Object.entries(cache).slice(-6);
      safeLocalStorageSetItem(FORUM_POST_IMAGES_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
    }
  } catch {}
}

function loadCachedForumPosts(): ForumPost[] {
  try {
    const raw = localStorage.getItem(FORUM_POSTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const deletedSet = new Set(loadDeletedForumPostIds());
    const imageCache = loadForumImageCache();
    return parsed
      .filter((p: ForumPost) => p && typeof p.id === 'string' && !deletedSet.has(p.id))
      .map((p: ForumPost) => {
        const images = resolvePostImages(p, imageCache);
        if (images.length > 0) {
          return { ...p, imageUrl: images[0], imageUrls: images };
        }
        return p;
      });
  } catch {
    return [];
  }
}

function saveCachedForumPosts(posts: ForumPost[]): void {
  try {
    const deletedSet = new Set(loadDeletedForumPostIds());
    const cleanPosts = posts.filter((p) => p && typeof p.id === 'string' && !deletedSet.has(p.id));
    const imageCache = loadForumImageCache();
    const postsWithCompactImages = cleanPosts.map((p) => {
      const allImgs = resolvePostImages(p);
      const hasInlineData = allImgs.some((url) => url.startsWith('data:image/'));
      if (hasInlineData) {
        imageCache[p.id] = allImgs;
        const persistedOnly = allImgs.filter((url) => !url.startsWith('data:image/'));
        const { imageUrl: _omit, imageUrls: _omitList, ...rest } = p;
        return persistedOnly.length > 0
          ? ({ ...rest, imageUrl: persistedOnly[0], imageUrls: persistedOnly } as ForumPost)
          : (rest as ForumPost);
      }
      return p;
    });
    const compactPosts = compactForumPostsForStorage(postsWithCompactImages);
    const imageEntries = Object.entries(imageCache).slice(-10);
    safeLocalStorageSetItem(FORUM_POST_IMAGES_CACHE_KEY, JSON.stringify(Object.fromEntries(imageEntries)));
    safeLocalStorageSetItem(FORUM_POSTS_CACHE_KEY, JSON.stringify(compactPosts));
    saveForumEventsIdbBackup(cleanPosts);
  } catch {}
}

export const DiscussionForumModal: React.FC<DiscussionForumModalProps> = ({
  isOpen,
  onClose,
  currentBreeder,
  users = [],
  onForumActivity,
  onOpenLiveVideo,
  appLanguage,
  externalAdminToken,
  onStaffAuthenticated,
  onStaffLogout
}) => {
  const resolvedLang: AppLanguage = appLanguage ?? getSavedLanguage();
  const [activeTab, setActiveTab] = useState<CommunityTab>('events');
  const [allPosts, setAllPosts] = useState<ForumPost[]>(() => loadCachedForumPosts());
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Real-time Community Group Chat State
  const [chatMessages, setChatMessages] = useState<CommunityChatMessage[]>([]);
  const [chatTranslations, setChatTranslations] = useState<Record<string, string>>({});
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMediaPreview, setChatMediaPreview] = useState<{
    dataUrl: string;
    mediaType: 'image' | 'video';
    fileName: string;
  } | null>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [pickerTab, setPickerTab] = useState<'stickers' | 'emoji'>('stickers');
  const [stickerSearch, setStickerSearch] = useState('');
  const [showStickerSearch, setShowStickerSearch] = useState(false);
  const [customStickers, setCustomStickers] = useState<CartoonStickerItem[]>(() => loadCustomStickers());
  const [isCreateStickerOpen, setIsCreateStickerOpen] = useState(false);
  const [createStickerSourceUrl, setCreateStickerSourceUrl] = useState<string | null>(null);
  const [createStickerShape, setCreateStickerShape] = useState<'diecut' | 'circle' | 'plain'>('diecut');
  const [createStickerFit, setCreateStickerFit] = useState<'cover' | 'contain'>('cover');
  const [createStickerText, setCreateStickerText] = useState('');
  const [createStickerTextColor, setCreateStickerTextColor] = useState<string>('#ffffff');
  const [createStickerPreviewUrl, setCreateStickerPreviewUrl] = useState<string | null>(null);
  const [isSavingCustomSticker, setIsSavingCustomSticker] = useState(false);
  const createStickerFileInputRef = useRef<HTMLInputElement | null>(null);
  const [replyingToMsg, setReplyingToMsg] = useState<CommunityChatMessage | null>(null);
  const [activeBubbleMenuId, setActiveBubbleMenuId] = useState<string | null>(null);
  const [chatMediaZoom, setChatMediaZoom] = useState<{
    url: string;
    type: 'image' | 'video';
  } | null>(null);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);

  // Moderation & Member Status State
  const [myModeration, setMyModeration] = useState<CommunityMemberModeration | null>(null);
  const [moderations, setModerations] = useState<CommunityMemberModeration[]>([]);
  const [chatReports, setChatReports] = useState<CommunityChatReport[]>([]);
  const [pendingReportsCount, setPendingReportsCount] = useState(0);

  // Admin Moderation Modals (Warn / Restrict)
  const [warnTarget, setWarnTarget] = useState<{
    userId: string;
    userName: string;
    userAvatar?: string;
    messageId?: string;
    messagePreview?: string;
  } | null>(null);
  const [warnReason, setWarnReason] = useState('');
  const [isSubmittingMod, setIsSubmittingMod] = useState(false);

  const [restrictTarget, setRestrictTarget] = useState<{
    userId: string;
    userName: string;
    userAvatar?: string;
    currentlyRestricted: boolean;
  } | null>(null);
  const [restrictReason, setRestrictReason] = useState('');

  // Chat Report Modal State
  const [reportChatTarget, setReportChatTarget] = useState<CommunityChatMessage | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatMediaInputRef = useRef<HTMLInputElement | null>(null);
  const chatTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const shouldStickBottomRef = useRef(true);

  // Contest Schedule (Jadwal Kontes) State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [leaderboardEvent, setLeaderboardEvent] = useState<{ id: string; title: string } | null>(null);
  const lastPostsSigRef = useRef<string>('');
  const hasCheckedEventRestoreRef = useRef<boolean>(false);

  // Admin token state synced with parent in-memory staff session
  const [adminToken, setAdminToken] = useState<string | null>(externalAdminToken ?? null);
  const isAdmin = Boolean(adminToken);
  const [showAdminAuthModal, setShowAdminAuthModal] = useState(false);
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminPinError, setAdminPinError] = useState<string | null>(null);
  const [isVerifyingAdmin, setIsVerifyingAdmin] = useState(false);

  // Create / Edit Event (Jadwal Kontes) Modal State
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newImageUrls, setNewImageUrls] = useState<string[]>([]);
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventTime, setNewEventTime] = useState('10:00 - 17:00 WIB');
  const [newEventLocation, setNewEventLocation] = useState('');
  const [newEventQuota, setNewEventQuota] = useState('');
  const [newEventFee, setNewEventFee] = useState('50000');
  const [newEventClasses, setNewEventClasses] = useState(DEFAULT_EVENT_CLASSES.join(', '));
  const [newEventRegistrationInfo, setNewEventRegistrationInfo] = useState('');
  const [newEventJastipEnabled, setNewEventJastipEnabled] = useState(true);
  const [isSubmittingPost, setIsSubmittingPost] = useState(false);
  const [isDeletingEvent, setIsDeletingEvent] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Jastip Kontes Modal State
  const [isJastipModalOpen, setIsJastipModalOpen] = useState(false);
  const [jastipInitialEventId, setJastipInitialEventId] = useState<string | null>(null);

  // Event Registration Wizard Modal State
  const [eventWizardPost, setEventWizardPost] = useState<ForumPost | null>(null);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [regName, setRegName] = useState('');
  const [regFarmName, setRegFarmName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regGeckos, setRegGeckos] = useState<ForumEventGeckoEntry[]>([]);
  const [regPaymentMethod, setRegPaymentMethod] = useState<EventPaymentMethod>('qris');
  const [regBankName, setRegBankName] = useState<EventBankName>('BCA');
  const [regSenderAccount, setRegSenderAccount] = useState('');
  const [regPaymentProof, setRegPaymentProof] = useState<string | undefined>(undefined);
  const [regPaymentProofName, setRegPaymentProofName] = useState<string | undefined>(undefined);
  const [regError, setRegError] = useState<string | null>(null);
  const [isSubmittingReg, setIsSubmittingReg] = useState(false);
  const [copiedBankNo, setCopiedBankNo] = useState(false);

  // E-Ticket, Status Pembayaran & Re-Upload Modal State
  const [ticketModalRef, setTicketModalRef] = useState<{ postId: string; userId: string } | null>(null);
  const [copiedTicketCode, setCopiedTicketCode] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isCancellingReg, setIsCancellingReg] = useState(false);
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);
  const [verifyBarcodeValue, setVerifyBarcodeValue] = useState<string | null>(null);
  const [adminCheckInCode, setAdminCheckInCode] = useState('');
  const [reuploadMethod, setReuploadMethod] = useState<EventPaymentMethod>('qris');
  const [reuploadBankName, setReuploadBankName] = useState<EventBankName>('BCA');
  const [reuploadSenderAccount, setReuploadSenderAccount] = useState('');
  const [reuploadProof, setReuploadProof] = useState<string | undefined>(undefined);
  const [reuploadProofName, setReuploadProofName] = useState<string | undefined>(undefined);
  const [reuploadError, setReuploadError] = useState<string | null>(null);
  const [isSubmittingReupload, setIsSubmittingReupload] = useState(false);
  const [isDownloadingTicket, setIsDownloadingTicket] = useState(false);
  const [proofZoomUrl, setProofZoomUrl] = useState<string | null>(null);
  const [resubmitTargetGeckoId, setResubmitTargetGeckoId] = useState<string | null>(null);
  const [resubmitTop, setResubmitTop] = useState<string | undefined>(undefined);
  const [resubmitSide, setResubmitSide] = useState<string | undefined>(undefined);
  const [resubmitFront, setResubmitFront] = useState<string | undefined>(undefined);
  const [resubmitNote, setResubmitNote] = useState('');
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [isSubmittingResubmit, setIsSubmittingResubmit] = useState(false);

  // Comment & Reply inputs inside Event Detail View
  const [commentText, setCommentText] = useState('');
  const [replyingToCommentId, setReplyingToCommentId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  }, []);

  // Resolve current caller identity from existing GeckoHub.id auth
  const callerIdentity = useMemo(() => {
    if (currentBreeder) {
      const uid =
        resolveUserId(
          undefined,
          [currentBreeder.uniqueCode, currentBreeder.farmName, currentBreeder.name, currentBreeder.phone],
          users
        ) || `breeder-${currentBreeder.uniqueCode || currentBreeder.farmName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      const matchedUser = users.find((u) => u.id === uid);
      const isOfficialFarm = (currentBreeder.farmName || '').toLowerCase().includes('geckohub');
      return {
        userId: uid,
        name: currentBreeder.name || currentBreeder.farmName,
        farmName: currentBreeder.farmName,
        phone: currentBreeder.phone,
        avatar: isOfficialFarm ? GECKOHUB_LOGO_URL : (currentBreeder.avatar || matchedUser?.avatar),
        role: 'breeder' as const
      };
    }
    return {
      userId: 'usr-admin-1',
      name: 'Admin GeckoHub',
      farmName: 'GeckoHub.Id',
      phone: '081299990001',
      avatar: GECKOHUB_LOGO_URL as string | undefined,
      role: 'admin' as const
    };
  }, [currentBreeder, users]);

  const buildAuthHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = {
        'x-user-id': callerIdentity.userId
      };
      if (includeJson) {
        headers['Content-Type'] = 'application/json';
      }
      if (adminToken) {
        headers['x-admin-token'] = adminToken;
      }
      return headers;
    },
    [adminToken, callerIdentity.userId]
  );

  const scrollChatToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    requestAnimationFrame(() => {
      chatEndRef.current?.scrollIntoView({ behavior });
      shouldStickBottomRef.current = true;
      setShowScrollBottomBtn(false);
    });
  }, []);

  const fetchChatData = useCallback(
    async (silent = false) => {
      if (!silent) {
        setIsChatLoading(true);
        setChatError(null);
      }
      try {
        const res = await fetch('/api/community-chat/messages', {
          headers: buildAuthHeaders()
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Gagal memuat percakapan komunitas.');
        }
        const incoming: CommunityChatMessage[] = Array.isArray(data.messages) ? data.messages : [];
        setChatMessages(incoming);
        setMyModeration(data.myModeration || null);
        if (Array.isArray(data.moderations)) {
          setModerations(data.moderations);
        }
        if (Array.isArray(data.reports)) {
          setChatReports(data.reports);
        }
        setPendingReportsCount(Number(data.pendingReportsCount || 0));
      } catch (err: any) {
        if (!silent) {
          setChatError(err?.message || 'Gagal terhubung ke server chat komunitas.');
        }
      } finally {
        if (!silent) setIsChatLoading(false);
      }
    },
    [buildAuthHeaders]
  );

  const fetchForumData = useCallback(
    async (silent = false) => {
      if (!silent) {
        setIsLoading(true);
        setErrorMsg(null);
      }
      try {
        const res = await fetch('/api/forum/posts?category=event', {
          headers: buildAuthHeaders()
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Gagal memuat jadwal kontes.');
        }
        const rawServerPosts: ForumPost[] = Array.isArray(data.posts) ? data.posts : [];
        const serverDeletedSet = new Set(
          (Array.isArray(data.deletedPostIds) ? data.deletedPostIds : []).map((id: unknown) =>
            String(id || '').trim()
          )
        );
        const mergedDeleted = await applyServerForumSyncMeta(
          data.deletedPostIds,
          data.contestParticipantsResetAt
        );
        let deletedSet = new Set(mergedDeleted);
        const hasServerRollbackResurrection = rawServerPosts.some(
          (p) => p && typeof p.id === 'string' && deletedSet.has(p.id)
        );
        const hasUnsyncedLocalDeletions = mergedDeleted.some((id) => !serverDeletedSet.has(id));
        let serverPosts: ForumPost[] = rawServerPosts.filter(
          (p) => p && typeof p.id === 'string' && !deletedSet.has(p.id)
        );

        const imageCache = loadForumImageCache();
        const shouldCheckRestore =
          !hasCheckedEventRestoreRef.current ||
          serverPosts.length === 0 ||
          (Boolean(adminToken) && (hasServerRollbackResurrection || hasUnsyncedLocalDeletions));
        hasCheckedEventRestoreRef.current = true;

        if (shouldCheckRestore) {
          const mergedCachedPosts = (await loadMergedCachedForumPosts()).filter(
            (p) => p.category === 'event' && !deletedSet.has(p.id)
          );
          const needsRestoreOrDeletionSync =
            (mergedCachedPosts.length > 0 &&
              (serverPosts.length === 0 || hasForumEventsRestoreNeeded(mergedCachedPosts, serverPosts))) ||
            (Boolean(adminToken) && (hasServerRollbackResurrection || hasUnsyncedLocalDeletions));

          if (needsRestoreOrDeletionSync) {
            try {
              const postsToRestore = mergedCachedPosts.map((p) => {
                const imgs = resolvePostImages(p, imageCache);
                return {
                  ...p,
                  imageUrl: imgs[0],
                  imageUrls: imgs.length > 0 ? imgs : undefined
                };
              });
              const restoreRes = await fetch('/api/forum/posts/restore', {
                method: 'POST',
                headers: buildAuthHeaders(true),
                body: JSON.stringify({
                  posts: postsToRestore,
                  ...(adminToken && mergedDeleted.length > 0 ? { deletedPostIds: mergedDeleted } : {})
                })
              });
              if (restoreRes.ok) {
                const restoreData = await restoreRes.json();
                if (restoreData.success && Array.isArray(restoreData.posts)) {
                  const nextDeleted = await applyServerForumSyncMeta(
                    restoreData.deletedPostIds,
                    restoreData.contestParticipantsResetAt
                  );
                  deletedSet = new Set(nextDeleted);
                  serverPosts = restoreData.posts.filter(
                    (p: ForumPost) => p.category === 'event' && !deletedSet.has(p.id)
                  );
                } else if (serverPosts.length === 0) {
                  serverPosts = postsToRestore.filter((p) => !deletedSet.has(p.id));
                }
              } else if (serverPosts.length === 0) {
                serverPosts = postsToRestore.filter((p) => !deletedSet.has(p.id));
              }
            } catch {
              if (serverPosts.length === 0) {
                serverPosts = mergedCachedPosts.filter((p) => !deletedSet.has(p.id));
              }
            }
          }
        }

        const mergedPosts = serverPosts
          .filter((p) => p && typeof p.id === 'string' && !deletedSet.has(p.id))
          .map((p) => {
            const imgs = resolvePostImages(p, imageCache);
            if (imgs.length > 0) {
              return { ...p, imageUrl: imgs[0], imageUrls: imgs };
            }
            return p;
          });

        const sig = JSON.stringify(mergedPosts);
        if (sig !== lastPostsSigRef.current) {
          lastPostsSigRef.current = sig;
          setAllPosts(mergedPosts);
          saveCachedForumPosts(mergedPosts);
        }
      } catch (err: any) {
        if (!silent) {
          const cached = loadCachedForumPosts().filter((p) => p.category === 'event');
          if (cached.length > 0) {
            setAllPosts(cached);
          } else {
            setErrorMsg(err?.message || 'Gagal terhubung ke server GeckoHub Community.');
          }
        }
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [buildAuthHeaders]
  );

  // Initial Load + Real-Time WebSocket Connection (Auto-Reconnect + Delta Sync)
  useEffect(() => {
    if (!isOpen) return;
    fetchChatData(false);
    fetchForumData(false);

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingInterval: ReturnType<typeof setInterval> | null = null;
    let closedByEffect = false;
    let attempt = 0;

    const connectWs = () => {
      if (closedByEffect) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/community-chat`;

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        setWsConnected(false);
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        attempt = 0;
        setWsConnected(true);
        // Resync on connect/reconnect to prevent missed messages
        fetchChatData(true);
        pingInterval = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: 'ping' }));
            } catch {}
          }
        }, 25000);
      };

      ws.onmessage = (evt) => {
        try {
          const payload = JSON.parse(String(evt.data || ''));
          if (payload?.type === 'chat:created' && payload.message) {
            const incomingMsg: CommunityChatMessage = payload.message;
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === incomingMsg.id)) return prev;
              return [...prev, incomingMsg];
            });
            if (
              shouldStickBottomRef.current ||
              incomingMsg.senderId === callerIdentity.userId
            ) {
              setTimeout(() => scrollChatToBottom('smooth'), 40);
            }
            onForumActivity?.();
          } else if (payload?.type === 'chat:deleted' && payload.messageId) {
            setChatMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
          } else if (payload?.type === 'moderation:updated' && payload.moderation) {
            const mod: CommunityMemberModeration = payload.moderation;
            if (payload.userId === callerIdentity.userId) {
              setMyModeration(mod);
            }
            setModerations((prev) => {
              const exists = prev.some((m) => m.userId === mod.userId);
              if (!exists) return [mod, ...prev];
              return prev.map((m) => (m.userId === mod.userId ? mod : m));
            });
          } else if (payload?.type === 'report:updated') {
            if (typeof payload.pendingReportsCount === 'number') {
              setPendingReportsCount(payload.pendingReportsCount);
            }
            if (isAdmin) {
              fetchChatData(true);
            }
          }
        } catch {
          // Ignore invalid frames
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        if (!closedByEffect) {
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose will trigger reconnect
      };
    };

    const scheduleReconnect = () => {
      if (closedByEffect) return;
      attempt += 1;
      const delay = Math.min(10000, 1000 * Math.pow(2, Math.min(attempt - 1, 3)));
      reconnectTimer = setTimeout(connectWs, delay);
    };

    connectWs();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchChatData(true);
        fetchForumData(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      closedByEffect = true;
      setWsConnected(false);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingInterval) clearInterval(pingInterval);
      if (ws) {
        try {
          ws.close();
        } catch {}
      }
    };
  }, [isOpen, callerIdentity.userId, isAdmin, fetchChatData, fetchForumData, onForumActivity, scrollChatToBottom]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'chat' || chatMessages.length === 0) return;
    if (shouldStickBottomRef.current) {
      scrollChatToBottom('auto');
    }
  }, [isOpen, activeTab, chatMessages.length, scrollChatToBottom]);

  // Translate community chat messages inline when English language is active
  useEffect(() => {
    if (!isOpen || activeTab !== 'chat' || resolvedLang !== 'en' || chatMessages.length === 0) {
      return;
    }

    const pendingItems = chatMessages
      .filter((m) => Boolean(m.text && m.text.trim()))
      .filter((m) => {
        const key = `${resolvedLang}:${m.id}:${m.text}`;
        if (chatTranslations[key]) return false;
        const quick = getQuickChatTranslation(m.text || '');
        if (quick) return false;
        return true;
      })
      .map((m) => ({ id: m.id, text: (m.text || '').trim() }));

    if (pendingItems.length === 0) return;

    let cancelled = false;
    fetch('/api/community-chat/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: pendingItems, targetLang: resolvedLang })
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.success || !data.translations) return;
        setChatTranslations((prev) => {
          const next = { ...prev };
          for (const item of pendingItems) {
            const translated = data.translations[item.id];
            if (typeof translated === 'string' && translated.trim()) {
              next[`${resolvedLang}:${item.id}:${item.text}`] = translated.trim();
            }
          }
          return next;
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, resolvedLang, chatMessages, chatTranslations]);

  useEffect(() => {
    if (externalAdminToken !== undefined && externalAdminToken !== adminToken) {
      setAdminToken(externalAdminToken);
    }
  }, [externalAdminToken, adminToken]);

  // Filter & Search Contest Events (Jadwal Kontes)
  const eventPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPosts.filter((post) => {
      if (post.category !== 'event') return false;
      if (q) {
        const hay = `${post.title} ${post.content} ${post.authorName} ${post.authorFarmName || ''} ${post.eventLocation || ''} ${post.eventType || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allPosts, searchQuery]);

  const selectedPost = useMemo(
    () => allPosts.find((p) => p.id === selectedPostId) || null,
    [allPosts, selectedPostId]
  );

  const renderCustomStickerDataUrl = useCallback(
    (
      sourceUrl: string,
      shape: 'diecut' | 'circle' | 'plain',
      fit: 'cover' | 'contain',
      caption: string,
      captionColor: string
    ): Promise<string> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const size = 384;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas tidak tersedia.'));
            return;
          }
          ctx.clearRect(0, 0, size, size);

          const pad = shape === 'diecut' || shape === 'circle' ? 14 : 6;
          const innerSize = size - pad * 2;
          const radius = shape === 'circle' ? innerSize / 2 : 52;

          const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.arcTo(x + w, y, x + w, y + h, r);
            ctx.arcTo(x + w, y + h, x, y + h, r);
            ctx.arcTo(x, y + h, x, y, r);
            ctx.arcTo(x, y, x + w, y, r);
            ctx.closePath();
          };

          // White die-cut backing
          if (shape === 'circle') {
            ctx.save();
            ctx.beginPath();
            ctx.arc(size / 2, size / 2, innerSize / 2 + 8, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.restore();
          } else if (shape === 'diecut') {
            ctx.save();
            drawRoundedRect(pad - 8, pad - 8, innerSize + 16, innerSize + 16, radius + 6);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.restore();
          }

          // Clip area for photo
          ctx.save();
          if (shape === 'circle') {
            ctx.beginPath();
            ctx.arc(size / 2, size / 2, innerSize / 2, 0, Math.PI * 2);
            ctx.closePath();
          } else {
            drawRoundedRect(pad, pad, innerSize, innerSize, radius);
          }
          ctx.clip();

          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(pad, pad, innerSize, innerSize);

          const iw = img.naturalWidth || img.width || 1;
          const ih = img.naturalHeight || img.height || 1;
          const scale =
            fit === 'cover'
              ? Math.max(innerSize / iw, innerSize / ih)
              : Math.min(innerSize / iw, innerSize / ih);
          const dw = iw * scale;
          const dh = ih * scale;
          const dx = pad + (innerSize - dw) / 2;
          const dy = pad + (innerSize - dh) / 2;
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.restore();

          // Optional sticker caption
          const cleanCaption = caption.trim().slice(0, 24);
          if (cleanCaption) {
            const hex = (captionColor || '#ffffff').replace('#', '');
            const r = parseInt(hex.slice(0, 2), 16) || 0;
            const g = parseInt(hex.slice(2, 4), 16) || 0;
            const b = parseInt(hex.slice(4, 6), 16) || 0;
            const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            ctx.save();
            ctx.font = '800 34px Inter, system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 10;
            ctx.strokeStyle = luminance < 0.35 ? '#ffffff' : '#090d10';
            ctx.strokeText(cleanCaption, size / 2, size - 26, size - 48);
            ctx.fillStyle = captionColor || '#ffffff';
            ctx.fillText(cleanCaption, size / 2, size - 26, size - 48);
            ctx.restore();
          }

          try {
            const webp = canvas.toDataURL('image/webp', 0.88);
            if (webp.startsWith('data:image/webp')) {
              resolve(webp);
              return;
            }
          } catch {}
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => reject(new Error('Gagal memuat gambar untuk stiker.'));
        img.src = sourceUrl;
      });
    },
    []
  );

  useEffect(() => {
    if (!isCreateStickerOpen || !createStickerSourceUrl) {
      setCreateStickerPreviewUrl(null);
      return;
    }
    let cancelled = false;
    renderCustomStickerDataUrl(
      createStickerSourceUrl,
      createStickerShape,
      createStickerFit,
      createStickerText,
      createStickerTextColor
    )
      .then((url) => {
        if (!cancelled) setCreateStickerPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setCreateStickerPreviewUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [
    isCreateStickerOpen,
    createStickerSourceUrl,
    createStickerShape,
    createStickerFit,
    createStickerText,
    createStickerTextColor,
    renderCustomStickerDataUrl
  ]);

  if (!isOpen) return null;

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPinError(null);
    setIsVerifyingAdmin(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: adminPinInput.trim() })
      });
      const data = await res.json();
      const nextToken = data.adminToken || data.token;
      if (!res.ok || !data.success || !nextToken) {
        setAdminPinError(data.error || 'PIN Admin tidak valid.');
        return;
      }
      setAdminToken(nextToken);
      onStaffAuthenticated?.({
        role: 'admin',
        token: nextToken,
        actorName: 'Admin Utama'
      });
      setAdminPinInput('');
      setShowAdminAuthModal(false);
      showToast('Mode Admin GeckoHub Community aktif.');
    } catch {
      setAdminPinError('Gagal memverifikasi PIN Admin.');
    } finally {
      setIsVerifyingAdmin(false);
    }
  };

  const handleLogoutAdmin = () => {
    setAdminToken(null);
    onStaffLogout?.();
    if (activeTab === 'moderasi') {
      setActiveTab('chat');
    }
    showToast('Keluar dari Mode Admin.');
  };

  const handleSelectChatMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|ogg)$/i.test(file.name);
    const isImage =
      file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(file.name);

    if (!isVideo && !isImage) {
      showToast('Format file harus berupa foto (JPG/PNG/WEBP/GIF) atau video (MP4/WEBM/MOV).');
      return;
    }

    if (isVideo) {
      if (file.size > 25 * 1024 * 1024) {
        showToast('Ukuran video maksimal 25 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => showToast('Gagal membaca file video.');
      reader.onload = () => {
        setChatMediaPreview({
          dataUrl: String(reader.result || ''),
          mediaType: 'video',
          fileName: file.name
        });
      };
      reader.readAsDataURL(file);
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      showToast('Ukuran foto maksimal 15 MB.');
      return;
    }

    if (file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')) {
      const reader = new FileReader();
      reader.onerror = () => showToast('Gagal membaca file GIF.');
      reader.onload = () => {
        setChatMediaPreview({
          dataUrl: String(reader.result || ''),
          mediaType: 'image',
          fileName: file.name
        });
      };
      reader.readAsDataURL(file);
      return;
    }

    try {
      const compressed = await compressImageFile(file);
      setChatMediaPreview({
        dataUrl: compressed,
        mediaType: 'image',
        fileName: file.name
      });
    } catch (err: any) {
      showToast(err?.message || 'Gagal memproses foto.');
    }
  };

  const handleSendChatMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSendingChat) return;
    if (myModeration?.isRestricted && !isAdmin) {
      showToast('Akun Anda sedang dibatasi oleh Admin.');
      return;
    }
    const cleanText = chatInput.trim();
    if (!cleanText && !chatMediaPreview) return;

    setIsSendingChat(true);
    setShowEmojiPicker(false);
    try {
      const res = await fetch('/api/community-chat/messages', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          senderId: callerIdentity.userId,
          senderName: callerIdentity.name,
          senderFarmName: callerIdentity.farmName,
          senderAvatar: callerIdentity.avatar,
          senderRole: callerIdentity.role,
          text: cleanText,
          mediaDataUrl: chatMediaPreview?.dataUrl,
          mediaFileName: chatMediaPreview?.fileName,
          replyTo: replyingToMsg
            ? {
                id: replyingToMsg.id,
                senderName: resolveAuthorDisplayName(
                  replyingToMsg.senderFarmName,
                  replyingToMsg.senderName
                ),
                textPreview:
                  replyingToMsg.text?.slice(0, 90) ||
                  (replyingToMsg.mediaType === 'video' ? 'Video' : 'Foto'),
                mediaType: replyingToMsg.mediaType
              }
            : undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (res.status === 403) {
          fetchChatData(true);
        }
        showToast(data.error || 'Gagal mengirim pesan.');
        return;
      }

      if (data.message) {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === data.message.id)) return prev;
          return [...prev, data.message];
        });
      }
      setChatInput('');
      setChatMediaPreview(null);
      setReplyingToMsg(null);
      scrollChatToBottom('smooth');
      onForumActivity?.();
    } catch {
      showToast('Gagal terhubung ke server saat mengirim pesan.');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleSelectCreateStickerFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(
        resolvedLang === 'en'
          ? 'Please choose an image file to create a sticker.'
          : 'Pilih file foto atau gambar untuk membuat stiker.'
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast(
        resolvedLang === 'en' ? 'Maximum image size is 10 MB.' : 'Ukuran gambar maksimal 10 MB.'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCreateStickerSourceUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteCustomSticker = (stickerId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCustomStickers((prev) => {
      const next = prev.filter((s) => s.id !== stickerId);
      saveCustomStickersToStorage(next);
      return next;
    });
    showToast(resolvedLang === 'en' ? 'Custom sticker deleted.' : 'Stiker kustom dihapus.');
  };

  const handleSendSticker = async (sticker: Pick<CartoonStickerItem, 'id' | 'label' | 'src' | 'isCustom'>) => {
    if (isSendingChat) return;
    if (myModeration?.isRestricted && !isAdmin) {
      showToast('Akun Anda sedang dibatasi oleh Admin.');
      return;
    }
    setIsSendingChat(true);
    setShowEmojiPicker(false);
    try {
      const isDataUrl = sticker.src.startsWith('data:image/');
      const res = await fetch('/api/community-chat/messages', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          senderId: callerIdentity.userId,
          senderName: callerIdentity.name,
          senderFarmName: callerIdentity.farmName,
          senderAvatar: callerIdentity.avatar,
          senderRole: callerIdentity.role,
          text: '',
          ...(isDataUrl
            ? {
                mediaDataUrl: sticker.src,
                mediaFileName: `geckohub-sticker:${(sticker.label || 'Custom').slice(0, 28)}`
              }
            : {
                stickerUrl: sticker.src,
                stickerLabel: sticker.label
              }),
          replyTo: replyingToMsg
            ? {
                id: replyingToMsg.id,
                senderName: resolveAuthorDisplayName(
                  replyingToMsg.senderFarmName,
                  replyingToMsg.senderName
                ),
                textPreview:
                  replyingToMsg.text?.slice(0, 90) ||
                  (replyingToMsg.mediaFileName?.startsWith('geckohub-sticker:')
                    ? 'Stiker GeckoHub.Id'
                    : replyingToMsg.mediaType === 'video'
                    ? 'Video'
                    : 'Foto'),
                mediaType: replyingToMsg.mediaType
              }
            : undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (res.status === 403) {
          fetchChatData(true);
        }
        showToast(data.error || 'Gagal mengirim stiker.');
        return;
      }
      if (data.message) {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === data.message.id)) return prev;
          return [...prev, data.message];
        });
      }
      setReplyingToMsg(null);
      scrollChatToBottom('smooth');
      onForumActivity?.();
    } catch {
      showToast('Gagal terhubung ke server saat mengirim stiker.');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleDeleteChatMessage = async (messageId: string) => {
    setActiveBubbleMenuId(null);
    try {
      const res = await fetch(`/api/community-chat/messages/${messageId}`, {
        method: 'DELETE',
        headers: buildAuthHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Gagal menghapus pesan.');
        return;
      }
      setChatMessages((prev) => prev.filter((m) => m.id !== messageId));
      showToast('Pesan dihapus.');
    } catch {
      showToast('Gagal menghapus pesan.');
    }
  };

  const handleSubmitWarnMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warnTarget || !warnReason.trim() || isSubmittingMod) return;
    setIsSubmittingMod(true);
    try {
      const res = await fetch('/api/community-chat/moderate/warn', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          userId: warnTarget.userId,
          userName: warnTarget.userName,
          userAvatar: warnTarget.userAvatar,
          reason: warnReason.trim(),
          messageId: warnTarget.messageId,
          messagePreview: warnTarget.messagePreview
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Gagal mengirim peringatan.');
        return;
      }
      if (data.moderation) {
        setModerations((prev) => {
          const exists = prev.some((m) => m.userId === data.moderation.userId);
          return exists
            ? prev.map((m) => (m.userId === data.moderation.userId ? data.moderation : m))
            : [data.moderation, ...prev];
        });
      }
      setWarnTarget(null);
      setWarnReason('');
      showToast(`Peringatan resmi dikirim ke ${warnTarget.userName}.`);
    } catch {
      showToast('Gagal menghubungi server.');
    } finally {
      setIsSubmittingMod(false);
    }
  };

  const handleSubmitRestrictMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restrictTarget || isSubmittingMod) return;
    const nextRestricted = !restrictTarget.currentlyRestricted;
    setIsSubmittingMod(true);
    try {
      const res = await fetch('/api/community-chat/moderate/restrict', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          userId: restrictTarget.userId,
          userName: restrictTarget.userName,
          userAvatar: restrictTarget.userAvatar,
          isRestricted: nextRestricted,
          reason: nextRestricted ? restrictReason.trim() : undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Gagal memperbarui status pembatasan.');
        return;
      }
      if (data.moderation) {
        setModerations((prev) => {
          const exists = prev.some((m) => m.userId === data.moderation.userId);
          return exists
            ? prev.map((m) => (m.userId === data.moderation.userId ? data.moderation : m))
            : [data.moderation, ...prev];
        });
      }
      setRestrictTarget(null);
      setRestrictReason('');
      showToast(
        nextRestricted
          ? `${restrictTarget.userName} dibatasi dari mengirim pesan.`
          : `Pembatasan ${restrictTarget.userName} telah dicabut.`
      );
    } catch {
      showToast('Gagal menghubungi server.');
    } finally {
      setIsSubmittingMod(false);
    }
  };

  const handleSubmitChatReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportChatTarget || !reportReason.trim() || isSubmittingReport) return;
    setIsSubmittingReport(true);
    try {
      const res = await fetch('/api/community-chat/reports', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          messageId: reportChatTarget.id,
          reporterId: callerIdentity.userId,
          reporterName: callerIdentity.farmName || callerIdentity.name,
          reason: reportReason.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Gagal mengirim laporan.');
        return;
      }
      setReportChatTarget(null);
      setReportReason('');
      showToast('Laporan pesan dikirim ke Admin Utama.');
    } catch {
      showToast('Gagal mengirim laporan.');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleResolveChatReport = async (
    reportId: string,
    action: 'delete_message' | 'resolve' | 'dismiss'
  ) => {
    try {
      const res = await fetch(`/api/community-chat/reports/${reportId}`, {
        method: 'PATCH',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Gagal menangani laporan.');
        return;
      }
      await fetchChatData(true);
      showToast(
        action === 'delete_message'
          ? 'Pesan dihapus dan laporan diselesaikan.'
          : action === 'dismiss'
          ? 'Laporan diabaikan.'
          : 'Laporan ditandai selesai.'
      );
    } catch {
      showToast('Gagal menghubungi server.');
    }
  };

  const handleOpenEventComposer = () => {
    setEditingPostId(null);
    setNewTitle('');
    setNewContent('');
    setNewImageUrls([]);
    setNewEventDate('');
    setNewEventTime('10:00 - 17:00 WIB');
    setNewEventLocation('');
    setNewEventQuota('');
    setNewEventFee('50000');
    setNewEventClasses(DEFAULT_EVENT_CLASSES.join(', '));
    setNewEventRegistrationInfo('');
    setNewEventJastipEnabled(true);
    setIsComposerOpen(true);
  };

  const handleOpenEditEvent = (post: ForumPost) => {
    setEditingPostId(post.id);
    setNewTitle(post.title);
    setNewContent(post.content);
    setNewImageUrls(resolvePostImages(post, loadForumImageCache()));
    setNewEventDate(post.eventDate || '');
    setNewEventTime(post.eventTime || '10:00 - 17:00 WIB');
    setNewEventLocation(post.eventLocation || '');
    setNewEventQuota(post.eventQuota ? String(post.eventQuota) : '');
    setNewEventFee(String(getEventFeePerEntry(post)));
    setNewEventClasses(getEventClasses(post).join(', '));
    setNewEventRegistrationInfo(post.eventRegistrationInfo || '');
    setNewEventJastipEnabled(post.jastipEnabled !== false);
    setIsComposerOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const compressedList = await Promise.all(files.map((file) => compressImageFile(file)));
      const validList = compressedList.filter((item) => typeof item === 'string' && item.trim());
      if (validList.length > 0) {
        setNewImageUrls((prev) => [...prev, ...validList]);
      }
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengunggah gambar.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    setIsSubmittingPost(true);
    try {
      const payload: Record<string, any> = {
        category: 'event',
        title: newTitle.trim(),
        content: newContent.trim(),
        authorId: callerIdentity.userId,
        authorName: callerIdentity.name,
        authorFarmName: callerIdentity.farmName,
        authorAvatar: callerIdentity.avatar,
        authorRole: callerIdentity.role,
        imageUrls: newImageUrls,
        imageUrl: newImageUrls.length === 0 && editingPostId ? null : newImageUrls[0],
        eventDate: newEventDate.trim(),
        eventTime: newEventTime.trim(),
        eventLocation: newEventLocation.trim(),
        eventQuota: newEventQuota.trim() ? Number(newEventQuota) : undefined,
        eventFee: newEventFee.trim() !== '' ? Math.max(0, Number(newEventFee)) : 50000,
        eventClasses: newEventClasses
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        eventRegistrationInfo: newEventRegistrationInfo.trim() || undefined,
        jastipEnabled: newEventJastipEnabled
      };

      const url = editingPostId ? `/api/forum/posts/${editingPostId}` : '/api/forum/posts';
      const method = editingPostId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: buildAuthHeaders(true),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Gagal menyimpan jadwal kontes.');
        return;
      }

      const savedPost: ForumPost | undefined = data.post;
      if (savedPost) {
        const savedImages = resolvePostImages(savedPost);
        const hasInlineData = newImageUrls.some((u) => u.startsWith('data:image/'));
        if (hasInlineData && savedImages.length === 0) {
          saveForumImageToCache(savedPost.id, newImageUrls);
        } else if (editingPostId && newImageUrls.length === 0) {
          saveForumImageToCache(savedPost.id, null);
        } else if (savedImages.length > 0) {
          saveForumImageToCache(savedPost.id, savedImages);
        }
      }

      setIsComposerOpen(false);
      setEditingPostId(null);
      await fetchForumData(true);
      onForumActivity?.();
      showToast(editingPostId ? 'Jadwal kontes berhasil diperbarui.' : 'Jadwal kontes berhasil ditambahkan.');
    } catch {
      showToast('Terjadi kesalahan jaringan saat menyimpan jadwal kontes.');
    } finally {
      setIsSubmittingPost(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!editingPostId || isDeletingEvent) return;
    if (editingPostId === PROTECTED_EVENT_ID) {
      showToast('Poster dan event Road To Geckophoria dipertahankan permanen.');
      return;
    }
    setIsDeletingEvent(true);
    try {
      const res = await fetch(`/api/forum/posts/${editingPostId}`, {
        method: 'DELETE',
        headers: buildAuthHeaders()
      });
      const data = await res.json().catch(() => null);
      if (res.status === 403) {
        showToast(data?.error || 'Sesi Admin berakhir. Silakan verifikasi ulang PIN Admin.');
        setShowAdminAuthModal(true);
        return;
      }
      if (!res.ok && res.status !== 404) {
        showToast(data?.error || 'Gagal menghapus event.');
        return;
      }
      const deletedId = editingPostId;
      saveForumImageToCache(deletedId, null);
      await markForumPostDeletedLocally(deletedId);
      setAllPosts((prev) => {
        const next = prev.filter((p) => p.id !== deletedId);
        saveCachedForumPosts(next);
        return next;
      });
      if (selectedPostId === deletedId) {
        setSelectedPostId(null);
      }
      setIsComposerOpen(false);
      setEditingPostId(null);
      onForumActivity?.();
      showToast('Event berhasil dihapus permanen.');
    } catch {
      showToast('Terjadi kesalahan jaringan saat menghapus event.');
    } finally {
      setIsDeletingEvent(false);
    }
  };

  const updatePostInState = (updated: ForumPost) => {
    setAllPosts((prev) => {
      const next = prev.map((p) => (p.id === updated.id ? updated : p));
      saveCachedForumPosts(next);
      return next;
    });
  };

  const createEmptyGeckoEntry = (post: ForumPost): ForumEventGeckoEntry => ({
    id: `gentry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    geckoName: '',
    species: 'Leopard Gecko',
    morph: '',
    sex: 'Male',
    weight: '',
    age: '',
    eventClass: getEventClasses(post)[0] || 'Open Class'
  });

  const handleOpenEventRegistration = (post: ForumPost, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const existing = post.eventParticipants?.find((p) => p.userId === callerIdentity.userId);
    if (existing) {
      setReuploadMethod(existing.paymentMethod || 'qris');
      setReuploadBankName(existing.bankName || 'BCA');
      setReuploadSenderAccount(existing.paymentAccountSender || '');
      setReuploadProof(undefined);
      setReuploadProofName(undefined);
      setReuploadError(null);
      setTicketModalRef({ postId: post.id, userId: existing.userId });
      return;
    }
    setEventWizardPost(post);
    setWizardStep(1);
    setRegName(currentBreeder ? (callerIdentity.name || '') : '');
    setRegFarmName(currentBreeder ? (callerIdentity.farmName || '') : '');
    setRegPhone(currentBreeder && callerIdentity.phone && callerIdentity.phone !== '-' ? callerIdentity.phone : '');
    setRegCity(currentBreeder?.location || '');
    setRegGeckos([createEmptyGeckoEntry(post)]);
    setRegPaymentMethod('qris');
    setRegBankName('BCA');
    setRegSenderAccount('');
    setRegPaymentProof(undefined);
    setRegPaymentProofName(undefined);
    setRegError(null);
  };

  const handleGeckoPhotoUpload = async (entryId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setRegGeckos((prev) => prev.map((g) => (g.id === entryId ? { ...g, photoUrl: compressed } : g)));
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengunggah foto gecko.');
    } finally {
      e.target.value = '';
    }
  };

  const handleGeckoAnglePhotoUpload = async (
    entryId: string,
    angle: 'top' | 'side' | 'front',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setRegGeckos((prev) =>
        prev.map((g) => {
          if (g.id !== entryId) return g;
          if (angle === 'top') return { ...g, photoTopUrl: compressed, photoUrl: compressed };
          if (angle === 'side') return { ...g, photoSideUrl: compressed };
          return { ...g, photoFrontUrl: compressed };
        })
      );
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengunggah foto sudut screening.');
    } finally {
      e.target.value = '';
    }
  };

  const handleResubmitAngleUpload = async (
    angle: 'top' | 'side' | 'front',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      if (angle === 'top') setResubmitTop(compressed);
      else if (angle === 'side') setResubmitSide(compressed);
      else setResubmitFront(compressed);
      setResubmitError(null);
    } catch (err: any) {
      setResubmitError(err?.message || 'Gagal memproses foto perbaikan.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmitScreeningResubmit = async (postId: string, geckoId: string) => {
    if (isSubmittingResubmit) return;
    if (!resubmitTop && !resubmitSide && !resubmitFront) {
      setResubmitError('Unggah minimal 1 foto perbaikan (Tampak Atas, Samping, atau Depan).');
      return;
    }
    setIsSubmittingResubmit(true);
    setResubmitError(null);
    try {
      const res = await fetch(
        `/api/forum/posts/${encodeURIComponent(postId)}/geckos/${encodeURIComponent(geckoId)}/resubmit-photo`,
        {
          method: 'POST',
          headers: buildAuthHeaders(true),
          body: JSON.stringify({
            userId: callerIdentity.userId,
            photoTopUrl: resubmitTop,
            photoSideUrl: resubmitSide,
            photoFrontUrl: resubmitFront,
            participantNote: resubmitNote.trim() || undefined
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success || !data.post) {
        setResubmitError(data.error || 'Gagal mengirim foto perbaikan screening.');
        return;
      }
      updatePostInState(data.post);
      setResubmitTargetGeckoId(null);
      setResubmitTop(undefined);
      setResubmitSide(undefined);
      setResubmitFront(undefined);
      setResubmitNote('');
      showToast('Foto perbaikan screening berhasil dikirim. Status kembali Menunggu Screening.');
    } catch {
      setResubmitError('Gagal terhubung ke server untuk unggah ulang foto.');
    } finally {
      setIsSubmittingResubmit(false);
    }
  };

  const handlePaymentProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await validateAndEncodePaymentProof(file);
      setRegPaymentProof(encoded.dataUrl);
      setRegPaymentProofName(encoded.fileName);
      setRegError(null);
    } catch (err: any) {
      const msg = err?.message || 'Gagal mengunggah bukti pembayaran.';
      setRegError(msg);
      showToast(msg);
    } finally {
      e.target.value = '';
    }
  };

  const handleReuploadProofSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await validateAndEncodePaymentProof(file);
      setReuploadProof(encoded.dataUrl);
      setReuploadProofName(encoded.fileName);
      setReuploadError(null);
    } catch (err: any) {
      const msg = err?.message || 'Gagal mengunggah bukti pembayaran.';
      setReuploadError(msg);
      showToast(msg);
    } finally {
      e.target.value = '';
    }
  };

  const handleNextWizardStep = () => {
    setRegError(null);
    if (wizardStep === 1) {
      if (!regName.trim() || !regPhone.trim() || !regCity.trim()) {
        setRegError('Nama lengkap, nomor WhatsApp, dan kota asal wajib diisi.');
        return;
      }
      setWizardStep(2);
      return;
    }
    if (wizardStep === 2) {
      if (regGeckos.length === 0) {
        setRegError('Minimal 1 gecko harus didaftarkan.');
        return;
      }
      const invalid = regGeckos.some((g) => !g.geckoName.trim() || !g.morph.trim() || !g.eventClass.trim());
      if (invalid) {
        setRegError('Lengkapi Nama/ID Hewan, Morph, dan Pilihan Kelas untuk setiap hewan.');
        return;
      }
      setWizardStep(3);
    }
  };

  const handleSubmitEventRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventWizardPost || isSubmittingReg) return;
    setRegError(null);

    if (!regPaymentProof) {
      setRegError('Foto bukti pembayaran wajib diunggah (JPG, JPEG, atau PNG) sebelum mengirim.');
      return;
    }

    setIsSubmittingReg(true);
    try {
      const res = await fetch(`/api/forum/posts/${eventWizardPost.id}/register`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          userId: callerIdentity.userId,
          userName: regName.trim(),
          farmName: regFarmName.trim() || undefined,
          phone: regPhone.trim(),
          city: regCity.trim(),
          geckos: regGeckos.map((g) => ({
            ...g,
            geckoName: g.geckoName.trim(),
            morph: g.morph.trim(),
            weight: g.weight?.trim() || undefined,
            age: g.age?.trim() || undefined,
            photoUrl: g.photoUrl || g.photoTopUrl || undefined,
            photoTopUrl: g.photoTopUrl || undefined,
            photoSideUrl: g.photoSideUrl || undefined,
            photoFrontUrl: g.photoFrontUrl || undefined,
            participantNote: g.participantNote?.trim() || undefined
          })),
          paymentMethod: regPaymentMethod,
          bankName: regPaymentMethod === 'bank' ? regBankName : undefined,
          paymentAccountSender: regSenderAccount.trim() || undefined,
          paymentProof: regPaymentProof,
          paymentProofFileName: regPaymentProofName
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.post) {
        setRegError(data.error || 'Gagal memproses pendaftaran event.');
        return;
      }
      updatePostInState(data.post);
      onForumActivity?.();
      const targetPostId = eventWizardPost.id;
      setEventWizardPost(null);
      setTicketModalRef({ postId: targetPostId, userId: callerIdentity.userId });
      showToast('Bukti pembayaran berhasil dikirim. Status: Menunggu Verifikasi Admin.');
    } catch {
      setRegError('Gagal terhubung ke server untuk pendaftaran event.');
    } finally {
      setIsSubmittingReg(false);
    }
  };

  const handleSubmitReuploadPayment = async (postId: string) => {
    if (isSubmittingReupload) return;
    setReuploadError(null);
    if (!reuploadProof) {
      setReuploadError('Foto bukti pembayaran wajib diunggah (JPG, JPEG, atau PNG).');
      return;
    }
    setIsSubmittingReupload(true);
    try {
      const res = await fetch(`/api/forum/posts/${postId}/payment-proof`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          userId: callerIdentity.userId,
          paymentMethod: reuploadMethod,
          bankName: reuploadMethod === 'bank' ? reuploadBankName : undefined,
          paymentAccountSender: reuploadSenderAccount.trim() || undefined,
          paymentProof: reuploadProof,
          paymentProofFileName: reuploadProofName
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.post) {
        setReuploadError(data.error || 'Gagal mengirim ulang bukti pembayaran.');
        return;
      }
      updatePostInState(data.post);
      setReuploadProof(undefined);
      setReuploadProofName(undefined);
      onForumActivity?.();
      showToast('Bukti pembayaran berhasil dikirim ulang. Status: Menunggu Verifikasi Admin.');
    } catch {
      setReuploadError('Gagal terhubung ke server saat mengirim bukti pembayaran.');
    } finally {
      setIsSubmittingReupload(false);
    }
  };

  const handleDownloadTicketPng = async (post: ForumPost, participant: ForumEventParticipant) => {
    if (isDownloadingTicket) return;
    setIsDownloadingTicket(true);
    try {
      await downloadEventTicketPng(post, participant);
      showToast(`Tiket digital ${formatParticipantTicketCodeLabel(participant)} berhasil diunduh.`);
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengunduh tiket digital.');
    } finally {
      setIsDownloadingTicket(false);
    }
  };

  const handleCheckInParticipant = async (
    postId: string,
    opts: {
      participantUserId?: string;
      ticketCode?: string;
      action?: 'check_in' | 'check_out';
      expectedCurrentStatus?: 'not_checked_in' | 'checked_in';
    }
  ) => {
    if (opts.ticketCode) {
      const upper = opts.ticketCode.trim().toUpperCase();
      const targetPost = allPosts.find((p) => p.id === postId);
      const matched = (targetPost?.eventParticipants || []).find(
        (p) =>
          (p.ticketCode || '').toUpperCase() === upper ||
          (p.classCodes || []).some((c) => c.toUpperCase() === upper) ||
          (p.geckos || []).some((g) => (g.entryCode || '').toUpperCase() === upper) ||
          (p.registrationNumber || '').toUpperCase() === upper
      );
      if (
        matched &&
        (matched.checkInStatus === 'checked_in' || matched.checkInStatus === 'checked_out')
      ) {
        setAdminCheckInCode('');
        setVerifyBarcodeValue(opts.ticketCode.trim());
        return;
      }
    }
    setIsCheckingIn(true);
    try {
      const res = await fetch(`/api/forum/posts/${postId}/checkin`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          participantUserId: opts.participantUserId,
          ticketCode: opts.ticketCode,
          action: opts.action || 'check_in',
          expectedCurrentStatus: opts.expectedCurrentStatus || 'not_checked_in'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.post) {
        showToast(data.error || 'Gagal memproses Check-In.');
        return;
      }
      updatePostInState(data.post);
      onForumActivity?.();
      showToast(
        data.participant?.checkInStatus === 'checked_out'
          ? `Check-Out berhasil untuk tiket ${data.participant?.ticketCode || ''}!`
          : `Check-In berhasil untuk tiket ${data.participant?.ticketCode || ''}!`
      );
      if (opts.ticketCode) setAdminCheckInCode('');
    } catch {
      showToast('Gagal terhubung ke server untuk Check-In.');
    } finally {
      setIsCheckingIn(false);
    }
  };

  const handleCancelEventRegistration = async (postId: string) => {
    setIsCancellingReg(true);
    try {
      const res = await fetch(`/api/forum/posts/${postId}/register`, {
        method: 'DELETE',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({ userId: callerIdentity.userId })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.post) {
        showToast(data.error || 'Gagal membatalkan pendaftaran.');
        return;
      }
      updatePostInState(data.post);
      setTicketModalRef(null);
      onForumActivity?.();
      showToast('Pendaftaran event telah dibatalkan.');
    } catch {
      showToast('Gagal terhubung ke server saat membatalkan pendaftaran.');
    } finally {
      setIsCancellingReg(false);
    }
  };

  const handleRemoveParticipant = async (postId: string, participantUserId: string) => {
    try {
      const res = await fetch(`/api/forum/posts/${postId}/participants/${participantUserId}`, {
        method: 'DELETE',
        headers: buildAuthHeaders()
      });
      const data = await res.json();
      if (res.ok && data.post) {
        updatePostInState(data.post);
        showToast('Peserta berhasil dihapus dari daftar event.');
      }
    } catch {
      showToast('Gagal menghapus peserta event.');
    }
  };

  const handleToggleLikePost = async (postId: string) => {
    try {
      const res = await fetch(`/api/forum/posts/${postId}/like`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          userId: callerIdentity.userId,
          userName: callerIdentity.farmName || callerIdentity.name
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.post) {
        showToast(data.error || 'Gagal menyukai postingan.');
        return;
      }
      updatePostInState(data.post);
      onForumActivity?.();
    } catch {
      showToast('Gagal terhubung ke server.');
    }
  };

  const handleSubmitComment = async (e: React.FormEvent, parentCommentId?: string) => {
    e.preventDefault();
    if (!selectedPost) return;
    const text = parentCommentId ? replyText.trim() : commentText.trim();
    if (!text) return;

    setIsSubmittingComment(true);
    try {
      const res = await fetch(`/api/forum/posts/${selectedPost.id}/comments`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          authorId: callerIdentity.userId,
          authorName: callerIdentity.name,
          authorFarmName: callerIdentity.farmName,
          authorAvatar: callerIdentity.avatar,
          authorRole: callerIdentity.role,
          content: text,
          parentCommentId
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.post) {
        showToast(data.error || 'Gagal mengirim komentar.');
        return;
      }
      updatePostInState(data.post);
      if (parentCommentId) {
        setReplyText('');
        setReplyingToCommentId(null);
      } else {
        setCommentText('');
      }
      onForumActivity?.();
    } catch {
      showToast('Gagal mengirim komentar.');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    try {
      const res = await fetch(`/api/forum/posts/${postId}/comments/${commentId}`, {
        method: 'DELETE',
        headers: buildAuthHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.post) {
        showToast(data.error || 'Gagal menghapus komentar.');
        return;
      }
      updatePostInState(data.post);
      showToast('Komentar dihapus.');
      onForumActivity?.();
    } catch {
      showToast('Gagal menghapus komentar.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950 text-neutral-100 flex flex-col overflow-hidden">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-20 right-5 z-60 px-4 py-3 bg-neutral-900 border border-emerald-500/40 text-white rounded-xl shadow-2xl flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HEADER */}
      <header className="sticky top-0 z-30 bg-neutral-950/95 backdrop-blur-md border-b border-neutral-800 px-3 sm:px-6 py-2 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (activeTab === 'moderasi') {
              setActiveTab('chat');
              return;
            }
            if (activeTab === 'chat') {
              setActiveTab('events');
              return;
            }
            onClose();
          }}
          aria-label={
            activeTab === 'chat'
              ? 'Kembali ke Event'
              : activeTab === 'moderasi'
              ? 'Kembali ke Chat Komunitas'
              : 'Kembali ke Marketplace'
          }
          className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-800 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Kembali</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
          {isAdmin ? (
            <button
              type="button"
              onClick={handleLogoutAdmin}
              className="min-h-[40px] px-2 sm:px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              title="Mode Admin Aktif (Klik untuk keluar)"
            >
              <ShieldCheck className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="hidden md:inline">Admin Aktif</span>
            </button>
          ) : !currentBreeder ? (
            <button
              type="button"
              onClick={() => {
                setAdminPinError(null);
                setShowAdminAuthModal(true);
              }}
              className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              title="Masuk sebagai Admin Utama"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Mode Admin</span>
            </button>
          ) : null}

          {onOpenLiveVideo && (
            <button
              type="button"
              onClick={onOpenLiveVideo}
              className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap border border-rose-500/40 hover:border-rose-400/70 bg-neutral-900 hover:bg-neutral-800 text-neutral-100 shrink-0"
              title="Buka Live Video GeckoHub.Id"
            >
              <Radio className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>Live Video</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveTab('chat');
              setSelectedPostId(null);
            }}
            className={`min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap border shrink-0 ${
              activeTab === 'chat'
                ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border-emerald-500/40'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Chat Komunitas</span>
            <span
              className="relative flex h-2 w-2 shrink-0"
              title={wsConnected ? 'Terhubung Real-Time' : 'Menghubungkan...'}
            >
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-90 ${
                  wsConnected
                    ? activeTab === 'chat'
                      ? 'bg-emerald-100'
                      : 'bg-emerald-400'
                    : 'bg-amber-400'
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  wsConnected
                    ? activeTab === 'chat'
                      ? 'bg-neutral-950'
                      : 'bg-emerald-400'
                    : 'bg-amber-400'
                }`}
              />
            </span>
          </button>
        </div>
      </header>

      {/* MAIN BODY SWITCHED BY activeTab: 'chat' | 'events' | 'moderasi' */}
      {activeTab === 'chat' ? (
        <div className="flex-1 flex flex-col min-h-0 max-w-4xl w-full mx-auto bg-neutral-950 sm:border-x sm:border-neutral-800/80">
          {/* Group Room Identity Sub-header */}
          <div className="px-3 sm:px-4 py-2.5 bg-neutral-900/70 border-b border-neutral-800 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={GECKOHUB_LOGO_URL}
                alt="Grup Komunitas"
                className="w-9 h-9 rounded-full object-cover border border-emerald-500/40 bg-white shrink-0"
              />
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-bold text-white truncate">
                  Grup Komunitas
                </span>
                <svg
                  viewBox="0 0 24 24"
                  aria-label="Terverifikasi"
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0"
                  fill="none"
                >
                  <path
                    d="M12 1.5l2.35 1.85 2.95-.43 1.25 2.71 2.71 1.25-.43 2.95L22.68 12l-1.85 2.35.43 2.95-2.71 1.25-1.25 2.71-2.95-.43L12 22.68l-2.35-1.85-2.95.43-1.25-2.71-2.71-1.25.43-2.95L1.32 12l1.85-2.35-.43-2.95 2.71-1.25 1.25-2.71 2.95.43L12 1.5z"
                    fill="#10b981"
                  />
                  <path
                    d="M8.5 12.2l2.3 2.3 4.8-5"
                    stroke="#ffffff"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
            <div className="text-[11px] text-neutral-400 hidden sm:block shrink-0">
              {chatMessages.length} pesan
            </div>
          </div>

          {/* Member Active Warning Notice */}
          {myModeration && myModeration.warnings.length > 0 && !isAdmin && (
            <div className="px-3 sm:px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 flex items-start gap-2 text-xs text-amber-200 shrink-0">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-bold text-amber-300">
                  Peringatan Admin ({myModeration.warnings.length}x):{' '}
                </span>
                <span>{myModeration.warnings[0].reason}</span>
              </div>
            </div>
          )}

          {/* Chat Message Stream */}
          <div
            ref={chatScrollRef}
            onScroll={() => {
              const el = chatScrollRef.current;
              if (!el) return;
              const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
              const nearBottom = distFromBottom < 120;
              shouldStickBottomRef.current = nearBottom;
              setShowScrollBottomBtn(!nearBottom);
            }}
            onClick={() => {
              if (activeBubbleMenuId) setActiveBubbleMenuId(null);
              if (showEmojiPicker) setShowEmojiPicker(false);
            }}
            className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-2.5 relative"
          >
            {isChatLoading ? (
              <div className="py-12 text-center text-xs text-neutral-400">
                Memuat percakapan grup komunitas...
              </div>
            ) : chatError ? (
              <div className="p-6 text-center bg-neutral-900 border border-rose-500/30 rounded-2xl space-y-2 my-4">
                <p className="text-xs text-rose-300">{chatError}</p>
                <button
                  type="button"
                  onClick={() => fetchChatData(false)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold cursor-pointer"
                >
                  Muat Ulang
                </button>
              </div>
            ) : chatMessages.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <MessageCircle className="w-10 h-10 text-neutral-700 mx-auto" />
                <div className="text-sm font-bold text-neutral-200">
                  Belum ada percakapan di grup
                </div>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                  Kirim pesan teks, emoji, foto, atau video di bawah untuk memulai obrolan bersama Admin dan anggota GeckoHub.Id
                </p>
              </div>
            ) : (
              chatMessages.map((msg, index) => {
                const isLegacyGuestAdmin =
                  msg.senderId === 'guest-kolektor' ||
                  (!msg.senderFarmName && msg.senderName === 'Kolektor_Gecko');
                const effectiveRole = isLegacyGuestAdmin ? 'admin' : msg.senderRole;
                const effectiveAvatar = isLegacyGuestAdmin ? GECKOHUB_LOGO_URL : msg.senderAvatar;
                const isOwn =
                  msg.senderId === callerIdentity.userId ||
                  (!currentBreeder && (effectiveRole === 'admin' || isLegacyGuestAdmin));
                const prevMsg = index > 0 ? chatMessages[index - 1] : null;
                const showDateDivider =
                  !prevMsg || getChatDateKey(prevMsg.createdAt) !== getChatDateKey(msg.createdAt);
                const displayName = isLegacyGuestAdmin
                  ? 'GeckoHub.Id'
                  : resolveAuthorDisplayName(msg.senderFarmName, msg.senderName);
                const canDelete = isAdmin || msg.senderId === callerIdentity.userId;
                const targetMemberMod = moderations.find((m) => m.userId === msg.senderId);
                const isTargetRestricted = Boolean(targetMemberMod?.isRestricted);

                return (
                  <React.Fragment key={msg.id}>
                    {showDateDivider && (
                      <div className="flex justify-center py-2">
                        <span className="px-3 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-[11px] font-semibold text-neutral-400">
                          {formatChatDateDivider(msg.createdAt)}
                        </span>
                      </div>
                    )}

                    <div
                      className={`flex items-end gap-2 group ${
                        isOwn ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isOwn && (
                        <div className="mb-1 shrink-0">
                          <SenderAvatar
                            name={displayName}
                            avatar={effectiveAvatar}
                            role={effectiveRole}
                            size="sm"
                          />
                        </div>
                      )}

                      <div
                        className={`relative max-w-[84%] sm:max-w-[72%] rounded-2xl px-3.5 py-2.5 border shadow-sm space-y-1.5 ${
                          isOwn
                            ? 'bg-emerald-950/75 border-emerald-500/35 rounded-br-sm text-neutral-100'
                            : 'bg-neutral-900 border-neutral-800 rounded-bl-sm text-neutral-100'
                        }`}
                      >
                        {/* Sender Name + Simple Admin Label + Actions Menu */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <span
                              className={`text-xs font-bold truncate ${
                                effectiveRole === 'admin'
                                  ? 'text-emerald-300'
                                  : isOwn
                                  ? 'text-emerald-200'
                                  : 'text-white'
                              }`}
                            >
                              {displayName}
                            </span>
                            {effectiveRole === 'admin' && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold leading-none">
                                Admin
                              </span>
                            )}
                          </div>

                          <div className="relative shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveBubbleMenuId((prev) =>
                                  prev === msg.id ? null : msg.id
                                );
                              }}
                              aria-label="Opsi pesan"
                              className="p-1 -mr-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800/80 cursor-pointer"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>

                            {activeBubbleMenuId === msg.id && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className={`absolute top-6 z-40 w-48 bg-neutral-950 border border-neutral-800 rounded-xl shadow-2xl py-1 text-xs ${
                                  isOwn ? 'right-0' : 'left-0'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingToMsg(msg);
                                    setActiveBubbleMenuId(null);
                                    chatTextareaRef.current?.focus();
                                  }}
                                  className="w-full px-3 py-2 text-left text-neutral-200 hover:bg-neutral-900 flex items-center gap-2 cursor-pointer"
                                >
                                  <Reply className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>Balas Pesan</span>
                                </button>

                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteChatMessage(msg.id)}
                                    className="w-full px-3 py-2 text-left text-rose-300 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Hapus Pesan</span>
                                  </button>
                                )}

                                {isAdmin && msg.senderRole !== 'admin' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveBubbleMenuId(null);
                                        setWarnReason('');
                                        setWarnTarget({
                                          userId: msg.senderId,
                                          userName: displayName,
                                          userAvatar: msg.senderAvatar,
                                          messageId: msg.id,
                                          messagePreview:
                                            msg.text ||
                                            (msg.mediaType === 'video' ? '[Video]' : '[Foto]')
                                        });
                                      }}
                                      className="w-full px-3 py-2 text-left text-amber-300 hover:bg-amber-500/10 flex items-center gap-2 cursor-pointer"
                                    >
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                      <span>Beri Peringatan</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveBubbleMenuId(null);
                                        setRestrictReason('');
                                        setRestrictTarget({
                                          userId: msg.senderId,
                                          userName: displayName,
                                          userAvatar: msg.senderAvatar,
                                          currentlyRestricted: isTargetRestricted
                                        });
                                      }}
                                      className="w-full px-3 py-2 text-left text-rose-300 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                      <span>
                                        {isTargetRestricted
                                          ? 'Cabut Pembatasan'
                                          : 'Batasi Anggota'}
                                      </span>
                                    </button>
                                  </>
                                )}

                                {!isAdmin && msg.senderId !== callerIdentity.userId && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveBubbleMenuId(null);
                                      setReportReason('');
                                      setReportChatTarget(msg);
                                    }}
                                    className="w-full px-3 py-2 text-left text-amber-300 hover:bg-amber-500/10 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Flag className="w-3.5 h-3.5" />
                                    <span>Laporkan Pesan</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Reply Quote Snippet */}
                        {msg.replyTo && (
                          <div className="px-2.5 py-1.5 rounded-lg bg-black/30 border-l-2 border-emerald-400 text-[11px] space-y-0.5">
                            <div className="font-bold text-emerald-300 truncate">
                              {msg.replyTo.senderName}
                            </div>
                            <div className="text-neutral-300 truncate">
                              {msg.replyTo.textPreview ||
                                (msg.replyTo.mediaType === 'video' ? 'Video' : 'Foto')}
                            </div>
                          </div>
                        )}

                        {/* Media Attachment (Sticker, Photo or Video) */}
                        {msg.mediaUrl && msg.mediaType === 'image' && (() => {
                          const isGeckoSticker = Boolean(
                            msg.mediaFileName?.startsWith('geckohub-sticker:')
                          );
                          return isGeckoSticker ? (
                            <div className="rounded-2xl overflow-hidden bg-[#F8FAFC] border border-[#E5E7EB] p-1 w-fit">
                              <img
                                src={msg.mediaUrl}
                                alt="Stiker GeckoHub.Id"
                                referrerPolicy="no-referrer"
                                onClick={() =>
                                  setChatMediaZoom({ url: msg.mediaUrl!, type: 'image' })
                                }
                                className="w-28 h-28 sm:w-32 sm:h-32 object-contain rounded-xl cursor-pointer"
                              />
                            </div>
                          ) : (
                            <div className="rounded-xl overflow-hidden bg-black border border-neutral-800/80">
                              <img
                                src={msg.mediaUrl}
                                alt="Foto chat"
                                referrerPolicy="no-referrer"
                                onClick={() =>
                                  setChatMediaZoom({ url: msg.mediaUrl!, type: 'image' })
                                }
                                className="w-full max-h-72 object-cover cursor-pointer"
                              />
                            </div>
                          );
                        })()}

                        {msg.mediaUrl && msg.mediaType === 'video' && (
                          <div className="rounded-xl overflow-hidden bg-black border border-neutral-800/80">
                            <video
                              src={msg.mediaUrl}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full max-h-72 bg-black"
                            />
                          </div>
                        )}

                        {/* Message Text / Emoji + Inline Translation */}
                        {msg.text && (() => {
                          const trimmedOriginal = msg.text.trim();
                          const translationKey = `${resolvedLang}:${msg.id}:${trimmedOriginal}`;
                          const translatedText =
                            resolvedLang === 'en'
                              ? (chatTranslations[translationKey] || getQuickChatTranslation(trimmedOriginal))
                              : null;
                          const showTranslatedSubtitle =
                            Boolean(translatedText) &&
                            translatedText!.trim().toLowerCase() !== trimmedOriginal.toLowerCase();

                          return (
                            <div className="space-y-1">
                              <p
                                data-no-translate="true"
                                className="text-xs sm:text-sm text-neutral-100 leading-relaxed whitespace-pre-wrap break-words"
                              >
                                {msg.text}
                              </p>
                              {showTranslatedSubtitle && (
                                <p
                                  data-no-translate="true"
                                  className="text-[11px] sm:text-xs text-emerald-300/90 italic leading-relaxed whitespace-pre-wrap break-words border-t border-white/10 pt-1"
                                >
                                  {translatedText}
                                </p>
                              )}
                            </div>
                          );
                        })()}

                        {/* Timestamp */}
                        <div className="flex items-center justify-end gap-1 pt-0.5">
                          <span className="text-[10px] text-neutral-400 font-mono tabular-nums">
                            {formatChatTime(msg.createdAt)} WIB
                          </span>
                        </div>
                      </div>

                      {isOwn && (
                        <div className="mb-1 shrink-0">
                          <SenderAvatar
                            name={displayName}
                            avatar={effectiveAvatar}
                            role={effectiveRole}
                            size="sm"
                          />
                        </div>
                      )}
                    </div>
                  </React.Fragment>
                );
              })
            )}
            <div ref={chatEndRef} />

            {showScrollBottomBtn && (
              <button
                type="button"
                onClick={() => scrollChatToBottom('smooth')}
                aria-label="Ke pesan terbaru"
                className="sticky bottom-3 left-full -translate-x-2 w-10 h-10 rounded-full bg-neutral-900 hover:bg-neutral-800 border border-emerald-500/40 text-emerald-300 shadow-xl flex items-center justify-center cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Bottom Chat Bar (Text, Emoji, Photo, Video) */}
          <div className="border-t border-neutral-800 bg-neutral-950 p-2.5 sm:p-3 space-y-2 shrink-0 relative">
            {myModeration?.isRestricted && !isAdmin ? (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2.5">
                <Ban className="w-4 h-4 text-rose-400 shrink-0" />
                <div>
                  <span className="font-bold text-rose-300">Akun Dibatasi Admin: </span>
                  <span>
                    {myModeration.restrictedReason ||
                      'Anda tidak dapat mengirim pesan di grup komunitas untuk sementara waktu.'}
                  </span>
                </div>
              </div>
            ) : (
              <>
                {/* WhatsApp-Style Cartoon Gecko Sticker & Emoji Drawer (Clean — No Meme Photos/Reaction Pills) */}
                {showEmojiPicker && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mb-2 bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl shadow-[0_8px_30px_rgba(15,23,42,0.08)] overflow-hidden animate-in slide-in-from-bottom-2"
                  >
                    {/* Top Handle Bar */}
                    <div className="pt-2 pb-1 flex justify-center bg-[#FFFFFF]">
                      <div className="w-9 h-1 rounded-full bg-[#079669]" />
                    </div>

                    {/* Top Controls: Search + Segmented Sticker/Emoji Switcher + Close */}
                    <div className="px-3 pb-2.5 flex items-center justify-between gap-2 bg-[#FFFFFF] border-b border-[#E5E7EB]">
                      <button
                        type="button"
                        onClick={() => setShowStickerSearch((prev) => !prev)}
                        aria-label="Cari stiker"
                        className={`p-2 rounded-full transition-colors cursor-pointer shrink-0 ${
                          showStickerSearch
                            ? 'bg-[#ECFDF5] text-[#079669]'
                            : 'text-[#079669] hover:bg-[#ECFDF5]'
                        }`}
                      >
                        <Search className="w-4 h-4" />
                      </button>

                      <div className="bg-[#FFFFFF] border border-[#079669] rounded-full p-0.5 flex items-center gap-0.5 shadow-sm">
                        <button
                          type="button"
                          onClick={() => setPickerTab('stickers')}
                          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                            pickerTab === 'stickers'
                              ? 'bg-[#079669] text-[#FFFFFF] shadow-sm'
                              : 'bg-[#FFFFFF] text-[#079669] hover:bg-[#ECFDF5]'
                          }`}
                        >
                          Stiker
                        </button>
                        <button
                          type="button"
                          onClick={() => setPickerTab('emoji')}
                          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                            pickerTab === 'emoji'
                              ? 'bg-[#079669] text-[#FFFFFF] shadow-sm'
                              : 'bg-[#FFFFFF] text-[#079669] hover:bg-[#ECFDF5]'
                          }`}
                        >
                          Emoji
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker(false)}
                        aria-label="Tutup"
                        className="p-2 rounded-full text-[#374151] hover:text-[#1F2937] hover:bg-[#F3F4F6] cursor-pointer shrink-0 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {showStickerSearch && pickerTab === 'stickers' && (
                      <div className="px-3 pt-2.5 bg-[#FFFFFF]">
                        <input
                          type="text"
                          value={stickerSearch}
                          onChange={(e) => setStickerSearch(e.target.value)}
                          placeholder="Cari stiker..."
                          className="w-full px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#1F2937] placeholder-[#6B7280] focus:outline-none focus:border-[#079669] focus:ring-2 focus:ring-[#079669]/15"
                        />
                      </div>
                    )}

                    {/* Content Area */}
                    {pickerTab === 'stickers' ? (
                      <div className="p-3 space-y-2.5 bg-[#FFFFFF]">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCreateStickerSourceUrl(null);
                              setCreateStickerPreviewUrl(null);
                              setCreateStickerText('');
                              setCreateStickerShape('diecut');
                              setCreateStickerFit('cover');
                              setIsCreateStickerOpen(true);
                            }}
                            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] hover:border-[#079669] text-xs font-bold text-[#079669] transition-all cursor-pointer active:scale-95 shadow-sm"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="w-4 h-4 text-[#079669] shrink-0"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M7 3h10a4 4 0 0 1 4 4v6.5a1.5 1.5 0 0 1-.44 1.06l-5.99 6A1.5 1.5 0 0 1 13.5 21H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z"
                                fill="currentColor"
                                fillOpacity="0.16"
                                stroke="currentColor"
                                strokeWidth="1.8"
                              />
                              <path
                                d="M14.5 20.5V16a2 2 0 0 1 2-2H21"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                              />
                              <path
                                d="M12 8.5v5M9.5 11h5"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            </svg>
                            <span>
                              {resolvedLang === 'en' ? 'Create Sticker' : 'Buat Stiker'}
                            </span>
                          </button>
                          <span className="text-[10px] font-semibold text-[#079669]">
                            {resolvedLang === 'en' ? 'Cartoon Stickers' : 'Stiker Kartun'}
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-2 max-h-60 overflow-y-auto pr-0.5 bg-[#FFFFFF]">
                          {[...customStickers, ...GECKOHUB_CARTOON_STICKERS].filter((s) => {
                            const q = stickerSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              s.label.toLowerCase().includes(q) ||
                              s.keywords.toLowerCase().includes(q)
                            );
                          }).map((sticker) => (
                            <div key={sticker.id} className="relative group">
                              <button
                                type="button"
                                disabled={isSendingChat}
                                onClick={() => handleSendSticker(sticker)}
                                title={`Kirim stiker ${sticker.label}`}
                                className="w-full p-1 rounded-xl bg-[#F8FAFC] hover:bg-[#ECFDF5] border border-[#E5E7EB] hover:border-[#A7F3D0] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all cursor-pointer flex flex-col items-center justify-center active:scale-95 disabled:opacity-50"
                              >
                                <img
                                  src={sticker.src}
                                  alt={sticker.label}
                                  referrerPolicy="no-referrer"
                                  className="w-full aspect-square object-contain rounded-lg group-hover:scale-105 transition-transform"
                                />
                              </button>
                              {sticker.isCustom && (
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteCustomSticker(sticker.id, e)}
                                  aria-label={`Hapus stiker ${sticker.label}`}
                                  title="Hapus stiker kustom"
                                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-[#6B7280] hover:text-[#DC2626] hover:border-[#FCA5A5] shadow-sm flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 grid grid-cols-8 gap-1.5 max-h-56 overflow-y-auto bg-[#FFFFFF]">
                        {COMMUNITY_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              setChatInput((prev) => prev + em);
                              chatTextareaRef.current?.focus();
                            }}
                            className="h-10 rounded-xl bg-[#F8FAFC] hover:bg-[#ECFDF5] border border-transparent hover:border-[#A7F3D0] text-xl flex items-center justify-center cursor-pointer transition-colors"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Reply Quote Preview */}
                {replyingToMsg && (
                  <div className="px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 border-l-4 border-l-emerald-500 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-emerald-300 truncate">
                        Membalas{' '}
                        {resolveAuthorDisplayName(
                          replyingToMsg.senderFarmName,
                          replyingToMsg.senderName
                        )}
                      </div>
                      <div className="text-neutral-400 truncate">
                        {replyingToMsg.text ||
                          (replyingToMsg.mediaType === 'video' ? '[Video]' : '[Foto]')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingToMsg(null)}
                      className="p-1 text-neutral-400 hover:text-white cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Pending Photo/Video Preview */}
                {chatMediaPreview && (
                  <div className="p-2 rounded-xl bg-neutral-900 border border-emerald-500/40 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {chatMediaPreview.mediaType === 'image' ? (
                        <img
                          src={chatMediaPreview.dataUrl}
                          alt="Preview"
                          className="w-12 h-12 rounded-lg object-cover border border-neutral-700 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-neutral-950 border border-neutral-700 flex items-center justify-center shrink-0">
                          <Video className="w-5 h-5 text-emerald-400" />
                        </div>
                      )}
                      <div className="min-w-0 text-xs">
                        <div className="font-bold text-emerald-300">
                          {chatMediaPreview.mediaType === 'video'
                            ? 'Video siap dikirim'
                            : 'Foto siap dikirim'}
                        </div>
                        <div className="text-neutral-400 truncate">
                          {chatMediaPreview.fileName}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChatMediaPreview(null)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-300 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Composer Bar */}
                <form onSubmit={handleSendChatMessage} className="flex items-end gap-2">
                  <input
                    ref={chatMediaInputRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleSelectChatMedia}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowEmojiPicker((prev) => !prev);
                    }}
                    title="Pilih Emoji"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-emerald-300 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Smile className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => chatMediaInputRef.current?.click()}
                    title="Kirim Foto atau Video"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-emerald-300 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <ImagePlus className="w-5 h-5" />
                  </button>

                  <textarea
                    ref={chatTextareaRef}
                    rows={1}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendChatMessage();
                      }
                    }}
                    placeholder="Ketik pesan"
                    className="flex-1 min-h-[44px] max-h-32 px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 resize-none"
                  />

                  <button
                    type="submit"
                    disabled={isSendingChat || (!chatInput.trim() && !chatMediaPreview)}
                    aria-label="Kirim Pesan"
                    className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {isSendingChat ? 'Mengirim...' : 'Kirim'}
                    </span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : activeTab === 'moderasi' && isAdmin ? (
        /* ADMIN MODERASI VIEW: LAPORAN PESAN & ANGGOTA DIPERINGATKAN / DIBATASI */
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-6">
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Flag className="w-4 h-4 text-rose-400" />
                <span>Laporan Pesan Anggota ({chatReports.length})</span>
              </h2>
              {chatReports.length === 0 ? (
                <div className="p-8 text-center bg-neutral-900 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
                  Belum ada laporan pesan dari anggota.
                </div>
              ) : (
                <div className="space-y-3">
                  {chatReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-4 bg-neutral-900 border border-neutral-800 rounded-2xl space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                        <span className="font-bold text-white">
                          Dilaporkan oleh {rep.reporterName} · {formatIndoDateTime(rep.createdAt)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            rep.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              : rep.status === 'resolved'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-neutral-800 text-neutral-400'
                          }`}
                        >
                          {rep.status}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs space-y-1">
                        <div className="text-neutral-400">
                          Pengirim ({rep.targetUserName}):{' '}
                          <strong className="text-white">{rep.messagePreview}</strong>
                        </div>
                        <div className="text-rose-300">Alasan: {rep.reason}</div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {rep.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleResolveChatReport(rep.id, 'delete_message')}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                            >
                              Hapus Pesan & Selesaikan
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveChatReport(rep.id, 'resolve')}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer"
                            >
                              Tandai Selesai
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveChatReport(rep.id, 'dismiss')}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
                            >
                              Abaikan
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setWarnReason('');
                            setWarnTarget({
                              userId: rep.targetUserId,
                              userName: rep.targetUserName,
                              messageId: rep.messageId,
                              messagePreview: rep.messagePreview
                            });
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-bold cursor-pointer"
                        >
                          Beri Peringatan
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Ban className="w-4 h-4 text-amber-400" />
                <span>Anggota Diperingatkan & Dibatasi ({moderations.length})</span>
              </h2>
              {moderations.length === 0 ? (
                <div className="p-8 text-center bg-neutral-900 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
                  Belum ada anggota yang menerima peringatan atau pembatasan.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {moderations.map((mod) => (
                    <div
                      key={mod.userId}
                      className="p-4 bg-neutral-900 border border-neutral-800 rounded-2xl space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2.5">
                          <SenderAvatar name={mod.userName} avatar={mod.userAvatar} size="sm" />
                          <div>
                            <div className="text-xs font-bold text-white">{mod.userName}</div>
                            <div className="text-[11px] text-neutral-400">
                              {mod.warnings.length} Peringatan ·{' '}
                              {mod.isRestricted ? (
                                <span className="text-rose-400 font-semibold">Sedang Dibatasi</span>
                              ) : (
                                <span className="text-emerald-400">Akses Chat Normal</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setWarnReason('');
                              setWarnTarget({
                                userId: mod.userId,
                                userName: mod.userName,
                                userAvatar: mod.userAvatar
                              });
                            }}
                            className="min-h-[36px] px-3 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-bold cursor-pointer"
                          >
                            + Peringatan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRestrictReason('');
                              setRestrictTarget({
                                userId: mod.userId,
                                userName: mod.userName,
                                userAvatar: mod.userAvatar,
                                currentlyRestricted: mod.isRestricted
                              });
                            }}
                            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                              mod.isRestricted
                                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                                : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40'
                            }`}
                          >
                            {mod.isRestricted ? 'Cabut Pembatasan' : 'Batasi Anggota'}
                          </button>
                        </div>
                      </div>

                      {mod.isRestricted && mod.restrictedReason && (
                        <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                          Alasan pembatasan: {mod.restrictedReason}
                        </div>
                      )}

                      {mod.warnings.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {mod.warnings.slice(0, 3).map((w) => (
                            <div
                              key={w.id}
                              className="text-[11px] text-neutral-300 bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
                            >
                              <span className="truncate">{w.reason}</span>
                              <span className="text-neutral-500 shrink-0">
                                {formatIndoDateTime(w.createdAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        /* SEPARATE FEATURE PRESERVED: JADWAL KONTES */
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-6xl min-[1440px]:max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5 space-y-3 pb-3 sm:pb-6">
            {/* Selected Contest Event Detail View */}
            {selectedPost ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 sm:p-6 space-y-5">
                {/* Top Actions */}
                <div className="flex items-center justify-start gap-1.5 sm:gap-2 pb-3 border-b border-neutral-800 flex-nowrap overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPostId(null);
                      setReplyingToCommentId(null);
                    }}
                    className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-neutral-200 border border-neutral-800 text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Kembali</span>
                  </button>

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenEditEvent(selectedPost)}
                        className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-emerald-300 border border-emerald-500/40 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Jadwal</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenEventComposer}
                        className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Jadwal Event</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Event Body */}
                <div className="space-y-4">
                  <h2 className="text-lg sm:text-2xl font-extrabold text-white leading-snug">
                    {selectedPost.title}
                  </h2>

                  <div className="flex items-center gap-2.5 text-xs text-neutral-400">
                    <SenderAvatar
                      name={resolveAuthorDisplayName(selectedPost.authorFarmName, selectedPost.authorName)}
                      avatar={selectedPost.authorAvatar}
                      role={selectedPost.authorRole}
                      size="md"
                    />
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-white">
                          {resolveAuthorDisplayName(selectedPost.authorFarmName, selectedPost.authorName)}
                        </span>
                        {selectedPost.authorRole === 'admin' && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                            Admin
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {formatIndoDateTime(selectedPost.createdAt)}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const detailPostImages = resolvePostImages(selectedPost, loadForumImageCache());
                    return detailPostImages.length > 0 ? (
                      <EventPosterSlider
                        images={detailPostImages}
                        altPrefix={selectedPost.title}
                        variant="detail"
                        fallbackCacheKey={selectedPost.id}
                      />
                    ) : null;
                  })()}

                {/* Event Details & Registration Card */}
                {selectedPost.category === 'event' && (
                  <div className="p-4 rounded-2xl bg-neutral-950 border border-neutral-800 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className="flex items-center gap-2 text-neutral-200">
                        <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-[10px] text-neutral-500">Tanggal</div>
                          <div className="font-semibold">{formatEventDate(selectedPost.eventDate)}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-neutral-200">
                        <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-[10px] text-neutral-500">Waktu</div>
                          <div className="font-semibold">{selectedPost.eventTime}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-neutral-200">
                        <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-[10px] text-neutral-500">Lokasi</div>
                          <div className="font-semibold">{selectedPost.eventLocation}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-neutral-200">
                        <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-[10px] text-neutral-500">Peserta Terdaftar</div>
                          <div className="font-semibold font-mono tabular-nums">
                            {selectedPost.eventParticipants?.length || 0}
                            {selectedPost.eventQuota ? ` / ${selectedPost.eventQuota}` : ' Peserta'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {selectedPost.eventRegistrationInfo && (
                      <div className="p-3 rounded-xl bg-neutral-900/90 border border-neutral-800 text-xs text-neutral-300 leading-relaxed">
                        <span className="font-bold text-emerald-400 block mb-0.5">
                          Informasi Pendaftaran Event:
                        </span>
                        {selectedPost.eventRegistrationInfo}
                      </div>
                    )}

                    {/* User Event Registration / Status Pembayaran & E-Ticket */}
                    {(() => {
                      const participants = selectedPost.eventParticipants || [];
                      const myRegistration = participants.find((p) => p.userId === callerIdentity.userId);
                      const isRegistered = Boolean(myRegistration);
                      const payStatus: EventPaymentStatus =
                        myRegistration?.paymentStatus || (myRegistration?.ticketCode ? 'paid' : 'unpaid');
                      const isPaid = payStatus === 'paid' && Boolean(myRegistration?.ticketCode);
                      const isCheckedOut = myRegistration?.checkInStatus === 'checked_out';
                      const isCheckedIn = myRegistration?.checkInStatus === 'checked_in';
                      const isQuotaFull = Boolean(
                        selectedPost.eventQuota &&
                          selectedPost.eventQuota > 0 &&
                          participants.length >= selectedPost.eventQuota
                      );
                      return (
                        <div className="space-y-3 pt-1">
                          <div className="flex flex-col gap-2.5 w-full">
                            {isRegistered && myRegistration ? (
                              <div className="flex flex-col items-center gap-2 w-full">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEventRegistration(selectedPost)}
                                  className={`w-full min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all ${
                                    isPaid
                                      ? 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950'
                                      : payStatus === 'rejected'
                                      ? 'bg-rose-500 hover:bg-rose-400 text-white'
                                      : 'bg-amber-500 hover:bg-amber-400 text-neutral-950'
                                  }`}
                                >
                                  <Ticket className="w-4 h-4" />
                                  <span>
                                    {isPaid
                                      ? 'Lihat E-Ticket'
                                      : payStatus === 'rejected'
                                      ? 'Kirim Ulang Bukti Pembayaran'
                                      : payStatus === 'pending_verification'
                                      ? 'Lihat Status Pembayaran'
                                      : 'Upload Bukti Pembayaran'}
                                  </span>
                                </button>
                                {!isPaid && payStatus !== 'pending_verification' && (
                                  <span
                                    className={`px-3 py-2 rounded-xl text-xs font-bold border ${getPaymentStatusBadgeStyle(
                                      payStatus
                                    )}`}
                                  >
                                    {getPaymentStatusLabel(payStatus)}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isQuotaFull}
                                onClick={() => handleOpenEventRegistration(selectedPost)}
                                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-emerald-500 hover:bg-emerald-400 text-neutral-950 shadow-md"
                              >
                                <UserCheck className="w-4 h-4" />
                                <span>
                                  {isQuotaFull ? 'Kuota Event Penuh' : 'Daftar Event'}
                                </span>
                              </button>
                            )}

                            {selectedPost.jastipEnabled !== false && (
                              <button
                                type="button"
                                onClick={() => {
                                  setJastipInitialEventId(selectedPost.id);
                                  setIsJastipModalOpen(true);
                                }}
                                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                              >
                                <span>Jastip Kontes</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Admin Participant & Check-In Management List */}
                    {isAdmin && (
                      <div className="pt-3 border-t border-neutral-800 space-y-3">
                        <div className="text-xs font-bold text-white flex items-center justify-between flex-wrap gap-2">
                          <span>Daftar Peserta Terdaftar ({selectedPost.eventParticipants?.length || 0})</span>
                        </div>

                        {/* Quick Check-In via E-Ticket Code / Barcode Scanner */}
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={adminCheckInCode}
                            onChange={(e) => setAdminCheckInCode(e.target.value)}
                            placeholder="Kode E-Ticket / No. Reg / Hasil Scan Barcode..."
                            className="flex-1 min-w-[180px] min-h-[40px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              prewarmCameraStream();
                              setIsBarcodeScannerOpen(true);
                            }}
                            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                          >
                            <QrCode className="w-4 h-4" />
                            <span>Scan Barcode</span>
                          </button>
                          <button
                            type="button"
                            disabled={!adminCheckInCode.trim() || isCheckingIn}
                            onClick={() =>
                              handleCheckInParticipant(selectedPost.id, {
                                ticketCode: adminCheckInCode.trim()
                              })
                            }
                            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            Check-In Tiket
                          </button>
                        </div>

                        {!selectedPost.eventParticipants || selectedPost.eventParticipants.length === 0 ? (
                          <p className="text-xs text-neutral-500">Belum ada peserta mendaftar event ini.</p>
                        ) : (
                          <div className="space-y-2 max-h-64 overflow-y-auto">
                            {selectedPost.eventParticipants.map((p) => {
                              const pStatus: EventPaymentStatus = p.paymentStatus || (p.ticketCode ? 'paid' : 'unpaid');
                              const isPaidParticipant = pStatus === 'paid' && Boolean(p.ticketCode);
                              const checkedOut = p.checkInStatus === 'checked_out';
                              const checkedIn = p.checkInStatus === 'checked_in';
                              const geckoCount = p.geckos?.length || 0;
                              return (
                                <div
                                  key={p.userId}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-neutral-900 border border-neutral-800 text-xs"
                                >
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="font-semibold text-white">
                                        {p.farmName || p.userName}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${getPaymentStatusBadgeStyle(
                                          pStatus
                                        )}`}
                                      >
                                        {getPaymentStatusLabel(pStatus)}
                                      </span>
                                      {formatParticipantTicketCodeLabel(p) && (
                                        <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-700 font-mono text-[10px] text-emerald-300 inline-flex items-center gap-1">
                                          <span className="text-neutral-400 font-sans font-semibold">Kode :</span>
                                          <span>{formatParticipantTicketCodeLabel(p)}</span>
                                        </span>
                                      )}
                                      {isPaidParticipant && (
                                        <span
                                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                            checkedOut
                                              ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                                              : checkedIn
                                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                          }`}
                                        >
                                          {checkedOut
                                            ? 'Sudah Check-Out'
                                            : checkedIn
                                              ? 'Checked In'
                                              : 'Belum Check-In'}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-neutral-400 truncate">
                                      {p.userName} · {p.city || '-'} · {p.phone || '-'} · {geckoCount} Gecko ·{' '}
                                      {p.paymentMethod === 'bank' ? `Transfer ${p.bankName || 'Bank'}` : 'QRIS'}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0 flex-nowrap overflow-x-auto no-scrollbar">
                                    {p.paymentProofUrl && (
                                      <button
                                        type="button"
                                        onClick={() => setProofZoomUrl(p.paymentProofUrl || null)}
                                        className="min-h-[34px] px-2 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-emerald-300 border border-neutral-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>Bukti</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setTicketModalRef({ postId: selectedPost.id, userId: p.userId })}
                                      className="min-h-[34px] px-2 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 text-[11px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                                    >
                                      {isPaidParticipant ? 'E-Ticket' : 'Status'}
                                    </button>
                                    {checkedOut ? (
                                      <span className="min-h-[34px] px-2 py-1 rounded-lg bg-yellow-500/15 text-yellow-300 border border-yellow-500/40 text-[11px] font-bold flex items-center shrink-0 whitespace-nowrap">
                                        Sudah Check-Out
                                      </span>
                                    ) : checkedIn ? (
                                      <button
                                        type="button"
                                        disabled={!isPaidParticipant || !(p.registrationNumber || p.ticketCode)}
                                        onClick={() => setVerifyBarcodeValue((p.registrationNumber || p.ticketCode)!)}
                                        title="Periksa identitas & daftar hewan lalu konfirmasi Check-Out"
                                        className="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-yellow-400 hover:bg-yellow-300 text-neutral-950 shrink-0 whitespace-nowrap"
                                      >
                                        Check-Out
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={!isPaidParticipant}
                                        onClick={() =>
                                          handleCheckInParticipant(selectedPost.id, {
                                            participantUserId: p.userId,
                                            action: 'check_in',
                                            expectedCurrentStatus: 'not_checked_in'
                                          })
                                        }
                                        title={
                                          isPaidParticipant
                                            ? 'Proses Check-In peserta'
                                            : 'Check-In hanya aktif setelah pembayaran berstatus Lunas'
                                        }
                                        className="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-yellow-400 hover:bg-yellow-300 text-neutral-950 shrink-0 whitespace-nowrap"
                                      >
                                        Check-In
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveParticipant(selectedPost.id, p.userId)}
                                      className="min-h-[34px] px-2 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-neutral-400 hover:text-rose-300 border border-neutral-800 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                                      title="Keluarkan peserta dari event"
                                    >
                                      <UserMinus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <p className="text-sm text-neutral-200 leading-relaxed whitespace-pre-line text-justify">
                  {selectedPost.content}
                </p>

                {/* Comment Counter & Love Like Button */}
                <div className="pt-2 flex items-center justify-between gap-3">
                  <div className="min-h-[44px] px-4 py-2 rounded-xl bg-neutral-950 border border-neutral-800 text-xs font-semibold text-neutral-300 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-emerald-400" />
                    <span className="font-mono tabular-nums">
                      {selectedPost.comments.length +
                        selectedPost.comments.reduce((acc, c) => acc + c.replies.length, 0)}
                    </span>
                    <span>Komentar</span>
                  </div>

                  {(() => {
                    const isLiked = selectedPost.likedBy.includes(callerIdentity.userId);
                    return (
                      <button
                        type="button"
                        onClick={() => handleToggleLikePost(selectedPost.id)}
                        aria-label={isLiked ? 'Batal Suka' : 'Suka Postingan'}
                        className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all active:scale-95 ${
                          isLiked
                            ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                            : 'bg-neutral-950 hover:bg-neutral-800 border-neutral-800 text-neutral-300'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 transition-colors ${
                            isLiked ? 'text-rose-500 fill-rose-500' : 'text-rose-400'
                          }`}
                        />
                        <span className="font-mono tabular-nums">{selectedPost.likedBy.length}</span>
                        <span>Suka</span>
                      </button>
                    );
                  })()}
                </div>
              </div>

              {/* Comments & Replies */}
              <div className="pt-4 border-t border-neutral-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Diskusi & Komentar
                  </h3>
                </div>

                {selectedPost.category === 'pengumuman' && selectedPost.allowComments === false && !isAdmin ? (
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Komentar pada pengumuman ini dinonaktifkan oleh Admin.</span>
                  </div>
                ) : (
                  <form onSubmit={(e) => handleSubmitComment(e)} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={
                        selectedPost.category === 'event'
                          ? 'Tulis diskusi atau pertanyaan seputar event ini...'
                          : 'Tulis komentar atau jawaban Anda...'
                      }
                      className="flex-1 min-h-[44px] px-3.5 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={isSubmittingComment}
                      className="min-h-[44px] px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">Kirim</span>
                    </button>
                  </form>
                )}

                <div className="space-y-3">
                  {selectedPost.comments.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-3 text-center">
                      Belum ada komentar. Jadilah anggota pertama yang memulai diskusi.
                    </p>
                  ) : (
                    selectedPost.comments.map((comment) => {
                      const canDeleteComment = isAdmin || comment.authorId === callerIdentity.userId;
                      return (
                        <div
                          key={comment.id}
                          className="p-3.5 rounded-xl bg-neutral-950/80 border border-neutral-800 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <SenderAvatar
                                name={resolveAuthorDisplayName(comment.authorFarmName, comment.authorName)}
                                avatar={comment.authorAvatar}
                                role={comment.authorRole}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-white truncate">
                                    {resolveAuthorDisplayName(comment.authorFarmName, comment.authorName)}
                                  </span>
                                  {comment.authorRole === 'admin' && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                                      Admin
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-neutral-500">
                                  {formatIndoDateTime(comment.createdAt)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {canDeleteComment && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(selectedPost.id, comment.id)}
                                  className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                  title="Hapus komentar"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed whitespace-pre-line">
                            {comment.content}
                          </p>

                          {(selectedPost.category !== 'pengumuman' ||
                            selectedPost.allowComments !== false ||
                            isAdmin) && (
                            <div className="flex items-center gap-3 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (replyingToCommentId === comment.id) {
                                    setReplyingToCommentId(null);
                                  } else {
                                    setReplyingToCommentId(comment.id);
                                    setReplyText('');
                                  }
                                }}
                                className="min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-1 cursor-pointer"
                              >
                                <CornerDownRight className="w-3.5 h-3.5" />
                                <span>{replyingToCommentId === comment.id ? 'Batal' : 'Balas'}</span>
                              </button>
                            </div>
                          )}

                          {replyingToCommentId === comment.id && (
                            <form
                              onSubmit={(e) => handleSubmitComment(e, comment.id)}
                              className="flex gap-2 pl-3 pt-1"
                            >
                              <input
                                type="text"
                                required
                                autoFocus
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                placeholder={`Balas ${comment.authorFarmName || comment.authorName}...`}
                                className="flex-1 min-h-[40px] px-3 py-1.5 bg-neutral-900 border border-neutral-700 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                              />
                              <button
                                type="submit"
                                disabled={isSubmittingComment}
                                className="min-h-[40px] px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs cursor-pointer shrink-0"
                              >
                                Kirim
                              </button>
                            </form>
                          )}

                          {comment.replies.length > 0 && (
                            <div className="pl-3 sm:pl-4 space-y-2 border-l border-neutral-800">
                              {comment.replies.map((reply) => (
                                <div
                                  key={reply.id}
                                  className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800/80 space-y-1.5"
                                >
                                  <div className="flex items-center gap-2 text-[11px]">
                                    <SenderAvatar
                                      name={resolveAuthorDisplayName(reply.authorFarmName, reply.authorName)}
                                      avatar={reply.authorAvatar}
                                      role={reply.authorRole}
                                    />
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-white">
                                        {resolveAuthorDisplayName(reply.authorFarmName, reply.authorName)}
                                      </span>
                                      {reply.authorRole === 'admin' && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[9px] font-bold">
                                          Admin
                                        </span>
                                      )}
                                      <span className="text-neutral-600">·</span>
                                      <span className="text-[10px] text-neutral-500">
                                        {formatIndoDateTime(reply.createdAt)}
                                      </span>
                                    </div>
                                  </div>
                                  <p className="text-xs text-neutral-200 leading-relaxed whitespace-pre-line">
                                    {reply.content}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
              </div>
            ) : (
              /* EVENT LIST VIEW */
              <section className="space-y-3">
                <div className="bg-neutral-900/90 border border-neutral-800 rounded-2xl p-3 sm:p-4 space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama kontes atau lokasi event..."
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {isLoading ? (
                  <div className="p-10 text-center bg-neutral-900/60 border border-neutral-800 rounded-2xl text-xs text-neutral-400">
                    Memuat event GeckoHub Community...
                  </div>
                ) : errorMsg ? (
                  <div className="p-8 text-center bg-neutral-900 border border-rose-500/30 rounded-2xl space-y-3">
                    <p className="text-xs text-rose-300">{errorMsg}</p>
                    <button
                      type="button"
                      onClick={() => fetchForumData(false)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Muat Ulang
                    </button>
                  </div>
                ) : eventPosts.length === 0 ? (
                  <div className="p-8 sm:p-12 text-center bg-neutral-900/60 border border-neutral-800 rounded-2xl space-y-3">
                    <Calendar className="w-10 h-10 text-neutral-600 mx-auto" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-white">
                        Belum ada event yang dipublikasikan
                      </h4>
                      <p className="text-xs text-neutral-400 max-w-md mx-auto">
                        Event resmi akan ditambahkan oleh Admin Utama.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className={eventPosts.length > 1 ? 'space-y-2.5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start' : 'space-y-2.5'}>
                    {eventPosts.map((post) => {
                      const participants = post.eventParticipants || [];
                      const isRegistered = participants.some((p) => p.userId === callerIdentity.userId);
                      const isQuotaFull = Boolean(
                        post.eventQuota && post.eventQuota > 0 && participants.length >= post.eventQuota
                      );
                      const myReg = participants.find((p) => p.userId === callerIdentity.userId);
                      const regPayStatus: EventPaymentStatus =
                        myReg?.paymentStatus || (myReg?.ticketCode ? 'paid' : 'unpaid');
                      const isRegPaid = regPayStatus === 'paid' && Boolean(myReg?.ticketCode);

                      return (
                        <article
                          key={post.id}
                          onClick={() => setSelectedPostId(post.id)}
                          className="p-3.5 sm:p-4 bg-neutral-900 hover:bg-neutral-900/95 border border-neutral-800 hover:border-emerald-500/40 rounded-2xl transition-all cursor-pointer space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 text-neutral-400 min-w-0">
                              <SenderAvatar
                                name={resolveAuthorDisplayName(post.authorFarmName, post.authorName)}
                                avatar={post.authorAvatar}
                                role={post.authorRole}
                              />
                              <span className="font-semibold text-neutral-200 truncate">
                                {resolveAuthorDisplayName(post.authorFarmName, post.authorName)}
                              </span>
                              {post.authorRole === 'admin' && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold shrink-0">
                                  Admin
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                              {post.title}
                            </h3>
                            <p className="text-xs sm:text-sm text-neutral-300 line-clamp-3 leading-relaxed text-justify">
                              {post.content}
                            </p>
                          </div>

                          {(() => {
                            const cardPostImages = resolvePostImages(post, loadForumImageCache());
                            return cardPostImages.length > 0 ? (
                              <EventPosterSlider
                                images={cardPostImages}
                                altPrefix={post.title}
                                variant="card"
                                fallbackCacheKey={post.id}
                              />
                            ) : null;
                          })()}

                          <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800/80 space-y-2">
                            <div className="flex flex-wrap items-center justify-center text-center gap-x-4 gap-y-1.5 text-xs text-neutral-300">
                              <span className="flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{formatEventDate(post.eventDate)}</span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{post.eventTime}</span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{post.eventLocation}</span>
                              </span>
                              <span className="flex items-center gap-1.5 font-mono tabular-nums text-emerald-300">
                                <Users className="w-3.5 h-3.5 text-emerald-400" />
                                <span>
                                  {participants.length}
                                  {post.eventQuota ? `/${post.eventQuota}` : ''} Peserta
                                </span>
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={!isRegistered && isQuotaFull}
                                onClick={(e) => handleOpenEventRegistration(post, e)}
                                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                  isRegistered
                                    ? isRegPaid
                                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                                      : regPayStatus === 'rejected'
                                      ? 'bg-rose-500/15 text-rose-300 border border-rose-500/40'
                                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                                    : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950'
                                }`}
                              >
                                {isRegistered ? (
                                  <Ticket className="w-3.5 h-3.5" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {isRegistered
                                    ? isRegPaid
                                      ? 'Lihat E-Ticket'
                                      : regPayStatus === 'rejected'
                                      ? 'Ditolak · Kirim Ulang Bukti'
                                      : regPayStatus === 'pending_verification'
                                      ? 'Menunggu Verifikasi'
                                      : 'Upload Bukti Bayar'
                                    : isQuotaFull
                                    ? 'Kuota Penuh'
                                    : 'Daftar Event'}
                                </span>
                              </button>
                              {post.jastipEnabled !== false && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setJastipInitialEventId(post.id);
                                    setIsJastipModalOpen(true);
                                  }}
                                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                  <span>Jastip Kontes</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {/* Admin-Only Add / Edit Jadwal Kontes Modal */}
      {isComposerOpen && isAdmin && (
        <div
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setIsComposerOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingPostId ? 'Edit Jadwal' : 'Jadwal Event'}
              </h3>
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-full bg-neutral-900 text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="p-4 sm:p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Nama Event Kontes *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Contoh: Indonesia Reptile & Gecko Expo 2026"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      Tanggal Event *
                    </label>
                    <input
                      type="date"
                      required
                      value={newEventDate}
                      onChange={(e) => setNewEventDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      Waktu Event *
                    </label>
                    <input
                      type="text"
                      required
                      value={newEventTime}
                      onChange={(e) => setNewEventTime(e.target.value)}
                      placeholder="Contoh: 10:00 - 17:00 WIB"
                      className="w-full min-h-[44px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Lokasi Event *
                  </label>
                  <input
                    type="text"
                    required
                    value={newEventLocation}
                    onChange={(e) => setNewEventLocation(e.target.value)}
                    placeholder="Contoh: Atrium Utama Grand City Surabaya"
                    className="w-full min-h-[44px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Informasi Pendaftaran Event (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newEventRegistrationInfo}
                    onChange={(e) => setNewEventRegistrationInfo(e.target.value)}
                    placeholder="Contoh: Registrasi ulang di meja panitia"
                    className="w-full min-h-[44px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      Kuota Peserta (Opsional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={newEventQuota}
                      onChange={(e) => setNewEventQuota(e.target.value)}
                      placeholder="Kosongkan jika tanpa batas"
                      className="w-full min-h-[44px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      Biaya Pendaftaran / Hewan (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={newEventFee}
                      onChange={(e) => setNewEventFee(e.target.value)}
                      placeholder="Contoh: 50000 (0 = Gratis)"
                      className="w-full min-h-[44px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Pilihan Kelas Event (pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={newEventClasses}
                    onChange={(e) => setNewEventClasses(e.target.value)}
                    placeholder="Baby / Juvenile, Sub-Adult, Adult Male, High Morph, Open Class"
                    className="w-full min-h-[44px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer text-xs">
                  <span className="font-semibold text-neutral-200">
                    Aktifkan Layanan Jastip Kontes
                  </span>
                  <input
                    type="checkbox"
                    checked={newEventJastipEnabled}
                    onChange={(e) => setNewEventJastipEnabled(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Deskripsi &amp; Jadwal Kegiatan Event *
                </label>
                <textarea
                  required
                  rows={4}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Tulis informasi lengkap kontes..."
                  className="w-full p-3.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 resize-y"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-neutral-300">
                    Upload Poster Event (Opsional)
                    {newImageUrls.length > 0 && (
                      <span className="ml-1.5 text-[11px] font-mono text-emerald-400">
                        ({newImageUrls.length})
                      </span>
                    )}
                  </label>
                  {newImageUrls.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewImageUrls([]);
                        if (editingPostId) {
                          saveForumImageToCache(editingPostId, null);
                        }
                        showToast('Semua poster event berhasil dihapus.');
                      }}
                      className="text-xs text-rose-400 hover:underline cursor-pointer"
                    >
                      Hapus Poster
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  className="hidden"
                />

                {newImageUrls.length > 0 ? (
                  <div className="space-y-2">
                    <EventPosterSlider
                      images={newImageUrls}
                      altPrefix="Preview Poster"
                      variant="preview"
                      fallbackCacheKey={editingPostId || undefined}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[40px] w-full px-3.5 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-dashed border-neutral-700 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4 text-emerald-400" />
                      <span>Tambah Poster Lagi</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-dashed border-neutral-700 text-xs font-semibold text-neutral-300 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-emerald-400" />
                    <span>Unggah Poster Event</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsComposerOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                {editingPostId && (
                  <button
                    type="button"
                    disabled={isDeletingEvent || isSubmittingPost}
                    onClick={handleDeleteEvent}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isDeletingEvent ? 'Menghapus...' : 'Hapus'}</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSubmittingPost || isDeletingEvent}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingPost ? 'Menyimpan...' : editingPostId ? 'Simpan' : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Event Registration Wizard Modal (Data Peserta -> Gecko & Kelas -> Pembayaran QRIS/Bank) */}
      {eventWizardPost && (() => {
        const feePerEntry = getEventFeePerEntry(eventWizardPost);
        const totalFee = feePerEntry * Math.max(1, regGeckos.length);
        const eventClasses = getEventClasses(eventWizardPost);
        const selectedBankInfo = EVENT_BANK_ACCOUNTS[regBankName];

        return (
          <div
            className="fixed inset-0 z-60 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
            onClick={() => setEventWizardPost(null)}
          >
            <div
              className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Pendaftaran Event
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                    {eventWizardPost.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEventWizardPost(null)}
                  className="min-h-[40px] min-w-[40px] rounded-full bg-neutral-900 text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 3-Step Indicator */}
              <div className="px-4 sm:px-5 py-3 bg-neutral-950/70 border-b border-neutral-800 grid grid-cols-3 gap-2 text-[11px] font-bold">
                <div
                  className={`px-2.5 py-2 rounded-xl border text-center ${
                    wizardStep === 1
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : wizardStep > 1
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : 'bg-neutral-900 text-neutral-500 border-neutral-800'
                  }`}
                >
                  1. Registrasi Peserta
                </div>
                <div
                  className={`px-2.5 py-2 rounded-xl border text-center ${
                    wizardStep === 2
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : wizardStep > 2
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : 'bg-neutral-900 text-neutral-500 border-neutral-800'
                  }`}
                >
                  2. Register Hewan
                </div>
                <div
                  className={`px-2.5 py-2 rounded-xl border text-center ${
                    wizardStep === 3
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-neutral-900 text-neutral-500 border-neutral-800'
                  }`}
                >
                  3. Pembayaran & Tiket
                </div>
              </div>

              <form onSubmit={handleSubmitEventRegistration} className="p-4 sm:p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                {regError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 font-medium">
                    {regError}
                  </div>
                )}

                {wizardStep === 1 && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-300 mb-1">
                          Nama Peserta *
                        </label>
                        <input
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Masukkan nama lengkap Anda"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-300 mb-1">
                          Nama Farm / Komunitas (Opsional)
                        </label>
                        <input
                          type="text"
                          value={regFarmName}
                          onChange={(e) => setRegFarmName(e.target.value)}
                          placeholder="Contoh: Omah Reptile Malang"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-300 mb-1">
                          No. HP / WhatsApp *
                        </label>
                        <input
                          type="tel"
                          required
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="Contoh: 081234567890"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-300 mb-1">
                          Kota / Asal Peserta *
                        </label>
                        <input
                          type="text"
                          required
                          value={regCity}
                          onChange={(e) => setRegCity(e.target.value)}
                          placeholder="Contoh: Bandung, Jawa Barat"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {wizardStep === 2 && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between flex-wrap gap-2 text-xs">
                      <span className="text-neutral-300">
                        Daftarkan 1 atau lebih hewan beserta pilihan kelas event.
                      </span>
                      <span className="font-mono font-bold text-emerald-400">
                        {feePerEntry === 0
                          ? 'Gratis'
                          : `Rp ${feePerEntry.toLocaleString('id-ID')} / hewan (Total: Rp ${totalFee.toLocaleString('id-ID')})`}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {regGeckos.map((entry, idx) => (
                        <div
                          key={entry.id}
                          className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-400">
                              Hewan #{idx + 1}
                            </span>
                            {regGeckos.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRegGeckos((prev) => prev.filter((g) => g.id !== entry.id))
                                }
                                aria-label="Hapus Hewan"
                                title="Hapus"
                                className="p-1.5 rounded-lg text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                Pilihan Kelas Event *
                              </label>
                              <select
                                value={entry.eventClass}
                                onChange={(e) =>
                                  setRegGeckos((prev) =>
                                    prev.map((g) =>
                                      g.id === entry.id ? { ...g, eventClass: e.target.value } : g
                                    )
                                  )
                                }
                                className="w-full min-h-[42px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                              >
                                {eventClasses.map((cls) => (
                                  <option key={cls} value={cls}>
                                    {cls}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                Nama / ID Hewan *
                              </label>
                              <input
                                type="text"
                                value={entry.geckoName}
                                onChange={(e) =>
                                  setRegGeckos((prev) =>
                                    prev.map((g) =>
                                      g.id === entry.id ? { ...g, geckoName: e.target.value } : g
                                    )
                                  )
                                }
                                placeholder="Contoh: BN-01 Obsidian"
                                className="w-full min-h-[42px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                Morph *
                              </label>
                              <input
                                type="text"
                                value={entry.morph}
                                onChange={(e) =>
                                  setRegGeckos((prev) =>
                                    prev.map((g) =>
                                      g.id === entry.id ? { ...g, morph: e.target.value } : g
                                    )
                                  )
                                }
                                placeholder="Contoh: Black Night Pure"
                                className="w-full min-h-[42px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                Jenis Kelamin
                              </label>
                              <select
                                value={entry.sex}
                                onChange={(e) =>
                                  setRegGeckos((prev) =>
                                    prev.map((g) =>
                                      g.id === entry.id ? { ...g, sex: e.target.value } : g
                                    )
                                  )
                                }
                                className="w-full min-h-[42px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                              >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                Berat / Umur (Opsional)
                              </label>
                              <input
                                type="text"
                                value={entry.weight || ''}
                                onChange={(e) =>
                                  setRegGeckos((prev) =>
                                    prev.map((g) =>
                                      g.id === entry.id ? { ...g, weight: e.target.value } : g
                                    )
                                  )
                                }
                                placeholder="Contoh: 45 gr"
                                className="w-full min-h-[42px] px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                                Foto Screening (3 Sudut Wajib)
                              </label>
                              <div className="grid grid-cols-3 gap-2">
                                {(
                                  [
                                    { angle: 'top' as const, label: 'Tampak Atas', url: entry.photoTopUrl || entry.photoUrl },
                                    { angle: 'side' as const, label: 'Tampak Samping', url: entry.photoSideUrl },
                                    { angle: 'front' as const, label: 'Tampak Depan', url: entry.photoFrontUrl }
                                  ]
                                ).map((slot) => (
                                  <div key={slot.angle} className="space-y-1">
                                    {!slot.url ? (
                                      <label className="w-full min-h-[72px] p-1.5 bg-neutral-900 hover:bg-neutral-800 border border-dashed border-neutral-700 rounded-xl text-[10px] text-neutral-300 flex flex-col items-center justify-center gap-1 text-center cursor-pointer">
                                        <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
                                        <span className="leading-tight font-semibold">{slot.label}</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          onChange={(e) => handleGeckoAnglePhotoUpload(entry.id, slot.angle, e)}
                                          className="hidden"
                                        />
                                      </label>
                                    ) : (
                                      <div className="rounded-xl overflow-hidden bg-neutral-900 border border-emerald-500/40 p-1 space-y-1">
                                        <img
                                          src={slot.url}
                                          alt={slot.label}
                                          className="w-full h-14 object-cover rounded-lg bg-black"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setRegGeckos((prev) =>
                                              prev.map((g) => {
                                                if (g.id !== entry.id) return g;
                                                if (slot.angle === 'top') {
                                                  return { ...g, photoTopUrl: undefined, photoUrl: undefined };
                                                }
                                                if (slot.angle === 'side') {
                                                  return { ...g, photoSideUrl: undefined };
                                                }
                                                return { ...g, photoFrontUrl: undefined };
                                              })
                                            )
                                          }
                                          className="w-full text-[9px] text-rose-400 hover:text-rose-300 font-bold text-center cursor-pointer"
                                        >
                                          Hapus
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                              Catatan Peserta untuk Panitia Screening (Opsional)
                            </label>
                            <textarea
                              rows={2}
                              value={entry.participantNote || ''}
                              onChange={(e) =>
                                setRegGeckos((prev) =>
                                  prev.map((g) =>
                                    g.id === entry.id ? { ...g, participantNote: e.target.value } : g
                                  )
                                )
                              }
                              placeholder="Contoh: Ekor original, kondisi sehat & nafsu makan baik..."
                              className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setRegGeckos((prev) => [...prev, createEmptyGeckoEntry(eventWizardPost)])
                      }
                      className="w-full min-h-[42px] py-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-dashed border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Hewan Lainnya</span>
                    </button>
                  </div>
                )}

                {wizardStep === 3 && (
                  <div className="space-y-4">
                    {/* Ringkasan Pendaftaran Lengkap */}
                    <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                          Ringkasan Pendaftaran
                        </span>
                      </div>

                      <div className="space-y-1.5 pt-1 border-t border-neutral-800/80">
                        <div className="flex justify-between gap-2">
                          <span className="text-neutral-400">Nama Event:</span>
                          <span className="font-bold text-white text-right">{eventWizardPost.title}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-neutral-400">Nama Peserta:</span>
                          <span className="font-semibold text-white text-right">
                            {regFarmName ? `${regFarmName} (${regName})` : regName}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-neutral-400">No. WhatsApp:</span>
                          <span className="text-neutral-200 text-right">
                            {regPhone}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-neutral-400">Kota/Kab:</span>
                          <span className="text-neutral-200 text-right">
                            {regCity}
                          </span>
                        </div>
                      </div>

                      {/* Daftar Seluruh Hewan & Kelas */}
                      <div className="space-y-1.5 pt-2 border-t border-neutral-800/80">
                        <div className="text-[11px] font-semibold text-neutral-300">
                          Daftar Hewan &amp; Kelas Diikuti
                        </div>
                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                          {regGeckos.map((g, idx) => (
                            <div
                              key={g.id}
                              className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-white truncate">
                                  {idx + 1}. {g.geckoName} ({g.morph})
                                </div>
                                <div className="text-[10px] text-neutral-400">
                                  {g.species} · {g.sex}
                                  {g.weight ? ` · ${g.weight}` : ''}
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold shrink-0">
                                {g.eventClass}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Rincian Biaya */}
                      <div className="pt-2 border-t border-neutral-800 space-y-1">
                        <div className="flex items-center justify-between text-neutral-400">
                          <span>Biaya per Hewan:</span>
                          <span className="font-mono text-neutral-200">
                            {feePerEntry === 0 ? 'Gratis (Rp 0)' : `Rp ${feePerEntry.toLocaleString('id-ID')}`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-neutral-400">
                          <span>Jumlah Hewan:</span>
                          <span className="font-mono text-neutral-200">{regGeckos.length} Hewan</span>
                        </div>
                        <div className="pt-1.5 border-t border-neutral-800/80 flex items-center justify-between">
                          <span className="font-bold text-neutral-200">Total Biaya Pendaftaran:</span>
                          <span className="text-base font-black font-mono text-emerald-400">
                            {totalFee === 0 ? 'Gratis (Rp 0)' : `Rp ${totalFee.toLocaleString('id-ID')}`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Pilihan Metode Pembayaran: QRIS vs Transfer Bank */}
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold text-neutral-300">
                        Informasi Rekening &amp; Metode Pembayaran Panitia
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRegPaymentMethod('qris')}
                          className={`min-h-[46px] p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                            regPaymentMethod === 'qris'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                              : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          <QrCode className="w-4 h-4" />
                          <span>QRIS</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRegPaymentMethod('bank')}
                          className={`min-h-[46px] p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                            regPaymentMethod === 'bank'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                              : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          <Building2 className="w-4 h-4" />
                          <span>Transfer Bank</span>
                        </button>
                      </div>

                      {regPaymentMethod === 'qris' ? (
                        <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center space-y-2.5">
                          <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                            NMID : ID1026523687097
                          </div>
                          <div className="bg-white p-2.5 rounded-xl inline-block shadow-inner">
                            <img
                              src={GECKOHUB_QRIS_URL}
                              alt="NMID : ID1026523687097"
                              className="w-44 h-44 object-contain mx-auto"
                            />
                          </div>
                          <div className="text-xs font-bold text-neutral-300 tracking-wide">
                            SATU QRIS UNTUK SEMUA
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {(['BCA', 'BRI', 'BNI', 'Mandiri'] as EventBankName[]).map((bank) => (
                              <button
                                key={bank}
                                type="button"
                                onClick={() => setRegBankName(bank)}
                                className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                                  regBankName === bank
                                    ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                                    : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                                }`}
                              >
                                {bank}
                              </button>
                            ))}
                          </div>

                          <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="text-[11px] text-neutral-400">
                                Rekening {selectedBankInfo.bank} · a.n. {selectedBankInfo.holder}
                              </div>
                              <div className="text-sm font-mono font-black text-emerald-400 tracking-wider">
                                {selectedBankInfo.number}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(selectedBankInfo.number);
                                setCopiedBankNo(true);
                                setTimeout(() => setCopiedBankNo(false), 2000);
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              {copiedBankNo ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedBankNo ? 'Tersalin' : 'Salin'}</span>
                            </button>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                              Nama Pengirim Rekening (Opsional)
                            </label>
                            <input
                              type="text"
                              value={regSenderAccount}
                              onChange={(e) => setRegSenderAccount(e.target.value)}
                              placeholder="Contoh: Budi Santoso - BCA"
                              className="w-full min-h-[40px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>
                      )}

                      {/* Mandatory Upload Bukti Pembayaran (JPG, JPEG, PNG) + Preview */}
                      <div className="p-3.5 rounded-xl bg-neutral-950 border border-emerald-500/30 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block text-xs font-bold text-white">
                            Upload Bukti Pembayaran
                          </label>
                          {regPaymentProof && (
                            <button
                              type="button"
                              onClick={() => {
                                setRegPaymentProof(undefined);
                                setRegPaymentProofName(undefined);
                              }}
                              className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                            >
                              Hapus Foto
                            </button>
                          )}
                        </div>

                        {regPaymentProof && (
                          <div className="rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 p-2 space-y-1.5">
                            <img
                              src={regPaymentProof}
                              alt="Preview Bukti Pembayaran"
                              className="w-full max-h-56 object-contain rounded-lg bg-black mx-auto"
                            />
                            {regPaymentProofName && (
                              <div className="text-[11px] text-emerald-300 text-center truncate">
                                File terpilih: {regPaymentProofName}
                              </div>
                            )}
                          </div>
                        )}

                        <label className="w-full min-h-[44px] px-3 py-2.5 bg-neutral-900 hover:bg-neutral-800 border border-dashed border-emerald-500/40 rounded-xl text-xs text-neutral-200 font-semibold flex items-center justify-center gap-2 cursor-pointer">
                          <Upload className="w-4 h-4 text-emerald-400" />
                          <span>
                            {regPaymentProof
                              ? 'Ganti Foto Bukti Transfer'
                              : 'Pilih Foto Bukti Transfer / QRIS'}
                          </span>
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                            onChange={handlePaymentProofUpload}
                            className="hidden"
                          />
                        </label>

                        <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                          Setelah mengirim bukti transfer, status pendaftaran otomatis menjadi{' '}
                          <span className="text-amber-300 font-semibold">Menunggu Verifikasi</span>. Tiket Digital &amp; QR Code resmi diterbitkan setelah disetujui Panitia.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Navigation Footer */}
                <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-2">
                  {wizardStep > 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRegError(null);
                        setWizardStep((prev) => (prev === 3 ? 2 : 1));
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Sebelumnya</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEventWizardPost(null)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                  )}

                  {wizardStep < 3 ? (
                    <button
                      type="button"
                      onClick={handleNextWizardStep}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Lanjut</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={isSubmittingReg || !regPaymentProof}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span>
                        {isSubmittingReg ? 'Mengirim...' : 'Kirim Pembayaran'}
                      </span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Status Pembayaran & E-Ticket Digital Modal */}
      {ticketModalRef && (() => {
        const ticketPost = allPosts.find((p) => p.id === ticketModalRef.postId);
        const participant: ForumEventParticipant | undefined = ticketPost?.eventParticipants?.find(
          (p) => p.userId === ticketModalRef.userId
        );
        if (!ticketPost || !participant) return null;

        const payStatus: EventPaymentStatus =
          participant.paymentStatus || (participant.ticketCode ? 'paid' : 'unpaid');
        const ticketCode = formatParticipantTicketCodeLabel(participant);
        const isPaid = payStatus === 'paid' && Boolean(ticketCode);
        const isCheckedOut = participant.checkInStatus === 'checked_out';
        const isCheckedIn = participant.checkInStatus === 'checked_in';
        const isOwnTicket = participant.userId === callerIdentity.userId;
        const registrationNumber = participant.registrationNumber || '';
        const qrPayload = isPaid ? buildParticipantQrPayload(ticketPost.id, participant) : '';
        const reuploadBankInfo = EVENT_BANK_ACCOUNTS[reuploadBankName];

        return (
          <div
            className="fixed inset-0 z-60 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
            onClick={() => setTicketModalRef(null)}
          >
            <div
              className={`w-full max-w-lg bg-neutral-900 rounded-2xl overflow-hidden shadow-2xl my-auto border ${
                isPaid
                  ? 'border-emerald-500/40'
                  : payStatus === 'rejected'
                  ? 'border-rose-500/40'
                  : 'border-amber-500/40'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Ticket className={`w-5 h-5 shrink-0 ${isPaid ? 'text-emerald-400' : 'text-amber-400'}`} />
                  <div className="min-w-0">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider block ${
                        isPaid ? 'text-emerald-400' : payStatus === 'rejected' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    >
                      {isPaid ? 'E-Ticket Event' : 'Status Pembayaran Event'}
                    </span>
                    <h3 className="text-sm font-extrabold text-white truncate">
                      {ticketPost.title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTicketModalRef(null)}
                  className="min-h-[40px] min-w-[40px] rounded-full bg-neutral-900 text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                {isPaid ? (
                  /* OFFICIAL DIGITAL TICKET + QR CODE (ONLY AFTER ADMIN APPROVAL) */
                  <>
                    <div className="p-4 rounded-2xl bg-neutral-950 border border-emerald-500/30 flex flex-col items-center text-center gap-3">
                      <RealEventQrCode payload={qrPayload} codeLabel={ticketCode} />

                      <div className="space-y-1.5 w-full">
                        {registrationNumber && (
                          <div className="text-[11px] font-mono text-neutral-400">
                            No. Registrasi:{' '}
                            <span className="text-emerald-300 font-bold">{registrationNumber}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-center gap-2 flex-wrap">
                          <span className="px-3 py-1.5 rounded-xl bg-neutral-900 border border-emerald-500/40 font-sans text-sm font-black text-emerald-400 tracking-normal inline-flex items-center justify-center gap-1.5 flex-wrap">
                            <span className="text-xs font-sans font-semibold text-neutral-400 tracking-normal">Kode :</span>
                            <span>{ticketCode}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(ticketCode);
                              setCopiedTicketCode(true);
                              setTimeout(() => setCopiedTicketCode(false), 2000);
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedTicketCode ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedTicketCode ? 'Tersalin' : 'Salin'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          Lunas · {participant.paymentMethod === 'bank' ? `Transfer ${participant.bankName || 'Bank'}` : 'QRIS'}
                          {typeof participant.totalAmount === 'number'
                            ? ` (Rp ${participant.totalAmount.toLocaleString('id-ID')})`
                            : ''}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg border ${
                            isCheckedOut
                              ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40'
                              : isCheckedIn
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {isCheckedOut
                            ? `Sudah Check-Out${participant.checkedOutAt ? ` · ${formatIndoDateTime(participant.checkedOutAt)}` : ''}`
                            : isCheckedIn
                              ? `Sudah Check-In${participant.checkedInAt ? ` · ${formatIndoDateTime(participant.checkedInAt)}` : ''}`
                              : 'Belum Check-In'}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isDownloadingTicket}
                        onClick={() => handleDownloadTicketPng(ticketPost, participant)}
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {isDownloadingTicket ? 'Menyiapkan File PNG...' : 'Unduh E-Ticket (PNG)'}
                        </span>
                      </button>
                    </div>
                  </>
                ) : (
                  /* NON-PAID STATUS VIEW (NO TICKET / NO QR CODE BEFORE ADMIN APPROVAL) */
                  <div
                    className={`p-4 rounded-2xl border space-y-2.5 ${
                      payStatus === 'rejected'
                        ? 'bg-rose-500/10 border-rose-500/40'
                        : 'bg-amber-500/10 border-amber-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${getPaymentStatusBadgeStyle(
                          payStatus
                        )}`}
                      >
                        {payStatus === 'rejected' ? (
                          <XCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>Status: {getPaymentStatusLabel(payStatus)}</span>
                      </span>
                      {participant.paymentSubmittedAt && (
                        <span className="text-[11px] text-neutral-400">
                          Dikirim: {formatIndoDateTime(participant.paymentSubmittedAt)}
                        </span>
                      )}
                    </div>

                    {payStatus === 'paid' && !ticketCode && (
                      <p className="text-xs text-emerald-300 leading-relaxed text-justify">
                        <strong>Pembayaran Valid</strong> — E-Ticket akan diterbitkan otomatis setelah seluruh hewan dinyatakan <strong>Lolos Screening</strong> oleh Panitia Grading &amp; Screening.
                      </p>
                    )}

                    {payStatus === 'pending_verification' && (
                      <p className="text-xs text-amber-300 leading-relaxed text-justify">
                        Bukti pembayaran Anda telah disimpan dan sedang diperiksa oleh Panitia. E-Ticket akan diterbitkan otomatis setelah pembayaran disetujui dan hewan Lolos Screening.
                      </p>
                    )}

                    {payStatus === 'rejected' && (
                      <div className="space-y-1.5 text-xs">
                        <p className="text-rose-200 leading-relaxed">
                          Pembayaran ditolak oleh Panitia. Silakan unggah ulang bukti transfer yang valid di bawah ini.
                        </p>
                        {participant.paymentRejectionReason && (
                          <div className="p-2.5 rounded-xl bg-neutral-950/80 border border-rose-500/30 text-rose-200 flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold text-rose-300">Alasan Penolakan: </span>
                              {participant.paymentRejectionReason}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {payStatus === 'unpaid' && (
                      <p className="text-xs text-neutral-300 leading-relaxed">
                        Pendaftaran belum memiliki bukti pembayaran terverifikasi. Unggah bukti transfer di bawah ini untuk diproses Panitia.
                      </p>
                    )}
                  </div>
                )}

                {/* Participant & Schedule Metadata */}
                <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">Peserta:</span>
                    <span className="font-bold text-white text-right">
                      {participant.farmName ? `${participant.farmName} (${participant.userName})` : participant.userName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">No. WhatsApp:</span>
                    <span className="text-neutral-200 text-right">
                      {participant.phone || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">Kota/Kab:</span>
                    <span className="text-neutral-200 text-right">
                      {participant.city || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">Jadwal &amp; Lokasi:</span>
                    <span className="text-neutral-200 text-right">
                      {formatEventDate(ticketPost.eventDate)} · {ticketPost.eventTime} · {ticketPost.eventLocation}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">Total Tagihan ({participant.geckos?.length || 0} Hewan):</span>
                    <span className="font-mono font-bold text-emerald-400 text-right">
                      {typeof participant.totalAmount === 'number'
                        ? `Rp ${participant.totalAmount.toLocaleString('id-ID')}`
                        : '-'}
                    </span>
                  </div>
                </div>

                {/* Bukti Pembayaran Terunggah */}
                {participant.paymentProofUrl && (
                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-neutral-300">Bukti Transfer Terunggah</span>
                      <button
                        type="button"
                        onClick={() => setProofZoomUrl(participant.paymentProofUrl || null)}
                        className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Zoom Foto</span>
                      </button>
                    </div>
                    <img
                      src={participant.paymentProofUrl}
                      alt="Bukti Pembayaran"
                      onClick={() => setProofZoomUrl(participant.paymentProofUrl || null)}
                      className="w-full max-h-44 object-contain rounded-lg bg-black border border-neutral-800 cursor-pointer"
                    />
                  </div>
                )}

                {/* Registered Geckos & Classes */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-white">
                    Daftar Hewan &amp; Kelas Terdaftar ({participant.geckos?.length || 0})
                  </div>
                  {participant.geckos && participant.geckos.length > 0 ? (
                    <div className="space-y-2">
                      {participant.geckos.map((g, i) => {
                        const scrStatus = g.screeningStatus || 'pending_screening';
                        const isNeedsRevision = scrStatus === 'needs_revision';
                        const isResubmittingThis = resubmitTargetGeckoId === g.id;
                        const scrLabel =
                          scrStatus === 'passed'
                            ? 'Lolos Screening'
                            : scrStatus === 'needs_revision'
                            ? 'Perlu Perbaikan Foto'
                            : scrStatus === 'failed'
                            ? 'Tidak Lolos Screening'
                            : 'Menunggu Screening';
                        const scrClass =
                          scrStatus === 'passed'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : scrStatus === 'needs_revision'
                            ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                            : scrStatus === 'failed'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

                        return (
                          <div
                            key={g.id || i}
                            className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {(g.photoTopUrl || g.photoUrl) && (
                                  <img
                                    src={g.photoTopUrl || g.photoUrl}
                                    alt={g.geckoName}
                                    className="w-10 h-10 rounded-lg object-cover border border-neutral-800 shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="font-bold text-white truncate">
                                    {g.entryCode ? `[${g.entryCode}] ` : ''}
                                    {g.geckoName} · {g.morph}
                                  </div>
                                  <div className="text-[11px] text-neutral-400">
                                    {g.species} · {g.sex}
                                    {g.weight ? ` · ${g.weight}` : ''}
                                  </div>
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                                  {g.eventClass}
                                </span>
                                <span className={`px-2 py-0.5 rounded-md border text-[9px] font-bold ${scrClass}`}>
                                  {scrLabel}
                                </span>
                              </div>
                            </div>

                            {g.screeningNote && (
                              <div className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-300">
                                <span className="font-bold text-white">Catatan Screening: </span>
                                {g.screeningNote}
                                {g.screeningRevisionDeadline && (
                                  <div className="text-[10px] text-amber-300 mt-0.5">
                                    Batas perbaikan: {formatIndoDateTime(g.screeningRevisionDeadline)}
                                  </div>
                                )}
                              </div>
                            )}

                            {isNeedsRevision && isOwnTicket && (
                              <div className="pt-1">
                                {!isResubmittingThis ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setResubmitTargetGeckoId(g.id);
                                      setResubmitTop(undefined);
                                      setResubmitSide(undefined);
                                      setResubmitFront(undefined);
                                      setResubmitNote('');
                                      setResubmitError(null);
                                    }}
                                    className="w-full py-2 px-3 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-300 text-[11px] font-bold cursor-pointer"
                                  >
                                    Unggah Ulang Foto Screening
                                  </button>
                                ) : (
                                  <div className="p-3 rounded-xl bg-neutral-900 border border-orange-500/40 space-y-2.5">
                                    <div className="text-[11px] font-bold text-white">
                                      Perbaikan Foto Screening — {g.geckoName}
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                      {(
                                        [
                                          { angle: 'top' as const, label: 'Tampak Atas', val: resubmitTop },
                                          { angle: 'side' as const, label: 'Samping', val: resubmitSide },
                                          { angle: 'front' as const, label: 'Depan', val: resubmitFront }
                                        ]
                                      ).map((slot) => (
                                        <div key={slot.angle}>
                                          {!slot.val ? (
                                            <label className="w-full min-h-[60px] p-1 bg-neutral-950 border border-dashed border-neutral-700 rounded-lg text-[10px] text-neutral-300 flex flex-col items-center justify-center gap-0.5 text-center cursor-pointer">
                                              <ImagePlus className="w-3 h-3 text-emerald-400" />
                                              <span>{slot.label}</span>
                                              <input
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) => handleResubmitAngleUpload(slot.angle, e)}
                                                className="hidden"
                                              />
                                            </label>
                                          ) : (
                                            <div className="rounded-lg overflow-hidden border border-emerald-500/40 p-0.5 bg-neutral-950">
                                              <img
                                                src={slot.val}
                                                alt={slot.label}
                                                className="w-full h-12 object-cover rounded"
                                              />
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                    <input
                                      type="text"
                                      value={resubmitNote}
                                      onChange={(e) => setResubmitNote(e.target.value)}
                                      placeholder="Catatan tambahan perbaikan (opsional)"
                                      className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                                    />
                                    {resubmitError && (
                                      <p className="text-[11px] text-rose-300 font-semibold">{resubmitError}</p>
                                    )}
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setResubmitTargetGeckoId(null)}
                                        className="flex-1 py-1.5 rounded-lg bg-neutral-800 text-neutral-300 text-[11px] font-bold cursor-pointer"
                                      >
                                        Batal
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSubmittingResubmit}
                                        onClick={() => handleSubmitScreeningResubmit(ticketPost.id, g.id)}
                                        className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                      >
                                        {isSubmittingResubmit ? 'Mengirim...' : 'Kirim Foto Perbaikan'}
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-500">Terdaftar sebagai peserta reguler.</p>
                  )}
                </div>

                {/* Inline Re-Upload Form if Rejected or Unpaid */}
                {(payStatus === 'rejected' || payStatus === 'unpaid') && isOwnTicket && (
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-emerald-500/30 space-y-3">
                    <div className="text-xs font-bold text-white">
                      {payStatus === 'rejected'
                        ? 'Kirim Ulang Bukti Pembayaran'
                        : 'Upload Bukti Pembayaran'}
                    </div>

                    {reuploadError && (
                      <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300">
                        {reuploadError}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setReuploadMethod('qris')}
                        className={`min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer ${
                          reuploadMethod === 'qris'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                            : 'bg-neutral-900 text-neutral-300 border-neutral-800'
                        }`}
                      >
                        QRIS
                      </button>
                      <button
                        type="button"
                        onClick={() => setReuploadMethod('bank')}
                        className={`min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer ${
                          reuploadMethod === 'bank'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                            : 'bg-neutral-900 text-neutral-300 border-neutral-800'
                        }`}
                      >
                        Transfer Bank
                      </button>
                    </div>

                    {reuploadMethod === 'bank' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-4 gap-1.5">
                          {(['BCA', 'BRI', 'BNI', 'Mandiri'] as EventBankName[]).map((bank) => (
                            <button
                              key={bank}
                              type="button"
                              onClick={() => setReuploadBankName(bank)}
                              className={`min-h-[34px] rounded-lg border text-[11px] font-bold cursor-pointer ${
                                reuploadBankName === bank
                                  ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                                  : 'bg-neutral-900 text-neutral-300 border-neutral-800'
                              }`}
                            >
                              {bank}
                            </button>
                          ))}
                        </div>
                        <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] text-neutral-300">
                          {reuploadBankInfo.bank}:{' '}
                          <span className="font-mono font-bold text-emerald-400">{reuploadBankInfo.number}</span>{' '}
                          (a.n. {reuploadBankInfo.holder})
                        </div>
                        <input
                          type="text"
                          value={reuploadSenderAccount}
                          onChange={(e) => setReuploadSenderAccount(e.target.value)}
                          placeholder="Nama pengirim rekening (opsional)"
                          className="w-full min-h-[38px] px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    )}

                    {reuploadProof && (
                      <img
                        src={reuploadProof}
                        alt="Preview Bukti Baru"
                        className="w-full max-h-44 object-contain rounded-lg bg-black border border-neutral-800"
                      />
                    )}

                    <label className="w-full min-h-[40px] px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-dashed border-emerald-500/40 rounded-xl text-xs text-neutral-200 font-semibold flex items-center justify-center gap-2 cursor-pointer">
                      <Upload className="w-4 h-4 text-emerald-400" />
                      <span>
                        {reuploadProof
                          ? `Ganti Foto (${reuploadProofName || 'Terpilih'})`
                          : 'Pilih Foto Bukti Transfer'}
                      </span>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                        onChange={handleReuploadProofSelect}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={isSubmittingReupload || !reuploadProof}
                      onClick={() => handleSubmitReuploadPayment(ticketPost.id)}
                      className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span>
                        {isSubmittingReupload ? 'Mengirim...' : 'Kirim Pembayaran'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Actions (Verified Check-In / Check-Out Banner, Cancel ONLY before Paid) */}
                <div className="pt-2 space-y-2">
                  {isPaid && isCheckedOut && (
                    <div className="p-3 rounded-xl bg-yellow-500/15 border border-yellow-500/40 text-yellow-300 text-xs font-bold text-center flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        SUDAH CHECK-OUT
                        {participant.checkedOutAt
                          ? ` · ${formatIndoDateTime(participant.checkedOutAt)}`
                          : ''}
                      </span>
                    </div>
                  )}
                  {isPaid && !isCheckedOut && isCheckedIn && (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold text-center flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Check-In Berhasil Terverifikasi</span>
                    </div>
                  )}

                  {isOwnTicket && !isPaid && (
                    <button
                      type="button"
                      disabled={isCancellingReg}
                      onClick={() => handleCancelEventRegistration(ticketPost.id)}
                      className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-neutral-400 hover:text-rose-300 border border-neutral-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {isCancellingReg ? 'Membatalkan...' : 'Batalkan Pendaftaran Event'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Proof Zoom Lightbox inside Forum */}
      {proofZoomUrl && (
        <div
          className="fixed inset-0 z-70 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setProofZoomUrl(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between">
              <span className="text-xs font-bold text-white">Pratinjau Bukti Pembayaran</span>
              <button
                type="button"
                onClick={() => setProofZoomUrl(null)}
                className="p-1.5 rounded-full bg-neutral-900 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-black">
              <img
                src={proofZoomUrl}
                alt="Bukti Pembayaran"
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Chat Media Zoom Lightbox */}
      {chatMediaZoom && (
        <div
          className="fixed inset-0 z-70 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setChatMediaZoom(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between">
              <span className="text-xs font-bold text-white">Pratinjau Media Chat</span>
              <button
                type="button"
                onClick={() => setChatMediaZoom(null)}
                className="p-1.5 rounded-full bg-neutral-900 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-black">
              <img
                src={chatMediaZoom.url}
                alt="Media Chat"
                className="max-h-[78vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Admin Warn Member Modal */}
      {warnTarget && (
        <div
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setWarnTarget(null)}
        >
          <div
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">
                  Beri Peringatan ke {warnTarget.userName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWarnTarget(null)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {warnTarget.messagePreview && (
              <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 line-clamp-2">
                {warnTarget.messagePreview}
              </div>
            )}
            <form onSubmit={handleSubmitWarnMember} className="space-y-3">
              <textarea
                required
                rows={3}
                value={warnReason}
                onChange={(e) => setWarnReason(e.target.value)}
                placeholder="Tulis alasan atau isi peringatan resmi dari Admin Utama..."
                className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500 resize-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWarnTarget(null)}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingMod}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingMod ? 'Mengirim...' : 'Kirim Peringatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Restrict / Unrestrict Member Modal */}
      {restrictTarget && (
        <div
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRestrictTarget(null)}
        >
          <div
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-400" />
                <h3 className="text-sm font-bold text-white">
                  {restrictTarget.currentlyRestricted
                    ? `Cabut Pembatasan ${restrictTarget.userName}`
                    : `Batasi Anggota: ${restrictTarget.userName}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRestrictTarget(null)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitRestrictMember} className="space-y-3">
              {restrictTarget.currentlyRestricted ? (
                <p className="text-xs text-neutral-300">
                  Cabut pembatasan agar anggota ini dapat mengirim pesan kembali di grup komunitas?
                </p>
              ) : (
                <textarea
                  rows={3}
                  value={restrictReason}
                  onChange={(e) => setRestrictReason(e.target.value)}
                  placeholder="Alasan pembatasan chat (opsional)..."
                  className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 resize-none"
                />
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRestrictTarget(null)}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingMod}
                  className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 ${
                    restrictTarget.currentlyRestricted
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950'
                      : 'bg-rose-600 hover:bg-rose-500 text-white'
                  }`}
                >
                  {isSubmittingMod
                    ? 'Memproses...'
                    : restrictTarget.currentlyRestricted
                    ? 'Cabut Pembatasan'
                    : 'Batasi Anggota'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Chat Message Modal */}
      {reportChatTarget && (
        <div
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReportChatTarget(null)}
        >
          <div
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Laporkan Pesan Anggota</h3>
              </div>
              <button
                type="button"
                onClick={() => setReportChatTarget(null)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 line-clamp-2">
              {reportChatTarget.text ||
                (reportChatTarget.mediaType === 'video' ? '[Pesan Video]' : '[Pesan Foto]')}
            </div>
            <form onSubmit={handleSubmitChatReport} className="space-y-3">
              <textarea
                required
                rows={3}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Jelaskan alasan laporan (spam, penipuan, kata kasar, dll)..."
                className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 resize-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportChatTarget(null)}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReport}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingReport ? 'Mengirim...' : 'Kirim Laporan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin PIN Unlock Modal */}
      {showAdminAuthModal && (
        <div
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAdminAuthModal(false)}
        >
          <div
            className="w-full max-w-sm bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Autentikasi Admin Komunitas</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminAuthModal(false)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-400">
              Masukkan PIN Admin untuk mengirim pesan sebagai Admin, mengelola Event, dan moderasi anggota.
            </p>
            <form onSubmit={handleAdminAuthSubmit} className="space-y-3">
              <input
                type="password"
                required
                autoFocus
                value={adminPinInput}
                onChange={(e) => setAdminPinInput(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              {adminPinError && <p className="text-xs text-rose-400">{adminPinError}</p>}
              <button
                type="submit"
                disabled={isVerifyingAdmin}
                className="w-full min-h-[44px] py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50"
              >
                {isVerifyingAdmin ? 'Memverifikasi...' : 'Masuk Admin'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Barcode / QR Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isBarcodeScannerOpen}
        onClose={() => setIsBarcodeScannerOpen(false)}
        onDetected={(decodedValue) => {
          setIsBarcodeScannerOpen(false);
          setVerifyBarcodeValue(decodedValue);
        }}
      />

      {/* Ticket / Account Barcode Verification Modal */}
      <TicketVerificationModal
        scannedCode={verifyBarcodeValue}
        onClose={() => setVerifyBarcodeValue(null)}
        adminToken={adminToken}
        onAdminTokenObtained={(tok) => setAdminToken(tok)}
        onStaffAuthenticated={onStaffAuthenticated}
        onTicketUpdated={() => {
          fetchForumData(true);
          onForumActivity?.();
        }}
      />

      {/* Jastip Kontes Modal (Peserta Kontes & Portal Penyedia Jastip) */}
      <JastipContestModal
        isOpen={isJastipModalOpen}
        onClose={() => setIsJastipModalOpen(false)}
        callerIdentity={callerIdentity}
        initialEventId={jastipInitialEventId}
        onJastipActivity={() => {
          fetchForumData(true);
          onForumActivity?.();
        }}
      />

      {/* Create Sticker Studio Modal */}
      {isCreateStickerOpen && (
        <div
          className="fixed inset-0 z-[115] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !isSavingCustomSticker && setIsCreateStickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#FFFFFF] border border-[#E5E7EB] rounded-t-3xl sm:rounded-3xl shadow-[0_12px_40px_rgba(15,23,42,0.14)] overflow-hidden animate-in zoom-in-95"
          >
            <div className="px-4 py-3.5 bg-[#FFFFFF] border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 text-[#079669]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M7 3h10a4 4 0 0 1 4 4v6.5a1.5 1.5 0 0 1-.44 1.06l-5.99 6A1.5 1.5 0 0 1 13.5 21H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z"
                    fill="currentColor"
                    fillOpacity="0.16"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M14.5 20.5V16a2 2 0 0 1 2-2H21"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 8.5v5M9.5 11h5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                <h3 className="text-sm font-bold text-[#1F2937]">
                  {resolvedLang === 'en' ? 'Create Sticker' : 'Buat Stiker'}
                </h3>
              </div>
              <button
                type="button"
                disabled={isSavingCustomSticker}
                onClick={() => setIsCreateStickerOpen(false)}
                aria-label={resolvedLang === 'en' ? 'Close Create Sticker' : 'Tutup Buat Stiker'}
                className="p-1.5 rounded-full text-[#374151] hover:text-[#1F2937] hover:bg-[#F3F4F6] cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 bg-[#FFFFFF]">
              <input
                ref={createStickerFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleSelectCreateStickerFile}
                className="hidden"
              />

              {/* Sticker Canvas Preview / Upload Trigger */}
              <div className="flex flex-col items-center justify-center">
                {createStickerPreviewUrl ? (
                  <div className="relative flex flex-col items-center gap-2">
                    <div className="w-48 h-48 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-center p-2 shadow-sm">
                      <img
                        src={createStickerPreviewUrl}
                        alt={resolvedLang === 'en' ? 'Custom sticker preview' : 'Pratinjau stiker kustom'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => createStickerFileInputRef.current?.click()}
                      className="text-xs font-semibold text-[#079669] hover:text-[#047857] flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{resolvedLang === 'en' ? 'Change Photo' : 'Ganti Foto'}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => createStickerFileInputRef.current?.click()}
                    className="w-full py-10 px-4 rounded-2xl border-2 border-dashed border-[#A7F3D0] bg-[#F8FAFC] hover:bg-[#ECFDF5] transition-colors flex flex-col items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#079669]">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-bold text-[#1F2937]">
                        {resolvedLang === 'en' ? 'Choose Image' : 'Pilih Gambar'}
                      </p>
                      <p className="text-[11px] text-[#6B7280] mt-0.5">
                        {resolvedLang === 'en'
                          ? 'Automatically cropped cleanly into a chat sticker'
                          : 'Otomatis dipotong rapi menjadi stiker chat'}
                      </p>
                    </div>
                  </button>
                )}
              </div>

              {createStickerSourceUrl && (
                <>
                  {/* Shape & Fit Controls */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6B7280] mb-1.5">
                        {resolvedLang === 'en' ? 'Sticker Shape' : 'Bentuk Stiker'}
                      </label>
                      <div className="grid grid-cols-3 gap-1 bg-[#F8FAFC] border border-[#E5E7EB] p-1 rounded-xl">
                        {(
                          [
                            { id: 'diecut', label: 'Die-Cut' },
                            { id: 'circle', label: resolvedLang === 'en' ? 'Circle' : 'Bulat' },
                            { id: 'plain', label: resolvedLang === 'en' ? 'Plain' : 'Polos' }
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setCreateStickerShape(opt.id)}
                            className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                              createStickerShape === opt.id
                                ? 'bg-[#079669] text-[#FFFFFF]'
                                : 'text-[#6B7280] hover:text-[#1F2937]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6B7280] mb-1.5">
                        {resolvedLang === 'en' ? 'Photo Size' : 'Ukuran Foto'}
                      </label>
                      <div className="grid grid-cols-2 gap-1 bg-[#F8FAFC] border border-[#E5E7EB] p-1 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setCreateStickerFit('cover')}
                          className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                            createStickerFit === 'cover'
                              ? 'bg-[#079669] text-[#FFFFFF]'
                              : 'text-[#6B7280] hover:text-[#1F2937]'
                          }`}
                        >
                          {resolvedLang === 'en' ? 'Fill' : 'Isi Penuh'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreateStickerFit('contain')}
                          className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                            createStickerFit === 'contain'
                              ? 'bg-[#079669] text-[#FFFFFF]'
                              : 'text-[#6B7280] hover:text-[#1F2937]'
                          }`}
                        >
                          {resolvedLang === 'en' ? 'Fit' : 'Pas Utuh'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Optional Caption Input & Full Color Palette */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold text-[#6B7280]">
                        {resolvedLang === 'en'
                          ? 'Sticker Text (Optional)'
                          : 'Teks di Stiker (Opsional)'}
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { color: '#ffffff', id: 'Putih', en: 'White' },
                            { color: '#000000', id: 'Hitam', en: 'Black' },
                            { color: '#ef4444', id: 'Merah', en: 'Red' },
                            { color: '#f97316', id: 'Oranye', en: 'Orange' },
                            { color: '#facc15', id: 'Kuning', en: 'Yellow' },
                            { color: '#84cc16', id: 'Hijau Muda', en: 'Lime' },
                            { color: '#22c55e', id: 'Hijau', en: 'Green' },
                            { color: '#06b6d4', id: 'Cyan', en: 'Cyan' },
                            { color: '#3b82f6', id: 'Biru', en: 'Blue' },
                            { color: '#6366f1', id: 'Indigo', en: 'Indigo' },
                            { color: '#a855f7', id: 'Ungu', en: 'Purple' },
                            { color: '#ec4899', id: 'Pink', en: 'Pink' }
                          ] as const
                        ).map((c) => (
                          <button
                            key={c.color}
                            type="button"
                            aria-label={
                              resolvedLang === 'en'
                                ? `Text color ${c.en}`
                                : `Warna teks ${c.id}`
                            }
                            title={resolvedLang === 'en' ? c.en : c.id}
                            onClick={() => setCreateStickerTextColor(c.color)}
                            style={{ backgroundColor: c.color }}
                            className={`w-4 h-4 rounded-full border-2 cursor-pointer transition-transform ${
                              createStickerTextColor.toLowerCase() === c.color
                                ? 'border-[#079669] scale-125 ring-1 ring-[#079669]/30'
                                : 'border-[#D1D5DB] hover:scale-110'
                            }`}
                          />
                        ))}
                        <label
                          title={resolvedLang === 'en' ? 'Pick any color' : 'Pilih warna bebas'}
                          className="relative w-4 h-4 rounded-full border-2 border-[#D1D5DB] cursor-pointer overflow-hidden hover:scale-110 transition-transform"
                          style={{
                            background:
                              'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)'
                          }}
                        >
                          <input
                            type="color"
                            value={createStickerTextColor}
                            onChange={(e) => setCreateStickerTextColor(e.target.value)}
                            aria-label={
                              resolvedLang === 'en' ? 'Pick custom text color' : 'Pilih warna teks'
                            }
                            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                    <input
                      type="text"
                      maxLength={24}
                      value={createStickerText}
                      onChange={(e) => setCreateStickerText(e.target.value)}
                      placeholder={
                        resolvedLang === 'en' ? 'Add sticker text...' : 'Tulis teks stiker...'
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#1F2937] placeholder-[#6B7280] focus:outline-none focus:border-[#079669] focus:ring-2 focus:ring-[#079669]/15"
                    />
                  </div>

                  {/* Save & Send Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={!createStickerPreviewUrl || isSavingCustomSticker}
                      onClick={() => {
                        if (!createStickerPreviewUrl) return;
                        const label =
                          createStickerText.trim() ||
                          (resolvedLang === 'en' ? 'My Sticker' : 'Stiker Saya');
                        const newSticker: CartoonStickerItem = {
                          id: `custom-stk-${Date.now()}`,
                          label,
                          keywords: `custom ${label.toLowerCase()} stiker saya`,
                          src: createStickerPreviewUrl,
                          isCustom: true
                        };
                        setCustomStickers((prev) => {
                          const next = [newSticker, ...prev].slice(0, 12);
                          saveCustomStickersToStorage(next);
                          return next;
                        });
                        setIsCreateStickerOpen(false);
                        setShowEmojiPicker(true);
                        setPickerTab('stickers');
                        showToast(
                          resolvedLang === 'en'
                            ? 'Sticker saved to your sticker list!'
                            : 'Stiker disimpan ke daftar stiker!'
                        );
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] text-xs font-bold text-[#079669] cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      {resolvedLang === 'en' ? 'Save Sticker' : 'Simpan Stiker'}
                    </button>
                    <button
                      type="button"
                      disabled={!createStickerPreviewUrl || isSavingCustomSticker || isSendingChat}
                      onClick={async () => {
                        if (!createStickerPreviewUrl) return;
                        setIsSavingCustomSticker(true);
                        try {
                          const label =
                            createStickerText.trim() ||
                            (resolvedLang === 'en' ? 'My Sticker' : 'Stiker Saya');
                          const newSticker: CartoonStickerItem = {
                            id: `custom-stk-${Date.now()}`,
                            label,
                            keywords: `custom ${label.toLowerCase()} stiker saya`,
                            src: createStickerPreviewUrl,
                            isCustom: true
                          };
                          setCustomStickers((prev) => {
                            const next = [newSticker, ...prev].slice(0, 12);
                            saveCustomStickersToStorage(next);
                            return next;
                          });
                          setIsCreateStickerOpen(false);
                          await handleSendSticker(newSticker);
                        } finally {
                          setIsSavingCustomSticker(false);
                        }
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#079669] hover:bg-[#047857] text-xs font-bold text-[#FFFFFF] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{resolvedLang === 'en' ? 'Send Sticker' : 'Kirim Stiker'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <ContestLeaderboardModal
        isOpen={Boolean(leaderboardEvent)}
        eventId={leaderboardEvent?.id || ''}
        eventTitle={leaderboardEvent?.title || ''}
        onClose={() => setLeaderboardEvent(null)}
      />
    </div>
  );
};
