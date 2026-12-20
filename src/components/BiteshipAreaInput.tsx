import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Check } from 'lucide-react';
import { BiteshipArea, fetchBiteshipAreas } from '../utils/biteshipShipping';

interface BiteshipAreaInputProps {
  label: string;
  value: string;
  selectedArea: BiteshipArea | null;
  onTextChange: (text: string) => void;
  onSelectArea: (area: BiteshipArea | null) => void;
  placeholder?: string;
  required?: boolean;
  inputClassName?: string;
  labelClassName?: string;
}

export const BiteshipAreaInput: React.FC<BiteshipAreaInputProps> = ({
  label,
  value,
  selectedArea,
  onTextChange,
  onSelectArea,
  placeholder = 'Ketik kota / kecamatan / kode pos',
  required = false,
  inputClassName = 'w-full px-3 py-1.5 text-xs rounded-xl border bg-neutral-900 border-neutral-750 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500',
  labelClassName = 'block text-[11px] font-semibold text-neutral-400 mb-1'
}) => {
  const [suggestions, setSuggestions] = useState<BiteshipArea[]>([]);
  const [areaError, setAreaError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 2 || (selectedArea && selectedArea.name === trimmed)) {
      setSuggestions([]);
      setAreaError(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsLoading(true);
      setAreaError(null);
      const res = await fetchBiteshipAreas(trimmed);
      if (!cancelled) {
        setSuggestions(res.areas || []);
        const rawErr = res.error || '';
        const cleanErr = /daily\s*limit|limit\s*exceeded/i.test(rawErr) ? '' : rawErr;
        setAreaError(!res.success && cleanErr ? cleanErr : null);
        setIsLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, selectedArea]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <label className={labelClassName}>
        <span>{label}</span>
      </label>
      <input
        type="text"
        required={required}
        value={value}
        onFocus={() => setIsOpen(true)}
        onChange={(e) => {
          onSelectArea(null);
          onTextChange(e.target.value);
          setIsOpen(true);
        }}
        placeholder={placeholder}
        className={inputClassName}
        autoComplete="off"
      />

      {isOpen && (isLoading || areaError || suggestions.length > 0) && (
        <div className="absolute left-0 right-0 mt-1 z-50 bg-neutral-950 border border-neutral-700 rounded-xl shadow-2xl max-h-48 overflow-y-auto divide-y divide-neutral-800/80">
          {isLoading ? (
            <div className="px-3 py-2 text-[11px] text-neutral-400">
              Mencari lokasi wilayah...
            </div>
          ) : areaError ? (
            <div className="px-3 py-2 text-[11px] text-rose-300">
              {areaError}
            </div>
          ) : (
            suggestions.map((area) => {
              const isSelected = selectedArea?.id === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => {
                    onSelectArea(area);
                    onTextChange(area.name);
                    setIsOpen(false);
                    setSuggestions([]);
                    setAreaError(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-neutral-900 transition-colors flex items-start justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-start gap-1.5 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-white truncate">
                        {area.name}
                      </div>
                      {area.postal_code && (
                        <div className="text-[10px] text-neutral-400 font-mono truncate">
                          Kode Pos {area.postal_code}
                        </div>
                      )}
                    </div>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
