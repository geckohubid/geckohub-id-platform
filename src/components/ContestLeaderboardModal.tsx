import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ImageOff,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trophy,
  X
} from 'lucide-react';
import {
  JudgingCriterion,
  JudgingECertificate,
  JudgingLeaderboardRow,
  JudgingStage,
  JudgingTieBreakRule,
  formatRankLabel
} from '../types/judging';
import { JudgingCertificateModal } from './JudgingCertificateModal';

interface ContestLeaderboardModalProps {
  isOpen: boolean;
  eventId: string;
  eventTitle: string;
  onClose: () => void;
}

const TIE_BREAK_TEXT: Record<JudgingTieBreakRule, string> = {
  criteria_priority:
    'Nilai seri diselesaikan berdasarkan urutan 7 kriteria standar (jika 7 kriteria identik, dijadwalkan penilaian ulang khusus)',
  earliest_submission: 'Nilai seri diselesaikan berdasarkan urutan 7 kriteria standar',
  shared_rank: 'Peserta dengan skor dan 7 kriteria identik memperoleh peringkat bersama'
};

export const ContestLeaderboardModal: React.FC<ContestLeaderboardModalProps> = ({
  isOpen,
  eventId,
  eventTitle,
  onClose
}) => {
  const [stageView, setStageView] = useState<JudgingStage>('class');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [classes, setClasses] = useState<string[]>([]);
  const [criteria, setCriteria] = useState<JudgingCriterion[]>([]);
  const [rows, setRows] = useState<JudgingLeaderboardRow[]>([]);
  const [gcRows, setGcRows] = useState<JudgingLeaderboardRow[]>([]);
  const [gcRatified, setGcRatified] = useState(false);
  const [published, setPublished] = useState(true);
  const [ratified, setRatified] = useState(true);
  const [workflowStatus, setWorkflowStatus] = useState<string>('in_progress');
  const [tieBreakRule, setTieBreakRule] = useState<JudgingTieBreakRule>('criteria_priority');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [activeCertificate, setActiveCertificate] = useState<JudgingECertificate | null>(null);

  // Quick Certificate Verification Lookup
  const [verifyQuery, setVerifyQuery] = useState('');
  const [isVerifyingCert, setIsVerifyingCert] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const fetchLeaderboard = useCallback(async () => {
    if (!isOpen || !eventId) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      if (selectedClass && selectedClass !== 'all') {
        qs.set('className', selectedClass);
      }
      const res = await fetch(
        `/api/judging/events/${encodeURIComponent(eventId)}/leaderboard?${qs.toString()}`
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Gagal memuat leaderboard kontes.');
        return;
      }
      setPublished(Boolean(data.published));
      setRatified(Boolean(data.ratified));
      if (typeof data.workflowStatus === 'string') setWorkflowStatus(data.workflowStatus);
      setClasses(Array.isArray(data.classes) ? data.classes : []);
      setCriteria(Array.isArray(data.criteria) ? data.criteria : []);
      setRows(Array.isArray(data.leaderboard) ? data.leaderboard : []);
      setGcRows(Array.isArray(data.gcLeaderboard) ? data.gcLeaderboard : []);
      setGcRatified(Boolean(data.gcRatified));
      if (data.tieBreakRule) setTieBreakRule(data.tieBreakRule);
    } catch {
      setErrorMsg('Gagal terhubung ke server penjurian.');
    } finally {
      setIsLoading(false);
    }
  }, [isOpen, eventId, selectedClass]);

  useEffect(() => {
    setSelectedClass('all');
    setStageView('class');
  }, [eventId]);

  useEffect(() => {
    void fetchLeaderboard();
  }, [fetchLeaderboard]);

  if (!isOpen) return null;

  const handleVerifyCert = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = verifyQuery.trim();
    if (!num) return;
    setIsVerifyingCert(true);
    setVerifyError(null);
    try {
      const res = await fetch(`/api/judging/certificates/verify/${encodeURIComponent(num)}`);
      const data = await res.json();
      if (!res.ok || !data.success || !data.certificate) {
        setVerifyError(data.error || 'Nomor E-Sertifikat tidak ditemukan.');
        return;
      }
      setActiveCertificate(data.certificate);
    } catch {
      setVerifyError('Gagal memverifikasi nomor E-Sertifikat.');
    } finally {
      setIsVerifyingCert(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-2 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Gecko Judging System · Hasil Penjurian
              </div>
              <h3 className="text-base sm:text-lg font-black text-white truncate">
                Leaderboard &amp; E-Sertifikat — {eventTitle}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchLeaderboard()}
              disabled={isLoading}
              className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 cursor-pointer disabled:opacity-50"
              title="Muat ulang leaderboard"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Leaderboard"
              className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {/* Quick Certificate Verification Lookup */}
          <form
            onSubmit={handleVerifyCert}
            className="p-3.5 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row sm:items-center gap-2.5"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 shrink-0">
              <ShieldCheck className="w-4 h-4" />
              <span>Cek E-Sertifikat:</span>
            </div>
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={verifyQuery}
                onChange={(e) => {
                  setVerifyQuery(e.target.value);
                  if (verifyError) setVerifyError(null);
                }}
                placeholder="Masukkan nomor sertifikat (contoh: GH-JDG-2026-...)"
                className="w-full min-h-[38px] pl-8 pr-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={isVerifyingCert || !verifyQuery.trim()}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
            >
              {isVerifyingCert ? 'Memeriksa...' : 'Verifikasi'}
            </button>
          </form>

          {verifyError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{verifyError}</span>
            </div>
          )}

          {/* Stage Switcher when Grand Champion is ratified & published */}
          {published && gcRatified && gcRows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStageView('class')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  stageView === 'class'
                    ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                    : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:text-white'
                }`}
              >
                Juara Per Kelas &amp; Class Champion
              </button>
              <button
                type="button"
                onClick={() => setStageView('grand_champion')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
                  stageView === 'grand_champion'
                    ? 'bg-amber-400 text-neutral-950 border-amber-300'
                    : 'bg-neutral-950 text-amber-300 border-amber-500/30 hover:bg-amber-500/10'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Final Grand Champion ({gcRows.length})</span>
              </button>
            </div>
          )}

          {/* Class Filters (only for Class stage) */}
          {stageView === 'class' && classes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedClass('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                  selectedClass === 'all'
                    ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                    : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:text-white'
                }`}
              >
                Semua Kelas
              </button>
              {classes.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setSelectedClass(cls)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                    selectedClass === cls
                      ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                      : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:text-white'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="p-12 text-center bg-neutral-950 border border-neutral-800 rounded-2xl text-xs text-neutral-400 flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              <span>Memuat hasil penilaian resmi...</span>
            </div>
          ) : errorMsg ? (
            <div className="p-6 text-center bg-rose-950/30 border border-rose-500/30 rounded-2xl text-xs text-rose-200">
              {errorMsg}
            </div>
          ) : !published ? (
            <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl space-y-2">
              <Trophy className="w-10 h-10 text-neutral-600 mx-auto" />
              <h4 className="text-sm font-bold text-white">
                {!ratified
                  ? 'Menunggu Pengesahan Resmi Admin GeckoHub.Id'
                  : 'Leaderboard Belum Dipublikasikan'}
              </h4>
              <p className="text-xs text-neutral-400 max-w-md mx-auto">
                {!ratified
                  ? workflowStatus === 'submitted_to_admin'
                    ? 'Hasil penjurian telah divalidasi Panitia dan sedang dalam proses pemeriksaan serta pengesahan resmi oleh Admin GeckoHub.Id.'
                    : 'Hasil penilaian masih dalam proses penjurian oleh Juri atau validasi oleh Panitia sebelum disahkan resmi oleh Admin GeckoHub.Id.'
                  : 'Hasil kontes telah disahkan oleh Admin GeckoHub.Id dan menunggu publikasi leaderboard ke publik.'}
              </p>
            </div>
          ) : (stageView === 'grand_champion' ? gcRows : rows).length === 0 ? (
            <div className="p-10 text-center bg-neutral-950 border border-neutral-800 rounded-2xl space-y-2">
              <Trophy className="w-10 h-10 text-neutral-600 mx-auto" />
              <h4 className="text-sm font-bold text-white">Belum Ada Data Penjurian</h4>
              <p className="text-xs text-neutral-400 max-w-md mx-auto">
                Belum ada peserta yang dinilai pada tahap atau kelas kompetisi ini.
              </p>
            </div>
          ) : (
            <>
              <div className="text-[11px] text-neutral-400 flex flex-wrap items-center justify-between gap-2">
                <span>{TIE_BREAK_TEXT[tieBreakRule]}.</span>
                {criteria.length > 0 && (
                  <span>
                    Bobot aktif:{' '}
                    {criteria.map((c) => `${c.name} (${c.weight})`).join(' · ')}
                  </span>
                )}
              </div>

              {(() => {
                const displayRows = stageView === 'grand_champion' ? gcRows : rows;
                const grouped: Array<{ groupLabel: string; items: JudgingLeaderboardRow[] }> =
                  stageView === 'grand_champion'
                    ? [{ groupLabel: 'Babak Final Grand Champion', items: displayRows }]
                    : Array.from(
                        displayRows.reduce((map, r) => {
                          const key = r.className || 'Lainnya';
                          if (!map.has(key)) map.set(key, []);
                          const list = map.get(key)!;
                          if (list.length < 10 && (r.judgeCount === 0 || (r.classRank || r.rank) <= 10)) {
                            list.push(r);
                          }
                          return map;
                        }, new Map<string, JudgingLeaderboardRow[]>())
                      ).map(([groupLabel, items]) => ({ groupLabel, items }));

                return (
                  <div className="space-y-4">
                    {grouped.map((group) => (
                      <div key={group.groupLabel} className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 px-1">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                            {stageView === 'grand_champion'
                              ? group.groupLabel
                              : `Kelas: ${group.groupLabel}`}
                          </h4>
                          <span className="text-[11px] text-neutral-400">
                            {group.items.length} peserta
                          </span>
                        </div>
                        {group.items.map((row) => {
                          const hasPhoto = Boolean(row.photoUrl) && !brokenImages[row.entryId];
                          const effectiveRank = row.classRank || row.rank;
                          const rankTitle = formatRankLabel(
                            effectiveRank,
                            stageView === 'grand_champion' ? 'grand_champion' : 'class'
                          );
                          return (
                            <div
                              key={`${stageView}-${row.entryId}`}
                              className="p-3.5 sm:p-4 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-start gap-3.5 min-w-0">
                                <div
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-black text-sm shrink-0 ${
                                    effectiveRank === 1
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                                      : effectiveRank === 2
                                      ? 'bg-neutral-300/15 text-neutral-200 border border-neutral-400/40'
                                      : effectiveRank === 3
                                      ? 'bg-orange-500/15 text-orange-300 border border-orange-500/40'
                                      : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                                  }`}
                                >
                                  #{effectiveRank}
                                </div>

                                {hasPhoto ? (
                                  <img
                                    src={row.photoUrl}
                                    alt={row.geckoName}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setBrokenImages((prev) => ({ ...prev, [row.entryId]: true }))
                                    }
                                    className="w-14 h-14 rounded-xl object-cover border border-neutral-800 shrink-0"
                                  />
                                ) : (
                                  <div className="w-14 h-14 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-600 shrink-0">
                                    <ImageOff className="w-4 h-4" />
                                  </div>
                                )}

                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-sm font-bold text-white">
                                      {row.geckoName}
                                    </span>
                                    <span className="text-xs font-semibold text-emerald-400">
                                      {row.className}
                                    </span>
                                    {row.isGrandChampion ? (
                                      <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-[10px] font-extrabold text-amber-300">
                                        Grand Champion
                                      </span>
                                    ) : row.isClassChampion && stageView === 'class' ? (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[10px] font-extrabold text-amber-300">
                                        Juara 1 · Class Champion
                                      </span>
                                    ) : effectiveRank <= 10 ? (
                                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                                        {rankTitle}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="text-xs text-neutral-300">
                                    {row.farmName || row.participantName} · {row.morph}
                                  </div>
                                  {row.needsSpecialRejudge && (
                                    <div className="text-[11px] text-rose-300 flex items-center gap-1">
                                      <AlertTriangle className="w-3 h-3 shrink-0" />
                                      <span>Perlu Penilaian Ulang Khusus</span>
                                    </div>
                                  )}
                                  {row.tieBreakNote && !row.needsSpecialRejudge && (
                                    <div className="text-[11px] text-amber-400 flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                                      <span>{row.tieBreakNote}</span>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-800/80">
                                <div className="text-left sm:text-right">
                                  <div className="text-base font-black font-mono tabular-nums text-white">
                                    {row.judgeCount > 0 ? row.averageScore.toFixed(2) : '-'}
                                    <span className="text-[11px] font-normal text-neutral-500">
                                      {' '}
                                      / 100
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-neutral-400">
                                    {row.skorStatus === 'akhir' ? 'Poin Akhir · ' : ''}
                                    {row.judgeCount} Juri
                                  </div>
                                </div>

                                {row.certificate && !row.certificate.isRevoked && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveCertificate(row.certificate)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Award className="w-3.5 h-3.5" />
                                    <span>E-Sertifikat</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </>
          )}
        </div>
      </div>

      <JudgingCertificateModal
        certificate={activeCertificate}
        onClose={() => setActiveCertificate(null)}
      />
    </div>
  );
};
