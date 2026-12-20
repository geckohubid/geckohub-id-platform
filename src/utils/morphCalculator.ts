export interface GeneOption {
  id: string;
  name: string;
  type: 'recessive' | 'codominant' | 'polygenic';
  category: 'Albino' | 'Eye / Pattern' | 'Snow' | 'Color' | 'Structure' | 'Morph';
  description: string;
}

export type SpeciesType = 'leopard' | 'aft' | 'crested';

export const LEOPARD_GECKO_GENES: GeneOption[] = [
  { id: 'tremper_albino', name: 'Tremper Albino', type: 'recessive', category: 'Albino', description: 'Strain albino paling populer, pigmen hitam berubah kecokelatan/ungu muda.' },
  { id: 'bell_albino', name: 'Bell Albino', type: 'recessive', category: 'Albino', description: 'Mata merah muda dengan bintik cokelat lavender tajam.' },
  { id: 'eclipse', name: 'Eclipse (Mata Solid)', type: 'recessive', category: 'Eye / Pattern', description: 'Mata solid hitam atau ruby (snake eyes / full eclipse).' },
  { id: 'blizzard', name: 'Blizzard (Tanpa Corak)', type: 'recessive', category: 'Eye / Pattern', description: 'Tubuh polos tanpa corak bercak warna putih, kuning pucat, atau abu-abu.' },
  { id: 'murphy_patternless', name: 'Murphy Patternless', type: 'recessive', category: 'Eye / Pattern', description: 'Corak bintik hilang total sejak remaja, menghasilkan warna solid.' },
  { id: 'mack_snow', name: 'Mack Snow', type: 'codominant', category: 'Snow', description: 'Menekan pigmen kuning menjadi putih salju. Homozygot menghasilkan Super Snow.' },
  { id: 'wy', name: 'White & Yellow (W&Y)', type: 'codominant', category: 'Color', description: 'Membuat garis samping (lateral) putih cerah dan kontras dorsal tajam.' },
  { id: 'giant', name: 'Giant (Ukuran Jumbo)', type: 'codominant', category: 'Structure', description: 'Menghasilkan bobot dewasa 80g-100g (Giant) & >110g (Super Giant).' },
  { id: 'black_night', name: 'Black Night (Melanistik)', type: 'polygenic', category: 'Color', description: 'Selective line-bred melanin hitam pekat eksklusif.' },
  { id: 'tangerine', name: 'Tangerine / Carrot Tail', type: 'polygenic', category: 'Color', description: 'Selective line-bred warna oranye menyala dan ekor wortel cabai.' },
];

// Alias for backwards compatibility
export const GECKO_GENES = LEOPARD_GECKO_GENES;

export const AFT_GENES: GeneOption[] = [
  { id: 'whiteout', name: 'Whiteout', type: 'codominant', category: 'Color', description: 'Menghasilkan warna putih dominan di leher samping dan kontras dorsal tinggi. Super homozygous bersifat lethal.' },
  { id: 'oreo', name: 'Oreo (Black & White)', type: 'recessive', category: 'Albino', description: 'Mutasi resesif populer African Fat Tail yang menghasilkan warna monokrom hitam putih pekat.' },
  { id: 'zulu', name: 'Zulu (Arrowhead Pattern)', type: 'recessive', category: 'Eye / Pattern', description: 'Corak motif panah zigzag khas pada punggung, sangat dicari untuk project designer.' },
  { id: 'patternless_aft', name: 'Patternless AFT', type: 'recessive', category: 'Eye / Pattern', description: 'Menghilangkan seluruh corak tutul dan belang menjadi tubuh polos mulus.' },
  { id: 'caramel_albino', name: 'Caramel Albino', type: 'recessive', category: 'Albino', description: 'Strain T+ Albino AFT dengan pigmen cokelat keemasan karamel hangat.' },
  { id: 'amelanistic_aft', name: 'Amelanistic (Amel)', type: 'recessive', category: 'Albino', description: 'Albino murni tanpa pigmen melanin hitam, warna oranye kemerahan lembut.' },
  { id: 'zero', name: 'Zero (Stripe Back)', type: 'recessive', category: 'Eye / Pattern', description: 'Motif garis strip putih tengah lurus sepanjang tulang belakang hingga ekor.' },
  { id: 'ghost_aft', name: 'Ghost (Hypomelanistic)', type: 'recessive', category: 'Color', description: 'Mereduksi pigmen gelap menjadi abu-abu pastel transparan yang anggun.' },
];

export const CRESTED_GENES: GeneOption[] = [
  { id: 'lilly_white', name: 'Lilly White', type: 'codominant', category: 'Color', description: 'Gen dominan mutasi warna putih krem tebal menyala di punggung dan jumbai kepala.' },
  { id: 'axanthic_crestie', name: 'Axanthic', type: 'recessive', category: 'Color', description: 'Menghilangkan pigmen kuning dan merah, menyisakan monokrom abu-abu hitam putih tajam.' },
  { id: 'cappuccino', name: 'Cappuccino', type: 'codominant', category: 'Color', description: 'Warna cokelat kopi gelap pekat; jika disilangkan dengan Lilly White menghasilkan morph impian Frappuccino.' },
  { id: 'super_dalmatian', name: 'Super Dalmatian', type: 'polygenic', category: 'Eye / Pattern', description: 'Bintik hitam tinta pekat (dalmatian spots) padat memenuhi seluruh tubuh.' },
  { id: 'pinstripe', name: 'Full Pinstripe', type: 'polygenic', category: 'Structure', description: 'Dua baris sisik runcing berwarna putih/kuning tanpa putus dari leher hingga pangkal ekor.' },
  { id: 'harlequin', name: 'Extreme Harlequin', type: 'polygenic', category: 'Eye / Pattern', description: 'Corak pola kobaran api kontras tinggi pada tubuh lateral, paha kaki, dan punggung.' },
  { id: 'phantom', name: 'Phantom Pinstripe', type: 'recessive', category: 'Eye / Pattern', description: 'Pola pinstripe terbalik dengan dasar warna dorsal yang lebih gelap daripada sisi tubuh.' },
];

export interface CalculationResult {
  phenotype: string;
  genotype: string;
  percentage: number;
  notes: string;
}

export function calculateOffspring(
  sireGenes: { [key: string]: 'visual' | 'het' | 'none' },
  damGenes: { [key: string]: 'visual' | 'het' | 'none' }
): CalculationResult[] {
  const results: CalculationResult[] = [];

  // 1. Check Mack Snow interaction (Co-dominant)
  const sireSnow = sireGenes['mack_snow'] || 'none';
  const damSnow = damGenes['mack_snow'] || 'none';

  // Check Albino interaction
  const sireAlbino = sireGenes['tremper_albino'] || 'none';
  const damAlbino = damGenes['tremper_albino'] || 'none';

  // Check Eclipse interaction
  const sireEclipse = sireGenes['eclipse'] || 'none';
  const damEclipse = damGenes['eclipse'] || 'none';

  // Polygenic check
  const hasBlackNight = (sireGenes['black_night'] === 'visual') || (damGenes['black_night'] === 'visual');
  const hasTangerine = (sireGenes['tangerine'] === 'visual') || (damGenes['tangerine'] === 'visual');

  if (sireSnow === 'visual' && damSnow === 'visual') {
    results.push({
      phenotype: 'Super Snow (Solid Black Eyes & White Pattern)',
      genotype: 'Homozygous Mack Snow',
      percentage: 25,
      notes: 'Corak tutul halus monokrom dengan mata hitam solid khas Super Snow.'
    });
    results.push({
      phenotype: 'Mack Snow',
      genotype: 'Heterozygous Mack Snow',
      percentage: 50,
      notes: 'Warna dasar putih kekuningan dengan kontras gelap tajam.'
    });
    results.push({
      phenotype: 'Normal / Wild Type',
      genotype: 'Non-Snow',
      percentage: 25,
      notes: 'Corak standar Leopard Gecko tanpa gen salju.'
    });
  } else if ((sireSnow === 'visual' && damSnow === 'none') || (sireSnow === 'none' && damSnow === 'visual')) {
    results.push({
      phenotype: 'Mack Snow',
      genotype: 'Heterozygous Mack Snow (50%)',
      percentage: 50,
      notes: 'Anakan mewarisi satu salinan gen Mack Snow.'
    });
    results.push({
      phenotype: 'Normal / Non-Snow',
      genotype: 'Wild Type (50%)',
      percentage: 50,
      notes: 'Anakan tidak mewarisi gen Mack Snow.'
    });
  }

  // Albino outcome
  if (sireAlbino === 'visual' && damAlbino === 'visual') {
    results.push({
      phenotype: '100% Visual Tremper Albino',
      genotype: 'Tremper Albino Homozygous',
      percentage: 100,
      notes: 'Kedua indukan albino visual, seluruh anakan 100% lahir albino.'
    });
  } else if ((sireAlbino === 'visual' && damAlbino === 'het') || (sireAlbino === 'het' && damAlbino === 'visual')) {
    results.push({
      phenotype: 'Visual Tremper Albino (50%)',
      genotype: 'Homozygous Tremper',
      percentage: 50,
      notes: 'Setengah anakan akan berwujud albino visual.'
    });
    results.push({
      phenotype: 'Normal Het Tremper Albino (50%)',
      genotype: 'Heterozygous 100% Carrier',
      percentage: 50,
      notes: 'Membawa gen albino tersembunyi (100% Het).'
    });
  } else if (sireAlbino === 'visual' && damAlbino === 'none') {
    results.push({
      phenotype: 'Normal 100% Het Tremper Albino',
      genotype: 'Heterozygous Carrier (100%)',
      percentage: 100,
      notes: 'Fenotipe tampak normal namun 100% membawa gen albino untuk generasi berikutnya.'
    });
  } else if (sireAlbino === 'het' && damAlbino === 'het') {
    results.push({
      phenotype: 'Visual Tremper Albino (25%)',
      genotype: 'Homozygous Albino',
      percentage: 25,
      notes: 'Peluang 1 dari 4 telur menetas menjadi visual albino.'
    });
    results.push({
      phenotype: 'Normal 66% Pos Het Tremper (75%)',
      genotype: 'Possible Carrier (50% Het, 25% Non-carrier)',
      percentage: 75,
      notes: 'Tampilan normal dengan kemungkinan 66% sebagai pembawa sifat.'
    });
  }

  // Eclipse outcome
  if (sireEclipse === 'visual' && damEclipse === 'visual') {
    results.push({
      phenotype: 'Visual Eclipse (Solid/Snake Eyes)',
      genotype: 'Eclipse Homozygous',
      percentage: 100,
      notes: 'Mata solid penuh dan hidung/kaki berpigmen putih khas Eclipse.'
    });
  } else if (sireEclipse === 'visual' && sireAlbino === 'visual' && damEclipse === 'visual' && damAlbino === 'visual') {
    results.push({
      phenotype: 'RAPTOR (Tremper Albino Eclipse Ruby Eyes)',
      genotype: 'Albino Eclipse Double Homozygous',
      percentage: 100,
      notes: 'Kombinasi morph legendaris Ron Tremper: Red-eyed Albino Patternless Tremper Orange.'
    });
  }

  // Polygenic lines
  if (hasBlackNight) {
    results.push({
      phenotype: 'Black Night Cross / Polygenic Dark Line',
      genotype: 'Line-Bred Melanistic Trait',
      percentage: 100,
      notes: 'Warna melanin diturunkan secara poligenik bertahap. Tingkat kepekatan bergantung pada seleksi kualitas indukan.'
    });
  }

  if (hasTangerine) {
    results.push({
      phenotype: 'High Tangerine & Carrot Tail Influence',
      genotype: 'Polygenic Carotenoid Accumulation',
      percentage: 100,
      notes: 'Pigmen oranye intensif menyala pada tubuh dan ekor.'
    });
  }

  // If no genes selected
  if (results.length === 0) {
    results.push({
      phenotype: 'Normal / Wild Type Leopard Gecko',
      genotype: 'Standard Genotype',
      percentage: 100,
      notes: 'Tanpa mutasi gen khusus terpilih. Pola tutul alami Leopard Gecko standar.'
    });
  }

  return results;
}

export function calculateAFTOffspring(
  sireGenes: { [key: string]: 'visual' | 'het' | 'none' },
  damGenes: { [key: string]: 'visual' | 'het' | 'none' }
): CalculationResult[] {
  const results: CalculationResult[] = [];

  const sireWhiteout = sireGenes['whiteout'] || 'none';
  const damWhiteout = damGenes['whiteout'] || 'none';

  const sireOreo = sireGenes['oreo'] || 'none';
  const damOreo = damGenes['oreo'] || 'none';

  const sireZulu = sireGenes['zulu'] || 'none';
  const damZulu = damGenes['zulu'] || 'none';

  const sireCaramel = sireGenes['caramel_albino'] || 'none';
  const damCaramel = damGenes['caramel_albino'] || 'none';

  // Whiteout combinations
  if (sireWhiteout === 'visual' && damWhiteout === 'visual') {
    results.push({
      phenotype: 'Whiteout African Fat Tail',
      genotype: 'Heterozygous Whiteout',
      percentage: 50,
      notes: 'Anakan Whiteout visual dengan pigmentasi dorsal cerah kontras tinggi.'
    });
    results.push({
      phenotype: 'Normal / Wild Type AFT',
      genotype: 'Non-Whiteout',
      percentage: 25,
      notes: 'Anakan motif standar African Fat Tail tanpa mutasi Whiteout.'
    });
    results.push({
      phenotype: 'Super Whiteout (Lethal Embryonic)',
      genotype: 'Homozygous Whiteout (Lethal)',
      percentage: 25,
      notes: 'Catatan genetika: Mutasi Super Whiteout homozigot umumnya lethal (tidak dianjurkan cross sesama Whiteout).'
    });
  } else if ((sireWhiteout === 'visual' && damWhiteout === 'none') || (sireWhiteout === 'none' && damWhiteout === 'visual')) {
    results.push({
      phenotype: 'Whiteout African Fat Tail',
      genotype: 'Heterozygous Whiteout (50%)',
      percentage: 50,
      notes: '50% anakan mewarisi gen Whiteout dengan corak lateral putih khas AFT.'
    });
    results.push({
      phenotype: 'Normal / Wild Type AFT',
      genotype: 'Standard AFT Genotype (50%)',
      percentage: 50,
      notes: '50% anakan berpenampilan normal tanpa gen Whiteout.'
    });
  }

  // Oreo combinations
  if (sireOreo === 'visual' && damOreo === 'visual') {
    results.push({
      phenotype: '100% Visual Oreo AFT',
      genotype: 'Homozygous Oreo',
      percentage: 100,
      notes: 'Seluruh anakan dipastikan 100% lahir berpenampilan Visual Oreo (hitam-putih monokrom pekat).'
    });
  } else if ((sireOreo === 'visual' && damOreo === 'het') || (sireOreo === 'het' && damOreo === 'visual')) {
    results.push({
      phenotype: 'Visual Oreo AFT (50%)',
      genotype: 'Homozygous Oreo',
      percentage: 50,
      notes: 'Setengah populasi anakan berfenotipe Visual Oreo.'
    });
    results.push({
      phenotype: 'Normal 100% Het Oreo (50%)',
      genotype: 'Heterozygous Oreo Carrier',
      percentage: 50,
      notes: 'Tampilan normal namun 100% mewarisi gen pembawa sifat Oreo.'
    });
  } else if (sireOreo === 'visual' && damOreo === 'none') {
    results.push({
      phenotype: 'Normal 100% Het Oreo AFT',
      genotype: 'Heterozygous Oreo Carrier (100%)',
      percentage: 100,
      notes: 'Fenotipe tampak normal, siap diproyeksikan untuk F2 menghasilkan visual Oreo.'
    });
  } else if (sireOreo === 'het' && damOreo === 'het') {
    results.push({
      phenotype: 'Visual Oreo AFT (25%)',
      genotype: 'Homozygous Oreo',
      percentage: 25,
      notes: 'Peluang 25% menetas menjadi visual Oreo monokrom.'
    });
    results.push({
      phenotype: 'Normal 66% Het Oreo (75%)',
      genotype: 'Possible Oreo Carrier',
      percentage: 75,
      notes: 'Fenotipe normal dengan 66% probabilitas pembawa gen Oreo.'
    });
  }

  // Whiteout + Oreo combo
  const hasWhiteoutVisual = (sireWhiteout === 'visual' || damWhiteout === 'visual');
  const bothOreoVisual = (sireOreo === 'visual' && damOreo === 'visual');
  if (hasWhiteoutVisual && bothOreoVisual) {
    results.unshift({
      phenotype: 'Whiteout Oreo (Extreme Designer AFT)',
      genotype: 'Heterozygous Whiteout + Homozygous Oreo',
      percentage: 50,
      notes: 'Kombinasi morph teratas African Fat Tail dengan kontras putih bersih dan hitam legam.'
    });
  }

  // Zulu combinations
  if (sireZulu === 'visual' && damZulu === 'visual') {
    results.push({
      phenotype: '100% Visual Zulu AFT',
      genotype: 'Homozygous Zulu',
      percentage: 100,
      notes: 'Seluruh anakan memiliki motif panah zigzag khas Zulu.'
    });
  } else if (sireZulu === 'visual' || damZulu === 'visual') {
    results.push({
      phenotype: 'Normal 100% Het Zulu AFT',
      genotype: 'Heterozygous Zulu Carrier',
      percentage: 100,
      notes: 'Anakan membawa gen motif zigzag Zulu tersembunyi.'
    });
  }

  // Caramel Albino
  if (sireCaramel === 'visual' && damCaramel === 'visual') {
    results.push({
      phenotype: '100% Visual Caramel Albino AFT',
      genotype: 'Homozygous Caramel Albino',
      percentage: 100,
      notes: 'Warna cokelat madu karamel cerah dengan mata ruby glow.'
    });
  }

  // Default if empty
  if (results.length === 0) {
    results.push({
      phenotype: 'Normal / Wild Type African Fat Tail (AFT)',
      genotype: 'Standard AFT Genotype',
      percentage: 100,
      notes: 'Tanpa mutasi gen terpilih. Memiliki corak belang cokelat tanah alami khas African Fat Tail.'
    });
  }

  return results;
}

export function calculateCrestedOffspring(
  sireGenes: { [key: string]: 'visual' | 'het' | 'none' },
  damGenes: { [key: string]: 'visual' | 'het' | 'none' }
): CalculationResult[] {
  const results: CalculationResult[] = [];

  const sireLilly = sireGenes['lilly_white'] || 'none';
  const damLilly = damGenes['lilly_white'] || 'none';

  const sireCap = sireGenes['cappuccino'] || 'none';
  const damCap = damGenes['cappuccino'] || 'none';

  const sireAxanthic = sireGenes['axanthic_crestie'] || 'none';
  const damAxanthic = damGenes['axanthic_crestie'] || 'none';

  const hasSuperDalmatian = (sireGenes['super_dalmatian'] === 'visual') || (damGenes['super_dalmatian'] === 'visual');
  const hasPinstripe = (sireGenes['pinstripe'] === 'visual') || (damGenes['pinstripe'] === 'visual');

  // Lilly White x Cappuccino => Frappuccino interaction!
  if ((sireLilly === 'visual' && damCap === 'visual') || (sireCap === 'visual' && damLilly === 'visual')) {
    results.push({
      phenotype: 'Frappuccino Crested Gecko (Holy Grail Morph)',
      genotype: 'Lilly White + Cappuccino Complex',
      percentage: 25,
      notes: 'Morph legendaris dengan corak putih susu creamy di atas dasar warna cappuccino kelam.'
    });
    results.push({
      phenotype: 'Lilly White Crested',
      genotype: 'Heterozygous Lilly White',
      percentage: 25,
      notes: 'Warna putih cerah dorsal dan jumbai samping tebal.'
    });
    results.push({
      phenotype: 'Cappuccino Crested',
      genotype: 'Heterozygous Cappuccino',
      percentage: 25,
      notes: 'Dasar warna cokelat kopi gelap berkarakter.'
    });
    results.push({
      phenotype: 'Normal / Wild Type Crested',
      genotype: 'Wild Type Non-Mutant',
      percentage: 25,
      notes: 'Anakan dengan corak standar Crested Gecko.'
    });
  } else {
    // Normal Lilly White pairing
    if (sireLilly === 'visual' && damLilly === 'visual') {
      results.push({
        phenotype: 'Lilly White Crested',
        genotype: 'Heterozygous Lilly White',
        percentage: 50,
        notes: 'Anakan visual Lilly White dorsal putih menyala.'
      });
      results.push({
        phenotype: 'Normal / Wild Type Crested',
        genotype: 'Standard Genotype',
        percentage: 25,
        notes: 'Anakan standar tanpa gen Lilly White.'
      });
      results.push({
        phenotype: 'Super Lilly White (Lethal Embryonic)',
        genotype: 'Homozygous Lilly White (Lethal)',
        percentage: 25,
        notes: 'Peringatan genetika breeder: Homozygot Super Lilly White bersifat lethal.'
      });
    } else if ((sireLilly === 'visual' && damLilly === 'none') || (sireLilly === 'none' && damLilly === 'visual')) {
      results.push({
        phenotype: 'Lilly White Crested',
        genotype: 'Heterozygous Lilly White (50%)',
        percentage: 50,
        notes: '50% anakan mewarisi mutasi Lilly White bersisik putih bersih.'
      });
      results.push({
        phenotype: 'Normal / Wild Type Crested',
        genotype: 'Standard Genotype (50%)',
        percentage: 50,
        notes: '50% anakan berpenampilan Crested Gecko standar.'
      });
    }

    // Cappuccino pairing
    if (sireCap === 'visual' && damCap === 'visual') {
      results.push({
        phenotype: 'Super Cappuccino (Luwac Crested)',
        genotype: 'Homozygous Cappuccino',
        percentage: 25,
        notes: 'Morph langka dengan tampilan transparan gelap khas Super Cappuccino (Luwac).'
      });
      results.push({
        phenotype: 'Cappuccino Crested',
        genotype: 'Heterozygous Cappuccino',
        percentage: 50,
        notes: 'Fenotipe Cappuccino cokelat gelap elegan.'
      });
      results.push({
        phenotype: 'Normal Crested',
        genotype: 'Wild Type',
        percentage: 25,
        notes: 'Anakan standar non-cappuccino.'
      });
    } else if ((sireCap === 'visual' && damCap === 'none') || (sireCap === 'none' && damCap === 'visual')) {
      results.push({
        phenotype: 'Cappuccino Crested',
        genotype: 'Heterozygous Cappuccino (50%)',
        percentage: 50,
        notes: 'Setengah populasi anakan mewarisi gen mutasi Cappuccino.'
      });
      results.push({
        phenotype: 'Normal Crested',
        genotype: 'Standard Genotype (50%)',
        percentage: 50,
        notes: 'Setengah populasi anakan berpenampilan standar.'
      });
    }
  }

  // Axanthic (Recessive)
  if (sireAxanthic === 'visual' && damAxanthic === 'visual') {
    results.push({
      phenotype: '100% Visual Axanthic Crested',
      genotype: 'Homozygous Axanthic',
      percentage: 100,
      notes: 'Warna monokrom murni hitam, putih, dan abu-abu tanpa pigmen kuning/merah.'
    });
  } else if ((sireAxanthic === 'visual' && damAxanthic === 'het') || (sireAxanthic === 'het' && damAxanthic === 'visual')) {
    results.push({
      phenotype: 'Visual Axanthic Crested (50%)',
      genotype: 'Homozygous Axanthic',
      percentage: 50,
      notes: 'Peluang 50% menetas menjadi Visual Axanthic monokrom.'
    });
    results.push({
      phenotype: 'Normal 100% Het Axanthic (50%)',
      genotype: 'Heterozygous Axanthic Carrier',
      percentage: 50,
      notes: 'Tampilan luar normal membawa gen Axanthic 100% carrier.'
    });
  } else if (sireAxanthic === 'visual' && damAxanthic === 'none') {
    results.push({
      phenotype: 'Normal 100% Het Axanthic Crested',
      genotype: 'Heterozygous Axanthic Carrier (100%)',
      percentage: 100,
      notes: 'Anakan berfenotipe normal dengan garansi 100% Het Axanthic carrier.'
    });
  }

  // Line-bred traits
  if (hasSuperDalmatian) {
    results.push({
      phenotype: 'High Dalmatian / Super Dalmatian Trait',
      genotype: 'Polygenic Inky Spots Accumulation',
      percentage: 100,
      notes: 'Penurunan bintik hitam tinta pekat secara poligenik yang bertambah seiring usia.'
    });
  }

  if (hasPinstripe) {
    results.push({
      phenotype: 'Full / Quad Pinstripe Structure',
      genotype: 'Structural Scale Trait',
      percentage: 100,
      notes: 'Jajaran sisik pin lurus putih tegas membentang sepanjang tulang belakang.'
    });
  }

  // Default if empty
  if (results.length === 0) {
    results.push({
      phenotype: 'Normal / Wild Type Crested Gecko',
      genotype: 'Standard Correlophus ciliatus',
      percentage: 100,
      notes: 'Tanpa mutasi gen khusus terpilih. Pola dorsal standar alami Crested Gecko.'
    });
  }

  return results;
}
