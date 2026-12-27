import React, { useState, useMemo, useRef, useEffect } from 'react';
import { SellerInfo, GeckoItem, BuyerReview, ProductStatusCode, isGeckoSold } from '../types/gecko';
import { 
  X, 
  CheckCircle, 
  MapPin, 
  Star, 
  Calendar, 
  ShoppingBag, 
  ShieldCheck, 
  Edit3,  
  Save, 
  Plus, 
  Sparkles, 
  User, 
  ThumbsUp, 
  Send,
  Phone,
  Camera,
  Share2,
  Check,
  Eye,
  EyeOff,
  Copy,
  LogOut,
  Pencil,
  TrendingUp,
  TrendingDown,
  Wallet,
  DollarSign,
  PieChart,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  FileSpreadsheet,
  Instagram,
  Youtube
} from 'lucide-react';
import { SellerBadgeEmblem, getSellerReputationInfo, SELLER_BADGE_TIERS } from './SellerBadges';
import { GeckoCertificateSection } from './GeckoCertificateSection';
import { SellerPaymentSettingsSection } from './SellerPaymentSettingsSection';
import { safeLocalStorageSetItem } from '../utils/safeStorage';
import { AppLanguage } from '../utils/autoTranslate';
import { formatSejakLabel } from '../utils/formatJoinDate';

const TikTokIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg 
    viewBox="0 0 24 24" 
    fill="currentColor" 
    className={`${className} inline-block shrink-0`}
  >
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.89 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.31 0 .61.05.9.14V9.38a6.37 6.37 0 0 0-.9-.06A6.34 6.34 0 0 0 3.15 15.66 6.34 6.34 0 0 0 9.49 22a6.34 6.34 0 0 0 6.34-6.34V8.58c1.37.99 3.03 1.57 4.82 1.57V6.69h-1.06z"/>
  </svg>
);

interface BreederProfileModalProps {
  seller: SellerInfo | null;
  onClose: () => void;
  geckos: GeckoItem[];
  onSelectGecko: (gecko: GeckoItem) => void;
  isOwner?: boolean;
  onUpdateBreeder?: (updatedSeller: SellerInfo) => void;
  onOpenCreateListing?: () => void;
  reviews?: BuyerReview[];
  onAddReview?: (review: BuyerReview) => void;
  onDeleteReview?: (reviewId: string) => void;
  isAdmin?: boolean;
  onSignOut?: () => void;
  isAccountBlacklisted?: boolean;
  blacklistReason?: string;
  onOpenBlacklistAppeal?: (identifier: string) => void;
  onOpenVerifyCertificate?: (certCode: string, sig: string) => void;
  onToggleGeckoSoldStatus?: (
    gecko: GeckoItem,
    targetStatus: ProductStatusCode,
    note?: string
  ) => Promise<{ success: boolean; error?: string }> | void;
  currentBreeder?: SellerInfo | null;
  theme?: 'dark' | 'light';
  appLanguage?: AppLanguage;
}

export const BreederProfileModal: React.FC<BreederProfileModalProps> = ({
  seller,
  onClose,
  geckos,
  onSelectGecko,
  isOwner = false,
  onUpdateBreeder,
  onOpenCreateListing,
  reviews = [],
  onAddReview,
  onDeleteReview,
  onSignOut,
  isAccountBlacklisted = false,
  blacklistReason,
  onOpenBlacklistAppeal,
  onOpenVerifyCertificate,
  currentBreeder,
  theme = 'dark',
  appLanguage = 'id'
}) => {
  const [activeTab, setActiveTab] = useState<'tentang' | 'sertifikat' | 'ulasan' | 'reputasi' | 'katalog' | 'keuangan' | 'pembayaran' | 'kode-unik'>('tentang');
  
  // Katalog filter inside dashboard: 'all' | 'auction' | 'marketplace'
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'auction' | 'marketplace'>('all');

  const financeStorageKey = seller?.uniqueCode
    ? 'geckohub_finances_' + seller.uniqueCode
    : 'geckohub_finances_' + (seller?.farmName || 'default');

  const loadSellerFinances = () => {
    if (!seller) return [];
    try {
      const primarySaved = localStorage.getItem(financeStorageKey);
      if (primarySaved) {
        const parsed = JSON.parse(primarySaved);
        if (Array.isArray(parsed)) return parsed;
      }
      // Fallback migration only for pre-existing legacy accounts by farmName
      if (seller.uniqueCode && seller.farmName) {
        const legacySaved = localStorage.getItem('geckohub_finances_' + seller.farmName);
        if (legacySaved) {
          const parsed = JSON.parse(legacySaved);
          if (Array.isArray(parsed)) return parsed;
        }
      }
    } catch {
      // fallback
    }
    return [];
  };

  // Real-time Income & Expense Finance State (Disimpan per akun breeder di localStorage, akun baru selalu mulai dari Rp 0)
  const [finances, setFinances] = useState<Array<{
    id: string;
    type: 'income' | 'expense';
    title: string;
    category: string;
    amount: number;
    date: string;
  }>>(() => loadSellerFinances());

  useEffect(() => {
    setFinances(loadSellerFinances());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [financeStorageKey, seller?.farmName]);

  // Finance Filter & Form State
  const [financeFilter, setFinanceFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [showAddFinance, setShowAddFinance] = useState(false);
  const [financeType, setFinanceType] = useState<'income' | 'expense'>('income');
  const [financeTitle, setFinanceTitle] = useState('');
  const [financeCategory, setFinanceCategory] = useState('Penjualan Gecko');
  const [financeAmount, setFinanceAmount] = useState<string>('');

  // Real-Time Finance KPI Calculations
  const totalIncome = useMemo(() => {
    return finances.filter(f => f.type === 'income').reduce((sum, f) => sum + f.amount, 0);
  }, [finances]);

  const totalExpense = useMemo(() => {
    return finances.filter(f => f.type === 'expense').reduce((sum, f) => sum + f.amount, 0);
  }, [finances]);

  const netProfit = totalIncome - totalExpense;
  const profitPercentage = totalIncome > 0 ? Math.round((netProfit / totalIncome) * 1000) / 10 : 0;

  // Persistent Media Resolvers (Foto Profil & Background Tetap Ada Setelah Log Out & Log In)
  const currentAvatar = useMemo(() => {
    if (!seller) return null;
    if (seller.avatar) return seller.avatar;
    try {
      const keys = [
        seller.uniqueCode ? 'geckohub_profile_media_' + seller.uniqueCode : null,
        seller.farmName ? 'geckohub_profile_media_' + seller.farmName : null,
        seller.farmName ? 'geckohub_profile_media_' + seller.farmName.toLowerCase() : null,
      ].filter(Boolean) as string[];
      for (const k of keys) {
        const item = localStorage.getItem(k);
        if (item) {
          const p = JSON.parse(item);
          if (p.avatar) return p.avatar;
        }
      }
      const masterStr = localStorage.getItem('geckohub_master_photos');
      if (masterStr) {
        const master = JSON.parse(masterStr);
        const match = master[seller.farmName.toLowerCase()] || (seller.uniqueCode ? master[seller.uniqueCode.toUpperCase()] : null);
        if (match?.avatar) return match.avatar;
      }
    } catch {}
    return null;
  }, [seller]);

  const currentCover = useMemo(() => {
    if (!seller) return null;
    if (seller.coverImage) return seller.coverImage;
    try {
      const keys = [
        seller.uniqueCode ? 'geckohub_profile_media_' + seller.uniqueCode : null,
        seller.farmName ? 'geckohub_profile_media_' + seller.farmName : null,
        seller.farmName ? 'geckohub_profile_media_' + seller.farmName.toLowerCase() : null,
      ].filter(Boolean) as string[];
      for (const k of keys) {
        const item = localStorage.getItem(k);
        if (item) {
          const p = JSON.parse(item);
          if (p.coverImage) return p.coverImage;
        }
      }
      const masterStr = localStorage.getItem('geckohub_master_photos');
      if (masterStr) {
        const master = JSON.parse(masterStr);
        const match = master[seller.farmName.toLowerCase()] || (seller.uniqueCode ? master[seller.uniqueCode.toUpperCase()] : null);
        if (match?.coverImage) return match.coverImage;
      }
    } catch {}
    return null;
  }, [seller]);

  // "Tentang Saya" Edit Mode State
  const [isEditingTentang, setIsEditingTentang] = useState(false);
  const [editFarmName, setEditFarmName] = useState(seller?.farmName || '');
  const [editOwnerName, setEditOwnerName] = useState(seller?.name || '');
  const [editPhone, setEditPhone] = useState(seller?.phone || '');
  const [editLocation, setEditLocation] = useState(seller?.location || '');
  const [editSpecialty, setEditSpecialty] = useState(seller?.specialty || '');
  const [editBio, setEditBio] = useState(seller?.bio || '');
  const [editInstagram, setEditInstagram] = useState(seller?.instagram || '');
  const [editYoutube, setEditYoutube] = useState(seller?.youtube || '');
  const [editTiktok, setEditTiktok] = useState(seller?.tiktok || seller?.facebook || '');
  const [editWarrantyTerms, setEditWarrantyTerms] = useState(
    seller?.warrantyTerms || 'Garansi D.O.A 100% dengan video unboxing utuh tanpa jeda. Packing styrofoam berstandar hewan hidup.'
  );

  // Sync edit states whenever seller prop changes
  useEffect(() => {
    if (!seller) return;
    setEditFarmName(seller.farmName || '');
    setEditOwnerName(seller.name || '');
    setEditPhone(seller.phone || '');
    setEditLocation(seller.location || '');
    setEditSpecialty(seller.specialty || '');
    setEditBio(seller.bio || '');
    setEditInstagram(seller.instagram || '');
    setEditYoutube(seller.youtube || '');
    setEditTiktok(seller.tiktok || seller.facebook || '');
  }, [seller]);

  const loggedInReviewerName = useMemo(() => {
    if (!currentBreeder) return '';
    return (currentBreeder.farmName || currentBreeder.name || '').trim();
  }, [currentBreeder]);

  // New Review Form State
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [newReviewerName, setNewReviewerName] = useState('');
  const [newRating, setNewRating] = useState<number>(5);
  const [newGeckoName, setNewGeckoName] = useState('');
  const [newComment, setNewComment] = useState('');
  const [newReviewImage, setNewReviewImage] = useState<string | null>(null);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [shareToast, setShareToast] = useState(false);
  const [showSecretCode, setShowSecretCode] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  useEffect(() => {
    if (loggedInReviewerName) {
      setNewReviewerName(loggedInReviewerName);
    }
  }, [loggedInReviewerName, showReviewForm]);

  useEffect(() => {
    if (isOwner && showReviewForm) {
      setShowReviewForm(false);
    }
  }, [isOwner, showReviewForm]);

  // Quick edit modal state for: Nama Bisnis, Nama Owner, Lokasi Breeder
  const [quickEditModal, setQuickEditModal] = useState<{
    field: 'farmName' | 'name' | 'location';
    title: string;
    value: string;
  } | null>(null);

  // File Upload Refs
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const reviewImageInputRef = useRef<HTMLInputElement>(null);

  // Filter geckos belonging to this breeder
  const breederGeckos = useMemo(() => {
    if (!seller) return [];
    return geckos.filter(g => 
      g.seller.farmName.toLowerCase() === seller.farmName.toLowerCase() ||
      g.seller.name.toLowerCase() === seller.name.toLowerCase()
    );
  }, [geckos, seller]);

  const filteredCatalogGeckos = useMemo(() => {
    if (catalogFilter === 'auction') {
      return breederGeckos.filter(g => g.type === 'auction');
    }
    if (catalogFilter === 'marketplace') {
      return breederGeckos.filter(g => g.type === 'marketplace');
    }
    return breederGeckos;
  }, [breederGeckos, catalogFilter]);

  // Filter reviews for this farm
  const farmReviews = useMemo(() => {
    if (!seller) return [];
    return reviews.filter(r => 
      r.farmName.toLowerCase() === seller.farmName.toLowerCase()
    );
  }, [reviews, seller]);

  // Calculate average rating (0.0 jika belum ada ulasan pembeli, dinamis sesuai ulasan farm)
  const averageRating = useMemo(() => {
    if (farmReviews.length === 0) return 0.0;
    const total = farmReviews.reduce((sum, r) => sum + r.rating, 0);
    return Math.round((total / farmReviews.length) * 10) / 10;
  }, [farmReviews]);

  // Rating breakdown
  const ratingDistribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    farmReviews.forEach(r => {
      const star = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
      counts[star] = (counts[star] || 0) + 1;
    });
    return counts;
  }, [farmReviews]);

  const positivePercent = useMemo(() => {
    if (farmReviews.length === 0) return 0;
    const positiveCount = farmReviews.filter(r => r.rating >= 4).length;
    return Math.round((positiveCount / farmReviews.length) * 100);
  }, [farmReviews]);

  const effectiveDealsCount = useMemo(() => {
    return Math.max(0, seller?.dealsCount ?? 0);
  }, [seller?.dealsCount]);

  const effectiveRating = useMemo(() => {
    return averageRating;
  }, [averageRating]);

  const reputationInfo = useMemo(() => {
    return getSellerReputationInfo(effectiveDealsCount, effectiveRating);
  }, [effectiveDealsCount, effectiveRating]);

  if (!seller) return null;

  // Persist finances
  const saveFinances = (updated: typeof finances) => {
    setFinances(updated);
    safeLocalStorageSetItem(financeStorageKey, JSON.stringify(updated));
  };

  const handleAddFinance = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(financeAmount);
    if (!financeTitle.trim() || !val || val <= 0) return;

    const newRecord = {
      id: `f-${Date.now()}`,
      type: financeType,
      title: financeTitle.trim(),
      category: financeCategory,
      amount: val,
      date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    };

    saveFinances([newRecord, ...finances]);
    setFinanceTitle('');
    setFinanceAmount('');
    setShowAddFinance(false);
  };

  const handleDeleteFinance = (id: string) => {
    saveFinances(finances.filter(f => f.id !== id));
  };

  // Export Financial Records as CSV
  const handleExportCSV = () => {
    try {
      const headers = ['ID', 'Jenis', 'Judul Transaksi', 'Kategori', 'Nominal (Rp)', 'Tanggal'];
      const rows = finances.map(f => [
        f.id,
        f.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        `"${(f.title || '').replace(/"/g, '""')}"`,
        `"${(f.category || '').replace(/"/g, '""')}"`,
        f.amount,
        `"${f.date || ''}"`
      ]);
      const csvString = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const cleanFarmName = (seller.farmName || 'breeder').toLowerCase().replace(/[^a-z0-9]/g, '_');
      link.setAttribute('href', url);
      link.setAttribute('download', `laporan_keuangan_${cleanFarmName}_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Gagal export CSV:', err);
    }
  };

  // Helper to persist breeder profile media and fields permanently into localStorage
  const persistBreederData = (updated: Partial<SellerInfo>) => {
    try {
      const primaryKey = seller.uniqueCode
        ? 'geckohub_profile_media_' + seller.uniqueCode
        : seller.farmName
          ? 'geckohub_profile_media_' + seller.farmName.toLowerCase()
          : '';
      if (primaryKey) {
        const existing = JSON.parse(localStorage.getItem(primaryKey) || '{}');
        safeLocalStorageSetItem(primaryKey, JSON.stringify({ ...existing, ...updated }));
      }
      // Master registry so logout/login never resets photos
      const masterStr = localStorage.getItem('geckohub_master_photos') || '{}';
      const master = JSON.parse(masterStr);
      const keyName = seller.uniqueCode ? seller.uniqueCode.toUpperCase() : (seller.farmName || '').toLowerCase();
      if (keyName) {
        master[keyName] = { ...(master[keyName] || {}), ...updated };
      }
      safeLocalStorageSetItem('geckohub_master_photos', JSON.stringify(master));
    } catch {
      // ignore quota or parse errors
    }
  };

  const compressUploadedImage = (file: File, maxWidth: number, quality = 0.82): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const raw = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(raw);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => resolve(raw);
        img.src = raw;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  };

  // Handle Avatar Upload from Android / Device Storage
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressUploadedImage(file, 480, 0.84);
    if (!dataUrl) return;
    const updated: SellerInfo = { ...seller, avatar: dataUrl };
    persistBreederData({ avatar: dataUrl });
    onUpdateBreeder?.(updated);
  };

  // Handle Cover / Banner Upload from Android / Device Storage
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressUploadedImage(file, 1200, 0.82);
    if (!dataUrl) return;
    const updated: SellerInfo = { ...seller, coverImage: dataUrl };
    persistBreederData({ coverImage: dataUrl });
    onUpdateBreeder?.(updated);
  };

  // Handle Quick Edit Save for Nama Bisnis, Nama Owner, Lokasi Breeder
  const handleSaveQuickEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickEditModal || !quickEditModal.value.trim()) return;

    const trimmed = quickEditModal.value.trim();
    const updated: SellerInfo = {
      ...seller,
      [quickEditModal.field]: trimmed
    };

    if (quickEditModal.field === 'farmName') setEditFarmName(trimmed);
    if (quickEditModal.field === 'name') setEditOwnerName(trimmed);
    if (quickEditModal.field === 'location') setEditLocation(trimmed);

    persistBreederData({ [quickEditModal.field]: trimmed });
    onUpdateBreeder?.(updated);
    setQuickEditModal(null);
  };

  // Handle Share Breeder Profile
  const handleShare = async () => {
    const shareTitle = `${seller.farmName} - Profil Breeder GeckoHub.Id`;
    const shareText = `Kunjungi profil resmi ${seller.farmName} (${seller.location}) di GeckoHub.Id!`;
    const shareUrl = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        // User cancelled or fallback
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast(true);
      setTimeout(() => setShareToast(false), 3000);
    } catch (err) {
      setShareToast(true);
      setTimeout(() => setShareToast(false), 3000);
    }
  };

  // Save "Deskripsi Profil" & Media Sosial changes
  const handleSaveTentang = (e: React.FormEvent) => {
    e.preventDefault();

    const updatedSeller: SellerInfo = {
      ...seller,
      bio: editBio.trim(),
      instagram: editInstagram.trim() || undefined,
      youtube: editYoutube.trim() || undefined,
      tiktok: editTiktok.trim() || undefined,
    };

    persistBreederData({ 
      bio: editBio.trim(),
      instagram: editInstagram.trim() || undefined,
      youtube: editYoutube.trim() || undefined,
      tiktok: editTiktok.trim() || undefined,
    });
    onUpdateBreeder?.(updatedSeller);
    setIsEditingTentang(false);
  };

  const handleReviewImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressUploadedImage(file, 800, 0.78);
    if (dataUrl) {
      setNewReviewImage(dataUrl);
    }
    e.target.value = '';
  };

  // Submit buyer review
  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveReviewerName = loggedInReviewerName || newReviewerName.trim();
    if (!effectiveReviewerName || !newComment.trim()) return;

    const newReview: BuyerReview = {
      id: `rev-${Date.now()}`,
      farmName: seller.farmName,
      reviewerName: effectiveReviewerName,
      reviewerUserId: currentBreeder?.uniqueCode || undefined,
      rating: newRating,
      date: 'Hari ini',
      geckoName: newGeckoName.trim() || undefined,
      comment: newComment.trim(),
      image: newReviewImage || undefined,
      verifiedPurchase: true
    };

    onAddReview?.(newReview);
    setNewReviewerName(loggedInReviewerName || '');
    setNewGeckoName('');
    setNewComment('');
    setNewReviewImage(null);
    setNewRating(5);
    setShowReviewForm(false);
    setReviewSubmitted(true);
    setTimeout(() => setReviewSubmitted(false), 4000);
  };

  const handleWhatsApp = () => {
    const text = encodeURIComponent(
      `Halo Mas ${seller.name} (${seller.farmName}), saya melihat profil dashboard breeder Anda di GeckoHub.Id dan tertarik dengan koleksi gecko yang tersedia.`
    );
    window.open(`https://wa.me/62${seller.phone.replace(/^0/, '')}?text=${text}`, '_blank');
  };

  const getSocialUrl = (type: 'instagram' | 'youtube' | 'tiktok' | 'facebook', val?: string) => {
    if (!val || !val.trim()) {
      if (type === 'instagram') return 'https://instagram.com';
      if (type === 'youtube') return 'https://youtube.com';
      if (type === 'tiktok') return 'https://tiktok.com';
      return 'https://facebook.com';
    }
    const clean = val.trim();
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      return clean;
    }
    if (type === 'instagram') {
      return `https://instagram.com/${clean.replace(/^@/, '')}`;
    }
    if (type === 'youtube') {
      if (clean.startsWith('@')) return `https://youtube.com/${clean}`;
      return `https://youtube.com/@${clean}`;
    }
    if (type === 'tiktok') {
      return `https://tiktok.com/@${clean.replace(/^@/, '')}`;
    }
    if (type === 'facebook') {
      return `https://facebook.com/${clean.replace(/^\//, '')}`;
    }
    return clean;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-5 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-4xl lg:max-w-5xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-y-auto shadow-2xl my-2 sm:my-auto animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[94vh] scroll-smooth modal-scroll overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Share Toast */}
        {shareToast && (
          <div className="absolute top-14 right-4 z-50 px-3.5 py-2 bg-emerald-500 text-neutral-950 font-bold rounded-xl text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
            <Check className="w-4 h-4" />
            <span>Link profil {seller.farmName} berhasil disalin!</span>
          </div>
        )}

        {/* Dashboard Cover Bar (Batas Background Dinaikkan Sedikit Sesuai Garis Merah) */}
        <div className="h-44 sm:h-52 md:h-56 bg-gradient-to-r from-emerald-950 via-neutral-900 to-emerald-900/70 relative border-b border-neutral-800 shrink-0 overflow-hidden">
          {currentCover ? (
            <img 
              src={currentCover} 
              alt="Cover Profil Breeder" 
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-radial from-emerald-500/15 via-emerald-900/30 to-transparent" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/60 via-transparent to-black/30 pointer-events-none" />
          
          {/* Top Left Action: Share Button (Moved from top-right to top-left) */}
          <div className="absolute top-3 left-3 z-20">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Bagikan Profil Breeder"
              title="Bagikan Profil Breeder"
              className="p-2 rounded-full bg-neutral-950/85 hover:bg-neutral-900 text-neutral-300 hover:text-white transition-all cursor-pointer border border-neutral-800/90 shadow-md flex items-center justify-center active:scale-95"
            >
              <Share2 className="w-4 h-4 text-emerald-400" />
            </button>
          </div>

          {/* Top Right Action: Close Button */}
          <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Dashboard"
              title="Tutup Halaman"
              className="p-2 rounded-full bg-neutral-950/85 hover:bg-neutral-900 text-neutral-300 hover:text-white transition-all cursor-pointer border border-neutral-800/90 shadow-md flex items-center justify-center active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tombol Upload Gambar dari Penyimpanan Android (Hanya untuk Pemilik Akun Sendiri) */}
          {isOwner && (
            <>
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="absolute bottom-3 right-3 z-10 p-2.5 rounded-full bg-neutral-950/85 hover:bg-neutral-900 text-emerald-400 border border-neutral-700/80 backdrop-blur-md cursor-pointer transition-all shadow-md active:scale-95"
                title="Upload Foto Sampul dari Penyimpanan Android"
                aria-label="Upload Foto Sampul"
              >
                <Camera className="w-4 h-4 text-emerald-400" />
              </button>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleCoverUpload}
              />
            </>
          )}
        </div>

        {/* Profile Header Bar (Background Hitam - Semua Tulisan Sejajar di Bawah Background Hijau) */}
        <div className="px-4 sm:px-6 pt-4 pb-4 relative border-b border-neutral-800 bg-neutral-950 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
            {/* Avatar & Main Info (Sejajar dengan Background Hitam) */}
            <div className="flex items-center gap-3.5 sm:gap-4.5">
              {/* Kotak Foto Profil Breeder */}
              <div className="relative group w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-neutral-900 border-2 border-emerald-500 flex items-center justify-center text-emerald-400 font-black text-3xl sm:text-4xl shadow-xl shrink-0 overflow-hidden">
                {currentAvatar ? (
                  <img
                    src={currentAvatar}
                    alt={seller.farmName}
                    className="w-full h-full object-cover rounded-2xl"
                  />
                ) : (
                  <span>{seller.farmName.charAt(0)}</span>
                )}

                {/* Tombol Upload Foto Profil (Hanya untuk Pemilik Akun Sendiri) */}
                {isOwner && (
                  <>
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      aria-label="Upload Foto Profil Breeder"
                      title="Upload Foto Profil dari Penyimpanan Android"
                      className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-[10px] font-bold transition-opacity cursor-pointer p-1 text-center"
                    >
                      <Camera className="w-4 h-4 text-emerald-400 mb-0.5" />
                      <span>Ganti Foto</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      aria-label="Upload Foto Profil"
                      className="sm:hidden absolute bottom-1 right-1 p-1 bg-emerald-500 text-neutral-950 rounded-full shadow-md cursor-pointer"
                    >
                      <Camera className="w-3 h-3" />
                    </button>

                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarUpload}
                    />
                  </>
                )}
              </div>

              {/* Semua Tulisan Sejajar di Background Hitam dengan Tombol Edit masing-masing */}
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                    {seller.farmName}
                  </h2>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setQuickEditModal({ field: 'farmName', title: 'Nama Bisnis / Peternakan', value: seller.farmName })}
                      className="p-1 rounded-md bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-emerald-400 border border-neutral-800 transition-all cursor-pointer"
                      title="Edit Nama Bisnis"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Baris 1: Owner + Sejak (Sesuai Posisi Kotak Merah) */}
                <div className="text-xs text-neutral-300 flex items-center gap-2 flex-wrap">
                  <span className="flex items-center gap-1">
                    <span>Owner: <strong className="text-white">{seller.name}</strong></span>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => setQuickEditModal({ field: 'name', title: 'Nama Owner / Pemilik', value: seller.name })}
                        className="p-1 rounded bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-emerald-400 border border-neutral-800 transition-all cursor-pointer"
                        title="Edit Nama Owner"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                  <span className="text-neutral-600">•</span>
                  {/* Posisi logo dan tulisan Sejak dipindah ke posisi kotak merah sejajar dengan Owner */}
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{formatSejakLabel(seller)}</span>
                  </span>
                </div>

                {/* Baris 2: Lokasi Kota / Breeder */}
                <div className="text-xs text-neutral-300 flex items-center gap-1.5 flex-wrap">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{seller.location}</span>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setQuickEditModal({ field: 'location', title: 'Lokasi Breeder', value: seller.location })}
                      className="p-1 rounded bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-emerald-400 border border-neutral-800 transition-all cursor-pointer"
                      title="Edit Lokasi Breeder"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {/* 1. Rating Bintang */}
            <div className="px-3 py-2 bg-neutral-900/80 rounded-xl border border-neutral-800 flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                <Star className="w-4 h-4 fill-emerald-400 text-emerald-400" />
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 block">Rating Bintang</span>
                <span className="text-sm font-bold text-white font-mono">
                  {Number(averageRating).toFixed(1)}/5.0
                </span>
              </div>
            </div>

            {/* 2. Katalog: Logo gambar kotak berwarna hijau */}
            <div className="px-3 py-2 bg-neutral-900/80 rounded-xl border border-neutral-800 flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-emerald-400" aria-hidden="true">
                  <path d="M12 2.5L3.8 7l8.2 4.5L20.2 7 12 2.5z" />
                  <path d="M3 8.3v8.4l8.3 4.6v-8.4L3 8.3zm2.3 3.7l2.7 1.5v1.3l-2.7-1.5V12z" />
                  <path d="M12.7 12.9v8.4l8.3-4.6V8.3l-8.3 4.6z" />
                </svg>
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 block">Katalog</span>
                <span className="text-sm font-bold text-white font-mono">{breederGeckos.length}</span>
              </div>
            </div>

            {/* 3. Ulasan: Ubah tulisan Ulasan Positif jadi Ulasan */}
            <div className="px-3 py-2 bg-neutral-900/80 rounded-xl border border-neutral-800 flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                <ThumbsUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 block">Ulasan</span>
                <span className="text-sm font-bold text-white font-mono">
                  {farmReviews.length === 0 ? '0%' : `${positivePercent}%`}
                </span>
              </div>
            </div>

            {/* 4. Transaksi Sukses: Logo struk/pesanan berwarna hijau */}
            <div className="px-3 py-2 bg-neutral-900/80 rounded-xl border border-neutral-800 flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-emerald-400" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M5 3.8A1.8 1.8 0 016.8 2h10.4A1.8 1.8 0 0119 3.8v17.4a.6.6 0 01-.98.47L15.75 19.8l-1.88 1.87a.6.6 0 01-.85 0L12 20.65l-1.02 1.02a.6.6 0 01-.85 0L8.25 19.8l-2.27 1.87A.6.6 0 015 21.2V3.8zM8 6.75a.75.75 0 01.75-.75h6.5a.75.75 0 010 1.5h-6.5A.75.75 0 018 6.75zm0 4a.75.75 0 01.75-.75h6.5a.75.75 0 010 1.5h-6.5a.75.75 0 01-.75-.75zm0 4a.75.75 0 01.75-.75h6.5a.75.75 0 010 1.5h-6.5a.75.75 0 01-.75-.75z"
                  />
                </svg>
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 block">Transaksi Selesai</span>
                <span className="text-sm font-bold text-white font-mono">
                  {effectiveDealsCount}
                </span>
              </div>
            </div>
          </div>

          {isOwner && isAccountBlacklisted && (
            <div className="mt-3 p-3 rounded-xl bg-rose-950/60 border border-rose-700/70 flex flex-col items-center text-center gap-2.5 text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-rose-200 text-center">
                  Akun Anda berstatus BLACKLIST
                </p>
                <p className="text-rose-200 text-[11px] text-center">
                  Alasan: {blacklistReason || 'Pelanggaran ketentuan transaksi / lelang.'}
                </p>
              </div>
              {onOpenBlacklistAppeal && (
                <button
                  type="button"
                  onClick={() => onOpenBlacklistAppeal(seller.uniqueCode || seller.farmName || seller.name)}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-extrabold text-xs shrink-0 cursor-pointer"
                >
                  Ajukan Banding
                </button>
              )}
            </div>
          )}
        </div>

        {/* Dashboard Tabs Navigation Bar (Sticky saat discroll atas dan bawah) */}
        <div className="sticky top-0 z-30 px-4 sm:px-6 border-b border-neutral-800 bg-neutral-950/95 backdrop-blur-md flex items-center justify-between gap-4 shrink-0 overflow-x-auto transition-colors shadow-sm">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('katalog')}
              className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'katalog'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <span>Katalog</span>
            </button>

            <button
              onClick={() => setActiveTab('tentang')}
              className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'tentang'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <span>Tentang Saya</span>
            </button>

            <button
              onClick={() => setActiveTab('sertifikat')}
              className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'sertifikat'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <span>E-Sertifikat Data Gecko</span>
            </button>

            <button
              onClick={() => setActiveTab('ulasan')}
              className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'ulasan'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <span>Rating & Ulasan</span>
            </button>

            {isOwner && (
              <button
                onClick={() => setActiveTab('keuangan')}
                className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === 'keuangan'
                    ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                <span>Keuangan Real Time</span>
              </button>
            )}

            {isOwner && (
              <button
                onClick={() => setActiveTab('pembayaran')}
                className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === 'pembayaran'
                    ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                <span>Pesanan &amp; Pembayaran</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('reputasi')}
              className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'reputasi'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <span>Reputasi</span>
            </button>

            {isOwner && (
              <button
                onClick={() => setActiveTab('kode-unik')}
                className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'kode-unik'
                    ? 'border-emerald-500 text-emerald-400 bg-emerald-950/20'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                <span>Akses Masuk Akun Anda</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Body Content Area (Rapat sesuai batas garis merah) */}
        <div className="p-3.5 sm:p-5 space-y-4">

          {/* ========================================================
              TAB 2: E-SERTIFIKAT DATA GECKO
              ======================================================== */}
          {activeTab === 'sertifikat' && (
            <GeckoCertificateSection
              seller={seller}
              breederGeckos={breederGeckos}
              isOwner={isOwner}
              currentBreeder={currentBreeder}
              theme={theme}
              appLanguage={appLanguage}
              onOpenVerifyPreview={(certCode, sig) =>
                onOpenVerifyCertificate?.(certCode, sig)
              }
            />
          )}

          {/* ========================================================
              TAB: KATALOG (Gecko & Lelang Milik Farm)
              ======================================================== */}
          {activeTab === 'katalog' && (
            <div className="space-y-4">

              {/* Grid of Geckos */}
              {filteredCatalogGeckos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {filteredCatalogGeckos.map((gecko) => (
                    <div
                      key={gecko.id}
                      onClick={() => {
                        onClose();
                        onSelectGecko(gecko);
                      }}
                      className="group bg-neutral-950 border border-neutral-800 hover:border-emerald-500/70 rounded-xl overflow-hidden cursor-pointer transition-all hover:-translate-y-1 shadow-md flex flex-col"
                    >
                      <div className="relative aspect-4/3 w-full bg-neutral-900 overflow-hidden">
                        {gecko.image && gecko.image.trim() ? (
                          <img
                            src={gecko.image}
                            alt={gecko.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-neutral-500">
                            Tidak ada foto
                          </div>
                        )}
                        <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-neutral-950/80 backdrop-blur-md text-[10px] font-bold text-white border border-neutral-700">
                          {gecko.species}
                        </div>
                        {gecko.type === 'marketplace' && isGeckoSold(gecko) && (
                          <div
                            className="absolute top-2 right-2 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold tracking-wider uppercase shadow-md border border-red-400/60 pointer-events-none select-none z-10"
                          >
                            Terjual
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 flex flex-col flex-1 justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div className="min-w-0">
                              <h4 className="text-xs sm:text-sm font-bold text-white line-clamp-1">
                                {gecko.name}
                              </h4>
                              <p className="text-[11px] text-emerald-400 font-medium line-clamp-1">
                                {gecko.morph}
                              </p>
                            </div>
                            {gecko.type === 'auction' ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-yellow-400 text-neutral-950 shrink-0 flex items-center gap-1 shadow-sm">
                                <span>Lelang</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                                Marketplace
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-neutral-400 line-clamp-1 mt-1">
                            {gecko.gender} • {gecko.weight}g
                          </p>
                        </div>

                        <div className="pt-2 mt-2 border-t border-neutral-850 flex items-center justify-between">
                          <span className="text-[10px] text-neutral-500">
                            {gecko.type === 'auction' ? 'Bid Tertinggi' : 'Harga'}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-emerald-400 font-mono">
                            Rp {gecko.price.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="min-h-[220px] p-8 flex flex-col items-center justify-center text-center bg-neutral-950/60 rounded-2xl border border-neutral-800">
                  <ShoppingBag className="w-10 h-10 text-neutral-600 mx-auto mb-2.5" />
                  <p className="text-xs sm:text-sm font-bold text-neutral-300">
                    Belum menambahkan listing di katalog
                  </p>
                  {isOwner && onOpenCreateListing && (
                    <button
                      onClick={() => {
                        onClose();
                        onOpenCreateListing();
                      }}
                      className="mt-4 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs cursor-pointer shadow-sm active:scale-95 transition-all"
                    >
                      + Listing Sekarang
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ========================================================
              TAB 2: TENTANG SAYA (BISA DI-EDIT!)
              ======================================================== */}
          {activeTab === 'tentang' && (
            <div>
              {isEditingTentang ? (
                /* Form Edit Deskripsi Profil (Hanya form pengisian Deskripsi Profil saja) */
                <form onSubmit={handleSaveTentang} className="space-y-4 bg-neutral-950/70 p-5 rounded-2xl border border-neutral-800 animate-in fade-in">
                  <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                        <Edit3 className="w-4 h-4 text-emerald-400" />
                        <span>Edit Deskripsi Profil</span>
                      </h3>
                      <p className="text-xs text-neutral-400">
                        Perbarui cerita profil peternakan dan bio pengenalan breeder Anda.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsEditingTentang(false)}
                      className="p-1 text-neutral-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Deskripsi Profil
                    </label>
                    <textarea
                      rows={5}
                      required
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                      placeholder="Ceritakan pengalaman breeding Anda, fasilitas pemeliharaan, pakan gutload premium, dan komitmen kesehatan reptil..."
                    />
                  </div>

                  {/* Form Input Media Sosial Farm (Instagram, YouTube, Facebook) */}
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
                          value={editInstagram}
                          onChange={(e) => setEditInstagram(e.target.value)}
                          placeholder="Contoh: @spacegecko"
                          className="w-full px-2.5 py-1.5 text-xs bg-neutral-900 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-pink-500"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-neutral-400 block mb-1 flex items-center gap-1.5">
                          <Youtube className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          <span>YouTube</span>
                        </label>
                        <input
                          type="text"
                          value={editYoutube}
                          onChange={(e) => setEditYoutube(e.target.value)}
                          placeholder="Contoh: @SpaceGeckoReptile"
                          className="w-full px-2.5 py-1.5 text-xs bg-neutral-900 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-red-500"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-neutral-400 block mb-1 flex items-center gap-1.5">
                          <TikTokIcon className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                          <span>TikTok</span>
                        </label>
                        <input
                          type="text"
                          value={editTiktok}
                          onChange={(e) => setEditTiktok(e.target.value)}
                          placeholder="Contoh: @spacegecko.official"
                          className="w-full px-2.5 py-1.5 text-xs bg-neutral-900 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-purple-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
                    <button
                      type="button"
                      onClick={() => setIsEditingTentang(false)}
                      className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Perubahan</span>
                    </button>
                  </div>
                </form>
              ) : (
                /* View Mode Deskripsi Profil */
                <div className="space-y-4">
                  {/* Bio Card */}
                  <div className="p-4 sm:p-5 bg-neutral-950/70 rounded-2xl border border-neutral-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                        <span>Deskripsi Profil</span>
                      </h3>
                      {/* Tombol edit untuk Deskripsi Profil di pojok kanan atas */}
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditBio(seller.bio || '');
                            setEditInstagram(seller.instagram || '');
                            setEditYoutube(seller.youtube || '');
                            setEditTiktok(seller.tiktok || seller.facebook || '');
                            setIsEditingTentang(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                          title="Edit Deskripsi Profil & Media Sosial"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
                      {seller.bio ||
                        `Peternakan gecko berfokus pada seleksi genetik indukan berkualitas dan perawatan standar profesional.`}
                    </p>
                  </div>

                  {/* Social Media Link Buttons (Instagram, YouTube, TikTok side by side) */}
                  <div className="pt-2 space-y-2">
                    <span className="text-[11px] font-semibold text-neutral-400 block">
                      Media Sosial & Kontak Farm:
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <a
                        href={getSocialUrl('instagram', seller.instagram)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-purple-600/20 via-pink-600/20 to-amber-600/20 hover:from-purple-600/30 hover:via-pink-600/30 hover:to-amber-600/30 border border-pink-500/40 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                        title={seller.instagram ? `Kunjungi Instagram (${seller.instagram})` : "Kunjungi Instagram Farm"}
                      >
                        <Instagram className="w-4 h-4 text-white shrink-0" />
                        <span className="truncate">{seller.instagram ? (seller.instagram.startsWith('http') ? 'Instagram' : seller.instagram) : 'Instagram'}</span>
                      </a>

                      <a
                        href={getSocialUrl('youtube', seller.youtube)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-red-600/40 via-red-500/25 to-white/25 hover:from-red-600/50 hover:via-red-500/35 hover:to-white/35 border border-red-400/50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                        title={seller.youtube ? `Kunjungi YouTube (${seller.youtube})` : "Kunjungi YouTube Farm"}
                      >
                        <Youtube className="w-4 h-4 text-white shrink-0" />
                        <span className="truncate">{seller.youtube ? (seller.youtube.startsWith('http') ? 'YouTube' : seller.youtube) : 'YouTube'}</span>
                      </a>

                      <a
                        href={getSocialUrl('tiktok', seller.tiktok || seller.facebook)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-sky-500/35 via-white/20 to-rose-500/35 hover:from-sky-500/45 hover:via-white/30 hover:to-rose-500/45 border border-sky-400/50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                        title={seller.tiktok ? `Kunjungi TikTok (${seller.tiktok})` : "Kunjungi TikTok Farm"}
                      >
                        <TikTokIcon className="w-4 h-4 text-white shrink-0" />
                        <span className="truncate">{seller.tiktok ? (seller.tiktok.startsWith('http') ? 'TikTok' : seller.tiktok) : 'TikTok'}</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================
              TAB 3: RATING BINTANG DAN ULASAN PEMBELI
              ======================================================== */}
          {activeTab === 'ulasan' && (
            <div className="space-y-6">
              {/* Rating Overview Card */}
              <div className="p-5 bg-neutral-950/80 rounded-2xl border border-neutral-800 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                
                {/* Big Score Column */}
                <div className="md:col-span-5 text-center sm:text-left flex flex-col items-center sm:items-start justify-center">
                  <span className="text-xs text-neutral-400 font-medium">Rating Breeder</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-4xl sm:text-5xl font-black text-white font-mono">
                      {Number(averageRating).toFixed(1)}
                    </span>
                    <span className="text-sm text-neutral-500 font-mono">/ 5.0</span>
                  </div>

                  <div className="flex items-center gap-1 my-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star 
                        key={star} 
                        className={`w-5 h-5 ${
                          star <= Math.round(averageRating) 
                            ? 'fill-amber-400 text-amber-400' 
                            : 'text-neutral-700'
                        }`} 
                      />
                    ))}
                  </div>

                  <p className="text-xs text-emerald-400 font-semibold">
                    <span>
                      {farmReviews.length === 0 
                        ? '0% Pembeli Puas (0 Ulasan)' 
                        : `${positivePercent}% Pembeli Puas (${farmReviews.length} Ulasan)`}
                    </span>
                  </p>
                </div>

                {/* Rating Distribution Bars */}
                <div className="md:col-span-7 space-y-1.5 border-t sm:border-t-0 sm:border-l border-neutral-800 pt-4 sm:pt-0 sm:pl-6">
                  {[5, 4, 3, 2, 1].map((stars) => {
                    const count = ratingDistribution[stars as keyof typeof ratingDistribution] || 0;
                    const percent = farmReviews.length > 0 ? Math.round((count / farmReviews.length) * 100) : 0;
                    return (
                      <div key={stars} className="flex items-center gap-2.5 text-xs">
                        <span className="w-14 text-neutral-400 flex items-center gap-1 shrink-0">
                          <span>{stars}</span>
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        </span>

                        <div className="flex-1 h-2 bg-neutral-900 rounded-full overflow-hidden border border-neutral-800">
                          <div 
                            className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                            style={{ width: `${percent}%` }}
                          />
                        </div>

                        <span className="w-10 text-right text-neutral-500 font-mono text-[11px] shrink-0">
                          {percent}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Toast for Review Added */}
              {reviewSubmitted && (
                <div className="p-3 bg-emerald-950/80 border border-emerald-600/70 text-emerald-300 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span>Terima kasih! Ulasan bintang Anda berhasil ditambahkan ke dashboard breeder ini.</span>
                </div>
              )}

              {/* Form Tulis Ulasan Pembeli */}
              {!isOwner && showReviewForm && (
                <form onSubmit={handleSubmitReview} className="p-5 bg-neutral-950/90 rounded-2xl border border-emerald-600/40 space-y-4 animate-in slide-in-from-top-2">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
                    <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span>Tulis Ulasan & Beri Rating Bintang</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowReviewForm(false)}
                      className="text-neutral-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Interactive Star Picker */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Pilih Rating Bintang *
                    </label>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setNewRating(star)}
                          className="p-1 hover:scale-110 transition-transform cursor-pointer"
                        >
                          <Star 
                            className={`w-7 h-7 ${
                              star <= newRating 
                                ? 'fill-amber-400 text-amber-400' 
                                : 'text-neutral-700 hover:text-amber-300'
                            }`} 
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      Nama Pembeli *
                    </label>
                    <input
                      type="text"
                      required
                      readOnly={Boolean(loggedInReviewerName)}
                      value={loggedInReviewerName || newReviewerName}
                      onChange={(e) => {
                        if (!loggedInReviewerName) setNewReviewerName(e.target.value);
                      }}
                      placeholder="Contoh: Kolektor_Gecko_Jakarta"
                      className={`w-full px-3 py-2 border border-neutral-800 rounded-lg text-xs focus:outline-none focus:border-emerald-500 ${
                        loggedInReviewerName
                          ? 'bg-neutral-900/70 text-white font-semibold cursor-not-allowed'
                          : 'bg-neutral-900 text-white'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      Ulasan Pembeli *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Ceritakan kondisi gecko saat tiba, standar packing, kecepatan respons, dan kepuasan transaksi Anda..."
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Foto Ulasan (Opsional)
                    </label>
                    <input
                      ref={reviewImageInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleReviewImageUpload}
                      className="hidden"
                    />
                    {newReviewImage ? (
                      <div className="space-y-2">
                        <div className="flex justify-center">
                          <img
                            src={newReviewImage}
                            alt="Preview Foto Ulasan"
                            className="max-h-28 sm:max-h-32 max-w-[180px] rounded-xl border border-neutral-800 object-contain bg-neutral-900"
                          />
                        </div>
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => reviewImageInputRef.current?.click()}
                            className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-emerald-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Ganti Foto</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewReviewImage(null)}
                            className="px-3 py-1.5 bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-500/30 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus Foto</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => reviewImageInputRef.current?.click()}
                        className="w-full py-2.5 px-3 bg-neutral-900 hover:bg-neutral-800 border border-dashed border-neutral-700 hover:border-emerald-500/60 rounded-lg text-xs font-semibold text-neutral-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Camera className="w-4 h-4 text-emerald-400" />
                        <span>Upload Foto</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowReviewForm(false);
                        setNewReviewImage(null);
                      }}
                      className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim</span>
                    </button>
                  </div>
                </form>
              )}

              {/* List of Reviews */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-neutral-850 gap-2 flex-wrap">
                  <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                    <span>Semua Ulasan Pembeli</span>
                    <span className="text-xs text-neutral-400 font-mono">({farmReviews.length})</span>
                  </h4>
                  {!isOwner && !showReviewForm && farmReviews.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowReviewForm(true)}
                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs cursor-pointer transition-colors shrink-0"
                    >
                      + Ulasan Sekarang
                    </button>
                  )}
                </div>

                {farmReviews.length > 0 ? (
                  farmReviews.map((rev) => {
                    const isReviewAuthor = Boolean(
                      currentBreeder && (
                        (rev.reviewerUserId && currentBreeder.uniqueCode && rev.reviewerUserId === currentBreeder.uniqueCode) ||
                        rev.reviewerName.trim().toLowerCase() === (currentBreeder.farmName || '').trim().toLowerCase() ||
                        rev.reviewerName.trim().toLowerCase() === (currentBreeder.name || '').trim().toLowerCase()
                      )
                    );
                    const canDeleteReview = Boolean(onDeleteReview && !isOwner && isReviewAuthor);

                    return (
                    <div 
                      key={rev.id}
                      className="p-4 bg-neutral-950/70 rounded-xl border border-neutral-800/80 space-y-2 hover:border-neutral-700 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-emerald-950 border border-emerald-600/50 flex items-center justify-center text-emerald-400 text-xs font-bold shrink-0">
                            {rev.reviewerName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-white truncate">{rev.reviewerName}</span>
                            </div>
                            <span className="text-[10px] text-neutral-500 block">{rev.date}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {/* Star Rating */}
                          <div className="flex items-center gap-0.5 shrink-0">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star 
                                key={s} 
                                className={`w-3.5 h-3.5 ${
                                  s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-700'
                                }`} 
                              />
                            ))}
                          </div>
                          {canDeleteReview && (
                            <button
                              type="button"
                              onClick={() => onDeleteReview?.(rev.id)}
                              className="px-2 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-500/30 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              title="Hapus Ulasan"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-neutral-300 leading-relaxed">
                        "{rev.comment}"
                      </p>

                      {rev.image && (
                        <div className="pt-1 flex justify-center">
                          <img
                            src={rev.image}
                            alt={`Foto ulasan ${rev.reviewerName}`}
                            className="max-h-28 sm:max-h-32 max-w-[180px] sm:max-w-[220px] rounded-xl border border-neutral-800 object-contain bg-neutral-900"
                          />
                        </div>
                      )}
                    </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center bg-neutral-950/50 rounded-xl border border-neutral-800">
                    <p className="text-xs sm:text-sm font-bold text-neutral-300">Belum Ada Ulasan Pembeli</p>
                    <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                      Jadilah pembeli pertama yang memberikan rating bintang dan testimoni untuk breeder ini!
                    </p>
                    {!isOwner && (
                      <button
                        type="button"
                        onClick={() => setShowReviewForm(true)}
                        className="mt-3 px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs cursor-pointer transition-colors"
                      >
                        + Ulasan Sekarang
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================
              TAB 4: REPUTASI BADGE (LENCANA & PROGRES TRANSAKSI)
              ======================================================== */}
          {activeTab === 'reputasi' && (
            <div className="space-y-5 animate-in fade-in">
              {(() => {
                const { currentTier, nextTier } = reputationInfo;
                const displayBadgeId = currentTier?.id || 'bronze';
                const targetDeals = nextTier ? nextTier.minDeals : (currentTier?.minDeals || 250);
                const remainingDeals = nextTier ? Math.max(0, targetDeals - effectiveDealsCount) : 0;
                const isBlockedByRating = Boolean(nextTier && remainingDeals === 0 && effectiveRating < nextTier.minRating);
                const progressPercent = nextTier
                  ? isBlockedByRating
                    ? Math.min(99, Math.round((effectiveRating / nextTier.minRating) * 100))
                    : Math.min(100, Math.round((effectiveDealsCount / targetDeals) * 100))
                  : 100;

                return (
                  <div className="p-5 sm:p-6 bg-neutral-950/90 rounded-2xl border border-neutral-800 space-y-5 shadow-xl">
                    {/* Header Reputasi + Tier Pill */}
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        Reputasi
                      </h3>
                      {currentTier ? (
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold border ${currentTier.pillClass}`}
                        >
                          {currentTier.shortLabel}
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full text-xs font-bold border bg-neutral-800/80 text-neutral-300 border-neutral-700">
                          Badge Baru
                        </span>
                      )}
                    </div>

                    {/* Badge Emblem & Progress Target */}
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center shrink-0 shadow-inner">
                        <SellerBadgeEmblem
                          tierId={displayBadgeId}
                          className={`w-12 h-12 sm:w-14 sm:h-14 ${!currentTier ? 'opacity-65' : ''}`}
                        />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <p className="text-sm sm:text-base font-bold text-white">
                          {nextTier ? `Menuju ${nextTier.name}` : `Level Tertinggi: ${currentTier?.name}`}
                        </p>
                        <div className="text-2xl sm:text-3xl font-black text-white font-mono tabular-nums">
                          {nextTier ? `${effectiveDealsCount}/${nextTier.minDeals}` : `${effectiveDealsCount}`}
                        </div>
                        <p className="text-xs text-neutral-400">
                          {nextTier ? (
                            <>
                              {remainingDeals > 0
                                ? `${remainingDeals} transaksi selesai dan rating ${nextTier.minRating.toFixed(1)}`
                                : `Transaksi tercukupi, butuh rating minimal ${nextTier.minRating.toFixed(1)}`}
                            </>
                          ) : (
                            'Semua target transaksi & rating tertinggi telah tercapai'
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-3 bg-neutral-900 rounded-full overflow-hidden border border-neutral-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          currentTier ? currentTier.barColor : 'bg-amber-600'
                        }`}
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>

                    {isBlockedByRating && nextTier && (
                      <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 text-left leading-relaxed">
                        Rating saat ini ({effectiveRating.toFixed(1)} / 5.0) berada di bawah syarat minimal {nextTier.minRating.toFixed(1)} untuk {nextTier.name}. Penurunan rating akan menurunkan tingkatan badge ke level sebelumnya.
                      </div>
                    )}

                    {/* Bottom Row: Rating Saat Ini */}
                    <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-neutral-400 font-medium">Rating saat ini</span>
                      <span className="font-bold text-white font-mono flex items-center gap-1.5">
                        <span>{effectiveRating.toFixed(1)} / 5.0</span>
                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Ringkasan Lencana Badge */}
              <div className="p-4 sm:p-5 bg-neutral-950/60 rounded-2xl border border-neutral-800 space-y-3">
                <h4 className="text-xs sm:text-sm font-bold text-white">
                  Daftar Tingkatan Badge
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SELLER_BADGE_TIERS.map((tier) => {
                    const isAchieved = effectiveDealsCount >= tier.minDeals && effectiveRating >= tier.minRating;
                    const isCurrent = reputationInfo.currentTier?.id === tier.id;
                    return (
                      <div
                        key={tier.id}
                        className={`p-3 rounded-xl border flex items-center gap-3 ${
                          isCurrent
                            ? 'bg-emerald-950/30 border-emerald-500/50'
                            : isAchieved
                            ? 'bg-neutral-900/90 border-neutral-700'
                            : 'bg-neutral-900/40 border-neutral-800/80 opacity-80'
                        }`}
                      >
                        <SellerBadgeEmblem tierId={tier.id} className="w-10 h-10 shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-white">{tier.name}</span>
                          </div>
                          <p className="text-[11px] text-neutral-400 mt-0.5 leading-snug">
                            {tier.requirementText}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              TAB 4: KEUANGAN & PROFIT REAL TIME (HANYA PEMILIK FARM)
              ======================================================== */}
          {activeTab === 'keuangan' && isOwner && (
            <div className="space-y-5 animate-in fade-in">
              {/* Header Bar Keuangan */}
              <div className="p-4 bg-emerald-950/40 rounded-2xl border border-emerald-500/30 flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>Dashboard Pendapatan & Pengeluaran Real Time</span>
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddFinance(prev => !prev)}
                    className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Catat Transaksi Baru</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="px-3.5 py-2 bg-neutral-900/90 hover:bg-neutral-800 text-white border border-neutral-700 hover:border-emerald-500 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-95"
                    title="Unduh Laporan Keuangan CSV"
                  >
                    <Download className="w-4 h-4 text-emerald-400" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              {/* 4 KPI Cards: Pendapatan, Pengeluaran, Laba Bersih, & Persentase Profit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* 1. Total Pendapatan / Omzet */}
                <div className="p-4 bg-neutral-950/80 rounded-2xl border border-emerald-500/30 relative overflow-hidden space-y-1.5 shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-400">Total Pendapatan (Omzet)</span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                      <ArrowUpRight className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">
                    Rp {totalIncome.toLocaleString('id-ID')}
                  </div>
                  <span className="text-[10px] text-neutral-400 block">
                    Penjualan lelang & adopsi marketplace
                  </span>
                </div>

                {/* 2. Total Pengeluaran */}
                <div className="p-4 bg-neutral-950/80 rounded-2xl border border-rose-500/30 relative overflow-hidden space-y-1.5 shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-400">Total Pengeluaran</span>
                    <div className="w-7 h-7 rounded-lg bg-rose-500/15 text-rose-400 flex items-center justify-center">
                      <ArrowDownRight className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-rose-400 font-mono">
                    Rp {totalExpense.toLocaleString('id-ID')}
                  </div>
                  <span className="text-[10px] text-neutral-400 block">
                    Pakan, suplemen, box packing & listrik
                  </span>
                </div>

                {/* 3. Laba Bersih (Net Profit) */}
                <div className="p-4 bg-neutral-950/80 rounded-2xl border border-neutral-800 relative overflow-hidden space-y-1.5 shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-400">Laba Bersih (Net Profit)</span>
                    <div className="w-7 h-7 rounded-lg bg-white/10 text-white flex items-center justify-center">
                      <Wallet className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <div className={`text-xl sm:text-2xl font-black font-mono ${
                    netProfit >= 0 ? 'text-white' : 'text-rose-400'
                  }`}>
                    Rp {netProfit.toLocaleString('id-ID')}
                  </div>
                  <span className="text-[10px] text-neutral-400 block">
                    {netProfit >= 0 ? 'Surplus operasional farm' : 'Defisit operasional'}
                  </span>
                </div>

                {/* 4. Persentase Profit Margin (Warna Putih Semua Sesuai Permintaan) */}
                <div className="p-4 bg-neutral-950/80 rounded-2xl border border-white/20 relative overflow-hidden space-y-1.5 shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">Persentase Profit</span>
                    <div className="w-7 h-7 rounded-lg bg-white/10 text-white flex items-center justify-center">
                      <PieChart className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl sm:text-2xl font-black font-mono text-white">
                      {profitPercentage >= 0 ? `+${profitPercentage}%` : `${profitPercentage}%`}
                    </span>
                    <span className="text-[10px] font-semibold text-white/90">margin</span>
                  </div>
                  <span className="text-[10px] text-white/80 block">
                    {profitPercentage >= 40 ? 'Margin sangat sehat & produktif' : 'Margin operasional aktif'}
                  </span>
                </div>
              </div>

              {/* Real-time Profit Ratio Progress Bar */}
              <div className="p-4 bg-neutral-950/70 rounded-2xl border border-neutral-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <span>Rasio Pemasukan vs Pengeluaran</span>
                  </span>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="text-emerald-400">Pemasukan: {totalIncome + totalExpense > 0 ? Math.round((totalIncome / (totalIncome + totalExpense)) * 100) : 0}%</span>
                    <span className="text-neutral-500">|</span>
                    <span className="text-rose-400">Pengeluaran: {totalIncome + totalExpense > 0 ? Math.round((totalExpense / (totalIncome + totalExpense)) * 100) : 0}%</span>
                  </div>
                </div>

                <div className="h-3 w-full bg-neutral-900 rounded-full overflow-hidden flex border border-neutral-800">
                  <div 
                    className="h-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${totalIncome + totalExpense > 0 ? (totalIncome / (totalIncome + totalExpense)) * 100 : 50}%` }}
                    title={`Pemasukan: Rp ${totalIncome.toLocaleString('id-ID')}`}
                  />
                  <div 
                    className="h-full bg-rose-500 transition-all duration-500"
                    style={{ width: `${totalIncome + totalExpense > 0 ? (totalExpense / (totalIncome + totalExpense)) * 100 : 50}%` }}
                    title={`Pengeluaran: Rp ${totalExpense.toLocaleString('id-ID')}`}
                  />
                </div>
              </div>

              {/* Collapsible Form Catat Transaksi Baru */}
              {showAddFinance && (
                <form 
                  onSubmit={handleAddFinance}
                  className="p-5 bg-neutral-950 rounded-2xl border border-emerald-500/40 space-y-4 animate-in slide-in-from-top-2"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
                    <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-400" />
                      <span>Catat Arus Kas Baru Farm</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowAddFinance(false)}
                      className="text-neutral-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Jenis Transaksi: Pemasukan vs Pengeluaran */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Jenis Transaksi *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFinanceType('income');
                          if (financeCategory === 'Pakan & Nutrisi' || financeCategory === 'Packing & Kirim' || financeCategory === 'Suplemen Reptil' || financeCategory === 'Fasilitas & Inkubator') {
                            setFinanceCategory('Penjualan Gecko');
                          }
                        }}
                        className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                          financeType === 'income'
                            ? 'bg-emerald-500 text-neutral-950 border-emerald-400 shadow-md'
                            : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
                        }`}
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        <span>Pemasukan / Omzet (+Rp)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setFinanceType('expense');
                          if (financeCategory === 'Penjualan Gecko' || financeCategory === 'Adopsi Lelang') {
                            setFinanceCategory('Pakan & Nutrisi');
                          }
                        }}
                        className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                          financeType === 'expense'
                            ? 'bg-rose-500 text-neutral-950 border-rose-400 shadow-md'
                            : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
                        }`}
                      >
                        <ArrowDownRight className="w-3.5 h-3.5" />
                        <span>Pengeluaran / Biaya (-Rp)</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Judul Transaksi */}
                    <div>
                      <label className="block text-xs font-semibold text-neutral-300 mb-1">
                        Judul Transaksi *
                      </label>
                      <input
                        type="text"
                        required
                        value={financeTitle}
                        onChange={(e) => setFinanceTitle(e.target.value)}
                        placeholder={financeType === 'income' ? 'Contoh: Deals Lelang Leopard Gecko Bloodline' : 'Contoh: Beli Jangkrik Kalung 5kg + Kalsium D3'}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    {/* Kategori */}
                    <div>
                      <label className="block text-xs font-semibold text-neutral-300 mb-1">
                        Kategori *
                      </label>
                      <select
                        value={financeCategory}
                        onChange={(e) => setFinanceCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        {financeType === 'income' ? (
                          <>
                            <option value="Penjualan Gecko">Penjualan Gecko</option>
                            <option value="Adopsi Lelang">Adopsi Lelang (BIN/Final)</option>
                            <option value="Jasa Titip / Breeding">Jasa Titip / Breeding</option>
                            <option value="Penjualan Aksesoris">Penjualan Aksesoris & Kandang</option>
                            <option value="Pemasukan Lainnya">Pemasukan Lainnya</option>
                          </>
                        ) : (
                          <>
                            <option value="Pakan & Nutrisi">Pakan & Nutrisi (Jangkrik/Dubia/Ulat)</option>
                            <option value="Suplemen Reptil">Suplemen Kalsium + Vitamin D3</option>
                            <option value="Packing & Kirim">Packing & Kirim (Styrofoam/Heatpack/Kalog)</option>
                            <option value="Fasilitas & Inkubator">Fasilitas, Inkubator & Listrik</option>
                            <option value="Indukan Baru (Investasi)">Indukan Baru (Investasi Genetika)</option>
                            <option value="Pengeluaran Lainnya">Pengeluaran Lainnya</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Nominal Rupiah */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">
                      Nominal Transaksi (Rp) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-xs font-bold text-neutral-500">Rp</span>
                      <input
                        type="number"
                        min="1"
                        required
                        value={financeAmount}
                        onChange={(e) => setFinanceAmount(e.target.value)}
                        placeholder="Contoh: 750000"
                        className="w-full pl-9 pr-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
                    <button
                      type="button"
                      onClick={() => setShowAddFinance(false)}
                      className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <span>Simpan</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Real-time Ledger List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-neutral-800 flex-wrap gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                    <span>Riwayat Transaksi Farm</span>
                  </h4>

                  {/* Filter Sub-Tabs */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFinanceFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        financeFilter === 'all'
                          ? 'bg-neutral-800 text-white'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Semua ({finances.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFinanceFilter('income')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        financeFilter === 'income'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Pemasukan ({finances.filter(f => f.type === 'income').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFinanceFilter('expense')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        financeFilter === 'expense'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Pengeluaran ({finances.filter(f => f.type === 'expense').length})
                    </button>
                  </div>
                </div>

                {finances
                  .filter(f => financeFilter === 'all' || f.type === financeFilter)
                  .length > 0 ? (
                  <div className="space-y-2">
                    {finances
                      .filter(f => financeFilter === 'all' || f.type === financeFilter)
                      .map((item) => (
                        <div
                          key={item.id}
                          className="p-3.5 bg-neutral-950/70 rounded-xl border border-neutral-800 flex items-center justify-between gap-3 hover:border-neutral-700 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              item.type === 'income' 
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' 
                                : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            }`}>
                              {item.type === 'income' ? (
                                <ArrowUpRight className="w-4 h-4" />
                              ) : (
                                <ArrowDownRight className="w-4 h-4" />
                              )}
                            </div>

                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-white">{item.title}</span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-900 text-neutral-400 border border-neutral-800">
                                  {item.category}
                                </span>
                              </div>
                              <span className="text-[10px] text-neutral-500 block mt-0.5">{item.date}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className={`text-xs sm:text-sm font-black font-mono ${
                              item.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                            }`}>
                              {item.type === 'income' ? '+' : '-'}Rp {item.amount.toLocaleString('id-ID')}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleDeleteFinance(item.id)}
                              className="p-1 text-neutral-500 hover:text-rose-400 transition-colors cursor-pointer"
                              title="Hapus Transaksi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="p-8 text-center bg-neutral-950/50 rounded-xl border border-neutral-800">
                    <p className="text-xs sm:text-sm font-bold text-neutral-300">Belum Ada Transaksi Tercatat</p>
                    <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                      Klik tombol "+ Catat Transaksi Baru" untuk mulai mendokumentasikan pendapatan dan pengeluaran farm secara real time.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================
              TAB 4B: REKENING & PEMBAYARAN PENJUAL (KHUSUS OWNER)
              ======================================================== */}
          {activeTab === 'pembayaran' && isOwner && (
            <SellerPaymentSettingsSection
              seller={seller}
              currentBreeder={currentBreeder}
            />
          )}

          {/* ========================================================
              TAB 5: KODE UNIK & AKSES MASUK (DEDICATED TAB)
              ======================================================== */}
          {activeTab === 'kode-unik' && isOwner && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-4 sm:p-5 bg-neutral-950/90 rounded-2xl border border-emerald-500/40 space-y-4 shadow-xl">
                {onSignOut && (
                  <div className="flex items-center justify-start pb-3 border-b border-neutral-800">
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="px-3.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                      title="Keluar dari Akun Breeder ini"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar Akun</span>
                    </button>
                  </div>
                )}

                <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-base font-black tracking-widest text-emerald-400">
                      {showSecretCode ? (seller.uniqueCode || '-') : '••••••••••••'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowSecretCode(prev => !prev)}
                      className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer transition-colors"
                      title={showSecretCode ? "Sembunyikan Kode" : "Tampilkan Kode"}
                    >
                      {showSecretCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      disabled={!seller.uniqueCode}
                      onClick={() => {
                        if (!seller.uniqueCode) return;
                        navigator.clipboard.writeText(seller.uniqueCode);
                        setCodeCopied(true);
                        setTimeout(() => setCodeCopied(false), 2500);
                      }}
                      className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                      title="Salin Kode Unik"
                    >
                      {codeCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{codeCopied ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer Bar */}
        <div className="p-3.5 sm:p-4 border-t border-neutral-800 bg-neutral-950/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-neutral-400 hidden sm:flex">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Garansi D.O.A 100% & Rekber SafePay Resmi</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleWhatsApp}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95 whitespace-nowrap"
            >
              <span>Chat WhatsApp</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>

        {/* Modal Quick Edit: Nama Bisnis, Nama Owner, Lokasi Breeder */}
        {quickEditModal && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
            <div 
              className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 w-full max-w-md shadow-2xl space-y-4 animate-in zoom-in-95"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
                <div className="flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm font-bold text-white">Edit {quickEditModal.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickEditModal(null)}
                  className="p-1 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveQuickEdit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    {quickEditModal.title} *
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={quickEditModal.value}
                    onChange={(e) => setQuickEditModal({ ...quickEditModal, value: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                    placeholder={`Masukkan ${quickEditModal.title.toLowerCase()} baru`}
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setQuickEditModal(null)}
                    className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
