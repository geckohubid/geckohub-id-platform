import React, { useState, useEffect, useRef } from 'react';
import { GeckoItem } from '../types/gecko';
import { 
  AlertTriangle, 
  Flame, 
  Gavel, 
  Bell, 
  Volume2, 
  VolumeX, 
  X, 
  Zap,
  ArrowRight,
  Clock
} from 'lucide-react';

interface AuctionUrgencyAlertProps {
  auctions: GeckoItem[];
  onSelectGecko: (gecko: GeckoItem) => void;
  onSimulateUrgency?: () => void;
}

export const AuctionUrgencyAlert: React.FC<AuctionUrgencyAlertProps> = ({
  auctions,
  onSelectGecko
}) => {
  const [now, setNow] = useState(Date.now());
  const [isAudioEnabled, setIsAudioEnabled] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [simulatedUrgentId, setSimulatedUrgentId] = useState<string | null>(null);
  const [simulatedEndTime, setSimulatedEndTime] = useState<number | null>(null);
  const [showBrowserToast, setShowBrowserToast] = useState(true);
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastSoundTimeRef = useRef<number>(0);

  // Tick every 1s only when an auction is within 90s or simulation is active; otherwise check every 10s
  useEffect(() => {
    const hasImminent = Boolean(simulatedUrgentId) || auctions.some((a) => {
      if (a.type !== 'auction' || a.auctionDetails?.status !== 'active') return false;
      const diff = a.auctionDetails.endTime - Date.now();
      return diff > 0 && diff <= 90000;
    });
    const delay = hasImminent ? 1000 : 10000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setNow(Date.now());
    }, delay);
    return () => clearInterval(timer);
  }, [auctions, simulatedUrgentId]);

  // Web Audio synthesizer for urgent alert chime
  const playUrgentChime = () => {
    if (!isAudioEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.15); // E6 note

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // Audio not supported or blocked by browser autoplay policy
    }
  };

  // Find any auction that is <= 60 seconds (1 minute) from ending and > 0
  const urgentAuction = React.useMemo(() => {
    // If a manual simulation is running
    if (simulatedUrgentId && simulatedEndTime) {
      const remaining = simulatedEndTime - now;
      if (remaining > 0) {
        const found = auctions.find(a => a.id === simulatedUrgentId);
        if (found) {
          return {
            gecko: found,
            remainingSeconds: Math.ceil(remaining / 1000),
            isSimulated: true
          };
        }
      }
    }

    // Check real active auctions
    for (const auction of auctions) {
      if (auction.type === 'auction' && auction.auctionDetails && auction.auctionDetails.status === 'active') {
        const remainingMs = auction.auctionDetails.endTime - now;
        if (remainingMs > 0 && remainingMs <= 60000) {
          return {
            gecko: auction,
            remainingSeconds: Math.ceil(remainingMs / 1000),
            isSimulated: false
          };
        }
      }
    }
    return null;
  }, [auctions, now, simulatedUrgentId, simulatedEndTime]);

  // Periodic chime when urgent
  useEffect(() => {
    if (urgentAuction && !isDismissed && isAudioEnabled) {
      const currentTime = Date.now();
      if (currentTime - lastSoundTimeRef.current > 4000) {
        playUrgentChime();
        lastSoundTimeRef.current = currentTime;
      }
    }
  }, [urgentAuction, now, isDismissed, isAudioEnabled]);

  const handleTriggerSimulation = () => {
    const firstAuction = auctions.find(a => a.type === 'auction' && a.auctionDetails);
    if (firstAuction) {
      setSimulatedUrgentId(firstAuction.id);
      setSimulatedEndTime(Date.now() + 55 * 1000); // 55 seconds
      setIsDismissed(false);
      setShowBrowserToast(true);
      if (isAudioEnabled) playUrgentChime();
    }
  };

  const handleStopSimulation = () => {
    setSimulatedUrgentId(null);
    setSimulatedEndTime(null);
  };

  if (!urgentAuction && !simulatedUrgentId) {
    return (
      <div className="fixed bottom-3 right-3 z-30">
        <button
          onClick={handleTriggerSimulation}
          title="Uji simulasi notifikasi lelang tersisa < 1 menit"
          className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-neutral-900/90 hover:bg-neutral-800 text-amber-400 border border-amber-500/40 text-xs font-semibold backdrop-blur-sm shadow-lg transition-transform active:scale-95 cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5 animate-bounce" />
          <span>Simulasi Alert &lt; 1 Menit</span>
        </button>
      </div>
    );
  }

  if (isDismissed || !urgentAuction) {
    return (
      <div className="fixed bottom-3 right-3 z-30 flex items-center gap-2">
        <button
          onClick={() => setIsDismissed(false)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 text-white text-xs font-bold animate-pulse shadow-lg cursor-pointer"
        >
          <Flame className="w-3.5 h-3.5" />
          <span>Buka Alert Urgent ({urgentAuction?.remainingSeconds || 0}s)</span>
        </button>
        {simulatedUrgentId && (
          <button
            onClick={handleStopSimulation}
            className="px-2 py-1 rounded-full bg-neutral-800 text-neutral-400 hover:text-white text-xs cursor-pointer"
          >
            Hentikan Simulasi
          </button>
        )}
      </div>
    );
  }

  const { gecko, remainingSeconds } = urgentAuction;
  const currentBid = gecko.auctionDetails?.currentBid || gecko.price;

  return (
    <>
      {/* 1. Simulated Browser Push Notification Toast in Top Right */}
      {showBrowserToast && (
        <div className="fixed top-18 sm:top-20 right-3 sm:right-6 z-50 max-w-sm w-full bg-neutral-900/95 border-2 border-red-500 rounded-2xl shadow-2xl p-4 backdrop-blur-md animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center text-white shrink-0 animate-bounce">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-red-400 uppercase tracking-wider">
                    Notifikasi Browser • GeckoHub
                  </span>
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-white leading-tight">
                  Waktu Lelang Segera Berakhir!
                </h4>
              </div>
            </div>
            <button
              onClick={() => setShowBrowserToast(false)}
              className="text-neutral-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-neutral-300 mt-2 line-clamp-2">
            Lelang untuk <strong>{gecko.name}</strong> tersisa <strong>{remainingSeconds} detik</strong> lagi. Segera pasang bid tertinggi Anda!
          </p>

          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-amber-400 font-mono font-bold">
              Bid Saat Ini: Rp {currentBid.toLocaleString('id-ID')}
            </span>
            <button
              onClick={() => {
                onSelectGecko(gecko);
                setShowBrowserToast(false);
              }}
              className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>Bid Cepat</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Floating High-Urgency Bottom Alert Bar with Audio Chime & Direct Bidding */}
      <div className="fixed bottom-4 left-3 right-3 sm:left-6 sm:right-6 max-w-4xl mx-auto z-50">
        <div className="relative bg-gradient-to-r from-red-950/95 via-neutral-900/95 to-red-950/95 border-2 border-red-500/80 rounded-2xl p-3.5 sm:p-4 shadow-2xl backdrop-blur-md flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4 ring-4 ring-red-500/20 animate-in slide-in-from-bottom-5">
          
          {/* Left: Flame Icon & Warning Title */}
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative w-12 h-12 rounded-xl bg-red-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-red-600/50">
              <Flame className="w-7 h-7 animate-pulse text-amber-200" />
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-amber-400 rounded-full animate-ping" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-red-500 text-white">
                  URGENT LEV-1
                </span>
                <span className="text-xs font-bold text-red-300 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  TERSISA KURANG DARI 1 MENIT!
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                {gecko.name}
              </h3>
              <div className="text-xs text-neutral-300 flex items-center gap-2">
                <span>Morph: <strong className="text-emerald-400">{gecko.morph}</strong></span>
                <span>•</span>
                <span>Bid Terkini: <strong className="text-amber-400 font-mono">Rp {currentBid.toLocaleString('id-ID')}</strong></span>
              </div>
            </div>
          </div>

          {/* Center: Digital Countdown Box */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-black/70 border border-red-500/60 rounded-xl px-4 py-1.5 text-center shadow-inner">
              <div className="text-[10px] uppercase font-bold text-red-400 tracking-wider">Hitung Mundur</div>
              <div className="text-2xl sm:text-3xl font-black text-red-400 font-mono tracking-wider tabular-nums animate-pulse">
                00:{remainingSeconds < 10 ? `0${remainingSeconds}` : remainingSeconds}
              </div>
            </div>

            {/* Audio chime toggle */}
            <button
              onClick={() => {
                const nextState = !isAudioEnabled;
                setIsAudioEnabled(nextState);
                if (nextState) playUrgentChime();
              }}
              title={isAudioEnabled ? "Matikan suara peringatan" : "Aktifkan suara alarm lelang"}
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                isAudioEnabled 
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                  : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-white'
              }`}
            >
              {isAudioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          {/* Right: Action Buttons */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <button
              onClick={() => onSelectGecko(gecko)}
              className="flex-1 md:flex-initial px-5 py-2.5 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 shadow-lg shadow-red-600/40 active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Gavel className="w-4 h-4" />
              <span>Pasang Bid Sekarang!</span>
            </button>

            <button
              onClick={() => setIsDismissed(true)}
              aria-label="Sembunyikan Notifikasi"
              className="p-2 rounded-xl bg-neutral-800/80 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
