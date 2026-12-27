import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  ShieldCheck, 
  MessageSquare, 
  CornerDownRight, 
  Image as ImageIcon,
  Check
} from 'lucide-react';
import { 
  getActiveRekberTransaction, 
  getRekberTransactionByOrderId,
  fetchRekberFeeFromServer,
  saveRekberTransaction,
  getRekberComments, 
  saveRekberComments, 
  ensureStepAutoReplies,
  RekberTransaction,
  RekberDiscussionComment
} from '../utils/rekberStorage';
import {
  BiteshipArea,
  BiteshipCourierRate,
  buildMergedCourierList,
  fetchBiteshipRates,
  formatShortCourierLabel
} from '../utils/biteshipShipping';
import { BiteshipAreaInput } from './BiteshipAreaInput';
import { SellerInfo } from '../types/gecko';
import { UserAccount } from '../types/user';
import { INITIAL_USERS } from '../data/initialUsers';
import {
  RekberBankCode,
  RekberPaymentMethod,
  calculateRekberPaymentTotals,
  isTransactionPaymentLocked
} from '../utils/rekberPricing';
import { RekberPaymentPanel } from './RekberPaymentPanel';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction?: RekberTransaction;
  isOwner?: boolean;
  currentBreeder?: SellerInfo | null;
  sellerPhone?: string;
  users?: UserAccount[];
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  transaction,
  isOwner: propIsOwner,
  currentBreeder: propBreeder,
  sellerPhone: propSellerPhone,
  users
}) => {
  // Ambil data akun breeder yang sedang login di sistem
  const activeBreeder: SellerInfo | null = propBreeder !== undefined ? propBreeder : (() => {
    try {
      const raw = localStorage.getItem('geckohub_current_breeder');
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  })();

  const [activeTx, setActiveTx] = useState<RekberTransaction>(() => {
    if (transaction?.orderId) {
      const saved = getRekberTransactionByOrderId(transaction.orderId);
      if (saved) return saved;
      return transaction;
    }
    return getActiveRekberTransaction();
  });
  const activeTxRef = useRef(activeTx);
  activeTxRef.current = activeTx;

  // Tentukan apakah user saat ini adalah Pemilik Lelang (Seller) atau Pembeli (Buyer)
  const isOwner = propIsOwner !== undefined 
    ? propIsOwner 
    : Boolean(
        activeBreeder && activeTx && (
          (activeTx.sellerFarmName && activeBreeder.farmName.toLowerCase() === activeTx.sellerFarmName.toLowerCase()) ||
          (activeTx.sellerName && activeBreeder.name.toLowerCase() === activeTx.sellerName.toLowerCase())
        )
      );

  // Form Data Penerima
  const [buyerName, setBuyerName] = useState(() => activeTx.buyerName || '');
  const [buyerPhone, setBuyerPhone] = useState(() => activeTx.buyerPhone || '');
  const [buyerAddress, setBuyerAddress] = useState(() => activeTx.buyerAddress || '');

  // Cek Ongkir States (tidak terisi otomatis, murni dari Biteship API)
  const [shippingOrigin, setShippingOrigin] = useState('');
  const [originArea, setOriginArea] = useState<BiteshipArea | null>(null);
  const [shippingDest, setShippingDest] = useState('');
  const [destArea, setDestArea] = useState<BiteshipArea | null>(null);
  const [shippingWeight, setShippingWeight] = useState('');
  const [selectedCourierId, setSelectedCourierId] = useState('default-tiki-ons');
  const selectedCourierIdRef = useRef(selectedCourierId);
  selectedCourierIdRef.current = selectedCourierId;

  const parsedWeight = Math.round(Number(shippingWeight) || 0);
  const hasShippingInputs = Boolean(
    (shippingOrigin.trim() || originArea?.id) &&
      (shippingDest.trim() || destArea?.id) &&
      parsedWeight > 0
  );

  const [availableBiteshipRates, setAvailableBiteshipRates] = useState<BiteshipCourierRate[]>([]);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [isFetchingRates, setIsFetchingRates] = useState(false);

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<RekberPaymentMethod>('qris');
  const [selectedPaymentBank, setSelectedPaymentBank] = useState<RekberBankCode>(
    () => activeTx.paymentBankName || 'BCA'
  );

  const isPaymentLocked = isTransactionPaymentLocked(activeTx);
  const pricing = calculateRekberPaymentTotals({
    subtotal: activeTx.subtotal,
    shippingFee: activeTx.shippingFee,
    rekberFee: activeTx.rekberFee,
    serviceFee: activeTx.serviceFee || 0
  });

  // Hitung ongkir resmi via Biteship API saat Wilayah Asal, Wilayah Tujuan, dan Berat Barang sudah diisi (dikunci setelah dibayar)
  useEffect(() => {
    if (isPaymentLocked) return;
    if (!hasShippingInputs) {
      setAvailableBiteshipRates([]);
      setRatesError(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsFetchingRates(true);
      setRatesError(null);

      const res = await fetchBiteshipRates({
        origin: shippingOrigin.trim(),
        destination: shippingDest.trim(),
        origin_area_id: originArea?.id,
        origin_area_name: originArea?.name,
        destination_area_id: destArea?.id,
        destination_area_name: destArea?.name,
        weight: parsedWeight,
        quantity: 1,
        value: activeTx.subtotal || 150000
      });

      if (cancelled) return;
      setIsFetchingRates(false);

      if (res.success && Array.isArray(res.rates) && res.rates.length > 0) {
        const finalRates = res.rates;
        setAvailableBiteshipRates(finalRates);
        setRatesError(null);

        const merged = buildMergedCourierList(finalRates);
        const matched =
          merged.find((r) => r.id === selectedCourierIdRef.current && r.price > 0) ||
          merged.find((r) => r.price > 0) ||
          finalRates[0];
        if (matched) {
          setSelectedCourierId(matched.id);
          const prev = activeTxRef.current;
          if (!isTransactionPaymentLocked(prev)) {
            const nextPricing = calculateRekberPaymentTotals({
              subtotal: prev.subtotal,
              shippingFee: matched.price,
              rekberFee: prev.rekberFee,
              serviceFee: prev.serviceFee || 0
            });
            const updated: RekberTransaction = {
              ...prev,
              courier: matched.courier,
              service: matched.service,
              shippingFee: nextPricing.shippingFee,
              totalAmount: nextPricing.totalAmount,
              updatedAt: new Date().toISOString()
            };
            activeTxRef.current = updated;
            setActiveTx(updated);
            saveRekberTransaction(updated);
          }
        }
      } else {
        setAvailableBiteshipRates([]);
        const cleanErr = res.error && !/daily\s*limit|limit\s*exceeded/i.test(res.error) ? res.error : null;
        setRatesError(cleanErr);
        const prev = activeTxRef.current;
        if (!isTransactionPaymentLocked(prev) && prev.shippingFee !== 0) {
          const nextPricing = calculateRekberPaymentTotals({
            subtotal: prev.subtotal,
            shippingFee: 0,
            rekberFee: prev.rekberFee,
            serviceFee: prev.serviceFee || 0
          });
          const updated: RekberTransaction = {
            ...prev,
            shippingFee: 0,
            totalAmount: nextPricing.totalAmount,
            updatedAt: new Date().toISOString()
          };
          activeTxRef.current = updated;
          setActiveTx(updated);
          saveRekberTransaction(updated);
        }
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isPaymentLocked,
    shippingOrigin,
    originArea?.id,
    originArea?.name,
    shippingDest,
    destArea?.id,
    destArea?.name,
    shippingWeight,
    hasShippingInputs,
    parsedWeight,
    activeTx.subtotal
  ]);

  const displayedCouriers = buildMergedCourierList(availableBiteshipRates);
  const activeBiteshipCourier =
    displayedCouriers.find((c) => c.id === selectedCourierId) ||
    displayedCouriers[0] ||
    null;

  const handleSelectBiteshipCourier = (rate: BiteshipCourierRate) => {
    if (isPaymentLocked) return;
    setSelectedCourierId(rate.id);
    const effectiveShipping = hasShippingInputs ? rate.price : 0;
    const nextPricing = calculateRekberPaymentTotals({
      subtotal: activeTx.subtotal,
      shippingFee: effectiveShipping,
      rekberFee: activeTx.rekberFee,
      serviceFee: activeTx.serviceFee || 0
    });
    const updated: RekberTransaction = {
      ...activeTx,
      courier: rate.courier,
      service: rate.service,
      shippingFee: nextPricing.shippingFee,
      totalAmount: nextPricing.totalAmount,
      updatedAt: new Date().toISOString()
    };
    saveRekberTransaction(updated);
    setActiveTx(updated);
  };

  // Sinkronkan tarif Rekber aktif dari database untuk transaksi baru/belum dikonfirmasi.
  // Transaksi yang sudah dikonfirmasi (step >= 2 atau buyerHasConfirmedPaid) tetap mempertahankan tarif lama.
  useEffect(() => {
    if (!isOpen) return;
    const isConfirmed = activeTx.step >= 2 || Boolean(activeTx.buyerHasConfirmedPaid);
    if (isConfirmed || activeTx.sourceType === 'marketplace') return;

    let cancelled = false;
    const syncLatestRekberFee = async () => {
      const subtotal = activeTx.subtotal || 0;
      const result = await fetchRekberFeeFromServer(subtotal);
      if (cancelled || !result) return;

      const prev = activeTxRef.current;
      if (isTransactionPaymentLocked(prev) || prev.sourceType === 'marketplace') {
        return;
      }
      const nextPricing = calculateRekberPaymentTotals({
        subtotal: prev.subtotal,
        shippingFee: prev.shippingFee,
        rekberFee: result.fee,
        serviceFee: prev.serviceFee || 0
      });
      if (prev.rekberFee === nextPricing.rekberFee && prev.totalAmount === nextPricing.totalAmount) {
        return;
      }
      const updated: RekberTransaction = {
        ...prev,
        rekberFee: nextPricing.rekberFee,
        totalAmount: nextPricing.totalAmount,
        updatedAt: new Date().toISOString()
      };
      activeTxRef.current = updated;
      setActiveTx(updated);
      saveRekberTransaction(updated);
    };

    syncLatestRekberFee();
    window.addEventListener('rekber_rates_updated', syncLatestRekberFee);
    return () => {
      cancelled = true;
      window.removeEventListener('rekber_rates_updated', syncLatestRekberFee);
    };
  }, [
    isOpen,
    activeTx.orderId,
    activeTx.subtotal,
    activeTx.step,
    activeTx.buyerHasConfirmedPaid,
    activeTx.sourceType
  ]);

  // Komentar & diskusi rekber
  const [comments, setComments] = useState<RekberDiscussionComment[]>(() => {
    const raw = getRekberComments(activeTx.orderId);
    return ensureStepAutoReplies(activeTx.orderId, activeTx.step, raw);
  });
  const commentsRef = useRef(comments);
  commentsRef.current = comments;
  
  const [newCommentText, setNewCommentText] = useState('');
  const [commentImage, setCommentImage] = useState<string | null>(null);
  
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyImage, setReplyImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const replyFileInputRef = useRef<HTMLInputElement>(null);

  // Sync saat transaction prop berubah
  useEffect(() => {
    if (transaction?.orderId) {
      const saved = getRekberTransactionByOrderId(transaction.orderId);
      const syncedTx = saved || transaction;
      setActiveTx(syncedTx);
      const baseComments = getRekberComments(syncedTx.orderId);
      const withReplies = ensureStepAutoReplies(syncedTx.orderId, syncedTx.step, baseComments);
      setComments(withReplies);
      saveRekberComments(syncedTx.orderId, withReplies);
      if (syncedTx.buyerName !== undefined) setBuyerName(syncedTx.buyerName);
      if (syncedTx.buyerPhone !== undefined) setBuyerPhone(syncedTx.buyerPhone);
      if (syncedTx.buyerAddress !== undefined) setBuyerAddress(syncedTx.buyerAddress);
    }
  }, [transaction]);

  // Pantau update step dan status transaksi dari storage / event secara real-time berdasarkan orderId
  useEffect(() => {
    const handleTxUpdate = (e: any) => {
      if (e.detail) {
        const updatedTx: RekberTransaction = e.detail;
        if (updatedTx.orderId === activeTx.orderId) {
          setActiveTx(updatedTx);
          if (updatedTx.buyerName !== undefined) setBuyerName(updatedTx.buyerName);
          if (updatedTx.buyerPhone !== undefined) setBuyerPhone(updatedTx.buyerPhone);
          if (updatedTx.buyerAddress !== undefined) setBuyerAddress(updatedTx.buyerAddress);

          const autoReplied = ensureStepAutoReplies(activeTx.orderId, updatedTx.step, commentsRef.current);
          commentsRef.current = autoReplied;
          setComments(autoReplied);
          saveRekberComments(activeTx.orderId, autoReplied);
        }
      }
    };
    window.addEventListener('rekber_tx_updated', handleTxUpdate);
    return () => window.removeEventListener('rekber_tx_updated', handleTxUpdate);
  }, [activeTx.orderId]);

  // Simpan perubahan field form ke activeTx dan localStorage
  const handleFieldChange = (field: keyof RekberTransaction, value: string) => {
    if (field === 'buyerName') setBuyerName(value);
    if (field === 'buyerPhone') setBuyerPhone(value);
    if (field === 'buyerAddress') setBuyerAddress(value);

    const updated: RekberTransaction = {
      ...activeTx,
      [field]: value,
      updatedAt: new Date().toISOString()
    };
    saveRekberTransaction(updated);
    setActiveTx(updated);
  };

  const handleSaveAllInfo = () => {
    const updated: RekberTransaction = {
      ...activeTx,
      buyerName,
      buyerPhone,
      buyerAddress,
      updatedAt: new Date().toISOString()
    };
    saveRekberTransaction(updated);
    setActiveTx(updated);
  };

  const resolvedSellerPhone = (() => {
    const explicit = String(propSellerPhone || activeTx.sellerPhone || '').trim();
    if (explicit) return explicit;
    const pool = users && users.length > 0 ? users : INITIAL_USERS;
    const matched = pool.find((u) => {
      if (activeTx.sellerId && u.id === activeTx.sellerId) return true;
      if (
        activeTx.sellerFarmName &&
        String(u.farmName || '').trim().toLowerCase() === activeTx.sellerFarmName.trim().toLowerCase()
      ) {
        return true;
      }
      if (
        activeTx.sellerName &&
        String(u.name || '').trim().toLowerCase() === activeTx.sellerName.trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    });
    return matched?.phone || '';
  })();

  // WhatsApp Admin Link & Chat Formatter
  const adminWaPhone = '6282229331703';
  const waPaymentMethodText =
    selectedPaymentMethod === 'bank'
      ? `Transfer Bank ${selectedPaymentBank}`
      : 'QRIS';
  const waChatText = 
`Halo Admin Rekber GeckoHub, saya ingin konfirmasi pembayaran Rekber untuk invoice #${activeTx.orderId}:

• Nama Penerima: ${buyerName || '-'}
• Alamat Lengkap / Wilayah Tujuan: ${buyerAddress || '-'}
• No. WhatsApp: ${buyerPhone || '-'}
• Metode Pembayaran: ${waPaymentMethodText}
• Total Pembayaran: Rp ${pricing.totalAmount.toLocaleString('id-ID')}

Berikut saya lampirkan bukti pembayaran (${waPaymentMethodText}). Mohon segera diverifikasi. Terima kasih!`;

  const waUrl = `https://wa.me/${adminWaPhone}?text=${encodeURIComponent(waChatText)}`;

  // Nama pengirim pesan komentar
  const currentSenderName = isOwner 
    ? (activeBreeder?.farmName || activeBreeder?.name || 'Pemilik Lelang')
    : (buyerName || activeBreeder?.farmName || 'Buyer');
  const currentSenderRole = isOwner ? 'Pemilik Lelang' : 'Buyer';

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isReply: boolean = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      if (isReply) {
        setReplyImage(base64);
      } else {
        setCommentImage(base64);
      }
    };
    reader.readAsDataURL(file);
  };

  // Mengirim pesan baru di kolom diskusi: chat baru berada di paling bawah (downwards)
  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() && !commentImage) return;

    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    const newRecord: RekberDiscussionComment = {
      id: `rc-${Date.now()}`,
      author: currentSenderName,
      role: currentSenderRole,
      text: newCommentText.trim(),
      image: commentImage || undefined,
      time: nowTime,
      replies: []
    };

    // Chat yang baru terkirim berada di bawahnya bukan ke atas
    const updated = [...comments, newRecord];
    setComments(updated);
    saveRekberComments(activeTx.orderId, updated);
    setNewCommentText('');
    setCommentImage(null);
  };

  // Membalas pesan (Reply): balasan baru berada di urutan bawah replies
  const handleAddReply = (commentId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() && !replyImage) return;

    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    const newReply = {
      id: `rr-${Date.now()}`,
      author: currentSenderName,
      role: currentSenderRole,
      text: replyText.trim(),
      image: replyImage || undefined,
      time: nowTime
    };

    const updated = comments.map(c => {
      if (c.id === commentId) {
        return {
          ...c,
          replies: [...c.replies, newReply]
        };
      }
      return c;
    });

    setComments(updated);
    saveRekberComments(activeTx.orderId, updated);
    setReplyText('');
    setReplyImage(null);
    setReplyingToId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white">
              Bayar Via Rekber
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup Invoice"
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 text-center space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Cek Ongkir & Layanan Resmi */}
          <div className="p-4 sm:p-5 bg-neutral-950 border border-neutral-800 rounded-2xl max-w-xl mx-auto space-y-3.5 text-left shadow-lg">
            <div className="flex items-center justify-between gap-2 text-xs pb-2.5 border-b border-neutral-800">
              <div className="text-emerald-400 font-bold">
                <span>Pilihan Layanan &amp; Ongkir :</span>
              </div>
              {isPaymentLocked && (
                <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded">
                  Nominal Terkunci
                </span>
              )}
            </div>

            {isPaymentLocked ? (
              <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 flex items-center justify-between gap-2">
                <span>
                  Ekspedisi: <strong className="text-white">{activeTx.courier || '-'}</strong>
                  {activeTx.service && activeTx.service !== '-' ? ` (${activeTx.service})` : ''}
                </span>
                <span className="font-mono font-bold text-emerald-400">
                  Rp {pricing.shippingFee.toLocaleString('id-ID')}
                </span>
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  <BiteshipAreaInput
                    label="Wilayah Asal"
                    value={shippingOrigin}
                    selectedArea={originArea}
                    onTextChange={setShippingOrigin}
                    onSelectArea={setOriginArea}
                    placeholder="Contoh: Surabaya"
                    labelClassName="block text-xs font-medium text-neutral-400 mb-1"
                    inputClassName="w-full px-3.5 py-1.5 text-xs sm:text-sm rounded-full border bg-neutral-950 border-white/80 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400"
                  />

                  <BiteshipAreaInput
                    label="Wilayah Tujuan"
                    value={shippingDest}
                    selectedArea={destArea}
                    onTextChange={(val) => {
                      setShippingDest(val);
                      setBuyerAddress(val);
                      handleFieldChange('buyerAddress', val);
                    }}
                    onSelectArea={(area) => {
                      setDestArea(area);
                      if (area?.name) {
                        setBuyerAddress(area.name);
                        handleFieldChange('buyerAddress', area.name);
                      }
                    }}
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
                      min={1}
                      value={shippingWeight}
                      onChange={(e) => setShippingWeight(e.target.value)}
                      placeholder="Contoh: 1000"
                      className="w-full px-3.5 py-1.5 text-xs sm:text-sm rounded-full border bg-neutral-950 border-white/80 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400 font-mono"
                    />
                  </div>
                </div>

                <div className="pt-1 space-y-2.5">
                  {isFetchingRates && (
                    <div className="flex justify-end">
                      <span className="text-[10px] text-emerald-400 font-semibold shrink-0">
                        Mengecek ongkir...
                      </span>
                    </div>
                  )}

                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
                    {displayedCouriers.map((courier) => {
                      const isSelected = activeBiteshipCourier?.id === courier.id;
                      return (
                        <div
                          key={courier.id}
                          onClick={() => handleSelectBiteshipCourier(courier)}
                          className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'bg-neutral-900 border-emerald-500 shadow-sm'
                              : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-bold text-white">{courier.courier}</span>
                            </div>
                            {courier.etd && courier.etd !== '-' && (
                              <p className="text-[11px] text-neutral-400 leading-snug">
                                Estimasi: {courier.etd}
                              </p>
                            )}
                          </div>

                          <div className="text-right shrink-0 pl-2">
                            <div className="text-sm font-mono font-bold text-white">
                              {courier.price > 0 ? `Rp ${courier.price.toLocaleString('id-ID')}` : 'Rp -'}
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
              </>
            )}
          </div>

          {/* Rincian Pembayaran Lelang (Single Source of Truth) */}
          <div className="p-4 bg-neutral-950 border border-emerald-500/30 rounded-2xl max-w-xl mx-auto space-y-2.5 text-left shadow-lg">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
              <span className="text-xs font-bold text-emerald-400">
                Rincian Pembayaran Lelang
              </span>
              <span className="text-[11px] font-mono text-neutral-400">
                #{activeTx.orderId}
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <span className="text-neutral-400 shrink-0">Gecko Lelang</span>
                <span className="text-white font-semibold text-right">
                  {activeTx.geckoNames && activeTx.geckoNames.length > 0
                    ? activeTx.geckoNames.join(', ')
                    : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-neutral-400">Harga Lelang</span>
                <span className="font-mono text-neutral-200 tabular-nums whitespace-nowrap shrink-0">
                  Rp {pricing.subtotal.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-neutral-400">
                  Ongkos Kirim{' '}
                  {activeBiteshipCourier && hasShippingInputs && !isPaymentLocked
                    ? `(${formatShortCourierLabel(activeBiteshipCourier)})`
                    : activeTx.courier
                    ? `(${formatShortCourierLabel({ courier: activeTx.courier, service: activeTx.service, courierCode: '' })})`
                    : ''}
                </span>
                <span className="font-mono text-neutral-200 tabular-nums whitespace-nowrap shrink-0">
                  Rp {pricing.shippingFee.toLocaleString('id-ID')}
                </span>
              </div>
              {(pricing.rekberFee > 0 || activeTx.sourceType !== 'marketplace') && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-400">Biaya Rekber</span>
                  <span className="font-mono text-neutral-200 tabular-nums whitespace-nowrap shrink-0">
                    Rp {pricing.rekberFee.toLocaleString('id-ID')}
                  </span>
                </div>
              )}
              {pricing.serviceFee > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-400">Biaya Layanan</span>
                  <span className="font-mono text-neutral-200 tabular-nums whitespace-nowrap shrink-0">
                    Rp {pricing.serviceFee.toLocaleString('id-ID')}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-white">Total Pembayaran</span>
                <span className="text-sm font-black font-mono text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
                  Rp {pricing.totalAmount.toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>

          {/* Pembayaran Rekber: QRIS */}
          <RekberPaymentPanel
            transaction={{
              ...activeTx,
              subtotal: pricing.subtotal,
              shippingFee: pricing.shippingFee,
              rekberFee: pricing.rekberFee,
              serviceFee: pricing.serviceFee,
              totalAmount: pricing.totalAmount
            }}
            sellerPhone={resolvedSellerPhone}
            onTransactionUpdated={(updated) => setActiveTx(updated)}
            selectedMethod={selectedPaymentMethod}
            selectedBank={selectedPaymentBank}
            onMethodChange={setSelectedPaymentMethod}
            onBankChange={setSelectedPaymentBank}
            hideBankTransfer
          />

          {/* Form Informasi Penerima & Tombol Chat Whatsapp Admin */}
          <div className="p-4 sm:p-5 bg-neutral-950 border border-neutral-800 rounded-2xl max-w-xl mx-auto space-y-3.5 text-left shadow-lg">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Kolom 1: Nama Penerima */}
              <div>
                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                  Nama Penerima
                </label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => handleFieldChange('buyerName', e.target.value)}
                  placeholder="Nama Penerima"
                  className="w-full px-3 py-2 text-xs rounded-xl border bg-neutral-900 border-neutral-750 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 font-medium transition-all"
                />
              </div>

              {/* Kolom 2: No. WhatsApp / HP */}
              <div>
                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                  No. WhatsApp / HP
                </label>
                <input
                  type="text"
                  value={buyerPhone}
                  onChange={(e) => handleFieldChange('buyerPhone', e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full px-3 py-2 text-xs rounded-xl border bg-neutral-900 border-neutral-750 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 font-mono transition-all"
                />
              </div>
            </div>

            {/* Kolom 3: Alamat Lengkap / Wilayah Tujuan */}
            <div>
              <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                Alamat Lengkap / Wilayah Tujuan
              </label>
              <textarea
                rows={2}
                value={buyerAddress}
                onChange={(e) => handleFieldChange('buyerAddress', e.target.value)}
                placeholder="Alamat Lengkap / Wilayah Tujuan"
                className="w-full px-3 py-2 text-xs rounded-xl border bg-neutral-900 border-neutral-750 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500 font-medium transition-all resize-none"
              />
            </div>

            {/* Tombol: Chat Whatsapp Admin */}
            <div className="pt-2">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleSaveAllInfo}
                className="w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-neutral-950 font-bold rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer select-none"
              >
                <span>Chat Whatsapp Admin</span>
              </a>
            </div>
          </div>

          {/* ========================================================
              KOMENTAR DAN DISKUSI REKBER
              - Hapus tulisan Live Support Rekber
              - Pemilik lelang menggunakan akunnya langsung
              - Chat admin pertama paling atas: @GeckoHub.Id
              - Chat yang baru terkirim berada di bawahnya (bukan ke atas)
              - Balasan otomatis dari admin saat status berubah
              ======================================================== */}
          <div className="p-4 bg-neutral-950 border border-neutral-800 rounded-2xl max-w-xl mx-auto space-y-3.5 text-left shadow-lg">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
              <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <span>Komentar & Diskusi Rekber ({comments.length})</span>
              </h4>
              {/* Tulisan Live Support Rekber telah dihapus sesuai instruksi */}
            </div>

            {/* List Komentar Diskusi Rekber: Chat baru berada di bawah secara kronologis */}
            <div className="space-y-3 pt-1 max-h-80 overflow-y-auto pr-1">
              {comments.map((comment) => {
                const isAdmin = comment.author === 'GeckoHub.Id' || comment.role === 'Admin';
                const isSeller = comment.role === 'Pemilik Lelang' || comment.role === 'Seller';

                return (
                  <div key={comment.id} className="p-3 bg-neutral-900/90 border border-neutral-800 rounded-xl space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-white font-mono">
                          @{comment.author}
                        </span>
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${
                          isAdmin
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : isSeller
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        }`}>
                          {isAdmin ? 'Admin' : comment.role}
                        </span>
                      </div>
                      <span className="text-[10px] text-neutral-500">{comment.time}</span>
                    </div>

                    {comment.text && (
                      <p className="text-xs text-neutral-200 leading-relaxed whitespace-pre-line text-justify">
                        {comment.text}
                      </p>
                    )}

                    {/* Foto dalam Komentar */}
                    {comment.image && (
                      <div className="mt-1">
                        <img 
                          src={comment.image} 
                          alt="Bukti transfer / unboxing" 
                          className="max-h-48 max-w-full rounded-lg border border-neutral-700 object-cover"
                        />
                      </div>
                    )}

                    {/* Tombol Reply */}
                    <div className="flex items-center gap-2 pt-1 border-t border-neutral-800">
                      <button
                        type="button"
                        onClick={() => {
                          if (replyingToId === comment.id) {
                            setReplyingToId(null);
                          } else {
                            setReplyingToId(comment.id);
                            setReplyText('');
                            setReplyImage(null);
                          }
                        }}
                        className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        <CornerDownRight className="w-3 h-3" />
                        <span>{replyingToId === comment.id ? 'Batal Balas' : 'Balas'}</span>
                      </button>
                      {comment.replies && comment.replies.length > 0 && (
                        <span className="text-[10px] text-neutral-500">• {comment.replies.length} Balasan</span>
                      )}
                    </div>

                    {/* Form Balasan */}
                    {replyingToId === comment.id && (
                      <form onSubmit={(e) => handleAddReply(comment.id, e)} className="mt-2 pl-3 border-l-2 border-emerald-500/40 space-y-2">
                        <div className="text-[10px] text-neutral-400">
                          Membalas sebagai: <strong className="text-white">@{currentSenderName}</strong> ({currentSenderRole})
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder={`Balas pesan @${comment.author}...`}
                            className="flex-1 px-2.5 py-1.5 bg-neutral-950 border border-neutral-700 rounded-lg text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                          />

                          <input 
                            type="file" 
                            ref={replyFileInputRef}
                            accept="image/*" 
                            onChange={(e) => handleImageUpload(e, true)} 
                            className="hidden" 
                          />

                          <button
                            type="button"
                            onClick={() => replyFileInputRef.current?.click()}
                            className="p-1.5 bg-neutral-800 hover:bg-neutral-750 text-emerald-400 rounded-lg text-xs cursor-pointer"
                            title="Lampirkan Gambar"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>

                          <button
                            type="submit"
                            className="hidden"
                          >
                            Kirim
                          </button>
                        </div>

                        {replyImage && (
                          <div className="relative inline-block mt-1">
                            <img 
                              src={replyImage} 
                              alt="Preview lampiran balasan" 
                              className="w-16 h-16 object-cover rounded border border-emerald-500/60"
                            />
                            <button
                              type="button"
                              onClick={() => setReplyImage(null)}
                              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center text-[9px] font-bold"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </form>
                    )}

                    {/* Daftar Balasan (Replies) */}
                    {comment.replies && comment.replies.length > 0 && (
                      <div className="mt-2 pl-3 border-l-2 border-emerald-500/30 space-y-2">
                        {comment.replies.map((reply) => {
                          const isReplyAdmin = reply.author === 'GeckoHub.Id' || reply.role === 'Admin';
                          const isReplySeller = reply.role === 'Pemilik Lelang' || reply.role === 'Seller';

                          return (
                            <div key={reply.id} className="p-2 bg-neutral-950/80 rounded-lg border border-neutral-800 space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-white font-mono">@{reply.author}</span>
                                  <span className={`px-1.5 py-0.2 rounded text-[8px] font-bold border ${
                                    isReplyAdmin
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                      : isReplySeller
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                  }`}>
                                    {isReplyAdmin ? 'Admin' : reply.role}
                                  </span>
                                </div>
                                <span className="text-[10px] text-neutral-500">{reply.time}</span>
                              </div>
                              {reply.text && (
                                <p className="text-[11px] text-neutral-200 leading-relaxed whitespace-pre-line text-justify">
                                  {reply.text}
                                </p>
                              )}
                              {reply.image && (
                                <img 
                                  src={reply.image} 
                                  alt="Lampiran balasan" 
                                  className="max-h-36 max-w-full rounded border border-neutral-700 object-cover mt-1"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Form Tambah Pesan Baru: Pesan yang baru terkirim berada di bawah */}
            <form onSubmit={handleAddComment} className="space-y-2 pt-2 border-t border-neutral-800">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  placeholder={isOwner ? "Ketik pesan sebagai Pemilik Lelang..." : "Tulis pesan atau upload bukti transfer..."}
                  className="flex-1 px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />

                <input 
                  type="file" 
                  ref={fileInputRef}
                  accept="image/*" 
                  onChange={(e) => handleImageUpload(e, false)} 
                  className="hidden" 
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 bg-neutral-850 hover:bg-neutral-800 text-emerald-400 border border-neutral-750 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  title="Upload Foto / Bukti Transfer"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span className="hidden sm:inline">Foto</span>
                </button>

                <button
                  type="submit"
                  className="hidden"
                >
                  Kirim
                </button>
              </div>

              {/* Preview Gambar Sebelum Kirim */}
              {commentImage && (
                <div className="relative inline-block mt-1">
                  <img 
                    src={commentImage} 
                    alt="Preview lampiran" 
                    className="w-20 h-20 object-cover rounded-lg border border-emerald-500/60 shadow-md"
                  />
                  <button
                    type="button"
                    onClick={() => setCommentImage(null)}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] font-bold"
                  >
                    ×
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Garansi D.O.A */}
          <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-left text-xs text-emerald-200 max-w-xl mx-auto flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong>Penting:</strong> Siapkan kamera untuk merekam video unboxing tanpa cut/pause saat paket pertama kali diterima untuk klaim garansi D.O.A 100%.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
