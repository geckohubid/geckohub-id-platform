import React from 'react';
import {
  LifeBuoy,
  ArrowRight,
  X
} from 'lucide-react';
import { AppLanguage, getSavedLanguage } from '../utils/autoTranslate';

interface HelpCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  appLanguage?: AppLanguage;
  onOpenDOA?: () => void;
  onOpenFaq?: () => void;
  onOpenContact?: () => void;
}

export const HelpCenterModal: React.FC<HelpCenterModalProps> = ({
  isOpen,
  onClose,
  appLanguage,
  onOpenContact
}) => {
  if (!isOpen) return null;
  const isEn = (appLanguage ?? getSavedLanguage()) === 'en';

  const guides = [
    {
      title: isEn ? 'Marketplace & Auction Guide' : 'Panduan Marketplace & Lelang',
      steps: isEn
        ? [
            'Choose geckos by species/morph in the Marketplace or Auction.',
            'Add items to your cart or place a valid bid before the auction timer ends.',
            'Complete payment through Escrow and track shipping via TIKI courier.'
          ]
        : [
            'Pilih gecko berdasarkan spesies/morph di Marketplace atau Lelang.',
            'Masukkan ke keranjang atau ajukan penawaran (bid) sebelum batas waktu lelang berakhir.',
            'Lakukan pembayaran melalui Rekber dan pantau pengiriman melalui ekspedisi TIKI.'
          ]
    },
    {
      title: isEn ? 'Breeder Account Guide' : 'Panduan Akun Breeder',
      steps: isEn
        ? [
            'Register your profile in Create Account and securely save your sign-in code (GH-XXXXXX).',
            'Publish gecko listings with clear photos, genetics, weight, and pricing.',
            'Monitor farm revenue, breeding expenses, and buyer reviews directly from your user profile dashboard.'
          ]
        : [
            'Daftarkan profil Anda di buat akun lalu simpan kode masuk akun (GH-XXXXXX) dengan aman.',
            'Buat listing gecko lengkap dengan foto jelas, genetik, harga, dan informasi pengiriman.',
            'Pantau arus kas farm secara real time serta ulasan pembeli langsung dari dashboard profil pengguna.'
          ]
    },
    {
      title: isEn ? '100% D.O.A Guarantee & Escrow Claims' : 'Klaim Garansi D.O.A 100% & Rekber',
      steps: isEn
        ? [
            'Record a continuous, uncut unboxing video immediately upon package arrival.',
            'Show the shipping label and gecko condition clearly in one uninterrupted video.',
            'Report issues immediately before escrow funds are released to the seller.'
          ]
        : [
            'Rekam video unboxing utuh tanpa jeda atau edit sesaat setelah paket tiba.',
            'Tampilkan label resi pengiriman serta kondisi fisik gecko secara jelas dalam satu video.',
            'Ajukan laporan kendala sebelum dana Rekber diteruskan ke penjual.'
          ]
    },
    {
      title: isEn ? 'Community Chat, Events & Jastip' : 'Komunitas, Event Kontes & Jastip',
      steps: isEn
        ? [
            'Join Community Chat to discuss care, morphs, and send custom gecko stickers.',
            'Register for Contest Events to get your participant E-Ticket.',
            'Use contest Jastip services to enter a contest by proxy if you are unable to attend the contest venue.'
          ]
        : [
            'Masuk ke Chat Komunitas untuk berdiskusi dan mengirim foto, video, maupun stiker gecko.',
            'Daftar Event Kontes untuk mendapatkan E-Ticket peserta.',
            'Gunakan layanan jastip kontes untuk titip ikut kontes, jika Anda berhalangan hadir di lokasi kontes.'
          ]
    }
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[88vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <LifeBuoy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                {isEn ? 'Help Center' : 'Pusat Bantuan'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close Help Center' : 'Tutup Pusat Bantuan'}
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 modal-scroll overscroll-contain">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {guides.map((guide, index) => (
              <div
                key={index}
                className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 space-y-2.5"
              >
                <h3 className="text-xs sm:text-sm font-bold text-white leading-snug">
                  {guide.title}
                </h3>
                <ol className="list-decimal pl-4 space-y-1.5 text-[11px] text-neutral-400 leading-relaxed text-justify">
                  {guide.steps.map((step, sIdx) => (
                    <li key={sIdx}>{step}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>

          {/* Quick Link to Contact Us */}
          {onOpenContact && (
            <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-white">
                  {isEn ? 'Need further assistance?' : 'Butuh bantuan lebih lanjut?'}
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenContact();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{isEn ? 'Contact Us' : 'Kontak Kami'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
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
