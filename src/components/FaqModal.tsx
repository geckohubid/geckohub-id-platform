import React, { useState } from 'react';
import { HelpCircle, ChevronDown, X } from 'lucide-react';
import { AppLanguage, getSavedLanguage } from '../utils/autoTranslate';

interface FaqModalProps {
  isOpen: boolean;
  onClose: () => void;
  appLanguage?: AppLanguage;
}

type FaqCategory = 'all' | 'transaksi' | 'akun' | 'pengiriman' | 'komunitas' | 'live_video' | 'sertifikat';

export const FaqModal: React.FC<FaqModalProps> = ({
  isOpen,
  onClose,
  appLanguage
}) => {
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('all');
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  if (!isOpen) return null;
  const isEn = (appLanguage ?? getSavedLanguage()) === 'en';

  const items: { category: Exclude<FaqCategory, 'all'>; q: string; a: string }[] = [
    {
      category: 'transaksi',
      q: isEn
        ? 'How does the Escrow (Rekber) system work at GeckoHub.id?'
        : 'Bagaimana cara kerja sistem Rekber di GeckoHub.id?',
      a: isEn
        ? 'Your payment is securely held by Admin GeckoHub.id until you receive your gecko in healthy condition. Funds are released to the breeder within 1x24 hours after delivery confirmation.'
        : 'Dana pembayaran Anda ditampung secara aman oleh Admin GeckoHub.id hingga gecko tiba di tangan Anda dalam kondisi sehat. Pencairan dana ke breeder dilakukan dalam 1x24 jam setelah pengiriman dikonfirmasi selesai.'
    },
    {
      category: 'pengiriman',
      q: isEn
        ? 'What are the requirements for the 100% D.O.A Guarantee?'
        : 'Apa saja syarat klaim Garansi D.O.A (Dead on Arrival) 100%?',
      a: isEn
        ? 'Buyers must provide a single, continuous, unedited unboxing video from opening the sealed package until showing the gecko condition, using TIKI shipping.'
        : 'Pembeli wajib menyertakan satu video unboxing utuh tanpa jeda dan tanpa edit sejak paket tersegel dibuka hingga kondisi gecko terlihat jelas, serta pengiriman menggunakan ekspedisi TIKI.'
    },
    {
      category: 'akun',
      q: isEn
        ? 'How do I log back into my Breeder account on another device?'
        : 'Bagaimana cara masuk kembali ke akun Breeder jika ganti perangkat?',
      a: isEn
        ? 'Use the account sign-in code (GH-XXXXXX) you received during registration or saved in the Account Access tab on your Farm profile.'
        : 'Gunakan kode masuk akun (GH-XXXXXX) yang Anda dapatkan saat mendaftar atau yang tersimpan di tab Akses Masuk Akun pada profil Farm Anda.'
    },
    {
      category: 'transaksi',
      q: isEn
        ? 'What happens if someone commits Bid and Run in an auction?'
        : 'Apa sanksi bagi peserta lelang yang melakukan Bid and Run?',
      a: isEn
        ? 'Accounts caught committing Bid and Run, fake bidding, or fraud will receive permanent blacklist sanctions preventing them from bidding, buying, or selling on GeckoHub.id.'
        : 'Akun yang terbukti melakukan Bid and Run, manipulasi bid, atau penipuan akan dicatat ke dalam riwayat sanksi serta di-blacklist sehingga tidak dapat menawar lelang, membeli, maupun membuat listing.'
    },
    {
      category: 'pengiriman',
      q: isEn
        ? 'What species are allowed to be traded on GeckoHub.id?'
        : 'Spesies gecko apa saja yang diperbolehkan dijual di GeckoHub.id?',
      a: isEn
        ? 'Only legal Captive Bred (CB) pet geckos such as Leopard Gecko, Crested Gecko, African Fat-Tailed Gecko, and Gargoyle Gecko are permitted. Protected or wild-caught animals are strictly banned.'
        : 'Hanya gecko hasil penangkaran legal (Captive Bred / CB) seperti Leopard Gecko, Crested Gecko, African Fat-Tailed Gecko, dan Gargoyle Gecko yang diizinkan. Hewan dilindungi dan tangkapan liar dilarang keras.'
    },
    {
      category: 'komunitas',
      q: isEn
        ? 'How do I register for Contest Events and get an E-Ticket?'
        : 'Bagaimana cara mendaftar Event Kontes dan mendapatkan E-Ticket ?',
      a: isEn
        ? 'Open Community Chat, switch to the Event tab, select an active contest event, submit your participant registration, and download your E-Ticket once verified.'
        : 'Buka menu Chat Komunitas, pilih tab Event, klik jadwal kontes yang tersedia, lengkapi pendaftaran peserta, lalu unduh E-Ticket Anda setelah terverifikasi.'
    },
    {
      category: 'live_video',
      q: isEn
        ? 'How do I watch or start a Live Video broadcast on GeckoHub.id?'
        : 'Bagaimana cara menonton atau memulai siaran Live Video di GeckoHub.id?',
      a: isEn
        ? 'Open the Live Video menu to watch ongoing breeder broadcasts in real time, check upcoming broadcast schedules, or replay recordings in Live Video History. Signed-in breeders can go live, showcase gecko listings, invite up to 3 guests, and play music from their Personal Playlist.'
        : 'Buka menu Live Video untuk menonton siaran breeder yang sedang berlangsung secara langsung, melihat jadwal siaran mendatang, atau memutar ulang tayangan di Riwayat Live Video. Breeder yang sudah masuk akun dapat memulai siaran, menampilkan etalase gecko, mengundang maksimal 3 Guest, serta memutar musik dari Playlist Pribadi.'
    },
    {
      category: 'live_video',
      q: isEn
        ? 'Can Live Video broadcasts be scheduled and saved as recordings?'
        : 'Apakah siaran Live Video dapat dijadwalkan dan disimpan rekamannya?',
      a: isEn
        ? 'Yes. Breeders can create Live Video Schedules (WIB), enable automatic reminders, and turn on "Save Live Video Recording" before starting so broadcasts are automatically saved in MP4 format inside Live Video History.'
        : 'Ya. Breeder dapat membuat Jadwal Live Video (WIB), mengaktifkan pengingat otomatis, serta menyalakan opsi "Simpan Rekaman Live Video" sebelum memulai siaran agar rekaman otomatis diproses menjadi format MP4 dan tersimpan di Riwayat Live Video.'
    },
    {
      category: 'sertifikat',
      q: isEn
        ? 'How do I issue a Gecko Data E-Certificate for my collection?'
        : 'Bagaimana cara menerbitkan E-Sertifikat Data Gecko untuk koleksi saya?',
      a: isEn
        ? 'Sign in to your Breeder account, open your Farm Profile, and go to the Gecko Data E-Certificate section. You can import data from your Gecko Catalog or fill it in manually, upload photos for the gecko and its lineage (Sire, Dam, and Grandparents), then click "Issue Certificate" to store it permanently with a verification QR Code.'
        : 'Masuk ke akun Breeder lalu buka Profil Farm dan pilih bagian E-Sertifikat Data Gecko. Anda dapat mengambil data otomatis dari Katalog Gecko atau mengisi secara manual, mengunggah foto gecko beserta foto silsilah indukan (Sire, Dam, Kakek & Nenek), lalu tekan "Terbitkan Sertifikat" agar tersimpan permanen lengkap dengan QR Code verifikasi.'
    },
    {
      category: 'sertifikat',
      q: isEn
        ? 'How do I verify authenticity and download a Gecko Data E-Certificate?'
        : 'Bagaimana cara memverifikasi keaslian dan mengunduh E-Sertifikat Data Gecko?',
      a: isEn
        ? 'Every E-Certificate is equipped with a QR Code and linked pedigree lineage details. Buyers can scan the QR Code to verify data authenticity, view parent details, and click "Download E-Certificate" to save it.'
        : 'Setiap E-Sertifikat dilengkapi QR Code serta detail riwayat silsilah indukan (Pedigree) yang saling terhubung. Pembeli dapat memindai atau scan QR Code untuk memverifikasi keaslian data, melihat detail indukan, serta menekan "Download E-Sertifikat" untuk menyimpannya.'
    }
  ];

  const categories: { id: FaqCategory; label: string }[] = [
    { id: 'all', label: isEn ? 'All' : 'Semua' },
    { id: 'transaksi', label: isEn ? 'Transactions & Escrow' : 'Transaksi & Rekber' },
    { id: 'akun', label: isEn ? 'Breeder Account' : 'Akun Breeder' },
    { id: 'pengiriman', label: isEn ? 'Shipping & D.O.A' : 'Pengiriman & D.O.A' },
    { id: 'komunitas', label: isEn ? 'Events & Sponsorship' : 'Event & Sponsor' },
    { id: 'live_video', label: 'Live Video' },
    { id: 'sertifikat', label: isEn ? 'Gecko Data E-Certificate' : 'E-Sertifikat Data Gecko' }
  ];

  const visibleItems =
    selectedCategory === 'all'
      ? items
      : items.filter((item) => item.category === selectedCategory);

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
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                FAQ
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close FAQ' : 'Tutup FAQ'}
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filter */}
        <div className="px-4 sm:px-6 py-3 bg-neutral-950 border-b border-neutral-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setOpenIndex(0);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer border ${
                selectedCategory === cat.id
                  ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                  : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Accordion List */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-2.5 modal-scroll overscroll-contain">
          {visibleItems.map((item, idx) => {
            const isExpanded = openIndex === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl bg-gradient-to-br from-emerald-950/40 via-neutral-950 to-neutral-900 border border-emerald-500/30 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isExpanded ? null : idx)}
                  className="w-full p-3.5 sm:p-4 text-left flex items-center justify-between gap-3 hover:bg-emerald-500/5 transition-colors cursor-pointer"
                >
                  <span className="text-xs sm:text-sm font-bold text-white leading-snug">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-emerald-400 shrink-0 transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isExpanded && (
                  <div className="px-3.5 sm:px-4 pb-4 pt-0 text-[11px] sm:text-xs text-neutral-400 leading-relaxed border-t border-emerald-500/30 text-justify">
                    <p className="pt-2.5 text-justify">{item.a}</p>
                  </div>
                )}
              </div>
            );
          })}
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
