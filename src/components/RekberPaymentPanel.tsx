import React, { useEffect, useState } from 'react';
import { Building2, Check, CheckCircle2, Copy, Lock, QrCode, RefreshCw } from 'lucide-react';
import {
  GECKOHUB_REKBER_BANKS,
  RekberBankAccountInfo,
  RekberBankCode,
  RekberPaymentMethod,
  RekberReceivingAccount,
  calculateRekberPaymentTotals,
  createDefaultReceivingAccounts,
  isTransactionPaymentLocked
} from '../utils/rekberPricing';
import {
  confirmRekberGatewayPayment,
  fetchRekberPaymentStatus,
  fetchRekberReceivingBanks,
  generateDynamicQrisDataUrl,
  requestRekberGatewayPayment
} from '../utils/rekberPaymentApi';
import {
  RekberPaymentRequest,
  RekberTransaction,
  saveRekberTransaction
} from '../utils/rekberStorage';

interface RekberPaymentPanelProps {
  transaction: RekberTransaction;
  onTransactionUpdated: (tx: RekberTransaction) => void;
  selectedMethod?: RekberPaymentMethod;
  selectedBank?: RekberBankCode;
  onMethodChange?: (method: RekberPaymentMethod) => void;
  onBankChange?: (bank: RekberBankCode) => void;
  sellerPhone?: string;
  compact?: boolean;
  hideBankTransfer?: boolean;
}

export const RekberPaymentPanel: React.FC<RekberPaymentPanelProps> = ({
  transaction,
  onTransactionUpdated,
  selectedMethod: controlledMethod,
  selectedBank: controlledBank,
  onMethodChange,
  onBankChange,
  sellerPhone,
  compact = false,
  hideBankTransfer = false
}) => {
  const [internalMethod, setInternalMethod] = useState<RekberPaymentMethod>(
    hideBankTransfer ? 'qris' : transaction.paymentMethod || 'qris'
  );
  const [internalBank, setInternalBank] = useState<RekberBankCode>(
    transaction.paymentBankName || 'BCA'
  );
  const [receivingBanks, setReceivingBanks] = useState<RekberReceivingAccount[]>(() =>
    createDefaultReceivingAccounts()
  );

  const method: RekberPaymentMethod = hideBankTransfer
    ? 'qris'
    : controlledMethod ?? internalMethod;
  const bankName = controlledBank ?? internalBank;

  const setMethod = (next: RekberPaymentMethod) => {
    const resolved = hideBankTransfer ? 'qris' : next;
    setInternalMethod(resolved);
    onMethodChange?.(resolved);
  };

  const setBank = (next: RekberBankCode) => {
    setInternalBank(next);
    onBankChange?.(next);
  };

  const pricing = calculateRekberPaymentTotals({
    subtotal: transaction.subtotal,
    shippingFee: transaction.shippingFee,
    rekberFee: transaction.rekberFee,
    serviceFee: transaction.serviceFee || 0
  });
  const isLocked = isTransactionPaymentLocked(transaction);

  const [paymentRequest, setPaymentRequest] = useState<RekberPaymentRequest | null>(
    transaction.paymentRequest || null
  );
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'account' | 'amount' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Muat konfigurasi rekening tujuan (penerima) milik GeckoHub.Id
  useEffect(() => {
    let cancelled = false;
    const loadBanks = async () => {
      const list = await fetchRekberReceivingBanks();
      if (!cancelled && list && list.length > 0) {
        setReceivingBanks(list);
        if (!list.some((b) => b.bank === bankName)) {
          setBank(list[0].bank);
        }
      }
    };
    void loadBanks();
    const handleBanksUpdated = () => {
      void loadBanks();
    };
    window.addEventListener('rekber_banks_updated', handleBanksUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener('rekber_banks_updated', handleBanksUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (hideBankTransfer) {
      setInternalMethod('qris');
      onMethodChange?.('qris');
    } else if (transaction.paymentMethod && !controlledMethod) {
      setInternalMethod(transaction.paymentMethod);
    }
    if (transaction.paymentBankName && !controlledBank) {
      setInternalBank(transaction.paymentBankName);
    }
  }, [transaction.orderId, transaction.paymentMethod, transaction.paymentBankName, controlledMethod, controlledBank, hideBankTransfer, onMethodChange]);

  // Otomatis teruskan Total Pembayaran ke Payment Gateway untuk QRIS Dinamis / Transfer Bank
  useEffect(() => {
    if (!transaction.orderId || pricing.totalAmount <= 0) {
      setQrDataUrl(null);
      setPaymentRequest(null);
      return;
    }

    let cancelled = false;
    const syncGatewayPayment = async () => {
      setIsGenerating(true);
      setErrorMsg(null);
      try {
        const res = await requestRekberGatewayPayment({
          orderId: transaction.orderId,
          method,
          bankName: method === 'bank' ? bankName : undefined,
          transactionSnapshot: {
            ...transaction,
            subtotal: pricing.subtotal,
            shippingFee: pricing.shippingFee,
            rekberFee: pricing.rekberFee,
            serviceFee: pricing.serviceFee,
            totalAmount: pricing.totalAmount
          }
        });

        if (cancelled) return;

        if (!res.success) {
          setErrorMsg(res.error || 'Gagal membuat permintaan pembayaran.');
          return;
        }

        if (Array.isArray(res.bankAccounts) && res.bankAccounts.length > 0) {
          setReceivingBanks(res.bankAccounts);
        }

        const nextReq = res.paymentRequest || res.transaction?.paymentRequest || null;
        setPaymentRequest(nextReq);

        if (nextReq?.method === 'qris') {
          if (nextReq.qrisImageUrl) {
            setQrDataUrl(nextReq.qrisImageUrl);
          } else if (nextReq.qrisString) {
            const url = await generateDynamicQrisDataUrl(nextReq.qrisString, 256);
            if (!cancelled) setQrDataUrl(url);
          }
        } else {
          setQrDataUrl(null);
        }

        if (res.transaction) {
          const prev = transaction;
          const srv = res.transaction;
          const changed =
            srv.totalAmount !== prev.totalAmount ||
            srv.paymentGatewayRef !== prev.paymentGatewayRef ||
            srv.paymentStatus !== prev.paymentStatus ||
            srv.paymentMethod !== prev.paymentMethod ||
            srv.paymentBankName !== prev.paymentBankName ||
            srv.receivingAccount?.number !== prev.receivingAccount?.number ||
            srv.step !== prev.step;
          if (changed) {
            saveRekberTransaction(srv, { skipBackendSync: true });
            onTransactionUpdated(srv);
          }
        }
      } catch {
        if (!cancelled) {
          setErrorMsg('Gagal terhubung ke Payment Gateway.');
        }
      } finally {
        if (!cancelled) setIsGenerating(false);
      }
    };

    void syncGatewayPayment();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transaction.orderId, pricing.totalAmount, method, bankName, isLocked]);

  // Sinkronisasi otomatis status pembayaran dari webhook Payment Gateway (polling tiap 4 detik saat belum lunas)
  useEffect(() => {
    if (!transaction.orderId || isLocked || pricing.totalAmount <= 0) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetchRekberPaymentStatus(transaction.orderId);
        if (cancelled || !res.success || !res.transaction) return;
        const srv = res.transaction;
        if (
          srv.paymentStatus === 'paid' ||
          srv.step >= 2 ||
          srv.buyerHasConfirmedPaid
        ) {
          saveRekberTransaction(srv, { skipBackendSync: true });
          onTransactionUpdated(srv);
        }
      } catch {
        // silent poll failure
      }
    };

    const interval = setInterval(() => {
      void poll();
    }, 4000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [transaction.orderId, isLocked, pricing.totalAmount, onTransactionUpdated]);

  const handleConfirmPayment = async () => {
    if (isLocked || isConfirming || pricing.totalAmount <= 0) return;
    setIsConfirming(true);
    setErrorMsg(null);
    try {
      const res = await confirmRekberGatewayPayment({
        orderId: transaction.orderId,
        method,
        bankName: method === 'bank' ? bankName : undefined,
        amount: pricing.totalAmount,
        gatewayRef: paymentRequest?.gatewayRef
      });

      if (!res.success || !res.transaction) {
        setErrorMsg(res.error || 'Gagal memverifikasi pembayaran.');
        return;
      }

      if (res.paymentRequest) {
        setPaymentRequest(res.paymentRequest);
      }
      saveRekberTransaction(res.transaction, { skipBackendSync: true });
      onTransactionUpdated(res.transaction);
    } catch {
      setErrorMsg('Gagal memverifikasi pembayaran ke server.');
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCopy = (key: 'account' | 'amount', text: string) => {
    try {
      navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {}
  };

  const configuredBankInfo =
    receivingBanks.find((b) => b.bank === bankName) ||
    receivingBanks[0] ||
    GECKOHUB_REKBER_BANKS[bankName] ||
    GECKOHUB_REKBER_BANKS.BCA;

  const activeBankInfo: RekberBankAccountInfo =
    isLocked && transaction.receivingAccount
      ? transaction.receivingAccount
      : paymentRequest?.method === 'bank' &&
        paymentRequest.bankName === bankName &&
        paymentRequest.bankAccount
      ? paymentRequest.bankAccount
      : {
          bank: configuredBankInfo.bank,
          number: configuredBankInfo.number,
          holder: configuredBankInfo.holder
        };

  const isPaid =
    transaction.paymentStatus === 'paid' ||
    Boolean(transaction.buyerHasConfirmedPaid) ||
    Number(transaction.step || 1) >= 2;

  const rawSellerPhone = String(sellerPhone || transaction.sellerPhone || '').trim();
  const normalizedPhoneDigits = rawSellerPhone.replace(/\D/g, '');
  const sellerWaDigits = normalizedPhoneDigits.startsWith('0')
    ? `62${normalizedPhoneDigits.slice(1)}`
    : normalizedPhoneDigits.startsWith('62')
    ? normalizedPhoneDigits
    : normalizedPhoneDigits
    ? `62${normalizedPhoneDigits}`
    : '';
  const sellerGeckoNames =
    transaction.geckoNames && transaction.geckoNames.length > 0
      ? transaction.geckoNames.join(', ')
      : 'Gecko';
  const sellerWaText =
    `Halo ${transaction.sellerName || transaction.sellerFarmName || 'Seller'}, ` +
    `saya telah menyelesaikan pembayaran untuk pesanan #${transaction.orderId} (${sellerGeckoNames}) ` +
    `sebesar Rp ${pricing.totalAmount.toLocaleString('id-ID')} melalui GeckoHub.Id. Mohon diproses ya. Terima kasih!`;
  const sellerWaUrl = sellerWaDigits
    ? `https://wa.me/${sellerWaDigits}?text=${encodeURIComponent(sellerWaText)}`
    : '';

  return (
    <div
      className={`p-4 bg-neutral-950 border border-neutral-800 rounded-2xl ${
        compact ? 'max-w-md' : 'max-w-xl'
      } mx-auto shadow-xl space-y-3.5 text-left`}
    >
      {/* Header Terpusat */}
      <div className="flex flex-col items-center justify-center gap-1.5 pb-2 border-b border-neutral-800 text-center">
        <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
          Metode Pembayaran
        </span>
        {isPaid && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
            <Lock className="w-3 h-3" />
            <span>Terbayar</span>
          </span>
        )}
      </div>

      {/* Switcher QRIS / Transfer Bank */}
      <div className={hideBankTransfer ? 'grid grid-cols-1' : 'grid grid-cols-2 gap-2'}>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => setMethod('qris')}
          className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
            method === 'qris'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
              : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700'
          } ${isLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <QrCode className="w-4 h-4 shrink-0" />
          <span>QRIS</span>
        </button>

        {!hideBankTransfer && (
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setMethod('bank')}
            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              method === 'bank'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700'
            } ${isLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <Building2 className="w-4 h-4" />
            <span>Transfer Bank</span>
          </button>
        )}
      </div>

      {/* Kotak Total Pembayaran Memanjang (Single Source of Truth) */}
      <div className="p-3 rounded-xl bg-neutral-900 border border-emerald-500/30 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] text-neutral-400 font-semibold block uppercase tracking-wider whitespace-nowrap">
            Total Pembayaran
          </span>
          <span className="text-sm sm:text-lg font-black font-mono text-emerald-400 tabular-nums whitespace-nowrap block">
            Rp {pricing.totalAmount.toLocaleString('id-ID')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => handleCopy('amount', String(pricing.totalAmount))}
          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
          title="Salin nominal persis"
        >
          {copiedKey === 'amount' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedKey === 'amount' ? 'Tersalin' : 'Salin Nominal'}</span>
        </button>
      </div>

      {/* Konten QRIS vs Transfer Bank */}
      {method === 'qris' ? (
        <div className="p-4 rounded-xl bg-neutral-900/70 border border-neutral-800 text-center space-y-2.5">
          <div className="text-center text-xs font-bold text-emerald-400 tracking-wide">
            NMID : ID1026523687097
          </div>

          <div className="bg-white p-3 rounded-xl inline-flex items-center justify-center shadow-inner min-w-[208px] min-h-[208px]">
            {isGenerating ? (
              <div className="flex flex-col items-center gap-2 text-neutral-700 text-xs p-6">
                <RefreshCw className="w-6 h-6 animate-spin text-emerald-600" />
                <span className="font-semibold">Memproses QRIS...</span>
              </div>
            ) : pricing.totalAmount > 0 && (qrDataUrl || paymentRequest?.method === 'qris') ? (
              <img
                src="/assets/aistudio/IMG_20261214_175328_bd5dfd21.jpg"
                alt={`NMID : ID1026523687097 Rp ${pricing.totalAmount.toLocaleString('id-ID')}`}
                className="w-48 h-48 sm:w-52 sm:h-52 object-contain mx-auto"
              />
            ) : (
              <div className="text-xs text-neutral-600 p-6 font-medium">
                Nominal belum tersedia
              </div>
            )}
          </div>

          <p className="text-[11px] text-neutral-300 font-bold tracking-wide text-center">
            SATU QRIS UNTUK SEMUA
          </p>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {receivingBanks.map((acc) => (
              <button
                key={acc.bank}
                type="button"
                disabled={isLocked}
                onClick={() => setBank(acc.bank)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                  bankName === acc.bank
                    ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                    : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700'
                } ${isLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {acc.bank}
              </button>
            ))}
          </div>

          {/* Informasi Rekening Tujuan (Konfigurasi Penerima GeckoHub.Id) */}
          <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-800/80">
              <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                Rekening Tujuan
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <span className="text-[10px] text-neutral-400 block">Nama Bank</span>
                <span className="font-bold text-white">{activeBankInfo.bank}</span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 block">Nomor Rekening</span>
                <span className="font-mono font-black text-emerald-400 tracking-wide">
                  {activeBankInfo.number}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-400 block">Nama Pemilik Rekening</span>
                <span className="font-semibold text-neutral-100">{activeBankInfo.holder}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-[11px] text-rose-200">
          {errorMsg}
        </div>
      )}

      {isPaid ? (
        <div className="space-y-2.5">
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-justify leading-relaxed flex-1">
              Pembayaran <strong className="font-mono text-white">Rp{pricing.totalAmount.toLocaleString('id-ID')}</strong> berhasil. Transaksi diperbarui otomatis
            </p>
          </div>
          {sellerWaUrl ? (
            <a
              href={sellerWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-neutral-950 font-bold rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center justify-center cursor-pointer select-none"
            >
              <span>Chat Whatsapp</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-2.5 px-4 bg-neutral-800 text-neutral-500 font-bold rounded-xl text-xs sm:text-sm cursor-not-allowed flex items-center justify-center"
            >
              <span>Chat Whatsapp</span>
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={isConfirming || isGenerating || pricing.totalAmount <= 0}
          onClick={handleConfirmPayment}
          className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-neutral-950 font-bold rounded-xl text-xs sm:text-sm cursor-pointer shadow-md transition-all active:scale-[0.99]"
        >
          {isConfirming
            ? 'Memverifikasi Pembayaran...'
            : method === 'qris'
            ? 'Verifikasi Pembayaran QRIS'
            : `Sudah Transfer ke ${activeBankInfo.bank}`}
        </button>
      )}
    </div>
  );
};
