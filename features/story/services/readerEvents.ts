import { store } from '@/store';
import type { SongPath } from '@/store/slices/preferencesSlice';
import type { ReaderMood } from '@/types';
import { logger } from '@/utils/logger';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';

// Okuyucu ölçümü (docs/V4-FAZ3-PLANI.md §11). Fire-and-forget, kişisel veri yok.
const log = (name: string, params: Record<string, string | number>) => {
  // Geliştirmede Metro günlüğünde görünür (simülatör testi); logger üretimde yazmaz.
  logger.debug('[analytics]', name, params);
  logEvent(getAnalytics(), name, params).catch(() => {});
};

/** `ambience_play`: bir ambiyans sesi başlatıldı; `with_song` o an Bluma'da şarkı çalıyor mu. */
export function trackAmbiencePlay(sound: ReaderMood, source: 'mood' | 'panel') {
  const withSong = store.getState().readerSong.nowPlaying?.status === 'playing';
  log('ambience_play', { sound, src: source, with_song: withSong ? 1 : 0 });
}

/** `mood_suggestion`: bölüm ruh hali önerisi gösterildi, başlatıldı ya da kapatıldı. */
export function trackMoodSuggestion(action: 'shown' | 'start' | 'dismiss', mood: ReaderMood) {
  log('mood_suggestion', { action, mood });
}

/** `sound_panel_open`: Ses paneli açıldı. */
export function trackSoundPanelOpen(source: 'top_bar' | 'music_bar') {
  log('sound_panel_open', { src: source });
}

const PATH_PARAM: Record<SongPath, string> = {
  appleMusic: 'apple_music', appleMusicLink: 'apple_music_link', youtube: 'youtube', spotify: 'spotify',
};

/** `song_play`: bölüm şarkısı çalındı ya da Spotify'da açıldı. */
export function trackSongPlay(path: SongPath, storyId: string, chapterId: string, source: 'card' | 'panel' | 'music_bar') {
  log('song_play', { path: PATH_PARAM[path], story_id: storyId, chapter_id: chapterId, src: source });
}

/** `song_path_select`: dinleme yolu seçildi. */
export function trackSongPathSelect(path: SongPath, source: 'first_play' | 'settings' | 'fallback') {
  log('song_path_select', { path: PATH_PARAM[path], src: source });
}

/**
 * `youtube_area`: alan eylemleri (büyüt, küçült, kapat, arka plandan devam),
 * açılıştaki eşleşme sonucu (`open` + `result`), çalınamayan videodan sonrakine
 * geçiş (`skip`) ve "burada çalınamıyor" yedeği (`fallback`: spotify · apple_music).
 */
export function trackYouTubeArea(event: { action: 'expand' | 'shrink' | 'close' | 'resume' }
  | { action: 'open'; result: 'ok' | 'queued' | 'no_match' | 'unplayable' | 'error' }
  | { action: 'skip'; result: 'ok' | 'unplayable' }
  | { action: 'fallback'; result: 'spotify' | 'apple_music' }) {
  log('youtube_area', event);
}

/** `apple_music_auth`: Apple Music yolunun sonucu. */
export function trackAppleMusicAuth(result: 'authorized' | 'denied' | 'no_subscription' | 'not_in_region') {
  log('apple_music_auth', { result });
}

/** `paragraph_comments_open`: paragraf işaretinden yorum sayfası açıldı; `count` işaretteki sayı. */
export function trackParagraphCommentsOpen(storyId: string, chapterId: string, count: number) {
  log('paragraph_comments_open', { story_id: storyId, chapter_id: chapterId, count });
}

/** `paragraph_comment_create`: paragraf yorumu yazıldı (sayfadan; 3.11'de seçim menüsünden). */
export function trackParagraphCommentCreate(source: 'sheet' | 'selection') {
  log('paragraph_comment_create', { src: source });
}

/** `selection_action`: okuyucu seçim menüsünde bir madde seçildi. */
export function trackSelectionAction(action: 'share_feed' | 'comment' | 'copy') {
  log('selection_action', { action });
}

/** `chapter_poll_vote` / `chapter_poll_notify`: bölüm sonu anketinde oy ya da "Haber ver". */
export function trackChapterPoll(action: 'vote' | 'notify', storyId: string, chapterId: string) {
  log(action === 'vote' ? 'chapter_poll_vote' : 'chapter_poll_notify', { story_id: storyId, chapter_id: chapterId });
}

/** `chapter_end_next`: sonraki bölüme bölüm sonu kartından ya da alt çubuktan geçildi. */
export function trackChapterEndNext(source: 'card' | 'bottom_bar') {
  log('chapter_end_next', { src: source });
}

/** `chapter_share`: bölüm sonu aksiyonlarından paylaşım açıldı. */
export function trackChapterShare() {
  log('chapter_share', { src: 'chapter_end' });
}

/** `reminder_set`: planlı bölüm için hatırlatma kuruldu (kaldırma sayılmaz). */
export function trackReminderSet(source: 'chapter_end' | 'bottom_bar' | 'story_page') {
  log('reminder_set', { src: source });
}

/** `story_subscribe` / `story_unsubscribe`: "Yeni bölüm gelince haber ver" açıldı ya da kapatıldı. */
export function trackStorySubscribe(on: boolean, storyId: string, source: 'chapter_end') {
  log(on ? 'story_subscribe' : 'story_unsubscribe', { story_id: storyId, src: source });
}
