import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Store,
  X
} from 'lucide-react';
import { CertificateVerificationResponse } from '../types/certificate';
import { CertificateDocumentAndPedigree } from './GeckoCertificateSection';
import { AppLanguage } from '../utils/autoTranslate';

interface CertificateVerificationModalProps {
  certCode: string | null;
  sig?: string | null;
  onClose: () => void;
  onViewBreederProfile?: (farmName: string) => void;
  theme?: 'dark' | 'light';
  appLanguage?: AppLanguage;
}

export const CertificateVerificationModal: React.FC<CertificateVerificationModalProps> = ({
  certCode,
  sig,
  onClose,
  onViewBreederProfile,
  theme = 'dark',
  appLanguage = 'id'
}) => {
  const isDark = theme === 'dark';
  const isEn = appLanguage === 'en';

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CertificateVerificationResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!certCode) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setResult(null);

    const params = new URLSearchParams({ cert: certCode });
    if (sig) params.set('sig', sig);

    fetch(`/api/certificates/verify?${params.toString()}`)
      .then(async (res) => {
        const data = (await res.json()) as CertificateVerificationResponse;
        if (!active) return;
        setResult(data);
        if (!res.ok && !data.certificate) {
          setErrorMsg(
            data.message ||
              (isEn ? 'E-Certificate not found.' : 'E-Sertifikat tidak ditemukan.')
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg(
          isEn
            ? 'Failed to reach E-Certificate verification server.'
            : 'Gagal menghubungi server verifikasi E-Sertifikat.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [certCode, sig, isEn]);

  if (!certCode) return null;

  return (
    <div
      data-no-translate="true"
      className="fixed inset-0 z-60 flex items-start sm:items-center justify-center p-2 sm:p-5 bg-black/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-5xl border-2 rounded-2xl shadow-2xl overflow-hidden my-2 sm:my-auto max-h-[94vh] flex flex-col ${
          isDark
            ? 'bg-[#0F1B17] border-[#10B981]/45'
            : 'bg-[#FFFFFF] border-[#087F5B]/40'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0 ${
            isDark
              ? 'bg-[#112920] border-[#10B981]/30'
              : 'bg-[#E8F5EF] border-[#087F5B]/25'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#075B43] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#FFFFFF]" />
            </div>
            <div className="min-w-0">
              <h2
                className={`text-sm sm:text-base font-extrabold truncate ${
                  isDark ? 'text-[#ECFDF5]' : 'text-[#075B43]'
                }`}
              >
                {isEn
                  ? 'Gecko Data E-Certificate Authenticity Verification'
                  : 'Verifikasi Keaslian E-Sertifikat Data Gecko'}
              </h2>
              <p
                className={`text-[11px] font-mono truncate ${
                  isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                }`}
              >
                {certCode}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-lg border cursor-pointer shrink-0 ${
              isDark
                ? 'bg-[#0D1A15] hover:bg-[#152E24] text-[#A7F3D0] border-[#10B981]/35'
                : 'bg-[#FFFFFF] hover:bg-[#D5EFE2] text-[#075B43] border-[#087F5B]/25'
            }`}
            aria-label={isEn ? 'Close Verification Page' : 'Tutup Halaman Verifikasi'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className={`p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 ${
            isDark ? 'bg-[#0B1210]' : 'bg-[#F7FCF9]'
          }`}
        >
          {loading ? (
            <div
              className={`p-12 text-center rounded-2xl border space-y-3 ${
                isDark
                  ? 'bg-[#0F1B17] border-[#10B981]/30'
                  : 'bg-[#FFFFFF] border-[#087F5B]/25'
              }`}
            >
              <Loader2
                className={`w-8 h-8 animate-spin mx-auto ${
                  isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                }`}
              />
              <p
                className={`text-xs sm:text-sm font-semibold ${
                  isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                }`}
              >
                {isEn
                  ? 'Checking certificate digital signature in the GeckoHub.Id registry...'
                  : 'Memeriksa tanda tangan digital sertifikat di registri GeckoHub.Id...'}
              </p>
            </div>
          ) : errorMsg || !result?.certificate ? (
            <div
              className={`p-8 text-center rounded-2xl border space-y-2.5 ${
                isDark
                  ? 'bg-[#2A0E15] border-[#9F1239]'
                  : 'bg-[#FFFFFF] border-[#FECDD3]'
              }`}
            >
              <AlertTriangle
                className={`w-10 h-10 mx-auto ${
                  isDark ? 'text-[#FB7185]' : 'text-[#BE123C]'
                }`}
              />
              <h3
                className={`text-sm sm:text-base font-bold ${
                  isDark ? 'text-[#FECDD3]' : 'text-[#9F1239]'
                }`}
              >
                {isEn
                  ? 'Certificate Not Found or Invalid'
                  : 'Sertifikat Tidak Ditemukan atau Tidak Valid'}
              </h3>
              <p
                className={`text-xs max-w-md mx-auto ${
                  isDark ? 'text-[#FDA4AF]' : 'text-[#881337]'
                }`}
              >
                {errorMsg ||
                  result?.message ||
                  (isEn
                    ? 'Certificate code is not registered in the GeckoHub.Id system.'
                    : 'Kode sertifikat tidak terdaftar pada sistem GeckoHub.Id.')}
              </p>
            </div>
          ) : (
            <>
              {result.valid ? (
                <div
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isDark
                      ? 'bg-[#112920] border-[#10B981]/45'
                      : 'bg-[#E8F5EF] border-[#087F5B]/40'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                      }`}
                    />
                    <div>
                      <p
                        className={`text-xs sm:text-sm font-extrabold ${
                          isDark ? 'text-[#ECFDF5]' : 'text-[#075B43]'
                        }`}
                      >
                        {isEn
                          ? 'Authenticity Verified by GeckoHub.Id System'
                          : 'Terverifikasi Asli oleh Sistem GeckoHub.Id'}
                      </p>
                      <p
                        className={`text-[11px] ${
                          isDark ? 'text-[#D1FAE5]' : 'text-[#1B4332]'
                        }`}
                      >
                        {isEn
                          ? 'Certificate data and QR Code signature match the official database registry.'
                          : result.message ||
                            'Data sertifikat dan tanda tangan QR Code cocok dengan registri database resmi.'}
                      </p>
                    </div>
                  </div>

                  {onViewBreederProfile && result.certificate.farmName && (
                    <button
                      type="button"
                      onClick={() => {
                        const farm = result.certificate!.farmName;
                        onClose();
                        onViewBreederProfile(farm);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#075B43] hover:bg-[#087F5B] text-[#FFFFFF] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Store className="w-3.5 h-3.5" />
                      <span>
                        {isEn ? 'Visit Breeder Profile' : 'Kunjungi Profil Breeder'}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <div
                  className={`p-4 rounded-xl border flex items-start gap-2.5 ${
                    isDark
                      ? 'bg-[#3B0D18] border-[#9F1239]'
                      : 'bg-[#FFF1F2] border-[#FECDD3]'
                  }`}
                >
                  <AlertTriangle
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      isDark ? 'text-[#FB7185]' : 'text-[#BE123C]'
                    }`}
                  />
                  <div>
                    <p
                      className={`text-xs sm:text-sm font-extrabold ${
                        isDark ? 'text-[#FECDD3]' : 'text-[#9F1239]'
                      }`}
                    >
                      {isEn ? 'QR Code Verification Warning' : 'Peringatan Verifikasi QR Code'}
                    </p>
                    <p
                      className={`text-[11px] ${
                        isDark ? 'text-[#FDA4AF]' : 'text-[#881337]'
                      }`}
                    >
                      {isEn
                        ? 'The certificate digital signature is invalid or has been modified.'
                        : result.message ||
                          'Tanda tangan digital sertifikat tidak valid atau telah diubah.'}
                    </p>
                  </div>
                </div>
              )}

              <CertificateDocumentAndPedigree
                certificate={result.certificate}
                theme={theme}
                appLanguage={appLanguage}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
