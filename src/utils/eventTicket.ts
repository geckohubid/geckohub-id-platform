import QRCode from 'qrcode';
import { EventPaymentStatus, ForumEventParticipant, ForumPost } from '../types/forum';

export function getPaymentStatusLabel(status?: EventPaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'Lunas';
    case 'pending_verification':
      return 'Menunggu Verifikasi';
    case 'rejected':
      return 'Ditolak';
    case 'unpaid':
    default:
      return 'Belum Dibayar';
  }
}

function extractQueryParam(rawUrlOrQuery: string, key: string): string | null {
  const qIndex = rawUrlOrQuery.indexOf('?');
  if (qIndex < 0) return null;
  try {
    const params = new URLSearchParams(rawUrlOrQuery.slice(qIndex + 1));
    return params.get(key);
  } catch {
    return null;
  }
}

export function getParticipantTicketCodes(participant: ForumEventParticipant): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const pushCode = (raw?: string) => {
    const clean = String(raw || '').trim().toUpperCase();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    result.push(clean);
  };

  if (Array.isArray(participant.classCodes) && participant.classCodes.length > 0) {
    for (const c of participant.classCodes) pushCode(c);
  }
  if (result.length === 0 && Array.isArray(participant.geckos)) {
    for (const g of participant.geckos) pushCode(g.entryCode);
  }
  if (result.length === 0 && participant.ticketCode) {
    for (const part of String(participant.ticketCode).split(',')) {
      pushCode(part);
    }
  }
  return result;
}

export function formatParticipantTicketCodeLabel(participant: ForumEventParticipant): string {
  const codes = getParticipantTicketCodes(participant);
  if (codes.length > 0) return codes.join(', ');
  return String(participant.ticketCode || '').trim();
}

export function buildParticipantQrPayload(postId: string, participant: ForumEventParticipant): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://geckohub.id';
  // Preserve immutable QR identity parameters from backend qrPayload so QR never changes when classes are added
  const storedTicket = participant.qrPayload ? extractQueryParam(participant.qrPayload, 'ticket') : null;
  const storedReg = participant.qrPayload ? extractQueryParam(participant.qrPayload, 'reg') : null;
  const storedEvent = participant.qrPayload ? extractQueryParam(participant.qrPayload, 'event') : null;
  const storedUid = participant.qrPayload ? extractQueryParam(participant.qrPayload, 'uid') : null;
  const storedSig = participant.qrPayload ? extractQueryParam(participant.qrPayload, 'sig') : null;

  const regNo = storedReg || participant.registrationNumber || 'PENDING';
  const ticket = storedTicket || participant.qrKey || participant.ticketCode || 'PENDING';

  const params = new URLSearchParams({
    ticket,
    reg: regNo,
    event: storedEvent || postId,
    uid: storedUid || participant.userId
  });
  if (storedSig) {
    params.set('sig', storedSig);
  }

  return `${origin}/?${params.toString()}`;
}

export function buildUserAccountQrPayload(params: {
  userId?: string;
  uniqueCode?: string;
  farmName?: string;
  name?: string;
}): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://geckohub.id';
  const accountCode = (params.uniqueCode || params.userId || params.farmName || params.name || '').trim();
  const query = new URLSearchParams({
    account: accountCode
  });
  if (params.userId) query.set('uid', params.userId);
  if (params.farmName) query.set('farm', params.farmName);
  return `${origin}/?${query.toString()}`;
}

export async function generateQrDataUrl(payload: string, size = 240): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0a0a0a',
      light: '#ffffff'
    }
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        let remaining = [line, ...words.slice(i + 1)].join(' ');
        while (ctx.measureText(`${remaining}...`).width > maxWidth && remaining.length > 3) {
          remaining = remaining.slice(0, -1);
        }
        ctx.fillText(`${remaining}${words.length > i + 1 ? '...' : ''}`, x, currentY);
        return currentY + lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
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

export async function downloadEventTicketPng(
  post: ForumPost,
  participant: ForumEventParticipant
): Promise<void> {
  const displayCode = formatParticipantTicketCodeLabel(participant);
  if (participant.paymentStatus !== 'paid' || !displayCode || !participant.registrationNumber) {
    throw new Error('Tiket resmi hanya tersedia setelah pembayaran disetujui Panitia.');
  }

  const qrPayload = buildParticipantQrPayload(post.id, participant);
  const qrDataUrl = await generateQrDataUrl(qrPayload, 260);
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal merender QR Code tiket.'));
    img.src = qrDataUrl;
  });

  const geckos = participant.geckos || [];
  const geckoRowsHeight = Math.max(1, geckos.length) * 44;
  const width = 820;
  const height = 600 + geckoRowsHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas browser tidak tersedia.');
  }

  // Background (White)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer card (White with crisp green border)
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(8, 127, 91, 0.45)';
  ctx.stroke();

  // Header divider line (keeps full white background)
  ctx.strokeStyle = 'rgba(8, 127, 91, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, 134);
  ctx.lineTo(width - 48, 134);
  ctx.stroke();

  ctx.fillStyle = '#087F5B';
  ctx.font = '700 13px sans-serif';
  ctx.fillText('E-TICKET EVENT', 52, 62);

  ctx.fillStyle = '#0a0a0a';
  ctx.font = '800 22px sans-serif';
  wrapCanvasText(ctx, post.title, 52, 94, width - 270, 26, 2);

  // LUNAS badge
  drawRoundedRect(ctx, width - 190, 48, 138, 38, 12);
  ctx.fillStyle = '#10b981';
  ctx.fill();
  ctx.fillStyle = '#052e16';
  ctx.font = '800 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STATUS: LUNAS', width - 121, 72);
  ctx.textAlign = 'left';

  // Left side info + Right side QR (White card)
  const qrSize = 210;
  const qrBoxX = width - qrSize - 62;
  const qrBoxY = 160;
  drawRoundedRect(ctx, qrBoxX - 12, qrBoxY - 12, qrSize + 24, qrSize + 64, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 127, 91, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrSize, qrSize, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.drawImage(qrImg, qrBoxX + 6, qrBoxY + 6, qrSize - 12, qrSize - 12);

  ctx.fillStyle = '#0a0a0a';
  ctx.font = displayCode.length > 18 ? '700 12px sans-serif' : '700 14px sans-serif';
  ctx.textAlign = 'center';
  if (ctx.measureText(displayCode).width <= qrSize + 12) {
    ctx.fillText(displayCode, qrBoxX + qrSize / 2, qrBoxY + qrSize + 28);
  } else {
    wrapCanvasText(ctx, displayCode, qrBoxX + qrSize / 2, qrBoxY + qrSize + 22, qrSize + 10, 15, 2);
  }
  ctx.textAlign = 'left';

  // Registration & participant metadata
  const leftX = 52;
  const leftMaxW = qrBoxX - leftX - 36;
  let cursorY = 175;

  const drawField = (label: string, value: string, isMono = false) => {
    ctx.fillStyle = '#087F5B';
    ctx.font = '700 12px sans-serif';
    ctx.fillText(label, leftX, cursorY);
    cursorY += 20;
    ctx.fillStyle = '#0a0a0a';
    ctx.font = isMono ? '800 17px monospace' : '700 15px sans-serif';
    cursorY = wrapCanvasText(ctx, value, leftX, cursorY, leftMaxW, 20, 2) + 12;
  };

  drawField('NOMOR REGISTRASI', participant.registrationNumber, true);
  drawField(
    'NAMA PESERTA',
    participant.farmName ? `${participant.farmName} (${participant.userName})` : participant.userName
  );
  drawField('KOTA & NO. WHATSAPP', `${participant.city || '-'} · ${participant.phone || '-'}`);
  drawField(
    'JADWAL & LOKASI EVENT',
    `${post.eventDate || '-'} · ${post.eventTime || '-'} · ${post.eventLocation || '-'}`
  );
  drawField(
    'TOTAL HEWAN & PEMBAYARAN',
    `${geckos.length} Hewan · Rp ${(participant.totalAmount || 0).toLocaleString('id-ID')} (${
      participant.paymentMethod === 'bank' ? `Transfer ${participant.bankName || 'Bank'}` : 'QRIS'
    })`
  );

  // Gecko list box
  const listY = Math.max(cursorY + 8, qrBoxY + qrSize + 72);
  ctx.fillStyle = '#087F5B';
  ctx.font = '700 13px sans-serif';
  ctx.fillText(`DAFTAR HEWAN & KELAS TERDAFTAR (${geckos.length})`, 52, listY);

  let rowY = listY + 18;
  geckos.forEach((g, idx) => {
    drawRoundedRect(ctx, 52, rowY, width - 104, 36, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(8, 127, 91, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#0a0a0a';
    ctx.font = '700 12px sans-serif';
    const classLabelWidth = ctx.measureText(g.eventClass).width;
    ctx.textAlign = 'right';
    ctx.fillText(g.eventClass, width - 68, rowY + 22);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0a0a0a';
    ctx.font = '700 13px sans-serif';
    const codePrefix = g.entryCode ? `[${g.entryCode}] ` : '';
    let geckoRowText = `${idx + 1}. ${codePrefix}${g.geckoName} (${g.morph} · ${g.species})`;
    const maxGeckoTextWidth = Math.max(180, width - 150 - classLabelWidth);
    if (ctx.measureText(geckoRowText).width > maxGeckoTextWidth) {
      while (ctx.measureText(`${geckoRowText}...`).width > maxGeckoTextWidth && geckoRowText.length > 8) {
        geckoRowText = geckoRowText.slice(0, -1);
      }
      geckoRowText = `${geckoRowText}...`;
    }
    ctx.fillText(geckoRowText, 68, rowY + 22);

    rowY += 44;
  });

  // Footer note
  ctx.fillStyle = '#475569';
  ctx.font = '500 11px sans-serif';
  ctx.fillText(
    `Diterbitkan oleh GeckoHub.Id · Verifikasi: ${
      participant.paymentVerifiedAt
        ? new Date(participant.paymentVerifiedAt).toLocaleString('id-ID')
        : new Date().toLocaleString('id-ID')
    }`,
    52,
    height - 46
  );

  const pngUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = pngUrl;
  const safeFileCode = (displayCode || participant.registrationNumber)
    .replace(/,\s*/g, '-')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  link.download = `E-Ticket-${safeFileCode || 'ticket'}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
