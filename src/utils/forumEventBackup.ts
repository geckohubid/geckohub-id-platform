import { ForumEventParticipant, ForumPost } from '../types/forum';
import { getIdbValue, safeLocalStorageSetItem, setIdbValue } from './safeStorage';

const FORUM_POSTS_V1_CACHE_KEY = 'geckohub_forum_posts_v1';
const FORUM_POSTS_CACHE_KEY = 'geckohub_forum_posts_v2';
const FORUM_POST_IMAGES_V1_CACHE_KEY = 'geckohub_forum_post_images_v1';
const FORUM_POST_IMAGES_CACHE_KEY = 'geckohub_forum_post_images_cache_v1';
const FORUM_EVENTS_IDB_KEY = 'geckohub_forum_events_backup_v1';
const FORUM_DELETED_IDS_KEY = 'geckohub_deleted_forum_post_ids_v1';
const FORUM_DELETED_IDS_IDB_KEY = 'geckohub_deleted_forum_post_ids_idb_v1';
const CONTEST_RESET_AT_KEY = 'geckohub_contest_reset_at_v1';

export const PROTECTED_EVENT_ID = 'fpost-1797563362073-i4p3';
export const PROTECTED_EVENT_POSTER_FILES = [
  'fpost-1797563362073-i4p3-1797720068888-51906224.jpg',
  'fpost-1797563362073-i4p3-1797720068891-2fa986ff.jpg',
  'fpost-1797563362073-i4p3-1797720068894-c09702f9.jpg',
  'fpost-1797563362073-i4p3-1797720068896-6446397b.jpg'
] as const;

export const PROTECTED_EVENT_POSTER_URLS: readonly string[] = PROTECTED_EVENT_POSTER_FILES.map(
  (file) => `/assets/event-posters/${file}`
);

function extractUrlFileName(url?: string | null): string {
  if (typeof url !== 'string') return '';
  const clean = url.trim().split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('/');
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}

export function isProtectedEventPosterUrl(url?: string | null): boolean {
  const name = extractUrlFileName(url);
  return Boolean(name) && (PROTECTED_EVENT_POSTER_FILES as readonly string[]).includes(name);
}

export function getStaticPosterFallbackUrl(url?: string | null): string | null {
  const name = extractUrlFileName(url);
  if (name && (PROTECTED_EVENT_POSTER_FILES as readonly string[]).includes(name)) {
    return `/assets/event-posters/${name}`;
  }
  return null;
}

export function ensureProtectedEventPosters(
  _postId: string | undefined,
  images: string[]
): string[] {
  return Array.isArray(images)
    ? images.filter((u): u is string => typeof u === 'string' && Boolean(u.trim()))
    : [];
}

export function ensureProtectedForumPost<T extends ForumPost>(post: T): T {
  return post;
}

function getPostImageList(post?: ForumPost | null): string[] {
  if (!post) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  if (Array.isArray(post.imageUrls)) {
    for (const u of post.imageUrls) {
      if (typeof u === 'string' && u.trim() && !seen.has(u.trim())) {
        seen.add(u.trim());
        out.push(u.trim());
      }
    }
  }
  if (typeof post.imageUrl === 'string' && post.imageUrl.trim() && !seen.has(post.imageUrl.trim())) {
    out.push(post.imageUrl.trim());
  }
  return out;
}

const ATTENDANCE_RANK: Record<string, number> = {
  not_checked_in: 1,
  checked_in: 2,
  checked_out: 3
};

const PAYMENT_RANK: Record<string, number> = {
  unpaid: 1,
  rejected: 2,
  pending_verification: 3,
  paid: 4
};

function participantMatchKey(p: ForumEventParticipant): string {
  return String(p.userId || p.registrationNumber || p.ticketCode || '').trim().toLowerCase();
}

export function loadDeletedForumPostIds(): string[] {
  try {
    const raw = localStorage.getItem(FORUM_DELETED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((id) => String(id || '').trim())
      .filter((id) => Boolean(id) && id !== PROTECTED_EVENT_ID);
  } catch {
    return [];
  }
}

function saveDeletedForumPostIds(ids: string[]): string[] {
  const unique = Array.from(
    new Set(
      ids
        .map((id) => String(id || '').trim())
        .filter((id) => Boolean(id) && id !== PROTECTED_EVENT_ID)
    )
  ).slice(-500);
  safeLocalStorageSetItem(FORUM_DELETED_IDS_KEY, JSON.stringify(unique));
  void setIdbValue(FORUM_DELETED_IDS_IDB_KEY, unique);
  return unique;
}

export async function loadMergedDeletedForumPostIds(): Promise<string[]> {
  const fromLs = loadDeletedForumPostIds();
  let fromIdb: string[] = [];
  try {
    const rawIdb = await getIdbValue<string[]>(FORUM_DELETED_IDS_IDB_KEY);
    if (Array.isArray(rawIdb)) {
      fromIdb = rawIdb.map((id) => String(id || '').trim()).filter(Boolean);
    }
  } catch {}
  return Array.from(new Set([...fromLs, ...fromIdb]));
}

function stripPreResetParticipantsFromPosts(posts: ForumPost[], resetAtIso: string): ForumPost[] {
  const resetMs = Date.parse(resetAtIso);
  if (!Number.isFinite(resetMs)) return posts;
  return posts.map((p) => {
    if (!p || p.category !== 'event' || !Array.isArray(p.eventParticipants)) return p;
    const kept = p.eventParticipants.filter((pt) => {
      const regMs = Date.parse(String(pt.registeredAt || pt.checkedInAt || pt.paymentVerifiedAt || ''));
      return Number.isFinite(regMs) && regMs > resetMs;
    });
    return {
      ...p,
      eventParticipants: kept
    };
  });
}

function filterOutDeletedPosts(posts: ForumPost[], deletedSet: Set<string>): ForumPost[] {
  return (posts || []).filter((p) => p && typeof p.id === 'string' && !deletedSet.has(p.id));
}

export function compactForumPostsForStorage(posts: ForumPost[]): ForumPost[] {
  return posts.map((p) => {
    const cleanImage =
      p.imageUrl && p.imageUrl.startsWith('data:image/') && p.imageUrl.length > 24_000
        ? undefined
        : p.imageUrl;
    const cleanImageUrls = Array.isArray(p.imageUrls)
      ? p.imageUrls.filter(
          (url) =>
            typeof url === 'string' &&
            url.trim() &&
            (!url.startsWith('data:image/') || url.length <= 24_000)
        )
      : undefined;
    const cleanParticipants = Array.isArray(p.eventParticipants)
      ? p.eventParticipants.map((pt) => ({
          ...pt,
          paymentProof:
            pt.paymentProof && pt.paymentProof.startsWith('data:image/') && pt.paymentProof.length > 24_000
              ? undefined
              : pt.paymentProof,
          paymentProofUrl:
            pt.paymentProofUrl && pt.paymentProofUrl.startsWith('data:image/') && pt.paymentProofUrl.length > 24_000
              ? undefined
              : pt.paymentProofUrl,
          geckos: Array.isArray(pt.geckos)
            ? pt.geckos.map((g) => ({
                ...g,
                photoUrl:
                  g.photoUrl && g.photoUrl.startsWith('data:image/') && g.photoUrl.length > 24_000
                    ? undefined
                    : g.photoUrl
              }))
            : []
        }))
      : undefined;
    return {
      ...p,
      imageUrl: cleanImage,
      ...(cleanImageUrls !== undefined ? { imageUrls: cleanImageUrls } : {}),
      ...(cleanParticipants !== undefined ? { eventParticipants: cleanParticipants } : {})
    };
  });
}

export function saveForumEventsIdbBackup(posts: ForumPost[]): void {
  const deletedSet = new Set(loadDeletedForumPostIds());
  const eventPosts = filterOutDeletedPosts(Array.isArray(posts) ? posts : [], deletedSet).filter(
    (p) => p.category === 'event'
  );
  const compact = compactForumPostsForStorage(eventPosts);
  safeLocalStorageSetItem(FORUM_POSTS_CACHE_KEY, JSON.stringify(compact));
  void setIdbValue(FORUM_EVENTS_IDB_KEY, eventPosts);
}

export async function markForumPostDeletedLocally(postId: string): Promise<void> {
  const cleanId = String(postId || '').trim();
  if (!cleanId || cleanId === PROTECTED_EVENT_ID) return;

  const existingMerged = await loadMergedDeletedForumPostIds();
  const nextDeleted = saveDeletedForumPostIds([...existingMerged, cleanId]);
  try {
    await setIdbValue(FORUM_DELETED_IDS_IDB_KEY, nextDeleted);
  } catch {}
  const deletedSet = new Set(nextDeleted);

  for (const key of [FORUM_POSTS_V1_CACHE_KEY, FORUM_POSTS_CACHE_KEY]) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = filterOutDeletedPosts(parsed, deletedSet);
          safeLocalStorageSetItem(key, JSON.stringify(filtered));
        }
      }
    } catch {}
  }

  for (const imgKey of [FORUM_POST_IMAGES_V1_CACHE_KEY, FORUM_POST_IMAGES_CACHE_KEY]) {
    try {
      const raw = localStorage.getItem(imgKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && cleanId in parsed) {
          delete parsed[cleanId];
          safeLocalStorageSetItem(imgKey, JSON.stringify(parsed));
        }
      }
    } catch {}
  }

  try {
    const fromIdb = (await getIdbValue<ForumPost[]>(FORUM_EVENTS_IDB_KEY)) || [];
    const filteredIdb = filterOutDeletedPosts(fromIdb, deletedSet);
    await setIdbValue(FORUM_EVENTS_IDB_KEY, filteredIdb);
  } catch {}
}

export async function applyServerForumSyncMeta(
  serverDeletedPostIds?: unknown,
  contestParticipantsResetAt?: unknown
): Promise<string[]> {
  const existingDeleted = await loadMergedDeletedForumPostIds();
  const deletedIdsIncoming = Array.isArray(serverDeletedPostIds)
    ? serverDeletedPostIds.map((id) => String(id || '').trim()).filter(Boolean)
    : [];
  const mergedDeleted = saveDeletedForumPostIds([...existingDeleted, ...deletedIdsIncoming]);
  try {
    await setIdbValue(FORUM_DELETED_IDS_IDB_KEY, mergedDeleted);
  } catch {}
  const deletedSet = new Set(mergedDeleted);

  const resetAtStr =
    typeof contestParticipantsResetAt === 'string' && contestParticipantsResetAt.trim()
      ? contestParticipantsResetAt.trim()
      : '';
  const prevResetAt = localStorage.getItem(CONTEST_RESET_AT_KEY) || '';
  const hasNewParticipantsReset = Boolean(resetAtStr && resetAtStr !== prevResetAt);

  if (deletedSet.size > 0 || hasNewParticipantsReset) {
    for (const key of [FORUM_POSTS_V1_CACHE_KEY, FORUM_POSTS_CACHE_KEY]) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) continue;
        let next = filterOutDeletedPosts(parsed, deletedSet);
        if (hasNewParticipantsReset) {
          next = stripPreResetParticipantsFromPosts(next, resetAtStr);
        }
        safeLocalStorageSetItem(key, JSON.stringify(next));
      } catch {}
    }

    if (deletedSet.size > 0) {
      for (const imgKey of [FORUM_POST_IMAGES_V1_CACHE_KEY, FORUM_POST_IMAGES_CACHE_KEY]) {
        try {
          const raw = localStorage.getItem(imgKey);
          if (!raw) continue;
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object') continue;
          let changed = false;
          for (const delId of deletedSet) {
            if (delId in parsed) {
              delete parsed[delId];
              changed = true;
            }
          }
          if (changed) {
            safeLocalStorageSetItem(imgKey, JSON.stringify(parsed));
          }
        } catch {}
      }
    }

    try {
      const fromIdb = (await getIdbValue<ForumPost[]>(FORUM_EVENTS_IDB_KEY)) || [];
      let nextIdb = filterOutDeletedPosts(fromIdb, deletedSet);
      if (hasNewParticipantsReset) {
        nextIdb = stripPreResetParticipantsFromPosts(nextIdb, resetAtStr);
      }
      await setIdbValue(FORUM_EVENTS_IDB_KEY, nextIdb);
    } catch {}

    if (hasNewParticipantsReset) {
      safeLocalStorageSetItem(CONTEST_RESET_AT_KEY, resetAtStr);
    }
  }

  return mergedDeleted;
}

export function loadCachedForumEventPostsSync(): ForumPost[] {
  try {
    const deletedSet = new Set(loadDeletedForumPostIds());
    const raw = localStorage.getItem(FORUM_POSTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let imgCache: Record<string, string | string[]> = {};
    try {
      const imgRaw = localStorage.getItem(FORUM_POST_IMAGES_CACHE_KEY);
      if (imgRaw) imgCache = JSON.parse(imgRaw) || {};
    } catch {}
    const resetAtStr = localStorage.getItem(CONTEST_RESET_AT_KEY) || '';
    const filtered = parsed
      .filter((p: ForumPost) => p && typeof p.id === 'string' && !deletedSet.has(p.id))
      .map((p: ForumPost) => {
        const cachedEntry = imgCache[p.id];
        const cachedList = Array.isArray(cachedEntry)
          ? cachedEntry.filter((u) => typeof u === 'string' && u.trim())
          : typeof cachedEntry === 'string' && cachedEntry.trim()
          ? [cachedEntry.trim()]
          : [];
        const hasImages =
          (Array.isArray(p.imageUrls) && p.imageUrls.length > 0) || Boolean(p.imageUrl);
        if (!hasImages && cachedList.length > 0) {
          return { ...p, imageUrl: cachedList[0], imageUrls: cachedList };
        }
        return p;
      });
    return resetAtStr ? stripPreResetParticipantsFromPosts(filtered, resetAtStr) : filtered;
  } catch {
    return [];
  }
}

export async function loadMergedCachedForumPosts(): Promise<ForumPost[]> {
  const deletedSet = new Set(loadDeletedForumPostIds());
  const resetAtStr = localStorage.getItem(CONTEST_RESET_AT_KEY) || '';
  const fromLs = loadCachedForumEventPostsSync();
  const rawIdb = (await getIdbValue<ForumPost[]>(FORUM_EVENTS_IDB_KEY)) || [];
  let fromIdb = filterOutDeletedPosts(rawIdb, deletedSet);
  if (resetAtStr) {
    fromIdb = stripPreResetParticipantsFromPosts(fromIdb, resetAtStr);
  }
  if (fromIdb.length === 0) return fromLs;

  const map = new Map<string, ForumPost>();
  for (const p of fromLs) {
    if (p && p.id && !deletedSet.has(p.id)) map.set(p.id, p);
  }
  for (const idbPost of fromIdb) {
    if (!idbPost || !idbPost.id || deletedSet.has(idbPost.id)) continue;
    const existing = map.get(idbPost.id);
    if (!existing) {
      map.set(idbPost.id, idbPost);
    } else {
      const idbParts = Array.isArray(idbPost.eventParticipants) ? idbPost.eventParticipants.length : 0;
      const exParts = Array.isArray(existing.eventParticipants) ? existing.eventParticipants.length : 0;
      if (idbParts > exParts) {
        map.set(idbPost.id, idbPost);
      }
    }
  }
  return Array.from(map.values());
}

export function hasForumEventsRestoreNeeded(
  cachedPosts: ForumPost[],
  serverPosts: ForumPost[]
): boolean {
  if (!Array.isArray(cachedPosts) || cachedPosts.length === 0) return false;
  const deletedSet = new Set(loadDeletedForumPostIds());
  const serverById = new Map<string, ForumPost>(
    (serverPosts || []).filter((p) => p && p.id).map((p) => [p.id, p])
  );

  for (const cp of cachedPosts) {
    if (!cp || !cp.id || deletedSet.has(cp.id)) continue;
    const sp = serverById.get(cp.id);
    if (!sp) return true;
    if (cp.category === 'event' && Array.isArray(cp.eventParticipants) && cp.eventParticipants.length > 0) {
      const spByKey = new Map<string, ForumEventParticipant>();
      for (const sPart of sp.eventParticipants || []) {
        const k = participantMatchKey(sPart);
        if (k) spByKey.set(k, sPart);
      }
      for (const cPart of cp.eventParticipants) {
        const k = participantMatchKey(cPart);
        if (!k) continue;
        const sPart = spByKey.get(k);
        if (!sPart) return true;
        const cGeckos = Array.isArray(cPart.geckos) ? cPart.geckos.length : 0;
        const sGeckos = Array.isArray(sPart.geckos) ? sPart.geckos.length : 0;
        if (cGeckos > sGeckos) return true;
        const cAtt = ATTENDANCE_RANK[cPart.checkInStatus || 'not_checked_in'] || 1;
        const sAtt = ATTENDANCE_RANK[sPart.checkInStatus || 'not_checked_in'] || 1;
        if (cAtt > sAtt && !sPart.lastAttendanceCorrectedAt) return true;
        const cPay = PAYMENT_RANK[cPart.paymentStatus || 'unpaid'] || 1;
        const sPay = PAYMENT_RANK[sPart.paymentStatus || 'unpaid'] || 1;
        if (cPay > sPay) return true;
      }
    }
  }

  return false;
}

let pendingForumRestorePromise: Promise<void> | null = null;

export async function restoreCachedForumEventsToServer(): Promise<void> {
  if (pendingForumRestorePromise) return pendingForumRestorePromise;

  pendingForumRestorePromise = (async () => {
    try {
      const listRes = await fetch('/api/forum/posts?category=event', { cache: 'no-store' });
      const listData = await listRes.json().catch(() => null);
      if (!listRes.ok || !listData?.success) return;

      const mergedDeleted = await applyServerForumSyncMeta(
        listData.deletedPostIds,
        listData.contestParticipantsResetAt
      );
      const deletedSet = new Set(mergedDeleted);

      const serverPosts: ForumPost[] = (Array.isArray(listData.posts) ? listData.posts : []).filter(
        (p: ForumPost) => p && typeof p.id === 'string' && !deletedSet.has(p.id)
      );
      const cachedPosts = (await loadMergedCachedForumPosts()).filter(
        (p) => p && typeof p.id === 'string' && !deletedSet.has(p.id)
      );
      if (cachedPosts.length === 0) {
        saveForumEventsIdbBackup(serverPosts);
        return;
      }

      if (hasForumEventsRestoreNeeded(cachedPosts, serverPosts)) {
        const restoreRes = await fetch('/api/forum/posts/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ posts: cachedPosts })
        });
        const restoreData = await restoreRes.json().catch(() => null);
        if (restoreRes.ok && restoreData?.success && Array.isArray(restoreData.posts)) {
          const updatedDeleted = await applyServerForumSyncMeta(
            restoreData.deletedPostIds,
            restoreData.contestParticipantsResetAt
          );
          const updatedDeletedSet = new Set(updatedDeleted);
          saveForumEventsIdbBackup(
            restoreData.posts.filter((p: ForumPost) => p && !updatedDeletedSet.has(p.id))
          );
        }
      } else {
        // Selalu sinkronkan backup lokal dengan snapshot terbaru dari server (termasuk jika kosong)
        saveForumEventsIdbBackup(serverPosts);
      }
    } catch {
      // Abaikan kegagalan jaringan saat sinkronisasi latar belakang
    } finally {
      pendingForumRestorePromise = null;
    }
  })();

  return pendingForumRestorePromise;
}
