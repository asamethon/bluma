import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from '@react-native-firebase/firestore';
import { store } from '@/store';
import { logger } from '@/utils/logger';
import { noteReading } from '@/features/feed/services/spoilerProgress';
import { markContinueReadingStale } from './shelf';
import { decideSync, type LastSync } from './syncPolicy';
import { localKey, type ReadingProgress } from './types';

/**
 * Okuyucu kaydırırken ilerlemeyi ~2 sn'de bir kaydeder. Cihaza (AsyncStorage)
 * her seferinde yazılır; Firestore'a ise bölüm değişince hemen, aynı bölümde
 * en fazla dakikada bir yazılır. Son konum, kaydırma durduktan sonra bekleyen
 * bir yazımla gönderilir. Eskiden her kaydırma ayrı bir Firestore yazımıydı ve
 * günlük ücretsiz yazma kotasının büyük kısmını tek başına tüketiyordu.
 */
const sync = {
  last: new Map<string, LastSync>(),
  timers: new Map<string, ReturnType<typeof setTimeout>>(),
};

async function syncToFirestore(uid: string, storyId: string, chapterIndex: number, scrollRatio: number,
  chapterId: string | null) {
  const db = getFirestore();
  await setDoc(doc(db, 'users', uid, 'readingProgress', storyId), {
    chapterIndex,
    // Her zaman yazılır (null dahil): birleştirmede eski bir kimlik kalıp
    // yeni sıra numarasıyla çelişmesin.
    chapterId,
    scrollRatio,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

function scheduleSync(uid: string, storyId: string, chapterIndex: number, scrollRatio: number, chapterId: string | null) {
  const key = `${uid}_${storyId}`;
  const pending = sync.timers.get(key);
  if (pending) clearTimeout(pending);
  sync.timers.delete(key);

  const write = () => {
    sync.timers.delete(key);
    sync.last.set(key, { chapterIndex, at: Date.now() });
    syncToFirestore(uid, storyId, chapterIndex, scrollRatio, chapterId).catch(() => {
      sync.last.delete(key);
      logger.debug('Reading progress sync to Firestore failed (non-critical, will retry next save)');
    });
  };

  const decision = decideSync(sync.last.get(key), chapterIndex, Date.now());
  if (decision.chapterChanged) markContinueReadingStale();
  if (decision.writeNow) write();
  else sync.timers.set(key, setTimeout(write, decision.delayMs));
}

/** `chapterId`: bölümün kalıcı kimliği; bilinmiyorsa null (bkz. utils/chapterIdentity). */
export async function saveReadingProgress(storyId: string, chapterIndex: number, scrollRatio: number = 0,
  chapterId: string | null = null) {
  const { user } = store.getState().auth;
  if (!user?.id) return;

  const payload: ReadingProgress = { storyId, chapterIndex, chapterId, scrollRatio, updatedAt: Date.now() };
  noteReading(storyId, chapterIndex);
  await AsyncStorage.setItem(localKey(user.id, storyId), JSON.stringify(payload)).catch(() => {});
  scheduleSync(user.id, storyId, chapterIndex, scrollRatio, chapterId);
}

export async function getReadingProgress(storyId: string): Promise<ReadingProgress | null> {
  const { user } = store.getState().auth;
  if (!user?.id) return null;

  const [local, remote] = await Promise.all([
    AsyncStorage.getItem(localKey(user.id, storyId))
      .then(raw => (raw ? (JSON.parse(raw) as ReadingProgress) : null))
      .catch(() => null),
    getDoc(doc(getFirestore(), 'users', user.id, 'readingProgress', storyId))
      .then(snap => {
        if (!snap.exists()) return null;
        const data = snap.data() as any;
        return {
          storyId,
          chapterIndex: data.chapterIndex || 0,
          chapterId: typeof data.chapterId === 'string' ? data.chapterId : null,
          scrollRatio: data.scrollRatio || 0,
          updatedAt: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0,
        } as ReadingProgress;
      })
      .catch(() => null),
  ]);

  if (local && remote) return local.updatedAt >= remote.updatedAt ? local : remote;
  return local || remote;
}

export async function clearReadingProgressCache(uid: string) {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const prefix = `readingProgress_${uid}_`;
    const toRemove = keys.filter(k => k.startsWith(prefix));
    if (toRemove.length) await AsyncStorage.multiRemove(toRemove);
  } catch (error) {
    logger.error('Clear reading progress cache error:', error);
  }
}
