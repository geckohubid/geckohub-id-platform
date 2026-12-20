import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  ShieldAlert,
  Send,
  Upload,
  AlertTriangle
} from 'lucide-react';

interface BlacklistAppealModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultIdentifier?: string;
}

interface AccountLookupInfo {
  id: string;
  name: string;
  username: string;
  farmName?: string;
  role: string;
  isBlacklisted: boolean;
  blacklistReason?: string;
  blacklistedAt?: string;
  restrictionStatus: string;
  restrictionUntil?: string;
}

export const BlacklistAppealModal: React.FC<BlacklistAppealModalProps> = ({
  isOpen,
  onClose,
  defaultIdentifier = ''
}) => {
  const [accountInfo, setAccountInfo] = useState<AccountLookupInfo | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [reason, setReason] = useState('');
  const [evidenceImage, setEvidenceImage] = useState<string>('');
  const [evidenceFileName, setEvidenceFileName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const lookupAccount = useCallback(async (ident: string) => {
    const clean = ident.trim();
    if (!clean) return;
    setIsLookingUp(true);
    setLookupError(null);
    try {
      const res = await fetch(`/api/blacklist-appeals/lookup?identifier=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAccountInfo(null);
        setLookupError(data.error || 'Akun tidak ditemukan.');
        return;
      }
      setAccountInfo(data.account);
    } catch {
      setLookupError('Gagal memeriksa data akun di server.');
    } finally {
      setIsLookingUp(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
    setSubmitSuccess(null);
    if (defaultIdentifier.trim()) {
      void lookupAccount(defaultIdentifier);
    } else {
      setAccountInfo(null);
      setLookupError(null);
    }
  }, [isOpen, defaultIdentifier, lookupAccount]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setSubmitError('Ukuran foto bukti pendukung maksimal 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEvidenceImage(reader.result);
        setEvidenceFileName(file.name);
        setSubmitError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountInfo) return;
    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const res = await fetch('/api/blacklist-appeals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: accountInfo.id,
          reason: reason.trim(),
          evidenceImage: evidenceImage || undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setSubmitError(data.error || 'Gagal mengirim pengajuan banding.');
        return;
      }
      setReason('');
      setEvidenceImage('');
      setEvidenceFileName('');
      setSubmitSuccess(
        `Pengajuan banding dengan ID (${String(data.appeal.id || '').toUpperCase()}) telah berhasil diterima dan tercatat dalam sistem. Menunggu peninjauan Admin.`
      );
    } catch {
      setSubmitError('Gagal terhubung ke server saat mengirim banding.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div
        className="relative w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white">
                Pengajuan Banding
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {isLookingUp && (
            <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-400 text-center">
              Memuat data akun...
            </div>
          )}

          {lookupError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{lookupError}</span>
            </div>
          )}

          {accountInfo && accountInfo.isBlacklisted && (
            <form
              onSubmit={handleSubmitAppeal}
              className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3"
            >
              {submitError && (
                <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-800 text-xs text-rose-200">
                  {submitError}
                </div>
              )}
              {submitSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-950/70 border border-emerald-800 text-xs text-emerald-200">
                  {submitSuccess}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                  Alasan Banding *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Jelaskan kronologi penyelesaian masalah atau klarifikasi Anda secara jelas..."
                  className="w-full p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                  Lampiran Bukti Pendukung (bukti transfer/no.resi/dsb)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs text-neutral-200 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{evidenceFileName || 'Upload Foto'}</span>
                  </button>
                  {evidenceImage && (
                    <button
                      type="button"
                      onClick={() => {
                        setEvidenceImage('');
                        setEvidenceFileName('');
                      }}
                      className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Hapus Foto
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Mengirim...' : 'Kirim'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
