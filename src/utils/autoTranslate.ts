export type AppLanguage = 'id' | 'en';

const LANG_STORAGE_KEY = 'geckohub_lang_v1';

// Exact Indonesian -> English translation dictionary (whitespace-normalized keys)
const EXACT_MAP: Record<string, string> = {
  // Navigation & Global
  'Beranda': 'Home',
  'Forum': 'Forum',
  'Akun': 'Account',
  'Pasang Lelang & Jual': 'Post Auction & Sell',
  'Cari morph, gecko, atau nama farm...': 'Search morph, gecko, or farm name...',
  'Urutkan: Terbaru': 'Sort: Latest',
  'Harga: Termurah': 'Price: Lowest',
  'Harga: Termahal': 'Price: Highest',
  'Mau Berakhir': 'Ending Soon',
  'Panel Utama (Admin / Panitia / Juri)': 'Main Panel (Admin / Committee / Judge)',
  'Bagikan': 'Share',
  'Bagikan link': 'Share link',
  'Install Aplikasi GeckoHub.Id': 'Install GeckoHub.Id App',
  'Pasang di layar utama untuk akses cepat lelang live & notifikasi.': 'Add to home screen for quick access to live auctions & notifications.',
  'Akses lebih cepat seperti aplikasi di layar utama iPhone Anda.': 'Faster app-like access right from your iPhone home screen.',
  'Install Sekarang': 'Install Now',
  'Memasang...': 'Installing...',
  'Nanti': 'Later',
  'Akun Breeder': 'Breeder Account',
  'Daftar atau Kelola Akun Breeder': 'Register or Manage Breeder Account',
  'Notifikasi Aktivitas': 'Activity Notifications',
  'Notifikasi Aktivitas GeckoHub': 'GeckoHub Activity Notifications',
  'Buka Notifikasi': 'Open Notifications',
  'Sembunyikan Notifikasi': 'Hide Notifications',
  'Tandai Dibaca': 'Mark Read',
  'Buka GeckoHub Community (Event, Diskusi & Pengumuman)': 'Open GeckoHub Community (Events, Discussions & Announcements)',
  'Keranjang Saya': 'My Cart',
  'Keranjang': 'Cart',
  'Tutup': 'Close',
  'Tutup Keranjang': 'Close Cart',
  'Tutup Panel': 'Close Panel',
  'Tutup Detail': 'Close Detail',
  'Tutup Halaman': 'Close Page',
  'Tutup Dashboard': 'Close Dashboard',
  'Tutup Invoice': 'Close Invoice',
  'Tutup Tentang Kami': 'Close About Us',
  'Tutup Panduan': 'Close Guide',
  'Tutup Zoom (Esc)': 'Close Zoom (Esc)',
  'Kembali': 'Back',
  'Kembali ke Marketplace': 'Back to Marketplace',
  'Kembali ke Toko': 'Back to Store',
  'Reset Filter': 'Reset Filter',
  'Semua': 'All',
  'Semua Koleksi': 'All Collections',
  'Jual Gecko': 'Sell Gecko',
  'Kalkulator Morph': 'Morph Calculator',
  'Kalkulator Morph Gecko': 'Gecko Morph Calculator',
  'Garansi D.O.A': 'D.O.A Guarantee',
  'Garansi D.O.A 100%': '100% D.O.A Guarantee',
  'Garansi D.O.A 100% & Rekber SafePay Resmi': '100% D.O.A Guarantee & Official SafePay Escrow',
  'Lelang & Marketplace': 'Auction & Marketplace',
  'Lelang Live': 'Live Auction',
  'Live Video': 'Live Video',
  'Siaran Live': 'Live Streams',
  'Marketplace': 'Marketplace',
  'Semua Spesies': 'All Species',
  'Semua Morph': 'All Morphs',
  'Cari morph, nama farm, atau lokasi...': 'Search morph, farm name, or location...',
  'Cari katalog gecko atau breeder (lelang & marketplace)...':
    'Search gecko catalog or breeder (auction & marketplace)...',
  'Cari katalog atau breeder dari lelang dan marketplace...':
    'Search catalog or breeder from auction and marketplace...',
  'Cari katalog atau breeder': 'Search catalog or breeder',
  'Cari gecko atau breeder': 'Search gecko or breeder',
  'Tidak ada gecko yang sesuai dengan kriteria pencarian.': 'No geckos match your search criteria.',
  'Ubah ke Tampilan Putih': 'Switch to Light Mode',
  'Ubah ke Tampilan Gelap': 'Switch to Dark Mode',
  'Tampilan Putih': 'Light Mode',
  'Tampilan Gelap': 'Dark Mode',
  'Switch to Indonesian': 'Switch to Indonesian',
  'Translate all text to English': 'Translate all text to English',
  'Bahasa Indonesia (ID)': 'Indonesian (ID)',
  'Translate to English (EN)': 'Translate to English (EN)',

  // Hero / Ad Banner
  'Sewa Iklan Gecko & Promosi Farm': 'Gecko Ad Rental & Farm Promotion',
  'Tingkatkan jangkauan reputasi farm Anda ke penghobi dan breeder gecko seluruh dunia.':
    'Expand your farm reputation reach to gecko hobbyists and breeders worldwide.',
  'Tingkatkan jangkauan reputasi farm Anda ke penghobi dan breeder gecko seluruh Indonesia.':
    'Expand your farm reputation reach to gecko hobbyists and breeders worldwide.',
  'Hubungi admin untuk informasi harga dan pemesanan slot iklan':
    'Contact admin for pricing and ad slot booking information',
  'Hubungi admin untuk harga dan pesan slot iklan':
    'Contact admin for pricing and ad slot booking',
  'Sewa Iklan Produk Feeding Gecko': 'Gecko Feeding Product Ad Rental',
  'Tingkatkan jangkauan produk, dan perluas peluang penjualan Anda.':
    'Increase product reach and expand your sales opportunities.',
  'Hubungi Admin via WhatsApp': 'Contact Admin via WhatsApp',
  'Iklan Sebelumnya': 'Previous Ad',
  'Iklan Berikutnya': 'Next Ad',

  // Cards, Auctions & Urgency Alerts
  'Harga': 'Price',
  'Harga Tetap': 'Fixed Price',
  'Di Keranjang': 'In Cart',
  '+ Keranjang': '+ Cart',
  '+ Tambahkan ke Keranjang Saya': '+ Add to My Cart',
  '+ Tambah ke Keranjang': '+ Add to Cart',
  'Tambah ke Keranjang': 'Add to Cart',
  'Beli Sekarang': 'Buy Now',
  'Bid Terkini:': 'Current Bid:',
  'Bid Tertinggi': 'Highest Bid',
  'Bid Tertinggi Saat Ini': 'Current Highest Bid',
  'Hitung Mundur': 'Countdown',
  'Pasang Bid Sekarang!': 'Place Bid Now!',
  'Bid Cepat': 'Quick Bid',
  'Ajukan Bid': 'Place Bid',
  'BIN Langsung': 'Instant BIN',
  'Bayar via Rekber': 'Pay via Escrow',
  'Lelang Aktif': 'Active Auction',
  'Lelang Selesai': 'Auction Ended',
  'Lelang Selesai via BIN!': 'Auction Ended via BIN!',
  'Penawaran Bid Baru!': 'New Bid Placed!',
  'Pemenang Lelang:': 'Auction Winner:',
  'Pemenang Lelang GeckoHub': 'GeckoHub Auction Winner',
  'Pemenang lelang terverifikasi di GeckoHub.Id.': 'Verified auction winner on GeckoHub.Id.',
  'Penawar Tertinggi:': 'Highest Bidder:',
  'Belum ada penawar': 'No bidders yet',
  'Belum ada bid tercatat.': 'No bids recorded yet.',
  'Belum ada': 'None yet',
  'belum ada': 'none yet',
  'Lelang Milik Anda (Bid dinonaktifkan)': 'Your Auction (Bidding disabled)',
  'WAKTU TERSISA < 1 MENIT! Buruan Bid Sekarang!': 'LESS THAN 1 MINUTE LEFT! Bid Now!',
  'TERSISA KURANG DARI 1 MENIT!': 'LESS THAN 1 MINUTE LEFT!',
  'Waktu Lelang Segera Berakhir!': 'Auction Ending Soon!',
  'Notifikasi Browser • GeckoHub': 'Browser Notification • GeckoHub',
  'Simulasi Alert < 1 Menit': 'Simulate < 1 Min Alert',
  'Hentikan Simulasi': 'Stop Simulation',
  'Uji simulasi notifikasi lelang tersisa < 1 menit': 'Test < 1 min auction urgency alert simulation',
  'Matikan suara peringatan': 'Mute alert sound',
  'Aktifkan suara alarm lelang': 'Enable auction alarm sound',
  'Lelang untuk': 'Auction for',
  'tersisa': 'has',
  'lagi. Segera pasang bid tertinggi Anda!': 'left. Place your highest bid now!',
  'Kelipatan Bid (KB)': 'Bid Increment (KB)',
  'Jenis Kelamin / Sex': 'Gender / Sex',
  'Berat Badan': 'Body Weight',
  'Estimasi Tanggal Menetas (DOB)': 'Estimated Hatch Date (DOB)',
  'Silsilah / Parents Lineage': 'Lineage / Parents',
  'Pakan & Nutrisi': 'Diet & Nutrition',
  'Chat Whatsapp': 'Chat WhatsApp',
  'Chat WhatsApp': 'Chat WhatsApp',
  'Chat Whatsapp Admin': 'Chat Admin WhatsApp',
  'Tulis pertanyaan atau komentar lelang...': 'Write an auction question or comment...',
  'Kirim Komentar': 'Send Comment',
  'Balas': 'Reply',
  'Batal Balas': 'Cancel Reply',
  'Kurangi Nominal Bid': 'Decrease Bid Amount',
  'Tambah Nominal Bid': 'Increase Bid Amount',
  'Tidak boleh melebihi angka BIN Langsung': 'Cannot exceed the Instant BIN price',
  'Maksimal BIN Tercapai': 'Max BIN Reached',
  'Bid Menggunakan Akun:': 'Bid Using Account:',
  'Pemilik Lelang': 'Auction Owner',
  'Belum ada komentar lelang. Jadilah yang pertama berkomentar!': 'No auction comments yet. Be the first to comment!',
  'Klik untuk memperbesar foto gecko': 'Click to enlarge gecko photo',
  'Klik untuk melihat statistik & profil breeder': 'Click to view breeder stats & profile',
  'Lihat profil & statistik breeder': 'View breeder profile & stats',
  'Klik untuk melihat profil breeder / user': 'Click to view breeder / user profile',
  'Klik untuk melihat profil pemenang lelang': 'Click to view auction winner profile',
  'Anda dapat mengklik nama atau tombol di bawah untuk membuka profil pemenang lelang.':
    'You can click the name or button below to open the auction winner profile.',
  'Anda adalah Pembuat Lelang Ini,': 'You are the Creator of this Auction,',
  'Tombol pasang bid dan BIN disembunyikan untuk akun pembuat lelang.':
    'Bid and BIN buttons are hidden for the auction creator account.',
  'Lelang ini telah ditutup. Terima kasih kepada seluruh peserta penawaran.':
    'This auction is closed. Thank you to all participating bidders.',
  'Lelang ini telah ditutup. Terima kasih kepada seluruh peserta lelang.':
    'This auction is closed. Thank you to all auction participants.',
  'Gunakan tombol zoom atau klik di luar gambar untuk kembali':
    'Use the zoom controls or click outside the image to return',
  'Perkecil (-)': 'Zoom Out (-)',
  'Reset Zoom': 'Reset Zoom',
  'Perbesar (+)': 'Zoom In (+)',
  'Lelang Live Menjelang Berakhir': 'Live Auction Ending Soon',
  'MSBN het Tremper (Bid Rp 380.000). Penawaran di menit akhir dilindungi sistem Anti-Sniper 2 menit.':
    'MSBN het Tremper (Bid Rp 380,000). Last-minute bids are protected by the 2-minute Anti-Sniper system.',
  'Baru saja': 'Just now',
  '15 mnt lalu': '15 mins ago',
  '15 menit lalu': '15 mins ago',
  '8 menit lalu': '8 mins ago',
  'Garansi D.O.A & SafePay': 'D.O.A Guarantee & SafePay',
  'Transaksi Anda terjamin 100% aman dengan proteksi Rekber SafePay resmi dan pengiriman Kalog / TIKI ONS.':
    'Your transaction is 100% secured with official SafePay Escrow protection and Kalog / TIKI ONS shipping.',

  // Footer & About Us & Policy Modals
  'Tentang Kami': 'About Us',
  'Kebijakan Privasi': 'Privacy Policy',
  'Hewan Terlarang': 'Prohibited Animals',
  'Sponsorship': 'Sponsorship',
  'Mitra': 'Partners',
  'Mitra Kami': 'Our Partners',
  'MITRA KAMI': 'OUR PARTNERS',
  'Mitra Sponsorship': 'Sponsorship Partners',
  'MITRA SPONSORSHIP': 'SPONSORSHIP PARTNERS',
  'Syarat & Ketentuan': 'Terms & Conditions',
  'Pusat Bantuan': 'Help Center',
  'FAQ (Pertanyaan yang Sering Diajukan)': 'FAQ (Frequently Asked Questions)',
  'Kontak Kami': 'Contact Us',
  'Platform & Kebijakan': 'Platform & Policies',
  'Layanan & Bantuan': 'Services & Support',
  'Kebijakan Hewan Terlarang': 'Prohibited Animals Policy',
  'Pemberitahuan:': 'Notice:',
  'Hewan yang DILARANG KERAS:': 'STRICTLY PROHIBITED Animals:',
  'Panel Utama': 'Main Panel',
  'Panel Dashboard Admin': 'Admin Dashboard Panel',
  'Panel Utama: Pantau Pengguna & Blacklist': 'Main Panel: Monitor Users & Blacklist',
  'Buka Panel Utama': 'Open Main Panel',
  'Kalog & TIKI ONS Terjamin': 'Kalog & TIKI ONS Guaranteed',
  'Rekber GeckoHub SafePay Selalu Aktif': 'GeckoHub SafePay Escrow Always Active',
  'GeckoHub.Id adalah platform digital yang menjadi wadah bagi pecinta, breeder, dan komunitas gecko, khususnya African Fat Tail, Leopard Gecko, Tokay Gecko, dan Crested Gecko, melalui marketplace, lelang, dan berbagai layanan komunitas dalam satu platform dengan tagline':
    'GeckoHub.Id is a digital platform serving as a home for gecko enthusiasts, breeders, and the community—especially African Fat Tail, Leopard Gecko, Tokay Gecko, and Crested Gecko—through a marketplace, auctions, and community services in one platform with the tagline',
  'Visi Kami': 'Our Vision',
  'Menjadi platform digital terpercaya dan terintegrasi yang mendukung perkembangan industri gecko serta membangun ekosistem komunitas gecko yang aktif, profesional, dan berkelanjutan.':
    'To become a trusted and integrated digital platform that supports the growth of the gecko industry and builds an active, professional, and sustainable gecko community ecosystem.',
  'Misi Kami': 'Our Mission',
  'Mempermudah Transaksi': 'Simplify Transactions',
  'Menyediakan marketplace dan sistem lelang untuk mempertemukan penjual dan pembeli dalam satu platform.':
    'Providing a marketplace and auction system to connect sellers and buyers in one platform.',
  'Membangun Komunitas': 'Build the Community',
  'Menghadirkan ruang interaksi dan berbagi informasi bagi pecinta gecko, breeder, dan komunitas gecko.':
    'Creating a space for interaction and information sharing among gecko lovers, breeders, and the gecko community.',
  'Mendukung Kontes Hewan': 'Support Animal Contests',
  'Menyediakan fasilitas digital untuk pendaftaran peserta, pengelolaan kontes, penilaian juri, dan publikasi hasil perlombaan.':
    'Providing digital tools for participant registration, contest management, judging, and competition result publication.',
  'Mengembangkan Ekosistem Breeder': 'Grow the Breeder Ecosystem',
  'Memberikan peluang promosi, sponsorship, dan layanan pendukung untuk farm, breeder, serta pelaku usaha di bidang gecko.':
    'Offering promotion, sponsorship, and support services for farms, breeders, and businesses in the gecko industry.',
  'Menghadirkan Inovasi Digital': 'Deliver Digital Innovation',
  'Mengembangkan teknologi dan fitur yang mempermudah aktivitas komunitas gecko serta meningkatkan pengalaman pengguna.':
    'Developing technology and features that simplify gecko community activities and enhance the user experience.',
  'Mengapa Berbelanja di GeckoHub.Id?': 'Why Shop at GeckoHub.Id?',
  'Mengapa harus pilih GeckoHub.Id': 'Why Choose GeckoHub.Id',
  'Mengapa harus pilih GeckoHub.Id ?': 'Why Choose GeckoHub.Id?',
  'Standar perlindungan transaksi, kesehatan gecko hidup, dan verifikasi breeder terbaik di Indonesia.':
    'Top-tier transaction protection, live gecko health standards, and verified breeders in Indonesia.',
  'Garansi uang kembali atau penggantian unit jika gecko tiba dalam kondisi mati dengan bukti video unboxing utuh tanpa jeda.':
    'Full refund or replacement guarantee if a gecko arrives dead with an uncut unboxing video proof.',
  'Simulasikan persilangan indukan Sire & Dam secara ilmiah untuk memprediksi peluang morph anakan berkualitas sebelum breeding.':
    'Scientifically simulate Sire & Dam pairings to predict quality offspring morph probabilities before breeding.',
  'Simulasikan persilangan indukan Sire & Dam secara ilmiah untuk memprediksi peluang morph anakan Leopard Gecko, Crested Gecko, African Fat Tail, dsb yang berkualitas sebelum breeding.':
    'Scientifically simulate Sire & Dam pairings to predict quality offspring morph odds for Leopard Gecko, Crested Gecko, African Fat Tail, and more before breeding.',
  'Pengiriman hewan hidup tercepat melalui stasiun kereta api atau kurir kilat resmi dengan packing styrofoam berstandar live animal.':
    'Fastest live animal delivery via railway stations or official express couriers with live-animal standard styrofoam packaging.',
  '1. Pengumpulan & Penggunaan Data': '1. Data Collection & Usage',
  'Data yang dikumpulkan (seperti nama pemilik farm, kontak WhatsApp, dan alamat tujuan stasiun/ekspedisi) semata-mata digunakan untuk memproses transaksi lelang, pengiriman hewan via Kalog/TIKI ONS, serta pencairan dana Rekber SafePay.':
    'Collected data (such as farm owner name, WhatsApp contact, and station/courier destination address) is solely used to process auction transactions, animal delivery via Kalog/TIKI ONS, and SafePay Escrow fund disbursement.',
  'Data yang dikumpulkan (seperti nomer rekening, kontak WhatsApp, dan alamat tujuan) digunakan untuk memproses transaksi lelang, pengiriman hewan, serta pencairan dana Rekber.':
    'Collected data (such as bank account number, WhatsApp contact, and destination address) is used to process auction transactions, animal shipping, and Escrow (Rekber) fund disbursement.',
  '2. Keamanan Transaksi Rekber SafePay': '2. SafePay Escrow Transaction Security',
  '2. Keamanan Transaksi Rekber': '2. Escrow (Rekber) Transaction Security',
  'Semua transaksi finansial dilindungi dengan enkripsi standar industri. Kami tidak membagikan nomor rekening atau informasi sensitif kepada pihak ketiga yang tidak berwenang.':
    'All financial transactions are protected with industry-standard encryption. We never share bank account numbers or sensitive information with unauthorized third parties.',
  'Semua transaksi finansial dilindungi Admin GeckoHub.Id. Kami tidak membagikan nomor rekening atau informasi sensitif kepada pihak ketiga yang tidak berwenang.':
    'All financial transactions are protected by Admin GeckoHub.Id. We do not share bank account numbers or sensitive information with unauthorized third parties.',
  'Semua transaksi finansial dilindungi GeckoHub.Id. Kami tidak membagikan nomor rekening atau informasi sensitif kepada pihak ketiga yang tidak berwenang.':
    'All financial transactions are protected by GeckoHub.Id. We do not share bank account numbers or sensitive information with unauthorized third parties.',
  '3. Hak Akses Pengguna': '3. User Access Rights',
  'Pengguna berhak memperbarui, mengedit, atau menghapus profil breeder mereka sewaktu-waktu melalui fitur pengaturan akun.':
    'Users have the right to update, edit, or delete their breeder profile at any time through account settings.',
  'Pemberitahuan Keras:': 'Strict Notice:',
  'GeckoHub.Id secara ketat tunduk pada hukum perlindungan satwa Republik Indonesia (UU No. 5 Tahun 1990 & Permen LHK No. P.106/2018).':
    'GeckoHub.Id strictly complies with Republic of Indonesia wildlife protection laws (Law No. 5 of 1990 & MoEF Reg. No. P.106/2018).',
  'Satwa yang DIPERBOLEHKAN di GeckoHub:': 'Species ALLOWED on GeckoHub:',
  'Hanya reptil peliharaan hasil penangkaran legal (': 'Only legally captive-bred pet reptiles (',
  'Captive Bred / CB': 'Captive Bred / CB',
  '), khususnya spesies:': '), especially these species:',
  ') seluruh varian morf.': ') all morph variants.',
  'Satwa yang DILARANG KERAS:': 'Species STRICTLY PROHIBITED:',
  'Satwa liar yang dilindungi oleh hukum Indonesia (Biawak Komodo, Soa Payung, dsb).':
    'Wildlife protected under Indonesian law (Komodo Dragon, Frilled Lizard, etc.).',
  'Reptil hasil tangkapan alam liar ilegal (': 'Illegal wild-caught reptiles (',
  ') tanpa izin tangkap BKSDA.': ') without official BKSDA capture permits.',
  'Satwa yang masuk dalam CITES Appendix I.': 'Species listed under CITES Appendix I.',
  'Hewan berbisa mematikan (Venomous snakes, dsb).': 'Deadly venomous animals (Venomous snakes, etc.).',
  'Iklan atau lelang yang melanggar akan langsung dihapus permanen dan akun breeder terkait akan diblokir serta dilaporkan ke pihak berwajib.':
    'Violating listings or auctions will be permanently removed immediately and the associated breeder account will be banned and reported to authorities.',

  // DOA Modal
  'Standar Garansi D.O.A (Death on Arrival) 100%': '100% D.O.A (Death on Arrival) Guarantee Standard',
  'Kebijakan perlindungan transaksi komunitas reptil di GeckoHub.Id': 'Reptile community transaction protection policy on GeckoHub.Id',
  'Packing Standar SNI': 'SNI Standard Packaging',
  'Styrofoam box tebal dengan lubang sirkulasi udara, media tisu/moss steril, dan bantalan anti goncang.':
    'Thick styrofoam box with ventilation holes, sterile tissue/moss bedding, and shock-absorbing padding.',
  'Video Unboxing No Cut': 'Uncut Unboxing Video',
  'Merekam proses buka paket tanpa jeda atau sensor mulai dari resi luar hingga gecko dikeluarkan.':
    'Record the unboxing process continuously without pauses or edits, from the outer shipping label until the gecko is taken out.',
  '100% Refund / Ganti': '100% Refund / Replacement',
  'Jika hewan mati dalam perjalanan pengiriman resmi, dana kembali 100% atau diganti gecko sepadan.':
    'If the animal dies during official transit, receive a 100% refund or an equivalent gecko replacement.',
  'Syarat & Prosedur Klaim:': 'Claim Terms & Procedure:',
  'Waktu Klaim:': 'Claim Window:',
  'Maksimal': 'Maximum',
  '2 jam': '2 hours',
  'setelah paket dinyatakan diterima oleh kurir (berdasarkan tracking sistem resmi).':
    'after the package is marked delivered by the courier (based on official tracking).',
  'Video Unboxing Utuh:': 'Complete Unboxing Video:',
  'Video harus memperlihatkan label resi pengiriman dengan jelas dan tidak boleh ada editan atau cut.':
    'Video must clearly show the shipping label and must contain zero edits or cuts.',
  'Garansi Ekor Lepas (Drop Tail):': 'Dropped Tail Guarantee:',
  'Jika ekor putus saat di perjalanan akibat kelalaian kurir, pembeli berhak atas kompensasi refund 20%-30% dari harga deal.':
    'If the tail drops during transit due to courier mishandling, the buyer is entitled to a 20%-30% refund compensation.',
  'Layanan Pengiriman Resmi:': 'Official Shipping Services:',
  'Garansi hanya berlaku untuk pengiriman kilat 1 hari (Kalog Kereta, TIKI ONS, atau JNE Cargo).':
    'Guarantee applies only to 1-day express delivery (Kalog Train, TIKI ONS, or JNE Cargo).',
  'Dana Anda ditahan oleh sistem escrow kami dan hanya akan diteruskan ke peternak setelah Anda mengonfirmasi bahwa gecko telah tiba dengan sehat dan selamat.':
    'Your funds are held in our escrow system and will only be released to the breeder after you confirm the gecko arrived healthy and safe.',

  // Morph Calculator & Genes & Outcomes
  'Prediksi persentase anakan berdasarkan gen Sire (Pejantan) & Dam (Indukan Betina)':
    'Predict offspring percentages based on Sire (Male) & Dam (Female) genetics',
  'Prediksi persentase anakan berdasarkan gen Sire & Dam':
    'Predict offspring percentages based on Sire & Dam genetics',
  'Prediksi persentase anakan berdasarkan gen Sire (jantan) & Dam (betina)':
    'Predict offspring percentages based on Sire (male) & Dam (female) genetics',
  'Preset Cepat:': 'Quick Preset:',
  'Pejantan (Sire)': 'Sire (Male)',
  'Betina (Dam)': 'Dam (Female)',
  '♂ Male': '♂ Male',
  '♀ Female': '♀ Female',
  'Peluang Morph Anakan': 'Offspring Morph Probabilities',
  'Kalkulator Genetik Lainnya:': 'Other Genetic Calculators:',
  'Kalkulator Genetik Leopard Gecko': 'Leopard Gecko Genetic Calculator',
  'Kalkulator genetik African Fat Tail (AFT)': 'African Fat Tail (AFT) Genetic Calculator',
  'Kalkulator Crested Gecko': 'Crested Gecko Calculator',
  // Gene descriptions
  'Strain albino paling populer, pigmen hitam berubah kecokelatan/ungu muda.':
    'Most popular albino strain; black pigment turns brownish or light lavender.',
  'Mata merah muda dengan bintik cokelat lavender tajam.':
    'Pink eyes with crisp lavender-brown spotting.',
  'Eclipse (Mata Solid)': 'Eclipse (Solid Eyes)',
  'Mata solid hitam atau ruby (snake eyes / full eclipse).':
    'Solid black or ruby eyes (snake eyes / full eclipse).',
  'Blizzard (Tanpa Corak)': 'Blizzard (Patternless)',
  'Tubuh polos tanpa corak bercak warna putih, kuning pucat, atau abu-abu.':
    'Solid patternless body in white, pale yellow, or gray.',
  'Corak bintik hilang total sejak remaja, menghasilkan warna solid.':
    'Spots fade completely from juvenile stage, producing a solid color.',
  'Menekan pigmen kuning menjadi putih salju. Homozygot menghasilkan Super Snow.':
    'Suppresses yellow pigment into snow white. Homozygous form produces Super Snow.',
  'Membuat garis samping (lateral) putih cerah dan kontras dorsal tajam.':
    'Produces bright white lateral stripes and high dorsal contrast.',
  'Giant (Ukuran Jumbo)': 'Giant (Jumbo Size)',
  'Menghasilkan bobot dewasa 80g-100g (Giant) & >110g (Super Giant).':
    'Produces adult weights of 80g-100g (Giant) & >110g (Super Giant).',
  'Black Night (Melanistik)': 'Black Night (Melanistic)',
  'Selective line-bred melanin hitam pekat eksklusif.':
    'Exclusive selective line-bred deep black melanin.',
  'Selective line-bred warna oranye menyala dan ekor wortel cabai.':
    'Selective line-bred vibrant orange coloration and bright carrot tail.',
  'Menghasilkan warna putih dominan di leher samping dan kontras dorsal tinggi. Super homozygous bersifat lethal.':
    'Produces dominant white on the lateral neck and high dorsal contrast. Super homozygous is lethal.',
  'Mutasi resesif populer African Fat Tail yang menghasilkan warna monokrom hitam putih pekat.':
    'Popular African Fat Tail recessive mutation producing crisp black-and-white monochrome tones.',
  'Corak motif panah zigzag khas pada punggung, sangat dicari untuk project designer.':
    'Signature dorsal zigzag arrowhead pattern, highly sought-after for designer projects.',
  'Menghilangkan seluruh corak tutul dan belang menjadi tubuh polos mulus.':
    'Removes all spots and bands into a smooth patternless body.',
  'Strain T+ Albino AFT dengan pigmen cokelat keemasan karamel hangat.':
    'T+ Albino AFT strain with warm golden caramel-brown pigment.',
  'Albino murni tanpa pigmen melanin hitam, warna oranye kemerahan lembut.':
    'Pure albino without black melanin pigment, featuring soft reddish-orange coloration.',
  'Motif garis strip putih tengah lurus sepanjang tulang belakang hingga ekor.':
    'Straight white dorsal stripe running along the spine to the tail.',
  'Mereduksi pigmen gelap menjadi abu-abu pastel transparan yang anggun.':
    'Reduces dark pigment into an elegant translucent pastel gray.',
  'Gen dominan mutasi warna putih krem tebal menyala di punggung dan jumbai kepala.':
    'Dominant mutation creating thick glowing creamy-white dorsal and crest coloration.',
  'Menghilangkan pigmen kuning dan merah, menyisakan monokrom abu-abu hitam putih tajam.':
    'Eliminates yellow and red pigments, leaving sharp black, gray, and white monochrome.',
  'Warna cokelat kopi gelap pekat; jika disilangkan dengan Lilly White menghasilkan morph impian Frappuccino.':
    'Deep dark coffee-brown tone; crossing with Lilly White yields the dream Frappuccino morph.',
  'Bintik hitam tinta pekat (dalmatian spots) padat memenuhi seluruh tubuh.':
    'Dense inky-black dalmatian spots covering the entire body.',
  'Dua baris sisik runcing berwarna putih/kuning tanpa putus dari leher hingga pangkal ekor.':
    'Two unbroken rows of raised white/yellow scales from neck to tail base.',
  'Corak pola kobaran api kontras tinggi pada tubuh lateral, paha kaki, dan punggung.':
    'High-contrast flame patterns across the lateral body, thighs, and back.',
  'Pola pinstripe terbalik dengan dasar warna dorsal yang lebih gelap daripada sisi tubuh.':
    'Reverse pinstripe pattern with a darker dorsal base than the lateral sides.',
  // Calculator offspring notes
  'Corak tutul halus monokrom dengan mata hitam solid khas Super Snow.':
    'Fine monochrome spotting with signature Super Snow solid black eyes.',
  'Warna dasar putih kekuningan dengan kontras gelap tajam.':
    'Creamy white base color with sharp dark contrast.',
  'Corak standar Leopard Gecko tanpa gen salju.':
    'Standard Leopard Gecko pattern without the snow gene.',
  'Anakan mewarisi satu salinan gen Mack Snow.':
    'Offspring inherit one copy of the Mack Snow gene.',
  'Anakan tidak mewarisi gen Mack Snow.':
    'Offspring do not inherit the Mack Snow gene.',
  'Kedua indukan albino visual, seluruh anakan 100% lahir albino.':
    'Both parents are visual albino; 100% of offspring are born visual albino.',
  'Setengah anakan akan berwujud albino visual.':
    'Half of the offspring will be visual albino.',
  'Membawa gen albino tersembunyi (100% Het).':
    'Carrying hidden albino gene (100% Het).',
  'Fenotipe tampak normal namun 100% membawa gen albino untuk generasi berikutnya.':
    'Normal-looking phenotype but 100% carrier of the albino gene for the next generation.',
  'Peluang 1 dari 4 telur menetas menjadi visual albino.':
    '1 in 4 eggs have a chance to hatch as visual albino.',
  'Tampilan normal dengan kemungkinan 66% sebagai pembawa sifat.':
    'Normal appearance with a 66% probability of carrying the trait.',
  'Mata solid penuh dan hidung/kaki berpigmen putih khas Eclipse.':
    'Full solid eyes with signature Eclipse white-pigmented nose and feet.',
  'Kombinasi morph legendaris Ron Tremper: Red-eyed Albino Patternless Tremper Orange.':
    'Legendary Ron Tremper combo morph: Red-eyed Albino Patternless Tremper Orange.',
  'Warna melanin diturunkan secara poligenik bertahap. Tingkat kepekatan bergantung pada seleksi kualitas indukan.':
    'Melanin darkness is inherited polygenically over generations depending on parent line quality.',
  'Pigmen oranye intensif menyala pada tubuh dan ekor.':
    'Intense glowing orange pigment across the body and tail.',
  'Tanpa mutasi gen khusus terpilih. Pola tutul alami Leopard Gecko standar.':
    'No selected special gene mutations. Natural standard Leopard Gecko spotted pattern.',
  'Anakan Whiteout visual dengan pigmentasi dorsal cerah kontras tinggi.':
    'Visual Whiteout offspring with bright, high-contrast dorsal pigmentation.',
  'Anakan motif standar African Fat Tail tanpa mutasi Whiteout.':
    'Standard African Fat Tail pattern without the Whiteout mutation.',
  'Catatan genetika: Mutasi Super Whiteout homozigot umumnya lethal (tidak dianjurkan cross sesama Whiteout).':
    'Genetic note: Homozygous Super Whiteout is generally lethal (pairing Whiteout x Whiteout is not recommended).',
  '50% anakan mewarisi gen Whiteout dengan corak lateral putih khas AFT.':
    '50% of offspring inherit the Whiteout gene with signature AFT white lateral markings.',
  '50% anakan berpenampilan normal tanpa gen Whiteout.':
    '50% of offspring appear normal without the Whiteout gene.',
  'Seluruh anakan dipastikan 100% lahir berpenampilan Visual Oreo (hitam-putih monokrom pekat).':
    '100% of offspring are guaranteed to hatch as Visual Oreo (deep black-and-white monochrome).',
  'Setengah populasi anakan berfenotipe Visual Oreo.':
    'Half of the offspring hatch with Visual Oreo phenotype.',
  'Tampilan normal namun 100% mewarisi gen pembawa sifat Oreo.':
    'Normal appearance while 100% carrying the Oreo recessive gene.',
  'Fenotipe tampak normal, siap diproyeksikan untuk F2 menghasilkan visual Oreo.':
    'Normal phenotype, ready to project in F2 to produce visual Oreo.',
  'Peluang 25% menetas menjadi visual Oreo monokrom.':
    '25% chance to hatch as monochrome visual Oreo.',
  'Fenotipe normal dengan 66% probabilitas pembawa gen Oreo.':
    'Normal phenotype with 66% probability of carrying the Oreo gene.',
  'Kombinasi morph teratas African Fat Tail dengan kontras putih bersih dan hitam legam.':
    'Top-tier African Fat Tail combo morph with clean white and jet-black contrast.',
  'Seluruh anakan memiliki motif panah zigzag khas Zulu.':
    'All offspring feature the signature Zulu zigzag arrowhead pattern.',
  'Anakan membawa gen motif zigzag Zulu tersembunyi.':
    'Offspring carry the hidden Zulu zigzag pattern gene.',
  'Warna cokelat madu karamel cerah dengan mata ruby glow.':
    'Bright honey-caramel brown coloration with glowing ruby eyes.',
  'Tanpa mutasi gen terpilih. Memiliki corak belang cokelat tanah alami khas African Fat Tail.':
    'No selected gene mutations. Natural earthy-brown banded African Fat Tail pattern.',
  'Morph legendaris dengan corak putih susu creamy di atas dasar warna cappuccino kelam.':
    'Legendary morph with creamy milk-white patterning over a dark cappuccino base.',
  'Warna putih cerah dorsal dan jumbai samping tebal.':
    'Bright dorsal white coloration and thick lateral crests.',
  'Dasar warna cokelat kopi gelap berkarakter.':
    'Rich dark coffee-brown base coloration.',
  'Anakan dengan corak standar Crested Gecko.':
    'Offspring with standard Crested Gecko patterning.',
  'Anakan visual Lilly White dorsal putih menyala.':
    'Visual Lilly White offspring with bright white dorsals.',
  'Anakan standar tanpa gen Lilly White.':
    'Standard offspring without the Lilly White gene.',
  'Peringatan genetika breeder: Homozygot Super Lilly White bersifat lethal.':
    'Breeder genetic warning: Homozygous Super Lilly White is lethal.',
  '50% anakan mewarisi mutasi Lilly White bersisik putih bersih.':
    '50% of offspring inherit the Lilly White clean white-scale mutation.',
  '50% anakan berpenampilan Crested Gecko standar.':
    '50% of offspring have standard Crested Gecko appearance.',
  'Morph langka dengan tampilan transparan gelap khas Super Cappuccino (Luwac).':
    'Rare morph with signature dark translucent Super Cappuccino (Luwac) appearance.',
  'Fenotipe Cappuccino cokelat gelap elegan.':
    'Elegant dark-brown Cappuccino phenotype.',
  'Anakan standar non-cappuccino.':
    'Standard non-cappuccino offspring.',
  'Setengah populasi anakan mewarisi gen mutasi Cappuccino.':
    'Half of the offspring inherit the Cappuccino mutation gene.',
  'Setengah populasi anakan berpenampilan standar.':
    'Half of the offspring have standard appearance.',
  'Warna monokrom murni hitam, putih, dan abu-abu tanpa pigmen kuning/merah.':
    'Pure black, white, and gray monochrome without yellow/red pigments.',
  'Peluang 50% menetas menjadi Visual Axanthic monokrom.':
    '50% chance to hatch as monochrome Visual Axanthic.',
  'Tampilan luar normal membawa gen Axanthic 100% carrier.':
    'Normal exterior carrying 100% Axanthic gene.',
  'Anakan berfenotipe normal dengan garansi 100% Het Axanthic carrier.':
    'Normal-phenotype offspring guaranteed 100% Het Axanthic carrier.',
  'Penurunan bintik hitam tinta pekat secara poligenik yang bertambah seiring usia.':
    'Polygenic inheritance of dense inky-black spots that increase with age.',
  'Jajaran sisik pin lurus putih tegas membentang sepanjang tulang belakang.':
    'Crisp straight white pin scales running along the spine.',
  'Tanpa mutasi gen khusus terpilih. Pola dorsal standar alami Crested Gecko.':
    'No selected gene mutations. Natural standard Crested Gecko dorsal pattern.',

  // Breeder Profile, Badges, Reviews & Finance
  'Rating Bintang': 'Star Rating',
  'Katalog': 'Catalog',
  'Ulasan': 'Reviews',
  'Transaksi Selesai': 'Completed Deals',
  'Transaksi Sukses': 'Completed Deals',
  'Tentang Saya': 'About Me',
  'E-Sertifikat Data Gecko': 'Gecko Data E-Certificate',
  'Rating & Ulasan': 'Ratings & Reviews',
  'Reputasi': 'Reputation',
  'Keuangan Real Time': 'Real Time Finance',
  'Akses Masuk Akun Anda': 'Your Account Access',
  'Reputasi Badge': 'Badge Reputation',
  'Lelang': 'Auction',
  'Belum Ada Gecko di Kategori Ini': 'No Geckos in This Category Yet',
  'Farm ini belum menambahkan listing pada filter yang dipilih.': 'This farm has not added any listings in the selected filter.',
  '+ Listing Sekarang': '+ Listing Now',
  'tambah Listing Sekarang': 'Add Listing Now',
  'Edit Deskripsi Profil': 'Edit Profile Description',
  'Edit Deskripsi Profil & Media Sosial': 'Edit Profile Description & Social Media',
  'Perbarui cerita profil peternakan dan bio pengenalan breeder Anda.': 'Update your farm profile story and breeder bio.',
  'Deskripsi Profil': 'Profile Description',
  'Ceritakan pengalaman breeding Anda, fasilitas pemeliharaan, pakan gutload premium, dan komitmen kesehatan reptil...':
    'Share your breeding experience, care facilities, gutload nutrition, and reptile health commitment...',
  'Akun Media Sosial Farm (Terhubung ke Tombol Profil):': 'Farm Social Media Accounts (Linked to Profile Buttons):',
  'Akun Media Sosial Farm': 'Farm Social Media Accounts',
  'Media Sosial & Kontak Farm:': 'Farm Social Media & Contacts:',
  'Media Sosial & Kontak Resmi Farm:': 'Farm Social Media & Official Contacts:',
  'Simpan Perubahan': 'Save Changes',
  'Edit': 'Edit',
  'Edit Nama Bisnis': 'Edit Business Name',
  'Edit Nama Owner': 'Edit Owner Name',
  'Edit Lokasi Breeder': 'Edit Breeder Location',
  'Nama Bisnis / Peternakan': 'Business / Farm Name',
  'Nama Owner / Pemilik': 'Owner Name',
  'Lokasi Breeder': 'Breeder Location',
  'Upload Foto Sampul': 'Upload Cover Photo',
  'Upload Foto Sampul dari Penyimpanan Android': 'Upload Cover Photo from Device Storage',
  'Upload Foto Profil': 'Upload Profile Photo',
  'Upload Foto Profil Breeder': 'Upload Breeder Profile Photo',
  'Upload Foto Profil dari Penyimpanan Android': 'Upload Profile Photo from Device Storage',
  'Reputasi Breeder': 'Breeder Reputation',
  'Rating Breeder': 'Breeder Rating',
  'Tulis Ulasan & Beri Rating Bintang': 'Write Review & Rate Stars',
  'Pilih Rating Bintang *': 'Select Star Rating *',
  'Nama / Username Pembeli *': 'Buyer Name / Username *',
  'Nama Pembeli *': 'Buyer Name *',
  'Gecko yang Dibeli (Opsional)': 'Purchased Gecko (Optional)',
  'Komentar & Pengalaman Berbelanja *': 'Review & Shopping Experience *',
  'Ulasan Pembeli *': 'Buyer Review *',
  'Foto Ulasan (Opsional)': 'Review Photo (Optional)',
  'Upload Gambar': 'Upload Image',
  'Ganti Gambar': 'Change Image',
  'Hapus Gambar': 'Remove Image',
  'Ceritakan kondisi gecko saat tiba, standar packing, kecepatan respons, dan kepuasan transaksi Anda...':
    'Describe gecko condition on arrival, packing quality, response speed, and overall satisfaction...',
  'Kirim Ulasan Bintang': 'Submit Star Review',
  'Semua Ulasan Pembeli Terverifikasi': 'All Verified Buyer Reviews',
  'Semua Ulasan Pembeli': 'All Buyer Reviews',
  'Verified Buyer': 'Verified Buyer',
  'Belum Ada Ulasan Pembeli': 'No Buyer Reviews Yet',
  'Jadilah pembeli pertama yang memberikan rating bintang dan testimoni untuk breeder ini!':
    'Be the first buyer to leave a star rating and testimonial for this breeder!',
  '+ Ulasan Sekarang': '+ Review Now',
  'Terima kasih! Ulasan bintang Anda berhasil ditambahkan ke dashboard breeder ini.':
    'Thank you! Your star review has been added to this breeder dashboard.',
  'Badge Baru': 'New Badge',
  'Daftar Tingkatan Badge': 'Badge Tier List',
  'Panduan Pengguna': 'User Guide',
  'Tingkatan Lencana & Reputasi Seller GeckoHub.Id': 'GeckoHub.Id Seller Reputation & Badge Tiers',
  'Pemula': 'Beginner',
  'Berkembang': 'Growing',
  'Terpercaya': 'Trusted',
  'Rating saat ini': 'Current rating',
  'Semua target transaksi & rating tertinggi telah tercapai': 'All top transaction & rating milestones achieved',
  'Dashboard Pendapatan & Pengeluaran Real Time': 'Real-Time Income & Expense Dashboard',
  'Pantau perputaran omzet, biaya operasional pembiakan gecko, dan margin keuntungan bersih secara otomatis.':
    'Track revenue turnover, gecko breeding operating costs, and net profit margin automatically.',
  'Catat Transaksi Baru': 'Record New Transaction',
  'Unduh Laporan Keuangan CSV': 'Download Financial Report CSV',
  'Total Pendapatan (Omzet)': 'Total Revenue',
  'Penjualan lelang & adopsi marketplace': 'Auction sales & marketplace adoptions',
  'Total Pengeluaran': 'Total Expenses',
  'Pakan, suplemen, box packing & listrik': 'Feed, supplements, packing boxes & electricity',
  'Laba Bersih (Net Profit)': 'Net Profit',
  'Persentase Profit': 'Profit Percentage',
  'Persentase Profitmargin': 'Profit Margin %',
  'margin': 'margin',
  'Rasio Pemasukan vs Pengeluaran': 'Income vs Expense Ratio',
  'Catat Arus Kas Baru Farm': 'Record New Farm Cash Flow',
  'Catat Arus Kas Baru Farm (Real Time)': 'Record New Farm Cash Flow (Real Time)',
  'Jenis Transaksi *': 'Transaction Type *',
  'Pemasukan / Omzet (+Rp)': 'Income / Revenue (+Rp)',
  'Pengeluaran / Biaya (-Rp)': 'Expense / Cost (-Rp)',
  'Judul Transaksi *': 'Transaction Title *',
  'Judul / Deskripsi Transaksi *': 'Transaction Title / Description *',
  'Kategori *': 'Category *',
  'Nominal Transaksi (Rp) *': 'Transaction Amount (Rp) *',
  'Penjualan Gecko': 'Gecko Sales',
  'Adopsi Lelang (BIN/Final)': 'Auction Adoption (BIN/Final)',
  'Jasa Titip / Breeding': 'Boarding / Breeding Service',
  'Penjualan Aksesoris & Kandang': 'Accessories & Enclosure Sales',
  'Pemasukan Lainnya': 'Other Income',
  'Pakan & Nutrisi (Jangkrik/Dubia/Ulat)': 'Feed & Nutrition (Crickets/Dubia/Worms)',
  'Suplemen Kalsium + Vitamin D3': 'Calcium + Vitamin D3 Supplements',
  'Packing & Kirim (Styrofoam/Heatpack/Kalog)': 'Packing & Shipping (Styrofoam/Heatpack/Kalog)',
  'Fasilitas, Inkubator & Listrik': 'Facilities, Incubator & Electricity',
  'Indukan Baru (Investasi Genetika)': 'New Breeders (Genetic Investment)',
  'Pengeluaran Lainnya': 'Other Expenses',
  'Simpan Transaksi Real Time': 'Save Real-Time Transaction',
  'Riwayat Transaksi Farm': 'Farm Transaction History',
  'Hapus Transaksi': 'Delete Transaction',
  'Belum Ada Transaksi Tercatat': 'No Transactions Recorded Yet',
  'Klik tombol "+ Catat Transaksi Baru" untuk mulai mendokumentasikan pendapatan dan pengeluaran farm secara real time.':
    'Click "+ Record New Transaction" to start documenting farm income and expenses in real time.',
  'Keluar Akun': 'Sign Out',
  'Sign Out (Keluar Akun)': 'Sign Out',
  'Keluar dari Akun Breeder ini': 'Sign Out of This Breeder Account',
  'Sign Out': 'Sign Out',
  'Sedang Masuk:': 'Signed In:',
  'Masuk Akun Breeder': 'Breeder Sign In',
  'Daftar Breeder Baru': 'Register New Breeder',
  'Akun Breeder Berhasil Dibuat!': 'Breeder Account Created!',
  'KODE MASUK AKUN ANDA': 'YOUR ACCOUNT SIGN-IN CODE',
  'KODE UNIK MASUK AKUN ANDA (SIMPAN DENGAN BAIK):': 'YOUR ACCOUNT SIGN-IN CODE',
  'Buka Dashboard Profil Farm': 'Open Farm Profile Dashboard',
  'Buka Dashboard Profil Farm Saya': 'Open My Farm Profile Dashboard',
  '← Kembalikan Akun Breeder Sebelumnya (Omah Reptile Malang)': '← Restore Previous Breeder Account (Omah Reptile Malang)',
  'Buat Akun Sekarang': 'Create Account Now',
  'Kode Akun Breeder *': 'Breeder Account Code *',
  'Nama Farm *': 'Farm Name *',
  'Nama *': 'Name *',
  'Lokasi (Kota, Provinsi) *': 'Location (City, Province) *',
  'Nomor WhatsApp *': 'WhatsApp Number *',
  'Spesialisasi Morph & Spesies': 'Morph & Species Specialty',
  'Latar Belakang': 'Background',
  'Ceritakan pengalaman breeding, standar pakan, dan jaminan kualitas gecko Anda...':
    'Share your breeding experience, feeding standards, and gecko quality guarantee...',
  'Bagikan Profil Breeder': 'Share Breeder Profile',
  'Salin Kode': 'Copy Code',
  'Salin Kode Unik': 'Copy Unique Code',
  'Salin': 'Copy',
  'Tersalin': 'Copied',
  'Tersalin!': 'Copied!',
  'Tampilkan Kode': 'Show Code',
  'Sembunyikan Kode': 'Hide Code',

  // Create Listing
  'Lelang / Marketplace': 'Auction / Marketplace',
  'Tambah lelang/ Marketplace': 'Add Auction / Marketplace',
  'Tambah Lelang / Marketplace': 'Add Auction / Marketplace',
  'Lelang (Auction)': 'Auction',
  'Lelang Live (Auction)': 'Live Auction',
  'Dengan hitung mundur & sistem bidding': 'With countdown & bidding system',
  'Jual Langsung (Marketplace)': 'Direct Sale (Marketplace)',
  'Harga tetap langsung checkout': 'Fixed price instant checkout',
  'Judul *': 'Title *',
  'Spesies *': 'Species *',
  'Morph Spesifik *': 'Specific Morph *',
  'Jenis Kelamin (Sex)': 'Gender (Sex)',
  'Male (Jantan)': 'Male',
  'Female (Betina)': 'Female',
  'Berat (Gram)': 'Weight (Grams)',
  'Pengaturan Lelang': 'Auction Settings',
  'Open Bid (OB) Rp': 'Opening Bid (OB) Rp',
  'Kelipatan Bid (KB) Rp': 'Bid Increment (KB) Rp',
  'Buy It Now (BIN) Rp': 'Buy It Now (BIN) Rp',
  'Durasi Lelang': 'Auction Duration',
  '1 Jam (Flash)': '1 Hour (Flash)',
  '6 Jam': '6 Hours',
  '24 Jam (1 Hari)': '24 Hours (1 Day)',
  '48 Jam (2 Hari)': '48 Hours (2 Days)',
  'Harga (IDR) *': 'Price (IDR) *',
  'Foto Hewan': 'Animal Photo',
  'Foto berhasil dimuat dari penyimpanan perangkat Android Anda.': 'Photo successfully loaded from your device storage.',
  'Upload Foto Hewan': 'Upload Animal Photo',
  'Pilih Foto Hewan di sini untuk membuka file Manager':
    'Select Animal Photo here to open File Manager',
  'Buka Galeri / Penyimpanan HP': 'Open Gallery / Device Storage',
  'Foto Gecko dari HP Android': 'Gecko Photo from Device',
  'Foto Gecko dari HP': 'Gecko Photo from Device',
  'Deskripsi': 'Description',
  'Jelaskan kondisi kesehatan, nafsu makan, kebiasaan shed kulit, dsb...':
    'Describe health condition, appetite, shedding habits, etc...',
  'Hapus': 'Delete',
  'Kamera': 'Camera',
  'Upload Foto': 'Upload Photo',
  'Ganti Foto': 'Change Photo',

  // Cart, Checkout, Invoice & Shipping
  'Keranjang belanja Anda masih kosong.': 'Your shopping cart is still empty.',
  'Informasi Penerima': 'Recipient Information',
  'Nama Lengkap Penerima': 'Recipient Full Name',
  'Nomor WhatsApp (Aktif)': 'Active WhatsApp Number',
  'Alamat Lengkap / Nama Stasiun Tujuan Kalog (Kota, Kecamatan, Kode Pos)...':
    'Full Address / Kalog Destination Station (City, District, Postal Code)...',
  'Pilihan Ekspedisi & Ongkos Kirim:': 'Courier Options & Shipping Fee:',
  'Pilihan Layanan & Ongkir :': 'Service & Shipping Fee :',
  'Pilih Layanan Ekspedisi (Total Ongkir Muncul Otomatis):': 'Select Courier Service (Total Shipping Auto-Calculated):',
  'Terpilih ✓': 'Selected ✓',
  'Pilih ini': 'Select this',
  '✓ Reptil': '✓ Reptile',
  'Subtotal Gecko': 'Gecko Subtotal',
  'Rincian Pembayaran Lelang': 'Auction Payment Details',
  'Bayar Via Rekber': 'Pay via Escrow',
  'Hewan Lelang': 'Auction Animal',
  'Gecko Lelang': 'Auction Gecko',
  'Harga Lelang': 'Auction Price',
  'Biaya Rekber': 'Escrow Fee',
  'Mengecek ongkir...': 'Checking shipping rates...',
  'Mengambil tarif Biteship...': 'Fetching Biteship rates...',
  'Pilih Layanan Ekspedisi (Tarif Resmi Biteship API):': 'Select Courier Service (Official Biteship API Rates):',
  'Berat per Item (gram)': 'Weight per Item (grams)',
  'Jumlah Barang (qty)': 'Item Quantity (qty)',
  'Log Pemeriksaan API Biteship': 'Biteship API Audit Log',
  'Laporkan Perbedaan Tarif': 'Report Rate Discrepancy',
  'Total Pembayaran': 'Total Payment',
  'Status Transaksi': 'Transaction Status',
  'Sudah Bayar via Qris (Kirim notifikasi ke admin)': 'Paid via QRIS (Notify Admin)',
  'Saya menyetujui ketentuan': 'I agree to the terms of',
  'Garansi D.O.A (Death on Arrival) 100%': '100% D.O.A (Death on Arrival) Guarantee',
  'dengan kewajiban merekam video unboxing paket tanpa jeda sejak lakban dibuka.':
    'with the requirement to record an uncut unboxing video from the moment the tape is opened.',
  'Lihat Profil Pemenang': 'View Winner Profile',
  'Selamat, farm': 'Congratulations, farm',
  'kini resmi terdaftar.': 'is now officially registered.',
  'Kode unik ini bersifat rahasia dan': 'This unique code is confidential and',
  'tidak akan pernah diperlihatkan kepada pengguna akun lainnya':
    'will never be shown to other account users',
  '. Gunakan kode ini untuk masuk akun kembali jika Anda berganti perangkat atau keluar.':
    '. Use this code to sign back in if you switch devices or sign out.',
  'dan siap bertransaksi via': 'and am ready to transact via',
  'Rekber SafePay': 'SafePay Escrow',
  '. Kode unik rahasia akan digenerate otomatis untuk keamanan akun saya.':
    '. A secret unique code will be generated automatically for my account security.',
  'Penting:': 'Important:',
  'Siapkan kamera untuk merekam video unboxing tanpa cut/pause saat paket pertama kali diterima untuk klaim garansi D.O.A 100%.':
    'Prepare your camera to record an uncut unboxing video upon first receiving the package for 100% D.O.A guarantee claims.',
  'Cek Ongkir': 'Check Shipping',
  'Cek Ongkir Ekspedisi': 'Check Shipping Rate',
  '+ Atur Dimensi (P×L×T cm) (Opsional)': '+ Set Dimensions (L×W×H cm) (Optional)',
  '− Sembunyikan Dimensi (P×L×T cm)': '− Hide Dimensions (L×W×H cm)',
  'Wilayah Asal': 'Origin Region',
  'Wilayah Tujuan': 'Destination Region',
  'Wilayah Asal (cth: Kediri, Jawa Timur)': 'Origin Region (e.g. Kediri, East Java)',
  'Wilayah Tujuan (cth: Bogor)': 'Destination Region (e.g. Bogor)',
  'Nama kota / kecamatan / kode pos': 'City / district / postal code',
  'Berat Barang (gram)': 'Package Weight (grams)',
  'Menghitung Tarif via Biteship Live API...': 'Calculating rates via Biteship Live API...',
  'Cek Ongkir Sekarang': 'Check Shipping Now',
  'Hasil Tarif Ekspedisi': 'Shipping Rate Results',
  'Rekomendasi Reptil': 'Reptile Recommended',
  'Tarif Resmi / Kg': 'Official Rate / Kg',
  'Nama Penerima': 'Recipient Name',
  'No. WhatsApp / HP': 'WhatsApp / Phone No.',
  'Alamat Lengkap / Wilayah Tujuan': 'Full Address / Destination',
  'Nama Bank': 'Bank Name',
  'Nomor Rekening': 'Account Number',
  'Nama Pemilik Rekening': 'Account Holder Name',
  'Membalas sebagai:': 'Replying as:',
  'Lampirkan Gambar': 'Attach Image',
  'Upload Foto / Bukti Transfer': 'Upload Photo / Transfer Proof',
  'Ketik pesan sebagai Pemilik Lelang...': 'Type a message as Auction Owner...',
  'Tulis pesan atau upload bukti transfer...': 'Write a message or upload transfer proof...',
  'Foto': 'Photo',
  // Rekber Steps & Shipping ETD
  'Belum Bayar': 'Unpaid',
  'Buyer Sudah Bayar, Tunggu Pengecekan Admin': 'Buyer Paid, Awaiting Admin Check',
  'Uang diterima admin, Seller Boleh Mengirim Paket': 'Funds Received by Admin, Seller May Ship',
  'Uang Diterima Admin, Seller Boleh Kirim Paket': 'Funds Received by Admin, Seller May Ship',
  'Barang Dikirim oleh Seller': 'Item Shipped by Seller',
  'Barang Sedang Dikirim oleh Seller': 'Item in Transit from Seller',
  'Barang Diterima, Pencairan Dana Ke Seller': 'Item Received, Releasing Funds to Seller',
  'Barang Diterima, Proses Pencairan Dana': 'Item Received, Processing Fund Release',
  'Dana Diterima, Transaksi Selesai': 'Funds Received, Transaction Completed',
  'Dana Diterima, Transaksi Sukses': 'Funds Received, Transaction Completed',
  'Radius 40km Instan Lokal': 'Local Instant 40km Radius',
  'Over Night Services (Khusus Reptil)': 'Over Night Services (Reptile Priority)',
  'Stasiun ke Stasiun Kereta Api': 'Station-to-Station Rail Express',
  'Stasiun ke Stasiun Kereta Api (Jawa)': 'Station-to-Station Rail Express (Java)',
  'Layanan Hewan Ekspedisi Kereta': 'Rail Live Animal Courier Service',
  'Layanan Antar Cepat': 'Express Door-to-Door Service',
  'Layanan Kargo Hewan Terusan': 'Inter-Island Live Animal Cargo',
  'Kargo Kereta & Kapal Terusan': 'Rail & Sea Freight Cargo',
  '1 Hari': '1 Day',
  'Same Day / 24 Jam': 'Same Day / 24 Hours',
  '1 - 2 Hari': '1 - 2 Days',
  '2 - 3 Hari': '2 - 3 Days',

  // Common Buttons / States
  'Simpan': 'Save',
  'Batal': 'Cancel',
  'Masuk': 'Sign In',
  'Memeriksa...': 'Checking...',
  'Menyimpan...': 'Saving...',
  'Memproses...': 'Processing...',
  'Memverifikasi...': 'Verifying...',
  'Mengirim...': 'Sending...',
  'Membatalkan...': 'Cancelling...',
  'Mengirim Bukti...': 'Submitting Proof...',
  'Menyiapkan File PNG...': 'Preparing PNG File...',
  'Memuat Detail User...': 'Loading User Details...',

  // Forum, Community, Events, Registration & Tickets
  'Komunitas GeckoHub': 'GeckoHub Community',
  'Semua Postingan': 'All Posts',
  'Diskusi': 'Discussions',
  'Event Gecko': 'Gecko Events',
  'Pengumuman': 'Announcements',
  'Buat Postingan': 'Create Post',
  'Buat Postingan Komunitas': 'Create Community Post',
  'Edit Event / Postingan': 'Edit Event / Post',
  'Riwayat Postingan': 'Post History',
  'Laporan Pengguna': 'User Reports',
  'Admin Aktif': 'Admin Active',
  'Mode Admin': 'Admin Mode',
  'Mode Admin Aktif (Klik untuk keluar)': 'Admin Mode Active (Click to exit)',
  'Masuk sebagai Admin untuk membuat Event & Pengumuman': 'Sign in as Admin to create Events & Announcements',
  'Pilih Kategori': 'Select Category',
  'Kategori Event Gecko & Pengumuman resmi hanya dapat dibuat oleh Admin.':
    'Gecko Events & official Announcements can only be created by Admin.',
  'Judul Postingan *': 'Post Title *',
  'Nama Event *': 'Event Name *',
  'Tulis judul topik diskusi atau pertanyaan Anda...': 'Write your discussion topic title or question...',
  'Contoh: Pengumuman Resmi Aturan Komunitas GeckoHub': 'Example: Official GeckoHub Community Rules Announcement',
  'Isi Diskusi *': 'Discussion Content *',
  'Deskripsi & Jadwal Kegiatan Event *': 'Event Description & Schedule *',
  'Tulis informasi lengkap untuk dibaca dan didiskusikan bersama pecinta gecko...':
    'Write full details to be read and discussed with gecko lovers...',
  'Upload Foto Pendukung (Opsional)': 'Upload Supporting Photo (Optional)',
  'Upload Poster Event (Opsional)': 'Upload Event Poster (Optional)',
  'Pilih Foto Pendukung': 'Select Supporting Photo',
  'Unggah Poster Event': 'Upload Event Poster',
  'Tambah Poster Lagi': 'Add Another Poster',
  'Nama Event Kontes *': 'Contest Event Name *',
  'Hapus Poster': 'Remove Poster',
  'Hapus Foto': 'Remove Photo',
  'Sematkan Postingan Penting di Atas (Pin)': 'Pin Important Post to Top',
  'Izinkan Anggota Berkomentar': 'Allow Member Comments',
  'Publikasikan': 'Publish',
  'Tanggal Event *': 'Event Date *',
  'Waktu Event *': 'Event Time *',
  'Lokasi Event *': 'Event Location *',
  'Informasi Pendaftaran Event (Opsional)': 'Event Registration Info (Optional)',
  'Kuota Peserta (Opsional)': 'Participant Quota (Optional)',
  'Biaya Pendaftaran / Gecko (Rp)': 'Registration Fee / Gecko (Rp)',
  'Biaya Pendaftaran / Hewan (Rp)': 'Registration Fee / Animal (Rp)',
  'Aktifkan Layanan Jastip Kontes': 'Enable Contest Jastip Service',
  'Pilihan Kelas Event (pisahkan dengan koma)': 'Event Classes (comma-separated)',
  'Kosongkan jika tanpa batas': 'Leave blank for unlimited',
  'Cari postingan, topik diskusi, lokasi event, atau pengumuman...':
    'Search posts, discussion topics, event locations, or announcements...',
  'Memuat postingan GeckoHub Community...': 'Loading GeckoHub Community posts...',
  'Belum ada event komunitas yang dipublikasikan': 'No community events published yet',
  'Belum ada pengumuman resmi dari Admin': 'No official announcements from Admin yet',
  'Belum ada riwayat postingan atau event Anda': 'You have no posts or event history yet',
  'Belum ada postingan komunitas': 'No community posts yet',
  'Event resmi dan Pengumuman dipublikasikan oleh Admin GeckoHub.':
    'Official Events and Announcements are published by GeckoHub Admin.',
  'Mulai diskusi baru bersama sesama pecinta gecko atau bagikan pertanyaan Anda.':
    'Start a new discussion with fellow gecko lovers or share your questions.',
  'Izinkan Komentar': 'Allow Comments',
  'Kunci Komentar': 'Lock Comments',
  'Edit Event': 'Edit Event',
  'Laporkan': 'Report',
  'Laporkan komentar': 'Report comment',
  'Hapus komentar': 'Delete comment',
  'Keluarkan peserta dari event': 'Remove participant from event',
  'Disematkan': 'Pinned',
  'Tanggal': 'Date',
  'Waktu': 'Time',
  'Lokasi': 'Location',
  'Peserta Terdaftar': 'Registered Participants',
  'Informasi Pendaftaran Event:': 'Event Registration Information:',
  'Registrasi': 'Registration',
  'Lihat Tiket Digital & QR': 'View Digital Ticket & QR',
  'Lihat Tiket Digital': 'View Digital Ticket',
  'Lihat E-Ticket': 'View E-Ticket',
  'Lihat Status Pembayaran': 'View Payment Status',
  'Kirim Ulang Bukti Pembayaran': 'Resubmit Payment Proof',
  'Ditolak · Kirim Ulang Bukti': 'Rejected · Resubmit Proof',
  'Upload Bukti Pembayaran': 'Upload Payment Proof',
  'Upload Bukti Bayar': 'Upload Payment Proof',
  'Kuota Penuh': 'Quota Full',
  'Kuota Event Penuh': 'Event Quota Full',
  'Ikuti / Daftar Event': 'Join / Register Event',
  'Daftar Event': 'Register Event',
  'Belum ada peserta mendaftar event ini.': 'No participants registered for this event yet.',
  'Scan Barcode': 'Scan Barcode',
  'Scan Barcode / QR Code': 'Scan Barcode / QR Code',
  'Check-In Tiket': 'Ticket Check-In',
  'Kode E-Ticket / No. Reg / Hasil Scan Barcode...': 'E-Ticket Code / Reg. No. / Scanned Barcode...',
  'Bukti': 'Proof',
  'Komentar': 'Comments',
  'Suka': 'Like',
  'Batal Suka': 'Unlike',
  'Suka Postingan': 'Like Post',
  'Diskusi & Komentar': 'Discussion & Comments',
  'Komentar pada pengumuman ini dinonaktifkan oleh Admin.': 'Comments on this announcement are disabled by Admin.',
  'Tulis diskusi atau pertanyaan seputar event ini...': 'Write a discussion or question about this event...',
  'Tulis komentar atau jawaban Anda...': 'Write your comment or reply...',
  'Belum ada komentar. Jadilah anggota pertama yang memulai diskusi.':
    'No comments yet. Be the first member to start the discussion.',
  'Kirim': 'Send',
  'Belum ada laporan konten dari pengguna.': 'No user content reports yet.',
  'Hapus Konten & Selesaikan': 'Delete Content & Resolve',
  'Tandai Selesai': 'Mark Resolved',
  'Abaikan': 'Dismiss',
  'Pendaftaran Event Resmi': 'Official Event Registration',
  'Pendaftaran Event': 'Event Registration',
  '1. Registrasi Peserta': '1. Participant Registration',
  '2. Register Hewan': '2. Register Animals',
  '3. Pembayaran & Tiket': '3. Payment & Ticket',
  'Nama Lengkap Peserta *': 'Participant Full Name *',
  'Nama Peserta *': 'Participant Name *',
  'Masukkan nama lengkap Anda': 'Enter your full name',
  'Nama Farm / Komunitas (Opsional)': 'Farm / Community Name (Optional)',
  'No. HP / WhatsApp *': 'Phone / WhatsApp No. *',
  'Kota / Asal Peserta *': 'Participant City / Origin *',
  'Lengkapi Nama/ID Hewan, Morph, dan Pilihan Kelas untuk setiap hewan.':
    'Complete Animal Name/ID, Morph, and Class Selection for each animal.',
  'Daftarkan 1 atau lebih hewan beserta pilihan kelas event.':
    'Register 1 or more animals along with their event class.',
  'Hapus Hewan': 'Remove Animal',
  'Pilihan Kelas Event *': 'Event Class *',
  'Nama / ID Gecko *': 'Gecko Name / ID *',
  'Nama / ID Hewan *': 'Animal Name / ID *',
  'Jenis Kelamin': 'Gender',
  'Berat / Umur (Opsional)': 'Weight / Age (Optional)',
  'Foto Gecko (Opsional)': 'Gecko Photo (Optional)',
  'Tambah Hewan Lainnya': 'Add Another Animal',
  'Nama Event:': 'Event Name:',
  'Nama Peserta:': 'Participant Name:',
  'No. WhatsApp / Kota:': 'WhatsApp / City:',
  'No. WhatsApp:': 'WhatsApp No.:',
  'Kota/Kab:': 'City/Regency:',
  'Daftar Gecko & Kelas Diikuti:': 'Registered Geckos & Classes:',
  'Daftar Hewan & Kelas Diikuti': 'Registered Animals & Classes',
  'Biaya per Hewan:': 'Fee per Animal:',
  'Biaya per Gecko:': 'Fee per Animal:',
  'Jumlah Hewan:': 'Total Animals:',
  'Jumlah Gecko:': 'Total Animals:',
  'Total Biaya Pendaftaran:': 'Total Registration Fee:',
  'Ringkasan Pendaftaran': 'Registration Summary',
  'Informasi Rekening & Metode Pembayaran Panitia': 'Committee Bank Account & Payment Method Info',
  'Informasi Rekening & Metode Pembayaran Admin': 'Committee Bank Account & Payment Method Info',
  'Upload Bukti Pembayaran (JPG, JPEG, PNG)': 'Upload Payment Proof (JPG, JPEG, PNG)',
  'Pilih Foto Bukti Transfer / QRIS': 'Select Transfer / QRIS Proof Photo',
  'Pilih Foto Bukti Transfer / QRIS (JPG, JPEG, PNG)': 'Select Transfer / QRIS Proof Photo (JPG, JPEG, PNG)',
  'Ganti Foto Bukti Transfer': 'Change Transfer Proof Photo',
  'Ganti Foto Bukti Transfer (JPG/JPEG/PNG)': 'Change Transfer Proof Photo (JPG/JPEG/PNG)',
  'Pilih Foto Bukti Transfer': 'Select Transfer Proof Photo',
  'Pilih Foto Bukti Transfer (JPG, JPEG, PNG)': 'Select Transfer Proof Photo (JPG, JPEG, PNG)',
  'Setelah mengirim bukti transfer, status pendaftaran otomatis menjadi':
    'After submitting payment proof, registration status automatically updates to',
  'Kirim Bukti Pembayaran': 'Submit Payment Proof',
  'Kirim Pembayaran': 'Submit Payment',
  'Kirim Bukti Bayar': 'Submit Payment Proof',
  'Ganti Bukti': 'Replace Proof',
  'Ganti Bukti Bayar': 'Change Payment Proof',
  'QRIS Instant': 'Instant QRIS',
  '1. Pilih Event Kontes & Biaya Pendaftaran': '1. Select Contest Event & Registration Fee',
  'Tarif Pendaftaran Event': 'Event Registration Fee',
  'Transfer Bank': 'Bank Transfer',
  'SCAN QRIS EVENT': 'SCAN EVENT QRIS',
  'Scan QRIS Resmi GeckoHub.Id Event': 'SCAN EVENT QRIS',
  'Nama Pengirim Rekening (Opsional)': 'Sender Account Name (Optional)',
  'Nama pengirim rekening (opsional)': 'Sender account name (optional)',
  'Menunggu Verifikasi': 'Pending Verification',
  'Sebelumnya': 'Previous',
  'Lanjut': 'Next',
  'Tiket Digital Resmi Event GeckoHub.Id': 'Official Event Digital Ticket',
  'E-Ticket Event': 'Event E-Ticket',
  'E-Ticket Resmi Event': 'Event E-Ticket',
  'E-Ticket Resmi Event GeckoHub.Id': 'Event E-Ticket',
  'Status Pembayaran Event': 'Event Payment Status',
  'Status Pembayaran Pendaftaran Event': 'Event Registration Payment Status',
  'Tiket Digital & QR Code resmi': 'Official Digital Ticket & QR Code',
  '. Tiket Digital & QR Code resmi diterbitkan setelah disetujui Panitia.':
    '. Official Digital Ticket & QR Code are issued after Committee approval.',
  '. Tiket Digital & QR Code resmi diterbitkan setelah disetujui Admin.':
    '. Official Digital Ticket & QR Code are issued after Committee approval.',
  'akan diterbitkan otomatis setelah pembayaran disetujui.':
    'will be issued automatically once payment is approved.',
  'Bukti pembayaran Anda telah disimpan dan sedang diperiksa oleh Panitia. E-Ticket akan diterbitkan otomatis setelah pembayaran disetujui.':
    'Your payment proof has been saved and is being reviewed by the Committee. Your E-Ticket will be issued automatically once payment is approved.',
  'Bukti pembayaran Anda telah disimpan dan sedang diperiksa oleh Panitia.':
    'Your payment proof has been saved and is being reviewed by the Committee.',
  'Bukti pembayaran Anda telah disimpan dan sedang diperiksa oleh Admin.':
    'Your payment proof has been saved and is being reviewed by the Committee.',
  'Pembayaran ditolak oleh Panitia. Silakan unggah ulang bukti transfer yang valid di bawah ini.':
    'Payment rejected by Committee. Please re-upload a valid transfer proof below.',
  'Pembayaran ditolak oleh Admin. Silakan unggah ulang bukti transfer yang valid di bawah ini.':
    'Payment rejected by Committee. Please re-upload a valid transfer proof below.',
  'Pendaftaran belum memiliki bukti pembayaran terverifikasi. Unggah bukti transfer di bawah ini untuk diproses Panitia.':
    'Registration does not have verified payment proof yet. Upload transfer proof below for Committee review.',
  'Pendaftaran belum memiliki bukti pembayaran terverifikasi. Unggah bukti transfer di bawah ini untuk diproses Admin.':
    'Registration does not have verified payment proof yet. Upload transfer proof below for Committee review.',
  'Unduh Tiket Digital (PNG)': 'Download Digital Ticket (PNG)',
  'Unduh E-Ticket (PNG)': 'Download E-Ticket (PNG)',
  'Alasan Penolakan:': 'Rejection Reason:',
  'Alasan Penolakan *': 'Rejection Reason *',
  'Peserta:': 'Participant:',
  'Kota / No. WA:': 'City / WhatsApp:',
  'Jadwal & Lokasi:': 'Schedule & Location:',
  'Bukti Transfer Terunggah': 'Payment Proof Uploaded',
  'Terdaftar sebagai peserta reguler.': 'Registered as regular participant.',
  'Check-In Berhasil Terverifikasi': 'Check-In Successfully Verified',
  'Batalkan Pendaftaran Event': 'Cancel Event Registration',
  'Pratinjau Bukti Pembayaran': 'Payment Proof Preview',
  'Laporkan Konten Bermasalah': 'Report Problematic Content',
  'Jelaskan alasan laporan (spam, penipuan, kata kasar, dll)...':
    'Explain the report reason (spam, fraud, abusive language, etc.)...',
  'Kirim Laporan': 'Submit Report',
  'Autentikasi Admin Forum': 'Forum Admin Authentication',
  'Masukkan PIN Admin untuk membuat Event Gecko, Pengumuman resmi, menyematkan postingan, atau menangani laporan pengguna.':
    'Enter Admin PIN to create Gecko Events, official Announcements, pin posts, or handle user reports.',
  'Masukkan PIN Admin': 'Enter Admin PIN',
  'Masuk Admin Forum': 'Forum Admin Sign In',

  // Barcode Scanner & Ticket Verification
  'Arahkan kamera ke QR Code E-Ticket atau unggah gambar/PNG tiket peserta.':
    'Point the camera at the E-Ticket QR Code or upload the participant ticket image/PNG.',
  'Arahkan kamera ke QR Code pada E-Ticket peserta.':
    'Point the camera at the QR Code on the participant E-Ticket.',
  'Mendukung file E-Ticket PNG maupun foto QR Code peserta':
    'Supports PNG E-Ticket files as well as photos of participant QR Codes',
  'Input Kode': 'Enter Code',
  'Buka Upload Gambar / PNG E-Ticket': 'Open Image / PNG E-Ticket Upload',
  'Pilih Gambar E-Ticket (PNG / JPG / Screenshot)': 'Select E-Ticket Image (PNG / JPG / Screenshot)',
  'Menghubungkan kamera...': 'Connecting camera...',
  'Memindai Barcode / QR Code...': 'Scanning Barcode / QR Code...',
  'Kode E-Ticket / No. Registrasi / Link Barcode': 'E-Ticket Code / Reg. No. / Barcode Link',
  'Verifikasi Barcode Sekarang': 'Verify Barcode Now',
  'Barcode GeckoHub.Id': 'GeckoHub.Id Barcode',
  'Sistem Barcode Resmi GeckoHub.Id': 'GeckoHub.Id Official Barcode System',
  'Hasil Scan & Verifikasi Barcode': 'Barcode Scan & Verification Result',
  'Memverifikasi keaslian barcode...': 'Verifying barcode authenticity...',
  'Barcode Tidak Valid / Tidak Ditemukan': 'Invalid / Barcode Not Found',
  'E-TICKET VALID · SUDAH CHECK-IN': 'VALID E-TICKET · CHECKED IN',
  'E-TICKET VALID': 'E-TICKET VALID',
  'E-TICKET RESMI VALID (LUNAS)': 'OFFICIAL E-TICKET VALID (PAID)',
  'E-TICKET BELUM LUNAS': 'E-TICKET UNPAID',
  'AKUN TERDAFTAR RESMI GECKOHUB.ID': 'OFFICIAL REGISTERED GECKOHUB.ID ACCOUNT',
  'AKUN BERSTATUS BLACKLIST': 'BLACKLISTED ACCOUNT',
  'No. Registrasi:': 'Reg. No.:',
  'Peserta / Farm:': 'Participant / Farm:',
  'Kota & WhatsApp:': 'City & WhatsApp:',
  'Verifikasi Akses Petugas Event': 'Event Officer Access Verification',
  'Panitia Event': 'Event Committee',
  'Konfirmasi': 'Confirm',
  'Akun ini belum mendaftar pada event resmi saat ini.': 'This account has not registered for current official events.',
  'Memproses Check-In...': 'Processing Check-In...',
  'Batalkan Status Check-In': 'Cancel Check-In Status',

  // Admin, Event Payment Verification, Committee & Monitoring
  'Panel Dashboard Utama': 'Main Dashboard Panel',
  'Portal Panitia Kontes': 'Contest Committee Portal',
  'Dashboard Panitia Kontes': 'Contest Committee Dashboard',
  'Dashboard Operasional Kontes Event': 'Event Contest Operations Dashboard',
  'Kontrol Keamanan, Blacklist & Manajemen Panitia Terintegrasi':
    'Integrated Security Control, Blacklist & Committee Management',
  'Daftar Pengguna & Blacklist': 'User Directory & Blacklist',
  'Manajemen Panitia': 'Committee Management',
  'Monitoring User': 'User Monitoring',
  'Admin Utama': 'Main Admin',
  'Panitia Kontes': 'Contest Committee',
  'Petugas Event Terdaftar': 'Registered Event Officer',
  'Ganti PIN Baru': 'Change PIN',
  'Ganti 8 Digit PIN Admin Baru': 'Change 8-Digit Admin PIN',
  'Kunci Panel': 'Lock Panel',
  'Kunci Panel Kembali': 'Lock Panel Again',
  'Atur 8 Digit PIN Admin Baru': 'Set New 8-Digit Admin PIN',
  'PIN Admin Baru (8 Digit) Berhasil Disimpan!': 'New 8-Digit Admin PIN Saved!',
  'PIN Baru (8 Digit Angka):': 'New PIN (8 Digits):',
  'Ulangi PIN Baru:': 'Repeat New PIN:',
  'Simpan PIN Baru': 'Save New PIN',
  'Total Pengguna': 'Total Users',
  'Breeder Aktif': 'Active Breeders',
  'Buyer / Bidder': 'Buyers / Bidders',
  'Akun Di-Blacklist': 'Blacklisted Accounts',
  'Cari nama, @username, farm, atau no telepon...': 'Search name, @username, farm, or phone number...',
  'Tidak ada akun pengguna yang cocok dengan kriteria pencarian.': 'No user accounts match your search criteria.',
  'Status Aktif': 'Active Status',
  'Alasan Sanksi Blacklist:': 'Blacklist Sanction Reason:',
  'Cabut Blacklist': 'Remove Blacklist',
  'Pulihkan akun dari daftar blacklist': 'Restore account from blacklist',
  'Tombol Blacklist': 'Blacklist Account',
  'Blacklist akun ini dari transaksi dan lelang': 'Blacklist this account from transactions and auctions',
  'Konfirmasi Blacklist Pengguna': 'Confirm User Blacklist',
  'Terapkan sanksi penangguhan akun': 'Apply account suspension sanction',
  'Alasan Blacklist (Wajib dicatat):': 'Blacklist Reason (Required):',
  'Alasan Blacklist (Wajib dicatat permanen):': 'Blacklist Reason (Recorded Permanently):',
  'Konfirmasi Cabut Blacklist': 'Confirm Remove Blacklist',
  'Alasan Pencabutan Blacklist (Wajib dicatat permanen):': 'Blacklist Removal Reason (Recorded Permanently):',
  'Alasan Pencabutan Blacklist': 'Blacklist Removal Reason',
  'RIWAYAT SANKSI & BANDING': 'SANCTION & APPEAL HISTORY',
  'Arsip Permanen & Banding': 'Permanent Archive & Appeals',
  'Arsip Permanen': 'Permanent Archive',
  'A. Riwayat Blacklist': 'A. Blacklist History',
  'B. Riwayat Pengajuan Banding': 'B. Appeal Submission History',
  'C. Catatan Keputusan Admin Utama': 'C. Main Admin Decision Records',
  'Read-Only Permanen · Tidak dapat diedit atau dihapus': 'Permanent Read-Only · Cannot be edited or deleted',
  'Pemberian Blacklist': 'Blacklist Issued',
  'Perpanjangan Pembatasan': 'Restriction Extended',
  'Persetujuan Banding': 'Appeal Approved',
  'Penolakan Banding': 'Appeal Rejected',
  'Pencabutan Blacklist': 'Blacklist Removed',
  'Perubahan Status Pembatasan': 'Restriction Status Changed',
  'Catatan Koreksi Admin': 'Admin Correction Note',
  'Perpanjang Pembatasan': 'Extend Restriction',
  'Ubah Status Pembatasan': 'Change Restriction Status',
  'Tambah Catatan Koreksi': 'Add Correction Note',
  'Tambah Catatan Koreksi Baru': 'Add New Correction Note',
  'Setujui Banding & Pulihkan Akun': 'Approve Appeal & Restore Account',
  'Tolak Banding': 'Reject Appeal',
  'Menunggu': 'Pending',
  'Disetujui': 'Approved',
  'Ajukan / Cek Banding Blacklist': 'Submit / Check Blacklist Appeal',
  'Ajukan Banding & Cek Riwayat': 'Submit Appeal & Check History',
  'Ajukan Banding': 'Submit Appeal',
  'Pengajuan Banding & Riwayat Status Akun': 'Appeal Submission & Account Status History',
  'Pengajuan Banding': 'Appeal Submission',
  'Bukti Pendukung': 'Supporting Evidence',
  'Lampiran Foto Bukti Pendukung (JPG/PNG)': 'Supporting Photo Evidence Attachment (JPG/PNG)',
  'Lampiran Bukti Pendukung (bukti transfer/no.resi/dsb)': 'Supporting Evidence Attachment (transfer proof/tracking no./etc.)',
  'A. Riwayat Pengajuan Banding': 'A. Appeal Submission History',
  'Alasan Blacklist :': 'Blacklist Reason:',
  'Contoh: Bid and Run lelang, melanggar ketentuan garansi DOA, atau indikasi penipuan transaksi.':
    'Example: Auction bid & run, DOA guarantee violation, or suspected fraud.',
  'Eksekusi Blacklist': 'Execute Blacklist',
  'Pengguna yang di-blacklist otomatis dicegah untuk menawar lelang, membeli, atau membuat listing baru.':
    'Blacklisted users are automatically blocked from bidding, buying, or creating new listings.',
  'Admin Utama memiliki kontrol penuh untuk mengelola akun panitia, menetapkan event kontes, dan memantau audit log.':
    'Main Admin has full control to manage committee accounts, assign contest events, and monitor audit logs.',
  'Data monitoring dihitung otomatis secara real-time dari transaksi sukses Lelang & Marketplace yang terverifikasi.':
    'Monitoring data is automatically calculated in real time from verified Auction & Marketplace completed transactions.',
  'Manajemen Panitia Kontes Reptil': 'Reptile Contest Committee Management',
  'Kelola akun panitia, tetapkan penugasan event kontes, dan pantau audit log aktivitas.':
    'Manage committee accounts, assign contest events, and monitor activity audit logs.',
  'Tambah Panitia': 'Add Committee',
  'Total Akun Panitia': 'Total Committee Accounts',
  'Panitia Aktif': 'Active Committee',
  'Belum Ada Akun Panitia Terdaftar': 'No Registered Committee Accounts Yet',
  'Klik tombol "Tambah Panitia" untuk membuat akun panitia dan menugaskannya ke event kontes tertentu.':
    'Click "Add Committee" to create a committee account and assign it to specific contest events.',
  'Event Ditugaskan:': 'Assigned Events:',
  'Belum ada event ditugaskan': 'No events assigned yet',
  'Edit & Tugas Event': 'Edit & Assign Events',
  'Nonaktifkan': 'Deactivate',
  'Aktifkan': 'Activate',
  'Aktif': 'Active',
  'Nonaktif': 'Inactive',
  'Event Kontes Tersedia': 'Available Contest Events',
  'Semua Aktivitas': 'All Activities',
  'Login Panitia': 'Committee Login',
  'Setujui Pembayaran': 'Approve Payment',
  'Check-In Peserta': 'Participant Check-In',
  'Batal Check-In': 'Cancel Check-In',
  'Batalkan Check-In': 'Cancel Check-In',
  'Check-In': 'Check-In',
  'Unduh Laporan CSV': 'Download CSV Report',
  'Buat Akun Panitia': 'Create Committee Account',
  'Edit Panitia': 'Edit Committee',
  'Aktif/Nonaktif Panitia': 'Toggle Committee Status',
  'Belum ada catatan audit log aktivitas yang cocok.': 'No matching activity audit log records.',
  'Edit Akun & Penugasan Panitia': 'Edit Committee Account & Assignments',
  'Tambah Akun Panitia Kontes': 'Add Contest Committee Account',
  'Belum ada event kontes di forum. Buat event terlebih dahulu melalui menu Forum.':
    'No contest events in the forum yet. Create an event first via the Forum menu.',
  'Cari nama panitia, username, jabatan, atau nomor WhatsApp...':
    'Search committee name, username, role, or WhatsApp number...',
  'Cari nama panitia, peserta, event, atau aktivitas audit log...':
    'Search committee name, participant, event, or audit log activity...',
  'Muat ulang data panitia': 'Reload committee data',
  'Hapus akun panitia': 'Delete committee account',
  'Laporan CSV': 'CSV Report',
  'Laporan PDF': 'PDF Report',
  'Muat Ulang': 'Reload',
  'Informasi Event Kontes': 'Contest Event Information',
  'Biaya Pendaftaran': 'Registration Fee',
  'Kuota Peserta': 'Participant Quota',
  'Perlu cek bukti': 'Needs proof check',
  'Lunas / Tiket Terbit': 'Paid / Ticket Issued',
  'Kehadiran Check-In': 'Check-In Attendance',
  'Peserta hadir': 'Participants checked in',
  'Laporan Pendaftaran': 'Registration Report',
  'Total nilai pendaftaran': 'Total registration value',
  'Tampilkan Semua Kelas': 'Show All Classes',
  'Memuat event yang ditugaskan...': 'Loading assigned events...',
  'Belum Ada Event Ditugaskan': 'No Events Assigned Yet',
  'Akun panitia Anda hanya dapat mengakses event kontes yang ditetapkan oleh Admin Utama.':
    'Your committee account can only access contest events assigned by the Main Admin.',
  'Belum ada event resmi yang terdaftar di forum komunitas.':
    'No official events registered in the community forum yet.',
  'Cari nama peserta, farm, no. registrasi, kode tiket, atau morph hewan...':
    'Search participant name, farm, reg. no., ticket code, or animal morph...',
  'Input Kode Tiket / No. Reg Check-In...': 'Enter Ticket Code / Reg. No. for Check-In...',
  'Tidak ada peserta yang cocok dengan filter saat ini.': 'No participants match the current filter.',
  'Registrasi & E-Ticket': 'Registration & E-Ticket',
  'E-Ticket & No. Registrasi terbit otomatis setelah pembayaran disetujui (Lunas).':
    'E-Ticket & Reg. No. are issued automatically after payment is approved (Paid).',
  'Metode & Bukti Pembayaran': 'Payment Method & Proof',
  'Zoom Foto': 'Zoom Photo',
  'Belum ada bukti': 'No proof yet',
  'Tolak Pembayaran': 'Reject Payment',
  'Detail Tiket': 'Ticket Details',
  'Detail E-Ticket': 'E-Ticket Details',
  'Konfirmasi Check-In': 'Confirm Check-In',
  'Konfirmasi Check-In Peserta Sekarang': 'Confirm Participant Check-In Now',
  'Konfirmasi Tolak': 'Confirm Reject',
  'Tolak Pembayaran Event': 'Reject Event Payment',
  'Setujui & Terbitkan Tiket': 'Approve & Issue Ticket',
  'Setujui Pembayaran & Terbitkan Tiket': 'Approve Payment & Issue Ticket',
  'Contoh: Nominal transfer kurang, foto bukti buram, atau dana belum masuk...':
    'Example: Insufficient transfer amount, blurry proof photo, or funds not yet received...',
  'Verifikasi Pembayaran Event': 'Verify Event Payment',
  'Periksa bukti transfer pendaftaran event resmi, setujui untuk menerbitkan tiket & QR Code, atau tolak disertai alasan.':
    'Inspect official event payment proofs, approve to issue digital tickets & QR codes, or reject with a reason.',
  'Total Pendaftaran': 'Total Registrations',
  'Lunas / Terbit Tiket': 'Paid / Ticket Issued',
  'Total Dana Lunas': 'Total Paid Funds',
  'Belum ada data pendaftaran & pembayaran event pada filter ini.':
    'No event registration or payment data in this filter.',
  'Identitas Peserta': 'Participant Identity',
  'Metode & Bukti Transfer': 'Transfer Method & Proof',
  'Klik untuk membuka foto bukti transfer': 'Click to view transfer proof photo',
  'Verifikasi / Check-In Barcode': 'Barcode Verification / Check-In',
  'Cari nama peserta, farm, event, nomor registrasi, atau morph gecko...':
    'Search participant name, farm, event, registration number, or gecko morph...',
  'Ketua Panitia': 'Committee Chair',
  'Ketua Pelaksana': 'Executive Chair',
  'Verifikator Pembayaran': 'Payment Verifier',
  'Petugas Check-In': 'Check-In Officer',
  'Rekap Peserta': 'Participant Recap',
  'Rekap Nilai': 'Score Recap',
  'Crew CI & CO': 'CI & CO Crew',
  'Sudah Check-In': 'Checked In',
  'Belum Check-In': 'Not Checked In',
  'Lunas': 'Paid',
  'Ditolak': 'Rejected',
  'Belum pernah': 'Never',
  'Monitoring Transaksi Selesai User': 'User Completed Transaction Monitoring',
  'Monitoring Transaksi Sukses User': 'User Completed Transaction Monitoring',
  'Data dihitung langsung dari transaksi Lelang & Marketplace dengan status akhir selesai (terdeduplikasi per ID pesanan).':
    'Data is calculated directly from completed Auction & Marketplace transactions (deduplicated per order ID).',
  'Tabel Monitoring User': 'User Monitoring Table',
  'Kontrol Status Transaksi': 'Transaction Status Control',
  'TOTAL TRANSAKSI SELESAI': 'TOTAL COMPLETED DEALS',
  'SUKSES DARI LELANG': 'COMPLETED AUCTIONS',
  'SUKSES DARI MARKETPLACE': 'COMPLETED MARKETPLACE',
  'AKUN USER SUKSES': 'SUCCESSFUL USER ACCOUNTS',
  'Seluruh jalur transaksi': 'All transaction channels',
  'Lelang Live terverifikasi': 'Verified Live Auctions',
  'Pembelian langsung': 'Direct purchases',
  'Pernah transaksi selesai': 'Has completed deals',
  'Pernah transaksi sukses': 'Has completed deals',
  'Periode:': 'Period:',
  '7 Hari': '7 Days',
  'Dari Tanggal:': 'From Date:',
  'Sampai Tanggal:': 'To Date:',
  'Daftar Monitoring Akun User': 'User Account Monitoring List',
  '↑↓ Diurutkan dari Total Transaksi Selesai Terbanyak': '↑↓ Sorted by Most Completed Deals',
  'Diurutkan dari Total Transaksi Selesai Terbanyak': 'Sorted by Most Completed Deals',
  'Diurutkan dari Total Transaksi Sukses Terbanyak': 'Sorted by Most Completed Deals',
  'NOMOR': 'NO.',
  'NAMA TOKO': 'STORE NAME',
  'KODE LOGIN': 'LOGIN CODE',
  'TRANSAKSI SELESAI LELANG': 'COMPLETED AUCTION DEALS',
  'TRANSAKSI SELESAI MARKETPLACE': 'COMPLETED MARKETPLACE DEALS',
  'TRANSAKSI SUKSES LELANG': 'COMPLETED AUCTION DEALS',
  'TRANSAKSI SUKSES MARKETPLACE': 'COMPLETED MARKETPLACE DEALS',
  'TOTAL TRANSAKSI SUKSES': 'TOTAL COMPLETED DEALS',
  'Dibatalkan': 'Cancelled',
  'Kadaluarsa': 'Expired',
  'Refund / Dana Dikembalikan': 'Refunded',
  'Penjual:': 'Seller:',
  'Pembeli:': 'Buyer:',
  'Sebagai Penjual:': 'As Seller:',
  'Sebagai Pembeli:': 'As Buyer:',
  'Total Sukses:': 'Total Completed:',
  'Tidak ada transaksi tercatat pada filter ini.': 'No transactions recorded in this filter.',
  'Belum ada riwayat transaksi pada periode ini.': 'No transaction history in this period.',
  'Muat ulang data monitoring': 'Reload monitoring data',
  'Reset': 'Reset',
  'Memuat data monitoring...': 'Loading monitoring data...',
  'Tidak ada akun user yang cocok.': 'No matching user accounts.',
  'Nama Lengkap *': 'Full Name *',
  'Username Login *': 'Login Username *',
  'Jabatan / Peran *': 'Role / Position *',
  'No. WhatsApp *': 'WhatsApp Number *',
  'Password Login * (min. 6)': 'Login Password * (min. 6)',
  'Password Baru (Opsional)': 'New Password (Optional)',
  'Kosongkan jika tidak diganti': 'Leave blank if unchanged',
  'Minimal 6 karakter': 'Minimum 6 characters',
  'Password *': 'Password *',
  'Password Panitia *': 'Password *',
  'Masukkan password...': 'Enter password...',
  'Contoh: panitia_bandung': 'Example: committee_bandung',
  'Cari nama toko...': 'Search store name...',
  'Cari nama user...': 'Search user name...',
  'Alamat Lengkap *': 'Full Address *',
  'Belum ada jastiper kontes aktif untuk event ini.': 'No active contest jastiper for this event yet.',
  'Lihat Detail Transaksi': 'View Transaction Details',
  'Unit Gecko': 'Gecko Units',
  'Hari Ini': 'Today',
  'Semua Tanggal': 'All Dates',
  'Rentang Tanggal': 'Date Range',
  'Ubah status Check-In': 'Toggle Check-In status',
  'Check-In hanya aktif setelah pembayaran berstatus Lunas': 'Check-In is only enabled after payment status is Paid',

  // Jastip Kontes
  'Buat Akun': 'Create Account',
  'Buat atau Kelola Akun': 'Create or Manage Account',
  'Daftar Jastiper Kontes': 'Register Contest Jastiper',
  'Pendaftaran Jastiper Kontes': 'Contest Jastiper Registration',
  'Pengajuan Anda akan diverifikasi oleh Admin Utama sebelum login portal jastiper kontes':
    'Your application will be verified by the Main Admin before logging in to the contest jastiper portal',
  'Username Login*': 'Login Username*',
  'Tarif Jasa Titip / Hewan (Rp)': 'Jastip Fee / Animal (Rp)',
  'Ajukan Pendaftaran Penyedia Jastip Kontes': 'Apply as Contest Jastip Provider',
  'Jastip Kontes': 'Contest Jastip',
  'Manajemen Jastip Kontes Hewan': 'Animal Contest Jastip Management',
  'Jastiper Kontes': 'Contest Jastiper',
  'Event & Tarif Kelas': 'Events & Class Fees',
  'Semua Pesanan': 'All Orders',
  'Komplain & Pembatalan': 'Complaints & Cancellations',
  'Jastip Kontes Hewan': 'Animal Contest Jastip',
  'Jasa Titip Kontes Hewan': 'Animal Contest Jastip Service',
  'Layanan Jasa Titip Pendaftaran & Pengantaran Reptil Kontes Terverifikasi':
    'Verified Contest Reptile Registration & Handling Courier Service',
  'Layanan Pendaftaran & Pengantaran Kontes Terverifikasi':
    'Verified Contest Registration & Handling Service',
  'Riwayat Pesanan Saya': 'My Order History',
  'Biaya Pendaftaran Kontes': 'Contest Registration Fee',
  'Peserta Kontes': 'Contest Participant',
  'Portal Jastiper Kontes': 'Contest Jastiper Portal',
  'Pesan Jastip Kontes': 'Book Contest Jastip',
  '2. Pilih Jastiper Kontes Hewan': '2. Select Animal Contest Jastiper',
  'Menunggu Konfirmasi': 'Awaiting Confirmation',
  'Menunggu Konfirmasi Penyedia': 'Awaiting Confirmation',
  'Pesanan Diterima': 'Order Accepted',
  'Menunggu Pembayaran': 'Awaiting Payment',
  'Pembayaran Terverifikasi': 'Payment Verified',
  'Pendaftaran Diproses': 'Registration In Progress',
  'Berhasil Terdaftar': 'Successfully Registered',
  'Selesai': 'Completed',
  'Nomor WhatsApp*': 'WhatsApp Number*',
  'Event yang dilayani': 'Served Events',
  'WhatsApp Penyedia': 'WhatsApp Provider',
  'WhatsApp Jastiper': 'WhatsApp Jastiper',
  'Whatsapp': 'WhatsApp',
  'Batalkan Pesanan': 'Cancel Order',
  'Komplain': 'Complaint',
  'Terima Pesanan': 'Accept Order',
  'Tolak Pesanan': 'Reject Order',
  'Verifikasi Pembayaran': 'Verify Payment',
  'Proses Pendaftaran': 'Process Registration',
  'Upload Bukti Registrasi': 'Upload Registration Proof',
  'Bukti Pendaftaran Event': 'Event Registration Proof',
  'Unggah Bukti Pendaftaran': 'Upload Registration Proof',
  'Upload Foto Bukti': 'Upload Proof Photo',
  'Lihat Bukti': 'View Proof',
  'Lihat Bukti Registrasi': 'View Registration Proof',
  'Lihat Bukti Bayar': 'View Payment Proof',
  'Unduh Bukti': 'Download Proof',
  'Pendapatan Jasa Titip Anda': 'Your Jastip Income',
  'Pendapatan Jastip Anda': 'Your Jastip Income',
  'Jastiper:': 'Jastiper:',
  'Jasa Titip:': 'Jastip Fee:',
  'Biaya Jastip Anda:': 'Your Jastip Fee:',
  'Nama Jastip *': 'Jastip Name *',
  'Biaya Jasa Titip / Hewan (Rp)': 'Jastip Fee / Animal (Rp)',
  'Halaman ini Anda dapat mengatur tarif jastip, kuota event, alamat, dan rekening layanan Anda':
    'On this page you can configure your jastip rate, event quota, address, and service bank account',
  'Info Rekening Pembayaran Jastip': 'Jastip Payment Account Info',
  'Rekening Jastiper:': 'Jastiper Bank Account:',
  'Dana Pendaftaran Kontes (Diteruskan)': 'Contest Registration Funds (Passthrough)',
  'Manajemen Jastip Kontes Reptil (Admin Utama)': 'Reptile Contest Jastip Management (Main Admin)',
  'Tambah Penyedia Jastip': 'Add Jastip Provider',
  'Laporan Keuangan': 'Financial Report',
  'Total Hewan Dititipkan': 'Total Animals Entrusted',
  'Pesanan Masuk': 'Incoming Orders',
  '3. Data Peserta & Hewan yang Dititipkan': '3. Participant & Entrusted Animal Data',
  'Kode': 'Code',

  // Check-Out, Konfirmasi Kedua, Hak Akses & Koreksi Admin
  'E-TICKET VALID · SUDAH CHECK-OUT': 'VALID E-TICKET · CHECKED OUT',
  'SUDAH CHECK-OUT': 'CHECKED OUT',
  'Sudah Check-Out': 'Checked Out',
  'Proses Check-Out Kepulangan Peserta': 'Process Participant Departure Check-Out',
  'Proses Check-Out (Periksa Tiket & Konfirmasi)': 'Process Check-Out (Review Ticket & Confirm)',
  'Proses Check-Out': 'Process Check-Out',
  'Check-Out': 'Check-Out',
  'Check-Out Peserta': 'Participant Check-Out',
  'Konfirmasi Kedua Check-Out Kepulangan': 'Second Confirmation for Departure Check-Out',
  'Ya, Konfirmasi SUDAH CHECK-OUT': 'Yes, Confirm CHECKED OUT',
  'Tidak Ada Izin Check-Out': 'No Check-Out Permission',
  'Tidak Ada Izin Check-In': 'No Check-In Permission',
  'Koreksi (Admin)': 'Correction (Admin)',
  'Koreksi Data Kehadiran (Khusus Admin Utama)': 'Attendance Data Correction (Main Admin Only)',
  'Ubah Status Kehadiran Menjadi *': 'Change Attendance Status To *',
  'Alasan Koreksi Data *': 'Data Correction Reason *',
  'Simpan Koreksi': 'Save Correction',
  'Koreksi Admin': 'Admin Correction',
  'Riwayat Pembatalan Lama': 'Legacy Cancellation History',
  'Hak Akses Kehadiran Peserta:': 'Participant Attendance Permissions:',
  'Izin Check-In Peserta': 'Participant Check-In Permission',
  'Izin Check-Out Kepulangan Peserta': 'Participant Check-Out Permission',
  'Input Kode Tiket / No. Reg...': 'Enter Ticket Code / Reg No...',
  'Cari ID petugas, nama panitia, peserta, no. reg, atau aktivitas audit log...':
    'Search officer ID, committee name, participant, reg no, or audit log activity...',

  // Label Form Hewan & Kartu Tentang Kami
  'Nama Hewan *': 'Animal Name *',
  'Foto Hewan (Opsional)': 'Animal Photo (Optional)',
  'Pengiriman Khusus Hewan': 'Specialized Animal Shipping',
  'Menghadirkan layanan pengiriman hewan yang lebih mudah, dan mengutamakan kesejahteraan hewan.':
    'Delivering an easier animal shipping service that prioritizes animal welfare.',
  'Menghadirkan layanan pengiriman hewan yang lebih mudah, terorganisir, dan mengutamakan kesejahteraan hewan.':
    'Delivering an easier, well-organized animal shipping service that prioritizes animal welfare.',
  'Menghadirkan layanan Jastip Kontes yang lebih praktis, transparan, dan terorganisir untuk mendukung komunitas serta penyelenggaraan kontes hewan.':
    'Delivering a more practical, transparent, and organized Contest Jastip service to support the community and animal contest events.',
  'Platform jual beli online khusus gecko dengan menghubungkan penjual dan pembeli dalam satu tempat untuk transaksi yang praktis, transparan, dan terpercaya.':
    'An online marketplace dedicated to geckos connecting sellers and buyers in one place for practical, transparent, and trusted transactions.',
  'Platform jual beli online khusus gecko dengan menghubungkan breeder, seller, dan pembeli dalam satu tempat untuk transaksi yang praktis, transparan, dan terpercaya.':
    'An online marketplace dedicated to geckos connecting breeders, sellers, and buyers in one place for practical, transparent, and trusted transactions.',
  'Lelang online khusus komunitas gecko untuk menawarkan dan mendapatkan berbagai jenis gecko melalui sistem penawaran harga secara kompetitif.':
    'An online auction tailored for the gecko community to offer and win various geckos through a competitive bidding system.',
  'Forum Komunitas': 'Community Forum',
  'Ruang diskusi dan berbagi informasi seputar gecko, reptil, tips perawatan, serta event dan kontes.':
    'A discussion space to share information about geckos, reptiles, care tips, as well as events and contests.',
  'Sewa Iklan': 'Ad Rental',
  'Layanan promosi berbayar untuk memperkenalkan farm, produk feeding, dan perlengkapan reptil agar lebih dikenal oleh komunitas di seluruh dunia.':
    'Paid promotional service to introduce your farm, feeding products, and reptile supplies to the global community.',
  'Tingkatkan jangkauan reputasi farm Anda ke penghobi dan breeder gecko di seluruh dunia.':
    'Expand your farm reputation reach to gecko hobbyists and breeders around the world.',
  'Lelang dan Rekber': 'Auction and Escrow',
  'Lelang online khusus komunitas gecko untuk menawarkan dan mendapatkan berbagai jenis gecko melalui sistem penawaran harga secara kompetitif serta pembayaran dengan rekening bersama (rekber) dari Admin GeckoHub.Id lebih aman dan pencairan dana 1x24 jam.':
    'An online auction for the gecko community to offer and win various geckos through a competitive bidding system, with safer escrow (rekber) payments by GeckoHub.Id Admin and 24-hour fund disbursement.',
  'Register Kontes': 'Contest Registration',
  'Layanan pendaftaran kontes hewan secara online yang memudahkan peserta mendaftarkan hewan dan mengikuti berbagai event kontes.':
    'An online animal contest registration service that makes it easy for participants to register animals and join various contest events.',
  'Penjurian Online': 'Online Judging',
  'Sistem penilaian kontes secara online oleh juri berdasarkan kriteria penilaian berbobot, dilengkapi validasi hasil oleh panitia serta pengesahan pemenang dan penerbitan E-Sertifikat oleh admin GeckoHub.Id.':
    'An online contest scoring system by judges based on weighted judging criteria, equipped with committee result validation as well as winner ratification and E-Certificate issuance by GeckoHub.Id admin.',
  'Layanan pencatatan dan penerbitan sertifikat silsilah (pedigree) data gecko oleh breeder, mencakup riwayat indukan Sire, Dam, hingga generasi sebelumnya beserta bukti pairing, kode unik dan QR Code verifikasi keaslian data, serta dapat diunduh langsung.':
    'A service for recording and issuing gecko pedigree data certificates by breeders, covering Sire, Dam, and previous generations along with pairing proof, a unique code and QR Code for data authenticity verification, and direct download.',
  'Fitur siaran Live Video secara real-time bagi breeder untuk menampilkan etalase gecko, berinteraksi melalui komentar langsung, mengundang hingga 3 Guest, memutar musik dari Playlist Pribadi, mengatur Jadwal Live Video (WIB) dengan pengingat otomatis, serta memutar ulang tayangan tersimpan di Riwayat Live Video.':
    'A real-time Live Video streaming feature for breeders to showcase gecko listings, interact via live comments, invite up to 3 Guests, play music from a Personal Playlist, set Live Video Schedules (WIB) with automatic reminders, and replay saved broadcasts in Live Video History.',
  'Metode Pembayaran': 'Payment Method',
  'Data yang dikumpulkan (seperti nama pemilik farm, kontak WhatsApp, dan alamat tujuan) semata-mata digunakan untuk memproses transaksi lelang, pengiriman hewan, serta pencairan dana Rekber.':
    'Collected data (such as farm owner name, WhatsApp contact, and destination address) is solely used to process auction transactions, animal delivery, and Escrow fund disbursement.',
  '4. Perlindungan Data Peserta Kontes': '4. Contest Participant Data Protection',
  'Seluruh aktivitas petugas tercatat dalam audit log yang dapat dipantau Admin Utama. Data peserta dilindungi dan dikelola sesuai ketentuan perlindungan data pribadi yang berlaku.':
    'All officer activities are recorded in an audit log monitored by the Main Admin. Participant data is protected and managed in accordance with applicable personal data protection regulations.',
  'Hewan yang DIPERBOLEHKAN, yaitu :': 'ALLOWED Animals, namely:',
  'Hanya hewan peliharaan hasil penangkaran legal (': 'Only legally captive-bred pet animals (',
  'Hewan yang dilindungi oleh hukum Indonesia (Biawak Komodo, Soa Payung, dsb).':
    'Animals protected under Indonesian law (Komodo Dragon, Frilled Lizard, etc.).',
  'Hewan hasil tangkapan alam liar ilegal (': 'Illegal wild-caught animals (',
  'Hewan yang masuk dalam CITES Appendix I.': 'Animals listed under CITES Appendix I.',
  'Kode E-Ticket / No. Registrasi': 'E-Ticket Code / Reg. No.',
  'Verifikasi Sekarang': 'Verify Now',
  'Aktifkan Kamera': 'Enable Camera',
  'Buka Kamera HP': 'Open Phone Camera',
  'Buka Upload Foto / PNG': 'Open Photo / PNG Upload',
  'Kamera langsung tidak tersedia pada browser ini. Gunakan tombol "Buka Kamera HP" atau tab "Upload Foto".':
    'Live camera is unavailable in this browser. Use "Open Phone Camera" or the "Upload Photo" tab.',
  'Izin kamera belum diaktifkan di browser. Klik "Aktifkan Kamera" lalu izinkan akses kamera, atau gunakan "Buka Kamera HP" / tab "Upload Foto".':
    'Camera permission is not enabled in the browser. Click "Enable Camera" and allow access, or use "Open Phone Camera" / "Upload Photo" tab.',
  'Kamera tidak ditemukan atau sedang digunakan aplikasi lain. Silakan coba lagi atau gunakan "Buka Kamera HP" / tab "Upload Foto".':
    'Camera not found or in use by another app. Please try again or use "Open Phone Camera" / "Upload Photo" tab.',
  'Username atau password salah !': 'Incorrect username or password!',
  'Belum ada pengumuman': 'No announcements yet',
  'Pengumuman dipublikasikan oleh Admin GeckoHub.Id': 'Announcements are published by GeckoHub.Id Admin.',
  'Pengumuman dipublikasikan oleh Admin': 'Announcements are published by Admin.',
  'Akun Anda berstatus BLACKLIST': 'Your account is BLACKLISTED',
  'Check-Out Sekarang': 'Check-Out Now',
  'Konfirmasi Kedua Check-Out': 'Second Check-Out Confirmation',
  'Nama Jastiper *': 'Jastiper Name *',
  'Contoh: Nama rekening (nama bank)': 'Example: Account name (bank name)',
  'Nomer Rekening a.n. Nama Rekening (nama bank)': 'Account Number a.n. Account Name (bank name)',
  'Bio singkat layanan Anda': 'Brief bio of your service',
  'Gagal terhubung ke portal panitia kontes.': 'Failed to connect to the contest committee portal.',
  'Gagal terhubung ke portal jastiper kontes.': 'Failed to connect to the contest jastiper portal.',
  '12 Jam': '12 Hours',
  'Pratinjau Laporan PDF': 'PDF Report Preview',
  'Download PDF': 'Download PDF',
  'Print': 'Print',
  'GeckoHub.Id · Dokumen Laporan Resmi': 'GeckoHub.Id · Official Report Document',
  'Dicetak pada:': 'Printed at:',
  'Tidak ada data untuk ditampilkan.': 'No data to display.',
  'Help Center': 'Help Center',
  'FAQ': 'FAQ',
  '⛔ Akun Anda berstatus BLACKLIST. Tidak dapat mempublikasikan lelang dan marketplace.':
    '⛔ Your account is BLACKLISTED. You cannot publish auctions or marketplace listings.',
  '1. Bagaimana cara kerja Marketplace & Lelang Live di GeckoHub.Id?':
    '1. How do Marketplace & Live Auction work on GeckoHub.Id?',
  'Pengguna dapat membeli gecko langsung dengan harga pasti di Marketplace atau mengikuti penawaran harga real-time di Lelang Live. Lelang dilengkapi fitur kelipatan bid, Buy It Now (BIN), dan sistem anti-sniper agar proses penawaran berjalan adil.':
    'Users can buy geckos directly at a fixed price in the Marketplace or join real-time bidding in Live Auction. Auctions feature bid increments, Buy It Now (BIN), and an anti-sniper system to ensure fair bidding.',
  '2. Bagaimana sistem pembayaran Rekber & pencairan dana?':
    '2. How do the Escrow (Rekber) payment and fund disbursement systems work?',
  'Seluruh transaksi Marketplace dan Lelang Live menggunakan Rekening Bersama (Rekber) Admin GeckoHub.Id (QRIS & Transfer Bank). Dana pembeli ditahan dengan aman dan dicairkan ke penjual dalam 1x24 jam setelah hewan diterima sesuai pesanan.':
    'All Marketplace and Live Auction transactions use GeckoHub.Id Admin Escrow (QRIS & Bank Transfer). Buyer funds are held securely and disbursed to the seller within 24 hours after the animal is received as ordered.',
  'Transaksi Marketplace langsung bayar ke seller nya, dan Lelang Live menggunakan Rekening Bersama (Rekber) Admin GeckoHub.Id (QRIS/ Transfer Bank). Dana pembeli lelang ditahan dengan aman dan dicairkan ke penjual dalam 1x24 jam setelah hewan diterima sesuai pesanan.':
    'Marketplace transactions are paid directly to the seller, while Live Auctions use GeckoHub.Id Admin Escrow (QRIS / Bank Transfer). Auction buyer funds are held securely and disbursed to the seller within 24 hours after the animal is received as ordered.',
  '4. Penggunaan Data untuk Keamanan dan Blacklist Akun': '4. Data Usage for Security and Account Blacklisting',
  'Admin GeckoHub.id berhak melakukan pemantauan aktivitas akun untuk menjaga keamanan dan ketertiban platform.':
    'Admin GeckoHub.id reserves the right to monitor account activities to maintain platform security and order.',
  'GeckoHub.id berhak melakukan pemantauan aktivitas akun untuk menjaga keamanan dan ketertiban platform.':
    'GeckoHub.Id reserves the right to monitor account activities to maintain platform security and order.',
  'Pemantauan dapat mencakup:': 'Monitoring may include:',
  'Aktivitas transaksi mencurigakan.': 'Suspicious transaction activities.',
  'Manipulasi penawaran lelang.': 'Auction bid manipulation.',
  'Praktik Bid and Run.': 'Bid and Run practices.',
  'Penipuan terhadap pengguna lain.': 'Fraud against other users.',
  'Penyalahgunaan fitur Marketplace.': 'Misuse of Marketplace features.',
  'Pelanggaran ketentuan platform.': 'Violations of platform terms.',
  'Admin GeckoHub.Id dapat melakukan pemeriksaan dan memberikan tindakan sesuai tingkat pelanggaran.':
    'Admin GeckoHub.Id may conduct investigations and take actions commensurate with the severity of the violation.',
  'GeckoHub.Id dapat melakukan pemeriksaan dan memberikan tindakan sesuai tingkat pelanggaran.':
    'GeckoHub.Id may conduct investigations and take actions commensurate with the severity of the violation.',
  'Tindakan dapat berupa:': 'Actions may include:',
  'Peringatan akun.': 'Account warning.',
  'Pembatasan fitur tertentu.': 'Restriction of specific features.',
  'Blacklist akun.': 'Account blacklisting.',
  'Perpanjangan pembatasan.': 'Extension of restrictions.',
  'Penonaktifan akun.': 'Account deactivation.',
  '5. Penggunaan Data untuk Forum, Komunitas dan Iklan': '5. Data Usage for Forum, Community, and Ads',
  'Informasi yang dibagikan pengguna melalui Forum Komunitas dapat terlihat oleh pengguna lain sesuai pengaturan dan fungsi forum, serta menyediakan fasilitas promosi dan penyewaan slot iklan bagi pengguna.':
    'Information shared by users via the Community Forum may be visible to other users in accordance with forum settings and functions, and provides promotional facilities and ad slot rentals for users.',
  'Pengguna bertanggung jawab atas informasi yang dipublikasikan secara terbuka, termasuk : foto, video, dan komentar':
    'Users are responsible for publicly published information, including: photos, videos, and comments.',
  'Pengguna disarankan untuk tidak membagikan nomor identitas, informasi rekening, alamat pribadi, kata sandi, atau informasi rahasia lainnya di forum publik.':
    'Users are advised not to share ID numbers, bank account information, personal addresses, passwords, or other confidential details in public forums.',
  '3. Apa saja syarat Garansi D.O.A 100% dan Pengiriman Khusus Hewan?':
    '3. What are the terms for 100% D.O.A Guarantee & Specialized Animal Shipping?',
  'Setiap pengiriman menggunakan layanan khusus hewan yang mengutamakan keselamatan satwa. Jika hewan tiba dalam kondisi mati (Dead on Arrival), pembeli berhak atas penggantian atau pengembalian dana 100% dengan melampirkan video unboxing utuh tanpa jeda dan tanpa edit.':
    'Every shipment uses specialized animal delivery prioritizing animal welfare. If an animal arrives Dead on Arrival, the buyer is entitled to a 100% replacement or refund by providing an unedited, continuous unboxing video.',
  '4. Untuk apa fitur Kalkulator Morph Gecko & Forum Komunitas?':
    '4. What are the Gecko Morph Calculator & Community Forum features for?',
  'Kalkulator Morph Gecko membantu breeder memprediksi persentase genetik dan morph anakan dari indukan Sire & Dam sebelum breeding. Forum Komunitas menjadi ruang diskusi antar penghobi, berbagi tips perawatan, serta melihat pengumuman resmi dan jadwal event kontes dari Admin GeckoHub.Id.':
    'The Gecko Morph Calculator helps breeders predict genetic odds and offspring morphs from Sire & Dam before breeding. The Community Forum is a discussion space for hobbyists to share care tips and view official announcements and contest schedules from GeckoHub.Id Admin.',
  '5. Bagaimana cara ikut Register Kontes & memakai layanan Jastip Kontes?':
    '5. How do I join Contest Registration & use Contest Jastip services?',
  'Peserta dapat mendaftarkan hewan langsung melalui menu event kontes di Forum Komunitas hingga terbit E-Ticket dan Barcode QR untuk proses Check-In dan Check-Out di lokasi acara. Jika berhalangan hadir langsung, peserta dapat menggunakan layanan Jastip Kontes untuk menitipkan pendaftaran dan pengantaran hewan melalui Jastiper Kontes resmi yang telah diverifikasi Admin Utama.':
    'Participants can register animals directly via the contest event menu in the Community Forum to receive an E-Ticket and QR Barcode for event Check-In and Check-Out. If unable to attend in person, participants can use Contest Jastip to entrust registration and delivery through an official Main Admin-verified Contest Jastiper.',
  '6. Bagaimana cara mendaftar akun Breeder atau memesan Sewa Iklan?':
    '6. How do I register a Breeder account or order Ad Rental?',
  'Pengguna dapat mendaftar sebagai Breeder secara gratis melalui tombol Masuk / Buat Akun untuk mulai berjualan atau melelang gecko dengan kode masuk akun unik. Untuk mempromosikan farm, pakan, maupun perlengkapan reptil pada banner beranda, pengguna dapat menghubungi Admin melalui menu Sewa Iklan.':
    'Users can register as a Breeder for free via the Sign In / Create Account button to start selling or auctioning geckos with a unique account login code. To promote your farm, feeder products, or reptile supplies on homepage banners, contact Admin via the Ad Rental menu.',

  // Community Chat & Updated Event Labels
  'Chat Komunitas': 'Community Chat',
  'Grup Komunitas': 'Community Group',
  'Terverifikasi': 'Verified',
  'Kembali ke Event': 'Back to Events',
  'Kembali ke Chat Komunitas': 'Back to Community Chat',
  'Terhubung Real-Time': 'Connected Real-Time',
  'Menghubungkan...': 'Connecting...',
  'Kemarin': 'Yesterday',
  'Edit Jadwal': 'Edit Schedule',
  'Tambah Jadwal': 'Add Schedule',
  'Simpan Jadwal': 'Save Schedule',
  'Cari nama kontes atau lokasi event...': 'Search contest name or event location...',
  'Memuat event GeckoHub Community...': 'Loading GeckoHub Community events...',
  'Belum ada event yang dipublikasikan': 'No events published yet',
  'Event resmi akan ditambahkan oleh Admin Utama.': 'Official events will be added by Main Admin.',
  'Memuat percakapan grup komunitas...': 'Loading community group chat...',
  'Belum ada percakapan di grup': 'No conversations in the group yet',
  'Kirim pesan teks, emoji, foto, atau video di bawah untuk memulai obrolan bersama Admin dan anggota GeckoHub.Id':
    'Send text, emoji, photo, or video messages below to start chatting with Admin and GeckoHub.Id members.',
  'Ketik pesan': 'Type a message',
  'Pilih Emoji': 'Choose Emoji',
  'Kirim Foto atau Video': 'Send Photo or Video',
  'Kirim pesan': 'Send message',
  'Foto siap dikirim': 'Photo ready to send',
  'Video siap dikirim': 'Video ready to send',
  'Ke pesan terbaru': 'Scroll to latest messages',
  'Opsi pesan': 'Message options',
  'Balas Pesan': 'Reply',
  'Hapus Pesan': 'Delete Message',
  'Beri Peringatan': 'Issue Warning',
  'Batasi Anggota': 'Restrict Member',
  'Cabut Pembatasan': 'Remove Restriction',
  'Laporkan Pesan': 'Report Message',
  'Akun Dibatasi Admin:': 'Account Restricted by Admin:',
  'Anda tidak dapat mengirim pesan di grup komunitas untuk sementara waktu.':
    'You are temporarily unable to send messages in the community group.',
  'Masukkan PIN Admin untuk mengirim pesan sebagai Admin, mengelola Event, dan moderasi anggota.':
    'Enter Admin PIN to send messages as Admin, manage Events, and moderate members.',
  'Masuk Admin': 'Admin Login',
  'Masuk sebagai Admin Utama': 'Sign in as Main Admin',
  'Kirim Peringatan': 'Send Warning',
  'Konfirmasi Pembatasan': 'Confirm Restriction',
  'Alasan Peringatan *': 'Warning Reason *',
  'Alasan Pembatasan *': 'Restriction Reason *',
  'Laporkan Pesan ke Admin': 'Report Message to Admin',
  'Pilih alasan atau tulis laporan Anda...': 'Select a reason or write your report...',
  'Stiker': 'Stickers',
  'Stiker Kartun': 'Cartoon Stickers',
  'Cari stiker...': 'Search stickers...',
  'Stiker GeckoHub.Id': 'GeckoHub.Id Stickers',

  // Live Video Recording & History
  'Siaran Aktif': 'Active Streams',
  'Riwayat Live Video': 'Live Video History',
  'Simpan Rekaman Live Video': 'Save Live Video Recording',
  'Sedang Memproses': 'Processing',
  'Berhasil Disimpan': 'Saved Successfully',
  'Gagal Diproses': 'Processing Failed',
  'Tonton Ulang': 'Replay',
  'Download MP4': 'Download MP4',
  'Mengunduh...': 'Downloading...',
  'Rekaman Live': 'Live Recordings',
  'Milik Anda': 'Owner',
  'Belum ada rekaman Live Video tersimpan': 'No saved live recordings yet',
  'Memuat daftar rekaman Live Video...': 'Loading live video recordings...',
  'Disembunyikan Admin': 'Hidden by Admin',
  'Kelola Kebijakan Rekaman': 'Manage Recording Policy',
  'Simpan Kebijakan': 'Save Policy',
  'Tampilkan': 'Show',
  'Sembunyikan': 'Hide',
  'Penyimpanan MP4': 'MP4 Storage',
  'Total Rekaman': 'Total Recordings',

  // Live Video, Moderation, Pin Comment & Multi-Guest
  'Tonton Live Video Streaming dari para breeder GeckoHub.Id.':
    'Watch Live Video Streaming from GeckoHub.Id breeders.',
  'Tonton ulang siaran dan unduh rekaman dalam format MP4':
    'Replay broadcasts and download recordings in MP4 format',
  'Jadwal Live Video *': 'Live Schedule *',
  'Kamera dimatikan': 'Camera is turned off',
  'Komentar Disematkan': 'Pinned Comment',
  'Sematkan Komentar': 'Pin Comment',
  'Lepas Sematan': 'Unpin Comment',
  'Lepas': 'Unpin',
  'Blokir': 'Block',
  'Blokir Pengguna': 'Block User',
  'Blokir Sekarang': 'Confirm Block',
  'Buka Blokir': 'Unblock',
  'Daftar Pengguna Diblokir': 'Blocked Users in This Room',
  'Laporkan Pengguna': 'Report User',
  'Alasan Laporan *': 'Report Reason *',
  'Gabung Multi-Guest': 'Join Multi-Guest',
  'Keluar Multi-Guest': 'Leave Guest',
  'Turunkan': 'Remove',
  'Moderasi Live': 'Live Moderation',
  'Pengguna Diblokir': 'Blocked Users',
  'Audit Log Live': 'Live Audit Log',
  'Blokir dari Live': 'Block from Live',

  // Live Screen Filters, Screen Share, Licensed Music, Personal Playlist & Adaptive Performance
  'Filter Layar': 'Screen Filter',
  'Tutup Filter': 'Close Filter',
  'Bagikan Layar': 'Share Screen',
  'Hentikan Bagikan Layar': 'Stop Screen Share',
  'Bagikan Layar Aktif': 'Screen Sharing',
  'Buka Live': 'Open Live',
  'Jelajahi Layar': 'Browse Screen',
  'Normal': 'Normal',
  'Halus & Cerah': 'Soft Glow',
  'Golden Studio': 'Golden Studio',
  'Crisp Natural': 'Crisp Natural',
  'Filter langsung diterapkan ke video siaran penonton dan otomatis menyesuaikan performa perangkat.':
    'Filters apply directly to the live video stream seen by viewers and auto-adjust if device load increases.',
  'Musik Live': 'Live Music',
  'Musik Live & Playlist Pribadi': 'Live Licensed Music & Playlist',
  'Tutup Musik': 'Close Music',
  'Belum ada musik diputar': 'No background music playing',
  'Pilih lagu berlisensi di bawah untuk diputar saat Live':
    'Select a licensed track below to mix into Live audio',
  'Jeda': 'Pause',
  'Putar': 'Play',
  'Lagu Berikutnya': 'Next Track',
  'Matikan Musik': 'Stop Music',
  'Volume Mikrofon': 'Mic Volume',
  'Volume Musik': 'Music Volume',
  'Musik Berlisensi': 'Licensed Catalog',
  'Playlist Pribadi': 'Personal Playlist',
  'Simpan ke Playlist Pribadi': 'Save to Personal Playlist',
  'Nama playlist baru...': 'New playlist name...',
  'Buat': 'Create',
  'Hapus playlist': 'Delete playlist',
  'Hapus dari playlist': 'Remove from playlist',
  'Pengaturan Streaming': 'Streaming Settings',
  'Upload Mp3 dari penyimpanan android': 'Upload MP3 from Android Storage',
  'Tutup Upload MP3': 'Hide MP3 Upload Form',
  'Judul musik *': 'Track title *',
  'Simpan ke Playlist': 'Save to Playlist',
  'Mengupload...': 'Uploading...',
  'Terima kasih kepada semua farm yang telah mempercayai dan mendukung perjalanan GeckoHub.Id.':
    'Thank you to all the farms that have trusted and supported GeckoHub.Id’s journey.',
  'Masuk ke Akun Breeder untuk membuat dan menyimpan Playlist Pribadi secara permanen di semua perangkat.':
    'Sign in with your Breeder Account to save permanent personal playlists across devices and sessions.',
  'Playlist masih kosong. Simpan musik dari tab Musik Berlisensi atau upload MP3 di bawah.':
    'Playlist is empty. Save tracks from Licensed Catalog or upload an MP3 below.',
  'Kualitas Filter Layar diturunkan otomatis agar siaran Live tetap stabil.':
    'Screen Filter quality adjusted automatically for device stability.',
  'Beban perangkat tinggi — Filter Layar dinonaktifkan sementara agar siaran Live, suara & komentar tetap lancar.':
    'Device load is high — Screen Filter paused automatically to keep Live video, mic & comments smooth.',

  // Updated Admin Tabs, Jastip, Committee, Monitoring & Rekber Fee Settings
  'Pengaturan Tarif Rekber': 'Escrow (Rekber) Fee Settings',
  'Manajemen Juri': 'Judge Management',
  'Manajemen Jastip Kontes': 'Contest Jastip Management',
  'Manajemen Panitia Kontes': 'Contest Committee Management',
  'Monitoring Transaksi User': 'User Transaction Monitoring',
  'Rincian Keuangan Jastiper': 'Jastiper Financial Breakdown',
  'Jastiper': 'Jastiper',
  'Pesanan': 'Orders',
  'Belum ada data keuangan jastiper.': 'No jastiper financial data yet.',
  'Handle:': 'Handle:',
  '· Kota:': '· City:',
  'Total Nilai Bruto': 'Total Gross Value',
  'Audit Log :': 'Audit Log:',
  'Seluruh aktivitas Check-In, Check-Out, dan Koreksi Admin dicatat otomatis.':
    'All Check-In, Check-Out, and Admin Correction activities are recorded automatically.',
  'Daftar Tarif Rekber': 'Rekber Fee List',
  'Kelola tingkatan biaya Rekber berdasarkan rentang harga gecko. Perubahan tarif aktif langsung berlaku pada transaksi baru.':
    'Manage Rekber fee tiers based on gecko price ranges. Active fee changes apply immediately to new transactions.',
  'Memuat...': 'Loading...',
  'Tambah Tarif': 'Add Fee Tier',
  'Total Tingkatan': 'Total Tiers',
  'Tarif Aktif': 'Active Tiers',
  'Edit Tarif Rekber': 'Edit Rekber Fee',
  'Tambah Tarif Rekber': 'Add Rekber Fee',
  'Pastikan rentang harga tarif aktif tidak tumpang tindih dengan tingkatan aktif lainnya.':
    'Ensure active fee price ranges do not overlap with other active tiers.',
  'Tutup Form Tarif': 'Close Fee Form',
  'Harga Minimum (Rp)': 'Minimum Price (Rp)',
  'Harga Maksimum (Rp)': 'Maximum Price (Rp)',
  'Tanpa batas (≥)': 'Unlimited (≥)',
  'Tidak terbatas (≥ Min)': 'Unlimited (≥ Min)',
  'Biaya Rekber (Rp)': 'Escrow Fee (Rp)',
  'Status Tarif:': 'Fee Status:',
  'Simpan Tarif': 'Save Fee',
  'Hanya tarif berstatus Aktif yang dihitung otomatis saat checkout transaksi.':
    'Only Active tiers are automatically calculated at checkout.',
  'Harga Gecko': 'Gecko Price',
  'Aksi': 'Action',
  'Memuat data tarif Rekber...': 'Loading Rekber fee tiers...',
  'Belum ada tingkatan tarif Rekber.': 'No Rekber fee tiers yet.',
  'Tanpa Batas': 'Unlimited',
  'Nonaktifkan tarif ini': 'Deactivate this tier',
  'Aktifkan tarif ini': 'Activate this tier',
  'Simulasi Perhitungan Checkout': 'Checkout Calculation Simulation',
  'Uji nominal harga gecko untuk melihat biaya Rekber aktif yang tampil di checkout.':
    'Test a gecko price amount to preview the active Rekber fee shown at checkout.',
  'Biaya Rekber:': 'Escrow Fee:',
  'Tidak tercakup (Rp0)': 'Not covered (Rp0)',
  'Hapus Tingkatan Tarif': 'Delete Fee Tier',
  'Tindakan ini akan dicatat dalam riwayat admin.': 'This action will be recorded in admin history.',
  'Rentang Harga Gecko:': 'Gecko Price Range:',
  'Menghapus...': 'Deleting...',
  'Ya, Hapus': 'Yes, Delete',

  // Admin Judging Management
  'Kontrol Penilaian, Bobot Kriteria, Juri & E-Sertifikat Kontes':
    'Judging Control, Criteria Weights, Judges & Contest E-Certificates',
  'Kelola kategori & bobot penilaian tanpa ubah kode, atur hak akses juri, pantau hasil penjurian, dan terbitkan leaderboard serta E-Sertifikat Kontes.':
    'Manage judging categories & weights without code changes, configure judge access rights, monitor judging results, and issue leaderboards & Contest E-Certificates.',
  'Akun Juri Aktif': 'Active Judge Accounts',
  'Menunggu Pemeriksaan': 'Awaiting Inspection',
  'Sedang Diperiksa Ulang': 'Under Re-check',
  'Sudah Valid': 'Validated',
  'Notifikasi Pengesahan Kontes': 'Contest Ratification Notifications',
  'Periksa & Sahkan': 'Inspect & Ratify',
  'Buka Event': 'Open Event',
  'Kriteria & Aturan': 'Criteria & Rules',
  'Akun Juri': 'Judge Accounts',
  'Peserta & Penilaian': 'Entries & Scores',
  'Leaderboard': 'Leaderboard',
  'Audit Log': 'Audit Log',
  'Kategori & Bobot Penilaian': 'Judging Categories & Weights',
  'Total bobot kriteria aktif saat ini:': 'Current total active criteria weight:',
  '(otomatis dinormalisasi ke skala 0–100 di server).':
    '(automatically normalized to a 0–100 scale on the server).',
  'Kriteria Penilaian': 'Judging Criteria',
  'Urutan': 'Order',
  'Bobot': 'Weight',
  'Skor Maks': 'Max Score',
  'Status': 'Status',
  'Edit kriteria': 'Edit criterion',
  'Hapus kriteria': 'Delete criterion',
  'Akun & Hak Akses Juri Kontes': 'Contest Judge Accounts & Access Rights',
  'Setiap juri login melalui tab': 'Each judge logs in via the',
  'Juri Kontes': 'Contest Judge',
  'dan hanya dapat mengakses event/kelas/peserta yang ditugaskan.':
    'tab and can only access assigned events/classes/entries.',
  'Belum ada akun juri terdaftar. Klik': 'No judge accounts registered yet. Click',
  'untuk membuat kredensial juri pertama.': 'to create the first judge credentials.',
  'Juri Grand Champion': 'Grand Champion Judge',
  'Akses Event:': 'Event Access:',
  '· Kelas:': '· Class:',
  'Semua Kelas': 'All Classes',
  'Edit akun & penugasan juri': 'Edit judge account & assignments',
  'Hapus akun juri': 'Delete judge account',
  'Cari gecko, peserta, morph, no. reg...': 'Search gecko, participant, morph, reg. no...',
  'Semua Event': 'All Events',
  'Disahkan & Terkunci': 'Ratified & Locked',
  'Menunggu Pengesahan Admin': 'Awaiting Admin Ratification',
  'Dikembalikan ke Panitia': 'Returned to Committee',
  'Dibuka untuk Koreksi Resmi': 'Reopened for Official Correction',
  'Penjurian / Validasi Panitia': 'Judging / Committee Validation',
  'Nilai Terkunci': 'Scores Locked',
  'Pemenang Disahkan': 'Winners Ratified',
  'Terkirim ke Panitia': 'Sent to Committee',
  'Dikirim Panitia:': 'Submitted by Committee:',
  'Kembalikan ke Panitia': 'Return to Committee',
  '1. Kunci Nilai': '1. Lock Scores',
  '1. Nilai Terkunci': '1. Scores Locked',
  'Mengesahkan...': 'Ratifying...',
  '2. Sahkan Pemenang': '2. Ratify Winners',
  '2. Pemenang Disahkan': '2. Winners Ratified',
  '3. Kirim Hasil ke Panitia': '3. Send Results to Committee',
  '3. Terkirim ke Panitia': '3. Sent to Committee',
  'Leaderboard Publik Aktif': 'Public Leaderboard Active',
  'Publikasikan Leaderboard': 'Publish Leaderboard',
  'Buka Kembali untuk Koreksi Resmi': 'Reopen for Official Correction',
  'Belum ada peserta pada daftar penjurian.': 'No entries in judging list yet.',
  'Dikunci': 'Locked',
  'Skor Akhir': 'Final Score',
  'Skor Sementara': 'Provisional Score',
  'Buka Kunci': 'Unlock',
  'Kunci Nilai': 'Lock Scores',
  'Hapus peserta': 'Delete entry',
  'Juara 1–10 Per Kelas': 'Top 1–10 Per Class',
  'Final Grand Champion': 'Grand Champion Final',
  'Terbitkan E-Sertifikat Juara Kelas (1–10)': 'Issue Class Winner E-Certificates (1–10)',
  'Belum ada peserta di leaderboard untuk filter event/kelas yang dipilih.':
    'No entries in leaderboard for the selected event/class filter.',
  'Peringkat': 'Rank',
  'Peserta / Farm': 'Participant / Farm',
  'Gecko & Morph': 'Gecko & Morph',
  'Juri': 'Judge',
  'Skor': 'Score',
  'E-Sertifikat': 'E-Certificate',
  'Perlu Penilaian Ulang Khusus': 'Special Re-Evaluation Needed',
  'Class Champion': 'Class Champion',
  'Lihat': 'View',
  'Terbitkan': 'Issue',
  'Grand Champion Disahkan': 'Grand Champion Ratified',
  'Nilai GC Terkunci': 'GC Scores Locked',
  'Penilaian GC Berlangsung': 'GC Judging In Progress',
  'Belum Dimulai': 'Not Started',
  'Babak Grand Champion hanya diikuti seluruh Class Champion (Juara 1 tiap kelas) dan dinilai ulang dari nol menggunakan 7 kriteria standar oleh Juri berwenang Grand Champion.':
    'The Grand Champion round is open only to Class Champions (1st place in each class) and re-scored from scratch using the 7 standard criteria by authorized Grand Champion Judges.',
  'Kumpulkan Class Champion ke Final GC': 'Gather Class Champions to GC Final',
  '1. Kunci Nilai GC': '1. Lock GC Scores',
  '2. Sahkan Grand Champion': '2. Ratify Grand Champion',
  '3. Kirim GC ke Panitia': '3. Send GC to Committee',
  'Terbitkan E-Sertifikat GC': 'Issue GC E-Certificate',
  'Buka Kembali GC': 'Reopen GC',
  'Final Grand Champion belum dimulai. Tetapkan Pemenang Kelas terlebih dahulu.':
    'Grand Champion Final has not started yet. Establish Class Winners first.',
  'Gelar Final GC': 'GC Final Title',
  'Kelas Asal': 'Origin Class',
  'Juri GC': 'GC Judges',
  'Skor GC': 'GC Score',
  'Log Aktivitas Penjurian': 'Judging Activity Log',
  'Mencatat riwayat keputusan panitia, pembaruan nilai juri, pemeriksaan kesamaan nilai, penguncian, dan penerbitan E-Sertifikat kontes.':
    'Records committee decisions, judge score updates, score similarity checks, locking, and Contest E-Certificate issuance.',
  'Keputusan Panitia & Juri': 'Committee & Judge Decisions',
  'Cari nama, keputusan, atau gecko...': 'Search name, decision, or gecko...',
  'Belum ada catatan audit log penjurian.': 'No judging audit log records yet.',
  'Alasan Resmi:': 'Official Reason:',
  'Edit Kriteria Penilaian': 'Edit Judging Criterion',
  'Tambah Kriteria Penilaian': 'Add Judging Criterion',
  'Nama Kriteria *': 'Criterion Name *',
  'Keterangan aspek penilaian': 'Scoring aspect description',
  'Bobot Poin *': 'Weight Points *',
  'Skor Maks *': 'Max Score *',
  'Aktifkan kriteria pada formulir juri': 'Enable criterion on judge form',
  'Edit Kelas Kompetisi': 'Edit Competition Class',
  'Tambah Kelas Kompetisi': 'Add Competition Class',
  'Nama Kelas *': 'Class Name *',
  'Keterangan kelas kompetisi': 'Competition class description',
  'Kelas Aktif': 'Active Class',
  'Edit Akun & Penugasan Juri': 'Edit Judge Account & Assignments',
  'Buat Akun Juri Baru': 'Create New Judge Account',
  'Nama Juri *': 'Judge Name *',
  'Nama Lengkap Juri': 'Judge Full Name',
  'Username *': 'Username *',
  'Belum ada event kontes.': 'No contest events yet.',
  'Juri Babak Final Grand Champion': 'Grand Champion Final Judge',
  'Izinkan juri ini menilai seluruh Class Champion di babak Grand Champion':
    'Allow this judge to score all Class Champions in the Grand Champion round',
  'Simpan Akun': 'Save Account',
  'Tambah Peserta Penjurian Manual': 'Add Manual Judging Entry',
  'Event Kontes *': 'Contest Event *',
  'Pilih event...': 'Select event...',
  'Nama Farm': 'Farm Name',
  'Nama Gecko *': 'Gecko Name *',
  'Kelas Kompetisi *': 'Competition Class *',
  'Morph': 'Morph',
  'Kelamin': 'Sex',
  'No. Reg': 'Reg. No',
  'Otomatis jika kosong': 'Auto-generated if empty',
  'URL Foto Gecko (Opsional)': 'Gecko Photo URL (Optional)',
  'Tambah Peserta': 'Add Entry',
  'Catatan / alasan kunci atau buka kunci (dicatat di Audit Log)...':
    'Note / reason for locking or unlocking (recorded in Audit Log)...',
  'Buka Kunci Peserta': 'Unlock Entry',
  'Kunci Seluruh Nilai': 'Lock All Scores',
  'Belum ada juri yang mengisi nilai untuk peserta ini.': 'No judges have scored this entry yet.',
  'Final GC': 'GC Final',
  'Kunci': 'Lock',
  'Catatan Juri:': 'Judge Notes:',
  'Kembalikan Rekap ke Panitia': 'Return Summary to Committee',
  'Buka Kembali Babak Grand Champion (Koreksi Resmi)':
    'Reopen Grand Champion Round (Official Correction)',
  'Buka Kembali Hasil Terkunci (Koreksi Resmi)':
    'Reopen Locked Results (Official Correction)',
  'Panitia akan menerima notifikasi untuk meninjau ulang atau meminta revisi kepada Juri.':
    'Committee will receive a notification to review or request revisions from the Judge.',
  'Seluruh tindakan pembukaan kembali tercatat permanen di Audit Log dengan identitas Admin, timestamp WIB, dan alasan resmi.':
    'All reopening actions are permanently recorded in the Audit Log with Admin identity, WIB timestamp, and official reason.',
  'Alasan Wajib (Minimal 5 karakter) *': 'Required Reason (Minimum 5 characters) *',
  'Buka Kembali & Catat Log': 'Reopen & Record Log',

  // Judge Portal & Judge Dashboard
  'Portal Juri Kontes': 'Contest Judge Portal',
  'Dashboard Juri Kontes': 'Contest Judge Dashboard',
  'Panitia': 'Committee',
  'Masuk sebagai Petugas (Admin / Panitia / Juri)': 'Sign in as Staff (Admin / Committee / Judge)',
  'Masuk Portal Petugas': 'Staff Portal Login',
  'Keluar Sesi': 'Sign Out Session',
  'Username atau password juri salah.': 'Incorrect judge username or password.',
  'Username atau password panitia salah.': 'Incorrect committee username or password.',
  'Gagal terhubung ke portal juri kontes.': 'Failed to connect to the contest judge portal.',
  'Nilai peserta sesuai kriteria kontes, simpan draf sementara, lalu tekan':
    'Score participants based on contest criteria, save a draft, then press',
  'Submit': 'Submit',
  '. Hasil terkirim diteruskan ke Panitia dan tidak dapat diubah kecuali Panitia meminta revisi.':
    '. Submitted results are forwarded to the Committee and cannot be edited unless the Committee requests a revision.',
  'Periksa & Perbarui Nilai': 'Review & Update Score',
  'Peserta Ditugaskan': 'Assigned Entries',
  'Belum / Draf': 'Pending / Draft',
  'Perlu Revisi': 'Needs Revision',
  'Sudah Submit': 'Submitted',
  'Penilaian ulang Class Champion menggunakan 7 kriteria standar (terpisah dari skor kelas).':
    'Re-scoring Class Champions using 7 standard criteria (separate from class scores).',
  'Cari nama gecko, farm, morph, no. reg...': 'Search gecko name, farm, morph, reg. no...',
  'Semua Kelas Kontes': 'All Contest Classes',
  'Memuat daftar peserta penjurian...': 'Loading judging entries...',
  'Belum ada peserta penjurian': 'No judging entries yet',
  'Admin belum menugaskan peserta kontes untuk akun juri Anda, atau peserta event belum disinkronisasi.':
    'Admin has not assigned contest entries to your judge account yet, or event entries have not been synced.',
  'Tidak ada peserta yang sesuai dengan filter pencarian saat ini.':
    'No entries match the current search filter.',
  'Perbesar foto gecko': 'Zoom gecko photo',
  'Tanpa Foto': 'No Photo',
  'Disahkan Admin': 'Ratified by Admin',
  'Perlu Penilaian Ulang': 'Re-evaluation Needed',
  'Valid': 'Valid',
  'Terkirim': 'Submitted',
  'Draf': 'Draft',
  'Belum Dinilai': 'Not Scored',
  'Catatan Panitia:': 'Committee Note:',
  'Lihat Nilai': 'View Score',
  'Lanjutkan Penilaian': 'Continue Scoring',
  'Nilai Sekarang': 'Score Now',
  'Formulir Penilaian Juri · Babak Final Grand Champion':
    'Judge Scoring Form · Grand Champion Final Round',
  'Formulir Penilaian Juri': 'Judge Scoring Form',
  'Hasil Kontes Disahkan & Terkunci': 'Contest Results Ratified & Locked',
  'Penilaian telah disahkan oleh Admin GeckoHub.Id dan terkunci otomatis. Hanya Admin yang dapat membuka kembali untuk koreksi resmi.':
    'Scores have been ratified by GeckoHub.Id Admin and locked automatically. Only Admin can reopen for official correction.',
  'Nilai Telah Divalidasi Panitia': 'Score Validated by Committee',
  'Nilai Sudah Dikirim ke Panitia': 'Score Sent to Committee',
  'Sesuai alur penjurian, hasil yang telah dikirim melalui Submit tidak dapat diubah lagi oleh Juri, kecuali Panitia mengembalikan untuk revisi.':
    'Per judging flow, results sent via Submit can no longer be edited by the Judge unless returned by the Committee for revision.',
  'Panitia meminta pemeriksaan ulang pada penilaian ini.':
    'Committee requested a re-check on this assessment.',
  'Silakan periksa dan perbarui nilai di bawah ini, lalu tekan':
    'Please review and update the scores below, then press',
  'untuk mengirim ulang ke Panitia.': 'to resubmit to the Committee.',
  'Perbesar': 'Zoom',
  'Foto tidak tersedia': 'Photo unavailable',
  'Nama Gecko': 'Gecko Name',
  'Kelas Kontes': 'Contest Class',
  'Spesies & Morph': 'Species & Morph',
  'Kelamin & Berat': 'Sex & Weight',
  'No. Registrasi': 'Reg. Number',
  'Catatan & Evaluasi Juri': 'Judge Notes & Evaluation',
  'Tuliskan catatan objektif mengenai kualitas warna, pola, struktur tubuh, kesehatan, atau potensi morph gecko...':
    'Write objective notes on color quality, pattern, body structure, health, or gecko morph potential...',
  'Simpan Draf': 'Save Draft',
  'Kirim Penilaian (Submit)?': 'Submit Assessment?',
  'Periksa Lagi': 'Review Again',
  'Ya, Submit': 'Yes, Submit',
  'Detail Gecko': 'Gecko Details',

  // Panitia Judging Validation
  'Pemeriksaan & Validasi Hasil Penilaian': 'Score Inspection & Validation',
  'Pilih pemberitahuan atau peserta yang perlu diperiksa untuk melihat perbandingan tujuh kriteria, lalu tentukan hasil Valid atau minta penilaian ulang kepada juri.':
    'Select a notification or entry to inspect its 7-criteria comparison, then approve as Valid or request re-evaluation from the judge.',
  'Periksa Detail': 'Inspect Details',
  'Memuat event kontes...': 'Loading contest events...',
  'Belum ada event yang ditugaskan kepada akun Panitia Anda.':
    'No events have been assigned to your Committee account yet.',
  'Catatan Pengembalian Admin:': 'Admin Return Note:',
  'Alasan Koreksi Resmi Admin:': 'Admin Official Correction Reason:',
  'Cari gecko, peserta, farm, atau morph...': 'Search gecko, participant, farm, or morph...',
  'Memuat hasil penilaian juri...': 'Loading judge scoring results...',
  'Belum ada peserta penjurian pada event atau kelas yang dipilih.':
    'No judging entries in the selected event or class.',
  'Terkunci Admin': 'Admin Locked',
  'Belum ada nilai': 'Not scored yet',
  'Menunggu penilaian dari Juri yang ditugaskan.': 'Waiting for assessment from assigned Judge.',
  'Draf Juri (Belum Submit)': 'Judge Draft (Not Submitted)',
  'Alasan Penilaian Ulang:': 'Re-evaluation Reason:',
  'Periksa Peringatan & Perbandingan': 'Inspect Warning & Comparison',
  'Periksa Nilai & Tentukan Hasil': 'Inspect Scores & Decide',
  'Lihat Perbandingan 7 Kriteria': 'View 7-Criteria Comparison',
  'Lihat Validasi Hasil': 'View Validation Results',
  'Lihat Validasi Nilai': 'View Score Validation',
  'Hasil Pemenang Kontes Diterima dari Admin': 'Contest Winner Results Received from Admin',
  'Skor Akhir Terkunci': 'Final Scores Locked',
  'Penilaian Ulang Khusus': 'Special Re-Evaluation',
  'Hasil Resmi Disahkan Admin & E-Sertifikat': 'Admin-Ratified Official Results & E-Certificates',
  'Diterima Panitia dari Admin': 'Received by Committee from Admin',
  'Terbitkan E-Sertifikat resmi untuk Juara 1–10 per kelas dan Grand Champion, lalu lanjutkan ke proses Check-Out Peserta.':
    'Issue official E-Certificates for Top 1–10 class winners and Grand Champion, then proceed to Participant Check-Out.',
  'Pemenang Resmi Kelas (Juara 1–10 & Class Champion)':
    'Official Class Winners (Top 1–10 & Class Champion)',
  'Kelas': 'Class',
  'Lihat E-Sertifikat': 'View E-Certificate',
  'Terbitkan E-Sertifikat': 'Issue E-Certificate',
  'Hasil Resmi Babak Final Grand Champion': 'Grand Champion Final Official Results',
  'Terbitkan E-Sertifikat Grand Champion': 'Issue Grand Champion E-Certificate',
  'Pemeriksaan Nilai & Perbandingan 7 Kriteria': 'Score Inspection & 7-Criteria Comparison',
  'Perbandingan Tujuh Kriteria (Satu Halaman)': 'Seven-Criteria Comparison (Single Page)',
  'Rincian penilaian peserta': 'Participant score details',
  'Kriteria (Bobot)': 'Criteria (Weight)',
  'Total Skor (0–100)': 'Total Score (0–100)',
  'Alasan Penilaian Ulang Terakhir:': 'Latest Re-evaluation Reason:',
  'Konfirmasi Persetujuan Hasil Penilaian': 'Confirm Score Approval',
  'Ya, Simpan Sebagai Valid': 'Yes, Save as Valid',
  'Alasan Permintaan Penilaian Ulang': 'Re-evaluation Request Reason',
  'Kirim Pemberitahuan ke Juri': 'Send Notification to Judge',
  'Minta Penilaian Ulang': 'Request Re-Evaluation',
  'Setujui Hasil Penilaian': 'Approve Scores',
  'SELESAI DARI LELANG': 'COMPLETED FROM AUCTION',
  'SELESAI DARI MARKETPLACE': 'COMPLETED FROM MARKETPLACE',
  'Info Rekening / Pembayaran Jastiper': 'Jastiper Bank / Payment Info',
  'Jenis Hewan yang Didukung': 'Supported Animal Species',
  'Sponsor Farm': 'Farm Sponsor',
  'Klik "+ Sponsor Farm" untuk menambahkan sponsor farm resmi beserta logonya.':
    'Click "+ Farm Sponsor" to add an official farm sponsor along with their logo.',
  'Validasi Hasil': 'Score Validation',
  '2. Tetapkan Pemenang': '2. Designate Winners',
  '2. Pemenang Ditetapkan': '2. Winners Designated',
  'Pemenang Ditetapkan': 'Winners Designated',
  'Menetapkan...': 'Designating...',
  '3. Kirim ke Panitia': '3. Send to Committee',
  'Grand Champion Ditetapkan': 'Grand Champion Designated',
  'Final Grand Champion hanya diikuti seluruh Class Champion (Juara 1 setiap kelas) dan dinilai ulang dari nol menggunakan 7 kriteria standar oleh Juri.':
    'The Grand Champion Final only includes all Class Champions (1st Place of each class) and is re-scored from scratch using 7 standard criteria by Judges.',
  '1. Finalisasi GC': '1. Finalize GC',
  '1. GC Terfinalisasi': '1. GC Finalized',
  '2. Tetapkan GC': '2. Designate GC',
  '2. GC Ditetapkan': '2. GC Designated',
  'Penilaian telah disahkan oleh Admin GeckoHub.Id dan terkunci otomatis. Hanya Admin GeckoHub.Id yang dapat membuka kembali untuk koreksi resmi.':
    'Scores have been ratified by GeckoHub.Id Admin and locked automatically. Only GeckoHub.Id Admin can reopen for official correction.',
  'Data penjurian berhasil dimuat ulang.': 'Judging data reloaded successfully.',
  'Data validasi penjurian berhasil dimuat ulang.': 'Judging validation data reloaded successfully.',
  'Daftar penilaian juri berhasil dimuat ulang.': 'Judge scoring list reloaded successfully.',
  'Data sponsorship berhasil dimuat ulang.': 'Sponsorship data reloaded successfully.',
  'Download Rekap Peringkat': 'Download Ranking Summary',
  '(Hasil Sementara)': '(Provisional Results)',
  'Download Daftar Pemenang': 'Download Winners List',
  '(Hasil Final & Resmi)': '(Final & Official Results)',
  '(Hasil Final)': '(Final Results)',
  'Hasil Final & Resmi': 'Final & Official Results',
  'Tombol Download Daftar Pemenang akan aktif setelah hasil kontes disahkan oleh Panitia.':
    'The Download Winners List button will become active once contest results are officially ratified by the Committee.',
  'Hasil kontes telah disahkan. Daftar pemenang sudah dapat di download.':
    'Contest results have been ratified. The winners list is now available for download.',
  'Belum ada data peringkat penilaian untuk ditampilkan pada event ini.':
    'No judging ranking data is available to display for this event yet.',
  'Rekap peringkat kontes berhasil diunduh.': 'Contest ranking summary downloaded successfully.',
  'Daftar pemenang resmi berhasil diunduh.': 'Official winners list downloaded successfully.',
  'Blacklist Pengguna': 'Blacklist User',
  'Tarif Rekber': 'Escrow Fee',
  'Data monitoring transaksi berhasil dimuat ulang.': 'Transaction monitoring data reloaded successfully.',
  'Data pembayaran event berhasil dimuat ulang.': 'Event payment data reloaded successfully.',
  'Handle': 'Handle',
  'Dana Pendaftaran': 'Registration Fee',
  'Pendapatan Jastip': 'Jastip Income',
  'Pendaftaran Kontes (Diteruskan)': 'Contest Registration (Forwarded)',
  'Jumlah Hewan': 'Animal Count',
  'Validasi Nilai': 'Score Validation',
  'Ya, Simpan': 'Yes, Save',
  'Kirim Formulir Penilaian ?': 'Submit Assessment Form?',
  'Setujui Hasil': 'Approve Result',
  'Penilaian Ulang': 'Re-Evaluation',
  'Biaya Pendaftaran Event (Rp / Hewan)': 'Event Registration Fee (Rp / Animal)',
  'Biaya Pendaftaran Per Kelas Kontes': 'Contest Class Registration Fee',
  'Rincian Penilaian Peserta': 'Participant Scoring Details',
  'Total Skor': 'Total Score',
  'Poin': 'Points',
  'Poin Akhir': 'Final Points',
  'Poin Maks': 'Max Points',
  'Poin Maks *': 'Max Points *',
  'Poin GC': 'GC Points',
  'Poin Akhir Terkunci': 'Final Points Locked',
  'Total Poin': 'Total Points',
  'Tampilkan Poin di E-Sertifikat': 'Show Points on E-Certificate',
  'Sertakan poin akhir pada sertifikat yang diterbitkan':
    'Include final points on issued certificates',
  'Belum menambahkan listing di katalog': 'No catalog listings added yet',
  'UP': 'UP',
  'Terjual': 'SOLD',
  'Tandai Terjual': 'Mark as Sold',
  'Aktifkan Kembali Produk': 'Reactivate Product',
  '+ Tambah Foto': '+ Add Photo',
  '+ Upload foto': '+ Upload Photo',
  'Pesanan & Pembayaran': 'Orders & Payments',
  'Memuat pengaturan pesanan & pembayaran...': 'Loading orders & payment settings...',
  'Pesanan Baru/ Perlu Dikirim': 'New Orders / Ready to Ship',
  'Belum ada pesanan baru/ perlu dikirim': 'No new orders / ready to ship yet',
  'Pesanan Baru': 'New Order',
  'Pesanan Ditolak': 'Order Rejected',
  '· Pembeli:': '· Buyer:',
  'Metode:': 'Method:',
  'Menunggu pilihan metode': 'Awaiting method selection',
  'Metode: Menunggu pilihan metode': 'Method: Awaiting method selection',
  'Rekening Transfer Bank': 'Bank Transfer Accounts',
  '+ Rekening Bank': '+ Bank Account',
  'Tambah Rekening Bank Baru': 'Add New Bank Account',
  'Ubah Rekening Bank': 'Edit Bank Account',
  'Nama Bank *': 'Bank Name *',
  'Bank Lainnya...': 'Other Bank...',
  'Nomor Rekening *': 'Account Number *',
  'Nama Pemilik Rekening *': 'Account Holder Name *',
  'Nama sesuai buku tabungan': 'Name as shown on bank book',
  'Belum ada rekening bank terdaftar.': 'No bank accounts registered yet.',
  'a.n.': 'Acc. Holder:',
  'Verifikasi': 'Verify',
  'Ubah Rekening': 'Edit Account',
  'Hapus Rekening': 'Delete Account',
  'Belum ada QRIS yang terhubung': 'No QRIS connected yet',
  'Nama Merchant QRIS *': 'QRIS Merchant Name *',
  'Identitas Merchant (NMID / ID) *': 'Merchant ID (NMID / ID) *',
  'Perbarui QRIS': 'Update QRIS',
  'Verifikasi QRIS': 'Verify QRIS',
  'Aktifkan QRIS': 'Activate QRIS',
  'Nonaktifkan QRIS': 'Deactivate QRIS',
  'Hapus QRIS': 'Delete QRIS',
  'QRIS Toko Penjual': 'Seller Store QRIS',
  'QRIS Penjual': 'Seller QRIS',
  'Transfer Bank Penjual': 'Seller Bank Transfer',
  'Kirim Bukti': 'Submit Proof',
  'QRIS Pembayaran Jastip': 'Jastip Payment QRIS',
  'QRIS Pembayaran Jastip (Opsional)': 'Jastip Payment QRIS (Optional)',
  'Upload QRIS Jastip (JPG/PNG)': 'Upload Jastip QRIS (JPG/PNG)',
  'Ganti QRIS Jastip': 'Change Jastip QRIS',
  'Gagal memuat gambar QRIS.': 'Failed to load QRIS image.',
  'Jastiper belum menghubungkan QRIS': 'Jastiper has not connected QRIS yet',
  'SATU QRIS UNTUK SEMUA': 'ONE QRIS FOR ALL',
  'Pembayaran belum dapat diverifikasi sebelum peserta mengirim bukti pembayaran.':
    'Payment cannot be verified before the participant submits payment proof.',
  'Gagal memuat pengaturan pembayaran toko.': 'Failed to load store payment settings.',
  'Gagal terhubung ke server pengaturan pembayaran penjual.':
    'Failed to connect to seller payment settings server.',
  'Gagal menyimpan rekening bank.': 'Failed to save bank account.',
  'Gagal menyimpan rekening bank ke server.': 'Failed to save bank account to server.',
  'Rekening bank berhasil diperbarui.': 'Bank account updated successfully.',
  'Rekening bank berhasil ditambahkan.': 'Bank account added successfully.',
  'Gagal memverifikasi rekening bank.': 'Failed to verify bank account.',
  'Rekening bank berhasil diverifikasi & diaktifkan untuk Marketplace.':
    'Bank account verified & activated for Marketplace.',
  'Gagal mengubah status rekening bank.': 'Failed to update bank account status.',
  'Gagal menghapus rekening bank.': 'Failed to delete bank account.',
  'Rekening bank dihapus.': 'Bank account deleted.',
  'Gagal menyimpan konfigurasi QRIS penjual.': 'Failed to save seller QRIS configuration.',
  'Data QRIS penjual berhasil disimpan. Silakan lakukan verifikasi agar aktif di checkout.':
    'Seller QRIS details saved. Please verify to enable it at checkout.',
  'Gagal memverifikasi QRIS penjual.': 'Failed to verify seller QRIS.',
  'QRIS Penjual berhasil diverifikasi & aktif untuk pembayaran Marketplace.':
    'Seller QRIS verified & active for Marketplace payments.',
  'Gagal mengubah status QRIS.': 'Failed to update QRIS status.',
  'QRIS Penjual diaktifkan.': 'Seller QRIS activated.',
  'QRIS Penjual dinonaktifkan.': 'Seller QRIS deactivated.',
  'Gagal menghapus QRIS penjual.': 'Failed to delete seller QRIS.',
  'Konfigurasi QRIS penjual dihapus.': 'Seller QRIS configuration deleted.',
  'Gagal memperbarui status pesanan.': 'Failed to update order status.',
  'Kelola Produk': 'Manage Products',
  'Ubah status produk Marketplace menjadi Terjual (SOLD) atau aktifkan kembali kapan saja.':
    'Update Marketplace product status to Sold (SOLD) or reactivate anytime.',
  'Tambah Produk': 'Add Product',
  'Total Produk': 'Total Products',
  'Tersedia': 'Available',
  'Terjual (SOLD)': 'Sold (SOLD)',
  'Konfirmasi Tandai Terjual': 'Confirm Mark as Sold',
  'Konfirmasi Aktifkan Kembali Produk': 'Confirm Reactivate Product',
  'Catatan Perubahan (Opsional)': 'Status Change Note (Optional)',
  'Riwayat Perubahan Status Produk': 'Product Status Change History',
  'Belum ada riwayat perubahan status produk untuk toko Anda.':
    'No product status change history for your store yet.',
  'Belum ada produk Marketplace pada kategori ini':
    'No Marketplace products in this category yet',
  'Monitoring Produk': 'Product Monitoring',
  'Produk Berstatus SOLD': 'Products Marked SOLD',
  'Produk Diaktifkan Kembali': 'Reactivated Products',
  'Total Perubahan Status': 'Total Status Changes',
  'Riwayat Perubahan Status': 'Status Change History',
  'Riwayat Marketplace': 'Marketplace History',
  'Daftar Produk Marketplace': 'Marketplace Product List',
  'Cari produk, farm penjual, atau akun pengubah...':
    'Search product, seller farm, or actor account...',
  'Belum ada riwayat perubahan status produk':
    'No product status change history yet',
  'Produk Sudah Terjual (SOLD)': 'Product Already Sold (SOLD)',
  'Produk ini berstatus SOLD (Terjual) dan tidak dapat dibeli atau dimasukkan ke keranjang.':
    'This product is marked SOLD and cannot be purchased or added to the cart.',
  'Terdapat produk berstatus SOLD di keranjang Anda. Hapus produk SOLD tersebut untuk melanjutkan pembelian.':
    'Your cart contains SOLD product(s). Remove the SOLD item(s) to continue checkout.',
  'Open Bid': 'Open Bid',
  'Lelang Terbaru': 'Newest Auctions',
  'Lelang Mau Berakhir': 'Ending Soon',
  'Lelang dengan sisa waktu maksimal 1 jam.': 'Auctions with up to 1 hour remaining.',
  'RIWAYAT LELANG': 'AUCTION HISTORY',
  'Riwayat Lelang': 'Auction History',
  'MENUNGGU PEMBAYARAN': 'AWAITING PAYMENT',
  'TIDAK TERJUAL': 'UNSOLD',
  'TERJUAL': 'SOLD',
  'Lelang berakhir tanpa penawaran valid.': 'Auction ended with no valid bids.',
  'Belum ada lelang dengan sisa waktu maksimal 1 jam.': 'No auctions with up to 1 hour remaining.',
  'Belum ada riwayat lelang yang selesai.': 'No ended auction history yet.',
  'Belum ada lelang aktif saat ini.': 'No active auctions right now.',
  'Lihat Lelang Terbaru': 'View Newest Auctions',
  '+ Lelang/ Marketplace': '+ Auction/ Marketplace',
  'Hapus Semua': 'Delete All',
  'Hapus bid': 'Delete bid',
  'Password Login *': 'Login Password *',
  'Hak Akses Panitia': 'Committee Access Rights',
  'Validasi Hasil Penjurian': 'Judging Result Validation',
  'Event yang Dapat Diakses Panitia :': 'Events Accessible to Committee :',
  'Listing Sudah Terjual': 'Listing Already Sold',
  'Edit E-Sertifikat Data Gecko': 'Edit Gecko Data E-Certificate',
  'Terbitkan E-Sertifikat Data Gecko': 'Issue Gecko Data E-Certificate',
  'Memuat E-Sertifikat Data Gecko...': 'Loading Gecko Data E-Certificate...',
  'Nama Hewan': 'Animal Name',
  'Nama Team': 'Team Name',
  'No. Peserta': 'Participant No.',
  'Status Data': 'Data Status',
  'Hasil Final': 'Final Results',
  'Download': 'Download',
  'Pantau Lelang': 'Watch Auction',
  'Sedang Dipantau': 'Watching Auction',
  'Pengaturan Notifikasi Lelang': 'Auction Notification Settings',
  'Pengaturan Notif Lelang': 'Auction Notif Settings',
  'Jadwal Event': 'Event Schedule',
  'Atur notifikasi untuk lelang yang sedang Anda pantau': 'Configure notifications for auctions you are watching',
  'A. Jenis Notifikasi': 'A. Notification Types',
  'Bid Baru': 'New Bid',
  'Kabar ketika terdapat penawaran baru pada lelang yang dipantau': 'Get notified when a new bid is placed on watched auctions',
  '1 Jam Terakhir': 'Last 1 Hour',
  'Pengingat saat sisa waktu lelang mencapai 1 jam sebelum selesai': 'Reminder when remaining auction time reaches 1 hour before end',
  'Lelang Berakhir': 'Auction Ended',
  'Pemberitahuan otomatis ketika waktu lelang telah selesai': 'Automatic alert when the auction timer ends',
  'B. Frekuensi Notifikasi Bid Baru': 'B. New Bid Notification Frequency',
  '1. Update Langsung': '1. Live Update',
  'Memberikan notifikasi ketika ada bid baru.': 'Sends a notification when a new bid arrives.',
  'Batasi maksimal satu notifikasi setiap 5 menit untuk satu lelang yang sama.': 'Limit to at most one notification every 5 minutes per auction.',
  'Gabungkan bid yang masuk selama periode pembatasan menjadi satu ringkasan.': 'Combine incoming bids during the cooldown window into one summary.',
  '2. Ringkasan Berkala': '2. Periodic Summary',
  'Menggabungkan aktivitas bid menjadi satu notifikasi.': 'Combines bid activity into one notification.',
  'Maksimal satu notifikasi ringkasan setiap 1 jam per lelang.': 'At most one summary notification every 1 hour per auction.',
  'Menampilkan jumlah bid baru dan harga bid terbaru.': 'Displays the number of new bids and the latest bid price.',
  'Notifikasi Push Perangkat': 'Device Push Notifications',
  'Tetap menerima notifikasi lelang meskipun Anda tidak sedang membuka aplikasi.': 'Keep receiving auction notifications even when the app is closed.',
  'Push Aktif': 'Push Active',
  'Aktifkan Push': 'Enable Push',
  'Ada Bid Baru!': 'New Bid Placed!',
  'Ringkasan Aktivitas Lelang': 'Auction Activity Summary',
  'Lelang Segera Berakhir!': 'Auction Ending Soon!',
  'Lelang Telah Berakhir': 'Auction Has Ended',
  'Ringkasan Bid': 'Bid Summary'
};

// Ordered regex replacements ONLY for dynamic / parameterized strings (no partial word mangling!)
const PHRASE_RULES: Array<[RegExp, string]> = [
  // Reputation Badges & Progress
  [/^Minimal (\d+) transaksi selesai dan rating minimal (\d+(?:[.,]\d+)?)\.?$/i, 'Minimum $1 completed deals and minimum $2 rating.'],
  [/^(\d+) transaksi selesai dan rating ([0-9.,]+)$/i, '$1 completed deals and rating $2'],
  [/^(\d+) transaksi selesai lagi \(min\. rating ([0-9.,]+)\)$/i, '$1 more completed deals (min. rating $2)'],
  [/^Transaksi tercukupi, butuh rating minimal ([0-9.,]+)$/i, 'Deals requirement met, requires minimum $1 rating'],
  [
    /^Rating saat ini \(([0-9.,]+) \/ 5\.0\) berada di bawah syarat minimal ([0-9.,]+) untuk (.+)\. Penurunan rating akan menurunkan tingkatan badge ke level sebelumnya\.$/i,
    'Current rating ($1 / 5.0) is below the minimum $2 requirement for $3. A drop in rating will lower your badge tier.'
  ],
  [/^Menuju (.+)$/i, 'Towards $1'],
  [/^Level Tertinggi:\s*(.+)$/i, 'Highest Tier: $1'],
  [/^(\d+)% Pembeli Puas \((\d+) Ulasan\)$/i, '$1% Satisfied Buyers ($2 Reviews)'],
  [/^Sejak (.+)$/i, 'Since $1'],
  [/^(Since .*)\bJanuari\b(.*)$/i, '$1January$2'],
  [/^(Since .*)\bFebruari\b(.*)$/i, '$1February$2'],
  [/^(Since .*)\bMaret\b(.*)$/i, '$1March$2'],
  [/^(Since .*)\bMei\b(.*)$/i, '$1May$2'],
  [/^(Since .*)\bJuni\b(.*)$/i, '$1June$2'],
  [/^(Since .*)\bJuli\b(.*)$/i, '$1July$2'],
  [/^(Since .*)\bAgustus\b(.*)$/i, '$1August$2'],
  [/^(Since .*)\bOktober\b(.*)$/i, '$1October$2'],
  [/^(Since .*)\bDesember\b(.*)$/i, '$1December$2'],

  // Event Participants & Tickets
  [/^1 Anggota Bergabung$/i, '1 Member Joined'],
  [/^(\d+) Anggota Bergabung$/i, '$1 Members Joined'],
  [/^Lunas · Tiket Terbit \(([^)]+)\)$/i, 'Paid · Ticket Issued ($1)'],
  [/^Lunas · Sudah Check-In \(([^)]+)\)$/i, 'Paid · Checked In ($1)'],
  [/^Sudah Check-In · (.+)$/i, 'Checked In · $1'],
  [/^Biaya Pendaftaran Kontes \((\d+) hewan\):$/i, 'Contest Registration Fee ($1 animals):'],
  [/^(\d+)\s+hewan kontes$/i, '$1 contest animals'],
  [/^(\d+)\s+Hewan$/i, '$1 Animals'],
  [/^(\d+)\s+Hewan Terdaftar$/i, '$1 Registered Animals'],
  [/^Hewan #(\d+)$/i, 'Animal #$1'],
  [/^(\d+)\s*\/\s*(\d+)\s*Peserta$/i, '$1/$2 Participants'],
  [/^\/\s*(\d+)\s*Peserta$/i, '/$1 Participants'],
  [/^(\d+)\s*Peserta$/i, '$1 Participants'],
  [/^Total Tagihan \((\d+) Gecko\):$/i, 'Total Bill ($1 Gecko):'],
  [/^Total Tagihan \((\d+) Hewan\):$/i, 'Total Bill ($1 Animals):'],
  [/^Daftar (?:Gecko|Hewan) & Kelas Terdaftar \((\d+)\)$/i, 'Registered Animals & Classes ($1)'],
  [/^Daftar Peserta Terdaftar \((\d+)\)$/i, 'Registered Participants ($1)'],
  [/^Kategori Kontes & Jumlah Entri Hewan \((\d+) Kelas\)$/i, 'Contest Categories & Animal Entries ($1 Classes)'],
  [/^Tiket Event Terdaftar \((\d+)\)$/i, 'Registered Event Tickets ($1)'],
  [/^E-Ticket & Barcode Event Anda \((\d+)\)$/i, 'Your Event E-Ticket & Barcode ($1)'],
  [/^Tetapkan Event yang Dapat Diakses Panitia \((\d+) dipilih\):$/i, 'Assign Events Accessible to Committee ($1 selected):'],
  [/^Akun Panitia \((\d+)\)$/i, 'Committee Accounts ($1)'],

  // Counts & Filter Tabs
  [/^Daftar Gecko \((\d+)\)$/i, 'Gecko List ($1)'],
  [/^Semua \((\d+)\)$/i, 'All ($1)'],
  [/^Menunggu Verifikasi \((\d+)\)$/i, 'Pending Verification ($1)'],
  [/^Lunas \((\d+)\)$/i, 'Paid ($1)'],
  [/^Ditolak \((\d+)\)$/i, 'Rejected ($1)'],
  [/^Belum Dibayar \((\d+)\)$/i, 'Unpaid ($1)'],
  [/^Pemasukan \((\d+)\)$/i, 'Income ($1)'],
  [/^Pengeluaran \((\d+)\)$/i, 'Expenses ($1)'],
  [/^Komentar & Diskusi Rekber \((\d+)\)$/i, 'Escrow Comments & Discussion ($1)'],
  [/^Kolom Komentar & Diskusi \((\d+)\)$/i, 'Comments & Discussion ($1)'],
  [/^Riwayat Transaksi \((\d+)\)$/i, 'Transaction History ($1)'],
  [/^•\s*(\d+)\s*Balasan$/i, '• $1 Replies'],

  // Checkout, Auction, Replies & Profile Dynamic Labels
  [/^Total Bayar:\s*Rp\.?\s*([0-9.,]+)(?:,-)?$/i, 'Total Payment: Rp $1'],
  [/^Ongkos Kirim \(([^)]+)\)$/i, 'Shipping Fee ($1)'],
  [/^Pilih Nominal Tawaran \(Kelipatan \+Rp ([^)]+)\):$/i, 'Select Bid Amount (Increment +Rp $1):'],
  [/^Lelang Selesai · Pemenang: @(.+)$/i, 'Auction Ended · Winner: @$1'],
  [/^Lelang Selesai · Pemenang:$/i, 'Auction Ended · Winner:'],
  [/^·\s*Pemenang:\s*@(.+)$/i, '· Winner: @$1'],
  [/^·\s*Pemenang:$/i, '· Winner:'],
  [/^Lelang Berakhir · Pemenang:$/i, 'Auction Ended · Winner:'],
  [/^Lihat Profil Pemenang \(@([^)]+)\)$/i, 'View Winner Profile (@$1)'],
  [/^Membalas sebagai:\s*@([^\s]+) \(([^)]+)\)$/i, 'Replying as: @$1 ($2)'],
  [/^Balas komentar @(.+)\.\.\.$/i, 'Reply to @$1...'],
  [/^Balas pesan @(.+)\.\.\.$/i, 'Reply to @$1...'],
  [/^Balas ([^.]+)\.\.\.$/i, 'Reply to $1...'],
  [/^Ganti Foto \(([^)]+)\)$/i, 'Change Photo ($1)'],
  [/^Edit (.+)$/i, 'Edit $1'],
  [/^Masukkan (.+) baru$/i, 'Enter new $1'],
  [/^Kunjungi (Instagram|YouTube|TikTok) \(([^)]+)\)$/i, 'Visit $1 ($2)'],
  [/^Kunjungi (Instagram|YouTube|TikTok) Farm$/i, 'Visit Farm $1'],
  [/^Pemasukan:\s*(.+)$/i, 'Income: $1'],
  [/^Pengeluaran:\s*(.+)$/i, 'Expenses: $1'],
  [/^Peran:\s*(.+)$/i, 'Role: $1'],
  [/^Status:\s*Menunggu Verifikasi$/i, 'Status: Pending Verification'],
  [/^Status:\s*Belum Dibayar$/i, 'Status: Unpaid'],
  [/^Status:\s*Ditolak$/i, 'Status: Rejected'],
  [/^Status:\s*Lunas$/i, 'Status: Paid'],
  [/^Alasan:\s*(.+)$/i, 'Reason: $1'],
  [/^Alasan ditolak:\s*(.+)$/i, 'Rejection reason: $1'],
  [/^Pengirim:\s*(.+)$/i, 'Sender: $1'],
  [/^Daftar:\s*(.+)$/i, 'Registered: $1'],
  [/^Waktu Check-In:\s*(.+)$/i, 'Check-In Time: $1'],
  [/^Login terakhir:\s*(.+)$/i, 'Last login: $1'],
  [/^Tahap (\d+):\s*(.+)$/i, 'Step $1: $2'],
  [/^Rp ([\d.,]+) \/ hewan \(Total: Rp ([\d.,]+)\)$/i, 'Rp $1 / animal (Total: Rp $2)'],
  [/^Rp ([\d.,]+) \/ hewan$/i, 'Rp $1 / animal'],
  [/^· Estimasi:\s*(.+)$/i, '· Est: $1'],
  [/^Transfer Bank (.+)$/i, 'Bank Transfer $1'],
  [/^Transfer (.+)$/i, 'Transfer $1'],
  [/^Bukti Pembayaran · (.+)$/i, 'Payment Proof · $1'],
  [/^Disetujui \(([^)]+)\):\s*(.+)$/i, 'Approved ($1): $2'],
  [/^Iklan ke-(\d+)$/i, 'Ad #$1'],

  // Dynamic Time Left & Counters
  [/^(\d+)\s+hari\b/i, '$1d'],
  [/^(\d+)\s+jam\b/i, '$1h'],
  [/^(\d+)\s+menit\b/i, '$1m'],
  [/^(\d+)\s+detik\b/i, '$1s'],

  // Dynamic Example Placeholders & Common Toasts
  [/^Contoh:\s*(.+)$/i, 'Example: $1'],
  [/^Berhasil menambahkan "(.+)" ke keranjang belanja\.$/i, 'Added "$1" to your shopping cart.'],
  [/^"(.+)" sudah ada di keranjang\.$/i, '"$1" is already in your cart.'],
  [/^Item berhasil dihapus dari keranjang\.$/i, 'Item removed from cart.'],
  [/^Bid Rp ([0-9.,]+) berhasil dipasang oleh @([^!]+)!$/i, 'Bid Rp $1 placed by @$2!'],
  [/^Listing "(.+)" berhasil dipublikasikan ke GeckoHub\.Id!$/i, 'Listing "$1" has been published to GeckoHub.Id!'],
  [/^Selamat datang kembali,?\s+([^!]+)!$/i, 'Welcome back, $1!'],
  [/^Anda telah keluar dari akun breeder\.$/i, 'You have signed out of your breeder account.'],
  [/^Check-In berhasil untuk tiket ([^!]*)!$/i, 'Check-In successful for ticket $1!'],
  [/^Check-Out berhasil untuk tiket ([^!]*)!$/i, 'Check-Out successful for ticket $1!'],
  [/^Status Check-In tiket ([^\s]+) dibatalkan\.$/i, 'Check-In status cancelled for ticket $1.'],
  [/^Lunas · Sudah Check-Out \(([^)]+)\)$/i, 'Paid · Checked Out ($1)'],
  [/^Sudah Check-Out · (.+)$/i, 'Checked Out · $1'],
  [/^Waktu Check-Out:\s*(.+)$/i, 'Check-Out Time: $1'],
  [/^Alasan Koreksi Admin:\s*(.+)$/i, 'Admin Correction Reason: $1'],

  // Community Group Chat Dynamic Strings
  [/^(\d+)\s+pesan$/i, '$1 messages'],
  [/^Membalas\s+(.+)$/i, 'Replying to $1'],
  [/^Peringatan Admin \((\d+)x\):$/i, 'Admin Warning ($1x):'],
  [/^(\d{1,2})[:.](\d{2})\s*WIB$/i, '$1:$2 WIB'],

  // Rekber Fee Tiers, Judging & Judge Dashboard Dynamic Strings
  [/^(\d+) aktif \/ (\d+) total$/i, '$1 active / $2 total'],
  [/^Min (Rp [0-9.,]+) · Maks (.+)$/i, 'Min $1 · Max $2'],
  [/^(\d+) perlu perhatian$/i, '$1 need attention'],
  [/^(\d+) perlu perbandingan nilai$/i, '$1 need score comparison'],
  [/^(\d+) poin$/i, '$1 pts'],
  [/^(\d+) event$/i, '$1 events'],
  [/^(\d+) dipilih$/i, '$1 selected'],
  [/^Spesifik (\d+) peserta$/i, 'Specific $1 entries'],
  [/^Detail Nilai \((\d+)\)$/i, 'Score Details ($1)'],
  [/^Semua Event \((\d+)\)$/i, 'All Events ($1)'],
  [/^Semua Event Ditugaskan \((\d+)\)$/i, 'All Assigned Events ($1)'],
  [/^Penilaian Kelas \((\d+)\)$/i, 'Class Judging ($1)'],
  [/^Babak Final Grand Champion \((\d+)\)$/i, 'Grand Champion Final ($1)'],
  [/^Pemberitahuan dari Panitia \((\d+) belum dibaca\)$/i, 'Notifications from Committee ($1 unread)'],
  [/^Pemberitahuan Pemeriksaan \((\d+)\)$/i, 'Inspection Notifications ($1)'],
  [/^Notifikasi \((\d+)\)$/i, 'Notifications ($1)'],
  [/^Notifikasi Pengesahan Kontes \((\d+) belum dibaca · (\d+) menunggu keputusan Admin\)$/i, 'Contest Ratification Alerts ($1 unread · $2 awaiting Admin)'],
  [/^Siap dinilai \((\d+) kriteria\)$/i, 'Ready to score ($1 criteria)'],
  [/^Bobot ([0-9.]+) pts · Maks ([0-9.]+)$/i, 'Weight $1 pts · Max $2'],
  [/^(.+?)\s*·\s*Juri Kontes$/i, '$1 · Contest Judge'],
  [/^Peserta:\s*(.+)$/i, 'Participant: $1'],
  [/^(\d+)\s+juri$/i, '$1 judges'],
  [/^(\d+)\/(\d+)\s+juri$/i, '$1/$2 judges'],
  [/^Disahkan oleh (.+)\.$/i, 'Ratified by $1.'],
  [/^Alasan pengembalian ke Panitia:\s*(.+)$/i, 'Reason returned to Committee: $1'],
  [/^Dibuka kembali untuk koreksi resmi:\s*(.+)$/i, 'Reopened for official correction: $1'],
  [/^Kontrol Final Grand Champion — (.+)$/i, 'Grand Champion Final Control — $1'],
  [/^Kelas:\s*(.+)$/i, 'Class: $1'],
  [/^Class Champion:\s*(.+)$/i, 'Class Champion: $1'],
  [/^Juara (\d+)$/i, 'Winner #$1'],
  [/^Rincian Penilaian Semua Juri · (.+)$/i, 'All Judges Scoring Breakdown · $1'],
  [/^Penugasan Event Kontes \((\d+) dipilih\)$/i, 'Contest Event Assignments ($1 selected)'],
  [/^Permintaan Penilaian Ulang dari Panitia \(([^)]+)\)$/i, 'Re-evaluation Request from Committee ($1)'],
  [/^Rekap Peringkat Resmi Per Kelas \((.+)\)$/i, 'Official Class Ranking Summary ($1)'],
  [/^Rekap Peringkat Per Kelas \((.+)\)$/i, 'Class Ranking Summary ($1)'],
  [/^Rekap Peringkat Sementara Per Kelas \((.+)\)$/i, 'Provisional Class Ranking Summary ($1)'],
  [/^Membandingkan (\d+) peserta sekelas$/i, 'Comparing $1 entries in the same class'],
  [/^Skor Akhir:\s*([0-9.,]+ \/ 100)$/i, 'Final Score: $1'],
  [/^Poin Akhir:\s*([0-9.,]+ \/ 100)$/i, 'Final Points: $1'],
  [/^(.+?)\s*·\s*Pembeli:\s*(.+)$/i, '$1 · Buyer: $2'],
  [/^Metode:\s*Menunggu pilihan metode$/i, 'Method: Awaiting method selection'],
  [/^Metode:\s*Transfer Bank Penjual$/i, 'Method: Seller Bank Transfer'],
  [/^Metode:\s*Transfer (.+)$/i, 'Method: Transfer $1'],
  [/^Metode:\s*QRIS Penjual$/i, 'Method: Seller QRIS'],
  [/^Metode:\s*QRIS (.+)$/i, 'Method: QRIS $1'],
  [/^a\.n\.\s*(.+)$/i, 'Acc. Holder: $1'],
  [/^Rekening (.+) diaktifkan\.$/i, '$1 account activated.'],
  [/^Rekening (.+) dinonaktifkan\.$/i, '$1 account deactivated.'],
  [/^Pesanan #([A-Z0-9-]+) diterima\.$/i, 'Order #$1 accepted.'],
  [/^Pesanan #([A-Z0-9-]+) ditolak\.$/i, 'Order #$1 rejected.'],
  [/^Status pesanan #([A-Z0-9-]+) diperbarui\.$/i, 'Order #$1 status updated.'],
  [/^Kirim Bukti \((.+)\)$/i, 'Submit Proof ($1)']
];

const originalTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

let currentLang: AppLanguage = 'id';
let observer: MutationObserver | null = null;
let isApplying = false;
let rafId: number | null = null;
const pendingNodes = new Set<Node>();
const pendingAttrElements = new Set<Element>();

function isIgnoredElement(el: Element | null): boolean {
  if (!el) return true;
  return Boolean(el.closest('script, style, noscript, svg, [data-no-translate="true"]'));
}

const translationCache = new Map<string, string>();
const TRANSLATION_CACHE_LIMIT = 2500;

export function translateTextToEnglish(text: string): string {
  const cached = translationCache.get(text);
  if (cached !== undefined) return cached;

  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return text;
  const [, leading, core, trailing] = match;
  if (!core || core.length < 2) return text;
  // Skip pure numbers, currency, ticket/reg codes
  if (/^(Rp[\s0-9.,]+|[0-9.,:%/-]+|GH-[A-Z0-9-]+|REG-[A-Z0-9-]+)$/i.test(core)) {
    return text;
  }

  // Collapse internal newlines/extra spaces for reliable lookup
  const normalized = core.replace(/\s+/g, ' ');

  const exact = EXACT_MAP[normalized] ?? EXACT_MAP[core];
  let result = text;
  if (exact !== undefined) {
    result = `${leading}${exact}${trailing}`;
  } else {
    let translated = normalized;
    for (let i = 0; i < PHRASE_RULES.length; i++) {
      const [re, rep] = PHRASE_RULES[i];
      if (re.test(translated)) {
        re.lastIndex = 0;
        translated = translated.replace(re, rep);
      }
    }
    if (translated !== normalized) {
      result = `${leading}${translated}${trailing}`;
    }
  }

  if (translationCache.size >= TRANSLATION_CACHE_LIMIT) {
    const firstKey = translationCache.keys().next().value;
    if (firstKey !== undefined) translationCache.delete(firstKey);
  }
  translationCache.set(text, result);
  return result;
}

function translateElementAttrsToEnglish(el: Element) {
  if (isIgnoredElement(el)) return;
  let saved = originalAttrMap.get(el);
  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val) continue;
    if (!saved) {
      saved = {};
      originalAttrMap.set(el, saved);
    }
    const prevTranslated = saved[attr] !== undefined ? translateTextToEnglish(saved[attr]) : null;
    if (saved[attr] === undefined || val !== prevTranslated) {
      saved[attr] = val;
    }
    const en = translateTextToEnglish(saved[attr]);
    if (val !== en) {
      el.setAttribute(attr, en);
    }
  }
}

function translateSubtreeToEnglish(root: Node) {
  if (typeof document === 'undefined') return;
  if (root instanceof Element && isIgnoredElement(root)) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || isIgnoredElement(parent)) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_SKIP;
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  let n: Node | null;
  while ((n = walker.nextNode())) {
    const textNode = n as Text;
    const current = textNode.nodeValue ?? '';
    const prevTranslated = originalTextMap.has(textNode)
      ? translateTextToEnglish(originalTextMap.get(textNode)!)
      : null;
    if (!originalTextMap.has(textNode) || current !== prevTranslated) {
      originalTextMap.set(textNode, current);
    }
    const orig = originalTextMap.get(textNode) ?? current;
    const en = translateTextToEnglish(orig);
    if (textNode.nodeValue !== en) {
      textNode.nodeValue = en;
    }
  }

  if (root instanceof Element || root instanceof Document) {
    const container = root instanceof Document ? root.body : root;
    if (!container) return;
    if (container instanceof Element) {
      translateElementAttrsToEnglish(container);
    }
    const descendants = container.querySelectorAll('[placeholder], [title], [aria-label]');
    descendants.forEach((el) => translateElementAttrsToEnglish(el));
  }
}

function restoreSubtreeToIndonesian(root: Node) {
  if (typeof document === 'undefined') return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = walker.nextNode())) {
    const textNode = n as Text;
    const orig = originalTextMap.get(textNode);
    if (orig !== undefined && textNode.nodeValue !== orig) {
      textNode.nodeValue = orig;
    }
  }

  if (root instanceof Element || root instanceof Document) {
    const container = root instanceof Document ? root.body : root;
    if (!container) return;
    if (container instanceof Element) {
      const saved = originalAttrMap.get(container);
      if (saved) {
        for (const attr of TRANSLATABLE_ATTRS) {
          if (saved[attr] !== undefined && container.getAttribute(attr) !== saved[attr]) {
            container.setAttribute(attr, saved[attr]);
          }
        }
      }
    }
    const descendants = container.querySelectorAll('[placeholder], [title], [aria-label]');
    descendants.forEach((el) => {
      const saved = originalAttrMap.get(el);
      if (!saved) return;
      for (const attr of TRANSLATABLE_ATTRS) {
        if (saved[attr] !== undefined && el.getAttribute(attr) !== saved[attr]) {
          el.setAttribute(attr, saved[attr]);
        }
      }
    });
  }
}

function flushPendingTranslations() {
  rafId = null;
  if (currentLang !== 'en' || (pendingNodes.size === 0 && pendingAttrElements.size === 0)) {
    pendingNodes.clear();
    pendingAttrElements.clear();
    return;
  }

  isApplying = true;
  try {
    pendingNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const textNode = node as Text;
        if (!isIgnoredElement(textNode.parentElement)) {
          const current = textNode.nodeValue ?? '';
          const storedOrig = originalTextMap.get(textNode);
          const prevTranslated = storedOrig !== undefined ? translateTextToEnglish(storedOrig) : null;
          let en: string;
          if (storedOrig === undefined || current !== prevTranslated) {
            originalTextMap.set(textNode, current);
            en = translateTextToEnglish(current);
          } else {
            en = prevTranslated!;
          }
          if (textNode.nodeValue !== en) {
            textNode.nodeValue = en;
          }
        }
      } else if (node.isConnected) {
        translateSubtreeToEnglish(node);
      }
    });
    pendingAttrElements.forEach((el) => {
      if (el.isConnected) {
        translateElementAttrsToEnglish(el);
      }
    });
    pendingNodes.clear();
    pendingAttrElements.clear();
    observer?.takeRecords();
  } finally {
    isApplying = false;
  }
}

function startObserver() {
  if (observer || typeof document === 'undefined' || !document.body) return;
  observer = new MutationObserver((mutations) => {
    if (isApplying || currentLang !== 'en') return;
    for (const m of mutations) {
      if (m.type === 'characterData') {
        pendingNodes.add(m.target);
      } else if (m.type === 'childList') {
        m.addedNodes.forEach((n) => pendingNodes.add(n));
      } else if (m.type === 'attributes' && m.target instanceof Element) {
        pendingAttrElements.add(m.target);
      }
    }
    if ((pendingNodes.size > 0 || pendingAttrElements.size > 0) && rafId === null) {
      rafId = window.requestAnimationFrame(flushPendingTranslations);
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['placeholder', 'title', 'aria-label']
  });
}

function stopObserver() {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  pendingNodes.clear();
  pendingAttrElements.clear();
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}

export function getSavedLanguage(): AppLanguage {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
}

export function applyAppLanguage(lang: AppLanguage) {
  currentLang = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}

  if (typeof document === 'undefined' || !document.body) return;

  isApplying = true;
  try {
    if (lang === 'en') {
      document.documentElement.lang = 'en';
      translateSubtreeToEnglish(document.body);
      observer?.takeRecords();
      startObserver();
    } else {
      stopObserver();
      document.documentElement.lang = 'id';
      restoreSubtreeToIndonesian(document.body);
    }
  } finally {
    isApplying = false;
  }
}
