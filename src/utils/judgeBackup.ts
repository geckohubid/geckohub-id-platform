export interface JudgeBackupRecord {
  id: string;
  name: string;
  username: string;
  phone?: string;
  specialty?: string;
  isActive: boolean;
  assignedEventIds: string[];
  assignedClassNames: string[];
  assignedEntryIds: string[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  passwordSalt: string;
  passwordHash: string;
}

const JUDGE_BACKUP_KEY = 'geckohub_judge_backup_v1';
const JUDGE_DELETED_IDS_KEY = 'geckohub_judge_deleted_ids_v1';

const LEGACY_TEST_JUDGE_USERNAMES = new Set([
  'juri_b_1796624867477',
  'juri_a_1796624867477',
  'juri_test_2',
  'juri_test_1'
]);

export function isLegacyTestJudgeAccount(r: { username?: string; name?: string } | null | undefined): boolean {
  if (!r) return false;
  const uname = String(r.username || '').trim().toLowerCase();
  const name = String(r.name || '').trim().toLowerCase();
  return LEGACY_TEST_JUDGE_USERNAMES.has(uname) || name.startsWith('test juri_');
}

export function loadDeletedJudgeIds(): string[] {
  try {
    const raw = localStorage.getItem(JUDGE_DELETED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function saveDeletedJudgeIds(ids: string[]): void {
  try {
    const unique = Array.from(new Set(ids.filter(Boolean))).slice(-200);
    localStorage.setItem(JUDGE_DELETED_IDS_KEY, JSON.stringify(unique));
  } catch {}
}

export function loadJudgeBackup(): JudgeBackupRecord[] {
  try {
    const raw = localStorage.getItem(JUDGE_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const deletedSet = new Set(loadDeletedJudgeIds());
    return Array.isArray(parsed)
      ? parsed.filter(
          (r) =>
            r &&
            typeof r.id === 'string' &&
            typeof r.username === 'string' &&
            typeof r.passwordSalt === 'string' &&
            typeof r.passwordHash === 'string' &&
            !deletedSet.has(r.id) &&
            !isLegacyTestJudgeAccount(r)
        )
      : [];
  } catch {
    return [];
  }
}

export function saveJudgeBackup(records: JudgeBackupRecord[]): void {
  try {
    const deletedSet = new Set(loadDeletedJudgeIds());
    const cleaned = records.filter(
      (r) =>
        r &&
        typeof r.id === 'string' &&
        typeof r.username === 'string' &&
        typeof r.passwordSalt === 'string' &&
        typeof r.passwordHash === 'string' &&
        !isLegacyTestJudgeAccount(r)
    );
    // If a record exists on server with same ID, ensure it's not marked deleted if server actively has it
    const activeIds = new Set(cleaned.map((r) => r.id));
    if (deletedSet.size > 0) {
      const remainingDeleted = Array.from(deletedSet).filter((id) => !activeIds.has(id));
      saveDeletedJudgeIds(remainingDeleted);
    }
    localStorage.setItem(JUDGE_BACKUP_KEY, JSON.stringify(cleaned));
  } catch {}
}

export function removeJudgeBackupById(judgeId: string): void {
  try {
    const current = loadJudgeBackup();
    const filtered = current.filter((r) => r.id !== judgeId);
    localStorage.setItem(JUDGE_BACKUP_KEY, JSON.stringify(filtered));
    const deleted = loadDeletedJudgeIds();
    if (!deleted.includes(judgeId)) {
      saveDeletedJudgeIds([...deleted, judgeId]);
    }
  } catch {}
}

let lastJudgeRestorePromise: Promise<boolean> | null = null;

export async function restoreMissingJudgeAccountsToServer(): Promise<boolean> {
  const cached = loadJudgeBackup();
  if (cached.length === 0) return false;
  if (lastJudgeRestorePromise) return lastJudgeRestorePromise;

  lastJudgeRestorePromise = (async () => {
    try {
      const res = await fetch('/api/judging/judge/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accounts: cached,
          deletedIds: loadDeletedJudgeIds()
        })
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data.success && Array.isArray(data.backupRecords)) {
        saveJudgeBackup(data.backupRecords);
      }
      return Boolean(data.success);
    } catch {
      return false;
    } finally {
      lastJudgeRestorePromise = null;
    }
  })();

  return lastJudgeRestorePromise;
}
