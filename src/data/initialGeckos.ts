import { GeckoItem } from '../types/gecko';

const now = Date.now();

export const INITIAL_GECKOS: GeckoItem[] = [
  {
    id: 'auction-1',
    name: 'Black Night Pure Bloodline High Melanin Grade A+',
    species: 'Leopard Gecko',
    morph: 'Black Night Pure High Melanistic',
    type: 'auction',
    price: 2650000,
    image: '/src/assets/images/gecko_black_night_1792890533676.jpg',
    secondaryImages: [
      '/src/assets/images/hero_gecko_showcase_1792890533014.jpg',
      '/src/assets/images/gecko_tangerine_tornado_1792890535137.jpg'
    ],
    seller: {
      name: 'Rian Gecko Farm',
      farmName: 'Omah Reptile Malang',
      location: 'Malang, Jawa Timur',
      rating: 4.9,
      dealsCount: 142,
      totalSales: 189,
      joinDate: 'Maret 2022',
      specialty: 'Pure Black Night & High Melanistic Specialist',
      bio: 'Breeder berpengalaman 6+ tahun berfokus pada seleksi genetik Black Night kualitas kontes dan indukan prospek.',
      positiveReviewPercent: 99,
      verified: true,
      phone: '081234567890'
    },
    gender: 'TSM (Temp Sexed Male)',
    weight: 48,
    dob: 'Agustus 2024',
    parents: 'Sire: Pure Black Night Dutch Bloodline x Dam: Black Night High Grade',
    diet: 'Dubia, Jangkrik kaldu, Kalsium D3 Repashy rutin 2x seminggu',
    health: {
      tail: 'Utuh & Mulus',
      condition: 'Sehat & Aktif',
      mbd: false,
      enigmaSyndrome: false,
      notes: 'No minus sama sekali. Mata bening, kuku lengkap 20 jari, ekor montok padat.'
    },
    auctionDetails: {
      openBid: 1500000,
      nextBid: 50000,
      buyItNow: 4500000,
      currentBid: 2650000,
      highestBidder: 'GeckoMania_Surabaya',
      endTime: now + 1000 * 60 * 38, // 38 minutes from now
      antiSniperTriggered: false,
      status: 'active',
      bids: [
        { id: 'b1', bidder: 'Reptile_Kediri', amount: 1500000, time: '20 Menit lalu' },
        { id: 'b2', bidder: 'Bandung_Exotics', amount: 1800000, time: '15 Menit lalu' },
        { id: 'b3', bidder: 'Breeder_Jogja', amount: 2200000, time: '8 Menit lalu' },
        { id: 'b4', bidder: 'GeckoMania_Surabaya', amount: 2650000, time: '2 Menit lalu' },
      ]
    },
    description: 'Prospek calon pejantan masa depan! Melanin sangat pekat dari kepala sampai ekor, tanpa corak kuning/putih berlebih. Hasil selective breeding 4 generasi. Siap kirim seluruh pulau Jawa & luar pulau dengan ekspedisi resmi hewan (Kalog/KI8/TIKI ONS).',
    location: 'Malang',
    isStaffPick: true,
    createdAt: now - 3600000 * 2,
  },
  {
    id: 'auction-2',
    name: 'Crested Gecko Lilly White High Cream Quad-Stripe',
    species: 'Crested Gecko',
    morph: 'Lilly White High Dorsal Cream',
    type: 'auction',
    price: 3400000,
    image: '/src/assets/images/gecko_crested_lilly_white_1792890535230.jpg',
    secondaryImages: [
      '/src/assets/images/hero_gecko_showcase_1792890533014.jpg'
    ],
    seller: {
      name: 'Aditya Herp',
      farmName: 'Nusantara Cresties Studio',
      location: 'Bandung, Jawa Barat',
      rating: 5.0,
      dealsCount: 89,
      totalSales: 114,
      joinDate: 'Januari 2023',
      specialty: 'Crested Gecko Lilly White & Extreme Harlequin',
      bio: 'Studio pembiakan Crested Gecko bersertifikat, fokus pada struktur crown kepala lebar dan gen Lilly White grade tinggi.',
      positiveReviewPercent: 100,
      verified: true,
      phone: '085712345678'
    },
    gender: 'Female',
    weight: 38,
    dob: 'April 2024',
    parents: 'Sire: Lilly White Crown lineage x Dam: Extreme Harlequin Red Base',
    diet: 'Pangea Watermelon, Repashy Grubs N Fruit, selingan gutloaded roaches',
    health: {
      tail: 'Utuh & Mulus',
      condition: 'Sehat & Aktif',
      mbd: false,
      enigmaSyndrome: false,
      notes: 'Ekor original (tidak drop tail), sticky pads super lengket, crown lebar mewah.'
    },
    auctionDetails: {
      openBid: 2000000,
      nextBid: 100000,
      buyItNow: 5500000,
      currentBid: 3400000,
      highestBidder: 'JakartaReptileLover',
      endTime: now + 1000 * 60 * 75, // 1 hour 15 mins
      antiSniperTriggered: false,
      status: 'active',
      bids: [
        { id: 'c1', bidder: 'Crestie_Bali', amount: 2000000, time: '1 Jam lalu' },
        { id: 'c2', bidder: 'Bogor_Gecko', amount: 2500000, time: '40 Menit lalu' },
        { id: 'c3', bidder: 'JakartaReptileLover', amount: 3400000, time: '12 Menit lalu' },
      ]
    },
    description: 'Betina siap kimpoi! Punggung putih solid melebar tebal hingga ekor. Pori-pori crown sangat menonjol. Sangat jinak sering handle santai di ruangan ber-AC.',
    location: 'Bandung',
    isStaffPick: true,
    createdAt: now - 3600000 * 4,
  }
];
