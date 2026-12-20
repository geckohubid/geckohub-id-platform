import React from 'react';
import { Scale, X } from 'lucide-react';
import { AppLanguage, getSavedLanguage } from '../utils/autoTranslate';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  appLanguage?: AppLanguage;
}

export const TermsModal: React.FC<TermsModalProps> = ({
  isOpen,
  onClose,
  appLanguage
}) => {
  if (!isOpen) return null;
  const isEn = (appLanguage ?? getSavedLanguage()) === 'en';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[88vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                {isEn ? 'Terms & Conditions' : 'Syarat & Ketentuan'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close Terms & Conditions' : 'Tutup Syarat & Ketentuan'}
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs text-neutral-300 leading-relaxed modal-scroll overscroll-contain">
          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 space-y-2">
            <h3 className="font-bold text-white text-xs sm:text-sm">
              {isEn ? '1. General Platform Terms' : '1. Ketentuan Umum Penggunaan Platform'}
            </h3>
            <p className="text-[11px] sm:text-xs text-neutral-400 text-justify leading-relaxed">
              {isEn
                ? 'By accessing and using GeckoHub.Id (Marketplace, Live Auction, Community Chat, Contest Events, and Jastip Services), users agree to comply with all platform rules, Indonesian animal protection laws, and transaction ethics.'
                : 'Dengan mengakses dan menggunakan layanan GeckoHub.Id (Marketplace, Lelang Live, Chat Komunitas, Event Kontes, dan Jastip Kontes), pengguna menyetujui seluruh aturan platform, hukum perlindungan hewan di Indonesia, serta etika transaksi.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 space-y-2">
            <h3 className="font-bold text-white text-xs sm:text-sm">
              {isEn ? '2. Escrow Transactions & 100% D.O.A Guarantee' : '2. Transaksi Rekber & Garansi D.O.A 100%'}
            </h3>
            <ul className="list-disc pl-5 text-[11px] sm:text-xs text-neutral-400 space-y-1.5 text-justify">
              <li>
                {isEn
                  ? 'All payments via Escrow are held securely by Admin GeckoHub.Id and disbursed within 1x24 hours after the buyer confirms healthy animal arrival.'
                  : 'Seluruh pembayaran melalui Rekber ditampung secara aman oleh Admin GeckoHub.Id dan dicairkan dalam 1x24 jam setelah pembeli mengonfirmasi hewan tiba dengan sehat.'}
              </li>
              <li>
                {isEn
                  ? '100% D.O.A (Dead on Arrival) claims require a continuous, unedited unboxing video showing the shipping label and gecko condition clearly.'
                  : 'Klaim Garansi D.O.A 100% wajib melampirkan video unboxing utuh tanpa jeda atau edit yang menampilkan resi pengiriman serta kondisi gecko secara jelas.'}
              </li>
              <li>
                {isEn
                  ? 'Shipping must use approved animal-safe courier services (TIKI) with proper ventilation and packaging.'
                  : 'Pengiriman wajib menggunakan layanan ekspedisi khusus hewan (TIKI) dengan standar kemasan aman dan berventilasi.'}
              </li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 space-y-2">
            <h3 className="font-bold text-white text-xs sm:text-sm">
              {isEn ? '3. Auction Rules & Anti Bid-and-Run' : '3. Aturan Lelang & Larangan Bid and Run'}
            </h3>
            <ul className="list-disc pl-5 text-[11px] sm:text-xs text-neutral-400 space-y-1.5 text-justify leading-relaxed">
              <li>
                {isEn
                  ? 'Every bid placed in Auction is binding. Winning bidders must complete checkout and payment promptly.'
                  : 'Setiap penawaran (bid) pada Lelang bersifat mengikat. Pemenang lelang wajib menyelesaikan pembayaran sesuai nominal akhir.'}
              </li>
              <li>
                {isEn
                  ? 'Bid and Run, fake bidding, shill bidding, and off-platform fraud are strictly prohibited and will result in permanent account blacklist.'
                  : 'Praktik Bid and Run, manipulasi bid, maupun penipuan transaksi dilarang keras dan dapat dikenai sanksi peringatan hingga blacklist permanen.'}
              </li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 space-y-2">
            <h3 className="font-bold text-white text-xs sm:text-sm">
              {isEn ? '4. Breeder Listings, Community & Contests' : '4. Listing Breeder, Komunitas & Event Kontes'}
            </h3>
            <p className="text-[11px] sm:text-xs text-neutral-400 text-justify leading-relaxed">
              {isEn
                ? 'Users must list only legal Captive Bred (CB) geckos with accurate morph, genetics, sex, hatch date, and health details. Admin GeckoHub.Id reserves the right to moderate content, verify contest tickets, and remove listings that violate platform standards.'
                : 'Pengguna wajib mencantumkan informasi morph, genetik, jenis kelamin, tanggal menetas, dan kondisi kesehatan gecko secara jujur untuk hewan hasil penangkaran legal (Captive Breed). Admin GeckoHub.Id berhak melakukan moderasi komunitas, verifikasi peserta kontes, serta menghapus listing yang melanggar ketentuan.'}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-neutral-950 border-t border-neutral-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            {isEn ? 'Close' : 'Tutup'}
          </button>
        </div>
      </div>
    </div>
  );
};
