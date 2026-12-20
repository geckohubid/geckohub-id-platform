import React from 'react';
import { Download, Printer, X, FileText } from 'lucide-react';
import {
  downloadStructuredPdfReport,
  printStructuredPdfReport,
  PrintReportOptions
} from '../utils/printReport';

interface PdfReportModalProps {
  report: PrintReportOptions | null;
  onClose: () => void;
  onDownloaded?: () => void;
  onPrinted?: () => void;
}

export const PdfReportModal: React.FC<PdfReportModalProps> = ({
  report,
  onClose,
  onDownloaded,
  onPrinted
}) => {
  if (!report) return null;

  const printedAt = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const handleDownload = () => {
    const ok = downloadStructuredPdfReport(report);
    if (ok) onDownloaded?.();
  };

  const handlePrint = () => {
    const ok = printStructuredPdfReport(report);
    if (ok) onPrinted?.();
  };

  return (
    <div
      className="fixed inset-0 z-80 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar */}
        <div className="p-3.5 sm:p-4 bg-neutral-950 border-b border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-yellow-400/15 border border-yellow-400/40 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4 text-yellow-400" />
              </div>
              <h3 className="text-xs sm:text-sm font-black text-white truncate">
                Pratinjau Laporan PDF
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="sm:hidden p-2 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleDownload}
              className="px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-neutral-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="hidden sm:inline-flex p-2 rounded-xl bg-neutral-900 text-neutral-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* White Paper Report Preview */}
        <div className="p-3 sm:p-5 overflow-y-auto bg-neutral-950/70">
          <div className="bg-white text-slate-900 rounded-xl p-4 sm:p-6 shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b-2 border-emerald-500 pb-3">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {report.title}
                </h4>
                {report.subtitle && (
                  <p className="text-xs text-slate-600 mt-0.5">{report.subtitle}</p>
                )}
              </div>
              <div className="text-[11px] text-slate-500 sm:text-right shrink-0">
                Dicetak pada:
                <div className="font-bold text-slate-800">{printedAt} WIB</div>
              </div>
            </div>

            {report.metaRows && report.metaRows.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                {report.metaRows.map((m, idx) => (
                  <div key={idx}>
                    <span className="text-slate-500">{m.label}: </span>
                    <strong className="text-slate-900">{m.value}</strong>
                  </div>
                ))}
              </div>
            )}

            {report.summaryCards && report.summaryCards.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {report.summaryCards.map((c, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-lg bg-slate-50 border border-slate-300 ${
                      report.centerSummaryCards ? 'text-center' : ''
                    }`}
                  >
                    <div className="text-[10px] uppercase font-bold text-slate-500">
                      {c.label}
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                      {c.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="overflow-x-auto border border-slate-300 rounded-lg">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-[10px] uppercase font-extrabold text-slate-900">
                    {report.tableHeaders.map((h, i) => (
                      <th
                        key={i}
                        className="p-2 border-r last:border-r-0 border-slate-300 whitespace-nowrap text-center"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {report.tableRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={Math.max(1, report.tableHeaders.length)}
                        className="p-6 text-center text-slate-500"
                      >
                        {report.emptyMessage || 'Tidak ada data untuk ditampilkan.'}
                      </td>
                    </tr>
                  ) : (
                    report.tableRows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                        {row.map((cell, cIdx) => {
                          const h = String(report.tableHeaders[cIdx] || '')
                            .trim()
                            .toLowerCase();
                          const isCentered =
                            Boolean(report.centerBodyColumns) ||
                            h === 'no' ||
                            h === 'id pesanan' ||
                            h === 'kode tiket' ||
                            h === 'pembayaran' ||
                            h === 'waktu' ||
                            h === 'event kontes' ||
                            h === 'peserta' ||
                            h === 'status' ||
                            h === 'jumlah hewan' ||
                            h === 'dana pendaftaran' ||
                            h === 'pendapatan jastip' ||
                            h === 'total pembayaran';
                          return (
                            <td
                              key={cIdx}
                              className={`p-2 border-r last:border-r-0 border-slate-200 align-top ${
                                isCentered ? 'text-center' : ''
                              }`}
                            >
                              {cell}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {report.footerNote && (
              <div className="text-[10px] text-slate-500 text-right">{report.footerNote}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
