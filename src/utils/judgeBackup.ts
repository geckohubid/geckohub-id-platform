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
}

const JUDGE_BACKUP_KEY = 'geckohub_judge_backup_v1';
const JUDGE_DELETED_IDS_KEY = 'geckohub_judge_deleted_ids_v1';

function stripJudgeSecrets(raw: any): JudgeBackupRecord {
  const { passwordSalt: _ps, passwordHash: _ph, ...clean } = raw || {};
  return clean as JudgeBackupRecord;
}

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
    if (!Array.isArray(parsed)) return [];
    const deletedSet = new Set(loadDeletedJudgeIds());
    const hadSecrets = parsed.some((r) => r && ('passwordSalt' in r || 'passwordHash' in r));
    const cleaned = parsed
      .filter(
        (r) =>
          r &&
          typeof r.id === 'string' &&
          typeof r.username === 'string' &&
          !deletedSet.has(r.id) &&
          !isLegacyTestJudgeAccount(r)
      )
      .map(stripJudgeSecrets);
    if (hadSecrets) {
      localStorage.setItem(JUDGE_BACKUP_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function saveJudgeBackup(records: JudgeBackupRecord[]): void {
  try {
    const deletedSet = new Set(loadDeletedJudgeIds());
    const cleaned = records
      .filter(
        (r) =>
          r &&
          typeof r.id === 'string' &&
          typeof r.username === 'string' &&
          !isLegacyTestJudgeAccount(r)
      )
      .map(stripJudgeSecrets);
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

export async function restoreMissingJudgeAccountsToServer(adminToken?: string): Promise<boolean> {
  if (!adminToken) return false;
  return false;
}
