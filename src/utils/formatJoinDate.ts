const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
] as const;

const MONTH_MAP: Record<string, string> = {
  januari: 'Januari',
  january: 'Januari',
  jan: 'Januari',
  februari: 'Februari',
  february: 'Februari',
  feb: 'Februari',
  maret: 'Maret',
  march: 'Maret',
  mar: 'Maret',
  april: 'April',
  apr: 'April',
  mei: 'Mei',
  may: 'Mei',
  juni: 'Juni',
  june: 'Juni',
  jun: 'Juni',
  juli: 'Juli',
  july: 'Juli',
  jul: 'Juli',
  agustus: 'Agustus',
  august: 'Agustus',
  agu: 'Agustus',
  aug: 'Agustus',
  september: 'September',
  sep: 'September',
  sept: 'September',
  oktober: 'Oktober',
  october: 'Oktober',
  okt: 'Oktober',
  oct: 'Oktober',
  november: 'November',
  nov: 'November',
  desember: 'Desember',
  december: 'Desember',
  des: 'Desember',
  dec: 'Desember'
};

const PLACEHOLDER_VALUES = new Set([
  '',
  '-',
  'n/a',
  'null',
  'undefined',
  'member geckohub.id',
  'member geckohub',
  'tanggal bergabung belum tersedia',
  'belum tersedia'
]);

const FULL_DATE_PATTERN = /^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/;
const MONTH_YEAR_PATTERN = /^([a-zA-Z]+)\s+(\d{4})$/;
const YEAR_ONLY_PATTERN = /^(\d{4})$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:[T\s].*)?$/;

function formatDateInWib(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric'
  }).formatToParts(date);

  const day = parts.find((p) => p.type === 'day')?.value;
  const monthNum = Number(parts.find((p) => p.type === 'month')?.value);
  const year = parts.find((p) => p.type === 'year')?.value;

  if (!day || !year || !monthNum || monthNum < 1 || monthNum > 12) {
    return date.toLocaleDateString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  return `${Number(day)} ${INDONESIAN_MONTHS[monthNum - 1]} ${year}`;
}

export function formatIndonesianJoinDate(dateInput?: string | number | null): string | null {
  if (dateInput === null || dateInput === undefined) return null;

  if (typeof dateInput === 'number') {
    if (!Number.isFinite(dateInput) || dateInput <= 0) return null;
    const d = new Date(dateInput);
    return Number.isNaN(d.getTime()) ? null : formatDateInWib(d);
  }

  const trimmed = String(dateInput).trim().replace(/^sejak\s+/i, '').trim();
  if (PLACEHOLDER_VALUES.has(trimmed.toLowerCase())) {
    return null;
  }

  // Already formatted as "DD Bulan YYYY" (Indonesian or English month)
  const fullMatch = trimmed.match(FULL_DATE_PATTERN);
  if (fullMatch) {
    const day = Number(fullMatch[1]);
    const monthLabel = MONTH_MAP[fullMatch[2].toLowerCase()];
    const year = Number(fullMatch[3]);
    if (monthLabel && day >= 1 && day <= 31 && year >= 2000 && year <= 2100) {
      return `${day} ${monthLabel} ${year}`;
    }
  }

  // Legacy formatted as "Bulan YYYY" — preserve honestly without inventing a day
  const monthYearMatch = trimmed.match(MONTH_YEAR_PATTERN);
  if (monthYearMatch) {
    const monthLabel = MONTH_MAP[monthYearMatch[1].toLowerCase()];
    const year = Number(monthYearMatch[2]);
    if (monthLabel && year >= 2000 && year <= 2100) {
      return `${monthLabel} ${year}`;
    }
  }

  // Legacy year-only string — preserve honestly without inventing day/month
  const yearMatch = trimmed.match(YEAR_ONLY_PATTERN);
  if (yearMatch) {
    const year = Number(yearMatch[1]);
    if (year >= 2000 && year <= 2100) {
      return `${year}`;
    }
  }

  // ISO / RFC timestamp string (authoritative database accountCreatedAt / createdAt)
  if (ISO_DATE_PATTERN.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return formatDateInWib(parsed);
    }
  }

  // Numeric string timestamp
  if (/^\d{10,15}$/.test(trimmed)) {
    const ms = trimmed.length <= 10 ? Number(trimmed) * 1000 : Number(trimmed);
    const parsed = new Date(ms);
    if (!Number.isNaN(parsed.getTime())) {
      return formatDateInWib(parsed);
    }
  }

  // Fallback parse for other standard date formats (e.g. "Dec 24, 2026")
  const fallbackParsed = new Date(trimmed);
  if (!Number.isNaN(fallbackParsed.getTime())) {
    const yr = fallbackParsed.getFullYear();
    if (yr >= 2000 && yr <= 2100) {
      return formatDateInWib(fallbackParsed);
    }
  }

  return null;
}

export function formatSejakLabel(account: {
  accountCreatedAt?: string | null;
  createdAt?: string | null;
  joinDate?: string | null;
}): string {
  const resolved =
    formatIndonesianJoinDate(account.accountCreatedAt) ||
    formatIndonesianJoinDate(account.createdAt) ||
    formatIndonesianJoinDate(account.joinDate);

  return resolved ? `Sejak ${resolved}` : 'Tanggal bergabung belum tersedia';
}
