import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { GeckoItem, SellerInfo } from '../types/gecko';
import { GeckoCertificate, PedigreeAncestorNode } from '../types/certificate';
import { AppLanguage } from '../utils/autoTranslate';

interface GeckoCertificateSectionProps {
  seller: SellerInfo;
  breederGeckos: GeckoItem[];
  isOwner: boolean;
  currentBreeder?: SellerInfo | null;
  onOpenVerifyPreview?: (certCode: string, sig: string) => void;
  theme?: 'dark' | 'light';
  appLanguage?: AppLanguage;
}

interface AncestorFormState {
  name: string;
  registryId: string;
  morph: string;
  species: string;
  gender: 'Male' | 'Female' | 'Unsexed';
  photoUrl: string;
  certificateCode: string;
  evidenceNote: string;
  evidenceProofUrl: string;
}

const EMPTY_ANCESTOR = (gender: 'Male' | 'Female'): AncestorFormState => ({
  name: '',
  registryId: '',
  morph: '',
  species: '',
  gender,
  photoUrl: '',
  certificateCode: '',
  evidenceNote: '',
  evidenceProofUrl: ''
});

function nodeToFormState(
  node: PedigreeAncestorNode | null | undefined,
  defaultGender: 'Male' | 'Female'
): AncestorFormState {
  if (!node) return EMPTY_ANCESTOR(defaultGender);
  return {
    name: node.name || '',
    registryId: node.registryId || '',
    morph: node.morph || '',
    species: node.species || '',
    gender: node.gender || defaultGender,
    photoUrl: node.photoUrl || '',
    certificateCode: node.certificateCode || '',
    evidenceNote: node.evidenceNote || '',
    evidenceProofUrl: node.evidenceProofUrl || ''
  };
}

function formStateToPayload(
  form: AncestorFormState,
  relationKey: PedigreeAncestorNode['relationKey'],
  relationLabel: string
): Partial<PedigreeAncestorNode> | null {
  if (
    !form.name.trim() &&
    !form.registryId.trim() &&
    !form.morph.trim() &&
    !form.photoUrl.trim()
  ) {
    return null;
  }
  return {
    relationKey,
    relationLabel,
    name: form.name.trim() || undefined,
    registryId: form.registryId.trim() || undefined,
    morph: form.morph.trim() || undefined,
    species: form.species.trim() || undefined,
    gender: form.gender,
    photoUrl: form.photoUrl.trim() || undefined,
    certificateCode: form.certificateCode.trim() || undefined,
    evidenceNote: form.evidenceNote.trim() || undefined,
    evidenceProofUrl: form.evidenceProofUrl.trim() || undefined
  };
}

const MAX_GECKO_PHOTO_BYTES = 2 * 1024 * 1024;

function validateGeckoPhotoFile(file: File): 'ok' | 'format' | 'size' {
  const mime = (file.type || '').toLowerCase();
  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png'];
  const hasValidExt = /\.(jpe?g|png)$/i.test(file.name);
  if (mime && !allowedMimes.includes(mime)) {
    return 'format';
  }
  if (!mime && !hasValidExt) {
    return 'format';
  }
  if (file.name.includes('.') && !hasValidExt) {
    return 'format';
  }
  if (file.size > MAX_GECKO_PHOTO_BYTES) {
    return 'size';
  }
  return 'ok';
}

async function compressCertificateImage(file: File, maxWidth = 1200): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const isPng = file.type.toLowerCase() === 'image/png' || /\.png$/i.test(file.name);
      const img = new Image();
      img.onload = () => {
        if (
          img.width <= maxWidth &&
          img.height <= maxWidth &&
          file.size <= MAX_GECKO_PHOTO_BYTES
        ) {
          resolve(raw);
          return;
        }
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        if (isPng) {
          const pngData = canvas.toDataURL('image/png');
          if (pngData.length * 0.75 <= MAX_GECKO_PHOTO_BYTES) {
            resolve(pngData);
            return;
          }
          if (file.size <= MAX_GECKO_PHOTO_BYTES) {
            resolve(raw);
            return;
          }
        }
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function getCertificateCopy(isEn: boolean) {
  if (isEn) {
    return {
      certTitle: 'Gecko Data Pedigree',
      certSubtitle: 'Certificate of Authenticity',
      verified: 'Verified',
      awaitingEvidence: 'Awaiting Evidence',
      verifiedDesc:
        'Data has been verified by GeckoHub.Id, scan this barcode to view lineage history details',
      geckoPhoto: 'Gecko Photo',
      notRecorded: 'Not recorded',
      breederNameLabel: 'Breeder Name',
      speciesLabel: 'Species',
      generationStatusLabel: 'Generation Status',
      morphLabel: 'Morph',
      sexLabel: 'Sex',
      sireLabel: 'Sire',
      damLabel: 'Dam',
      hatchingDateLabel: 'DOB',
      pedigreeTitle: 'Lineage History (Pedigree)',
      pedigreeSubtitle: 'Connected genetic lineage across generations',
      viewDetail: 'View Detail',
      currentGecko: 'Current Generation',
      sireTitle: 'Male Parent (Sire)',
      damTitle: 'Female Parent (Dam)',
      prevGenSire: 'Previous Generation (Sire)',
      prevGenDam: 'Previous Generation (Dam)',
      parentUnavailable: 'Parent data not yet available',
      recordedParent: 'Recorded Parent',
      downloadCert: 'Download',
      downloading: 'Downloading...',
      deleteBtn: 'Delete',
      editBtn: 'Edit',
      issueBtn: 'Issue E-Certificate',
      loadingText: 'Loading Gecko Data Pedigree...',
      emptyDesc: (farm: string) =>
        `${farm} has not issued a Gecko Data Pedigree on GeckoHub.Id yet.`,
      detailModalTitle: 'Lineage History Detail',
      certCodePrefix: 'Certificate Code',
      closeDetailAria: 'Close Pedigree Detail',
      currentGenHeading: 'Current Generation',
      directParentsHeading: 'Direct Parents (Sire & Dam)',
      grandparentsHeading: 'Previous Generation (Grandparents)',
      paternalGrandsire: 'Paternal Grandsire (Sire of Sire)',
      paternalGranddam: 'Paternal Granddam (Dam of Sire)',
      maternalGrandsire: 'Maternal Grandsire (Sire of Dam)',
      maternalGranddam: 'Maternal Granddam (Dam of Dam)',
      certRefLabel: 'Certificate Reference:',
      evidenceLabel: 'Evidence / Notes:',
      noteLabel: 'Notes:',
      viewProofAttachment: 'View Evidence Attachment',
      closeDetailBtn: 'Close',
      formEditTitle: 'Edit Gecko Data Pedigree',
      formCreateTitle: 'Issue Gecko Data Pedigree',
      formSubtitle: 'Data is saved directly in the database',
      catalogSelectLabel: 'Import Data from Your Gecko Catalog (Optional)',
      catalogManualOption: '-- Enter Manually / Custom Catalog --',
      specimenNameLabel: 'Gecko Specimen Name / ID *',
      specimenNamePlaceholder: 'Example: Black Night Pure Bloodline Grade A+',
      speciesPlaceholder: 'Example: Eublepharis macularius',
      generationPlaceholder: 'Example: F1 / F2 / F4 / CB',
      morphPlaceholder: 'Example: Black Night Pure High Melanistic',
      sexPlaceholder: 'Male / Female',
      hatchingPlaceholder: 'Example: August 14, 2025',
      geckoPhotoLabel: 'Upload Gecko Photo *',
      photoFormatHint: 'Supported formats: JPG, JPEG, PNG · Max. 2 MB',
      uploadPhotoBtn: 'Choose Photo',
      replacePhotoBtn: 'Change Photo',
      removePhotoBtn: 'Remove Photo',
      photoReady: 'Photo ready',
      noPhoto: 'No photo uploaded yet',
      errPhotoFormat: 'Unsupported file format. Please upload JPG, JPEG, or PNG.',
      errPhotoSize: 'File size exceeds the 2 MB maximum limit.',
      parentSectionTitle: 'Parent Data (Sire & Dam)',
      parentSectionHint:
        'The "Verified" lineage status becomes active when supported by pairing records, evidence attachment, or parent certificate code.',
      parentNamePlaceholder: 'Parent Name / Morph',
      parentIdPlaceholder: 'Parent ID',
      parentCertPlaceholder: 'Cert Code (Optional)',
      parentEvidencePlaceholder: 'Pairing Proof / Notes (min 6 chars to verify)',
      uploadAncestorPhotoBtn: 'Upload Photo',
      ancestorPhotoPreviewAlt: 'Parent Photo Preview',
      grandparentSectionTitle: 'Previous Generation (Grandparents — Optional)',
      grandparentNamePlaceholder: 'Leave blank if data is unavailable',
      grandparentNotePlaceholder: 'Supporting notes / evidence (optional)',
      cancelBtn: 'Cancel',
      savingBtn: 'Saving...',
      saveChangesBtn: 'Save Changes',
      submitCreateBtn: 'Issue Certificate',
      errLoad: 'Failed to load E-Certificates.',
      errPhotoRequired: 'Gecko photo must be uploaded or selected from catalog.',
      errSave: 'Failed to save E-Certificate.',
      errSaveGeneric: 'An error occurred while saving.',
      errDelete: 'Failed to delete E-Certificate.',
      scanHint: 'Scan or tap QR to verify'
    };
  }
  return {
    certTitle: 'E-Sertifikat Data Gecko',
    certSubtitle: 'Certificate of Authenticity',
    verified: 'Terverifikasi',
    awaitingEvidence: 'Menunggu Bukti',
    verifiedDesc:
      'Data telah diverifikasi oleh GeckoHub.Id, scan barcode ini untuk melihat detail riwayat indukan',
    geckoPhoto: 'Foto Gecko',
    notRecorded: 'Belum tercatat',
    breederNameLabel: 'Nama Breeder',
    speciesLabel: 'Species',
    generationStatusLabel: 'Status Generasi',
    morphLabel: 'Morph',
    sexLabel: 'Sex',
    sireLabel: 'Sire',
    damLabel: 'Dam',
    hatchingDateLabel: 'DOB',
    pedigreeTitle: 'Riwayat Indukan (Pedigree)',
    pedigreeSubtitle: 'Silsilah genetik terhubung antar generasi',
    viewDetail: 'Lihat Detail',
    currentGecko: 'Generasi Saat Ini',
    sireTitle: 'Indukan Jantan (Sire)',
    damTitle: 'Indukan Betina (Dam)',
    prevGenSire: 'Generasi Sebelumnya (Sire)',
    prevGenDam: 'Generasi Sebelumnya (Dam)',
    parentUnavailable: 'Data indukan belum tersedia',
    recordedParent: 'Indukan Tercatat',
    downloadCert: 'Download',
    downloading: 'Mengunduh...',
    deleteBtn: 'Hapus',
    editBtn: 'Edit',
    issueBtn: 'Terbitkan E-Sertifikat',
    loadingText: 'Memuat E-Sertifikat Data Gecko...',
    emptyDesc: (farm: string) =>
      `${farm} belum menerbitkan E-Sertifikat Data Gecko di GeckoHub.Id.`,
    detailModalTitle: 'Detail Riwayat Indukan',
    certCodePrefix: 'Kode Sertifikat',
    closeDetailAria: 'Tutup Detail Pedigree',
    currentGenHeading: 'Generasi Saat Ini',
    directParentsHeading: 'Indukan Langsung (Orang Tua)',
    grandparentsHeading: 'Generasi Sebelumnya (Kakek & Nenek Indukan)',
    paternalGrandsire: 'Kakek Paternal (Sire of Sire)',
    paternalGranddam: 'Nenek Paternal (Dam of Sire)',
    maternalGrandsire: 'Kakek Maternal (Sire of Dam)',
    maternalGranddam: 'Nenek Maternal (Dam of Dam)',
    certRefLabel: 'Referensi Sertifikat:',
    evidenceLabel: 'Bukti / Catatan:',
    noteLabel: 'Catatan:',
    viewProofAttachment: 'Lihat Lampiran Bukti',
    closeDetailBtn: 'Tutup',
    formEditTitle: 'Edit E-Sertifikat Data Gecko',
    formCreateTitle: 'Terbitkan E-Sertifikat Data Gecko',
    formSubtitle: 'Data tersimpan langsung di database',
    catalogSelectLabel: 'Ambil Data dari Katalog Gecko Anda (Opsional)',
    catalogManualOption: '-- Isi Manual / Katalog Kustom --',
    specimenNameLabel: 'Nama / ID Spesimen Gecko *',
    specimenNamePlaceholder: 'Contoh: Black Night Pure Bloodline Grade A+',
    speciesPlaceholder: 'Contoh: Eublepharis macularius',
    generationPlaceholder: 'Contoh: F1 / F2 / F4 / CB',
    morphPlaceholder: 'Contoh: Black Night Pure High Melanistic',
    sexPlaceholder: 'Male / Female',
    hatchingPlaceholder: 'Contoh: 14 Agustus 2025',
    geckoPhotoLabel: 'Upload Foto Gecko *',
    photoFormatHint: 'Format yang didukung: JPG, JPEG, PNG · Maksimal 2 MB',
    uploadPhotoBtn: 'Pilih Foto',
    replacePhotoBtn: 'Ganti Foto',
    removePhotoBtn: 'Hapus Foto',
    photoReady: 'Foto siap digunakan',
    noPhoto: 'Belum ada foto yang dipilih',
    errPhotoFormat: 'Format file tidak didukung. Gunakan foto berformat JPG, JPEG, atau PNG.',
    errPhotoSize: 'Ukuran file melebihi batas maksimal 2 MB.',
    parentSectionTitle: 'Data Indukan (Sire & Dam)',
    parentSectionHint:
      'Status "Terverifikasi" pada silsilah hanya aktif jika disertai bukti catatan breeding, lampiran bukti, atau kode sertifikat indukan.',
    parentNamePlaceholder: 'Nama / Morph Indukan',
    parentIdPlaceholder: 'ID Indukan',
    parentCertPlaceholder: 'Kode Cert (Opsional)',
    parentEvidencePlaceholder: 'Bukti / Catatan Pairing (min 6 karakter untuk verifikasi)',
    uploadAncestorPhotoBtn: 'Upload Foto',
    ancestorPhotoPreviewAlt: 'Preview Foto Indukan',
    grandparentSectionTitle: 'Generasi Sebelumnya (Kakek & Nenek Indukan — Opsional)',
    grandparentNamePlaceholder: 'Kosongkan jika data belum tersedia',
    grandparentNotePlaceholder: 'Catatan / Bukti pendukung (opsional)',
    cancelBtn: 'Batal',
    savingBtn: 'Menyimpan...',
    saveChangesBtn: 'Simpan Perubahan',
    submitCreateBtn: 'Terbitkan Sertifikat',
    errLoad: 'Gagal memuat data E-Sertifikat.',
    errPhotoRequired: 'Foto gecko wajib diunggah atau dipilih dari katalog.',
    errSave: 'Gagal menyimpan E-Sertifikat.',
    errSaveGeneric: 'Terjadi kesalahan saat menyimpan.',
    errDelete: 'Gagal menghapus E-Sertifikat.',
    scanHint: 'Scan atau ketuk QR untuk verifikasi'
  };
}

function renderStatusBadge(
  node: PedigreeAncestorNode,
  isDark: boolean,
  copy: ReturnType<typeof getCertificateCopy>
) {
  if (node.verificationStatus === 'verified') {
    return null;
  }
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap border ${
        isDark
          ? 'bg-[#2E2109] border-[#F59E0B]/45 text-[#FCD34D]'
          : 'bg-[#FEF3C7] border-[#D97706]/40 text-[#92400E]'
      }`}
    >
      <Clock
        className={`w-3 h-3 shrink-0 ${isDark ? 'text-[#FBBF24]' : 'text-[#B45309]'}`}
      />
      <span>{copy.awaitingEvidence}</span>
    </span>
  );
}

const AncestorCard: React.FC<{
  node: PedigreeAncestorNode | null | undefined;
  relationTitle: string;
  compact?: boolean;
  isDark: boolean;
  copy: ReturnType<typeof getCertificateCopy>;
}> = ({ node, relationTitle, compact = false, isDark, copy }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [node?.photoUrl]);

  if (!node) {
    return (
      <div
        className={`rounded-xl border border-dashed ${
          isDark
            ? 'border-[#10B981]/35 bg-[#0B1511]'
            : 'border-[#087F5B]/35 bg-[#F4FAF7]'
        } ${compact ? 'p-2.5' : 'p-3'}`}
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <span
            className={`text-[10px] font-bold uppercase tracking-wide ${
              isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
            }`}
          >
            {relationTitle}
          </span>
        </div>
        <p
          className={`text-[11px] font-medium ${
            isDark ? 'text-[#94A3B8]' : 'text-[#4A6B5C]'
          }`}
        >
          {copy.parentUnavailable}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border shadow-xs ${
        isDark
          ? 'border-[#10B981]/35 bg-[#0D1A15]'
          : 'border-[#087F5B]/30 bg-[#FFFFFF]'
      } ${compact ? 'p-2.5' : 'p-3'}`}
    >
      <div className="flex items-start gap-2.5">
        <div
          className={`${
            compact ? 'w-10 h-10' : 'w-12 h-12'
          } rounded-lg overflow-hidden border shrink-0 flex items-center justify-center ${
            isDark
              ? 'bg-[#112920] border-[#10B981]/35'
              : 'bg-[#E8F5EF] border-[#087F5B]/25'
          }`}
        >
          {node.photoUrl && !imgError ? (
            <img
              src={node.photoUrl}
              alt={node.name || relationTitle}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <ImageIcon
              className={`w-4 h-4 ${isDark ? 'text-[#34D399]' : 'text-[#087F5B]'}`}
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <span
              className={`text-[10px] font-bold uppercase tracking-wide ${
                isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
              }`}
            >
              {relationTitle}
            </span>
            {renderStatusBadge(node, isDark, copy)}
          </div>

          <p
            className={`text-xs font-bold truncate ${
              isDark ? 'text-[#ECFDF5]' : 'text-[#075B43]'
            }`}
          >
            {node.name || node.morph || copy.recordedParent}
          </p>

          <div
            className={`flex items-center gap-1.5 flex-wrap text-[10px] ${
              isDark ? 'text-[#CBD5E1]' : 'text-[#335C49]'
            }`}
          >
            {node.registryId && (
              <span
                className={`font-mono font-semibold px-1.5 py-0.5 rounded ${
                  isDark
                    ? 'text-[#6EE7B7] bg-[#112920]'
                    : 'text-[#075B43] bg-[#E8F5EF]'
                }`}
              >
                ID: {node.registryId}
              </span>
            )}
            {node.gender && (
              <span
                className={`px-1.5 py-0.5 rounded border font-medium ${
                  isDark
                    ? 'bg-[#10221B] border-[#10B981]/25 text-[#E2E8F0]'
                    : 'bg-[#F1F8F4] border-[#087F5B]/20 text-[#335C49]'
                }`}
              >
                {node.gender}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const CertificateDocumentAndPedigree: React.FC<{
  certificate: GeckoCertificate;
  onOpenVerifyPreview?: (certCode: string, sig: string) => void;
  canDelete?: boolean;
  onDelete?: () => void;
  theme?: 'dark' | 'light';
  appLanguage?: AppLanguage;
}> = ({
  certificate,
  onOpenVerifyPreview,
  canDelete = false,
  onDelete,
  theme = 'dark',
  appLanguage = 'id'
}) => {
  const isDark = theme === 'dark';
  const isEn = appLanguage === 'en';
  const copy = useMemo(() => getCertificateCopy(isEn), [isEn]);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [photoFailed, setPhotoFailed] = useState(false);
  const [showPedigreeDetail, setShowPedigreeDetail] = useState(false);
  const [downloadingCert, setDownloadingCert] = useState(false);

  const liveVerificationUrl = useMemo(() => {
    const browserOrigin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const isBrowserLive =
      Boolean(browserOrigin) &&
      !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(browserOrigin);

    const rawServerUrl = certificate.verificationUrl || '';
    let serverOrigin = '';
    if (rawServerUrl) {
      try {
        const parsed = new URL(rawServerUrl);
        if (!/^(localhost|127\.0\.0\.1)$/i.test(parsed.hostname)) {
          serverOrigin = parsed.origin;
        }
      } catch {
        // ignore invalid server URL
      }
    }

    const chosenOrigin = isBrowserLive
      ? browserOrigin
      : serverOrigin || browserOrigin || 'https://geckohub.id';

    const params = new URLSearchParams({
      cert: certificate.certificateCode,
      sig: certificate.signature
    });
    return `${chosenOrigin}/?${params.toString()}`;
  }, [certificate.verificationUrl, certificate.certificateCode, certificate.signature]);

  useEffect(() => {
    setPhotoFailed(false);
  }, [certificate.photoUrl]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(liveVerificationUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0A0A0A',
        light: '#FFFFFF'
      }
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [liveVerificationUrl]);

  const loadImageForCanvas = (src: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      if (!src) {
        resolve(null);
        return;
      }
      const img = new Image();
      if (!src.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const drawRoundedRectPath = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // Downloaded Certificate PNG ALWAYS renders on crisp white (#FFFFFF) background regardless of platform theme
  const handleDownloadCertificate = async () => {
    if (downloadingCert) return;
    setDownloadingCert(true);
    try {
      const width = 1400;
      const height = 860;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Always pure White background for downloaded PNG certificate
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      // Outer & inner emerald borders
      ctx.strokeStyle = 'rgba(8, 127, 91, 0.45)';
      ctx.lineWidth = 4;
      drawRoundedRectPath(ctx, 24, 24, width - 48, height - 48, 24);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(8, 127, 91, 0.25)';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, 44, 44, width - 88, height - 88, 18);
      ctx.stroke();

      // Header centered (enlarged typography)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#075B43';
      ctx.font = 'bold 52px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      ctx.fillText(copy.certTitle, width / 2, 106);

      ctx.fillStyle = '#087F5B';
      ctx.font = 'italic 600 28px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      const subTitle = copy.certSubtitle;
      ctx.fillText(subTitle, width / 2, 148);
      const subWidth = ctx.measureText(subTitle).width;

      ctx.strokeStyle = 'rgba(8, 127, 91, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(width / 2 - subWidth / 2 - 125, 139);
      ctx.lineTo(width / 2 - subWidth / 2 - 20, 139);
      ctx.moveTo(width / 2 + subWidth / 2 + 20, 139);
      ctx.lineTo(width / 2 + subWidth / 2 + 125, 139);
      ctx.stroke();

      // Divider line
      ctx.strokeStyle = 'rgba(8, 127, 91, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(76, 180);
      ctx.lineTo(width - 76, 180);
      ctx.stroke();

      // Left column: Gecko Photo + QR left & justified paragraph right
      const leftX = 76;
      const photoSize = 416;
      const photoY = 208;

      ctx.save();
      drawRoundedRectPath(ctx, leftX, photoY, photoSize, photoSize, 18);
      ctx.fillStyle = '#E8F5EF';
      ctx.fill();
      ctx.clip();

      const geckoImg = await loadImageForCanvas(certificate.photoUrl);
      if (geckoImg) {
        const scale = Math.max(photoSize / geckoImg.width, photoSize / geckoImg.height);
        const drawW = geckoImg.width * scale;
        const drawH = geckoImg.height * scale;
        ctx.drawImage(
          geckoImg,
          leftX + (photoSize - drawW) / 2,
          photoY + (photoSize - drawH) / 2,
          drawW,
          drawH
        );
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(8, 127, 91, 0.35)';
      ctx.lineWidth = 2.5;
      drawRoundedRectPath(ctx, leftX, photoY, photoSize, photoSize, 18);
      ctx.stroke();

      // QR Verification box bottom-left (barcode on LEFT, justified text on RIGHT)
      const qrBoxY = 648;
      const qrBoxH = 142;
      ctx.fillStyle = '#E8F5EF';
      drawRoundedRectPath(ctx, leftX, qrBoxY, photoSize, qrBoxH, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 127, 91, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // High-contrast QR frame on the left
      const qrTileSize = 116;
      const qrTileX = leftX + 13;
      const qrTileY = qrBoxY + 13;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRectPath(ctx, qrTileX, qrTileY, qrTileSize, qrTileSize, 12);
      ctx.fill();
      ctx.strokeStyle = '#087F5B';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const freshQr =
        qrDataUrl ||
        (await QRCode.toDataURL(liveVerificationUrl, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#0A0A0A', light: '#FFFFFF' }
        }));
      const qrImg = await loadImageForCanvas(freshQr);
      if (qrImg) {
        ctx.drawImage(qrImg, qrTileX + 5, qrTileY + 5, qrTileSize - 10, qrTileSize - 10);
      }

      // Justified paragraph + certificate code below paragraph on the right side of QR
      const textStartX = qrTileX + qrTileSize + 16;
      const maxTextWidth = leftX + photoSize - textStartX - 16;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1B4332';
      ctx.font = '14px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

      const words = copy.verifiedDesc.trim().split(/\s+/);
      const lineGroups: string[][] = [];
      let currentGroup: string[] = [];
      for (const word of words) {
        const candidate = currentGroup.length ? `${currentGroup.join(' ')} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxTextWidth) {
          currentGroup.push(word);
        } else {
          if (currentGroup.length) lineGroups.push(currentGroup);
          currentGroup = [word];
        }
      }
      if (currentGroup.length) lineGroups.push(currentGroup);

      const lineHeight = 18;
      const blockHeight = lineGroups.length * lineHeight + 24;
      const firstLineY = qrBoxY + Math.max(24, Math.round((qrBoxH - blockHeight) / 2) + 12);

      lineGroups.forEach((lineWords, idx) => {
        const lineY = firstLineY + idx * lineHeight;
        const isLastLine = idx === lineGroups.length - 1;
        if (isLastLine || lineWords.length <= 1) {
          ctx.fillText(lineWords.join(' '), textStartX, lineY);
          return;
        }
        const wordsWidth = lineWords.reduce((sum, w) => sum + ctx.measureText(w).width, 0);
        const spaceWidth = (maxTextWidth - wordsWidth) / (lineWords.length - 1);
        let cursorX = textStartX;
        lineWords.forEach((w) => {
          ctx.fillText(w, cursorX, lineY);
          cursorX += ctx.measureText(w).width + spaceWidth;
        });
      });

      ctx.fillStyle = '#087F5B';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        certificate.certificateCode,
        textStartX,
        firstLineY + lineGroups.length * lineHeight + 6
      );

      // Right column: Info card
      const rightX = 530;
      const rightW = width - rightX - 76;
      const rightY = 208;
      const rightH = 582;

      ctx.fillStyle = '#F7FCF9';
      drawRoundedRectPath(ctx, rightX, rightY, rightW, rightH, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 127, 91, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const rowsToDraw: Array<{ label: string; value: string }> = [
        {
          label: copy.breederNameLabel,
          value: certificate.farmName || certificate.breederName
        },
        { label: copy.speciesLabel, value: certificate.species },
        { label: copy.generationStatusLabel, value: certificate.generationStatus },
        { label: copy.morphLabel, value: certificate.morph },
        { label: copy.sexLabel, value: certificate.sex },
        {
          label: copy.sireLabel,
          value: certificate.sireLabel || certificate.sireNode?.name || copy.notRecorded
        },
        {
          label: copy.damLabel,
          value: certificate.damLabel || certificate.damNode?.name || copy.notRecorded
        },
        { label: copy.hatchingDateLabel, value: certificate.hatchingDate }
      ];

      ctx.textAlign = 'left';
      rowsToDraw.forEach((row, idx) => {
        const y = rightY + 66 + idx * 66;
        ctx.fillStyle = '#075B43';
        ctx.font = 'bold 18px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
        ctx.fillText(row.label, rightX + 30, y);

        ctx.fillStyle = '#087F5B';
        ctx.fillText(':', rightX + 250, y);

        ctx.fillStyle = '#1B4332';
        ctx.font = '500 18px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
        const val = row.value.length > 42 ? `${row.value.slice(0, 40)}...` : row.value;
        ctx.fillText(val, rightX + 272, y);

        if (idx < rowsToDraw.length - 1) {
          ctx.strokeStyle = 'rgba(8, 127, 91, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(rightX + 30, y + 22);
          ctx.lineTo(rightX + rightW - 30, y + 22);
          ctx.stroke();
        }
      });

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `E-Sertifikat-${certificate.certificateCode}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingCert(false);
    }
  };

  const infoRows: Array<{ label: string; value: string }> = [
    {
      label: copy.breederNameLabel,
      value: certificate.farmName || certificate.breederName
    },
    {
      label: copy.speciesLabel,
      value: certificate.species
    },
    {
      label: copy.generationStatusLabel,
      value: certificate.generationStatus
    },
    {
      label: copy.morphLabel,
      value: certificate.morph
    },
    {
      label: copy.sexLabel,
      value: certificate.sex
    },
    {
      label: copy.sireLabel,
      value: certificate.sireLabel || certificate.sireNode?.name || copy.notRecorded
    },
    {
      label: copy.damLabel,
      value: certificate.damLabel || certificate.damNode?.name || copy.notRecorded
    },
    {
      label: copy.hatchingDateLabel,
      value: certificate.hatchingDate
    }
  ];

  return (
    <div data-no-translate="true" className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* KOLOM KIRI: DESAIN E-SERTIFIKAT DATA GECKO */}
        <div
          className={`lg:col-span-7 border-2 rounded-2xl p-5 sm:p-7 relative overflow-hidden ${
            isDark
              ? 'bg-[#0F1B17] border-[#10B981]/45 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)]'
              : 'bg-[#FFFFFF] border-[#087F5B]/35 shadow-[0_12px_32px_-12px_rgba(7,91,67,0.18)]'
          }`}
        >
          <div
            className={`border rounded-xl p-4 sm:p-6 space-y-5 ${
              isDark
                ? 'bg-[#11201B] border-[#10B981]/30'
                : 'bg-[#FFFFFF] border-[#087F5B]/20'
            }`}
          >
            {/* Header Sertifikat (Rata Tengah, Ukuran Lebih Besar, Tanpa Logo, Tanpa Signature) */}
            <div className="text-center space-y-2">
              <h3
                className={`text-2xl sm:text-3xl md:text-[32px] font-extrabold tracking-tight leading-tight ${
                  isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                }`}
              >
                {copy.certTitle}
              </h3>
              <div className="flex items-center justify-center gap-3">
                <span
                  className={`h-px flex-1 max-w-[110px] ${
                    isDark ? 'bg-[#10B981]/50' : 'bg-[#087F5B]/45'
                  }`}
                />
                <p
                  className={`text-sm sm:text-base italic font-semibold ${
                    isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                  }`}
                >
                  {copy.certSubtitle}
                </p>
                <span
                  className={`h-px flex-1 max-w-[110px] ${
                    isDark ? 'bg-[#10B981]/50' : 'bg-[#087F5B]/45'
                  }`}
                />
              </div>
            </div>

            <div
              className={`h-px ${isDark ? 'bg-[#10B981]/25' : 'bg-[#087F5B]/20'}`}
            />

            {/* Isi Sertifikat: Foto & QR Kiri | Data Gecko Kanan */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
              {/* Kiri: Foto Gecko Besar + QR Code di Kiri Bawah */}
              <div className="sm:col-span-5 flex flex-col justify-between gap-4">
                <div
                  className={`aspect-[4/3] sm:aspect-square w-full rounded-xl overflow-hidden border-2 flex items-center justify-center shadow-sm ${
                    isDark
                      ? 'border-[#10B981]/40 bg-[#0B1713]'
                      : 'border-[#087F5B]/30 bg-[#E8F5EF]'
                  }`}
                >
                  {certificate.photoUrl && !photoFailed ? (
                    <img
                      src={certificate.photoUrl}
                      alt={certificate.morph || certificate.species}
                      onError={() => setPhotoFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className={`flex flex-col items-center gap-1.5 p-4 text-center ${
                        isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                      }`}
                    >
                      <ImageIcon className="w-8 h-8" />
                      <span className="text-xs font-medium">{copy.geckoPhoto}</span>
                    </div>
                  )}
                </div>

                {/* Bagian Bawah Kiri: QR Code di Tengah + Paragraf Justify di Bawahnya */}
                <div
                  className={`border rounded-xl p-3.5 flex flex-col items-center gap-2.5 ${
                    isDark
                      ? 'bg-[#0E241C] border-[#10B981]/35'
                      : 'bg-[#E8F5EF] border-[#087F5B]/30'
                  }`}
                >
                  <a
                    href={liveVerificationUrl}
                    onClick={(e) => {
                      if (onOpenVerifyPreview) {
                        e.preventDefault();
                        onOpenVerifyPreview(
                          certificate.certificateCode,
                          certificate.signature
                        );
                      }
                    }}
                    title={copy.scanHint}
                    aria-label={copy.scanHint}
                    className="w-28 h-28 rounded-xl border-2 border-[#087F5B] bg-[#FFFFFF] p-1.5 shrink-0 flex items-center justify-center shadow-xs hover:scale-[1.02] transition-transform cursor-pointer"
                  >
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR ${certificate.certificateCode}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <QrCode className="w-10 h-10 text-[#075B43]" />
                    )}
                  </a>

                  <div className="w-full space-y-2">
                    <p
                      className={`text-[11px] font-mono font-semibold text-center ${
                        isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                      }`}
                    >
                      {certificate.certificateCode}
                    </p>
                    <p
                      className={`text-[11px] font-medium leading-snug text-justify ${
                        isDark ? 'text-[#D1FAE5]' : 'text-[#1B4332]'
                      }`}
                    >
                      {copy.verifiedDesc}
                    </p>
                  </div>
                </div>
              </div>

              {/* Kanan: Tabel Informasi Gecko (Tanpa label Identitas Spesimen & tanpa nama spesimen) */}
              <div
                className={`sm:col-span-7 flex flex-col justify-between border rounded-xl p-4 ${
                  isDark
                    ? 'bg-[#0D1A15] border-[#10B981]/30'
                    : 'bg-[#F7FCF9] border-[#087F5B]/25'
                }`}
              >
                <dl
                  className={`divide-y text-xs sm:text-[13px] flex-1 ${
                    isDark ? 'divide-[#10B981]/20' : 'divide-[#087F5B]/15'
                  }`}
                >
                  {infoRows.map((row) => (
                    <div
                      key={row.label}
                      className="py-2 grid grid-cols-12 gap-2 items-baseline"
                    >
                      <dt
                        className={`col-span-5 font-semibold ${
                          isDark ? 'text-[#6EE7B7]' : 'text-[#075B43]'
                        }`}
                      >
                        {row.label}
                      </dt>
                      <dd
                        className={`col-span-7 font-medium flex items-baseline gap-1.5 break-words ${
                          isDark ? 'text-[#E2E8F0]' : 'text-[#1B4332]'
                        }`}
                      >
                        <span
                          className={`font-bold shrink-0 ${
                            isDark ? 'text-[#10B981]' : 'text-[#087F5B]'
                          }`}
                        >
                          :
                        </span>
                        <span>{row.value}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN: PANEL RIWAYAT INDUKAN (PEDIGREE) */}
        <div
          className={`lg:col-span-5 border rounded-2xl p-4 sm:p-5 space-y-4 ${
            isDark
              ? 'bg-[#0F1B17] border-[#10B981]/35 shadow-[0_10px_26px_-12px_rgba(0,0,0,0.55)]'
              : 'bg-[#FFFFFF] border-[#087F5B]/30 shadow-[0_10px_26px_-12px_rgba(7,91,67,0.14)]'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 pb-3 border-b ${
              isDark ? 'border-[#10B981]/25' : 'border-[#087F5B]/20'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-[#112920] border-[#10B981]/35'
                    : 'bg-[#E8F5EF] border-[#087F5B]/30'
                }`}
              >
                <GitBranch
                  className={`w-4 h-4 ${isDark ? 'text-[#6EE7B7]' : 'text-[#075B43]'}`}
                />
              </div>
              <div className="min-w-0">
                <h4
                  className={`text-sm font-bold truncate ${
                    isDark ? 'text-[#ECFDF5]' : 'text-[#075B43]'
                  }`}
                >
                  {copy.pedigreeTitle}
                </h4>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowPedigreeDetail(true)}
              className="px-3 py-1.5 rounded-lg bg-[#075B43] hover:bg-[#087F5B] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              {copy.viewDetail}
            </button>
          </div>

          {/* Pohon Silsilah Terhubung */}
          <div className="space-y-0">
            {/* Generasi 1: Gecko Saat Ini */}
            <div
              className={`rounded-xl border-2 p-3 ${
                isDark
                  ? 'border-[#10B981]/65 bg-[#112920]'
                  : 'border-[#087F5B] bg-[#E8F5EF]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-lg overflow-hidden border shrink-0 ${
                    isDark
                      ? 'border-[#10B981]/45 bg-[#0B1713]'
                      : 'border-[#087F5B]/40 bg-[#FFFFFF]'
                  }`}
                >
                  {certificate.photoUrl && !photoFailed ? (
                    <img
                      src={certificate.photoUrl}
                      alt={certificate.morph || certificate.species}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ImageIcon
                        className={`w-4 h-4 ${
                          isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                        }`}
                      />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                      }`}
                    >
                      {copy.currentGecko} • {certificate.generationStatus}
                    </span>
                  </div>
                  <p
                    className={`text-xs font-bold truncate mt-0.5 ${
                      isDark ? 'text-[#ECFDF5]' : 'text-[#075B43]'
                    }`}
                  >
                    {certificate.morph}
                  </p>
                  <p
                    className={`text-[11px] truncate ${
                      isDark ? 'text-[#CBD5E1]' : 'text-[#1B4332]'
                    }`}
                  >
                    {certificate.species} • {certificate.sex}
                  </p>
                </div>
              </div>
            </div>

            {/* Garis Penghubung Vertikal & Cabang ke Sire & Dam */}
            <div className="flex flex-col items-center">
              <div
                className={`w-0.5 h-4 ${
                  isDark ? 'bg-[#10B981]/55' : 'bg-[#087F5B]/55'
                }`}
              />
              <div
                className={`w-3/4 h-0.5 ${
                  isDark ? 'bg-[#10B981]/55' : 'bg-[#087F5B]/55'
                }`}
              />
              <div className="w-3/4 flex justify-between">
                <div
                  className={`w-0.5 h-3.5 ${
                    isDark ? 'bg-[#10B981]/55' : 'bg-[#087F5B]/55'
                  }`}
                />
                <div
                  className={`w-0.5 h-3.5 ${
                    isDark ? 'bg-[#10B981]/55' : 'bg-[#087F5B]/55'
                  }`}
                />
              </div>
            </div>

            {/* Generasi 2: Sire & Dam */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5">
              <div className="space-y-2">
                <AncestorCard
                  node={certificate.sireNode}
                  relationTitle={copy.sireTitle}
                  isDark={isDark}
                  copy={copy}
                />
                {/* Cabang ke Kakek/Nenek Paternal */}
                <div
                  className={`pl-4 border-l-2 space-y-2 ml-3 ${
                    isDark ? 'border-[#10B981]/40' : 'border-[#087F5B]/40'
                  }`}
                >
                  <AncestorCard
                    node={certificate.paternalGrandsire}
                    relationTitle={copy.prevGenSire}
                    compact
                    isDark={isDark}
                    copy={copy}
                  />
                  <AncestorCard
                    node={certificate.paternalGranddam}
                    relationTitle={copy.prevGenDam}
                    compact
                    isDark={isDark}
                    copy={copy}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <AncestorCard
                  node={certificate.damNode}
                  relationTitle={copy.damTitle}
                  isDark={isDark}
                  copy={copy}
                />
                {/* Cabang ke Kakek/Nenek Maternal */}
                <div
                  className={`pl-4 border-l-2 space-y-2 ml-3 ${
                    isDark ? 'border-[#10B981]/40' : 'border-[#087F5B]/40'
                  }`}
                >
                  <AncestorCard
                    node={certificate.maternalGrandsire}
                    relationTitle={copy.prevGenSire}
                    compact
                    isDark={isDark}
                    copy={copy}
                  />
                  <AncestorCard
                    node={certificate.maternalGranddam}
                    relationTitle={copy.prevGenDam}
                    compact
                    isDark={isDark}
                    copy={copy}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Tombol Download E-Sertifikat + Hapus di Sebelah Kanannya */}
          <div
            className={`pt-3 border-t ${
              isDark ? 'border-[#10B981]/25' : 'border-[#087F5B]/20'
            }`}
          >
            <div className="flex items-center gap-2 flex-nowrap">
              <button
                type="button"
                onClick={handleDownloadCertificate}
                disabled={downloadingCert}
                className="px-3 sm:px-3.5 py-2 rounded-lg bg-[#087F5B] hover:bg-[#075B43] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{downloadingCert ? copy.downloading : copy.downloadCert}</span>
              </button>

              {canDelete && onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className={`px-3 sm:px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 border ${
                    isDark
                      ? 'bg-[#3B0D18] hover:bg-[#4C1120] text-[#FDA4AF] border-[#9F1239]'
                      : 'bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#9F1239] border-[#FECDD3]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.deleteBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Detail Lengkap Riwayat Indukan (3 Generasi) */}
      {showPedigreeDetail && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs overflow-y-auto"
          onClick={() => setShowPedigreeDetail(false)}
        >
          <div
            className={`w-full max-w-4xl border-2 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col ${
              isDark
                ? 'bg-[#0F1B17] border-[#10B981]/45'
                : 'bg-[#FFFFFF] border-[#087F5B]/40'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark
                  ? 'bg-[#112920] border-[#10B981]/30'
                  : 'bg-[#E8F5EF] border-[#087F5B]/25'
              }`}
            >
              <div>
                <h3
                  className={`text-base sm:text-lg font-extrabold ${
                    isDark ? 'text-[#ECFDF5]' : 'text-[#075B43]'
                  }`}
                >
                  {copy.detailModalTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPedigreeDetail(false)}
                className={`p-2 rounded-lg border cursor-pointer ${
                  isDark
                    ? 'bg-[#0D1A15] hover:bg-[#152E24] text-[#A7F3D0] border-[#10B981]/35'
                    : 'bg-[#FFFFFF] hover:bg-[#D5EFE2] text-[#075B43] border-[#087F5B]/25'
                }`}
                aria-label={copy.closeDetailAria}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`p-5 overflow-y-auto space-y-5 ${
                isDark ? 'bg-[#0B1210]' : 'bg-[#FFFFFF]'
              }`}
            >
              {/* Level 1 */}
              <div className="space-y-2">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                  }`}
                >
                  {copy.currentGenHeading}
                </span>
                <div
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-4 ${
                    isDark
                      ? 'bg-[#112920] border-[#10B981]/45'
                      : 'bg-[#E8F5EF] border-[#087F5B]/40'
                  }`}
                >
                  <div
                    className={`w-16 h-16 rounded-xl overflow-hidden border shrink-0 ${
                      isDark
                        ? 'border-[#10B981]/45 bg-[#0B1713]'
                        : 'border-[#087F5B]/40 bg-[#FFFFFF]'
                    }`}
                  >
                    {certificate.photoUrl && !photoFailed ? (
                      <img
                        src={certificate.photoUrl}
                        alt={certificate.morph || certificate.species}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ImageIcon
                          className={`w-6 h-6 ${
                            isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                          }`}
                        />
                      </div>
                    )}
                  </div>
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4
                        className={`text-sm font-extrabold ${
                          isDark ? 'text-[#ECFDF5]' : 'text-[#075B43]'
                        }`}
                      >
                        {certificate.morph}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                          isDark
                            ? 'bg-[#0B1713] border-[#10B981]/45 text-[#6EE7B7]'
                            : 'bg-[#FFFFFF] border-[#087F5B]/40 text-[#075B43]'
                        }`}
                      >
                        {certificate.generationStatus}
                      </span>
                    </div>
                    <p
                      className={`text-xs ${
                        isDark ? 'text-[#E2E8F0]' : 'text-[#1B4332]'
                      }`}
                    >
                      {certificate.species} • {certificate.morph} • {certificate.sex}
                    </p>
                    <p
                      className={`text-[11px] font-medium ${
                        isDark ? 'text-[#6EE7B7]' : 'text-[#087F5B]'
                      }`}
                    >
                      Breeder: {certificate.farmName || certificate.breederName} • {copy.hatchingDateLabel}:{' '}
                      {certificate.hatchingDate}
                    </p>
                  </div>
                </div>
              </div>

              {/* Level 2 */}
              <div className="space-y-2">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                  }`}
                >
                  {copy.directParentsHeading}
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { title: copy.sireTitle, node: certificate.sireNode },
                    { title: copy.damTitle, node: certificate.damNode }
                  ].map((item) => (
                    <div key={item.title} className="space-y-2">
                      <AncestorCard
                        node={item.node}
                        relationTitle={item.title}
                        isDark={isDark}
                        copy={copy}
                      />
                      {item.node &&
                        (item.node.evidenceNote ||
                          item.node.certificateCode ||
                          item.node.evidenceProofUrl) && (
                          <div
                            className={`p-3 rounded-xl border text-[11px] space-y-1 ${
                              isDark
                                ? 'bg-[#0D1A15] border-[#10B981]/25 text-[#E2E8F0]'
                                : 'bg-[#F7FCF9] border-[#087F5B]/20 text-[#1B4332]'
                            }`}
                          >
                            {item.node.certificateCode && (
                              <p
                                className={`font-mono font-semibold ${
                                  isDark ? 'text-[#6EE7B7]' : 'text-[#075B43]'
                                }`}
                              >
                                {copy.certRefLabel} {item.node.certificateCode}
                              </p>
                            )}
                            {item.node.evidenceNote && (
                              <p>
                                {copy.evidenceLabel} {item.node.evidenceNote}
                              </p>
                            )}
                            {item.node.evidenceProofUrl && (
                              <a
                                href={item.node.evidenceProofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center gap-1 font-semibold underline ${
                                  isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                                }`}
                              >
                                <span>{copy.viewProofAttachment}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Level 3 */}
              <div className="space-y-2">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                  }`}
                >
                  {copy.grandparentsHeading}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      title: copy.paternalGrandsire,
                      node: certificate.paternalGrandsire
                    },
                    {
                      title: copy.paternalGranddam,
                      node: certificate.paternalGranddam
                    },
                    {
                      title: copy.maternalGrandsire,
                      node: certificate.maternalGrandsire
                    },
                    {
                      title: copy.maternalGranddam,
                      node: certificate.maternalGranddam
                    }
                  ].map((gp) => (
                    <div key={gp.title} className="space-y-1.5">
                      <AncestorCard
                        node={gp.node}
                        relationTitle={gp.title}
                        compact
                        isDark={isDark}
                        copy={copy}
                      />
                      {gp.node?.evidenceNote && (
                        <p
                          className={`text-[11px] px-1 ${
                            isDark ? 'text-[#CBD5E1]' : 'text-[#335C49]'
                          }`}
                        >
                          {copy.noteLabel} {gp.node.evidenceNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`px-5 py-3 border-t flex justify-end ${
                isDark
                  ? 'bg-[#0F1B17] border-[#10B981]/25'
                  : 'bg-[#F7FCF9] border-[#087F5B]/20'
              }`}
            >
              <button
                type="button"
                onClick={() => setShowPedigreeDetail(false)}
                className="px-4 py-2 rounded-xl bg-[#075B43] hover:bg-[#087F5B] text-[#FFFFFF] text-xs font-bold cursor-pointer"
              >
                {copy.closeDetailBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const GeckoCertificateSection: React.FC<GeckoCertificateSectionProps> = ({
  seller,
  breederGeckos,
  isOwner,
  currentBreeder,
  onOpenVerifyPreview,
  theme = 'dark',
  appLanguage = 'id'
}) => {
  const isDark = theme === 'dark';
  const isEn = appLanguage === 'en';
  const copy = useMemo(() => getCertificateCopy(isEn), [isEn]);

  const [certificates, setCertificates] = useState<GeckoCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedCertId, setSelectedCertId] = useState<string>('');

  // Form modal state for issuing/editing real certificates
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCert, setEditingCert] = useState<GeckoCertificate | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedGeckoListingId, setSelectedGeckoListingId] = useState('');
  const [species, setSpecies] = useState('Eublepharis macularius (Leopard Gecko)');
  const [generationStatus, setGenerationStatus] = useState('F1');
  const [morph, setMorph] = useState('');
  const [sex, setSex] = useState('Male');
  const [hatchingDate, setHatchingDate] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFileName, setPhotoFileName] = useState('');
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const [photoPreviewError, setPhotoPreviewError] = useState(false);
  const [sireForm, setSireForm] = useState<AncestorFormState>(() => EMPTY_ANCESTOR('Male'));
  const [damForm, setDamForm] = useState<AncestorFormState>(() => EMPTY_ANCESTOR('Female'));
  const [paternalGrandsireForm, setPaternalGrandsireForm] = useState<AncestorFormState>(() =>
    EMPTY_ANCESTOR('Male')
  );
  const [paternalGranddamForm, setPaternalGranddamForm] = useState<AncestorFormState>(() =>
    EMPTY_ANCESTOR('Female')
  );
  const [maternalGrandsireForm, setMaternalGrandsireForm] = useState<AncestorFormState>(() =>
    EMPTY_ANCESTOR('Male')
  );
  const [maternalGranddamForm, setMaternalGranddamForm] = useState<AncestorFormState>(() =>
    EMPTY_ANCESTOR('Female')
  );

  type AncestorRoleKey = PedigreeAncestorNode['relationKey'];
  const [ancestorPhotoErrors, setAncestorPhotoErrors] = useState<
    Partial<Record<AncestorRoleKey, string | null>>
  >({});
  const [ancestorPreviewErrors, setAncestorPreviewErrors] = useState<
    Partial<Record<AncestorRoleKey, boolean>>
  >({});

  const mainPhotoInputRef = useRef<HTMLInputElement>(null);
  const sirePhotoInputRef = useRef<HTMLInputElement>(null);
  const damPhotoInputRef = useRef<HTMLInputElement>(null);
  const paternalGrandsirePhotoInputRef = useRef<HTMLInputElement>(null);
  const paternalGranddamPhotoInputRef = useRef<HTMLInputElement>(null);
  const maternalGrandsirePhotoInputRef = useRef<HTMLInputElement>(null);
  const maternalGranddamPhotoInputRef = useRef<HTMLInputElement>(null);

  const fetchCertificates = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (seller.farmName) params.set('farmName', seller.farmName);
      if (seller.uniqueCode) params.set('breederUniqueCode', seller.uniqueCode);
      const res = await fetch(`/api/certificates?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || copy.errLoad);
      }
      const list: GeckoCertificate[] = Array.isArray(data.certificates) ? data.certificates : [];
      setCertificates(list);
      if (list.length > 0) {
        setSelectedCertId((prev) => (list.some((c) => c.id === prev) ? prev : list[0].id));
      } else {
        setSelectedCertId('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : copy.errLoad);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCertificates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seller.farmName, seller.uniqueCode]);

  const activeCertificate = useMemo(() => {
    if (certificates.length === 0) return null;
    return certificates.find((c) => c.id === selectedCertId) || certificates[0];
  }, [certificates, selectedCertId]);

  const authHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    const code = currentBreeder?.uniqueCode || seller.uniqueCode;
    const phone = currentBreeder?.phone || seller.phone;
    const farm = currentBreeder?.farmName || seller.farmName || seller.name;
    if (code) headers['x-breeder-code'] = code;
    if (phone) headers['x-breeder-phone'] = phone;
    if (farm) headers['x-breeder-id'] = farm;
    return headers;
  };

  const resetAllPhotoInputRefs = () => {
    [
      mainPhotoInputRef,
      sirePhotoInputRef,
      damPhotoInputRef,
      paternalGrandsirePhotoInputRef,
      paternalGranddamPhotoInputRef,
      maternalGrandsirePhotoInputRef,
      maternalGranddamPhotoInputRef
    ].forEach((ref) => {
      if (ref.current) ref.current.value = '';
    });
  };

  const openCreateForm = () => {
    setEditingCert(null);
    setFormError(null);
    setPhotoUploadError(null);
    setPhotoPreviewError(false);
    setPhotoFileName('');
    setAncestorPhotoErrors({});
    setAncestorPreviewErrors({});
    resetAllPhotoInputRefs();
    const defaultGecko = breederGeckos[0];
    if (defaultGecko) {
      setSelectedGeckoListingId(defaultGecko.id);
      setSpecies(defaultGecko.species);
      setGenerationStatus('F1');
      setMorph(defaultGecko.morph);
      setSex(defaultGecko.gender);
      setHatchingDate(defaultGecko.dob || '');
      setPhotoUrl(defaultGecko.image);
      setSireForm({ ...EMPTY_ANCESTOR('Male'), name: defaultGecko.parents || '' });
    } else {
      setSelectedGeckoListingId('');
      setSpecies('Eublepharis macularius (Leopard Gecko)');
      setGenerationStatus('F1');
      setMorph('');
      setSex('Male');
      setHatchingDate('');
      setPhotoUrl('');
      setSireForm(EMPTY_ANCESTOR('Male'));
    }
    setDamForm(EMPTY_ANCESTOR('Female'));
    setPaternalGrandsireForm(EMPTY_ANCESTOR('Male'));
    setPaternalGranddamForm(EMPTY_ANCESTOR('Female'));
    setMaternalGrandsireForm(EMPTY_ANCESTOR('Male'));
    setMaternalGranddamForm(EMPTY_ANCESTOR('Female'));
    setShowFormModal(true);
  };

  const openEditForm = (cert: GeckoCertificate) => {
    setEditingCert(cert);
    setFormError(null);
    setPhotoUploadError(null);
    setPhotoPreviewError(false);
    setPhotoFileName('');
    setAncestorPhotoErrors({});
    setAncestorPreviewErrors({});
    resetAllPhotoInputRefs();
    setSelectedGeckoListingId(cert.geckoId || '');
    setSpecies(cert.species);
    setGenerationStatus(cert.generationStatus);
    setMorph(cert.morph);
    setSex(cert.sex);
    setHatchingDate(cert.hatchingDate);
    setPhotoUrl(cert.photoUrl);
    setSireForm(nodeToFormState(cert.sireNode, 'Male'));
    setDamForm(nodeToFormState(cert.damNode, 'Female'));
    setPaternalGrandsireForm(nodeToFormState(cert.paternalGrandsire, 'Male'));
    setPaternalGranddamForm(nodeToFormState(cert.paternalGranddam, 'Female'));
    setMaternalGrandsireForm(nodeToFormState(cert.maternalGrandsire, 'Male'));
    setMaternalGranddamForm(nodeToFormState(cert.maternalGranddam, 'Female'));
    setShowFormModal(true);
  };

  const handleSelectCatalogGecko = (geckoId: string) => {
    setSelectedGeckoListingId(geckoId);
    setFormError(null);
    setPhotoUploadError(null);
    setPhotoPreviewError(false);
    setPhotoFileName('');
    setAncestorPhotoErrors({});
    setAncestorPreviewErrors({});
    resetAllPhotoInputRefs();
    const found = breederGeckos.find((g) => g.id === geckoId);
    if (!found) {
      setSpecies('');
      setGenerationStatus('');
      setMorph('');
      setSex('');
      setHatchingDate('');
      setPhotoUrl('');
      setSireForm(EMPTY_ANCESTOR('Male'));
      setDamForm(EMPTY_ANCESTOR('Female'));
      setPaternalGrandsireForm(EMPTY_ANCESTOR('Male'));
      setPaternalGranddamForm(EMPTY_ANCESTOR('Female'));
      setMaternalGrandsireForm(EMPTY_ANCESTOR('Male'));
      setMaternalGranddamForm(EMPTY_ANCESTOR('Female'));
      return;
    }
    setSpecies(found.species);
    setGenerationStatus((prev) => prev || 'F1');
    setMorph(found.morph);
    setSex(found.gender);
    setHatchingDate(found.dob || '');
    setPhotoUrl(found.image);
    setSireForm({ ...EMPTY_ANCESTOR('Male'), name: found.parents || '' });
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploadError(null);
    setFormError(null);
    const check = validateGeckoPhotoFile(file);
    if (check === 'format') {
      setPhotoUploadError(copy.errPhotoFormat);
      e.target.value = '';
      return;
    }
    if (check === 'size') {
      setPhotoUploadError(copy.errPhotoSize);
      e.target.value = '';
      return;
    }
    const processed = await compressCertificateImage(file);
    if (processed) {
      setPhotoUrl(processed);
      setPhotoFileName(file.name);
      setPhotoPreviewError(false);
    }
    e.target.value = '';
  };

  const handleRemoveMainPhoto = () => {
    setPhotoUrl('');
    setPhotoFileName('');
    setPhotoUploadError(null);
    setPhotoPreviewError(false);
    if (mainPhotoInputRef.current) {
      mainPhotoInputRef.current.value = '';
    }
  };

  const getAncestorSetterAndRef = (role: AncestorRoleKey) => {
    switch (role) {
      case 'sire':
        return { setter: setSireForm, ref: sirePhotoInputRef };
      case 'dam':
        return { setter: setDamForm, ref: damPhotoInputRef };
      case 'paternal_grandsire':
        return { setter: setPaternalGrandsireForm, ref: paternalGrandsirePhotoInputRef };
      case 'paternal_granddam':
        return { setter: setPaternalGranddamForm, ref: paternalGranddamPhotoInputRef };
      case 'maternal_grandsire':
        return { setter: setMaternalGrandsireForm, ref: maternalGrandsirePhotoInputRef };
      case 'maternal_granddam':
        return { setter: setMaternalGranddamForm, ref: maternalGranddamPhotoInputRef };
    }
  };

  const handleUploadAncestorPhoto = async (
    role: AncestorRoleKey,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { setter } = getAncestorSetterAndRef(role);

    setAncestorPhotoErrors((prev) => ({ ...prev, [role]: null }));
    setFormError(null);
    const check = validateGeckoPhotoFile(file);
    if (check === 'format') {
      setAncestorPhotoErrors((prev) => ({ ...prev, [role]: copy.errPhotoFormat }));
      e.target.value = '';
      return;
    }
    if (check === 'size') {
      setAncestorPhotoErrors((prev) => ({ ...prev, [role]: copy.errPhotoSize }));
      e.target.value = '';
      return;
    }
    const processed = await compressCertificateImage(file);
    if (processed) {
      setter((prev) => ({ ...prev, photoUrl: processed }));
      setAncestorPreviewErrors((prev) => ({ ...prev, [role]: false }));
    }
    e.target.value = '';
  };

  const handleRemoveAncestorPhoto = (role: AncestorRoleKey) => {
    const { setter, ref } = getAncestorSetterAndRef(role);
    setter((prev) => ({ ...prev, photoUrl: '' }));
    setAncestorPhotoErrors((prev) => ({ ...prev, [role]: null }));
    setAncestorPreviewErrors((prev) => ({ ...prev, [role]: false }));
    if (ref.current) ref.current.value = '';
  };

  const handleSubmitCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!photoUrl.trim()) {
      setFormError(copy.errPhotoRequired);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        breederUniqueCode: seller.uniqueCode,
        breederName: seller.farmName || seller.name,
        farmName: seller.farmName,
        geckoId: selectedGeckoListingId || undefined,
        geckoName: morph.trim() || species.trim() || 'Gecko',
        species: species.trim(),
        generationStatus: generationStatus.trim(),
        morph: morph.trim(),
        sex: sex.trim(),
        hatchingDate: hatchingDate.trim(),
        photoUrl: photoUrl.trim(),
        sireNode: formStateToPayload(sireForm, 'sire', 'Indukan Jantan (Sire)'),
        damNode: formStateToPayload(damForm, 'dam', 'Indukan Betina (Dam)'),
        paternalGrandsire: formStateToPayload(
          paternalGrandsireForm,
          'paternal_grandsire',
          'Kakek Paternal (Sire of Sire)'
        ),
        paternalGranddam: formStateToPayload(
          paternalGranddamForm,
          'paternal_granddam',
          'Nenek Paternal (Dam of Sire)'
        ),
        maternalGrandsire: formStateToPayload(
          maternalGrandsireForm,
          'maternal_grandsire',
          'Kakek Maternal (Sire of Dam)'
        ),
        maternalGranddam: formStateToPayload(
          maternalGranddamForm,
          'maternal_granddam',
          'Nenek Maternal (Dam of Dam)'
        )
      };

      const url = editingCert
        ? `/api/certificates/${encodeURIComponent(editingCert.id)}`
        : '/api/certificates';
      const method = editingCert ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || copy.errSave);
      }

      setShowFormModal(false);
      await fetchCertificates();
      if (data.certificate?.id) {
        setSelectedCertId(data.certificate.id);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : copy.errSaveGeneric);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCertificate = async (certId: string) => {
    try {
      const res = await fetch(`/api/certificates/${encodeURIComponent(certId)}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || copy.errDelete);
      }
      await fetchCertificates();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : copy.errDelete);
    }
  };

  const inputCls = isDark
    ? 'w-full px-3 py-2 rounded-lg bg-[#09120F] border border-[#10B981]/35 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#10B981]'
    : 'w-full px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#087F5B]/35 text-xs text-[#1B4332] placeholder:text-[#64748B] focus:outline-none focus:border-[#087F5B]';

  const compactInputCls = isDark
    ? 'w-full px-2.5 py-1.5 rounded-lg bg-[#09120F] border border-[#10B981]/35 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#10B981]'
    : 'w-full px-2.5 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#087F5B]/30 text-xs text-[#1B4332] placeholder:text-[#64748B] focus:outline-none focus:border-[#087F5B]';

  return (
    <div
      data-no-translate="true"
      className={`rounded-2xl border p-4 sm:p-6 space-y-5 shadow-sm transition-colors ${
        isDark
          ? 'bg-[#0B1210] border-[#10B981]/35 text-[#ECFDF5]'
          : 'bg-[#FFFFFF] border-[#087F5B]/30 text-[#075B43]'
      }`}
    >
      {/* Toolbar Pilihan Gecko & Aksi Breeder */}
      {(certificates.length > 1 || (certificates.length > 0 && isOwner)) && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b ${
            isDark ? 'border-[#10B981]/25' : 'border-[#087F5B]/20'
          }`}
        >
          {certificates.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              {certificates.map((cert) => {
                const active = activeCertificate?.id === cert.id;
                return (
                  <button
                    key={cert.id}
                    type="button"
                    onClick={() => setSelectedCertId(cert.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#075B43] border-[#087F5B] text-[#FFFFFF] shadow-xs'
                        : isDark
                          ? 'bg-[#112920] border-[#10B981]/35 text-[#A7F3D0] hover:bg-[#17352A]'
                          : 'bg-[#E8F5EF] border-[#087F5B]/30 text-[#075B43] hover:bg-[#D5EFE2]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span className="max-w-[190px] truncate">{cert.certificateCode}</span>
                  </button>
                );
              })}
            </div>
          )}

          {isOwner && (
            <div className="flex items-center gap-2 flex-wrap">
              {activeCertificate && (
                <button
                  type="button"
                  onClick={() => openEditForm(activeCertificate)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isDark
                      ? 'bg-[#112920] hover:bg-[#17352A] text-[#A7F3D0] border-[#10B981]/40'
                      : 'bg-[#E8F5EF] hover:bg-[#D5EFE2] text-[#075B43] border-[#087F5B]/35'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{copy.editBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={openCreateForm}
                className="px-3.5 py-1.5 rounded-xl bg-[#087F5B] hover:bg-[#075B43] text-[#FFFFFF] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{copy.issueBtn}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            isDark
              ? 'bg-[#3B0D18] border-[#9F1239] text-[#FECDD3]'
              : 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
          }`}
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div
          className={`p-10 text-center rounded-2xl border ${
            isDark
              ? 'bg-[#0F1B17] border-[#10B981]/25'
              : 'bg-[#F7FCF9] border-[#087F5B]/20'
          }`}
        >
          <p
            className={`text-xs sm:text-sm font-semibold ${
              isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
            }`}
          >
            {copy.loadingText}
          </p>
        </div>
      ) : activeCertificate ? (
        <CertificateDocumentAndPedigree
          certificate={activeCertificate}
          onOpenVerifyPreview={onOpenVerifyPreview}
          canDelete={isOwner}
          onDelete={() => handleDeleteCertificate(activeCertificate.id)}
          theme={theme}
          appLanguage={appLanguage}
        />
      ) : (
        <div
          className={`p-8 text-center rounded-2xl border border-dashed space-y-2.5 ${
            isDark
              ? 'bg-[#0F1B17] border-[#10B981]/35'
              : 'bg-[#F7FCF9] border-[#087F5B]/35'
          }`}
        >
          <QrCode
            className={`w-10 h-10 mx-auto ${isDark ? 'text-[#34D399]' : 'text-[#087F5B]'}`}
          />
          <p
            className={`text-xs max-w-md mx-auto leading-relaxed ${
              isDark ? 'text-[#CBD5E1]' : 'text-[#335C49]'
            }`}
          >
            {copy.emptyDesc(seller.farmName)}
          </p>
          {isOwner && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-2 px-4 py-2 rounded-xl bg-[#075B43] hover:bg-[#087F5B] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{copy.issueBtn}</span>
            </button>
          )}
        </div>
      )}

      {/* Modal Form Penerbitan / Edit E-Sertifikat oleh Breeder */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs overflow-y-auto"
          onClick={() => setShowFormModal(false)}
        >
          <div
            className={`w-full max-w-3xl border-2 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col ${
              isDark
                ? 'bg-[#0F1B17] border-[#10B981]/45'
                : 'bg-[#FFFFFF] border-[#087F5B]/40'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark
                  ? 'bg-[#112920] border-[#10B981]/30'
                  : 'bg-[#E8F5EF] border-[#087F5B]/25'
              }`}
            >
              <div>
                <h3
                  className={`text-base font-extrabold ${
                    isDark ? 'text-[#ECFDF5]' : 'text-[#075B43]'
                  }`}
                >
                  {editingCert ? copy.formEditTitle : copy.formCreateTitle}
                </h3>
                <p className={`text-xs ${isDark ? 'text-[#34D399]' : 'text-[#087F5B]'}`}>
                  {copy.formSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className={`p-2 rounded-lg border cursor-pointer ${
                  isDark
                    ? 'bg-[#0D1A15] hover:bg-[#152E24] text-[#A7F3D0] border-[#10B981]/35'
                    : 'bg-[#FFFFFF] hover:bg-[#D5EFE2] text-[#075B43] border-[#087F5B]/25'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitCertificate}
              className={`p-5 overflow-y-auto space-y-5 ${
                isDark ? 'bg-[#0B1210]' : 'bg-[#FFFFFF]'
              }`}
            >
              {formError && (
                <div
                  className={`p-3 rounded-xl border text-xs font-medium ${
                    isDark
                      ? 'bg-[#3B0D18] border-[#9F1239] text-[#FECDD3]'
                      : 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
                  }`}
                >
                  {formError}
                </div>
              )}

              {/* Pilih dari Katalog Breeder */}
              {!editingCert && breederGeckos.length > 0 && (
                <div
                  className={`p-3.5 rounded-xl border space-y-1.5 ${
                    isDark
                      ? 'bg-[#112920] border-[#10B981]/35'
                      : 'bg-[#E8F5EF] border-[#087F5B]/30'
                  }`}
                >
                  <label
                    className={`block text-xs font-bold ${
                      isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                    }`}
                  >
                    {copy.catalogSelectLabel}
                  </label>
                  <select
                    value={selectedGeckoListingId}
                    onChange={(e) => handleSelectCatalogGecko(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">{copy.catalogManualOption}</option>
                    {breederGeckos.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.morph})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Data Utama Gecko */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">

                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                    }`}
                  >
                    {copy.speciesLabel} *
                  </label>
                  <input
                    type="text"
                    required
                    value={species}
                    onChange={(e) => setSpecies(e.target.value)}
                    placeholder={copy.speciesPlaceholder}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                    }`}
                  >
                    {copy.generationStatusLabel} *
                  </label>
                  <input
                    type="text"
                    required
                    value={generationStatus}
                    onChange={(e) => setGenerationStatus(e.target.value)}
                    placeholder={copy.generationPlaceholder}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                    }`}
                  >
                    {copy.morphLabel} *
                  </label>
                  <input
                    type="text"
                    required
                    value={morph}
                    onChange={(e) => setMorph(e.target.value)}
                    placeholder={copy.morphPlaceholder}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                    }`}
                  >
                    {copy.sexLabel} *
                  </label>
                  <input
                    type="text"
                    required
                    value={sex}
                    onChange={(e) => setSex(e.target.value)}
                    placeholder={copy.sexPlaceholder}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                    }`}
                  >
                    {copy.hatchingDateLabel} *
                  </label>
                  <input
                    type="text"
                    required
                    value={hatchingDate}
                    onChange={(e) => setHatchingDate(e.target.value)}
                    placeholder={copy.hatchingPlaceholder}
                    className={inputCls}
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                    <label
                      className={`block text-xs font-bold ${
                        isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                      }`}
                    >
                      {copy.geckoPhotoLabel}
                    </label>
                    <span
                      className={`text-[11px] font-medium ${
                        isDark ? 'text-[#94A3B8]' : 'text-[#335C49]'
                      }`}
                    >
                      {copy.photoFormatHint}
                    </span>
                  </div>

                  <div
                    className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center gap-3.5 ${
                      isDark
                        ? 'bg-[#0F1B17] border-[#10B981]/30'
                        : 'bg-[#F7FCF9] border-[#087F5B]/30'
                    }`}
                  >
                    {/* Preview Gambar */}
                    <div
                      className={`w-24 h-24 rounded-xl overflow-hidden border-2 shrink-0 flex items-center justify-center ${
                        isDark
                          ? 'bg-[#09120F] border-[#10B981]/35'
                          : 'bg-[#E8F5EF] border-[#087F5B]/30'
                      }`}
                    >
                      {photoUrl && !photoPreviewError ? (
                        <img
                          src={photoUrl}
                          alt={morph || species || copy.geckoPhoto}
                          onError={() => setPhotoPreviewError(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className={`flex items-center justify-center p-2 ${
                            isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                          }`}
                        >
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}
                    </div>

                    {/* Status & Tombol Aksi (Pilih / Ganti / Hapus Foto) */}
                    <div className="min-w-0 flex-1 space-y-2 w-full">
                      <p
                        className={`text-xs font-semibold truncate ${
                          photoUrl
                            ? isDark
                              ? 'text-[#ECFDF5]'
                              : 'text-[#075B43]'
                            : isDark
                              ? 'text-[#94A3B8]'
                              : 'text-[#4A6B5C]'
                        }`}
                      >
                        {photoUrl ? photoFileName || copy.photoReady : copy.noPhoto}
                      </p>

                      <div className="flex items-center gap-2 flex-wrap">
                        <input
                          ref={mainPhotoInputRef}
                          type="file"
                          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                          className="hidden"
                          onChange={handleUploadPhoto}
                        />

                        {!photoUrl ? (
                          <button
                            type="button"
                            onClick={() => mainPhotoInputRef.current?.click()}
                            className="px-3.5 py-2 rounded-lg bg-[#087F5B] hover:bg-[#075B43] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span>{copy.uploadPhotoBtn}</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => mainPhotoInputRef.current?.click()}
                              className={`px-3 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                isDark
                                  ? 'bg-[#112920] hover:bg-[#17352A] text-[#A7F3D0] border-[#10B981]/40'
                                  : 'bg-[#E8F5EF] hover:bg-[#D5EFE2] text-[#075B43] border-[#087F5B]/35'
                              }`}
                            >
                              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                              <span>{copy.replacePhotoBtn}</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleRemoveMainPhoto}
                              className={`px-3 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                isDark
                                  ? 'bg-[#3B0D18] hover:bg-[#4C1120] text-[#FDA4AF] border-[#9F1239]'
                                  : 'bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#9F1239] border-[#FECDD3]'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{copy.removePhotoBtn}</span>
                            </button>
                          </>
                        )}
                      </div>

                      {photoUploadError && (
                        <p
                          className={`text-[11px] font-semibold ${
                            isDark ? 'text-[#FDA4AF]' : 'text-[#BE123C]'
                          }`}
                        >
                          {photoUploadError}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Indukan Orang Tua (Sire & Dam) */}
              <div
                className={`space-y-3 pt-3 border-t ${
                  isDark ? 'border-[#10B981]/25' : 'border-[#087F5B]/20'
                }`}
              >
                <div>
                  <h4
                    className={`text-xs font-extrabold ${
                      isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                    }`}
                  >
                    {copy.parentSectionTitle}
                  </h4>
                  <p
                    className={`text-[11px] ${
                      isDark ? 'text-[#94A3B8]' : 'text-[#335C49]'
                    }`}
                  >
                    {copy.parentSectionHint}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      role: 'sire' as const,
                      label: copy.sireTitle,
                      state: sireForm,
                      setter: setSireForm,
                      inputRef: sirePhotoInputRef
                    },
                    {
                      role: 'dam' as const,
                      label: copy.damTitle,
                      state: damForm,
                      setter: setDamForm,
                      inputRef: damPhotoInputRef
                    }
                  ].map((item) => {
                    const photoErr = ancestorPhotoErrors[item.role];
                    const previewErr = Boolean(ancestorPreviewErrors[item.role]);
                    return (
                      <div
                        key={item.role}
                        className={`p-3 rounded-xl border space-y-2 ${
                          isDark
                            ? 'bg-[#0F1B17] border-[#10B981]/25'
                            : 'bg-[#F7FCF9] border-[#087F5B]/25'
                        }`}
                      >
                        <span
                          className={`text-xs font-bold block ${
                            isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                          }`}
                        >
                          {item.label}
                        </span>
                        <input
                          type="text"
                          value={item.state.name}
                          onChange={(e) => item.setter({ ...item.state, name: e.target.value })}
                          placeholder={copy.parentNamePlaceholder}
                          className={compactInputCls}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={item.state.registryId}
                            onChange={(e) =>
                              item.setter({ ...item.state, registryId: e.target.value })
                            }
                            placeholder={copy.parentIdPlaceholder}
                            className={compactInputCls}
                          />
                          <input
                            type="text"
                            value={item.state.certificateCode}
                            onChange={(e) =>
                              item.setter({ ...item.state, certificateCode: e.target.value })
                            }
                            placeholder={copy.parentCertPlaceholder}
                            className={compactInputCls}
                          />
                        </div>
                        <input
                          type="text"
                          value={item.state.evidenceNote}
                          onChange={(e) =>
                            item.setter({ ...item.state, evidenceNote: e.target.value })
                          }
                          placeholder={copy.parentEvidencePlaceholder}
                          className={compactInputCls}
                        />

                        <input
                          ref={item.inputRef}
                          type="file"
                          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                          className="hidden"
                          onChange={(e) => handleUploadAncestorPhoto(item.role, e)}
                        />

                        {!item.state.photoUrl ? (
                          <button
                            type="button"
                            onClick={() => item.inputRef.current?.click()}
                            className="w-full px-3 py-2 rounded-lg bg-[#087F5B] hover:bg-[#075B43] text-[#FFFFFF] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Camera className="w-3.5 h-3.5 shrink-0" />
                            <span>{copy.uploadAncestorPhotoBtn}</span>
                          </button>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => item.inputRef.current?.click()}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  isDark
                                    ? 'bg-[#112920] hover:bg-[#17352A] text-[#A7F3D0] border-[#10B981]/40'
                                    : 'bg-[#E8F5EF] hover:bg-[#D5EFE2] text-[#075B43] border-[#087F5B]/35'
                                }`}
                              >
                                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                                <span>{copy.replacePhotoBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveAncestorPhoto(item.role)}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  isDark
                                    ? 'bg-[#3B0D18] hover:bg-[#4C1120] text-[#FDA4AF] border-[#9F1239]'
                                    : 'bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#9F1239] border-[#FECDD3]'
                                }`}
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{copy.removePhotoBtn}</span>
                              </button>
                            </div>

                            <div
                              className={`w-24 h-24 rounded-xl overflow-hidden border-2 flex items-center justify-center ${
                                isDark
                                  ? 'bg-[#09120F] border-[#10B981]/35'
                                  : 'bg-[#E8F5EF] border-[#087F5B]/30'
                              }`}
                            >
                              {!previewErr ? (
                                <img
                                  src={item.state.photoUrl}
                                  alt={`${item.label} - ${copy.ancestorPhotoPreviewAlt}`}
                                  onError={() =>
                                    setAncestorPreviewErrors((prev) => ({
                                      ...prev,
                                      [item.role]: true
                                    }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon
                                  className={`w-5 h-5 ${
                                    isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                                  }`}
                                />
                              )}
                            </div>
                          </div>
                        )}

                        {photoErr && (
                          <p
                            className={`text-[11px] font-semibold ${
                              isDark ? 'text-[#FDA4AF]' : 'text-[#BE123C]'
                            }`}
                          >
                            {photoErr}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Generasi Sebelumnya (Opsional) */}
              <div
                className={`space-y-2.5 pt-3 border-t ${
                  isDark ? 'border-[#10B981]/25' : 'border-[#087F5B]/20'
                }`}
              >
                <span
                  className={`text-xs font-extrabold block ${
                    isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                  }`}
                >
                  {copy.grandparentSectionTitle}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      role: 'paternal_grandsire' as const,
                      title: copy.paternalGrandsire,
                      state: paternalGrandsireForm,
                      setter: setPaternalGrandsireForm,
                      inputRef: paternalGrandsirePhotoInputRef
                    },
                    {
                      role: 'paternal_granddam' as const,
                      title: copy.paternalGranddam,
                      state: paternalGranddamForm,
                      setter: setPaternalGranddamForm,
                      inputRef: paternalGranddamPhotoInputRef
                    },
                    {
                      role: 'maternal_grandsire' as const,
                      title: copy.maternalGrandsire,
                      state: maternalGrandsireForm,
                      setter: setMaternalGrandsireForm,
                      inputRef: maternalGrandsirePhotoInputRef
                    },
                    {
                      role: 'maternal_granddam' as const,
                      title: copy.maternalGranddam,
                      state: maternalGranddamForm,
                      setter: setMaternalGranddamForm,
                      inputRef: maternalGranddamPhotoInputRef
                    }
                  ].map((gp) => {
                    const photoErr = ancestorPhotoErrors[gp.role];
                    const previewErr = Boolean(ancestorPreviewErrors[gp.role]);
                    return (
                      <div
                        key={gp.role}
                        className={`p-2.5 rounded-xl border space-y-1.5 ${
                          isDark
                            ? 'bg-[#0F1B17] border-[#10B981]/25'
                            : 'bg-[#F7FCF9] border-[#087F5B]/20'
                        }`}
                      >
                        <span
                          className={`text-[11px] font-bold block ${
                            isDark ? 'text-[#A7F3D0]' : 'text-[#075B43]'
                          }`}
                        >
                          {gp.title}
                        </span>
                        <input
                          type="text"
                          value={gp.state.name}
                          onChange={(e) => gp.setter({ ...gp.state, name: e.target.value })}
                          placeholder={copy.grandparentNamePlaceholder}
                          className={compactInputCls}
                        />
                        <input
                          type="text"
                          value={gp.state.evidenceNote}
                          onChange={(e) =>
                            gp.setter({ ...gp.state, evidenceNote: e.target.value })
                          }
                          placeholder={copy.grandparentNotePlaceholder}
                          className={compactInputCls}
                        />

                        <input
                          ref={gp.inputRef}
                          type="file"
                          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                          className="hidden"
                          onChange={(e) => handleUploadAncestorPhoto(gp.role, e)}
                        />

                        {!gp.state.photoUrl ? (
                          <button
                            type="button"
                            onClick={() => gp.inputRef.current?.click()}
                            className="w-full px-3 py-1.5 rounded-lg bg-[#087F5B] hover:bg-[#075B43] text-[#FFFFFF] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Camera className="w-3.5 h-3.5 shrink-0" />
                            <span>{copy.uploadAncestorPhotoBtn}</span>
                          </button>
                        ) : (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => gp.inputRef.current?.click()}
                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  isDark
                                    ? 'bg-[#112920] hover:bg-[#17352A] text-[#A7F3D0] border-[#10B981]/40'
                                    : 'bg-[#E8F5EF] hover:bg-[#D5EFE2] text-[#075B43] border-[#087F5B]/35'
                                }`}
                              >
                                <RefreshCw className="w-3 h-3 shrink-0" />
                                <span>{copy.replacePhotoBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveAncestorPhoto(gp.role)}
                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  isDark
                                    ? 'bg-[#3B0D18] hover:bg-[#4C1120] text-[#FDA4AF] border-[#9F1239]'
                                    : 'bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#9F1239] border-[#FECDD3]'
                                }`}
                              >
                                <Trash2 className="w-3 h-3 shrink-0" />
                                <span>{copy.removePhotoBtn}</span>
                              </button>
                            </div>

                            <div
                              className={`w-20 h-20 rounded-xl overflow-hidden border-2 flex items-center justify-center ${
                                isDark
                                  ? 'bg-[#09120F] border-[#10B981]/35'
                                  : 'bg-[#E8F5EF] border-[#087F5B]/30'
                              }`}
                            >
                              {!previewErr ? (
                                <img
                                  src={gp.state.photoUrl}
                                  alt={`${gp.title} - ${copy.ancestorPhotoPreviewAlt}`}
                                  onError={() =>
                                    setAncestorPreviewErrors((prev) => ({
                                      ...prev,
                                      [gp.role]: true
                                    }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon
                                  className={`w-4 h-4 ${
                                    isDark ? 'text-[#34D399]' : 'text-[#087F5B]'
                                  }`}
                                />
                              )}
                            </div>
                          </div>
                        )}

                        {photoErr && (
                          <p
                            className={`text-[11px] font-semibold ${
                              isDark ? 'text-[#FDA4AF]' : 'text-[#BE123C]'
                            }`}
                          >
                            {photoErr}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div
                className={`flex items-center justify-end gap-2 pt-3 border-t ${
                  isDark ? 'border-[#10B981]/25' : 'border-[#087F5B]/20'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    isDark
                      ? 'bg-[#112920] hover:bg-[#17352A] text-[#A7F3D0]'
                      : 'bg-[#E8F5EF] hover:bg-[#D5EFE2] text-[#075B43]'
                  }`}
                >
                  {copy.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#075B43] hover:bg-[#087F5B] text-[#FFFFFF] text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? copy.savingBtn
                    : editingCert
                      ? copy.saveChangesBtn
                      : copy.submitCreateBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
