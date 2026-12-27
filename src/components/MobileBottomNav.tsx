import React from 'react';
import { Home, Gavel, Plus, MessageSquareQuote, User } from 'lucide-react';
import { SellerInfo } from '../types/gecko';

interface MobileBottomNavProps {
  activeTab: 'all' | 'auction' | 'marketplace';
  onSelectTab: (tab: 'all' | 'auction' | 'marketplace') => void;
  onCreateListing: () => void;
  onOpenForum: () => void;
  onOpenAccount: () => void;
  activeAuctionsCount: number;
  currentBreeder: SellerInfo | null;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onCreateListing,
  onOpenForum,
  onOpenAccount,
  activeAuctionsCount,
  currentBreeder
}) => {
  return (
    <nav
      aria-label="Navigasi Mobile"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-neutral-950/95 backdrop-blur-md border-t border-neutral-800 shadow-[0_-4px_20px_rgba(0,0,0,0.2)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-5 items-center h-16 max-w-lg mx-auto px-1">
        <button
          type="button"
          onClick={() => {
            onSelectTab('all');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
            activeTab === 'all' ? 'text-emerald-400 font-bold' : 'text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] leading-none">Beranda</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab('auction');
            window.scrollTo({ top: 320, behavior: 'smooth' });
          }}
          className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
            activeTab === 'auction' ? 'text-emerald-400 font-bold' : 'text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <div className="relative">
            <Gavel className="w-5 h-5" />
            {activeAuctionsCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-neutral-950 font-mono font-black text-[9px] flex items-center justify-center leading-none">
                {activeAuctionsCount}
              </span>
            )}
          </div>
          <span className="text-[10px] leading-none">Lelang</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onCreateListing}
            aria-label="Pasang Lelang atau Jual Gecko"
            className="-mt-4 w-12 h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-neutral-950 shadow-lg shadow-emerald-500/30 flex items-center justify-center cursor-pointer transition-transform border-2 border-neutral-950"
          >
            <Plus className="w-6 h-6 stroke-[2.75]" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenForum}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-neutral-400 hover:text-emerald-400 transition-colors cursor-pointer"
        >
          <MessageSquareQuote className="w-5 h-5" />
          <span className="text-[10px] leading-none">Forum</span>
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-neutral-400 hover:text-emerald-400 transition-colors cursor-pointer min-w-0"
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] leading-none truncate max-w-[60px]">
            {currentBreeder ? currentBreeder.farmName.split(' ')[0] : 'Akun'}
          </span>
        </button>
      </div>
    </nav>
  );
};
