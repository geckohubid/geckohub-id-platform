import React, { useState } from 'react';
import { SellerInfo } from '../types/gecko';
import { ShoppingBag, ShieldCheck, Dna, MessageCircle, MessageSquareQuote, User, Bell, CheckCircle, Clock, X, Gavel } from 'lucide-react';

export interface AppNotification {
  id: string;
  title: string;
  desc: string;
  time: string;
  badge: string;
  isRead?: boolean;
}

interface NavbarProps {
  activeTab: 'all' | 'auction' | 'marketplace';
  setActiveTab: (tab: 'all' | 'auction' | 'marketplace') => void;
  onOpenCalculator: () => void;
  onOpenDOA: () => void;
  onOpenCreateListing?: () => void;
  onOpenRegisterBreeder?: () => void;
  onOpenAdmin?: () => void;
  blacklistedCount?: number;
  onSelectBreeder?: (seller: SellerInfo) => void;
  currentBreeder?: SellerInfo | null;
  isRestoringSession?: boolean;
  onOpenCart?: () => void;
  cartCount?: number;
  activeAuctionsCount: number;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  notifications?: AppNotification[];
  onMarkNotificationsRead?: () => void;
  onOpenAboutUs?: () => void;
  onOpenDiscussionForum?: () => void;
}

export const Navbar: React.FC<NavbarProps> = React.memo(({
  activeTab,
  setActiveTab,
  onOpenCalculator,
  onOpenDOA,
  onOpenRegisterBreeder,
  currentBreeder,
  isRestoringSession = false,
  activeAuctionsCount,
  notifications = [],
  onMarkNotificationsRead,
  onOpenAboutUs,
  onOpenDiscussionForum
}) => {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const hiddenNotificationTitles = new Set([
    'pesan resmi admin komunitas',
    'pesanan resmi admin komunitas',
    'jastip kontes berhasil terdaftar',
    'pesanan jastip kontes baru',
    'pesanan jastip ditolak'
  ]);

  const visibleNotifications = notifications.filter(
    (n) => !hiddenNotificationTitles.has(String(n?.title || '').trim().toLowerCase())
  );

  const displayNotifications = visibleNotifications.length > 0 ? visibleNotifications : [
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

  const unreadCount = displayNotifications.filter(n => !n.isRead).length;

  return (
    <header className="sticky top-0 z-40 bg-neutral-950/90 backdrop-blur-md border-b border-neutral-800 transition-colors">
      <div className="max-w-7xl min-[1440px]:max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-6 px-2.5 sm:px-6 lg:px-8 py-2 sm:py-3">
        
        {/* Left Side: Brand Logo + Tombol Notifikasi, Forum, Buat Akun, dan Daftar Jastiper Kontes */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-1 lg:flex-initial lg:shrink-0 min-w-0">
          {/* Logo Baru GeckoHub.id (Tanpa tulisan GeckoHub.Id) */}
          <a 
            href="/" 
            onClick={(e) => { e.preventDefault(); setActiveTab('all'); }} 
            className="group shrink-0 flex items-center"
            title="GeckoHub.id"
          >
            <img
              src="/assets/aistudio/IMG-20260813-WA0020_2__c26664e7.jpg"
              alt="GeckoHub.id"
              decoding="async"
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-full object-contain ring-2 ring-emerald-500/50 shadow-md group-hover:scale-105 transition-transform shrink-0 bg-white"
            />
          </a>

          {/* Tombol Notifikasi, Forum, dan Buat Akun */}
          <div className="flex items-center gap-1 sm:gap-2 ml-auto mr-3 sm:mr-5 lg:ml-3 xl:ml-5 lg:mr-0 flex-wrap lg:flex-nowrap justify-end">
            {/* Tombol Notifikasi Sebelah Kanan Logo GeckoHub.Id */}
            <div className="relative">
              <button
                onClick={() => setIsNotificationsOpen(prev => !prev)}
                aria-label="Buka Notifikasi"
                title="Notifikasi Aktivitas GeckoHub"
                className="relative p-[7px] sm:p-2 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-emerald-500 text-neutral-300 hover:text-white transition-all text-xs font-semibold cursor-pointer shadow-sm active:scale-95 flex items-center justify-center shrink-0"
              >
                <Bell className="w-4 h-4 text-emerald-400" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-neutral-950 font-mono font-black text-[10px] flex items-center justify-center shadow-md animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Dropdown Notifikasi */}
              {isNotificationsOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setIsNotificationsOpen(false)} 
                  />
                  <div className="fixed left-3 right-3 top-14 sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-2 sm:w-96 max-w-[calc(100vw-1.5rem)] bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2">
                    <div className="p-3 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
                        <h4 className="text-xs font-bold text-white truncate">Notifikasi Aktivitas</h4>
                        <span className="text-[10px] bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded font-mono border border-emerald-800 shrink-0">
                          {displayNotifications.length} Info
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onMarkNotificationsRead?.()}
                          className="text-[10px] text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                        >
                          Tandai Dibaca
                        </button>
                        <button
                          onClick={() => setIsNotificationsOpen(false)}
                          className="text-neutral-400 hover:text-white p-0.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-neutral-800/80">
                      {displayNotifications.map((n) => (
                        <div key={n.id} className="p-3 hover:bg-neutral-850/60 transition-colors space-y-1">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                              {n.title}
                            </span>
                            <span className="text-neutral-500 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-neutral-600" />
                              {n.time}
                            </span>
                          </div>
                          <p className="text-xs text-neutral-300 leading-relaxed pl-3">{n.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Tombol Forum GeckoHub Community */}
            {onOpenDiscussionForum && (
              <button
                onClick={onOpenDiscussionForum}
                aria-label="GeckoHub Community"
                title="Buka GeckoHub Community (Event, Diskusi & Pengumuman)"
                className="flex lg:hidden items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition-all text-xs sm:text-[13px] font-bold cursor-pointer shrink-0 shadow-sm active:scale-95"
              >
                <MessageSquareQuote className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">GeckoHub Community</span>
                <span className="sm:hidden text-xs">Forum</span>
              </button>
            )}

            {/* 3. Tombol Akun dengan logo akun (User) */}
            {onOpenRegisterBreeder && (
              <button
                onClick={onOpenRegisterBreeder}
                disabled={isRestoringSession}
                aria-label={currentBreeder ? currentBreeder.farmName : 'Buat Akun'}
                title={currentBreeder ? `Profil ${currentBreeder.farmName}` : 'Masuk atau Buat Akun'}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-emerald-500/80 bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 font-bold text-xs sm:text-[13px] transition-all cursor-pointer shadow-sm active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <User className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="max-w-[115px] truncate">
                  {isRestoringSession
                    ? '...'
                    : currentBreeder
                    ? currentBreeder.farmName
                    : 'Buat Akun'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right Side: Clean Nav Links on Desktop */}
        <nav className="hidden lg:flex items-center gap-3 xl:gap-5 2xl:gap-6 text-[13px] xl:text-sm font-medium text-neutral-300 flex-nowrap min-w-0">
          <button
            onClick={() => setActiveTab('all')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white cursor-pointer ${
              activeTab === 'all' ? 'text-emerald-400 font-semibold' : 'text-neutral-400'
            }`}
          >
            Semua Koleksi
          </button>
          <button
            onClick={() => setActiveTab('auction')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'auction' ? 'text-emerald-400 font-semibold' : 'text-neutral-400'
            }`}
          >
            <Gavel className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Lelang</span>
            {activeAuctionsCount > 0 && (
              <span className="text-xs bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded font-mono">
                {activeAuctionsCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('marketplace')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'marketplace' ? 'text-emerald-400 font-semibold' : 'text-neutral-400'
            }`}
          >
            <ShoppingBag className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Marketplace</span>
          </button>
          {onOpenDiscussionForum && (
            <button
              onClick={onOpenDiscussionForum}
              title="Buka Forum GeckoHub Community"
              className="transition-colors whitespace-nowrap shrink-0 text-neutral-400 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Forum</span>
            </button>
          )}
          <button
            onClick={onOpenCalculator}
            className="transition-colors whitespace-nowrap shrink-0 text-neutral-400 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Dna className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="xl:hidden">Kalkulator</span>
            <span className="hidden xl:inline">Kalkulator Morph</span>
          </button>
          <button
            onClick={onOpenDOA}
            className="transition-colors whitespace-nowrap shrink-0 text-neutral-400 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="xl:hidden">Garansi D.O.A</span>
            <span className="hidden xl:inline">Garansi D.O.A 100%</span>
          </button>
          {onOpenAboutUs && (
            <button
              onClick={onOpenAboutUs}
              className="transition-colors whitespace-nowrap shrink-0 text-neutral-400 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <span>Tentang Kami</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
});
