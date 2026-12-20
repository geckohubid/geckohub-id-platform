import React, { useState } from 'react';
import { AlertTriangle, FileSearch, ChevronDown, ChevronUp, Info, CheckCircle2 } from 'lucide-react';
import {
  BiteshipCourierRate,
  BiteshipShippingAuditLog,
  fetchShippingAuditLogs,
  reportShippingDiscrepancy
} from '../utils/biteshipShipping';

interface BiteshipFeeBreakdownProps {
  rate: BiteshipCourierRate;
}

export const BiteshipFeeBreakdown: React.FC<BiteshipFeeBreakdownProps> = ({ rate }) => {
  const parts: { label: string; value: string; tone?: 'normal' | 'discount' | 'warn' }[] = [];

  if (typeof rate.shipmentFee === 'number') {
    parts.push({ label: 'Shipment Fee', value: `Rp ${rate.shipmentFee.toLocaleString('id-ID')}` });
  }
  if (typeof rate.insuranceFee === 'number' && rate.insuranceFee > 0) {
    parts.push({ label: 'Insurance Fee', value: `Rp ${rate.insuranceFee.toLocaleString('id-ID')}` });
  }
  if (typeof rate.cashOnDeliveryFee === 'number' && rate.cashOnDeliveryFee > 0) {
    parts.push({ label: 'COD Fee', value: `Rp ${rate.cashOnDeliveryFee.toLocaleString('id-ID')}` });
  }
  if (typeof rate.surcharge === 'number' && rate.surcharge > 0) {
    parts.push({ label: 'Surcharge', value: `Rp ${rate.surcharge.toLocaleString('id-ID')}`, tone: 'warn' });
  }
  if (typeof rate.tax === 'number' && rate.tax > 0) {
    parts.push({ label: 'Pajak/VAT', value: `Rp ${rate.tax.toLocaleString('id-ID')}` });
  }
  if (typeof rate.discount === 'number' && rate.discount > 0) {
    parts.push({ label: 'Diskon', value: `-Rp ${rate.discount.toLocaleString('id-ID')}`, tone: 'discount' });
  }

  return (
    <div className="space-y-1 pt-0.5">
      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-neutral-400">
        <span className="font-mono text-neutral-300">
          Kode: {rate.courierCode} / {rate.service}
        </span>
        {rate.isCustomRate && (
          <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-semibold">
            Custom Rate
          </span>
        )}
      </div>

      {parts.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-neutral-400">
          {parts.map((p) => (
            <span
              key={p.label}
              className={
                p.tone === 'discount'
                  ? 'text-emerald-400'
                  : p.tone === 'warn'
                  ? 'text-amber-300'
                  : 'text-neutral-400'
              }
            >
              {p.label}: <span className="font-mono">{p.value}</span>
            </span>
          ))}
          <span className="text-neutral-300 font-semibold">
            Total (price): <span className="font-mono">Rp {rate.price.toLocaleString('id-ID')}</span>
          </span>
        </div>
      )}
    </div>
  );
};

interface BiteshipEstimationAndAuditPanelProps {
  estimationNotice?: string;
  auditLog?: BiteshipShippingAuditLog | null;
  rates?: BiteshipCourierRate[];
  selectedRate?: BiteshipCourierRate | null;
  originArea?: { id: string; name: string } | null;
  destinationArea?: { id: string; name: string } | null;
  requestSummary?: {
    totalWeightGrams: number;
    volumetricWeightGrams: number;
    totalQuantity: number;
  } | null;
}

export const BiteshipEstimationAndAuditPanel: React.FC<BiteshipEstimationAndAuditPanelProps> = ({
  estimationNotice,
  auditLog,
  rates = [],
  selectedRate,
  originArea,
  destinationArea,
  requestSummary
}) => {
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [showDiscrepancyForm, setShowDiscrepancyForm] = useState(false);
  const [expectedPriceInput, setExpectedPriceInput] = useState('');
  const [discrepancyNotes, setDiscrepancyNotes] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [savedReportMsg, setSavedReportMsg] = useState<string | null>(null);
  const [historyLogs, setHistoryLogs] = useState<BiteshipShippingAuditLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const activeRate = selectedRate || rates[0] || null;

  const handleToggleAudit = async () => {
    const next = !showAuditLog;
    setShowAuditLog(next);
    if (next && !auditLog) {
      setLoadingHistory(true);
      const logs = await fetchShippingAuditLogs();
      setHistoryLogs(logs);
      setLoadingHistory(false);
    }
  };

  const handleRefreshLogs = async () => {
    setLoadingHistory(true);
    const logs = await fetchShippingAuditLogs();
    setHistoryLogs(logs);
    setLoadingHistory(false);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditLog?.id || !activeRate) return;
    const expectedNum = Number(expectedPriceInput);
    if (!(expectedNum > 0)) return;

    setSubmittingReport(true);
    setSavedReportMsg(null);
    const res = await reportShippingDiscrepancy({
      auditLogId: auditLog.id,
      courierCode: activeRate.courierCode,
      courierServiceCode: activeRate.service,
      apiPrice: activeRate.price,
      expectedCourierPrice: expectedNum,
      notes: discrepancyNotes
    });
    setSubmittingReport(false);
    if (res.success && res.log?.discrepancyReport) {
      const diff = res.log.discrepancyReport.difference;
      const diffSign = diff >= 0 ? '+' : '-';
      setSavedReportMsg(
        `Log perbedaan tersimpan (${activeRate.courierCode.toUpperCase()} ${activeRate.service.toUpperCase()}: selisih ${diffSign}Rp ${Math.abs(diff).toLocaleString('id-ID')}).`
      );
      setExpectedPriceInput('');
      setDiscrepancyNotes('');
      setShowDiscrepancyForm(false);
      await handleRefreshLogs();
    } else {
      setSavedReportMsg(res.error || 'Gagal menyimpan log perbedaan tarif.');
    }
  };

  return (
    <div className="space-y-2 text-left">
      {/* Pemberitahuan Estimasi Resmi API */}
      <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 flex items-start gap-2 text-[11px] text-neutral-300 leading-relaxed">
        <Info className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>
            {estimationNotice ||
              'Tarif di atas merupakan estimasi resmi dari penyedia API Biteship (POST /v1/rates/couriers). Apabila terdapat selisih dengan tarif gerai ekspedisi, hal tersebut dapat dipengaruhi oleh Custom Rate akun, berat volumetrik (P×L×T/6000), asuransi, surcharge, COD, atau diskon kurir.'}
          </p>
          {(originArea?.id || destinationArea?.id || requestSummary) && (
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-mono text-neutral-400">
              {originArea?.id && <span>Origin ID: {originArea.id}</span>}
              {destinationArea?.id && <span>Dest ID: {destinationArea.id}</span>}
              {requestSummary && (
                <span>
                  Berat API: {requestSummary.totalWeightGrams}g · Qty: {requestSummary.totalQuantity}
                  {requestSummary.volumetricWeightGrams > 0
                    ? ` · Volumetrik: ${requestSummary.volumetricWeightGrams}g`
                    : ''}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tombol Log Pemeriksaan & Laporan Perbedaan */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleToggleAudit}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-300 hover:text-emerald-400 transition-colors cursor-pointer"
        >
          <FileSearch className="w-3.5 h-3.5" />
          <span>Log Pemeriksaan API Biteship</span>
          {showAuditLog ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {auditLog?.id && activeRate && (
          <button
            type="button"
            onClick={() => setShowDiscrepancyForm((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
          >
            <AlertTriangle className="w-3 h-3" />
            <span>Laporkan Perbedaan Tarif</span>
          </button>
        )}
      </div>

      {savedReportMsg && (
        <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-700/50 text-[11px] text-emerald-300 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{savedReportMsg}</span>
        </div>
      )}

      {showDiscrepancyForm && auditLog?.id && activeRate && (
        <form
          onSubmit={handleReportSubmit}
          className="p-3 rounded-xl bg-neutral-900 border border-amber-500/30 space-y-2"
        >
          <div className="text-[11px] font-bold text-amber-300">
            Catat Perbedaan Tarif ({activeRate.courier} · {activeRate.courierCode}/{activeRate.service})
          </div>
          <div className="text-[10px] text-neutral-400 font-mono">
            Tarif API saat ini: Rp {activeRate.price.toLocaleString('id-ID')} · Log: {auditLog.id}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              required
              value={expectedPriceInput}
              onChange={(e) => setExpectedPriceInput(e.target.value)}
              placeholder="Tarif resmi ekspedisi (Rp)"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-950 border border-neutral-800 text-white font-mono focus:outline-none focus:border-amber-400"
            />
            <input
              type="text"
              value={discrepancyNotes}
              onChange={(e) => setDiscrepancyNotes(e.target.value)}
              placeholder="Catatan (mis. cek di web/gerai ekspedisi)"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-950 border border-neutral-800 text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDiscrepancyForm(false)}
              className="px-2.5 py-1 text-[11px] rounded-lg bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingReport}
              className="px-3 py-1 text-[11px] font-bold rounded-lg bg-amber-500 text-neutral-950 hover:bg-amber-400 cursor-pointer disabled:opacity-60"
            >
              {submittingReport ? 'Menyimpan...' : 'Simpan Log Perbedaan'}
            </button>
          </div>
        </form>
      )}

      {showAuditLog && (
        <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 space-y-2.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">Inspeksi Request & Response Biteship</span>
            <button
              type="button"
              onClick={handleRefreshLogs}
              className="text-[10px] font-semibold text-emerald-400 hover:underline cursor-pointer"
            >
              {loadingHistory ? 'Memuat...' : 'Muat Riwayat Log'}
            </button>
          </div>

          {auditLog && (
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] text-neutral-400">
                ID: {auditLog.id} · HTTP {auditLog.httpStatus} ·{' '}
                {auditLog.apiSuccess ? 'SUKSES' : `GAGAL (${auditLog.apiCode || 'ERR'})`}
              </div>
              {auditLog.apiError && (
                <div className="text-[11px] text-rose-300 font-medium">{auditLog.apiError}</div>
              )}
              <div>
                <div className="text-[10px] font-semibold text-neutral-400 mb-0.5">
                  Request Payload ({auditLog.endpoint}):
                </div>
                <pre className="p-2 rounded-lg bg-neutral-950 border border-neutral-800 text-[10px] font-mono text-emerald-300 overflow-x-auto max-h-36">
                  {JSON.stringify(auditLog.requestPayload, null, 2)}
                </pre>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-neutral-400 mb-0.5">
                  Raw Response Biteship:
                </div>
                <pre className="p-2 rounded-lg bg-neutral-950 border border-neutral-800 text-[10px] font-mono text-neutral-300 overflow-x-auto max-h-40">
                  {JSON.stringify(auditLog.rawResponse, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {historyLogs.length > 0 && (
            <div className="pt-2 border-t border-neutral-800 space-y-1.5 max-h-44 overflow-y-auto">
              <div className="text-[10px] font-bold text-neutral-400">
                Riwayat Audit Terakhir ({historyLogs.length}):
              </div>
              {historyLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="p-2 rounded-lg bg-neutral-950 border border-neutral-800 space-y-0.5 text-[10px] font-mono"
                >
                  <div className="flex justify-between text-neutral-300">
                    <span>{log.id}</span>
                    <span className={log.apiSuccess ? 'text-emerald-400' : 'text-rose-400'}>
                      HTTP {log.httpStatus}
                    </span>
                  </div>
                  <div className="text-neutral-400">
                    {log.originInput} ({log.originAreaId || '-'}) → {log.destinationInput} (
                    {log.destinationAreaId || '-'})
                  </div>
                  {log.discrepancyReport && (
                    <div className="text-amber-300">
                      Selisih dilaporkan ({log.discrepancyReport.courierCode}/
                      {log.discrepancyReport.courierServiceCode}): API Rp{' '}
                      {log.discrepancyReport.apiPrice.toLocaleString('id-ID')} vs Ekspedisi Rp{' '}
                      {log.discrepancyReport.expectedCourierPrice.toLocaleString('id-ID')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
