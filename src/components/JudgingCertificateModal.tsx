import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  X
} from 'lucide-react';
import { JudgingECertificate } from '../types/judging';
import { generateQrDataUrl } from '../utils/eventTicket';

interface JudgingCertificateModalProps {
  certificate: JudgingECertificate | null;
  onClose: () => void;
}

function buildCertVerifyUrl(cert: JudgingECertificate): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://geckohub.id';
  return `${origin}/api/judging/certificates/verify/${encodeURIComponent(
    cert.certificateNumber
  )}?sig=${encodeURIComponent(cert.verificationSig)}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCenteredWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let y = startY;
  let count = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, centerX, y);
      line = words[i];
      y += lineHeight;
      count += 1;
      if (count >= maxLines - 1) {
        let rest = [line, ...words.slice(i + 1)].join(' ');
        while (ctx.measureText(`${rest}...`).width > maxWidth && rest.length > 4) {
          rest = rest.slice(0, -1);
        }
        ctx.fillText(`${rest}${words.length > i + 1 ? '...' : ''}`, centerX, y);
        return y + lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, centerX, y);
    y += lineHeight;
  }
  return y;
}

async function downloadJudgingCertificatePng(
  cert: JudgingECertificate,
  qrDataUrl: string
): Promise<void> {
  const width = 1600;
  const height = 1130;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia di browser.');

  // White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer Frame
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 28);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.8)';
  ctx.stroke();

  // Inner Frame
  drawRoundedRect(ctx, 56, 56, width - 112, height - 112, 20);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(5, 150, 105, 0.55)';
  ctx.stroke();

  // Top Header Label (Dynamic Event Name)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#047857';
  ctx.font = '700 22px sans-serif';
  const headerEventTitle = (cert.eventTitle || 'GeckoHub.Id Official Contest').toUpperCase();
  drawCenteredWrappedText(ctx, headerEventTitle, width / 2, 126, 1280, 28, 2);

  // Main Certificate Heading
  ctx.fillStyle = '#78350f';
  ctx.font = '800 58px Georgia, serif';
  ctx.fillText('SERTIFIKAT PENGHARGAAN', width / 2, 206);

  // Divider gold line
  const lineGrad = ctx.createLinearGradient(420, 232, width - 420, 232);
  lineGrad.addColorStop(0, 'rgba(217, 119, 6, 0)');
  lineGrad.addColorStop(0.5, 'rgba(217, 119, 6, 0.85)');
  lineGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(420, 232);
  ctx.lineTo(width - 420, 232);
  ctx.stroke();

  ctx.fillStyle = '#525252';
  ctx.font = '500 24px sans-serif';
  ctx.fillText('Diberikan sebagai penghargaan kepada:', width / 2, 284);

  // Participant / Farm Name
  const holderName = cert.farmName
    ? `${cert.farmName} (${cert.participantName})`
    : cert.participantName;
  ctx.fillStyle = '#171717';
  ctx.font = '800 48px sans-serif';
  const afterHolderY = drawCenteredWrappedText(ctx, holderName, width / 2, 350, 1240, 56, 2);

  // Rank Banner Pill
  const rankY = afterHolderY + 18;
  const rankW = 460;
  const rankH = 68;
  drawRoundedRect(ctx, width / 2 - rankW / 2, rankY, rankW, rankH, 16);
  ctx.fillStyle = cert.rank <= 3 ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.12)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = cert.rank <= 3 ? '#d97706' : '#059669';
  ctx.stroke();

  ctx.fillStyle = cert.rank <= 3 ? '#b45309' : '#047857';
  ctx.font = '800 32px sans-serif';
  ctx.fillText((cert.titleBadge || cert.rankLabel).toUpperCase(), width / 2, rankY + 45);

  // Contest & Gecko Details Card
  const cardX = 140;
  const cardY = rankY + 102;
  const cardW = width - 280;
  const cardH = 264;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  const cols = cert.showScore && cert.finalScore !== null ? 3 : 2;
  const colW = cardW / cols;

  const drawSpec = (colIndex: number, rowOffset: number, label: string, value: string) => {
    const cx = cardX + colW * colIndex + colW / 2;
    const cy = cardY + 52 + rowOffset * 108;
    ctx.fillStyle = '#047857';
    ctx.font = '700 16px sans-serif';
    ctx.fillText(label.toUpperCase(), cx, cy);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 24px sans-serif';
    drawCenteredWrappedText(ctx, value || '-', cx, cy + 34, colW - 44, 28, 2);
  };

  drawSpec(0, 0, 'Nama Hewan', cert.geckoName);
  drawSpec(
    1,
    0,
    'Kelas Kontes',
    cert.stage === 'grand_champion' ? `Grand Champion (${cert.className})` : cert.className
  );
  if (cols === 3) {
    drawSpec(
      2,
      0,
      'Poin Akhir',
      `${cert.finalScore?.toFixed(2)} / 100`
    );
  }

  drawSpec(0, 1, 'Spesies & Morph', `${cert.morph} (${cert.species})`);
  drawSpec(1, 1, 'Event Kontes', cert.eventTitle);
  if (cols === 3) {
    drawSpec(
      2,
      1,
      'Jadwal & Lokasi',
      [cert.eventDate, cert.eventLocation].filter(Boolean).join(' · ') || 'Official Contest'
    );
  }

  // Footer Row: Left (Certificate Info), Center (Verification Authority), Right (QR Code)
  const footerY = height - 240;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#525252';
  ctx.font = '600 16px sans-serif';
  ctx.fillText('NOMER SERTIFIKAT', 140, footerY + 26);
  ctx.fillStyle = '#171717';
  ctx.font = '700 22px monospace';
  ctx.fillText(cert.certificateNumber, 140, footerY + 56);

  ctx.fillStyle = '#525252';
  ctx.font = '500 16px sans-serif';
  ctx.fillText(`Diterbitkan: ${cert.issuedAtWib}`, 140, footerY + 92);

  // Center Authority block
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(115, 115, 115, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 170, footerY + 72);
  ctx.lineTo(width / 2 + 170, footerY + 72);
  ctx.stroke();
  ctx.fillStyle = '#047857';
  ctx.font = '600 16px sans-serif';
  ctx.fillText('Judging Verification Authority', width / 2, footerY + 100);

  // QR Image on bottom right
  if (qrDataUrl) {
    const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gagal memuat QR sertifikat'));
      img.src = qrDataUrl;
    });
    const qrSize = 148;
    const qrX = width - 140 - qrSize;
    const qrY = footerY - 12;
    drawRoundedRect(ctx, qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#525252';
    ctx.font = '600 13px sans-serif';
    ctx.fillText('SCAN VERIFIKASI', qrX + qrSize / 2, qrY + qrSize + 28);
  }

  const pngUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = pngUrl;
  link.download = `E-Sertifikat-${cert.certificateNumber}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const JudgingCertificateModal: React.FC<JudgingCertificateModalProps> = ({
  certificate,
  onClose
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!certificate) {
      setQrUrl('');
      return;
    }
    const payload = buildCertVerifyUrl(certificate);
    generateQrDataUrl(payload, 220)
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [certificate]);

  if (!certificate) return null;

  const handleDownload = async () => {
    setDownloadError(null);
    setIsDownloading(true);
    try {
      const payload = buildCertVerifyUrl(certificate);
      const ensuredQr = qrUrl || (await generateQrDataUrl(payload, 240));
      await downloadJudgingCertificatePng(certificate, ensuredQr);
    } catch (err: any) {
      setDownloadError(err?.message || 'Gagal mengunduh E-Sertifikat.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Controls */}
        <div className="px-4 sm:px-6 py-4 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Award className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                E-Sertifikat Resmi Penjurian
              </h3>
              <p className="text-[11px] font-mono text-neutral-400 truncate">
                {certificate.certificateNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isDownloading || Boolean(certificate.isRevoked)}
              onClick={handleDownload}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>Unduh PNG</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Sertifikat"
              className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Certificate Preview Frame */}
        <div className="p-4 sm:p-6">
          {certificate.isRevoked && (
            <div className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                E-Sertifikat ini telah dicabut oleh Admin dan tidak lagi berlaku untuk verifikasi.
              </span>
            </div>
          )}

          <div className="relative rounded-2xl bg-white border-2 border-amber-500/80 p-5 sm:p-8 shadow-inner space-y-6">
            <div className="rounded-xl border border-emerald-600/45 p-4 sm:p-6 space-y-6">
              {/* Header */}
              <div className="text-center space-y-1.5">
                <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-emerald-700">
                  {certificate.eventTitle || 'GeckoHub.Id Official Contest'}
                </p>
                <h2 className="text-xl sm:text-3xl font-black tracking-tight text-amber-900">
                  SERTIFIKAT PENGHARGAAN
                </h2>
                <div className="w-40 h-px bg-gradient-to-r from-transparent via-amber-500/80 to-transparent mx-auto mt-2" />
              </div>

              {/* Recipient & Rank */}
              <div className="text-center space-y-3">
                <p className="text-xs text-neutral-600">
                  Diberikan sebagai penghargaan kepada:
                </p>
                <div className="text-lg sm:text-2xl font-black text-neutral-900">
                  {certificate.farmName
                    ? `${certificate.farmName} (${certificate.participantName})`
                    : certificate.participantName}
                </div>
                <div
                  className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl border text-sm sm:text-base font-black tracking-wide uppercase ${
                    certificate.rank <= 3
                      ? 'bg-amber-50 border-amber-500 text-amber-800'
                      : 'bg-emerald-50 border-emerald-600 text-emerald-800'
                  }`}
                >
                  <Award
                    className={`w-4 h-4 ${
                      certificate.rank <= 3 ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  />
                  <span>{certificate.titleBadge || certificate.rankLabel}</span>
                </div>
              </div>

              {/* Gecko & Contest Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Nama Hewan
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">{certificate.geckoName}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Kelas Kontes
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {certificate.stage === 'grand_champion'
                      ? `Grand Champion (${certificate.className})`
                      : certificate.className}
                  </div>
                </div>
                {certificate.showScore && certificate.finalScore !== null ? (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Poin Akhir
                    </div>
                    <div className="text-sm font-black font-mono tabular-nums text-amber-700 mt-0.5">
                      {certificate.finalScore.toFixed(2)} / 100
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Status Penjurian
                    </div>
                    <div className="text-sm font-semibold text-slate-800 mt-0.5">
                      Terverifikasi Juri Resmi
                    </div>
                  </div>
                )}

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Spesies &amp; Morph
                  </div>
                  <div className="text-slate-800 font-medium mt-0.5">
                    {certificate.morph} · {certificate.species}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Event Kontes
                  </div>
                  <div className="text-slate-800 font-semibold mt-0.5">
                    {certificate.eventTitle}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Jadwal &amp; Lokasi
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    {[certificate.eventDate, certificate.eventLocation].filter(Boolean).join(' · ') ||
                      'Official Contest'}
                  </div>
                </div>
              </div>

              {/* Footer Verification & QR */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-3 border-t border-slate-200">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                    {certificate.isRevoked ? (
                      <ShieldAlert className="w-4 h-4 text-rose-600" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    )}
                    <span className={certificate.isRevoked ? 'text-rose-600' : undefined}>
                      {certificate.isRevoked
                        ? 'Sertifikat Dicabut'
                        : 'Terverifikasi Kriptografi GeckoHub'}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-neutral-800 font-semibold">
                    No: {certificate.certificateNumber}
                  </div>
                  <div className="text-[11px] text-neutral-600">
                    Diterbitkan: {certificate.issuedAtWib}
                  </div>
                </div>

                <div className="text-center self-center sm:self-end pb-1">
                  <div className="w-44 h-px bg-neutral-400/60 mx-auto mb-1.5" />
                  <div className="text-[11px] font-semibold text-emerald-700">
                    Judging Verification Authority
                  </div>
                </div>

                {qrUrl && (
                  <div className="flex items-center justify-center gap-3 self-center mx-auto sm:mx-0 sm:self-auto">
                    <div className="text-right hidden sm:block">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-600">
                        Verifikasi QR
                      </div>
                      <div className="text-[11px] text-neutral-700 flex items-center justify-end gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Resmi</span>
                      </div>
                    </div>
                    <div className="p-1.5 rounded-xl bg-white border border-slate-300 shrink-0">
                      <img
                        src={qrUrl}
                        alt={`QR ${certificate.certificateNumber}`}
                        className="w-20 h-20 block"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {downloadError && (
            <p className="mt-3 text-xs text-rose-400 font-medium">{downloadError}</p>
          )}
        </div>
      </div>
    </div>
  );
};
