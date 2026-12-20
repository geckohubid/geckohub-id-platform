import React, { useState, useEffect, useRef } from 'react';
import { GeckoItem, GeckoSpecies, GeckoGender, SellerInfo } from '../types/gecko';
import { X, Gavel, ShoppingBag, Image as ImageIcon, Check, Upload, Camera, Trash2, Smartphone, FolderOpen } from 'lucide-react';
import { getServerNowMs } from '../utils/serverTime';

interface CreateListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddListing: (newGecko: GeckoItem) => void;
  currentBreeder?: SellerInfo | null;
}

const PRESET_IMAGES = [
  { name: 'Black Night Obsidian', url: '/src/assets/images/gecko_black_night_1792890533676.jpg' },
  { name: 'Tangerine Tornado Neon', url: '/src/assets/images/gecko_tangerine_tornado_1792890535137.jpg' },
  { name: 'Crested Lilly White', url: '/src/assets/images/gecko_crested_lilly_white_1792890535230.jpg' },
  { name: 'White Knight Super Snow', url: '/src/assets/images/gecko_white_knight_1792890535637.jpg' },
  { name: 'Terrarium Showcase Macro', url: '/src/assets/images/hero_gecko_showcase_1792890533014.jpg' },
];

export const CreateListingModal: React.FC<CreateListingModalProps> = ({
  isOpen,
  onClose,
  onAddListing,
  currentBreeder
}) => {
  const [listingType, setListingType] = useState<'auction' | 'marketplace'>('auction');
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<GeckoSpecies>('Leopard Gecko');
  const [morph, setMorph] = useState('');
  const [gender, setGender] = useState<GeckoGender>('Male');
  const [weight, setWeight] = useState<number>(45);
  const [dob, setDob] = useState('Juli 2024');
  const [parents, setParents] = useState('');
  const [diet, setDiet] = useState('Jangkrik, Dubia, Kalsium D3 Repashy');
  const [description, setDescription] = useState('');
  const effectiveFarmName = currentBreeder?.farmName || currentBreeder?.name || 'Omah Reptile Malang';
  const effectiveLocation = currentBreeder?.location || 'Malang, Jawa Timur';
  const [selectedImage, setSelectedImage] = useState(PRESET_IMAGES[0].url);
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [uploadedImages, setUploadedImages] = useState<{ url: string; name: string }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((file) =>
      file.type.startsWith('image/')
    );
    if (files.length === 0) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const raw = typeof event.target?.result === 'string' ? event.target.result : '';
        if (!raw) return;
        const img = new Image();
        img.onload = () => {
          const maxWidth = 1000;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          const compressed = ctx
            ? (ctx.drawImage(img, 0, 0, canvas.width, canvas.height),
              canvas.toDataURL('image/jpeg', 0.82))
            : raw;
          setUploadedImages((prev) => [...prev, { url: compressed, name: file.name }]);
          setCustomImageUrl('');
        };
        img.onerror = () => {
          setUploadedImages((prev) => [...prev, { url: raw, name: file.name }]);
          setCustomImageUrl('');
        };
        img.src = raw;
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  // Auction specific
  const [openBid, setOpenBid] = useState<number>(0);
  const [nextBid, setNextBid] = useState<number>(0);
  const [buyItNow, setBuyItNow] = useState<number>(0);
  const [durationHours, setDurationHours] = useState<number>(24);

  // Marketplace specific
  const [fixedPrice, setFixedPrice] = useState<number>(1250000);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !morph.trim()) return;

    // Validate that BIN is higher than Open Bid if specified
    const validBuyItNow = buyItNow > 0 && buyItNow > openBid ? buyItNow : (buyItNow > 0 ? openBid + (nextBid * 2) : undefined);
    const finalImage = uploadedImages[0]?.url || customImageUrl.trim() || selectedImage;
    const extraImages =
      uploadedImages.length > 1 ? uploadedImages.slice(1).map((item) => item.url) : undefined;
    const now = getServerNowMs();

    const newGecko: GeckoItem = {
      id: `custom-${now}`,
      name: name.trim(),
      species,
      morph: morph.trim(),
      type: listingType,
      price: listingType === 'auction' ? openBid : fixedPrice,
      image: finalImage,
      secondaryImages: extraImages,
      seller: {
        name: currentBreeder?.name || 'Breeder Terverifikasi',
        farmName: effectiveFarmName,
        location: effectiveLocation,
        rating: currentBreeder?.rating || 5.0,
        dealsCount: currentBreeder?.dealsCount || 0,
        verified: currentBreeder?.verified ?? true,
        phone: currentBreeder?.phone || '08123456789',
        bio: currentBreeder?.bio,
        specialty: currentBreeder?.specialty,
        positiveReviewPercent: currentBreeder?.positiveReviewPercent || 100,
        uniqueCode: currentBreeder?.uniqueCode
      },
      gender,
      weight,
      dob,
      parents: parents.trim() || 'Selective Breeder Bloodline',
      diet: diet.trim() || 'Jangkrik pakan utama, kalsium rutin',
      health: {
        tail: 'Utuh & Mulus',
        condition: 'Sehat & Aktif',
        mbd: false,
        enigmaSyndrome: false,
        notes: 'Kondisi prima siap kirim, garansi D.O.A 100% berlaku.'
      },
      description: description.trim() || 'Gecko sehat, makan rakus, rawatan harian teliti, siap jadi calon indukan berkualitas.',
      location: effectiveLocation,
      isStaffPick: false,
      createdAt: now,
      auctionDetails: listingType === 'auction' ? {
        openBid,
        nextBid,
        buyItNow: validBuyItNow,
        currentBid: openBid,
        highestBidder: 'Belum ada',
        endTime: now + durationHours * 3600000,
        bids: [],
        antiSniperTriggered: false,
        status: 'active'
      } : undefined
    };

    onAddListing(newGecko);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              + Lelang/ Marketplace
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Format Selector: Lelang vs Jual Langsung */}
          <div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setListingType('auction')}
                className={`p-3 rounded-xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                  listingType === 'auction'
                    ? 'bg-emerald-950/40 border-emerald-500 text-white'
                    : 'bg-neutral-950/70 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Gavel className={`w-5 h-5 ${listingType === 'auction' ? 'text-emerald-400' : 'text-neutral-500'}`} />
                <div>
                  <div className="text-xs font-bold">Lelang (Auction)</div>
                  <div className="text-[11px] text-neutral-400">Dengan hitung mundur & sistem bidding</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setListingType('marketplace')}
                className={`p-3 rounded-xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                  listingType === 'marketplace'
                    ? 'bg-emerald-950/40 border-emerald-500 text-white'
                    : 'bg-neutral-950/70 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <ShoppingBag className={`w-5 h-5 ${listingType === 'marketplace' ? 'text-emerald-400' : 'text-neutral-500'}`} />
                <div>
                  <div className="text-xs font-bold">Jual Langsung (Marketplace)</div>
                  <div className="text-[11px] text-neutral-400">Harga tetap langsung checkout</div>
                </div>
              </button>
            </div>
          </div>

          {/* Gecko Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-300 block mb-1">Judul *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Black Night Pure Melanin High Grade"
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-300 block mb-1">Spesies *</label>
              <select
                value={species}
                onChange={(e) => setSpecies(e.target.value as GeckoSpecies)}
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Leopard Gecko">Leopard Gecko</option>
                <option value="Crested Gecko">Crested Gecko</option>
                <option value="African Fat Tail">African Fat Tail</option>
                <option value="Tokay Gecko">Tokay Gecko</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-300 block mb-1">Morph Spesifik *</label>
              <input
                type="text"
                required
                value={morph}
                onChange={(e) => setMorph(e.target.value)}
                placeholder="Contoh: Tangerine Tornado / Lilly White"
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-300 block mb-1">Jenis Kelamin (Sex)</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as GeckoGender)}
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-300 block mb-1">Berat (Gram)</label>
              <input
                type="number"
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
                min={5}
                max={150}
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>
          </div>

          {/* Silsilah / Parents Lineage */}
          <div>
            <label className="text-xs font-medium text-neutral-300 block mb-1">Silsilah / Parents Lineage</label>
            <input
              type="text"
              value={parents}
              onChange={(e) => setParents(e.target.value)}
              placeholder="Contoh: Sire: Black Night Dutch x Dam: High Melanin"
              className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Pricing fields depending on mode */}
          {listingType === 'auction' ? (
            <div className="p-3.5 bg-neutral-950 border border-neutral-800 rounded-xl space-y-3">
              <div className="text-xs font-bold text-emerald-400">
                <span>Pengaturan Lelang</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="text-[11px] text-neutral-400 block mb-1">Open Bid (OB) Rp</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={openBid}
                    onChange={(e) => setOpenBid(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs bg-neutral-900 border border-neutral-700 rounded text-emerald-300 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-neutral-400 block mb-1">Kelipatan Bid (KB) Rp</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={nextBid}
                    onChange={(e) => setNextBid(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs bg-neutral-900 border border-neutral-700 rounded text-emerald-300 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-neutral-400 block mb-1">Buy It Now (BIN) Rp</label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={buyItNow}
                    onChange={(e) => setBuyItNow(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs bg-neutral-900 border border-neutral-700 rounded text-emerald-300 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-neutral-400 block mb-1">Durasi Lelang</label>
                  <select
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs bg-neutral-900 border border-neutral-700 rounded text-white"
                  >
                    <option value={1}>1 Jam (Flash)</option>
                    <option value={12}>12 Jam</option>
                    <option value={24}>24 Jam (1 Hari)</option>
                    <option value={48}>48 Jam (2 Hari)</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 bg-neutral-950 border border-neutral-800 rounded-xl">
              <label className="text-xs font-medium text-neutral-300 block mb-1">Harga (IDR) *</label>
              <input
                type="number"
                step={50000}
                required
                value={fixedPrice}
                onChange={(e) => setFixedPrice(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-neutral-900 border border-neutral-700 rounded-lg text-emerald-400 font-mono font-bold focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          {/* Photo Selection - Upload dari Penyimpanan Android */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <span>Foto Hewan</span>
              </label>
            </div>

            {/* Input file tersembunyi yang membuka galeri / file manager Android atau kamera (multi foto) */}
            <input
              ref={fileInputRef}
              id="android-gecko-photo"
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />

            {uploadedImages.length > 0 ? (
              /* Preview Multi-Foto Terupload */
              <div className="rounded-xl border-2 border-emerald-500/70 bg-neutral-950 p-3 space-y-3 shadow-lg">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {uploadedImages.map((imgItem, idx) => (
                    <div
                      key={`${imgItem.name}-${idx}`}
                      className="relative aspect-4/3 rounded-lg overflow-hidden border border-neutral-800 bg-neutral-900 group"
                    >
                      <img
                        src={imgItem.url}
                        alt={imgItem.name || `Foto ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 bg-emerald-500 text-neutral-950 text-[10px] px-1.5 py-0.5 rounded font-bold">
                          Utama
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Hapus foto"
                        className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/75 hover:bg-rose-600 text-white transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-neutral-800/80">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{uploadedImages.length} foto dipilih</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-neutral-950 rounded-lg cursor-pointer transition-colors flex items-center justify-center"
                    >
                      <span>+ Upload foto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadedImages([]);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="px-3 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 text-white border border-red-500/60 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Semua</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Tombol & Dropzone Utama: Ambil dari Galeri Android */
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-emerald-500/50 hover:border-emerald-400 bg-emerald-950/15 hover:bg-emerald-950/30 rounded-xl cursor-pointer transition-all group text-center"
              >
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform mb-2.5">
                  <Upload className="w-6 h-6 text-emerald-400" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-white group-hover:text-emerald-300">
                  Upload Foto
                </span>
                <p className="text-[11px] text-neutral-400 mt-1 max-w-sm">
                  Pilih satu atau beberapa foto di sini untuk membuka file Manager
                </p>
                <div className="mt-3.5 inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 rounded-lg text-xs font-bold shadow-sm">
                  <FolderOpen className="w-4 h-4 text-neutral-950" />
                  <span>Buka Galeri / Penyimpanan HP</span>
                </div>
              </div>
            )}

          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-medium text-neutral-300 block mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan kondisi kesehatan, nafsu makan, kebiasaan shed kulit, dsb..."
              className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <div className="pt-3 border-t border-neutral-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold rounded-lg text-xs sm:text-sm shadow transition-all cursor-pointer"
            >
              Lanjut
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
