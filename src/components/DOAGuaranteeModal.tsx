import React from 'react';
import { X, ShieldCheck, CheckCircle2, FileVideo, PackageCheck } from 'lucide-react';

interface DOAGuaranteeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DOAGuaranteeModal: React.FC<DOAGuaranteeModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Standar Garansi D.O.A (Death on Arrival) 100%
              </h2>
              <p className="text-xs text-neutral-400">
                Kebijakan perlindungan transaksi komunitas reptil di GeckoHub.Id
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs text-neutral-300">
          {/* Key Guarantee Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 bg-neutral-950 border border-neutral-800 rounded-xl">
              <PackageCheck className="w-5 h-5 text-emerald-400 mb-2" />
              <h4 className="font-bold text-white text-xs mb-1">Packing Standar SNI</h4>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                Styrofoam box tebal dengan lubang sirkulasi udara, media tisu/moss steril, dan bantalan anti goncang.
              </p>
            </div>

            <div className="p-3.5 bg-neutral-950 border border-neutral-800 rounded-xl">
              <FileVideo className="w-5 h-5 text-emerald-400 mb-2" />
              <h4 className="font-bold text-white text-xs mb-1">Video Unboxing No Cut</h4>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                Merekam proses buka paket tanpa jeda atau sensor mulai dari resi luar hingga gecko dikeluarkan.
              </p>
            </div>

            <div className="p-3.5 bg-neutral-950 border border-neutral-800 rounded-xl">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 mb-2" />
              <h4 className="font-bold text-white text-xs mb-1">100% Refund / Ganti</h4>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                Jika hewan mati dalam perjalanan pengiriman resmi, dana kembali 100% atau diganti gecko sepadan.
              </p>
            </div>
          </div>

          {/* Detailed Terms */}
          <div className="p-4 bg-neutral-950/80 rounded-xl border border-neutral-800 space-y-3">
            <h4 className="font-bold text-white text-xs flex items-center gap-1.5">
              <span>Syarat & Prosedur Klaim:</span>
            </h4>
            <ul className="space-y-2 text-[11px] text-neutral-300 list-disc pl-4">
              <li>
                <strong>Waktu Klaim:</strong> Maksimal <strong>2 jam</strong> setelah paket dinyatakan diterima oleh kurir (berdasarkan tracking sistem resmi).
              </li>
              <li>
                <strong>Video Unboxing Utuh:</strong> Video harus memperlihatkan label resi pengiriman dengan jelas dan tidak boleh ada editan atau cut.
              </li>
              <li>
                <strong>Garansi Ekor Lepas (Drop Tail):</strong> Jika ekor putus saat di perjalanan akibat kelalaian kurir, pembeli berhak atas kompensasi refund 20%-30% dari harga deal.
              </li>
              <li>
                <strong>Layanan Pengiriman Resmi:</strong> Garansi hanya berlaku untuk pengiriman kilat 1 hari (Kalog Kereta, TIKI ONS, atau JNE Cargo).
              </li>
            </ul>
          </div>

          {/* Safe Escrow Notice */}
          <div className="p-3.5 bg-emerald-950/40 border border-emerald-800/60 rounded-xl flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-emerald-200">
              <strong className="block text-white mb-0.5">Rekber GeckoHub SafePay Selalu Aktif</strong>
              Dana Anda ditahan oleh sistem escrow kami dan hanya akan diteruskan ke peternak setelah Anda mengonfirmasi bahwa gecko telah tiba dengan sehat dan selamat.
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
