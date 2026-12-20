import React, { useState, useEffect, useRef } from 'react';
import { CartItem, SellerInfo, isGeckoSold } from '../types/gecko';
import { UserAccount } from '../types/user';
import { X, Trash2 } from 'lucide-react';
import { 
  getActiveRekberTransaction, 
  saveActiveRekberTransaction, 
  generateNewAuctionInvoiceId,
  RekberTransaction 
} from '../utils/rekberStorage';
import { resolveUserId } from '../utils/transactionMonitoring';
import {
  BiteshipArea,
  BiteshipCourierRate,
  buildMergedCourierList,
  DEFAULT_EXPEDITION_COURIERS,
  fetchBiteshipRates,
  formatShortCourierLabel
} from '../utils/biteshipShipping';
import { BiteshipAreaInput } from './BiteshipAreaInput';
import { calculateRekberPaymentTotals } from '../utils/rekberPricing';
import { MarketplacePaymentPanel } from './MarketplacePaymentPanel';

interface CartAndCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (geckoId: string, delta: number) => void;
  onRemoveItem: (geckoId: string) => void;
  onClearCart: () => void;
  users?: UserAccount[];
  currentBreeder?: SellerInfo | null;
}

export type ShippingOption = BiteshipCourierRate;

export const CartAndCheckoutModal: React.FC<CartAndCheckoutModalProps> = ({
  isOpen,
  onClose,
  cart,
  onRemoveItem,
  onClearCart,
  users = [],
  currentBreeder = null
}) => {
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [doaAgreed, setDoaAgreed] = useState(true);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);
  const draftOrderIdRef = useRef<string>(generateNewAuctionInvoiceId());

  // Rekber active transaction state (tersambung dengan Panel Admin)
  const [activeTx, setActiveTx] = useState<RekberTransaction>(() => getActiveRekberTransaction());

  // Listen to updates from Admin Panel
  useEffect(() => {
    const handleTxUpdate = (e: any) => {
      if (e.detail) {
        setActiveTx(e.detail);
      }
    };
    window.addEventListener('rekber_tx_updated', handleTxUpdate);
    return () => window.removeEventListener('rekber_tx_updated', handleTxUpdate);
  }, []);

  // State Pilihan Ongkir & Kalkulator Cek Ongkir (Murni Biteship API)
  const [selectedShipping, setSelectedShipping] = useState<ShippingOption | null>(DEFAULT_EXPEDITION_COURIERS[0]);

  // Wilayah Asal & Tujuan
  const defaultOrigin = cart[0]?.gecko?.seller?.location || cart[0]?.gecko?.location || '';
  const [originText, setOriginText] = useState(defaultOrigin);
  const [originArea, setOriginArea] = useState<BiteshipArea | null>(null);
  const [destText, setDestText] = useState('');
  const [destArea, setDestArea] = useState<BiteshipArea | null>(null);
  const [weightGrams, setWeightGrams] = useState<string>('1000');
  const [availableRates, setAvailableRates] = useState<ShippingOption[]>([]);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const numericWeight = Math.round(Number(weightGrams) || 0);
  const hasShippingInputs = Boolean(
    (originText.trim() || originArea?.id) &&
      (destText.trim() || destArea?.id) &&
      numericWeight > 0 &&
      cart.length > 0
  );

  useEffect(() => {
    if (!hasShippingInputs) {
      setAvailableRates([]);
      setRatesError(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsCalculating(true);
      setRatesError(null);

      const totalQty = cart.reduce((s, item) => s + item.quantity, 0) || 1;
      const perUnitGrams = Math.max(1, Math.round(numericWeight / totalQty));

      const items = cart.map((item) => ({
        name: item.gecko.name,
        description: `${item.gecko.morph} · ${item.gecko.species}`,
        value: Math.max(0, Math.round(item.gecko.price)),
        weight: perUnitGrams,
        quantity: item.quantity
      }));

      const res = await fetchBiteshipRates({
        origin: originText.trim(),
        destination: destText.trim(),
        origin_area_id: originArea?.id,
        origin_area_name: originArea?.name,
        destination_area_id: destArea?.id,
        destination_area_name: destArea?.name,
        items
      });

      if (cancelled) return;
      setIsCalculating(false);

      if (res.success && Array.isArray(res.rates) && res.rates.length > 0) {
        setAvailableRates(res.rates);
        setRatesError(null);
        const merged = buildMergedCourierList(res.rates);
        setSelectedShipping((prev) => {
          if (prev) {
            const match = merged.find((c) => c.id === prev.id && c.price > 0);
            if (match) return match;
          }
          return merged.find((c) => c.price > 0) || res.rates![0];
        });
      } else {
        setAvailableRates([]);
        const cleanErr = res.error && !/daily\s*limit|limit\s*exceeded/i.test(res.error) ? res.error : null;
        setRatesError(cleanErr);
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    originText,
    originArea?.id,
    originArea?.name,
    destText,
    destArea?.id,
    destArea?.name,
    weightGrams,
    numericWeight,
    hasShippingInputs,
    cart
  ]);

  if (!isOpen) return null;

  const displayedRates = buildMergedCourierList(availableRates);
  const activeRate =
    (selectedShipping && displayedRates.find((r) => r.id === selectedShipping.id)) ||
    displayedRates[0] ||
    null;

  const rawSubtotal = cart.reduce((sum, item) => sum + item.gecko.price * item.quantity, 0);
  const rawShippingFee = cart.length > 0 && activeRate ? activeRate.price : 0;
  // Satu sumber perhitungan nominal untuk Rincian, Halaman Pembayaran, dan Admin
  const checkoutPricing = calculateRekberPaymentTotals({
    subtotal: rawSubtotal,
    shippingFee: rawShippingFee,
    rekberFee: 0,
    serviceFee: 0
  });
  const subtotal = checkoutPricing.subtotal;
  const shippingFee = checkoutPricing.shippingFee;
  const grandTotal = checkoutPricing.totalAmount;

  // Format pesan WhatsApp terhubung ke nomor WhatsApp seller dengan format chat rapi
  const sellerPhoneClean = (cart[0]?.gecko?.seller?.phone || '08123456789').replace(/\D/g, '').replace(/^0/, '62');
  const sellerName = cart[0]?.gecko?.seller?.name || 'Seller';
  const sellerFarm = cart[0]?.gecko?.seller?.farmName || '';

  const itemsListText = cart
    .map(i => `• ${i.gecko.name} (${i.gecko.morph}) x${i.quantity} - Rp ${i.gecko.price.toLocaleString('id-ID')}`)
    .join('\n');

  const waMessage = 
    `Halo Mas ${sellerName} ${sellerFarm ? `(${sellerFarm})` : ''}, saya ingin memesan gecko dari GeckoHub:\n\n` +
    `*Daftar Pesanan:*\n${itemsListText}\n\n` +
    `*Informasi Pembeli:*\n` +
    `• Nama: ${buyerName || 'Pembeli GeckoHub'}\n` +
    `• No. HP: ${buyerPhone || '-'}\n` +
    `• Alamat / Tujuan: ${buyerAddress || destText}\n\n` +
    `*Ekspedisi & Biaya:*\n` +
    `• Ekspedisi: ${activeRate ? activeRate.courier : 'Belum dipilih'}\n` +
    `• Subtotal Gecko: Rp ${subtotal.toLocaleString('id-ID')}\n` +
    `• Ongkos Kirim: Rp ${shippingFee.toLocaleString('id-ID')}\n` +
    `• Total Pembayaran: Rp ${grandTotal.toLocaleString('id-ID')}\n\n` +
    `Apakah pesanan ini siap untuk diproses? Terima kasih!`;

  const waUrl = `https://wa.me/${sellerPhoneClean}?text=${encodeURIComponent(waMessage)}`;

  const buildMarketplaceTransaction = (orderId: string): RekberTransaction => {
    const resolvedSellerId = resolveUserId(
      undefined,
      [cart[0]?.gecko?.seller?.uniqueCode, sellerFarm, sellerName, cart[0]?.gecko?.seller?.phone],
      users
    ) || undefined;
    const resolvedBuyerId = resolveUserId(
      undefined,
      [
        currentBreeder?.uniqueCode,
        currentBreeder?.farmName,
        currentBreeder?.name,
        buyerName,
        buyerPhone
      ],
      users
    ) || undefined;

    const nowIso = new Date().toISOString();
    return {
      orderId,
      transactionId: `TRX-${orderId}`,
      step: 1, // Dimulai dari 1: Belum Bayar
      sourceType: 'marketplace',
      status: 'unpaid',
      sellerOrderStatus: 'waiting_payment',
      sellerId: resolvedSellerId,
      buyerId: resolvedBuyerId,
      totalAmount: grandTotal,
      subtotal,
      shippingFee,
      rekberFee: checkoutPricing.rekberFee,
      serviceFee: checkoutPricing.serviceFee,
      buyerName: buyerName.trim() || currentBreeder?.name || 'Kolektor GeckoHub',
      buyerPhone: buyerPhone.trim() || currentBreeder?.phone || '08123456789',
      buyerAddress: buyerAddress.trim() || destText,
      courier: activeRate?.courier || 'Belum dipilih',
      service: activeRate?.service || '-',
      geckoNames: cart.map(i => i.gecko.name),
      sellerName,
      sellerFarmName: sellerFarm,
      sellerPhone: cart[0]?.gecko?.seller?.phone || '',
      createdAt: nowIso,
      updatedAt: nowIso
    };
  };

  const hasSoldItemsInCart = cart.some(
    (item) => item.gecko.type === 'marketplace' && isGeckoSold(item.gecko)
  );

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || hasSoldItemsInCart) return;
    const orderId = draftOrderIdRef.current || generateNewAuctionInvoiceId();
    const newTx = buildMarketplaceTransaction(orderId);

    saveActiveRekberTransaction(newTx);
    setActiveTx(newTx);
    setOrderSuccess(orderId);
    draftOrderIdRef.current = generateNewAuctionInvoiceId();
    onClearCart();
  };

  const handleRecordMarketplaceWhatsApp = (e: React.MouseEvent) => {
    if (cart.length === 0 || hasSoldItemsInCart) {
      e.preventDefault();
      return;
    }
    const orderId = draftOrderIdRef.current || generateNewAuctionInvoiceId();
    const newTx = buildMarketplaceTransaction(orderId);
    saveActiveRekberTransaction(newTx);
    setActiveTx(newTx);
  };

  const invoicePricing = calculateRekberPaymentTotals({
    subtotal: activeTx.subtotal,
    shippingFee: activeTx.shippingFee,
    rekberFee: activeTx.rekberFee,
    serviceFee: activeTx.serviceFee || 0
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Ganti jadi Keranjang Saya & Hapus subtitle DOA */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {orderSuccess ? `Invoice #${orderSuccess}` : 'Keranjang Saya'}
            </h2>
          </div>
          <button
            onClick={() => {
              setOrderSuccess(null);
              onClose();
            }}
            aria-label="Tutup Keranjang"
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* HALAMAN INVOICE SETELAH KLIK BAYAR */}
        {orderSuccess ? (
          <div className="p-6 text-center space-y-5 max-h-[80vh] overflow-y-auto">
            {/* Rincian Pembayaran Terpadu */}
            <div className="p-4 bg-neutral-950 border border-emerald-500/30 rounded-2xl max-w-xl mx-auto space-y-2 text-left text-xs">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                <span className="font-bold text-emerald-400">Rincian Pembayaran</span>
              </div>
              <div className="flex justify-between gap-3 text-neutral-400">
                <span>Subtotal Gecko</span>
                <span className="font-mono text-neutral-200 tabular-nums whitespace-nowrap shrink-0">
                  Rp {invoicePricing.subtotal.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-neutral-400">
                <span>
                  Ongkos Kirim{' '}
                  {activeTx.courier && activeTx.courier !== 'Belum dipilih'
                    ? `(${formatShortCourierLabel({ courier: activeTx.courier, service: activeTx.service, courierCode: '' })})`
                    : ''}
                </span>
                <span className="font-mono text-neutral-200 tabular-nums whitespace-nowrap shrink-0">
                  Rp {invoicePricing.shippingFee.toLocaleString('id-ID')}
                </span>
              </div>
              {invoicePricing.rekberFee > 0 && (
                <div className="flex justify-between gap-3 text-neutral-400">
                  <span>Biaya Rekber</span>
                  <span className="font-mono text-neutral-200 tabular-nums whitespace-nowrap shrink-0">
                    Rp {invoicePricing.rekberFee.toLocaleString('id-ID')}
                  </span>
                </div>
              )}
              {invoicePricing.serviceFee > 0 && (
                <div className="flex justify-between gap-3 text-neutral-400">
                  <span>Biaya Layanan</span>
                  <span className="font-mono text-neutral-200 tabular-nums whitespace-nowrap shrink-0">
                    Rp {invoicePricing.serviceFee.toLocaleString('id-ID')}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-3 text-sm font-bold text-white">
                <span className="whitespace-nowrap">Total Pembayaran</span>
                <span className="font-mono text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
                  Rp {invoicePricing.totalAmount.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            {/* Metode Pembayaran Otomatis Penjual: QRIS & Transfer Bank */}
            <MarketplacePaymentPanel
              transaction={{
                ...activeTx,
                transactionId: activeTx.transactionId || `TRX-${activeTx.orderId}`,
                sourceType: 'marketplace',
                subtotal: invoicePricing.subtotal,
                shippingFee: invoicePricing.shippingFee,
                rekberFee: 0,
                serviceFee: invoicePricing.serviceFee,
                totalAmount: invoicePricing.totalAmount
              }}
              sellerPhone={activeTx.sellerPhone || cart[0]?.gecko?.seller?.phone}
              onTransactionUpdated={(updated) => setActiveTx(updated)}
            />
          </div>
        ) : cart.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-neutral-400">Keranjang belanja Anda masih kosong.</p>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-emerald-600 text-white font-semibold rounded-lg text-xs hover:bg-emerald-500 transition-colors cursor-pointer"
            >
              Jelajahi Gecko
            </button>
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Daftar Gecko */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
                Daftar Gecko ({cart.length})
              </div>
              {hasSoldItemsInCart && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 font-semibold">
                  Terdapat produk berstatus SOLD di keranjang Anda. Hapus produk SOLD tersebut untuk melanjutkan pembelian.
                </div>
              )}
              {cart.map((item) => {
                const itemSold = item.gecko.type === 'marketplace' && isGeckoSold(item.gecko);
                return (
                <div
                  key={item.gecko.id}
                  className={`p-3 bg-neutral-950 border rounded-xl flex items-center gap-3 ${
                    itemSold ? 'border-red-500/50' : 'border-neutral-800'
                  }`}
                >
                  <div className="relative w-16 h-16 shrink-0">
                    {item.gecko.image && item.gecko.image.trim() ? (
                      <img
                        src={item.gecko.image}
                        alt={item.gecko.name}
                        className="w-16 h-16 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-neutral-900 border border-neutral-800" />
                    )}
                    {itemSold && (
                      <span
                        data-no-translate="true"
                        className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-extrabold uppercase shadow"
                      >
                        SOLD
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-white truncate">{item.gecko.name}</h4>
                    <div className="text-[11px] text-neutral-400 mt-0.5">
                      <span>{item.gecko.morph}</span> · <span>{item.gecko.gender}</span>
                    </div>
                    <div className="text-xs font-mono font-bold text-emerald-400 mt-1 tabular-nums">
                      Rp {item.gecko.price.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.gecko.id)}
                    className="p-1.5 text-neutral-500 hover:text-rose-400 transition-colors cursor-pointer"
                    title="Hapus"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                );
              })}
            </div>

            {/* Informasi Penerima */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-neutral-300 block">Informasi Penerima</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Nama Lengkap Penerima"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  className="px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="tel"
                  required
                  placeholder="Nomor WhatsApp (Aktif)"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  className="px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <textarea
                rows={2}
                required
                placeholder="Alamat Lengkap / Nama Stasiun Tujuan Kalog (Kota, Kecamatan, Kode Pos)..."
                value={buyerAddress}
                onChange={(e) => {
                  setBuyerAddress(e.target.value);
                  if (e.target.value.trim().length > 3) {
                    setDestText(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-white focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            {/* Pilihan Layanan & Ongkir */}
            <div className="p-4 sm:p-5 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-3.5 shadow-lg">
              <div className="flex items-center justify-between gap-2 text-xs pb-2.5 border-b border-neutral-800">
                <div className="text-emerald-400 font-bold">
                  <span>Pilihan Layanan &amp; Ongkir :</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <BiteshipAreaInput
                  label="Wilayah Asal"
                  value={originText}
                  selectedArea={originArea}
                  onTextChange={setOriginText}
                  onSelectArea={setOriginArea}
                  placeholder="Contoh: Surabaya"
                  labelClassName="block text-xs font-medium text-neutral-400 mb-1"
                  inputClassName="w-full px-3.5 py-1.5 text-xs sm:text-sm rounded-full border bg-neutral-950 border-white/80 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400"
                />

                <BiteshipAreaInput
                  label="Wilayah Tujuan"
                  value={destText}
                  selectedArea={destArea}
                  onTextChange={setDestText}
                  onSelectArea={setDestArea}
                  placeholder="Contoh: Jakarta"
                  labelClassName="block text-xs font-medium text-neutral-400 mb-1"
                  inputClassName="w-full px-3.5 py-1.5 text-xs sm:text-sm rounded-full border bg-neutral-950 border-white/80 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400"
                />

                <div>
                  <label className="block text-xs font-medium text-neutral-400 mb-1">
                    Berat Barang (gram)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    placeholder="Contoh: 1000"
                    className="w-full px-3.5 py-1.5 text-xs sm:text-sm rounded-full border bg-neutral-950 border-white/80 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400 font-mono"
                  />
                </div>
              </div>

              {/* Daftar Layanan */}
              <div className="pt-1 space-y-2.5">
                {isCalculating && (
                  <div className="flex justify-end">
                    <span className="text-[10px] text-emerald-400 font-semibold shrink-0">
                      Mengecek ongkir...
                    </span>
                  </div>
                )}

                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
                  {displayedRates.map((rate) => {
                    const isSelected = activeRate?.id === rate.id;
                    return (
                      <div
                        key={rate.id}
                        onClick={() => setSelectedShipping(rate)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-neutral-900 border-emerald-500 shadow-sm'
                            : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-white">{rate.courier}</span>
                          </div>
                          {rate.etd && rate.etd !== '-' && (
                            <p className="text-[11px] text-neutral-400 leading-snug">
                              Estimasi: {rate.etd}
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0 pl-2">
                          <div className="text-sm font-mono font-bold text-white">
                            {rate.price > 0 ? `Rp ${rate.price.toLocaleString('id-ID')}` : 'Rp -'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {ratesError && hasShippingInputs && (
                  <div className="p-2.5 rounded-xl bg-rose-950/30 border border-rose-500/40 text-[11px] text-rose-200">
                    {ratesError}
                  </div>
                )}
              </div>
            </div>

            {/* Checkbox Garansi D.O.A 100% */}
            <label className="flex items-start gap-2 p-3 bg-neutral-950 border border-neutral-800 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                required
                checked={doaAgreed}
                onChange={(e) => setDoaAgreed(e.target.checked)}
                className="mt-0.5 rounded border-neutral-700 text-emerald-500 focus:ring-0 cursor-pointer"
              />
              <span className="text-[11px] text-neutral-300 leading-relaxed text-justify">
                Saya menyetujui ketentuan <strong>Garansi D.O.A (Death on Arrival) 100%</strong> dengan kewajiban merekam video unboxing paket tanpa jeda sejak lakban dibuka.
              </span>
            </label>

            {/* Ringkasan: Subtotal Gecko, Ongkos Kirim, Total Pembayaran */}
            <div className="p-4 bg-neutral-950 rounded-xl border border-neutral-800 text-xs space-y-1.5">
              <div className="flex justify-between gap-3 text-neutral-400">
                <span>Subtotal Gecko</span>
                <span className="font-mono tabular-nums whitespace-nowrap shrink-0">Rp {subtotal.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between gap-3 text-neutral-400">
                <span>
                  Ongkos Kirim{' '}
                  {activeRate ? `(${formatShortCourierLabel(activeRate)})` : ''}
                </span>
                <span className="font-mono tabular-nums text-white font-semibold whitespace-nowrap shrink-0">
                  Rp {shippingFee.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-sm font-bold text-white pt-2 border-t border-neutral-800">
                <span>Total Pembayaran</span>
                <span className="text-emerald-400 font-mono tabular-nums whitespace-nowrap shrink-0">
                  Rp {grandTotal.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            {/* Aksi Checkout: Bayar Otomatis (QRIS / Transfer Bank) & Chat WhatsApp */}
            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={hasSoldItemsInCart}
                className={`w-full py-3.5 font-bold rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 ${
                  hasSoldItemsInCart
                    ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed opacity-70'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950 cursor-pointer active:scale-98'
                }`}
              >
                <span>Bayar Sekarang</span>
              </button>

              <a
                href={hasSoldItemsInCart ? undefined : waUrl}
                target={hasSoldItemsInCart ? undefined : '_blank'}
                rel={hasSoldItemsInCart ? undefined : 'noopener noreferrer'}
                onClick={handleRecordMarketplaceWhatsApp}
                aria-disabled={hasSoldItemsInCart}
                className={`w-full py-3 font-bold rounded-xl text-xs sm:text-sm transition-all flex items-center justify-center gap-2 border ${
                  hasSoldItemsInCart
                    ? 'bg-neutral-900 text-neutral-500 border-neutral-800 cursor-not-allowed opacity-70'
                    : 'bg-neutral-950 hover:bg-neutral-800 text-emerald-400 border-emerald-500/40 cursor-pointer'
                }`}
              >
                <span>Chat WhatsApp</span>
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
