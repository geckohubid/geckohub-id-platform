import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PrintReportOptions {
  fileName?: string;
  title: string;
  subtitle?: string;
  metaRows?: Array<{ label: string; value: string }>;
  summaryCards?: Array<{ label: string; value: string }>;
  tableHeaders: string[];
  tableRows: Array<Array<string | number>>;
  emptyMessage?: string;
  footerNote?: string;
  centerBodyColumns?: boolean;
  centerSummaryCards?: boolean;
}

function escapeHtml(raw: string | number | undefined | null): string {
  return String(raw ?? '-')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadStructuredPdfReport(options: PrintReportOptions): boolean {
  try {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 12;
    let cursorY = 14;

    const printedAt = new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    // Report header
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Dicetak: ${printedAt} WIB`, pageWidth - marginX, cursorY, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(options.title, pageWidth - marginX * 2 - 64) as string[];
    doc.text(titleLines, marginX, cursorY);
    if (titleLines.length > 1) {
      cursorY += (titleLines.length - 1) * 5.5;
    }

    if (options.subtitle) {
      cursorY += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text(options.subtitle, marginX, cursorY);
    }

    cursorY += 4;
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.6);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 6;

    // Meta rows (2-column layout)
    if (options.metaRows && options.metaRows.length > 0) {
      const colWidth = (pageWidth - marginX * 2) / 2;
      doc.setFontSize(8.5);
      for (let i = 0; i < options.metaRows.length; i += 2) {
        const left = options.metaRows[i];
        const right = options.metaRows[i + 1];
        if (left) {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(100, 116, 139);
          const lbl = `${left.label}: `;
          doc.text(lbl, marginX, cursorY);
          const lblW = doc.getTextWidth(lbl);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(String(left.value || '-'), marginX + lblW, cursorY, {
            maxWidth: colWidth - lblW - 4
          });
        }
        if (right) {
          const rx = marginX + colWidth;
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(100, 116, 139);
          const lbl = `${right.label}: `;
          doc.text(lbl, rx, cursorY);
          const lblW = doc.getTextWidth(lbl);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(String(right.value || '-'), rx + lblW, cursorY, {
            maxWidth: colWidth - lblW - 2
          });
        }
        cursorY += 5;
      }
      cursorY += 2;
    }

    // Summary cards
    if (options.summaryCards && options.summaryCards.length > 0) {
      const count = options.summaryCards.length;
      const gap = 4;
      const cardW = (pageWidth - marginX * 2 - gap * (count - 1)) / count;
      options.summaryCards.forEach((card, idx) => {
        const cx = marginX + idx * (cardW + gap);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.3);
        doc.roundedRect(cx, cursorY, cardW, 13, 1.5, 1.5, 'FD');

        const textX = options.centerSummaryCards ? cx + cardW / 2 : cx + 3;
        const textOpts = options.centerSummaryCards
          ? { align: 'center' as const, maxWidth: cardW - 6 }
          : { maxWidth: cardW - 6 };

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(100, 116, 139);
        doc.text(card.label.toUpperCase(), textX, cursorY + 4.5, textOpts);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42);
        doc.text(String(card.value || '-'), textX, cursorY + 10.2, textOpts);
      });
      cursorY += 17;
    }

    const bodyRows =
      options.tableRows.length > 0
        ? options.tableRows.map((row) => row.map((c) => String(c ?? '-')))
        : [
            [
              {
                content: options.emptyMessage || 'Tidak ada data untuk ditampilkan.',
                colSpan: Math.max(1, options.tableHeaders.length),
                styles: { halign: 'center' as const, textColor: [100, 116, 139] as [number, number, number] }
              }
            ]
          ];

    const columnStyles: Record<number, any> = {};
    options.tableHeaders.forEach((header, idx) => {
      const h = header.trim().toLowerCase();
      if (h === 'no') {
        columnStyles[idx] = { cellWidth: 9, halign: 'center' };
      } else if (h === 'no. registrasi') {
        columnStyles[idx] = { cellWidth: 35 };
      } else if (h === 'kode tiket') {
        columnStyles[idx] = { cellWidth: 23, halign: 'center' };
      } else if (h === 'peserta / farm') {
        columnStyles[idx] = { cellWidth: 40 };
      } else if (h === 'whatsapp') {
        columnStyles[idx] = { cellWidth: 26 };
      } else if (h === 'total biaya') {
        columnStyles[idx] = { cellWidth: 24 };
      } else if (h === 'pembayaran') {
        columnStyles[idx] = { cellWidth: 22, halign: 'center' };
      } else if (h === 'kehadiran') {
        columnStyles[idx] = { cellWidth: 22 };
      } else if (
        h === 'waktu' ||
        h === 'event kontes' ||
        h === 'peserta' ||
        h === 'status' ||
        h === 'jumlah hewan'
      ) {
        columnStyles[idx] = { halign: 'center' };
      }
    });

    if (options.centerBodyColumns) {
      options.tableHeaders.forEach((_, idx) => {
        columnStyles[idx] = {
          ...(columnStyles[idx] || {}),
          halign: 'center'
        };
      });
    }

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [options.tableHeaders],
      body: bodyRows as any,
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2.4,
        textColor: [17, 24, 39],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
        overflow: 'linebreak',
        ...(options.centerBodyColumns ? { halign: 'center' as const } : {})
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 7.5,
        halign: 'center',
        valign: 'middle'
      },
      columnStyles,
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      }
    });

    if (options.footerNote) {
      const finalY = (doc as any).lastAutoTable?.finalY ?? cursorY + 20;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(options.footerNote, pageWidth - marginX, Math.min(finalY + 7, 198), {
        align: 'right'
      });
    }

    const safeName =
      options.fileName ||
      `${options.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 50)}_${Date.now()}.pdf`;

    doc.save(safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`);
    return true;
  } catch (err) {
    console.error('Failed to generate PDF report:', err);
    return false;
  }
}

export function printStructuredPdfReport(options: PrintReportOptions): boolean {
  try {
    const printedAt = new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const metaHtml =
      options.metaRows && options.metaRows.length > 0
        ? `<div class="gh-meta-grid">${options.metaRows
            .map(
              (m) =>
                `<div><span class="gh-meta-label">${escapeHtml(m.label)}:</span> <strong>${escapeHtml(m.value)}</strong></div>`
            )
            .join('')}</div>`
        : '';

    const summaryHtml =
      options.summaryCards && options.summaryCards.length > 0
        ? `<div class="gh-summary-grid">${options.summaryCards
            .map(
              (c) =>
                `<div class="gh-summary-card"${options.centerSummaryCards ? ' style="text-align:center;"' : ''}><div class="gh-summary-label">${escapeHtml(c.label)}</div><div class="gh-summary-value">${escapeHtml(c.value)}</div></div>`
            )
            .join('')}</div>`
        : '';

    const rowsHtml =
      options.tableRows.length === 0
        ? `<tr><td colspan="${Math.max(1, options.tableHeaders.length)}" class="gh-empty-cell">${escapeHtml(
            options.emptyMessage || 'Tidak ada data untuk ditampilkan.'
          )}</td></tr>`
        : options.tableRows
            .map(
              (row) =>
                `<tr>${row
                  .map(
                    (cell) =>
                      `<td${options.centerBodyColumns ? ' style="text-align:center;"' : ''}>${escapeHtml(cell)}</td>`
                  )
                  .join('')}</tr>`
            )
            .join('');

    const existing = document.getElementById('geckohub-print-sheet');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    const sheet = document.createElement('div');
    sheet.id = 'geckohub-print-sheet';
    sheet.innerHTML = `
      <div class="gh-print-header">
        <div>
          <h1>${escapeHtml(options.title)}</h1>
          ${options.subtitle ? `<p class="gh-print-subtitle">${escapeHtml(options.subtitle)}</p>` : ''}
        </div>
        <div class="gh-print-date">
          Dicetak pada:<br/><strong>${escapeHtml(printedAt)} WIB</strong>
        </div>
      </div>
      ${metaHtml}
      ${summaryHtml}
      <table>
        <thead>
          <tr>${options.tableHeaders.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
      ${options.footerNote ? `<div class="gh-print-footer">${escapeHtml(options.footerNote)}</div>` : ''}
    `;

    document.body.appendChild(sheet);

    const cleanup = () => {
      window.removeEventListener('afterprint', cleanup);
      if (sheet.parentNode) {
        sheet.parentNode.removeChild(sheet);
      }
    };

    window.addEventListener('afterprint', cleanup);
    window.focus();
    window.print();
    setTimeout(cleanup, 60000);
    return true;
  } catch {
    return false;
  }
}
