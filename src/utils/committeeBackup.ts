export interface CommitteeBackupRecord {
  id: string;
  name: string;
  username: string;
  phone: string;
  email?: string;
  roleTitle: string;
  isActive: boolean;
  assignedEventIds: string[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

const COMMITTEE_BACKUP_KEY = 'geckohub_committee_backup_v1';

function stripCommitteeSecrets(raw: any): CommitteeBackupRecord {
  const { passwordSalt: _ps, passwordHash: _ph, ...clean } = raw || {};
  return clean as CommitteeBackupRecord;
}

export function loadCommitteeBackup(): CommitteeBackupRecord[] {
  try {
    const raw = localStorage.getItem(COMMITTEE_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const hadSecrets = parsed.some((r) => r && ('passwordSalt' in r || 'passwordHash' in r));
    const cleaned = parsed
      .filter((r) => r && typeof r.id === 'string' && typeof r.username === 'string')
      .map(stripCommitteeSecrets);
    if (hadSecrets) {
      localStorage.setItem(COMMITTEE_BACKUP_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function saveCommitteeBackup(records: CommitteeBackupRecord[]): void {
  try {
    const cleaned = records
      .filter((r) => r && typeof r.id === 'string' && typeof r.username === 'string')
      .map(stripCommitteeSecrets);
    localStorage.setItem(COMMITTEE_BACKUP_KEY, JSON.stringify(cleaned));
  } catch {}
}

export function removeCommitteeBackupById(committeeId: string): void {
  try {
    const current = loadCommitteeBackup();
    const filtered = current.filter((r) => r.id !== committeeId);
    localStorage.setItem(COMMITTEE_BACKUP_KEY, JSON.stringify(filtered));
  } catch {}
}

export async function restoreMissingCommitteeAccountsToServer(adminToken?: string): Promise<boolean> {
  if (!adminToken) return false;
  return false;
}
