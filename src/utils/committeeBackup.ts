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
  passwordSalt: string;
  passwordHash: string;
}

const COMMITTEE_BACKUP_KEY = 'geckohub_committee_backup_v1';

export function loadCommitteeBackup(): CommitteeBackupRecord[] {
  try {
    const raw = localStorage.getItem(COMMITTEE_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (r) =>
            r &&
            typeof r.id === 'string' &&
            typeof r.username === 'string' &&
            typeof r.passwordSalt === 'string' &&
            typeof r.passwordHash === 'string'
        )
      : [];
  } catch {
    return [];
  }
}

export function saveCommitteeBackup(records: CommitteeBackupRecord[]): void {
  try {
    localStorage.setItem(COMMITTEE_BACKUP_KEY, JSON.stringify(records));
  } catch {}
}

export function removeCommitteeBackupById(committeeId: string): void {
  try {
    const current = loadCommitteeBackup();
    const filtered = current.filter((r) => r.id !== committeeId);
    localStorage.setItem(COMMITTEE_BACKUP_KEY, JSON.stringify(filtered));
  } catch {}
}

let lastRestorePromise: Promise<boolean> | null = null;

export async function restoreMissingCommitteeAccountsToServer(): Promise<boolean> {
  const cached = loadCommitteeBackup();
  if (cached.length === 0) return false;
  if (lastRestorePromise) return lastRestorePromise;

  lastRestorePromise = (async () => {
    try {
      const res = await fetch('/api/committee/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accounts: cached })
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data.success && Array.isArray(data.backupRecords)) {
        saveCommitteeBackup(data.backupRecords);
      }
      return Boolean(data.success);
    } catch {
      return false;
    } finally {
      lastRestorePromise = null;
    }
  })();

  return lastRestorePromise;
}
