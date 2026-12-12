import { store } from '@/store';
import { setScheduleMenu } from '@/store/slices/authorScheduleSlice';
import { loadNextChapterStatus } from './nextChapterReminder';

/**
 * Stüdyo › planlı bölüm menüsünü açar; "N kişi hatırlatma kurdu" her açılışta
 * sunucudan tazelenir (okur Hatırlat dedikçe yazar menüde artışı görür).
 */
export function openScheduleMenu(storyId: string, chapterId: string | null) {
  store.dispatch(setScheduleMenu(storyId));
  if (chapterId) void loadNextChapterStatus({ storyId, chapterId, key: storyId, demo: false }, true);
}

export const closeScheduleMenu = () => store.dispatch(setScheduleMenu(null));
