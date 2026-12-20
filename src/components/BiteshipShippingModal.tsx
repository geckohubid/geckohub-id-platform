import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  AlertCircle
} from 'lucide-react';
import {
  BiteshipArea,
  BiteshipCourierRate,
  buildMergedCourierList,
  fetchBiteshipRates
} from '../utils/biteshipShipping';
import { BiteshipAreaInput } from './BiteshipAreaInput';

interface BiteshipShippingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BiteshipShippingModal: React.FC<BiteshipShippingModalProps> = ({ isOpen, onClose }) => {
  const [originText, setOriginText] = useState('');
  const [originArea, setOriginArea] = useState<BiteshipArea | null>(null);
  const [destText, setDestText] = useState('');
  const [destArea, setDestArea] = useState<BiteshipArea | null>(null);
  const [weightGrams, setWeightGrams] = useState<string>('');

  const [selectedRateId, setSelectedRateId] = useState('default-tiki-ons');
  const selectedRateIdRef = useRef(selectedRateId);
  selectedRateIdRef.current = selectedRateId;

  const [ratesResult, setRatesResult] = useState<BiteshipCourierRate[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isCalculatingRates, setIsCalculatingRates] = useState(false);

  const numericWeight = Math.round(Number(weightGrams) || 0);
  const hasInputs = Boolean(
    (originText.trim() || originArea?.id) &&
      (destText.trim() || destArea?.id) &&
      numericWeight > 0
  );

  // Hitung tarif otomatis begitu Wilayah Asal, Wilayah Tujuan, dan Berat Barang (gram) terisi
  useEffect(() => {
    if (!isOpen) return;
    if (!hasInputs) {
      setRatesResult([]);
      setApiError(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsCalculatingRates(true);
      setApiError(null);

      const res = await fetchBiteshipRates({
        origin: originText.trim(),
        destination: destText.trim(),
        origin_area_id: originArea?.id,
        origin_area_name: originArea?.name,
        destination_area_id: destArea?.id,
        destination_area_name: destArea?.name,
        weight: numericWeight,
        quantity: 1,
        value: 150000
      });

      if (cancelled) return;
      setIsCalculatingRates(false);

      if (res.success && Array.isArray(res.rates) && res.rates.length > 0) {
        setRatesResult(res.rates);
        setApiError(null);
        const merged = buildMergedCourierList(res.rates);
        const match =
          merged.find((r) => r.id === selectedRateIdRef.current && r.price > 0) ||
          merged.find((r) => r.price > 0) ||
          res.rates[0];
        if (match) setSelectedRateId(match.id);
      } else {
        setRatesResult([]);
        const cleanErr = res.error && !/daily\s*limit|limit\s*exceeded/i.test(res.error) ? res.error : null;
        setApiError(cleanErr);
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isOpen,
    originText,
    originArea?.id,
    originArea?.name,
    destText,
    destArea?.id,
    destArea?.name,
    weightGrams,
    numericWeight,
    hasInputs
  ]);

  if (!isOpen) return null;

  const displayedRates = buildMergedCourierList(ratesResult);
  const activeRate =
    displayedRates.find((r) => r.id === selectedRateId) || displayedRates[0] || null;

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
              Cek Ongkir Ekspedisi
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

        {/* Content Body (Layout Sesuai Referensi Gambar) */}
        <div className="p-4 sm:p-6 max-h-[82vh] overflow-y-auto space-y-4">
          <div className="p-4 sm:p-5 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-3.5 shadow-lg">
            {/* Bar Atas Pilihan Layanan & Ongkir */}
            <div className="flex items-center justify-between gap-2 text-xs pb-2.5 border-b border-neutral-800">
              <div className="text-emerald-400 font-bold">
                <span>Pilihan Layanan &amp; Ongkir :</span>
              </div>
            </div>

            {/* Form Input Vertikal */}
            <div className="space-y-2.5">
              <BiteshipAreaInput
                label="Wilayah Asal"
                required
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
                required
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
                  required
                  min="1"
                  max="500000"
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(e.target.value)}
                  placeholder="Contoh: 1000"
                  className="w-full px-3.5 py-1.5 text-xs sm:text-sm rounded-full border bg-neutral-950 border-white/80 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400 font-mono"
                />
              </div>
            </div>

            {/* Daftar Layanan */}
            <div className="pt-1 space-y-2.5">
              {isCalculatingRates && (
                <div className="flex justify-end">
                  <span className="text-[10px] text-emerald-400 font-semibold shrink-0">
                    Mengecek ongkir...
                  </span>
                </div>
              )}

              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
                {displayedRates.map((rate) => {
                  const isSelected = activeRate?.id === rate.id;
                  return (
                    <div
                      key={rate.id}
                      onClick={() => setSelectedRateId(rate.id)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-neutral-900 border-emerald-500 shadow-sm'
                          : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-white">
                            {rate.courier}
                          </span>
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

              {apiError && hasInputs && (
                <div className="p-3 rounded-2xl bg-rose-950/30 border border-rose-500/40 text-[11px] text-rose-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{apiError}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
