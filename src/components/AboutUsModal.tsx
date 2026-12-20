import React from 'react';
import { X, Info } from 'lucide-react';

export type StaffRole = 'admin' | 'panitia' | 'judge';

interface AboutUsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDOA?: () => void;
  onOpenCalculator?: () => void;
  onOpenAdmin?: () => void;
  staffRole?: StaffRole | null;
}

export const AboutUsModal: React.FC<AboutUsModalProps> = ({
  isOpen,
  onClose,
  onOpenDOA,
  onOpenCalculator,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[88vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                Tentang Kami
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup Tentang Kami"
            className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body (Bisa scroll atas dan bawah) */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6 modal-scroll overscroll-contain">
          
          {/* Main Statement Box */}
          <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 space-y-3">
            <p className="text-sm sm:text-base text-neutral-200 leading-relaxed text-justify">
              GeckoHub.Id adalah platform digital yang menjadi wadah bagi pecinta, breeder, dan komunitas gecko, khususnya African Fat Tail, Leopard Gecko, Tokay Gecko, dan Crested Gecko, melalui marketplace, lelang, dan berbagai layanan komunitas dalam satu platform dengan tagline <strong className="text-emerald-400 font-bold">"Your Gecko World, All in One Place"</strong>.
            </p>
          </div>

          {/* Section: Mengapa harus pilih GeckoHub.Id */}
          <div className="space-y-3">
            <div className="pb-1 border-b border-neutral-800">
              <h3 className="text-base sm:text-lg font-bold text-white">
                Mengapa harus pilih GeckoHub.Id ?
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div 
                onClick={() => {
                  onClose();
                  onOpenDOA?.();
                }}
                className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all cursor-pointer group"
              >
                <h4 className="text-xs font-bold text-white mb-1">Garansi D.O.A 100%</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Garansi uang kembali atau penggantian unit jika gecko tiba dalam kondisi mati dengan bukti video unboxing utuh tanpa jeda.
                </p>
              </div>

              <div 
                onClick={() => {
                  onClose();
                  onOpenCalculator?.();
                }}
                className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all cursor-pointer group"
              >
                <h4 className="text-xs font-bold text-white mb-1">Kalkulator Morph Gecko</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Simulasikan persilangan indukan Sire &amp; Dam secara ilmiah untuk memprediksi peluang morph anakan Leopard Gecko, Crested Gecko, African Fat Tail, dsb yang berkualitas sebelum breeding.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Pengiriman Khusus Hewan</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Menghadirkan layanan pengiriman hewan yang lebih mudah, dan mengutamakan kesejahteraan hewan.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Jastip Kontes Hewan</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Menghadirkan layanan Jastip Kontes yang lebih praktis, transparan, dan terorganisir untuk mendukung komunitas serta penyelenggaraan kontes hewan.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Marketplace</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Platform jual beli online khusus gecko dengan menghubungkan penjual dan pembeli dalam satu tempat untuk transaksi yang praktis, transparan, dan terpercaya.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Lelang dan Rekber</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Lelang online khusus komunitas gecko untuk menawarkan dan mendapatkan berbagai jenis gecko melalui sistem penawaran harga secara kompetitif serta pembayaran dengan rekening bersama (rekber) dari Admin GeckoHub.Id lebih aman dan pencairan dana 1x24 jam.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Forum Komunitas</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Ruang diskusi dan berbagi informasi seputar gecko, reptil, tips perawatan, serta event dan kontes.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Sewa Iklan</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Layanan promosi berbayar untuk memperkenalkan farm, produk feeding, dan perlengkapan reptil agar lebih dikenal oleh komunitas di seluruh dunia.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Register Kontes</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Layanan pendaftaran kontes hewan secara online yang memudahkan peserta mendaftarkan hewan dan mengikuti berbagai event kontes.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Penjurian Online</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Sistem penilaian kontes secara online oleh juri berdasarkan kriteria penilaian berbobot, dilengkapi validasi hasil oleh panitia serta pengesahan pemenang dan penerbitan E-Sertifikat oleh admin GeckoHub.Id.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">E-Sertifikat Data Gecko</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Layanan pencatatan dan penerbitan sertifikat silsilah (pedigree) data gecko oleh breeder, mencakup riwayat indukan Sire, Dam, hingga generasi sebelumnya beserta bukti pairing, kode unik dan QR Code verifikasi keaslian data, serta dapat diunduh langsung.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Live Video</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Fitur siaran Live Video secara real-time bagi breeder untuk menampilkan etalase gecko, berinteraksi melalui komentar langsung, mengundang hingga 3 Guest, memutar musik dari Playlist Pribadi, mengatur Jadwal Live Video (WIB) dengan pengingat otomatis, serta memutar ulang tayangan tersimpan di Riwayat Live Video.
                </p>
              </div>
            </div>
          </div>

          {/* Section: Visi Kami */}
          <div className="space-y-3">
            <div className="pb-1 border-b border-neutral-800">
              <h3 className="text-base sm:text-lg font-bold text-white">
                Visi Kami
              </h3>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30">
              <p className="text-[11px] sm:text-xs text-neutral-400 leading-relaxed text-justify">
                Menjadi platform digital terpercaya dan terintegrasi yang mendukung perkembangan industri gecko serta membangun ekosistem komunitas gecko yang aktif, profesional, dan berkelanjutan.
              </p>
            </div>
          </div>

          {/* Section: Misi Kami */}
          <div className="space-y-3">
            <div className="pb-1 border-b border-neutral-800">
              <h3 className="text-base sm:text-lg font-bold text-white">
                Misi Kami
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Mempermudah Transaksi</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Menyediakan marketplace dan sistem lelang untuk mempertemukan penjual dan pembeli dalam satu platform.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Membangun Komunitas</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Menghadirkan ruang interaksi dan berbagi informasi bagi pecinta gecko, breeder, dan komunitas gecko.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Mendukung Kontes Hewan</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Menyediakan fasilitas digital untuk pendaftaran peserta, pengelolaan kontes, penilaian juri, dan publikasi hasil perlombaan.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group">
                <h4 className="text-xs font-bold text-white mb-1">Mengembangkan Ekosistem Breeder</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Memberikan peluang promosi, sponsorship, dan layanan pendukung untuk farm, breeder, serta pelaku usaha di bidang gecko.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 hover:border-emerald-500 transition-all group sm:col-span-2">
                <h4 className="text-xs font-bold text-white mb-1">Menghadirkan Inovasi Digital</h4>
                <p className="text-[11px] text-neutral-400 leading-relaxed text-justify">
                  Mengembangkan teknologi dan fitur yang mempermudah aktivitas komunitas gecko serta meningkatkan pengalaman pengguna.
                </p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold cursor-pointer transition-all shadow-md active:scale-95"
            >
              Tutup
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
