import { store } from '@/store';
import { setChapterExtras } from '@/store/slices/readerExtrasSlice';
import type { ChapterExtras, ChapterSong, ReaderMood } from '@/types';
import { logger } from '@/utils/logger';
import { deleteDoc, deleteField, doc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';

/**
 * Editörün bölüm eki yazımı (`stories/{storyId}/chapterExtras/{chapterId}`,
 * docs/V4-FAZ4-PLANI.md §2, §6/1). Ekler bölümün kalıcı kimliğine bağlı ve
 * taslak kaydından bağımsız, hemen yazılır. `premiere` alanını YALNIZ sunucu
 * yazar (yayın anında); kural yazarın ona dokunmasını reddeder.
 * İyimser: store hemen değişir, yazım hata verirse geri alınır.
 */

const EMPTY: ChapterExtras = { song: null, mood: null, hasPoll: false, premiereStartsAt: null };

const extrasRef = (storyId: string, chapterId: string) =>
  doc(getFirestore(), 'stories', storyId, 'chapterExtras', chapterId);

async function writeExtras(storyId: string, chapterId: string, local: Partial<ChapterExtras>, remote: Record<string, unknown>) {
  const before = store.getState().readerExtras.byChapter[chapterId];
  store.dispatch(setChapterExtras({ chapterId, extras: { ...(before ?? EMPTY), ...local } }));
  try {
    await setDoc(extrasRef(storyId, chapterId), { ...remote, updatedAt: serverTimestamp() }, { merge: true });
    return true;
  } catch (error) {
    logger.warn('Chapter extras write failed:', error);
    if (before) store.dispatch(setChapterExtras({ chapterId, extras: before }));
    return false;
  }
}

/** @public PR 4.3 (SongPicker) kullanır. `null` şarkıyı kaldırır. */
export function setChapterSong(storyId: string, chapterId: string, song: ChapterSong | null) {
  return writeExtras(storyId, chapterId, { song }, { song: song ?? deleteField() });
}

/** @public PR 4.3 (MoodPicker) kullanır. `null` ruh halini kaldırır. */
export function setChapterMood(storyId: string, chapterId: string, mood: ReaderMood | null) {
  return writeExtras(storyId, chapterId, { mood }, { mood: mood ?? deleteField() });
}

/** @public PR 4.3 (PollEditor) kullanır: anket kaydedilince true, silinince false. */
export function setChapterHasPoll(storyId: string, chapterId: string, hasPoll: boolean) {
  return writeExtras(storyId, chapterId, { hasPoll }, { hasPoll });
}

/** Bölüm silinince ekleri de silinir (fire-and-forget; yoksa iş yok). */
export async function deleteChapterExtras(storyId: string, chapterId: string) {
  try {
    await deleteDoc(extrasRef(storyId, chapterId));
  } catch (error) {
    logger.debug('Chapter extras delete failed:', error);
  }
}
