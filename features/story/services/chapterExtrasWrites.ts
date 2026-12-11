import { store } from '@/store';
import { setChapterExtras } from '@/store/slices/readerExtrasSlice';
import type { ChapterExtras, ChapterSong, ReaderMood } from '@/types';
import { logger } from '@/utils/logger';
import { deleteDoc, deleteField, doc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';
import { readerRequest } from './readerApi';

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

/** SongPicker: `null` şarkıyı kaldırır. */
export function setChapterSong(storyId: string, chapterId: string, song: ChapterSong | null) {
  return writeExtras(storyId, chapterId, { song }, { song: song ?? deleteField() });
}

/** MoodPicker: `null` ruh halini kaldırır. */
export function setChapterMood(storyId: string, chapterId: string, mood: ReaderMood | null) {
  return writeExtras(storyId, chapterId, { mood }, { mood: mood ?? deleteField() });
}

/** PollEditor: anket kaydedilince true, silinince false. */
export function setChapterHasPoll(storyId: string, chapterId: string, hasPoll: boolean) {
  return writeExtras(storyId, chapterId, { hasPoll }, { hasPoll });
}

/** Bölüm anketinin ucu (`server/feed`, Faz 3; yazar yazar/siler). */
export const chapterPollPath = (chapterId: string) => `/v1/chapters/${encodeURIComponent(chapterId)}/poll`;

/**
 * Bölüm silinince ekleri ve anketi de silinir (fire-and-forget; yoksa iş yok,
 * anket yoksa sunucu 404 döner).
 */
export async function deleteChapterExtras(storyId: string, chapterId: string) {
  void readerRequest('DELETE', chapterPollPath(chapterId), { auth: 'required' })
    .catch(error => logger.debug('Chapter poll delete skipped:', error));
  try {
    await deleteDoc(extrasRef(storyId, chapterId));
  } catch (error) {
    logger.debug('Chapter extras delete failed:', error);
  }
}
