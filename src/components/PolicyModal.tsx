import React from 'react';
import { X, ShieldAlert, Lock } from 'lucide-react';

interface PolicyModalProps {
  type: 'privacy' | 'prohibited' | null;
  onClose: () => void;
}

export const PolicyModal: React.FC<PolicyModalProps> = ({ type, onClose }) => {
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
              {type === 'privacy' ? <Lock className="w-5 h-5 text-emerald-400" /> : <ShieldAlert className="w-5 h-5 text-emerald-400" />}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                {type === 'privacy' ? 'Kebijakan Privasi' : 'Kebijakan Hewan Terlarang'}
              </h2>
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

        {/* Modal Content */}
        <div className="p-5 sm:p-6 space-y-4 max-h-[70vh] overflow-y-auto text-xs text-neutral-300 leading-relaxed">
          {type === 'privacy' ? (
            <>
              <div className="p-3.5 bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 rounded-xl border border-emerald-500/30 space-y-2">
                <h4 className="font-bold text-white text-xs">1. Pengumpulan &amp; Penggunaan Data</h4>
                <p className="text-[11px] text-neutral-400 text-justify leading-relaxed">
                  Data yang dikumpulkan (seperti nomer rekening, kontak WhatsApp, dan alamat tujuan) digunakan untuk memproses transaksi lelang, pengiriman hewan, serta pencairan dana Rekber.
                </p>
              </div>
              <div className="p-3.5 bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 rounded-xl border border-emerald-500/30 space-y-2">
                <h4 className="font-bold text-white text-xs">2. Keamanan Transaksi Rekber</h4>
                <p className="text-[11px] text-neutral-400 text-justify leading-relaxed">
                  Semua transaksi finansial dilindungi Admin GeckoHub.Id. Kami tidak membagikan nomor rekening atau informasi sensitif kepada pihak ketiga yang tidak berwenang.
                </p>
              </div>
              <div className="p-3.5 bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 rounded-xl border border-emerald-500/30 space-y-2">
                <h4 className="font-bold text-white text-xs">3. Hak Akses Pengguna</h4>
                <p className="text-[11px] text-neutral-400 text-justify leading-relaxed">
                  Pengguna berhak memperbarui, mengedit, atau menghapus profil breeder mereka sewaktu-waktu melalui fitur pengaturan akun.
                </p>
              </div>
              <div className="p-3.5 bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 rounded-xl border border-emerald-500/30 space-y-2">
                <h4 className="font-bold text-white text-xs">4. Penggunaan Data untuk Keamanan dan Blacklist Akun</h4>
                <div className="text-[11px] text-neutral-400 text-justify leading-relaxed space-y-2">
                  <p>
                    Admin GeckoHub.id berhak melakukan pemantauan aktivitas akun untuk menjaga keamanan dan ketertiban platform.
                  </p>
                  <div>
                    <p className="text-neutral-300 font-semibold">Pemantauan dapat mencakup:</p>
                    <ul className="list-disc pl-4 space-y-0.5 mt-0.5">
                      <li>Aktivitas transaksi mencurigakan.</li>
                      <li>Manipulasi penawaran lelang.</li>
                      <li>Praktik Bid and Run.</li>
                      <li>Penipuan terhadap pengguna lain.</li>
                      <li>Penyalahgunaan fitur Marketplace.</li>
                      <li>Pelanggaran ketentuan platform.</li>
                    </ul>
                  </div>
                  <p>
                    Admin GeckoHub.Id dapat melakukan pemeriksaan dan memberikan tindakan sesuai tingkat pelanggaran.
                  </p>
                  <div>
                    <p className="text-neutral-300 font-semibold">Tindakan dapat berupa:</p>
                    <ul className="list-disc pl-4 space-y-0.5 mt-0.5">
                      <li>Peringatan akun.</li>
                      <li>Pembatasan fitur tertentu.</li>
                      <li>Blacklist akun.</li>
                      <li>Perpanjangan pembatasan.</li>
                      <li>Penonaktifan akun.</li>
                    </ul>
                  </div>
                </div>
              </div>
              <div className="p-3.5 bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 rounded-xl border border-emerald-500/30 space-y-2">
                <h4 className="font-bold text-white text-xs">5. Penggunaan Data untuk Forum, Komunitas dan Iklan</h4>
                <div className="text-[11px] text-neutral-400 text-justify leading-relaxed space-y-2">
                  <p>
                    Informasi yang dibagikan pengguna melalui Forum Komunitas dapat terlihat oleh pengguna lain sesuai pengaturan dan fungsi forum, serta menyediakan fasilitas promosi dan penyewaan slot iklan bagi pengguna.
                  </p>
                  <p>
                    Pengguna bertanggung jawab atas informasi yang dipublikasikan secara terbuka, termasuk : foto, video, dan komentar
                  </p>
                  <p>
                    Pengguna disarankan untuk tidak membagikan nomor identitas, informasi rekening, alamat pribadi, kata sandi, atau informasi rahasia lainnya di forum publik.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="p-3 bg-rose-950/40 border border-rose-800/50 rounded-xl text-rose-200 text-xs">
                <p className="text-justify leading-relaxed">
                  <strong>Pemberitahuan:</strong> GeckoHub.Id secara ketat tunduk pada hukum perlindungan satwa Republik Indonesia (UU No. 5 Tahun 1990 & Permen LHK No. P.106/2018).
                </p>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-bold text-white text-xs">
                  Hewan yang DIPERBOLEHKAN, yaitu :
                </h4>
                <p className="text-[11px] text-neutral-400 text-justify leading-relaxed">
                  Hanya hewan peliharaan hasil penangkaran legal (<em>Captive Bred / CB</em>), khususnya spesies:
                </p>
                <ul className="list-disc pl-5 text-[11px] text-neutral-300 space-y-1 text-justify leading-relaxed">
                  <li><strong>Leopard Gecko</strong> (<em>Eublepharis macularius</em>) seluruh varian morf.</li>
                  <li><strong>Crested Gecko</strong> (<em>Correlophus ciliatus</em>) seluruh varian morf.</li>
                  <li><strong>African Fat-Tailed Gecko</strong> (<em>Hemitheconyx caudicinctus</em>).</li>
                  <li><strong>Gargoyle Gecko</strong> (<em>Rhacodactylus auriculatus</em>).</li>
                </ul>
              </div>

              <div className="p-3.5 bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 rounded-xl border border-emerald-500/30 space-y-2">
                <h4 className="font-bold text-rose-400 text-xs">Hewan yang DILARANG KERAS:</h4>
                <ul className="list-disc pl-5 text-[11px] text-neutral-400 space-y-1 text-justify leading-relaxed">
                  <li>Hewan yang dilindungi oleh hukum Indonesia (Biawak Komodo, Soa Payung, dsb).</li>
                  <li>Hewan hasil tangkapan alam liar ilegal (<em>Wild Caught</em>) tanpa izin tangkap BKSDA.</li>
                  <li>Hewan yang masuk dalam CITES Appendix I.</li>
                  <li>Hewan berbisa mematikan (Venomous snakes, dsb).</li>
                </ul>
                <p className="text-[11px] text-neutral-500 pt-1 text-justify leading-relaxed">
                  Iklan atau lelang yang melanggar akan langsung dihapus permanen dan akun breeder terkait akan diblokir serta dilaporkan ke pihak berwajib.
                </p>
              </div>
            </>
          )}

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
